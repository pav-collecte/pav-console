// Communes en service (classeur commun, onglet Communes) : une par item, avec son classeur et ses adresses d'alerte.
const txt = (v) => (v === undefined || v === null) ? '' : String(v).trim();
const norm = (v) => txt(v).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const vr = $input.first().json.valueRanges || [];
const rows = (vr[1] && vr[1].values) || [];
if (!rows.length) return [];
const cols = rows[0].map(norm);
const ix = (...m) => { for (const r of m) { const i = cols.findIndex(c => r.test(c)); if (i >= 0) return i; } return -1; };
const iCom = ix(/^commune$/), iNom = ix(/^nom$/), iCl = ix(/classeur/), iSite = ix(/^site$/), iAl = ix(/alerte/, /^emails?$/), iEt = ix(/^etat$/);
const seule = norm($('Alertes : depart').first().json.commune);
return rows.slice(1).map(r => ({
  commune: txt(r[iCom]), nom: txt(r[iNom]), classeur: txt(r[iCl]), site: txt(r[iSite]),
  alertes: iAl >= 0 ? txt(r[iAl]).split(/[,;\s]+/).filter(x => /@/.test(x)).join(', ') : '', etat: norm(r[iEt])
})).filter(c => c.commune && c.classeur && !/suspen|supprim|brouillon/.test(c.etat) && (!seule || norm(c.commune) === seule))
  .map(c => ({ json: c }));
