// Réglages Collecte (actions console « collecte-params » et « collecte-params-ecrire ») :
// retrouve le classeur de la commune demandée (vide = modèle commun, onglet Admin du classeur commun).
const txt = (v) => (v === undefined || v === null) ? '' : String(v).trim();
const norm = (v) => txt(v).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const b = $('Params : depart').first().json;
const vr = $input.first().json.valueRanges || [];
const rows = (vr[1] && vr[1].values) || [];
const cols = (rows[0] || []).map(norm);
const ix = (...m) => { for (const r of m) { const i = cols.findIndex(c => r.test(c)); if (i >= 0) return i; } return -1; };
const iCom = ix(/^commune$/), iCl = ix(/classeur/), iNom = ix(/^nom$/);
let classeur = '', nom = '';
if (b.commune) {
  const l = rows.slice(1).find(r => norm(r[iCom]) === norm(b.commune));
  if (!l || !txt(l[iCl])) throw new Error('Commune inconnue : ' + b.commune);
  classeur = txt(l[iCl]); nom = txt(l[iNom]) || b.commune;
}
return [{ json: { ...b, classeur, nom } }];
