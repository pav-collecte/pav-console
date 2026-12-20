-- Collecte (20/12) : envoi annulé depuis l'appli → relevés retirés de la base, et photos oubliées (elles pourront être renvoyées).
WITH r AS (DELETE FROM pav.releves WHERE commune = lower(btrim($1)) AND uuid_photo = ANY(SELECT json_array_elements_text($2::json)) RETURNING 1),
     p AS (DELETE FROM pav.photos_recues WHERE commune = lower(btrim($1)) AND uuid = ANY(SELECT json_array_elements_text($3::json)) RETURNING 1)
SELECT (SELECT count(*) FROM r) AS releves, (SELECT count(*) FROM p) AS photos;
