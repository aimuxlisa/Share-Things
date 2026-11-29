/**
 * Настройки демо-данных (D-23). Чтобы сменить город, замените CITY и DISTRICTS.
 * Координаты — примерные центры районов; вещи разбрасываются вокруг них.
 */
export const CITY = 'Ташкент';

export const DISTRICTS: { name: string; lat: number; lng: number }[] = [
  { name: 'Юнусабад', lat: 41.367, lng: 69.287 },
  { name: 'Мирзо-Улугбек', lat: 41.338, lng: 69.334 },
  { name: 'Чиланзар', lat: 41.276, lng: 69.204 },
  { name: 'Яккасарай', lat: 41.287, lng: 69.258 },
  { name: 'Шайхантахур', lat: 41.326, lng: 69.232 },
  { name: 'Алмазар', lat: 41.356, lng: 69.215 },
  { name: 'Мирабад', lat: 41.293, lng: 69.282 },
  { name: 'Яшнабад', lat: 41.29, lng: 69.33 },
  { name: 'Сергели', lat: 41.226, lng: 69.218 },
  { name: 'Учтепа', lat: 41.296, lng: 69.168 },
  { name: 'Бектемир', lat: 41.208, lng: 69.333 },
];

/** Зерно генератора: одинаковые данные при каждом запуске. */
export const SEED = 20261127;

export const COUNTS = { users: 20, items: 80, bookings: 40 } as const;
