-- Observations (20/12) : tous les relevés de la base, pour recopier dans l'onglet Observations ceux qui y manquent.
SELECT commune, uuid_photo, flux, rang, horodatage, site_code, lien_photo, donnees FROM pav.releves
ORDER BY commune, horodatage NULLS FIRST, uuid_photo, flux, rang;
