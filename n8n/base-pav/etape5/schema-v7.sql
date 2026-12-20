-- Schéma v7 (20/12/2026, Portail étape A) : onglets du classeur commun utiles aux applis, tels quels (lignes brutes, en-tête compris).
-- « Admin_public » : seulement l'adresse du site et les identifiants publics Facebook/Instagram des alertes ; pour l'identifiant,
-- le mot de passe et la clé PanneauPocket, un simple « • » dit qu'ils existent (les vraies valeurs restent dans Google).
SET ROLE pav;
CREATE TABLE IF NOT EXISTS pav.classeur_commun (onglet text PRIMARY KEY, lignes jsonb NOT NULL, copie_le timestamptz NOT NULL DEFAULT now());
SELECT 'schema v7 ok' AS etat;
