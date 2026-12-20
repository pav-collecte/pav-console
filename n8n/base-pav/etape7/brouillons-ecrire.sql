-- Brouillons (20/12, v13) : enregistrement ou suppression. $1 op (ecrire | supprimer), $2 id, $3 nom, $4 maj, $5 donnees (JSON sans logo), $6 logo.
WITH d AS (DELETE FROM pav.brouillons WHERE $1::text = 'supprimer' AND id = $2 RETURNING 1),
u AS (INSERT INTO pav.brouillons (id, nom, maj, donnees, logo) SELECT $2, $3, $4, $5::jsonb, nullif($6::text, '') WHERE $1::text = 'ecrire'
  ON CONFLICT (id) DO UPDATE SET nom = EXCLUDED.nom, maj = EXCLUDED.maj, donnees = EXCLUDED.donnees, logo = EXCLUDED.logo RETURNING 1)
SELECT (SELECT count(*) FROM d)::int + (SELECT count(*) FROM u)::int AS lignes;
