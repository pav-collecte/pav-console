-- Schéma v9 (20/12/2026) : signalements et messages uniquement dans la base (plus dans les classeurs).
-- Vignettes et pièces jointes : petits fichiers sur Drive, la base ne garde que leur adresse (drive:<id>).
-- Messages : le référent est noté par l'empreinte de son code (ref_hash), jamais le code. Repères « lu » des fils dans referents.
-- Les messages de test existants sont effacés (décision de sixtine, 20/12 : « ce ne sont que des tests »).
SET ROLE pav;
ALTER TABLE pav.signalements ADD COLUMN IF NOT EXISTS vignette text, ADD COLUMN IF NOT EXISTS vignette_apres text;
ALTER TABLE pav.messages ADD COLUMN IF NOT EXISTS ref_hash text, ADD COLUMN IF NOT EXISTS pj text, ADD COLUMN IF NOT EXISTS vignette text;
ALTER TABLE pav.referents ADD COLUMN IF NOT EXISTS lu_ref timestamptz, ADD COLUMN IF NOT EXISTS lu_mairie timestamptz;
DELETE FROM pav.messages;
SELECT 'schema v9 ok' AS etat;
