-- Étape 5 (20/12) : onglet Parametres d'une commune.
WITH p AS (SELECT DISTINCT ON (cle) * FROM json_to_recordset($2::json) AS x(cle text, valeur text, description text, rang int)),
dp AS (DELETE FROM pav.parametres t WHERE t.commune = $1 AND NOT EXISTS (SELECT 1 FROM p WHERE p.cle = t.cle) RETURNING 1),
up AS (INSERT INTO pav.parametres (commune, cle, valeur, description, rang, copie_le) SELECT $1, cle, valeur, description, rang, now() FROM p
  ON CONFLICT (commune, cle) DO UPDATE SET valeur = EXCLUDED.valeur, description = EXCLUDED.description, rang = EXCLUDED.rang, copie_le = now() RETURNING 1),
-- v11 : nombre de lignes écartées ($3 absent = inchangé).
mq AS (UPDATE pav.communes SET params_masques = nullif($3::text, '')::int WHERE commune = $1 AND $3::text IS NOT NULL RETURNING 1)
INSERT INTO pav.copies (commune, quoi, lignes)
SELECT $1, 'parametres ' || (SELECT count(*) FROM up) || ' (retires ' || (SELECT count(*) FROM dp) || ')', (SELECT count(*) FROM up)
RETURNING commune, quoi, lignes;
