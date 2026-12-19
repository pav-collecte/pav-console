WITH s AS (SELECT * FROM json_to_recordset($2::json) AS x(id text, cree_le timestamptz, categorie text, lat float8, lon float8, precision_m int, adresse text, lieu text, commentaire text, etat text, compteur int, priorite text, photo_url text, photo_apres_url text, message text, transmis text, par text, maj timestamptz, efface text)),
ds AS (DELETE FROM pav.signalements t WHERE t.commune = $1 AND NOT EXISTS (SELECT 1 FROM s WHERE s.id = t.id) RETURNING 1),
us AS (INSERT INTO pav.signalements (commune, id, cree_le, categorie, lat, lon, precision_m, adresse, lieu, commentaire, etat, compteur, priorite, photo_url, photo_apres_url, message, transmis, par, maj, efface, copie_le)
  SELECT $1, id, cree_le, categorie, lat, lon, precision_m, adresse, lieu, commentaire, etat, compteur, priorite, photo_url, photo_apres_url, message, transmis, par, maj, efface, now() FROM s
  ON CONFLICT (commune, id) DO UPDATE SET cree_le = EXCLUDED.cree_le, categorie = EXCLUDED.categorie, lat = EXCLUDED.lat, lon = EXCLUDED.lon, precision_m = EXCLUDED.precision_m, adresse = EXCLUDED.adresse, lieu = EXCLUDED.lieu, commentaire = EXCLUDED.commentaire, etat = EXCLUDED.etat, compteur = EXCLUDED.compteur, priorite = EXCLUDED.priorite, photo_url = EXCLUDED.photo_url, photo_apres_url = EXCLUDED.photo_apres_url, message = EXCLUDED.message, transmis = EXCLUDED.transmis, par = EXCLUDED.par, maj = EXCLUDED.maj, efface = EXCLUDED.efface, copie_le = now() RETURNING 1),
r AS (SELECT encode(sha256(convert_to(x.code, 'UTF8')), 'hex') AS code_hash, x.* FROM json_to_recordset($3::json) AS x(code text, prenom text, actif bool, etat text, par text, lat float8, lon float8, adresse text, jeu bool, depuis timestamptz)),
dr AS (DELETE FROM pav.referents t WHERE t.commune = $1 AND NOT EXISTS (SELECT 1 FROM r WHERE r.code_hash = t.code_hash) RETURNING 1),
ur AS (INSERT INTO pav.referents (commune, code_hash, prenom, actif, etat, par, lat, lon, adresse, jeu, depuis, copie_le)
  SELECT $1, code_hash, prenom, actif, etat, par, lat, lon, adresse, jeu, depuis, now() FROM r
  ON CONFLICT (commune, code_hash) DO UPDATE SET prenom = EXCLUDED.prenom, actif = EXCLUDED.actif, etat = EXCLUDED.etat, par = EXCLUDED.par, lat = EXCLUDED.lat, lon = EXCLUDED.lon, adresse = EXCLUDED.adresse, jeu = EXCLUDED.jeu, depuis = EXCLUDED.depuis, copie_le = now() RETURNING 1),
m AS (SELECT * FROM json_to_recordset($4::json) AS x(id text, ref text, date timestamptz, de text, auteur text, texte text, pj_nom text, pj_type text)),
dm AS (DELETE FROM pav.messages t WHERE t.commune = $1 AND NOT EXISTS (SELECT 1 FROM m WHERE m.id = t.id) RETURNING 1),
um AS (INSERT INTO pav.messages (commune, id, ref, date, de, auteur, texte, pj_nom, pj_type, copie_le)
  SELECT $1, id, ref, date, de, auteur, texte, pj_nom, pj_type, now() FROM m
  ON CONFLICT (commune, id) DO UPDATE SET ref = EXCLUDED.ref, date = EXCLUDED.date, de = EXCLUDED.de, auteur = EXCLUDED.auteur, texte = EXCLUDED.texte, pj_nom = EXCLUDED.pj_nom, pj_type = EXCLUDED.pj_type, copie_le = now() RETURNING 1)
INSERT INTO pav.copies (commune, quoi, lignes)
SELECT $1, 'signalements ' || (SELECT count(*) FROM us) || ', referents ' || (SELECT count(*) FROM ur) || ', messages ' || (SELECT count(*) FROM um)
  || ' (retires ' || ((SELECT count(*) FROM ds) + (SELECT count(*) FROM dr) + (SELECT count(*) FROM dm)) || ')',
  (SELECT count(*) FROM us) + (SELECT count(*) FROM ur) + (SELECT count(*) FROM um)
RETURNING commune, quoi, lignes;
