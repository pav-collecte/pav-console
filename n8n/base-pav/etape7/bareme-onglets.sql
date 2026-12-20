-- Barèmes (20/12, v12) : « Lire les onglets » de la console, l'onglet existe toujours dans la base.
SELECT jsonb_build_array(jsonb_build_object('properties', jsonb_build_object('sheetId', 1, 'title', $1::text))) AS sheets;
