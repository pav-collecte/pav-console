-- Collecte (20/12, étape C3) : les relevés de la commune lus dans la base, sous la forme des lignes de l'onglet Observations.
SELECT (donnees - 'lien_photo') || jsonb_build_object(
         'uuid_photo', uuid_photo, 'flux', flux,
         'site_code', coalesce(site_code, donnees->>'site_code', ''),
         'horodatage', coalesce(nullif(donnees->>'horodatage', ''), to_char(horodatage AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')),
         'lien_photo', CASE WHEN lien_photo LIKE 'drive:%' THEN 'https://drive.google.com/file/d/' || substr(lien_photo, 7) || '/view' ELSE coalesce(lien_photo, '') END
       ) AS ligne
FROM pav.releves WHERE commune = lower(btrim($1))
ORDER BY horodatage NULLS FIRST, uuid_photo, flux, rang;
