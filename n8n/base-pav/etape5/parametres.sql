-- Étape 5 (20/12) : onglet Parametres d'une commune.
WITH p AS (SELECT DISTINCT ON (cle) * FROM json_to_recordset($2::json) AS x(cle text, valeur text, description text)),
dp AS (DELETE FROM pav.parametres t WHERE t.commune = $1 AND NOT EXISTS (SELECT 1 FROM p WHERE p.cle = t.cle) RETURNING 1),
up AS (INSERT INTO pav.parametres (commune, cle, valeur, description, copie_le) SELECT $1, cle, valeur, description, now() FROM p
  ON CONFLICT (commune, cle) DO UPDATE SET valeur = EXCLUDED.valeur, description = EXCLUDED.description, copie_le = now() RETURNING 1)
INSERT INTO pav.copies (commune, quoi, lignes)
SELECT $1, 'parametres ' || (SELECT count(*) FROM up) || ' (retires ' || (SELECT count(*) FROM dp) || ')', (SELECT count(*) FROM up)
RETURNING commune, quoi, lignes;
