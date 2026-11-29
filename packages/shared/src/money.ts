/**
 * Суммы хранятся в минимальных единицах (тийины, 1/100 сума), целым числом (D-18, D-40).
 * Вывод — целые сумы с пробелами между разрядами: «68 000 сум».
 */
export function formatMoney(minorUnits: number, locale = 'ru-RU'): string {
  if (!Number.isInteger(minorUnits)) {
    throw new TypeError(`Сумма должна быть целым числом тийинов, получено: ${minorUnits}`);
  }
  return `${Math.round(minorUnits / 100).toLocaleString(locale)} сум`;
}
