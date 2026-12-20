-- Étape 5c : points suivis des agents d'une commune (les comptes eux-mêmes sont écrits par la console et la copie de nuit).
WITH a AS (SELECT encode(sha256(convert_to(x.code, 'UTF8')), 'hex') AS code_hash, x.points, x.agenda_id, x.groupes FROM json_to_recordset($2::json) AS x(code text, points text, agenda_id text, groupes text)),
u AS (UPDATE pav.comptes t SET points = a.points, agenda_id = a.agenda_id, groupes = a.groupes FROM a WHERE t.commune = $1 AND t.code_hash = a.code_hash
  AND (t.points, t.agenda_id, t.groupes) IS DISTINCT FROM (a.points, a.agenda_id, a.groupes) RETURNING 1)
SELECT $1 AS commune, (SELECT count(*) FROM u) AS points_maj;
