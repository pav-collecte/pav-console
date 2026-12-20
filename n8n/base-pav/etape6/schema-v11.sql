-- Schéma v11 (20/12/2026) : écrans de la console lus dans la base.
-- parametres.rang = ordre des lignes de l'onglet Parametres (pour la fiche commune) ;
-- communes.params_masques = nombre de lignes de Parametres écartées de la base (code, mot de passe…) : la fiche relit alors Google.
SET ROLE pav;
ALTER TABLE pav.parametres ADD COLUMN IF NOT EXISTS rang int;
ALTER TABLE pav.communes ADD COLUMN IF NOT EXISTS params_masques int;
SELECT 'schema v11 ok' AS etat;
