// Réglages Collecte : lecture (modèle + commune + valeurs en vigueur) ou écriture validée.
// Entrées : « Params : lire » (valueRanges : Admin, Communes du classeur commun), « Params : commune »,
// et $input = « Params : lire la cible » (valueRanges : Parametres de la commune, ou Admin pour le modèle).
__SPEC__
const txt = (v) => (v === undefined || v === null) ? '' : String(v).trim();
const d = $('Params : commune').first().json;
const admin = ((($('Params : lire').first().json.valueRanges || [])[0] || {}).values) || [];
const cible = ((($input.first().json.valueRanges || [])[0] || {}).values) || [];
const MODELE = !d.commune;
const modele = modeleDepuisAdmin(admin);
const communeVals = {};
if (!MODELE) cible.forEach(l => { const k = txt((l || [])[0]); if (SPEC_COLLECTE.some(s => s.cle === k)) communeVals[k] = txt((l || [])[1]); });

if (d.action !== 'collecte-params-ecrire') {
  return [{ json: { ecrire: false, reponse: { ok: true, commune: d.commune, nom: d.nom || '', spec: SPEC_COLLECTE, modele, communeVals: MODELE ? null : communeVals, effectif: reglagesCollecte(modele, MODELE ? {} : communeVals), reglement: rendreReglement(reglagesCollecte(modele, MODELE ? {} : communeVals)) } } }];
}

/* Écriture : seulement les clés connues, valeurs vérifiées ; vide = hérite. */
const vals = d.valeurs || {};
const onglet = MODELE ? 'Admin' : 'Parametres';
const data = [];
let n = cible.length;
const erreurs = [];
SPEC_COLLECTE.forEach(s => {
  if (!(s.cle in vals)) return;
  let v = (s.type === 'texte' || s.type === 'html') ? txt(vals[s.cle]).replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f]+/g, ' ') : txt(vals[s.cle]).replace(/[\u0000-\u001f]+/g, ' ');
  if (v !== '') {
    if (s.type === 'entier') { if (!/^\d+$/.test(v) || Number(v) < s.min || Number(v) > s.max) erreurs.push(s.lib + ' : un nombre entre ' + s.min + ' et ' + s.max); else v = String(Number(v)); }
    else if (s.type === 'ouinon') { v = v.toLowerCase(); if (!['oui', 'non'].includes(v)) erreurs.push(s.lib + ' : oui ou non'); }
    else if (s.type === 'html' || s.type === 'ligne') { if (v.length > s.max) erreurs.push(s.lib + ' : ' + s.max + ' caractères au plus'); if (s.type === 'html') v = nettoyerHtml(v); else v = v.replace(/\n+/g, ' '); }
    else if (s.type === 'choix') { if (!s.choix.some(c => c[0] === v)) erreurs.push(s.lib + ' : choix inconnu'); }
    else if (v.length > s.max) erreurs.push(s.lib + ' : ' + s.max + ' caractères au plus');
  }
  const cle = MODELE ? 'modele.' + s.cle : s.cle;
  const i = cible.findIndex(l => txt((l || [])[0]) === cle);
  if (i >= 0) { if (txt(cible[i][1]) !== v) data.push({ range: onglet + '!B' + (i + 1), values: [[v]] }); }
  else if (v !== '') { n++; data.push({ range: onglet + '!A' + n + ':C' + n, values: [[cle, v, (MODELE ? 'Modèle commun Collecte — ' : 'Collecte — ') + s.lib + (s.aide ? ' (' + s.aide + ')' : '')]] }); }
});
if (erreurs.length) throw new Error(erreurs.join(' ; '));
return [{ json: { ecrire: data.length > 0, cible: MODELE ? '' : d.classeur, corps: { valueInputOption: 'RAW', data }, reponse: { ok: true, ecrits: data.length } } }];
