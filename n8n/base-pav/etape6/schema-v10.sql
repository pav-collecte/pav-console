-- Schéma v10 (20/12/2026) : la console vérifie son code administrateur dans la base (accord de sixtine, 20/12 : « 1 ok »).
-- Seule l'EMPREINTE (sha256) du code est gardée, jamais le code ; l'onglet Admin reste la source, recopiée par
-- « réglages vers la base » et la copie de nuit.
SET ROLE pav;
CREATE TABLE IF NOT EXISTS pav.empreintes (cle text PRIMARY KEY, empreinte text NOT NULL, copie_le timestamptz NOT NULL DEFAULT now());
SELECT 'schema v10 ok' AS etat;
