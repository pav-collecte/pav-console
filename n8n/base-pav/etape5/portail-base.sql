-- Portail étape A (20/12) : classeur commun lu dans la base, sous la forme de la lecture Google
-- (valueRanges : 0 Admin (partie publique), 1 Communes, 2 Agenda_Communes, 3 Salles_Communes, 4 Portail_Communes).
SELECT jsonb_build_array(
  jsonb_build_object('values', coalesce((SELECT lignes FROM pav.classeur_commun WHERE onglet = 'Admin_public'), '[]'::jsonb)),
  jsonb_build_object('values', coalesce((SELECT lignes FROM pav.classeur_commun WHERE onglet = 'Communes'), '[]'::jsonb)),
  jsonb_build_object('values', coalesce((SELECT lignes FROM pav.classeur_commun WHERE onglet = 'Agenda_Communes'), '[]'::jsonb)),
  jsonb_build_object('values', coalesce((SELECT lignes FROM pav.classeur_commun WHERE onglet = 'Salles_Communes'), '[]'::jsonb)),
  jsonb_build_object('values', coalesce((SELECT lignes FROM pav.classeur_commun WHERE onglet = 'Portail_Communes'), '[]'::jsonb))
) AS "valueRanges", (SELECT count(*)::int FROM pav.classeur_commun WHERE onglet IN ('Admin_public', 'Communes', 'Agenda_Communes', 'Salles_Communes', 'Portail_Communes')) AS n;
