-- Console (20/12, v11) : onglet Referentiel de la commune (lignes brutes recopiées). $1 = commune.
SELECT coalesce((SELECT lignes FROM pav.onglets_commune WHERE commune = lower(btrim($1)) AND onglet = 'Referentiel'), '[]'::jsonb) AS lignes;
