-- Inversion des points, étape 2 (21/12) : nouveau Référentiel de la commune écrit dans la base (avant la copie dans le classeur).
UPDATE pav.onglets_commune SET lignes = $2::jsonb, copie_le = now() WHERE commune = lower(btrim($1)) AND onglet = 'Referentiel'
RETURNING commune, jsonb_array_length(lignes) AS lignes;
