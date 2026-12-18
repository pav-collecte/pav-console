// Réglages Collecte : lecture (modèle + commune + valeurs en vigueur) ou écriture validée.
// Entrées : « Params : lire » (valueRanges : Admin, Communes du classeur commun), « Params : commune »,
// et $input = « Params : lire la cible » (valueRanges : Parametres de la commune, ou Admin pour le modèle).
/* Réglages Collecte (alertes du matin et jeu podium) : modèle commun + surcharge par commune.
   Modèle : onglet Admin du classeur commun, clés « modele.<clé> ». Commune : onglet Parametres
   de son classeur, clé « <clé> ». Valeur vide = hérite (commune → modèle → défaut ci-dessous).
   Ce bloc est recopié tel quel dans : console (onglet Réglages Collecte), n8n « Params : calcul »,
   « Alertes : calcul » et « Podium : calcul ». */
const REGLEMENT_DEFAUT = "Classement remis à zéro le 1er de chaque mois.\n+{releve} pts par point relevé (une fois par point et par jour).\n+{rattrapage} pts de plus si le point attendait depuis {seuil} jours ou plus.\n+{signal} pts par signalement confirmé (conteneur plein, dépôt sauvage).\n+{semaine} pts chaque lundi si aucun de tes points suivis n'a pris de retard la semaine passée.\nSeul ton pseudo apparaît dans le classement.";
/* Mails modifiables (console, onglet « 🏆 Jeu & alertes ») : HTML simple avec repères, remplis par le serveur.
   Repères communs : {prenom} {pseudo} {commune} {de_commune} {mois} {mois_passe} {bouton} {logo} {lien}. */
