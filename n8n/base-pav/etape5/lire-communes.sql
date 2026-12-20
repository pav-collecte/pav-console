-- Étape 5d (20/12) : liste des communes lue dans la base (forme des lignes de l'onglet Communes). Vide → lecture Google.
SELECT $1 AS k, (SELECT jsonb_agg(donnees ORDER BY commune) FROM pav.communes WHERE donnees <> '{}'::jsonb) AS frais, NULL::jsonb AS secours;
