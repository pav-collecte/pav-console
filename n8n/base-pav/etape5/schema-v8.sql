-- Schéma v8 (20/12/2026, Portail étape B) : onglets d'agenda et de salles de chaque commune (lignes brutes, en-tête compris),
-- et identifiant / groupes d'agenda des comptes (colonnes F et G de Releveurs). Aucun code en clair.
SET ROLE pav;
CREATE TABLE IF NOT EXISTS pav.onglets_commune (commune text NOT NULL, onglet text NOT NULL, lignes jsonb NOT NULL,
  copie_le timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (commune, onglet));
ALTER TABLE pav.comptes ADD COLUMN IF NOT EXISTS agenda_id text, ADD COLUMN IF NOT EXISTS groupes text;
SELECT 'schema v8 ok' AS etat;