const MAIL_SIGNATURE_DEFAUT = '<p style="margin:18px 0 0;padding-top:10px;border-top:1px solid #E2DED5;font-size:13px;color:#1A1F1C">{logo}<b>L’équipe Collecte</b><br>Mairie {de_commune}</p>';
const MAIL_ALERTE_OBJET_DEFAUT = '{objet_auto}';
const MAIL_ALERTE_DEFAUT = '<p>Bonjour {prenom},</p>\n<p>{phrase_points} C’est le moment de marquer des points !</p>\n{liste_points}\n<p style="font-size:16px"><b>{elan}</b></p>\n<h3 style="margin:22px 0 6px;font-size:16px">🏆 Classement provisoire de {mois}</h3>\n{classement}\n{bouton}\n<p>Merci pour ta tournée !</p>';
const MAIL_CHAMPIONS_OBJET_DEFAUT = '🏆 Les champions de {mois_passe} sont connus !';
const MAIL_CHAMPIONS_DEFAUT = '<p>Bonjour {prenom},</p>\n<p>Le classement de {mois_passe} est terminé. Bravo aux champions !</p>\n{podium}\n<p style="font-size:16px"><b>{ton_resultat}</b></p>\n<p>Nouveau mois, nouveau classement : tout le monde repart à zéro. À toi de jouer !</p>\n{bouton}';
const MAIL_COURSE_OBJET_DEFAUT = '{objet_auto}';
const MAIL_COURSE_DEFAUT = '<p>Bonjour {prenom},</p>\n<p style="font-size:16px">{accroche}</p>\n<p><b>{elan}</b></p>\n<h3 style="margin:22px 0 6px;font-size:16px">🏁 La course de {mois}, au {date}</h3>\n{course}\n<p>{fin_du_mois} À toi de jouer !</p>\n{bouton}';
const MAIL_VAINQUEUR_OBJET_DEFAUT = '🏆 {prenom}, tu as gagné le challenge de {mois_passe} !';
const MAIL_VAINQUEUR_DEFAUT = '{diplome}\n<p>Bravo {prenom} !</p>\n<p>Tu termines <b>à la 1re place du challenge de {mois_passe}</b> avec {score} pts. Grâce à toi, les points de tri {de_commune} ont été suivis tout le mois.</p>\n{podium}\n{recompense}\n<p>Le compteur repart à zéro aujourd’hui. Tu défends ton titre ?</p>\n{bouton}';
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
  { cle: 'podium.ouverture', groupe: 'Jeu podium', lib: 'Montrer la course à l’ouverture de l’appli', aide: '2 secondes, puis elle se range dans l’encart ; un appui la ferme', defaut: 'jour', type: 'choix', choix: [['jour', 'Une fois par jour'], ['toujours', 'À chaque ouverture'], ['non', 'Jamais (encart seul)']] },
  { cle: 'podium.recompense', groupe: 'Jeu podium', lib: 'Récompense du vainqueur du mois', aide: 'facultatif, par exemple « un apéro offert par la mairie » ; annoncée dans le mail du vainqueur', defaut: '', type: 'ligne', max: 200, reperes: [] },
  { cle: 'course.jours', groupe: 'Jeu podium', lib: 'Mail « la course » aux joueurs, au plus tous les', aide: 'seulement s’il se passe quelque chose : dépassement, écart serré, mi-mois, 3 derniers jours ; 0 = jamais (7 conseillé)', defaut: '0', type: 'entier', min: 0, max: 31, unite: 'jours' },
  { cle: 'podium.vainqueur', groupe: 'Jeu podium', lib: 'Mail spécial au vainqueur du mois', aide: 'le 1er à 8 h, à la place du mail des champions, avec la récompense', defaut: 'oui', type: 'ouinon' },
  { cle: 'podium.reglement', groupe: 'Règlement', lib: 'Règlement du jeu', aide: 'repères remplacés par les vrais chiffres : {releve} {rattrapage} {seuil} {signal} {semaine} {alerte} {rappel}', defaut: REGLEMENT_DEFAUT, type: 'texte', max: 3000 },
  { cle: 'mails.alerte.objet', groupe: 'Mails', lib: 'Mail d’alerte — objet', aide: '{objet_auto} = objet calculé (« 🏆 Saint-Martin t’attend — +150 pts à gagner »)', defaut: MAIL_ALERTE_OBJET_DEFAUT, type: 'ligne', max: 200, reperes: ['objet_auto', 'premier_point', 'nb_points', 'gain', 'prenom', 'pseudo', 'commune'] },
  { cle: 'mails.alerte.corps', groupe: 'Mails', lib: 'Mail d’alerte du matin — texte', aide: 'envoyé à l’agent quand un de ses points attend un relevé', defaut: MAIL_ALERTE_DEFAUT, type: 'html', max: 20000, reperes: ['prenom', 'pseudo', 'phrase_points', 'liste_points', 'elan', 'mois', 'classement', 'rang', 'score', 'bouton', 'commune', 'de_commune', 'logo'] },
  { cle: 'mails.champions.objet', groupe: 'Mails', lib: 'Mail des champions — objet', aide: 'envoyé le 1er du mois à 8 h aux joueurs', defaut: MAIL_CHAMPIONS_OBJET_DEFAUT, type: 'ligne', max: 200, reperes: ['mois_passe', 'prenom', 'pseudo', 'commune'] },
  { cle: 'mails.champions.corps', groupe: 'Mails', lib: 'Mail des champions — texte', aide: 'podium du mois écoulé, résultat de l’agent', defaut: MAIL_CHAMPIONS_DEFAUT, type: 'html', max: 20000, reperes: ['prenom', 'pseudo', 'mois_passe', 'podium', 'ton_resultat', 'rang', 'score', 'bouton', 'commune', 'de_commune', 'logo'] },
  { cle: 'mails.course.objet', groupe: 'Mails', lib: 'Mail « la course » — objet', aide: '{objet_auto} = objet calculé (« 🦊 Renard malin t’a doublé ! »)', defaut: MAIL_COURSE_OBJET_DEFAUT, type: 'ligne', max: 200, reperes: ['objet_auto', 'prenom', 'pseudo', 'mascotte', 'mois', 'commune'] },
  { cle: 'mails.course.corps', groupe: 'Mails', lib: 'Mail « la course » — texte', aide: 'envoyé de temps en temps aux joueurs quand la course bouge', defaut: MAIL_COURSE_DEFAUT, type: 'html', max: 20000, reperes: ['prenom', 'pseudo', 'mascotte', 'accroche', 'elan', 'course', 'rang', 'score', 'mois', 'date', 'fin_du_mois', 'bouton', 'commune', 'de_commune', 'logo'] },
  { cle: 'mails.vainqueur.objet', groupe: 'Mails', lib: 'Mail du vainqueur — objet', aide: 'le 1er du mois à 8 h, au 1er du classement', defaut: MAIL_VAINQUEUR_OBJET_DEFAUT, type: 'ligne', max: 200, reperes: ['mois_passe', 'prenom', 'pseudo', 'commune'] },
  { cle: 'mails.vainqueur.corps', groupe: 'Mails', lib: 'Mail du vainqueur — texte', aide: '{diplome} = carte « Champion du mois » avec sa mascotte ; {recompense} = la récompense réglée plus haut', defaut: MAIL_VAINQUEUR_DEFAUT, type: 'html', max: 20000, reperes: ['prenom', 'pseudo', 'mascotte', 'mois_passe', 'diplome', 'podium', 'recompense', 'score', 'bouton', 'commune', 'de_commune', 'logo'] },
  { cle: 'mails.bouton.cible', groupe: 'Mails', lib: 'Bouton des mails — mène à', aide: 'Automatique = l’appli de la mairie si la commune l’a, sinon l’appli Collecte ; jamais de code dans le lien', defaut: 'auto', type: 'choix', choix: [['auto', 'Automatique'], ['portail', 'Appli de la mairie'], ['collecte', 'Appli Collecte']] },
  { cle: 'mails.bouton.texte', groupe: 'Mails', lib: 'Bouton des mails — texte', aide: 'vide = « 📱 Ouvrir l’appli de la mairie » ou « ♻️ Ouvrir l’appli Collecte » selon la destination', defaut: '', type: 'ligne', max: 60 },
  { cle: 'mails.signature', groupe: 'Mails', lib: 'Signature des mails', aide: 'commune à tous ces mails ; {logo} = logo de la commune', defaut: MAIL_SIGNATURE_DEFAUT, type: 'html', max: 5000, reperes: ['logo', 'commune', 'de_commune'] }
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
/* HTML d'un mail modifiable : on retire ce qui pourrait s'exécuter, puis on remplit les repères.
   Les valeurs sont échappées ; les blocs (liste, classement, bouton, logo…) sont du HTML préparé par le serveur. */
function nettoyerHtml(h) {
  return String(h || '').replace(/<\s*(script|style|iframe|object|embed|form|input|button|link|meta)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, '')
    .replace(/<\s*(script|style|iframe|object|embed|form|input|button|link|meta)[^>]*\/?>/gi, '')
    .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '').replace(/(href|src)\s*=\s*(["'])\s*javascript:[^"']*\2/gi, '$1="#"');
}
function remplirMail(modele, valeurs, blocs) {
  const e = (t) => String(t == null ? '' : t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  return nettoyerHtml(modele).replace(/\{(\w+)\}/g, (m, k) => (blocs && k in blocs) ? blocs[k] : (valeurs && k in valeurs) ? e(valeurs[k]) : m);
}
function remplirTexte(modele, valeurs) { return String(modele || '').replace(/\{(\w+)\}/g, (m, k) => (valeurs && k in valeurs) ? String(valeurs[k]) : m); }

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
