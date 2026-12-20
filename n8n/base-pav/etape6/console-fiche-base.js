// Console (20/12, v11) : « Lire les parametres (commune) » sous la forme de la lecture Google (values, en-tête compris).
let g = null; try { if ($('Lire les parametres (commune) (Google)').isExecuted) g = $('Lire les parametres (commune) (Google)').first().json; } catch (e) { g = null; }
if (g) return [{ json: g }];
let l = $('Parametres (base, console)').first().json.lignes; if (typeof l === 'string') { try { l = JSON.parse(l); } catch (e) { l = []; } }
return [{ json: { range: 'Parametres!A1:C', values: [['cle', 'valeur', 'description']].concat(l || []), base: true } }];
