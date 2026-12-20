-- Étape 5d (20/12) : publication — onglet Parametres de la commune lu dans la base (une ligne par réglage, comme le nœud Google).
SELECT cle, coalesce(valeur, '') AS valeur, coalesce(description, '') AS description
FROM pav.parametres WHERE commune = lower(btrim($1)) ORDER BY cle;
