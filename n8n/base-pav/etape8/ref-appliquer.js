// Inversion des points, étape 2 (21/12) : applique au Référentiel de la base ce que le calcul précédent préparait pour Google
// (lignes ajoutées à la fin, lignes supprimées, cellules modifiées), puis prépare la copie du classeur (onglet réécrit à l'identique).
const SOURCE = '__SOURCE__', CALCUL = '__CALCUL__';
const S = $(SOURCE).first().json, X = $(CALCUL).first().json || {};
const avant = JSON.parse(JSON.stringify(S._lignes || [])), l = JSON.parse(JSON.stringify(S._lignes || []));
const reqs = ((X.corps || {}).requests) || [];
// 1. Cellules modifiées (updateCells, colonne et lignes), puis 2. lignes supprimées (du bas vers le haut), puis 3. ajouts à la fin.
reqs.filter(q => q.updateCells).forEach(q => { const g = q.updateCells.range, rows = q.updateCells.rows || [];
  for (let i = g.startRowIndex; i < g.endRowIndex; i++) { const vals = ((rows[i - g.startRowIndex] || {}).values) || [];
    if (!l[i]) l[i] = [];
    for (let c = g.startColumnIndex; c < g.endColumnIndex; c++) { const u = (vals[c - g.startColumnIndex] || {}).userEnteredValue || {};
      while (l[i].length < c) l[i].push('');
      l[i][c] = u.stringValue !== undefined ? u.stringValue : u.numberValue !== undefined ? u.numberValue : ''; } } });
reqs.filter(q => q.deleteDimension).map(q => q.deleteDimension.range).sort((a, b) => b.startIndex - a.startIndex)
  .forEach(g => { if (g.dimension === 'ROWS') l.splice(g.startIndex, g.endIndex - g.startIndex); });
(Array.isArray(X.values) ? X.values : []).forEach(v => l.push(v));
// Copie du classeur : l'onglet entier, lignes et colonnes en trop vidées (ancienne taille).
const larg = Math.max(10, ...avant.concat(l).map(r => (r || []).length));
const haut = Math.max(avant.length, l.length) + 5;
const copie = []; for (let i = 0; i < haut; i++) { const r = (l[i] || []).slice(); while (r.length < larg) r.push(''); copie.push(r.map(v => v === null || v === undefined ? '' : v)); }
const col = n => { let s = ''; n++; while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; };
return [{ json: { commune: S._commune, lignes: JSON.stringify(l), plage: 'Referentiel!A1:' + col(larg - 1) + haut, copie } }];
