-- Portail étape B (20/12) : onglets d'agenda et de salles d'une commune.
WITH o AS (SELECT DISTINCT ON (onglet) * FROM json_to_recordset($2::json) AS x(onglet text, lignes jsonb)),
u AS (INSERT INTO pav.onglets_commune (commune, onglet, lignes, copie_le) SELECT $1, onglet, lignes, now() FROM o
  ON CONFLICT (commune, onglet) DO UPDATE SET lignes = EXCLUDED.lignes, copie_le = now() RETURNING onglet, jsonb_array_length(lignes) AS n)
SELECT $1 AS commune, string_agg(onglet || ' ' || n, ', ') AS onglets FROM u;
