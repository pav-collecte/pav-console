const fs = require('fs');
const AF = Object.getPrototypeOf(async function () {}).constructor;
const CTX = { helpers: { httpRequest: async () => Buffer.alloc(600, 7) } };
(async () => {
const code = fs.readFileSync('calcul.js', 'utf8');
const now = new Date('2026-12-08T07:00:00Z');
const iso = (j, h = 8) => new Date(now.getTime() - j * 864e5 + (h - 7) * 3600e3).toISOString();
const vr = [
  { values: [['cle', 'valeur'], ['terrain.alerteMailJours', '7'], ['commune.nom', 'Albon'], ['adresses.application', 'https://collecte.mairie-albon.fr/']] },
  { values: [['code', 'nom', 'actif', 'role', 'agenda', 'id', 'groupes', 'jeton', 'salles', 'points', 'email', 'pseudo'],
    ['ALB-AAA', 'Laurent', 'oui', 'admin', 'oui', '', '', '', 'gestion', 'ALB-02,ALB-06', 'l@x.fr', '', 'oui'],
    ['ALB-BBB', 'Marie', 'oui', '', '', '', '', '', '', 'ALB-01', 'm@x.fr', 'Fée verte', 'oui'],
    ['ALB-CCC', 'Paul', 'oui', '', '', '', '', '', '', '', '', '']] },
  { values: [['site_code', 'nom', 'actif'], ['ALB-01', 'Îlot École Louise Michel', 'oui'], ['ALB-02', 'Îlot Saint-Martin-des-Rosiers', 'oui'], ['ALB-06', 'Îlot Creux de la Thine', 'oui'], ['ALB-09', 'Îlot Orphelin', 'oui']] },
  { values: [['uuid', 'horodatage', 'site_code', 'releveur', 'pleines'],
    ['1', iso(9), 'ALB-02', 'ALB-AAA', '0'], ['2', iso(7), 'ALB-01', 'ALB-BBB', '1'], ['3', iso(1), 'ALB-01', 'ALB-BBB', '0'], ['3b', iso(1, 9), 'ALB-01', 'ALB-BBB', '0'],
    ['4', iso(3), 'ALB-06', 'ALB-CCC', '0'], ['5', iso(20), 'ALB-06', 'ALB-AAA', '0'], ['6', iso(30), 'ALB-09', 'ALB-CCC', '0']] }
];
const etat = {};
const mk = (essai, dest) => new AF('$', '$input', '$getWorkflowStaticData', code).call(CTX, 
  (n) => ({ first: () => ({ json: n === 'Alertes : depart' ? { essai, destinataire: dest, maintenant: now.toISOString() } : {} }), all: () => [{ json: { commune: 'albon', nom: 'Albon', site: 'https://collecte.mairie-albon.fr/', alertes: 'mairie@x.fr' } }] }),
  { all: () => [{ json: { valueRanges: vr } }] }, () => etat);
let r = await mk(true, '');
const b = r[r.length - 1].json;
console.log(JSON.stringify(b, null, 1).slice(0, 2500));
r = await mk(false, '');
console.log('envoyés:', r.filter(x => !x.json.bilan).map(x => x.json.a + ' | ' + x.json.objet));
fs.writeFileSync('/tmp/mail.html', Buffer.from(Buffer.from(r[0].json.raw.replace(/-/g,'+').replace(/_/g,'/'), 'base64').toString().split('\r\n\r\n')[1].replace(/\r\n/g,''), 'base64').toString());
r = await mk(false, '');
console.log('relance immédiate:', r.filter(x => !x.json.bilan).length, JSON.stringify(r[r.length-1].json.detail.filter(d=>d.attente)));
/* Mail des champions : le 1er janvier, pour décembre. */
const mkC = (essai, dest, quand) => new AF('$', '$input', '$getWorkflowStaticData', code).call(CTX, 
  (n) => ({ first: () => ({ json: n === 'Alertes : depart' ? { mode: 'champions', essai, destinataire: dest, maintenant: quand } : {} }), all: () => [{ json: { commune: 'albon', nom: 'Albon', site: 'https://collecte.mairie-albon.fr/', alertes: 'mairie@x.fr' } }] }),
  { all: () => [{ json: { valueRanges: vr } }] }, () => etat);
let rc = await mkC(false, '', '2026-12-31T23:30:00Z'.replace('2026-12-31T23:30','2027-01-01T07:00'));
console.log('champions:', rc.filter(x => !x.json.bilan).map(x => x.json.a + ' | ' + x.json.objet + ' | rang ' + x.json.rang), JSON.stringify(rc[rc.length - 1].json.detail));
fs.writeFileSync('/tmp/mail_ch.html', Buffer.from(Buffer.from(rc[0].json.raw.replace(/-/g,'+').replace(/_/g,'/'), 'base64').toString().split('\r\n\r\n')[1].replace(/\r\n/g,''), 'base64').toString());
rc = await mkC(false, '', '2027-01-01T07:00:00Z');
console.log('2e passage:', rc.filter(x => !x.json.bilan).length);

{ const r = await new AF('$', '$input', '$getWorkflowStaticData', code).call(CTX,
  (n) => ({ first: () => ({ json: n === 'Alertes : depart' ? { mode: 'champions', essai: true, destinataire: 't@x.fr', maintenant: '2027-01-01T07:00:00Z' } : {} }), all: () => [{ json: { commune: 'albon', nom: 'Albon', site: 'https://collecte.mairie-albon.fr/', alertes: 'mairie@x.fr' } }] }),
  { all: () => [{ json: { valueRanges: vr } }] }, () => ({}));
  const m = Buffer.from(r[0].json.raw.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString();
  console.log('multipart:', /multipart\/related/.test(m), 'cid:', /Content-ID: <logo-commune>/.test(m), 'html cid:', Buffer.from(m.split('\r\n\r\n')[2].split('\r\n--')[0].replace(/\r\n/g, ''), 'base64').toString().includes('cid:logo-commune'));
}
})();
