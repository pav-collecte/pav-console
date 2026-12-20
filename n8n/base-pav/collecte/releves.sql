-- Collecte (20/12, étape C2) : les relevés d'une photo écrits dans la base AVANT l'onglet Observations (photo : lien seulement).
INSERT INTO pav.releves (commune, uuid_photo, flux, rang, horodatage, site_code, lien_photo, donnees, copie_le)
SELECT lower(btrim($1)), x.uuid_photo, x.flux, x.rang, x.horodatage, x.site_code, x.lien_photo, x.donnees, now()
FROM json_to_recordset($2::json) AS x(uuid_photo text, flux text, rang integer, horodatage timestamptz, site_code text, lien_photo text, donnees jsonb)
ON CONFLICT (commune, uuid_photo, flux, rang) DO UPDATE SET horodatage = EXCLUDED.horodatage, site_code = EXCLUDED.site_code, lien_photo = EXCLUDED.lien_photo, donnees = EXCLUDED.donnees, copie_le = now()
RETURNING 1;
