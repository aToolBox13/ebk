
ALTER TABLE public.players ADD COLUMN IF NOT EXISTS ticker text;

WITH base AS (
  SELECT
    id,
    name,
    price,
    UPPER(REGEXP_REPLACE(
      SPLIT_PART(name, ' ', GREATEST(1, array_length(string_to_array(name, ' '), 1))),
      '[^A-Za-z]', '', 'g'
    )) AS lastname
  FROM public.players
),
picks AS (
  SELECT
    id,
    LEFT(NULLIF(lastname, ''), 3) AS base3,
    lastname,
    ROW_NUMBER() OVER (
      PARTITION BY LEFT(NULLIF(lastname, ''), 3)
      ORDER BY price DESC NULLS LAST, name ASC
    ) AS dup
  FROM base
)
UPDATE public.players p
SET ticker = CASE
  WHEN pk.base3 IS NULL OR pk.base3 = '' THEN 'PLR' || pk.dup::text
  WHEN pk.dup = 1 THEN pk.base3
  ELSE LEFT(pk.base3 || pk.dup::text, 5)
END
FROM picks pk
WHERE p.id = pk.id
  AND (p.ticker IS NULL OR p.ticker = '');

CREATE UNIQUE INDEX IF NOT EXISTS players_ticker_key ON public.players (ticker) WHERE ticker IS NOT NULL;
