-- Schéma v6 (20/12/2026, étape 5) : réglages des communes en base. Aucun code d'accès, mot de passe ni jeton :
-- l'onglet Admin du classeur commun n'est PAS copié (seules ses lignes « modele.* » le sont, sous la commune « _modele »).
SET ROLE pav;
CREATE TABLE IF NOT EXISTS pav.parametres (commune text NOT NULL, cle text NOT NULL, valeur text, description text,
  copie_le timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (commune, cle));
CREATE TABLE IF NOT EXISTS pav.communes (commune text PRIMARY KEY, donnees jsonb NOT NULL DEFAULT '{}'::jsonb, portail jsonb,
  copie_le timestamptz NOT NULL DEFAULT now());
ALTER TABLE pav.comptes ADD COLUMN IF NOT EXISTS points text;
SELECT 'schema v6 ok' AS etat;
