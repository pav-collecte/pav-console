-- Points de collecte (20/12) : onglet Referentiel de la commune lu dans la base (lignes brutes, en-tête compris).
SELECT lignes, copie_le FROM pav.onglets_commune WHERE commune = lower(btrim($1)) AND onglet = 'Referentiel';
