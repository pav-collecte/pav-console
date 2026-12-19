-- Schéma v3 (19/12/2026, étape 7 bis : la base fait foi pour les signalements). À lancer en tant que propriétaire (SET ROLE pav).
SET search_path = pav;
ALTER TABLE signalements ADD COLUMN IF NOT EXISTS appareils text, ADD COLUMN IF NOT EXISTS email text;
CREATE TABLE IF NOT EXISTS a_recopier (id bigserial PRIMARY KEY, commune text NOT NULL, classeur text NOT NULL, onglet text NOT NULL, sig_id text,
  ligne jsonb NOT NULL, essais integer NOT NULL DEFAULT 0, cree_le timestamptz NOT NULL DEFAULT now(), essai_le timestamptz);
CREATE INDEX IF NOT EXISTS a_recopier_sig ON a_recopier (commune, sig_id);
