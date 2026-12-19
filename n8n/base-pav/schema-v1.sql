-- Base « pav » (PostgreSQL 15, serveur n8n Hostinger) — schéma v1, 19/12/2026.
-- Étape 2 de la migration : COPIE des classeurs (les classeurs restent la référence).
-- Aucune image ni pièce jointe ici : seulement leur adresse (Drive, GitHub). Les codes d'accès ne sont jamais copiés en clair.
CREATE SCHEMA IF NOT EXISTS pav AUTHORIZATION pav;
SET search_path = pav;

CREATE TABLE IF NOT EXISTS signalements (
  commune      text        NOT NULL,
  id           text        NOT NULL,
  cree_le      timestamptz,
  categorie    text,
  lat          double precision,
  lon          double precision,
  precision_m  integer,
  adresse      text,
  lieu         text,
  commentaire  text,
  etat         text,
  compteur     integer,
  priorite     text,
  photo_url    text,          -- adresse seulement (jamais l'image)
  photo_apres_url text,
  message      text,
  transmis     text,
  par          text,
  maj          timestamptz,
  efface       text,
  copie_le     timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (commune, id)
);
CREATE INDEX IF NOT EXISTS signalements_etat ON signalements (commune, etat);

CREATE TABLE IF NOT EXISTS referents (
  commune      text        NOT NULL,
  code_hash    text        NOT NULL,   -- sha256 du code, jamais le code
  prenom       text,
  actif        boolean,
  etat         text,                    -- demande | accepte
  par          text,
  lat          double precision,
  lon          double precision,
  adresse      text,
  jeu          boolean,
  depuis       timestamptz,
  copie_le     timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (commune, code_hash)
);

CREATE TABLE IF NOT EXISTS messages (
  commune      text        NOT NULL,
  id           text        NOT NULL,
  ref          text,
  date         timestamptz,
  de           text,
  auteur       text,
  texte        text,
  pj_nom       text,                    -- nom seulement (la pièce jointe reste où elle est)
  pj_type      text,
  copie_le     timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (commune, id)
);

-- Journal des copies : quand, quelle commune, combien de lignes.
CREATE TABLE IF NOT EXISTS copies (
  id           bigserial PRIMARY KEY,
  commune      text,
  quoi         text,
  lignes       integer,
  fait_le      timestamptz NOT NULL DEFAULT now()
);
