-- Agents (20/12) : comptes d'une commune recopiés depuis l'onglet Releveurs (ajouts, modifications, retraits), comme la copie de nuit.
WITH c AS (SELECT encode(sha256(convert_to(x.code, 'UTF8')), 'hex') AS code_hash, x.* FROM json_to_recordset($2::json) AS x(code text, nom text, actif bool, role text, agenda text, salles text, email text, pseudo text, podium bool, vue text, points text, agenda_id text, groupes text)),
c1 AS (SELECT DISTINCT ON (code_hash) * FROM c),
dc AS (DELETE FROM pav.comptes t WHERE t.commune = $1 AND NOT EXISTS (SELECT 1 FROM c1 WHERE c1.code_hash = t.code_hash) RETURNING 1),
uc AS (INSERT INTO pav.comptes (commune, code_hash, nom, actif, role, agenda, salles, email, pseudo, podium, vue, points, agenda_id, groupes, copie_le)
  SELECT $1, code_hash, nom, actif, role, agenda, salles, email, pseudo, podium, vue, points, agenda_id, groupes, now() FROM c1
  ON CONFLICT (commune, code_hash) DO UPDATE SET nom = EXCLUDED.nom, actif = EXCLUDED.actif, role = EXCLUDED.role, agenda = EXCLUDED.agenda, salles = EXCLUDED.salles, email = EXCLUDED.email, pseudo = EXCLUDED.pseudo, podium = EXCLUDED.podium, vue = EXCLUDED.vue, points = EXCLUDED.points, agenda_id = EXCLUDED.agenda_id, groupes = EXCLUDED.groupes, copie_le = now() RETURNING 1)
SELECT $1 AS commune, (SELECT count(*) FROM uc) AS comptes, (SELECT count(*) FROM dc) AS retires;
