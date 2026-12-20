-- Portail étape B (20/12) : lecture « classeur de la commune » faite dans la base, sous la forme de la lecture Google
-- (plages nommées Releveurs, Agenda_Groupes, Agenda_Evenements, Salles_Reservations). Releveurs vient de pav.comptes :
-- seul le code de la personne qui se connecte y figure (retrouvé par son empreinte) ; les autres lignes portent « #n »,
-- qui ne peut pas servir de code (refusé par l'appli). $1 commune, $2 code saisi.
WITH c AS (SELECT *, row_number() OVER (ORDER BY nom, code_hash) AS rn FROM pav.comptes WHERE commune = lower(btrim($1))),
rel AS (SELECT jsonb_build_object('range', 'Releveurs!A:K', 'values',
  jsonb_build_array(jsonb_build_array('code', 'nom', 'actif', 'role', 'agenda', 'id', 'groupes', 'jeton_ics', 'salles', 'points', 'email'))
  || coalesce((SELECT jsonb_agg(jsonb_build_array(
       CASE WHEN btrim($2) <> '' AND code_hash = encode(sha256(convert_to(upper(btrim($2)), 'UTF8')), 'hex') THEN upper(btrim($2)) ELSE '#' || rn END,
       coalesce(nom, ''), CASE WHEN actif IS FALSE THEN 'non' ELSE 'oui' END, coalesce(role, ''), coalesce(agenda, ''),
       coalesce(agenda_id, ''), coalesce(groupes, ''), '', coalesce(salles, ''), coalesce(points, ''), coalesce(email, '')) ORDER BY rn) FROM c), '[]'::jsonb)) AS v)
SELECT jsonb_build_array((SELECT v FROM rel)) || coalesce((SELECT jsonb_agg(jsonb_build_object('range', onglet || '!A1', 'values', lignes) ORDER BY onglet)
         FROM pav.onglets_commune WHERE commune = lower(btrim($1))), '[]'::jsonb) AS "valueRanges",
  (SELECT count(*)::int FROM c) AS comptes,
  EXISTS (SELECT 1 FROM pav.onglets_commune WHERE commune = lower(btrim($1)) AND onglet = 'Agenda_Evenements') AS a_agenda,
  EXISTS (SELECT 1 FROM pav.onglets_commune WHERE commune = lower(btrim($1)) AND onglet = 'Salles_Reservations') AS a_salles;
