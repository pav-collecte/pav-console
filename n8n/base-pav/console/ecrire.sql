WITH c AS (SELECT encode(sha256(convert_to(x.code, 'UTF8')), 'hex') AS code_hash, x.* FROM json_to_recordset($2::json) AS x(code text, nom text, actif bool, role text, agenda text, salles text, email text, pseudo text, podium bool, vue text)),
rn AS (SELECT encode(sha256(convert_to(x.ancien, 'UTF8')), 'hex') AS h_old, encode(sha256(convert_to(x.nouveau, 'UTF8')), 'hex') AS h_new FROM json_to_recordset($4::json) AS x(ancien text, nouveau text)),
d AS (SELECT encode(sha256(convert_to(x, 'UTF8')), 'hex') AS h FROM json_array_elements_text($3::json) AS x),
pseudo_old AS (SELECT t.pseudo, rn.h_new FROM pav.comptes t JOIN rn ON t.commune = $1 AND t.code_hash = rn.h_old),
uc AS (INSERT INTO pav.comptes AS t (commune, code_hash, nom, actif, role, agenda, salles, email, pseudo, podium, vue, copie_le)
  SELECT $1, c.code_hash, c.nom, c.actif, c.role, c.agenda, c.salles, c.email, COALESCE(c.pseudo, (SELECT p.pseudo FROM pseudo_old p WHERE p.h_new = c.code_hash LIMIT 1)), c.podium, c.vue, now() FROM c
  ON CONFLICT (commune, code_hash) DO UPDATE SET nom = EXCLUDED.nom, actif = EXCLUDED.actif, role = EXCLUDED.role, agenda = EXCLUDED.agenda, salles = EXCLUDED.salles, email = EXCLUDED.email, pseudo = COALESCE(EXCLUDED.pseudo, t.pseudo), podium = EXCLUDED.podium, vue = EXCLUDED.vue, copie_le = now() RETURNING 1),
ur AS (UPDATE pav.referents r SET actif = c.actif, prenom = left(c.nom, 60), copie_le = now() FROM c WHERE r.commune = $1 AND r.code_hash = c.code_hash RETURNING 1),
rr AS (UPDATE pav.referents r SET code_hash = rn.h_new, actif = c.actif, prenom = left(c.nom, 60), copie_le = now() FROM rn JOIN c ON c.code_hash = rn.h_new WHERE r.commune = $1 AND r.code_hash = rn.h_old RETURNING 1),
rc AS (DELETE FROM pav.comptes t USING rn WHERE t.commune = $1 AND t.code_hash = rn.h_old RETURNING 1),
dc AS (DELETE FROM pav.comptes t USING d WHERE t.commune = $1 AND t.code_hash = d.h RETURNING 1),
dr AS (DELETE FROM pav.referents t USING d WHERE t.commune = $1 AND t.code_hash = d.h RETURNING 1)
SELECT (SELECT count(*) FROM uc) AS comptes, (SELECT count(*) FROM ur) + (SELECT count(*) FROM rr) AS referents, (SELECT count(*) FROM dc) + (SELECT count(*) FROM dr) + (SELECT count(*) FROM rc) AS supprimes;
