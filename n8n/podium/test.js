const fs = require('fs');
const code = fs.readFileSync(__dirname + '/calcul.js', 'utf8');
const now = new Date('2026-12-08T10:00:00Z');
const iso = (j, h = 8) => new Date(now.getTime() - j * 864e5 + (h - 10) * 3600e3).toISOString();
const vr = [
  { values: [['cle', 'valeur'], ['terrain.alerteMailJours', '7'], ['podium.semaine', '200']] },
  { values: [['code', 'nom', 'actif', 'role', 'agenda', 'id', 'groupes', 'jeton', 'salles', 'points', 'email', 'pseudo'],
    ['ALB-AAA', 'Laurent', 'oui', 'admin', 'oui', '', '', '', 'gestion', 'ALB-02,ALB-06', 'l@x.fr', '', 'oui'],
    ['ALB-BBB', 'Marie', 'oui', '', '', '', '', '', '', 'ALB-01', 'm@x.fr', 'Fée verte', 'oui'],
    ['ALB-CCC', 'Paul', 'oui', '', '', '', '', '', '', '', '', '', 'oui'],
    ['ALB-DDD', 'Zoé', 'oui', '', '', '', '', '', '', '', '', '', '']] },
  { values: [['site_code', 'nom', 'actif'], ['ALB-01', 'École', 'oui'], ['ALB-02', 'St-Martin', 'oui'], ['ALB-06', 'Thine', 'oui']] },
  { values: [['uuid', 'horodatage', 'site_code', 'releveur', 'pleines'],
    ['1', iso(9), 'ALB-02', 'ALB-AAA', '0'], ['2', iso(7), 'ALB-01', 'ALB-BBB', '1'], ['3', iso(1), 'ALB-01', 'ALB-BBB', '0'], ['3b', iso(1, 9), 'ALB-01', 'ALB-BBB', '0'],
    ['4', iso(3), 'ALB-06', 'ALB-CCC', '0'], ['5', iso(20), 'ALB-06', 'ALB-AAA', '0'], ['6', iso(30), 'ALB-06', 'ALB-CCC', '0']] }
];
const run = (b) => new Function('$', '$input', code)(
  (n) => ({ first: () => ({ json: n === 'Webhook PAV' ? { body: Object.assign({ maintenant_test: now.toISOString() }, b) } : {} }) }),
  { first: () => ({ json: { valueRanges: vr } }) })[0].json;
console.log(JSON.stringify(run({ action: 'podium', code: 'ALB-CCC' }), null, 1));
for (const p of ['Fée verte', 'x', 'Super Ramasseur', 'connard du 26', 'Hérisson vert']) console.log(p, '→', JSON.stringify(run({ action: 'pseudo', code: 'ALB-AAA', pseudo: p })));
console.log('non joueur:', JSON.stringify(run({ action: 'podium', code: 'ALB-DDD' })), JSON.stringify(run({ action: 'pseudo', code: 'ALB-DDD', pseudo: 'Zozo' })));
