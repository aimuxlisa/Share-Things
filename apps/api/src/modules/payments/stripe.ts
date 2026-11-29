import type { CreatePaymentInput, PaymentProvider, ProviderPayment } from './provider';

const API = 'https://api.stripe.com/v1';

type Intent = {
  id: string;
  status: string;
  customer?: string | null;
  payment_method?: string | null;
};
type Session = {
  id: string;
  status: 'open' | 'complete' | 'expired';
  payment_status: 'paid' | 'unpaid' | 'no_payment_required';
  url?: string | null;
  payment_intent?: Intent | string | null;
};

/** Статус PaymentIntent → статус провайдера. */
function fromIntent(pi: Intent): ProviderPayment['status'] {
  if (pi.status === 'succeeded') return 'succeeded';
  if (pi.status === 'requires_capture') return 'waiting_for_capture';
  if (pi.status === 'canceled') return 'canceled';
  return 'pending';
}

/**
 * Stripe Checkout (D-42) — как в проекте language-learning: пользователь платит на странице Stripe,
 * после возврата сайт запрашивает статус (sync), вебхук не обязателен.
 * Id платежа — id Checkout Session (cs_…) или PaymentIntent (pi_…) для автопродления.
 * Сумма — в тийинах, валюта UZS (у Stripe UZS двухдесятичная, как и наши минимальные единицы).
 */
export class StripeProvider implements PaymentProvider {
  readonly name = 'stripe';

  constructor(
    private readonly secretKey: string,
    private readonly currency = 'uzs',
  ) {}

  private async call<T>(path: string, form?: Record<string, string>, key?: string): Promise<T> {
    const res = await fetch(`${API}${path}`, {
      method: form ? 'POST' : 'GET',
      headers: {
        Authorization: `Bearer ${this.secretKey}`,
        'Content-Type': 'application/x-www-form-urlencoded',
        ...(key && { 'Idempotency-Key': key }),
      },
      body: form ? new URLSearchParams(form) : undefined,
    });
    const json = (await res.json()) as T & { error?: { message?: string } };
    if (!res.ok) throw new Error(`Stripe ${res.status}: ${json.error?.message ?? 'ошибка'}`);
    return json;
  }

  private fromSession(s: Session): ProviderPayment {
    const pi = typeof s.payment_intent === 'object' ? s.payment_intent : null;
    let status: ProviderPayment['status'] = 'pending';
    if (s.status === 'expired') status = 'canceled';
    else if (s.status === 'complete') status = pi ? fromIntent(pi) : 'succeeded';
    return {
      id: s.id,
      status,
      confirmationUrl: status === 'pending' ? (s.url ?? undefined) : undefined,
      paymentMethodId:
        pi?.customer && pi.payment_method ? `${pi.customer}:${pi.payment_method}` : undefined,
      raw: s,
    };
  }

  /** PaymentIntent, стоящий за платежом (у сессии — после оплаты). */
  private async intentId(id: string): Promise<string> {
    if (id.startsWith('pi_')) return id;
    const s = await this.call<Session>(`/checkout/sessions/${id}`);
    const pi = typeof s.payment_intent === 'string' ? s.payment_intent : s.payment_intent?.id;
    if (!pi) throw new Error('Stripe: у сессии нет платежа');
    return pi;
  }

  async create(i: CreatePaymentInput): Promise<ProviderPayment> {
    const meta = Object.fromEntries(
      Object.entries(i.metadata).map(([k, v]) => [`metadata[${k}]`, v]),
    );
    if (i.paymentMethodId) {
      // Автопродление: списание по сохранённой карте без участия пользователя.
      const [customer, pm] = i.paymentMethodId.split(':');
      const pi = await this.call<Intent>(
        '/payment_intents',
        {
          amount: String(i.amount),
          currency: this.currency,
          customer: customer!,
          payment_method: pm!,
          off_session: 'true',
          confirm: 'true',
          description: i.description,
          ...meta,
        },
        i.idempotenceKey,
      );
      return { id: pi.id, status: fromIntent(pi), paymentMethodId: i.paymentMethodId, raw: pi };
    }
    const back = new URL(i.returnUrl);
    const s = await this.call<Session>(
      '/checkout/sessions',
      {
        mode: 'payment',
        success_url: i.returnUrl,
        cancel_url: `${back.origin}${back.pathname}`,
        'line_items[0][quantity]': '1',
        'line_items[0][price_data][currency]': this.currency,
        'line_items[0][price_data][unit_amount]': String(i.amount),
        'line_items[0][price_data][product_data][name]': i.description.slice(0, 120),
        // Залог — холд: деньги замораживаются и списываются только при ущербе.
        'payment_intent_data[capture_method]': i.capture ? 'automatic' : 'manual',
        ...(i.savePaymentMethod && {
          customer_creation: 'always',
          'payment_intent_data[setup_future_usage]': 'off_session',
        }),
        ...meta,
      },
      i.idempotenceKey,
    );
    return this.fromSession(s);
  }

  async get(id: string): Promise<ProviderPayment> {
    if (id.startsWith('pi_')) {
      const pi = await this.call<Intent>(`/payment_intents/${id}`);
      return { id, status: fromIntent(pi), raw: pi };
    }
    return this.fromSession(
      await this.call<Session>(`/checkout/sessions/${id}?expand[]=payment_intent`),
    );
  }

  async capture(id: string, amount: number, key: string): Promise<ProviderPayment> {
    const pi = await this.call<Intent>(
      `/payment_intents/${await this.intentId(id)}/capture`,
      { amount_to_capture: String(amount) },
      key,
    );
    return { id, status: fromIntent(pi), raw: pi };
  }

  async cancel(id: string, key: string): Promise<ProviderPayment> {
    if (!id.startsWith('pi_')) {
      const s = await this.call<Session>(`/checkout/sessions/${id}`);
      if (s.status === 'open') {
        await this.call(`/checkout/sessions/${id}/expire`, {}, key);
        return { id, status: 'canceled' };
      }
    }
    const pi = await this.call<Intent>(
      `/payment_intents/${await this.intentId(id)}/cancel`,
      {},
      key,
    );
    return { id, status: fromIntent(pi), raw: pi };
  }

  async refund(id: string, amount: number, key: string) {
    return this.call<{ id: string; status: string }>(
      '/refunds',
      { payment_intent: await this.intentId(id), amount: String(amount) },
      key,
    );
  }
}
