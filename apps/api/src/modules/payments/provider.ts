import { randomUUID } from 'node:crypto';

export type ProviderStatus = 'pending' | 'waiting_for_capture' | 'succeeded' | 'canceled';

export type ProviderPayment = {
  id: string;
  status: ProviderStatus;
  /** Куда отправить пользователя для оплаты (только у pending). */
  confirmationUrl?: string;
  /** Сохранённый способ оплаты для автопродления (TASKS 16.2). */
  paymentMethodId?: string;
  raw?: unknown;
};

export type CreatePaymentInput = {
  /** Копейки (D-18). */
  amount: number;
  capture: boolean;
  description: string;
  returnUrl: string;
  idempotenceKey: string;
  metadata: Record<string, string>;
  /** Сохранить карту для автопродления подписки. */
  savePaymentMethod?: boolean;
  /** Списать по сохранённому способу без участия пользователя (продление). */
  paymentMethodId?: string;
};

/** Провайдер скрыт за интерфейсом (D-05): ЮKassa, Stripe (D-42) или Mock. */
export interface PaymentProvider {
  readonly name: 'yookassa' | 'stripe' | 'mock';
  create(input: CreatePaymentInput): Promise<ProviderPayment>;
  get(id: string): Promise<ProviderPayment>;
  /** Списать холд целиком или частично (ущерб). */
  capture(id: string, amount: number, key: string): Promise<ProviderPayment>;
  /** Снять холд. */
  cancel(id: string, key: string): Promise<ProviderPayment>;
  refund(id: string, amount: number, key: string): Promise<{ id: string; status: string }>;
}

/** Копейки → «123.45» для ЮKassa. */
const value = (kopecks: number) => ({ value: (kopecks / 100).toFixed(2), currency: 'RUB' });

/** ЮKassa API v3 (https://yookassa.ru/developers/api). */
export class YooKassaProvider implements PaymentProvider {
  readonly name = 'yookassa';
  private readonly auth: string;

  constructor(shopId: string, secretKey: string) {
    this.auth = `Basic ${Buffer.from(`${shopId}:${secretKey}`).toString('base64')}`;
  }

  private async call<T>(path: string, body?: unknown, key?: string): Promise<T> {
    const res = await fetch(`https://api.yookassa.ru/v3${path}`, {
      method: body === undefined ? 'GET' : 'POST',
      headers: {
        Authorization: this.auth,
        'Content-Type': 'application/json',
        ...(key && { 'Idempotence-Key': key }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const json = (await res.json()) as T & { description?: string };
    if (!res.ok) throw new Error(`ЮKassa ${res.status}: ${json.description ?? 'ошибка'}`);
    return json;
  }

  private map(p: {
    id: string;
    status: ProviderStatus;
    confirmation?: { confirmation_url?: string };
    payment_method?: { id: string; saved?: boolean };
  }): ProviderPayment {
    return {
      id: p.id,
      status: p.status,
      confirmationUrl: p.confirmation?.confirmation_url,
      paymentMethodId: p.payment_method?.saved ? p.payment_method.id : undefined,
      raw: p,
    };
  }

  async create(i: CreatePaymentInput) {
    const p = await this.call<Parameters<YooKassaProvider['map']>[0]>(
      '/payments',
      {
        amount: value(i.amount),
        capture: i.capture,
        description: i.description.slice(0, 128),
        // По сохранённому способу ЮKassa списывает без подтверждения пользователя.
        ...(i.paymentMethodId
          ? { payment_method_id: i.paymentMethodId }
          : { confirmation: { type: 'redirect', return_url: i.returnUrl } }),
        ...(i.savePaymentMethod && { save_payment_method: true }),
        metadata: i.metadata,
      },
      i.idempotenceKey,
    );
    return this.map(p);
  }

  async get(id: string) {
    return this.map(await this.call(`/payments/${encodeURIComponent(id)}`));
  }

  async capture(id: string, amount: number, key: string) {
    return this.map(await this.call(`/payments/${id}/capture`, { amount: value(amount) }, key));
  }

  async cancel(id: string, key: string) {
    return this.map(await this.call(`/payments/${id}/cancel`, {}, key));
  }

  async refund(id: string, amount: number, key: string) {
    return this.call<{ id: string; status: string }>(
      '/refunds',
      { payment_id: id, amount: value(amount) },
      key,
    );
  }
}

/**
 * Офлайн-провайдер для разработки и тестов: «оплата» — страница /pay/mock на сайте.
 * Состояние в памяти процесса — после перезапуска API незавершённые mock-платежи теряются.
 */
export class MockProvider implements PaymentProvider {
  readonly name = 'mock';
  private readonly store = new Map<
    string,
    ProviderPayment & { capture: boolean; save?: boolean }
  >();
  private readonly byKey = new Map<string, string>();

  constructor(private readonly webUrl: string) {}

  private must(id: string) {
    const p = this.store.get(id);
    if (!p) throw new Error('Mock-платёж не найден');
    return p;
  }

  private out({
    capture: _c,
    save: _s,
    ...p
  }: ProviderPayment & { capture: boolean; save?: boolean }): ProviderPayment {
    return p;
  }

  async create(i: CreatePaymentInput) {
    const existing = this.byKey.get(i.idempotenceKey);
    if (existing) return this.out(this.must(existing));
    const id = `mock_${randomUUID()}`;
    if (i.paymentMethodId) {
      // Списание по сохранённому способу — сразу успешно, без страницы оплаты.
      this.store.set(id, {
        id,
        status: 'succeeded',
        capture: true,
        paymentMethodId: i.paymentMethodId,
      });
      this.byKey.set(i.idempotenceKey, id);
      return this.out(this.must(id));
    }
    const url = `${this.webUrl}/pay/mock?id=${id}&amount=${i.amount}&return=${encodeURIComponent(i.returnUrl)}`;
    this.store.set(id, {
      id,
      status: 'pending',
      confirmationUrl: url,
      capture: i.capture,
      save: i.savePaymentMethod,
    });
    this.byKey.set(i.idempotenceKey, id);
    return this.out(this.must(id));
  }

  async get(id: string) {
    return this.out(this.must(id));
  }

  /** Действие тестовой страницы оплаты. */
  complete(id: string, ok: boolean, restore?: { capture: boolean; save: boolean }) {
    // Платёж из памяти пропадает при перезапуске API (Render усыпляет сервис) — восстанавливаем по базе.
    if (!this.store.has(id) && restore) this.store.set(id, { id, status: 'pending', ...restore });
    const p = this.must(id);
    if (p.status !== 'pending') return;
    p.status = !ok ? 'canceled' : p.capture ? 'succeeded' : 'waiting_for_capture';
    if (ok && p.save) p.paymentMethodId = `mock_pm_${id}`;
    delete p.confirmationUrl;
  }

  /**
   * Холд, о котором mock не знает (перезапуск API, платежи из seed), считается действующим:
   * иначе спор по таким броням нельзя решить локально.
   */
  private held(id: string) {
    let p = this.store.get(id);
    if (!p) {
      p = { id, status: 'waiting_for_capture', capture: false };
      this.store.set(id, p);
    }
    return p;
  }

  async capture(id: string) {
    const p = this.held(id);
    if (p.status === 'waiting_for_capture') p.status = 'succeeded';
    return this.out(p);
  }

  async cancel(id: string) {
    const p = this.held(id);
    if (p.status === 'waiting_for_capture' || p.status === 'pending') p.status = 'canceled';
    return this.out(p);
  }

  async refund() {
    return { id: `mock_refund_${randomUUID()}`, status: 'succeeded' };
  }
}

export const newIdempotenceKey = () => randomUUID();
