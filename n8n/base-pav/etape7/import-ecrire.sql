-- Import unique des barèmes (20/12, v12) : n'écrase rien de ce qui est déjà en base.
WITH x AS (SELECT * FROM json_to_recordset($1::json) AS r(commune text, version text, depuis text, nom text, bareme text, creee_le text)),
u AS (INSERT INTO pav.baremes (commune, version, depuis, nom, bareme, creee_le) SELECT lower(btrim(commune)), version, depuis, nom, bareme, creee_le FROM x
  ON CONFLICT (commune, version) DO NOTHING RETURNING 1)
SELECT (SELECT count(*) FROM u)::int AS importees, ((SELECT count(*) FROM pav.baremes) + (SELECT count(*) FROM u))::int AS en_base;
