// Communes à copier : celles dont le module « signalements » est en service et qui ont un classeur.
const vr = ($json.valueRanges || []);
if ($json.error || vr.length < 3) throw new Error('Classeur commun illisible : ' + JSON.stringify($json.error || {}).slice(0, 200));
const tab = v => (v && v.values) || [];
const txt = v => String(v == null ? '' : v).trim();
const norm = v => txt(v).toLowerCase();
const objets = rows => { const h = (rows[0] || []).map(norm); return rows.slice(1).map(r => Object.fromEntries(h.map((k, i) => [k, txt(r[i])]))); };
const communes = objets(tab(vr[1])).filter(c => c.commune && c.classeur);
const portail = objets(tab(vr[2]));
const out = communes.filter(c => { const p = portail.find(x => norm(x.commune) === norm(c.commune)); return p && txt(p.modules).split(',').map(norm).includes('signalements'); })
  .map(c => ({ json: { commune: norm(c.commune), classeur: c.classeur } }));
return out;
