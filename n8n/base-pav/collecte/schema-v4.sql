-- Schéma v4 (20/12/2026, Collecte étape C2). À lancer en tant que propriétaire (SET ROLE pav).
CREATE TABLE IF NOT EXISTS pav.photos_recues (commune text NOT NULL, uuid text NOT NULL, recu_le timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (commune, uuid));
-- Copies en mémoire des réglages lus dans Google (20/12) : la mémoire du workflow (static data) n'était pas gardée d'une photo à l'autre.
CREATE TABLE IF NOT EXISTS pav.cache (cle text PRIMARY KEY, valeur jsonb NOT NULL, maj timestamptz NOT NULL DEFAULT now());
