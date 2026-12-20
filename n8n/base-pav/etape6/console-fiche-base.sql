-- Console (20/12, v11) : paramètres de la commune pour la fiche, dans l'ordre de l'onglet. $1 = commune.
SELECT (SELECT params_masques FROM pav.communes WHERE commune = lower(btrim($1))) AS masques,
  (SELECT count(*) FILTER (WHERE rang IS NULL)::int FROM pav.parametres WHERE commune = lower(btrim($1))) AS sans_rang,
  coalesce((SELECT jsonb_agg(jsonb_build_array(cle, coalesce(valeur, ''), coalesce(description, '')) ORDER BY rang, cle)
    FROM pav.parametres WHERE commune = lower(btrim($1))), '[]'::jsonb) AS lignes;
