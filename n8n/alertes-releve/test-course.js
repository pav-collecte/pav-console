const fs = require('fs');
const AF = Object.getPrototypeOf(async function () {}).constructor;
const CTX = { helpers: { httpRequest: async () => Buffer.alloc(600, 7) } };
const code = fs.readFileSync(__dirname + '/calcul.js', 'utf8');
const iso = (d) => new Date(d).toISOString();
function vr(params) { return [
  { values: [['cle', 'valeur'], ['commune.nom', 'Albon'], ['adresses.application', 'https://collecte.mairie-albon.fr/']].concat(params || []) },
  { values: [['code', 'nom', 'actif', 'role', 'agenda', 'id', 'groupes', 'jeton', 'salles', 'points', 'email', 'pseudo', 'podium'],
    ['ALB-AAA', 'Laurent', 'oui', 'admin', '', '', '', '', '', 'ALB-02', 'l@x.fr', '', 'oui'],
    ['ALB-BBB', 'Marie', 'oui', '', '', '', '', '', '', 'ALB-01', 'm@x.fr', 'Renard malin', 'oui'],
    ['ALB-CCC', 'Paul', 'oui', '', '', '', '', '', '', 'ALB-06', 'p@x.fr', 'Hibou matinal', 'oui'],
    ['ALB-DDD', 'Zoé', 'oui', 'referent', '', '', '', '', '', '', 'z@x.fr', '', 'non'],
    ['ALB-EEE', 'Non', 'oui', '', '', '', '', '', '', '', 'n@x.fr', '', 'non']] },
  { values: [['site_code', 'nom', 'actif'], ['ALB-01', 'Îlot A', 'oui'], ['ALB-02', 'Îlot B', 'oui'], ['ALB-06', 'Îlot C', 'oui']] },
  { values: [['uuid', 'horodatage', 'site_code', 'releveur', 'pleines'],
    ['1', iso('2026-12-03T09:00:00Z'), 'ALB-02', 'ALB-AAA', '0'], ['2', iso('2026-12-04T09:00:00Z'), 'ALB-02', 'ALB-AAA', '0'],
    ['3', iso('2026-12-05T09:00:00Z'), 'ALB-01', 'ALB-BBB', '0'],
    ['4', iso('2026-12-15T09:00:00Z'), 'ALB-01', 'ALB-BBB', '0'], ['5', iso('2026-12-16T09:00:00Z'), 'ALB-01', 'ALB-BBB', '0'],
    ['6', iso('2026-12-10T09:00:00Z'), 'ALB-06', 'ALB-CCC', '0']] }]; }
const run = (dep, params, mem) => new AF('$', '$input', '$getWorkflowStaticData', code).call(CTX,
  (n) => ({ first: () => ({ json: n === 'Alertes : depart' ? dep : n === 'Lire la mémoire (alertes)' ? { memoire: mem || {} } : {} }), all: () => [{ json: { commune: 'albon', nom: 'Albon', site: 'https://collecte.mairie-albon.fr/', alertes: 'mairie@x.fr' } }] }),
  { all: () => [{ json: { valueRanges: vr(params) } }] }, () => ({}));
const corps = (raw) => { const m = Buffer.from(raw.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString(); const parts = m.split('\r\n\r\n'); return Buffer.from(parts[parts.length > 2 ? 2 : 1].split('\r\n--')[0].replace(/\r\n/g, ''), 'base64').toString(); };
(async () => {
  // 18 déc 7 h, alertes coupées (délai 0) : seul le mail « la course » part.
  let r = await run({ mode: 'alertes', essai: false, maintenant: '2026-12-18T06:00:00Z' }, [['course.jours', '7']]);
  const b = r[r.length - 1].json;
  console.log('COURSE envoyés:', r.filter(x => !x.json.bilan).map(x => x.json.a + ' | ' + x.json.objet));
  console.log('bilan:', JSON.stringify(b.detail), 'mémoire:', JSON.stringify(b.memoire));
  const m1 = r.find(x => x.json.a === 'l@x.fr'); if (m1) fs.writeFileSync('/tmp/course.html', corps(m1.json.raw));
  // 2e passage le lendemain avec la mémoire : rien
  r = await run({ mode: 'alertes', essai: false, maintenant: '2026-12-19T06:00:00Z' }, [['course.jours', '7']], b.memoire);
  console.log('lendemain:', r.filter(x => !x.json.bilan).length, JSON.stringify(r[r.length - 1].json.detail));
  // course coupée
  r = await run({ mode: 'alertes', essai: false, maintenant: '2026-12-18T06:00:00Z' }, [['course.jours', '0']]);
  console.log('coupé:', r.filter(x => !x.json.bilan).length, JSON.stringify(r[r.length - 1].json.detail));
  // champions + vainqueur le 1er janvier
  r = await run({ mode: 'champions', essai: false, maintenant: '2027-01-01T07:00:00Z' }, [['podium.recompense', 'Un apéro offert par la mairie']]);
  console.log('CHAMPIONS:', r.filter(x => !x.json.bilan).map(x => x.json.a + ' | ' + x.json.objet + ' | rang ' + x.json.rang));
  const v = r.find(x => x.json.rang === 1); fs.writeFileSync('/tmp/vainqueur.html', corps(v.json.raw));
  // annonce
  r = await run({ mode: 'annonce', essai: true, destinataire: '', commune: 'albon', objet: 'Apéro {prenom}', texte: 'Bonjour {prenom},\n\nPhilippe nous invite.\nÀ bientôt' });
  console.log('ANNONCE liste:', JSON.stringify(r[r.length - 1].json.mails), JSON.stringify(r[r.length - 1].json.detail));
  r = await run({ mode: 'annonce', essai: true, destinataire: 't@x.fr', commune: 'albon', objet: 'Apéro {prenom}', texte: 'Bonjour {prenom},\n\nPhilippe nous invite <b>.\nÀ bientôt' });
  console.log('ANNONCE essai:', r.filter(x => !x.json.bilan).map(x => x.json.a + ' | ' + x.json.objet));
  fs.writeFileSync('/tmp/annonce.html', corps(r[0].json.raw));
  r = await run({ mode: 'annonce', essai: true, destinataire: '', commune: '', objet: 'x', texte: 'y' });
  console.log('annonce sans commune:', JSON.stringify(r[r.length - 1].json.detail));
  // alertes classiques toujours OK (délai 7)
  r = await run({ mode: 'alertes', essai: false, maintenant: '2026-12-18T06:00:00Z' }, [['terrain.alerteMailJours', '7']]);
  console.log('ALERTES+COURSE:', r.filter(x => !x.json.bilan).map(x => x.json.a + ' | ' + x.json.objet));
})().catch(e => { console.error(e); process.exit(1); });
