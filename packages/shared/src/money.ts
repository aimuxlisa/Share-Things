import { CURRENCY } from './config';

/**
 * Суммы хранятся в минимальных единицах (копейки), целым числом (D-18).
 * Форматирование — только на выводе.
 */
export function formatMoney(minorUnits: number, locale = 'ru-RU'): string {
  if (!Number.isInteger(minorUnits)) {
    throw new TypeError(`Сумма должна быть целым числом копеек, получено: ${minorUnits}`);
  }
  const major = minorUnits / 100;
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: CURRENCY,
    minimumFractionDigits: Number.isInteger(major) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(major);
}
