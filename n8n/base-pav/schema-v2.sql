-- Schéma v2 (19/12/2026) : comptes (tous les codes, hachés), points de collecte, relevés (sans photo : seulement le lien).
SET search_path = pav;
CREATE TABLE IF NOT EXISTS comptes (commune text NOT NULL, code_hash text NOT NULL, nom text, actif boolean, role text, agenda text, salles text, email text, pseudo text, podium boolean, vue text, copie_le timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (commune, code_hash));
CREATE TABLE IF NOT EXISTS points (commune text NOT NULL, site_code text NOT NULL, flux text NOT NULL, nom text, lat double precision, lon double precision, nb_unites integer, actif text, donnees jsonb, copie_le timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (commune, site_code, flux));
CREATE TABLE IF NOT EXISTS releves (commune text NOT NULL, uuid_photo text NOT NULL, flux text NOT NULL, horodatage timestamptz, site_code text, lien_photo text, donnees jsonb, copie_le timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (commune, uuid_photo, flux));
CREATE INDEX IF NOT EXISTS releves_point ON releves (commune, site_code, horodatage);
