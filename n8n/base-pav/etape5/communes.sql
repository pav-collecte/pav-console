-- Étape 5 (20/12) : communes (onglets Communes + Portail_Communes) et modèle commun (« modele.* » sous « _modele »).
WITH c AS (SELECT DISTINCT ON (commune) * FROM json_to_recordset($1::json) AS x(commune text, donnees jsonb, portail jsonb)),
dc AS (DELETE FROM pav.communes t WHERE NOT EXISTS (SELECT 1 FROM c WHERE c.commune = t.commune) RETURNING 1),
uc AS (INSERT INTO pav.communes (commune, donnees, portail, copie_le) SELECT commune, donnees, portail, now() FROM c
  ON CONFLICT (commune) DO UPDATE SET donnees = EXCLUDED.donnees, portail = EXCLUDED.portail, copie_le = now() RETURNING 1),
m AS (SELECT DISTINCT ON (cle) * FROM json_to_recordset($2::json) AS x(cle text, valeur text, description text)),
dm AS (DELETE FROM pav.parametres t WHERE t.commune = '_modele' AND NOT EXISTS (SELECT 1 FROM m WHERE m.cle = t.cle) RETURNING 1),
um AS (INSERT INTO pav.parametres (commune, cle, valeur, description, copie_le) SELECT '_modele', cle, valeur, description, now() FROM m
  ON CONFLICT (commune, cle) DO UPDATE SET valeur = EXCLUDED.valeur, description = EXCLUDED.description, copie_le = now() RETURNING 1),
o AS (SELECT DISTINCT ON (onglet) * FROM json_to_recordset($3::json) AS x(onglet text, lignes jsonb)),
uo AS (INSERT INTO pav.classeur_commun (onglet, lignes, copie_le) SELECT onglet, lignes, now() FROM o
  ON CONFLICT (onglet) DO UPDATE SET lignes = EXCLUDED.lignes, copie_le = now() RETURNING 1),
-- v10 : empreintes des codes administrateur ($4 absent = rien ne change ; $4 = [] = empreintes retirées).
a AS (SELECT DISTINCT ON (cle) * FROM json_to_recordset(coalesce($4, '[]')::json) AS x(cle text, code text)),
da AS (DELETE FROM pav.empreintes t WHERE $4::text IS NOT NULL AND NOT EXISTS (SELECT 1 FROM a WHERE a.cle = t.cle) RETURNING 1),
ua AS (INSERT INTO pav.empreintes (cle, empreinte, copie_le) SELECT cle, encode(sha256(convert_to(btrim(code), 'UTF8')), 'hex'), now() FROM a WHERE length(btrim(code)) >= 8
  ON CONFLICT (cle) DO UPDATE SET empreinte = EXCLUDED.empreinte, copie_le = now() RETURNING 1)
INSERT INTO pav.copies (commune, quoi, lignes)
SELECT '*', 'communes ' || (SELECT count(*) FROM uc) || ', onglets ' || (SELECT count(*) FROM uo) || ', modele ' || (SELECT count(*) FROM um) || ', empreintes ' || (SELECT count(*) FROM ua) || ' (retires ' || ((SELECT count(*) FROM dc) + (SELECT count(*) FROM dm)) || ')',
  (SELECT count(*) FROM uc) + (SELECT count(*) FROM um)
RETURNING commune, quoi, lignes;
