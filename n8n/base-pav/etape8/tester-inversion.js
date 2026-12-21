/* Tests de l'étape 2 de l'inversion des points (node tester-inversion.js /tmp/cons). Les calculs de la console (copiés du workflow)
 * tournent sur le Référentiel émulé depuis la base ; on vérifie le Référentiel obtenu après application. */
const fs = require('fs'), assert = require('assert'), D = process.argv[2] || '/tmp/cons';
const code = f => fs.readFileSync(D + '/' + f + '.txt', 'utf8').split('\n').slice(1).join('\n');
const tpl = (f, rep) => Object.entries(rep).reduce((s, [k, v]) => s.split(k).join(v), fs.readFileSync(__dirname + '/' + f, 'utf8'));
const run = (js, nodes, input) => new Function('$', '$input', '$json', js)(n => ({ first: () => ({ json: nodes[n] }) }), { first: () => ({ json: input }) }, input).map(x => x.json);
const REF = [['site_code', 'nom', 'lat', 'lon', 'flux', 'nb', 'actif', 'x', 'date_activation', 'valide_par'],
  ['ALB-01', 'Place', 45.24, 4.87, 'verre', 1, 'oui'], ['ALB-01', 'Place', 45.24, 4.87, 'papier', 2, 'oui'],
  ['ALB-02', 'École', 45.2, 4.8, 'verre', 1, 'a_verifier'], [], ['ALB-03', 'Stade', 45.1, 4.7, 'verre', 1, 'a_verifier', '', '', '']];
const BASE = { lignes: JSON.stringify(REF), prefixe: 'ALB', obs: JSON.stringify(['ALB-01', 'ALB-07']) };
let n = 0; const ok = (c, m, x) => { assert.ok(c, m + ' — ' + JSON.stringify(x)); n++; };
const flux = (nomF, format, calculNode, calculCode, amont, body) => {
  const N = { 'API console': { body } };
  N[amont[0]] = amont[1];
  const emu = run(tpl('ref-emuler.js', { __FLUX__: nomF, __FORMAT__: format }), N, BASE)[0];
  N['Emul'] = emu;
  const calc = run(code(calculCode), N, emu)[0];
  N[calculNode] = calc;
  const ap = run(tpl('ref-appliquer.js', { __SOURCE__: 'Emul', __CALCUL__: calculNode }), N, calc)[0];
  return { emu, calc, ap, l: JSON.parse(ap.lignes) };
};
// Création : numéro suivant (Referentiel ET Observations : ALB-07 relevé → ALB-08)
let r = flux('point', 'valeurs-points', 'Lignes du point', 'Lignes_du_point', ['Commune du point', { classeur: 'C', nom: 'Gare', lat: 45.3, lon: 4.9, unites: { verre: 1, papier: 2 }, flux: ['verre', 'papier'] }], { commune: 'Albon' });
ok(r.calc.code === 'ALB-08' && r.l.length === REF.length + 2 && r.l[REF.length][0] === 'ALB-08' && r.l[REF.length + 1][4] === 'papier', 'création : code suivant, 2 lignes ajoutées', r.l.slice(-2));
ok(r.emu._commune === 'albon' && r.ap.commune === 'albon', 'commune normalisée', r.ap.commune);
ok(r.ap.copie.length === REF.length + 2 + 5 && r.ap.copie.every(x => x.length === 10) && r.ap.plage === 'Referentiel!A1:J' + (REF.length + 7), 'copie du classeur : onglet entier, lignes en trop vidées', r.ap.plage);
// Modification : anciennes lignes retirées, nouvelles à la fin
r = flux('modif', 'grille-A', 'Lignes du point (modif)', 'Lignes_du_point_modif', ['Point a modifier', { classeur: 'C', code: 'ALB-01', nom: 'Place neuve', lat: 45.25, lon: 4.88, unites: { verre: 3 }, flux: ['verre'], actif: 'oui' }], { commune: 'albon' });
ok(r.l.filter(x => x[0] === 'ALB-01').length === 1 && r.l[r.l.length - 1][1] === 'Place neuve' && r.l.length === REF.length - 1, 'modification : 2 anciennes lignes retirées, 1 nouvelle', r.l);
ok(r.ap.copie.length === REF.length + 5, 'copie : lignes libérées vidées', r.ap.copie.length);
// Retirer de la tournée (actif = non) et réactiver
r = flux('suppr', 'grille', 'Lignes a supprimer', 'Lignes_a_supprimer', ['Point a supprimer', { classeur: 'C', code: 'ALB-02', mode: 'retirer' }], { commune: 'albon' });
ok(r.l[3][6] === 'non' && r.l.length === REF.length, 'retirer : actif = non', r.l[3]);
// Supprimer un point relevé : refusé ; non relevé : lignes supprimées
let err = ''; try { flux('suppr', 'grille', 'Lignes a supprimer', 'Lignes_a_supprimer', ['Point a supprimer', { classeur: 'C', code: 'ALB-01', mode: 'supprimer' }], { commune: 'albon' }); } catch (e) { err = e.message; }
ok(/déjà 1 relevé/.test(err), 'supprimer un point relevé : refusé', err);
r = flux('suppr', 'grille', 'Lignes a supprimer', 'Lignes_a_supprimer', ['Point a supprimer', { classeur: 'C', code: 'ALB-03', mode: 'supprimer' }], { commune: 'albon' });
ok(r.l.length === REF.length - 1 && !r.l.some(x => x[0] === 'ALB-03'), 'supprimer un point jamais relevé', r.l);
// Valider tous
r = flux('suppr', 'grille', 'Lignes a supprimer', 'Lignes_a_supprimer', ['Point a supprimer', { classeur: 'C', code: '', mode: 'valider-tous' }], { commune: 'albon' });
ok(r.l[3][6] === 'oui' && r.l[5][6] === 'oui' && r.l[5][9] === 'console (validation globale)' && /^\d{4}-\d\d-\d\d$/.test(r.l[3][8]) && r.l[1][6] === 'oui' && r.l[1].length === 7, 'valider tous : actif, date, validé par (seulement les à vérifier)', r.l);
// Import OSM
r = flux('import', 'valeurs-import', 'Lignes a importer', 'Lignes_a_importer', ['Points a importer', { classeur: 'C', points: [{ nom: 'Rue A', lat: 45.1, lon: 4.1, unites: { verre: 1 } }, { nom: 'Rue B', lat: 45.2, lon: 4.2, unites: { verre: 1, papier: 1 } }] }], { commune: 'albon' });
ok(r.calc.codes.join() === 'ALB-04,ALB-05' && r.l.length === REF.length + 3, 'import : codes à la suite du Référentiel, 3 lignes', r.calc.codes);
// Base absente
err = ''; try { run(tpl('ref-emuler.js', { __FLUX__: 'x', __FORMAT__: 'grille' }), { 'API console': { body: { commune: 'x' } } }, {}); } catch (e) { err = e.message; }
ok(/introuvable dans la base/.test(err), 'Référentiel absent de la base : message clair', err);
console.log(n + ' tests OK (inversion étape 2)');
