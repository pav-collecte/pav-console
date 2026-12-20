-- Schéma v13 (20/12/2026) : brouillons de commune de la console, uniquement dans la base (repris de l'onglet Brouillons).
-- donnees = le brouillon sans son logo ; logo = adresse du petit fichier Drive (« drive:<id> ») ou adresse web : jamais d'image en base.
SET ROLE pav;
CREATE TABLE IF NOT EXISTS pav.brouillons (
  id      text PRIMARY KEY,
  nom     text NOT NULL,
  maj     text,
  donnees jsonb NOT NULL,
  logo    text,
  cree_le timestamptz NOT NULL DEFAULT now()
);
SELECT 'schema v13 ok' AS etat;
