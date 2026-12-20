-- Import unique des barèmes (20/12, v12) : modèle commun (onglet Versions du classeur commun) et onglet Baremes de chaque commune.
SELECT '_modele' AS commune, '15Mjor-aB39gRht-vi6V8_C67I0llUqXoEjUMbc4oftA' AS classeur, 'Versions' AS onglet
UNION ALL SELECT commune, donnees->>'classeur', 'Baremes' FROM pav.communes WHERE coalesce(donnees->>'classeur', '') <> '' ORDER BY 1;
