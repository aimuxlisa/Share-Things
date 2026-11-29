/**
 * Блокировка входа по паролю: 10 неудач за 15 минут → вход закрыт на 15 минут (SPEC § 6).
 * Хранится в памяти процесса: для одного инстанса API на Render этого достаточно.
 */
export class LoginLockout {
  private failures = new Map<string, number[]>();

  constructor(
    private readonly maxFailures = 10,
    private readonly windowMs = 15 * 60_000,
    private readonly now: () => number = Date.now,
  ) {}

  /** Сколько миллисекунд осталось до разблокировки; 0 — не заблокирован. */
  lockedFor(key: string): number {
    const recent = this.recent(key);
    if (recent.length < this.maxFailures) return 0;
    return Math.max(0, recent[recent.length - this.maxFailures]! + this.windowMs - this.now());
  }

  fail(key: string) {
    this.failures.set(key, [...this.recent(key), this.now()]);
  }

  reset(key: string) {
    this.failures.delete(key);
  }

  private recent(key: string): number[] {
    const from = this.now() - this.windowMs;
    return (this.failures.get(key) ?? []).filter((t) => t > from);
  }
}
