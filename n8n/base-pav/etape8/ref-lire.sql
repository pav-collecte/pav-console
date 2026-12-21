-- Inversion des points, étape 2 (21/12) : le Référentiel de la commune lu dans la base (la base fait foi),
-- avec le préfixe des codes (Parametres) et les codes déjà relevés (Observations, dans pav.releves). $1 = commune.
SELECT o.lignes,
  (SELECT p.valeur FROM pav.parametres p WHERE p.commune = o.commune AND p.cle = 'commune.prefixeCode') AS prefixe,
  (SELECT coalesce(json_agg(DISTINCT upper(btrim(r.site_code))), '[]'::json) FROM pav.releves r WHERE r.commune = o.commune AND coalesce(btrim(r.site_code), '') <> '') AS obs
FROM pav.onglets_commune o WHERE o.commune = lower(btrim($1)) AND o.onglet = 'Referentiel';
