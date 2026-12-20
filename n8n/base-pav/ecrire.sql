-- 19/12 (étape 7 bis) : la base fait foi pour les signalements ; la copie de nuit n'ajoute que ceux qui manquent (jamais de mise à jour ni de retrait).
WITH s AS (SELECT * FROM json_to_recordset($2::json) AS x(id text, cree_le timestamptz, categorie text, lat float8, lon float8, precision_m int, adresse text, lieu text, commentaire text, etat text, compteur int, priorite text, photo_url text, photo_apres_url text, message text, transmis text, par text, maj timestamptz, efface text)),
us AS (INSERT INTO pav.signalements (commune, id, cree_le, categorie, lat, lon, precision_m, adresse, lieu, commentaire, etat, compteur, priorite, photo_url, photo_apres_url, message, transmis, par, maj, efface, copie_le)
  SELECT $1, id, cree_le, categorie, lat, lon, precision_m, adresse, lieu, commentaire, etat, compteur, priorite, photo_url, photo_apres_url, message, transmis, par, maj, efface, now() FROM s
  ON CONFLICT (commune, id) DO NOTHING RETURNING 1),
r AS (SELECT encode(sha256(convert_to(x.code, 'UTF8')), 'hex') AS code_hash, x.* FROM json_to_recordset($3::json) AS x(code text, prenom text, actif bool, etat text, par text, lat float8, lon float8, adresse text, jeu bool, depuis timestamptz)),
dr AS (DELETE FROM pav.referents t WHERE t.commune = $1 AND NOT EXISTS (SELECT 1 FROM r WHERE r.code_hash = t.code_hash) RETURNING 1),
ur AS (INSERT INTO pav.referents (commune, code_hash, prenom, actif, etat, par, lat, lon, adresse, jeu, depuis, copie_le)
  SELECT $1, code_hash, prenom, actif, etat, par, lat, lon, adresse, jeu, depuis, now() FROM r
  ON CONFLICT (commune, code_hash) DO UPDATE SET prenom = EXCLUDED.prenom, actif = EXCLUDED.actif, etat = EXCLUDED.etat, par = EXCLUDED.par, lat = EXCLUDED.lat, lon = EXCLUDED.lon, adresse = EXCLUDED.adresse, jeu = EXCLUDED.jeu, depuis = EXCLUDED.depuis, copie_le = now() RETURNING 1)
-- 20/12 : les messages ne vivent plus que dans la base (plus aucune copie depuis l'onglet Messages).
INSERT INTO pav.copies (commune, quoi, lignes)
SELECT $1, 'signalements ' || (SELECT count(*) FROM us) || ', referents ' || (SELECT count(*) FROM ur) 
  || ' (retires ' || (SELECT count(*) FROM dr) || ')' || CASE WHEN $4::text IS NULL THEN '' ELSE '' END,
  (SELECT count(*) FROM us) + (SELECT count(*) FROM ur)
RETURNING commune, quoi, lignes;
