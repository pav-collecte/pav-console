// v12 (20/12) : barèmes dans la base seule — mêmes contrôles qu'avant ; la ligne à écrire part dans « base » (plus de requête Google).
// Bac-Score : crée, corrige ou supprime une version datée. Une version en vigueur ou passée
// ne se touche plus : les notes déjà publiées doivent rester celles du barème de leur jour.
const txt = (v) => (v === undefined || v === null) ? '' : String(v).trim();
const cible = $('Cible du bareme (ecriture)').first().json;
const b = $('Verifier le code admin').first().json.body || {};
const auj = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Paris' });
const action = txt(b.op);
if (['creer', 'modifier', 'supprimer'].indexOf(action) < 0) throw new Error('Action inconnue.');
const onglets = (($('Lire les onglets').first().json || {}).sheets || []).map(s => s.properties);
const feuille = onglets.find(p => p.title === cible.onglet);
const rows = feuille ? ((($('Lire les versions (ecriture)').first().json || {}).values) || []) : [];
const h = (rows[0] || []).map(x => txt(x).toLowerCase());
const iV = h.indexOf('version'), iD = h.indexOf('depuis');
const lignes = rows.slice(1).map((r, i) => ({ r, index: i + 1, version: txt(r[iV]), depuis: txt(r[iD]).slice(0, 10) })).filter(x => x.version);
const estDate = (d) => d.length === 10 && d[4] === '-' && d[7] === '-' && !isNaN(new Date(d + 'T12:00:00').getTime());
// Contrôle du barème : escaliers croissants, dernier palier ouvert, points positifs.
const controler = (bar) => {
  if (bar === 'modele') { if (cible.prefixe !== 'C') throw new Error('Le modèle ne peut pas revenir au modèle.'); return 'modele'; }
  if (!bar || typeof bar !== 'object') throw new Error('Barème manquant.');
  const escalier = (p, ou, maxSeuil) => {
    if (!Array.isArray(p) || p.length < 2) throw new Error(ou + ' : au moins deux paliers.');
    let prec = -1;
    p.forEach((x, i) => {
      const dernier = i === p.length - 1;
      const pt = Number(x.points);
      if (!isFinite(pt) || pt < 0 || pt > 100) throw new Error(ou + ' : points invalides.');
      if (dernier) { if (x.max !== null) throw new Error(ou + ' : le dernier palier doit rester « et au-delà ».'); return; }
      const m = Number(x.max);
      if (x.max === null || !isFinite(m) || m <= prec || m < 0 || m > maxSeuil) throw new Error(ou + ' : seuils non croissants.');
      prec = m;
    });
  };
  escalier(bar.proprete && bar.proprete.paliers, 'Propreté', 1000);
  escalier(bar.remplissage && bar.remplissage.paliers, 'Remplissage', 1);
  escalier(bar.recidive && bar.recidive.paliers, 'Récidive', 1000);
  if (!Array.isArray(bar.lettres) || bar.lettres.length < 2) throw new Error('Lettres : au moins deux.');
  let prec = -1;
  bar.lettres.forEach((x, i) => {
    if (!txt(x.l)) throw new Error('Lettres : lettre manquante.');
    if (i === bar.lettres.length - 1) { if (x.max !== null) throw new Error('Lettres : la dernière vaut « et au-delà ».'); return; }
    const m = Number(x.max);
    if (x.max === null || !isFinite(m) || m <= prec) throw new Error('Lettres : seuils non croissants.');
    prec = m;
  });
  return bar;
};
const cell = (v) => ({ userEnteredValue: { stringValue: String(v) } });
const ligneDe = (id, depuis, nom, bar) => ({ values: [cell(id), cell(depuis), cell(nom), cell(bar === 'modele' ? 'modele' : JSON.stringify(bar)), cell(auj)] });
const requests = [];
let sheetId = feuille ? feuille.sheetId : null;
let message = '';
let base = null;
if (action === 'creer') {
  const depuis = txt(b.depuis);
  if (!estDate(depuis) || depuis <= auj) throw new Error('La date d’entrée en vigueur doit être au plus tôt demain.');
  if (lignes.some(x => x.depuis === depuis)) throw new Error('Une version existe déjà à cette date.');
  const bar = controler(b.bareme);
  const nom = txt(b.nom) || (bar === 'modele' ? 'Retour au modèle commun' : '');
  if (!nom) throw new Error('Nom de version manquant.');
  const num = lignes.map(x => Number(x.version.slice(1)) || 0).reduce((a, n) => Math.max(a, n), 0) + 1;
  const id = cible.prefixe + num;
  if (!feuille) {
    sheetId = 7200000 + Math.floor(Math.random() * 99999);
    requests.push({ addSheet: { properties: { sheetId, title: cible.onglet, gridProperties: { rowCount: 200, columnCount: 5, frozenRowCount: 1 } } } });
    requests.push({ updateCells: { start: { sheetId, rowIndex: 0, columnIndex: 0 }, rows: [{ values: ['version', 'depuis', 'nom', 'bareme', 'creee_le'].map(cell) }, ligneDe(id, depuis, nom, bar)], fields: 'userEnteredValue' } });
  } else {
    requests.push({ appendCells: { sheetId, rows: [ligneDe(id, depuis, nom, bar)], fields: 'userEnteredValue' } });
  }
  base = { op: 'creer', version: id, depuis, nom, bareme: bar === 'modele' ? 'modele' : JSON.stringify(bar), creee_le: auj };
  message = id;
} else {
  const cibleL = lignes.find(x => x.version === txt(b.version));
  if (!cibleL) throw new Error('Version introuvable.');
  if (cibleL.depuis <= auj) throw new Error('Cette version est en vigueur ou passée : elle ne se modifie plus.');
  if (action === 'supprimer') {
    base = { op: 'supprimer', version: cibleL.version, depuis: '', nom: '', bareme: '', creee_le: '' };
    requests.push({ deleteDimension: { range: { sheetId, dimension: 'ROWS', startIndex: cibleL.index, endIndex: cibleL.index + 1 } } });
  } else {
    const depuis = txt(b.depuis);
    if (!estDate(depuis) || depuis <= auj) throw new Error('La date d’entrée en vigueur doit être au plus tôt demain.');
    if (lignes.some(x => x.depuis === depuis && x.version !== cibleL.version)) throw new Error('Une autre version existe déjà à cette date.');
    const bar = controler(b.bareme);
    const nom = txt(b.nom);
    if (!nom) throw new Error('Nom de version manquant.');
    base = { op: 'modifier', version: cibleL.version, depuis, nom, bareme: bar === 'modele' ? 'modele' : JSON.stringify(bar), creee_le: auj };
    requests.push({ updateCells: { start: { sheetId, rowIndex: cibleL.index, columnIndex: 0 }, rows: [ligneDe(cibleL.version, depuis, nom, bar)], fields: 'userEnteredValue' } });
  }
  message = cibleL.version;
}
const commune = cible.prefixe === 'M' ? '_modele' : txt(cible.commune).toLowerCase();
return [{ json: Object.assign({ commune }, base, { version: message }) }];
