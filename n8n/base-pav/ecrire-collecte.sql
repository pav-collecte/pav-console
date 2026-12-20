WITH c AS (SELECT encode(sha256(convert_to(x.code, 'UTF8')), 'hex') AS code_hash, x.* FROM json_to_recordset($2::json) AS x(code text, nom text, actif bool, role text, agenda text, salles text, email text, pseudo text, podium bool, vue text, points text, agenda_id text, groupes text)),
c1 AS (SELECT DISTINCT ON (code_hash) * FROM c),
dc AS (DELETE FROM pav.comptes t WHERE t.commune = $1 AND NOT EXISTS (SELECT 1 FROM c1 WHERE c1.code_hash = t.code_hash) RETURNING 1),
uc AS (INSERT INTO pav.comptes (commune, code_hash, nom, actif, role, agenda, salles, email, pseudo, podium, vue, points, agenda_id, groupes, copie_le)
  SELECT $1, code_hash, nom, actif, role, agenda, salles, email, pseudo, podium, vue, points, agenda_id, groupes, now() FROM c1
  ON CONFLICT (commune, code_hash) DO UPDATE SET nom = EXCLUDED.nom, actif = EXCLUDED.actif, role = EXCLUDED.role, agenda = EXCLUDED.agenda, salles = EXCLUDED.salles, email = EXCLUDED.email, pseudo = EXCLUDED.pseudo, podium = EXCLUDED.podium, vue = EXCLUDED.vue, points = EXCLUDED.points, agenda_id = EXCLUDED.agenda_id, groupes = EXCLUDED.groupes, copie_le = now() RETURNING 1),
p AS (SELECT DISTINCT ON (site_code, flux) * FROM json_to_recordset($3::json) AS x(site_code text, flux text, nom text, lat float8, lon float8, nb_unites int, actif text, donnees jsonb)),
dp AS (DELETE FROM pav.points t WHERE t.commune = $1 AND NOT EXISTS (SELECT 1 FROM p WHERE p.site_code = t.site_code AND p.flux = t.flux) RETURNING 1),
up AS (INSERT INTO pav.points (commune, site_code, flux, nom, lat, lon, nb_unites, actif, donnees, copie_le)
  SELECT $1, site_code, flux, nom, lat, lon, nb_unites, actif, donnees, now() FROM p
  ON CONFLICT (commune, site_code, flux) DO UPDATE SET nom = EXCLUDED.nom, lat = EXCLUDED.lat, lon = EXCLUDED.lon, nb_unites = EXCLUDED.nb_unites, actif = EXCLUDED.actif, donnees = EXCLUDED.donnees, copie_le = now() RETURNING 1),
o AS (SELECT * FROM json_to_recordset($4::json) AS x(uuid_photo text, flux text, rang integer, horodatage timestamptz, site_code text, lien_photo text, donnees jsonb)),
dobs AS (DELETE FROM pav.releves t WHERE t.commune = $1 AND NOT EXISTS (SELECT 1 FROM o WHERE o.uuid_photo = t.uuid_photo AND o.flux = t.flux AND o.rang = t.rang) RETURNING 1),
uo AS (INSERT INTO pav.releves (commune, uuid_photo, flux, rang, horodatage, site_code, lien_photo, donnees, copie_le)
  SELECT $1, uuid_photo, flux, rang, horodatage, site_code, lien_photo, donnees, now() FROM o
  ON CONFLICT (commune, uuid_photo, flux, rang) DO UPDATE SET horodatage = EXCLUDED.horodatage, site_code = EXCLUDED.site_code, lien_photo = EXCLUDED.lien_photo, donnees = EXCLUDED.donnees, copie_le = now() RETURNING 1)
INSERT INTO pav.copies (commune, quoi, lignes)
SELECT $1, 'comptes ' || (SELECT count(*) FROM uc) || ', points ' || (SELECT count(*) FROM up) || ', releves ' || (SELECT count(*) FROM uo)
  || ' (retires ' || ((SELECT count(*) FROM dc) + (SELECT count(*) FROM dp) + (SELECT count(*) FROM dobs)) || ')',
  (SELECT count(*) FROM uc) + (SELECT count(*) FROM up) + (SELECT count(*) FROM uo)
RETURNING commune, quoi, lignes;
