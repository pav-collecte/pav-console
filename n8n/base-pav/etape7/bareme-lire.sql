-- Barèmes (20/12, v12) : versions d'une commune (« _modele » = modèle commun) sous la forme de la lecture Google (values, en-tête compris).
-- $1 = commune ou « _modele ».
SELECT jsonb_build_array(jsonb_build_array('version', 'depuis', 'nom', 'bareme', 'creee_le'))
  || coalesce((SELECT jsonb_agg(jsonb_build_array(version, depuis, coalesce(nom, ''), bareme, coalesce(creee_le, '')) ORDER BY depuis, version)
       FROM pav.baremes WHERE commune = lower(btrim($1))), '[]'::jsonb) AS "values";
