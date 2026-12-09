// Réglages Collecte : lecture (modèle + commune + valeurs en vigueur) ou écriture validée.
// Entrées : « Params : lire » (valueRanges : Admin, Communes du classeur commun), « Params : commune »,
// et $input = « Params : lire la cible » (valueRanges : Parametres de la commune, ou Admin pour le modèle).
/* Réglages Collecte (alertes du matin et jeu podium) : modèle commun + surcharge par commune.
   Modèle : onglet Admin du classeur commun, clés « modele.<clé> ». Commune : onglet Parametres
   de son classeur, clé « <clé> ». Valeur vide = hérite (commune → modèle → défaut ci-dessous).
   Ce bloc est recopié tel quel dans : console (onglet Réglages Collecte), n8n « Params : calcul »,
   « Alertes : calcul » et « Podium : calcul ». */
const REGLEMENT_DEFAUT = "Classement remis à zéro le 1er de chaque mois.\n+{releve} pts par point relevé (une fois par point et par jour).\n+{rattrapage} pts de plus si le point attendait depuis {seuil} jours ou plus.\n+{signal} pts par signalement confirmé (conteneur plein, dépôt sauvage).\n+{semaine} pts chaque lundi si aucun de tes points suivis n'a pris de retard la semaine passée.\nSeul ton pseudo apparaît dans le classement.";
const SPEC_COLLECTE = [
  { cle: 'terrain.alerteMailJours', groupe: 'Alertes du matin', lib: "Mail aux agents après X jours sans relevé d'un de leurs points", aide: '0 = pas d’alerte ; 7 conseillé', defaut: '0', type: 'entier', min: 0, max: 99, unite: 'jours' },
  { cle: 'alertes.rappelJours', groupe: 'Alertes du matin', lib: 'Pas plus d’un rappel au même agent tous les', aide: 'le mail ne revient pas chaque matin', defaut: '3', type: 'entier', min: 1, max: 30, unite: 'jours' },
  { cle: 'terrain.vuePoints', groupe: 'Appli Collecte', lib: 'Points visibles pour un agent qui a des points suivis', aide: 'chaque agent peut avoir son propre réglage (Agents → Modifier)', defaut: 'tous', type: 'choix', choix: [['tous', 'Tous les points de la commune, les siens en premier ⭐'], ['siens', 'Seulement ses points suivis']] },
  { cle: 'podium.actif', groupe: 'Jeu podium', lib: 'Jeu podium dans l’appli Collecte', aide: 'pour les agents dont la case « Jeu podium » est cochée', defaut: 'oui', type: 'ouinon' },
  { cle: 'podium.releve', groupe: 'Jeu podium', lib: 'Point relevé', aide: 'une fois par point et par jour', defaut: '100', type: 'entier', min: 0, max: 10000, unite: 'pts' },
  { cle: 'podium.rattrapage', groupe: 'Jeu podium', lib: 'Bonus de rattrapage', aide: 'le point attendait depuis le délai d’alerte ou plus', defaut: '50', type: 'entier', min: 0, max: 10000, unite: 'pts' },
  { cle: 'podium.seuilRattrapage', groupe: 'Jeu podium', lib: 'Délai du rattrapage si les alertes sont coupées', aide: 'sinon, c’est le délai des alertes', defaut: '7', type: 'entier', min: 1, max: 99, unite: 'jours' },
  { cle: 'podium.signal', groupe: 'Jeu podium', lib: 'Signalement', aide: 'conteneur plein ou dépôt sauvage', defaut: '25', type: 'entier', min: 0, max: 10000, unite: 'pts' },
  { cle: 'podium.semaine', groupe: 'Jeu podium', lib: 'Bonus du lundi', aide: 'aucun point suivi en retard la semaine passée', defaut: '150', type: 'entier', min: 0, max: 10000, unite: 'pts' },
  { cle: 'podium.reglement', groupe: 'Règlement', lib: 'Règlement du jeu', aide: 'repères remplacés par les vrais chiffres : {releve} {rattrapage} {seuil} {signal} {semaine} {alerte} {rappel}', defaut: REGLEMENT_DEFAUT, type: 'texte', max: 3000 }
];
/* Valeur en vigueur : commune (non vide) → modèle (non vide) → défaut. */
function reglagesCollecte(modele, commune) {
  const v = (x) => (x === undefined || x === null) ? '' : String(x).trim();
  const r = {};
  SPEC_COLLECTE.forEach(s => { const c = v((commune || {})[s.cle]), m = v((modele || {})[s.cle]); r[s.cle] = c !== '' ? c : (m !== '' ? m : s.defaut); });
  return r;
}
/* Modèle lu dans les lignes de l'onglet Admin (clé « modele.x » → x). */
function modeleDepuisAdmin(lignes) {
  const m = {};
  (lignes || []).forEach(l => { const k = String((l || [])[0] || '').trim(); if (k.startsWith('modele.')) m[k.slice(7)] = String((l || [])[1] || '').trim(); });
  return m;
}
/* Règlement : modèle de texte avec repères, rendu avec les valeurs en vigueur. */
function rendreReglement(R) {
  const al = Number(R['terrain.alerteMailJours']) || 0;
  const v = { releve: R['podium.releve'], rattrapage: R['podium.rattrapage'], signal: R['podium.signal'], semaine: R['podium.semaine'],
    seuil: al > 0 ? al : (Number(R['podium.seuilRattrapage']) || 7), alerte: al, rappel: R['alertes.rappelJours'] };
  return String(R['podium.reglement'] || REGLEMENT_DEFAUT).replace(/\{(\w+)\}/g, (m, k) => (k in v ? String(v[k]) : m));
}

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
  let v = s.type === 'texte' ? txt(vals[s.cle]).replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f]+/g, ' ') : txt(vals[s.cle]).replace(/[\u0000-\u001f]+/g, ' ');
  if (v !== '') {
    if (s.type === 'entier') { if (!/^\d+$/.test(v) || Number(v) < s.min || Number(v) > s.max) erreurs.push(s.lib + ' : un nombre entre ' + s.min + ' et ' + s.max); else v = String(Number(v)); }
    else if (s.type === 'ouinon') { v = v.toLowerCase(); if (!['oui', 'non'].includes(v)) erreurs.push(s.lib + ' : oui ou non'); }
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
