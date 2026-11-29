-- Расширения, которые нужны модели данных (SPEC D-03, D-26).
-- pg_trgm      — нечёткий поиск по названию вещи
-- btree_gist   — exclusion constraint против пересечения броней
-- cube + earthdistance — поиск вещей в радиусе
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS btree_gist;
CREATE EXTENSION IF NOT EXISTS cube;
CREATE EXTENSION IF NOT EXISTS earthdistance;
