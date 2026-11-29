/** Локальная база PGlite (D-27). Используется, когда DATABASE_URL не задан. */
export const LOCAL_DB_PORT = 5433;
export const LOCAL_DATABASE_URL = `postgresql://postgres:postgres@127.0.0.1:${LOCAL_DB_PORT}/postgres?sslmode=disable`;
