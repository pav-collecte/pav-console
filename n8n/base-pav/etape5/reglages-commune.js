// La commune à relire (ligne de l'onglet Communes du classeur commun) ; aucune si elle n'a pas de classeur.
const voulue = $('Quelle commune').first().json.commune;
const vr = ($('Lire le classeur commun').first().json || {}).valueRanges || [];
const txt = v => String(v == null ? '' : v).trim();
const rows = (vr[1] && vr[1].values) || [];
const h = (rows[0] || []).map(x => txt(x).toLowerCase());
const iC = h.indexOf('commune'), iK = h.indexOf('classeur');
const c = rows.slice(1).map(r => ({ commune: txt(r[iC]).toLowerCase(), classeur: txt(r[iK]) })).find(x => x.commune === voulue && x.classeur);
return c ? [{ json: c }] : [];
