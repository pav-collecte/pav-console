-- Étape 5d (20/12) : onglet Parametres de la commune lu dans la base (cle, valeur, description). Vide → lecture Google.
SELECT $1 AS k, (SELECT jsonb_agg(jsonb_build_object('cle', cle, 'valeur', coalesce(valeur, ''), 'description', coalesce(description, '')) ORDER BY cle)
  FROM pav.parametres WHERE commune = lower(btrim($1))) AS frais, NULL::jsonb AS secours;
