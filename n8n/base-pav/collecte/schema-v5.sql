-- Schéma v5 (20/12/2026) : une photo peut donner plusieurs lignes du même flux (plusieurs conteneurs) → colonne « rang » dans la clé.
SET ROLE pav;
ALTER TABLE pav.releves ADD COLUMN IF NOT EXISTS rang integer NOT NULL DEFAULT 1;
ALTER TABLE pav.releves DROP CONSTRAINT IF EXISTS releves_pkey;
ALTER TABLE pav.releves ADD PRIMARY KEY (commune, uuid_photo, flux, rang);
