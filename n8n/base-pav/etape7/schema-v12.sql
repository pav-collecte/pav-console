-- Schéma v12 (20/12/2026) : barèmes uniquement dans la base (décision de Laurent : « base seule partout »).
-- Une ligne par version datée, comme dans les onglets Versions (modèle commun, commune « _modele ») et Baremes (commune).
-- bareme = texte JSON du barème, ou « modele » (retour au modèle commun) ; depuis et creee_le en texte AAAA-MM-JJ, comme dans les onglets.
SET ROLE pav;
CREATE TABLE IF NOT EXISTS pav.baremes (
  commune  text NOT NULL,
  version  text NOT NULL,
  depuis   text NOT NULL,
  nom      text,
  bareme   text NOT NULL,
  creee_le text,
  maj      timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (commune, version)
);
SELECT 'schema v12 ok' AS etat;
