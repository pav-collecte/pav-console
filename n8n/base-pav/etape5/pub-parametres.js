// Étape 5d (20/12) : réglages de la commune lus dans la base ; classeur seulement si la base n'a rien pour elle ou ne répond pas.
let lus = null; try { if ($('Parametres (classeur)').isExecuted) lus = $('Parametres (classeur)').all().map(i => i.json); } catch (e) { lus = null; }
if (lus) return lus.map(j => ({ json: j }));
return $('Parametres (base)').all().map(i => ({ json: i.json })).filter(i => i.json && i.json.cle);
