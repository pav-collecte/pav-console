// Communes à copier : toutes celles qui ont un classeur (comptes, collecte) ; signalements seulement si le module est en service.
const j = $input.first().json;
const vr = (j.valueRanges || []);
if (j.error || vr.length < 3) throw new Error('Classeur commun illisible : ' + JSON.stringify(j.error || {}).slice(0, 200));
const tab = v => (v && v.values) || [];
const txt = v => String(v == null ? '' : v).trim();
const norm = v => txt(v).toLowerCase();
const objets = rows => { const h = (rows[0] || []).map(norm); return rows.slice(1).map(r => Object.fromEntries(h.map((k, i) => [k, txt(r[i])]))); };
const portail = objets(tab(vr[2]));
return objets(tab(vr[1])).filter(c => c.commune && c.classeur).map(c => {
  const p = portail.find(x => norm(x.commune) === norm(c.commune));
  return { json: { commune: norm(c.commune), classeur: c.classeur, signalements: !!(p && txt(p.modules).split(',').map(norm).includes('signalements')) } };
});
