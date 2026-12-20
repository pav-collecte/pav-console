-- Barèmes (20/12, v12) : création, correction ou suppression d'une version, dans la base seulement.
-- $1 op (creer | modifier | supprimer), $2 commune (« _modele » pour le modèle), $3 version, $4 depuis, $5 nom, $6 barème (JSON ou « modele »), $7 creee_le.
WITH d AS (DELETE FROM pav.baremes WHERE $1::text = 'supprimer' AND commune = lower(btrim($2)) AND version = $3 RETURNING 1),
u AS (INSERT INTO pav.baremes (commune, version, depuis, nom, bareme, creee_le, maj)
  SELECT lower(btrim($2)), $3, $4, $5, $6, $7, now() WHERE $1::text IN ('creer', 'modifier')
  ON CONFLICT (commune, version) DO UPDATE SET depuis = EXCLUDED.depuis, nom = EXCLUDED.nom, bareme = EXCLUDED.bareme, creee_le = EXCLUDED.creee_le, maj = now() RETURNING 1)
SELECT (SELECT count(*) FROM d)::int + (SELECT count(*) FROM u)::int AS lignes;
