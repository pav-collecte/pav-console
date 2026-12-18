// Alertes « point sans relevé » + classement provisoire du mois (podium des releveurs).
// Entrée : items de « Alertes : communes » (une commune par item) et, appariés par indice,
// ceux de « Alertes : lire la commune » (valueRanges : Parametres, Releveurs, Referentiel, Observations).
// Sortie : un item par mail à envoyer ({ raw, a, objet, ... }) + un item bilan ({ bilan }).
const txt = (v) => (v === undefined || v === null) ? '' : String(v).trim();
const norm = (v) => txt(v).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const JOUR = 864e5;
let BAREME = { releve: 100, signal: 25, rattrapage: 50, semaine: 150 };
let RAPPEL_JOURS = 3;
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
const MODELE_C = (() => { try { return modeleDepuisAdmin(((($('Alertes : lire Admin et Communes').first().json.valueRanges || [])[0] || {}).values) || []); } catch (e) { return {}; } })();

const depart = (() => { try { return $('Alertes : depart').first().json; } catch (e) { return {}; } })();
const MODE = ['champions', 'annonce'].includes(depart.mode) ? depart.mode : 'alertes';
const ESSAI = !!depart.essai, DEST_TEST = txt(depart.destinataire), SEULE = norm(depart.commune);
const maintenant = depart.maintenant ? new Date(depart.maintenant) : new Date();
/* Mémoire des envois (anti-relance, champions) : n8n 2.6.3 n'enregistre pas les données statiques de ce gros
   workflow. Elle est lue dans le petit workflow « PAV — mémoire des alertes » (nœud « Lire la mémoire (alertes) »),
   sous des clés réduites à une empreinte (aucun code d'accès n'y est stocké) ; les changements partent dans le
   bilan (champ memoire) et sont enregistrés par « Enregistrer la mémoire (alertes) ». */
const memLue__ = (() => { try { return $('Lire la mémoire (alertes)').first().json.memoire || {}; } catch (e) { return {}; } })();
const memNouv__ = {};
const empr__ = (k) => [...String(k)].reduce((h, ch) => ((h * 33) ^ ch.charCodeAt(0)) >>> 0, 5381).toString(36) + '.' + String(k).length;
const vueMem__ = (pref) => new Proxy({}, {
  get: (_, k) => { const m = pref + empr__(k); return m in memNouv__ ? (memNouv__[m] === null ? undefined : memNouv__[m]) : memLue__[m]; },
  set: (_, k, v) => { memNouv__[pref + empr__(k)] = v; return true; },
  deleteProperty: (_, k) => { const m = pref + empr__(k); if (m in memLue__ || m in memNouv__) memNouv__[m] = null; return true; },
});
const etat = { alertesReleve: vueMem__('r:'), champions: vueMem__('c:'), course: vueMem__('k:') };
etat.alertesReleve = etat.alertesReleve || {};

const communes = $('Alertes : communes').all().map(i => i.json);
const lus = $input.all().map(i => i.json);

/* Jour calendaire à Paris (AAAA-MM-JJ), pour « une fois par point et par jour ». */
const jourParis = (d) => new Date(d).toLocaleDateString('fr-CA', { timeZone: 'Europe/Paris' });
const moisParis = (d) => jourParis(d).slice(0, 7);
const tableau = (vr) => (vr && vr.values) || [];
function objets(rows) {
  if (!rows.length) return { cols: [], lignes: [] };
  const cols = rows[0].map(c => norm(c));
  return { cols, lignes: rows.slice(1).map(r => Object.fromEntries(cols.map((c, i) => [c, txt(r[i])]))) };
}
const col = (cols, ...motifs) => { for (const m of motifs) { const c = cols.find(x => m.test(x)); if (c) return c; } return null; };
const vrai = (v) => { const t = norm(v); return !!t && !['0', 'non', 'false', 'faux', 'no', '-'].includes(t); };

/* Pseudo par défaut : stable, tiré du code (l'agent pourra le changer dans l'appli). */
const ANIMAUX = ['Hérisson', 'Renard', 'Blaireau', 'Castor', 'Faucon', 'Lynx', 'Chamois', 'Bouquetin', 'Héron', 'Écureuil', 'Hibou', 'Martinet', 'Loriot', 'Sanglier', 'Chevreuil', 'Milan'];
const ADJ = ['vert', 'agile', 'malin', 'rapide', 'discret', 'vaillant', 'curieux', 'joyeux', 'rusé', 'tenace', 'futé', 'matinal'];
/* Mascotte d'un pseudo : l'animal du pseudo (pseudos tirés au sort ou choisis), sinon une médaille. Même table dans l'appli. */
const MASCOTTES = { herisson: '🦔', renard: '🦊', blaireau: '🦡', castor: '🦫', faucon: '🦅', lynx: '🐈', chamois: '🐐', bouquetin: '🐏', heron: '🦢', ecureuil: '🐿️', hibou: '🦉', martinet: '🐦', loriot: '🐤', sanglier: '🐗', chevreuil: '🦌', milan: '🪁',
  chat: '🐱', chien: '🐶', loup: '🐺', ours: '🐻', lapin: '🐰', lievre: '🐇', tortue: '🐢', abeille: '🐝', papillon: '🦋', chouette: '🦉', aigle: '🦅', cerf: '🦌', biche: '🦌', grenouille: '🐸', canard: '🦆', poule: '🐔', coq: '🐓', vache: '🐮', cochon: '🐷', mouton: '🐑', cheval: '🐴', souris: '🐭', escargot: '🐌', poisson: '🐟', dauphin: '🐬', lion: '🦁', tigre: '🐯', panda: '🐼', koala: '🐨', singe: '🐵', pingouin: '🐧', manchot: '🐧', licorne: '🦄', dragon: '🐉' };
function mascotte(pseudo) { const mots = norm(pseudo).split(/[^a-z]+/); for (const m of mots) if (MASCOTTES[m]) return MASCOTTES[m]; for (const m of mots) if (m.length > 3 && MASCOTTES[m.replace(/s$/, '')]) return MASCOTTES[m.replace(/s$/, '')]; return '🏅'; }
function pseudoDe(code) { let h = 0; for (const ch of code) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return ANIMAUX[h % ANIMAUX.length] + ' ' + ADJ[(h >>> 8) % ADJ.length]; }

const esc = (t) => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmt = (n) => n.toLocaleString('fr-FR');
const b64 = (s) => Buffer.from(s, 'utf8').toString('base64');
const enTete = (s) => '=?UTF-8?B?' + b64(s) + '?=';
/* Mail HTML ; avec le logo de la commune joint dans le mail (image intégrée, « cid:logo-commune ») :
   les messageries qui bloquent les images distantes (webmails de mairie, Outlook) l'affichent quand même. */
function mime(a, objet, html, logo) {
  const L = (t) => t.replace(/.{76}/g, '$&\r\n');
  let m;
  if (logo && logo.b64 && html.includes('cid:logo-commune')) {
    const bd = 'pav-' + Math.random().toString(36).slice(2);
    m = ['To: ' + a, 'Subject: ' + enTete(objet), 'MIME-Version: 1.0', 'Content-Type: multipart/related; boundary="' + bd + '"', '',
      '--' + bd, 'Content-Type: text/html; charset=UTF-8', 'Content-Transfer-Encoding: base64', '', L(b64(html)),
      '--' + bd, 'Content-Type: ' + logo.type, 'Content-Transfer-Encoding: base64', 'Content-ID: <logo-commune>', 'Content-Disposition: inline; filename="' + logo.nom + '"', '', L(logo.b64),
      '--' + bd + '--', ''].join('\r\n');
  } else m = ['To: ' + a, 'Subject: ' + enTete(objet), 'MIME-Version: 1.0', 'Content-Type: text/html; charset=UTF-8', 'Content-Transfer-Encoding: base64', '', L(b64(html))].join('\r\n');
  return Buffer.from(m, 'utf8').toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
/* Logos des communes, téléchargés une fois (publiés avec l'appli : <site>/logo.png).
   Appli de la mairie (portail) : si le site Collecte a un portail.json ({adresse, nom}), le bouton des mails y mène. */
const LOGOS = {}, PORTAILS = {};
for (let k = 0; k < communes.length; k++) {
  const c = communes[k]; if (!c || !c.commune || (SEULE && norm(c.commune) !== SEULE)) continue;
  const p = Object.fromEntries(tableau(((lus[k] && lus[k].valueRanges) || [])[0]).map(r => [txt(r[0]), txt(r[1])]));
  const site = (p['adresses.application'] || c.site || '').replace(/\/+$/, ''), f = (p['commune.logo'] || 'logo.png').replace(/^\/+/, '');
  if (!site) continue;
  try {
    const pj = await this.helpers.httpRequest({ method: 'GET', url: site + '/portail.json', json: true, timeout: 10000 });
    const ad = String((pj && pj.adresse) || '').trim();
    if (/^https:\/\/[^\s"'<>]+$/i.test(ad)) PORTAILS[k] = ad;
  } catch (e) { /* pas de portail : bouton vers Collecte */ }
  try {
    const rep = await this.helpers.httpRequest({ method: 'GET', url: site + '/' + f, encoding: 'arraybuffer', json: false, timeout: 15000 });
    const buf = Buffer.from(rep);
    if (buf.length > 100 && buf.length < 400000) LOGOS[k] = { b64: buf.toString('base64'), type: /\.jpe?g$/i.test(f) ? 'image/jpeg' : /\.webp$/i.test(f) ? 'image/webp' : /\.svg$/i.test(f) ? 'image/svg+xml' : 'image/png', nom: f.split('/').pop() };
  } catch (e) { LOGOS[k] = { erreur: String(e.message || e).slice(0, 120) }; }
}

const sorties = [], bilan = [];
communes.forEach((c, k) => {
  if (!c.commune || (SEULE && norm(c.commune) !== SEULE)) return;
  const vr = (lus[k] && lus[k].valueRanges) || [];
  const params = Object.fromEntries(tableau(vr[0]).map(r => [txt(r[0]), txt(r[1])]));
  /* Réglages en vigueur : commune → modèle commun → défaut (console, onglet Réglages Collecte). */
  const R = reglagesCollecte(MODELE_C, params);
  BAREME = { releve: Number(R['podium.releve']), signal: Number(R['podium.signal']), rattrapage: Number(R['podium.rattrapage']), semaine: Number(R['podium.semaine']) };
  RAPPEL_JOURS = Number(R['alertes.rappelJours']) || 3;
  /* Alertes activées commune par commune : le réglage doit avoir été enregistré dans la console
     (Communes → Modifier → Réglages de la tournée). Absent ou 0 : aucune alerte. */
  const seuil = Number(R['terrain.alerteMailJours'] || 0);
  const nomCommune = params['commune.nom'] || c.nom || c.commune;
  const appliCollecte = params['adresses.application'] || c.site || '';
  const cibleBouton = R['mails.bouton.cible'] || 'auto';
  const versPortail = !!PORTAILS[k] && cibleBouton !== 'collecte';
  const appli = versPortail ? PORTAILS[k] : appliCollecte;
  const COURSE_JOURS = R['podium.actif'] === 'non' ? 0 : Number(R['course.jours']) || 0;
  if (MODE === 'alertes' && !(seuil > 0) && !(COURSE_JOURS > 0)) { bilan.push({ commune: c.commune, motif: 'alertes non activées : délai à 0, et mail « la course » coupé (console → Jeu & alertes)' }); return; }
  if (MODE === 'alertes' && !(seuil > 0)) bilan.push({ commune: c.commune, motif: 'alertes du matin non activées (délai à 0) : seul le mail « la course » peut partir' });
  if (MODE === 'champions' && R['podium.actif'] === 'non') { bilan.push({ commune: c.commune, motif: 'jeu podium coupé pour cette commune' }); return; }
  /* Délai du bonus de rattrapage : celui des alertes, ou le réglage dédié quand les alertes sont coupées. */
  const seuilR = seuil > 0 ? seuil : (Number(R['podium.seuilRattrapage']) || 7);

  /* Agents (Releveurs : A code, B nom, C actif, … J points, K email, L pseudo, M podium).
     Seuls les agents « Jeu podium » (case cochée dans la console) reçoivent un mail et figurent au classement ;
     les points suivis par un agent non joueur sont traités comme sans agent (mail à la mairie). */
  const agents = tableau(vr[1]).slice(1).map(r => ({
    code: txt(r[0]).toUpperCase(), nom: txt(r[1]), actif: norm(r[2]) !== 'non', role: norm(r[3]),
    points: txt(r[9]).toUpperCase().split(/[,;\s]+/).filter(Boolean), email: txt(r[10]), pseudo: txt(r[11]), joue: ['oui', 'true', '1', 'x', 'vrai'].includes(norm(r[12]))
  })).filter(a => a.code && a.actif && (a.joue || (MODE === 'annonce' && a.role === 'referent')) && !/^code/i.test(a.code));
  agents.forEach(a => { if (!a.pseudo) a.pseudo = pseudoDe(a.code); });

  /* Points actifs (Referentiel). */
  const ref = objets(tableau(vr[2]));
  const cCode = col(ref.cols, /^site_code$/, /^code$/, /^site$/, /code/), cNom = col(ref.cols, /^nom$/, /nom/), cAct = col(ref.cols, /^actif$/, /actif|statut|etat/);
  const points = {};
  ref.lignes.forEach(l => {
    const code = txt(l[cCode]).toUpperCase(); if (!code) return;
    const act = cAct ? norm(l[cAct]) : 'oui';
    if (act && !['oui', 'true', '1', 'actif', 'en service'].includes(act)) return;
    if (!points[code]) points[code] = { code, nom: txt(l[cNom]) || code };
  });

  /* Observations : site, horodatage, releveur, signaux confirmés par l'analyse. */
  const obs = objets(tableau(vr[3]));
  const oSite = col(obs.cols, /^site_code$/, /^site$/, /site/), oTs = col(obs.cols, /^horodatage$/, /^ts$/, /horodatage|date/), oRel = col(obs.cols, /^releveur_code$/, /^releveur$/, /releveur|code_agent|agent_code/);
  const oSig = obs.cols.filter(x => /plein|depot/.test(x) && !/agent/.test(x));
  const liste = obs.lignes.map(l => ({ site: txt(l[oSite]).toUpperCase(), t: Date.parse(l[oTs]), qui: txt(l[oRel]).toUpperCase(), signal: oSig.some(s => vrai(l[s])) }))
    .filter(o => o.site && isFinite(o.t) && o.t <= maintenant.getTime()).sort((a, b) => a.t - b.t);
  /* Auteur d'un relevé : code de l'agent (releveur_code) ou, pour les plus anciens, son nom (releveur). */
  { const tous = tableau(vr[1]).slice(1).map(r => ({ code: txt(r[0]).toUpperCase(), nom: txt(r[1]) })).filter(a => a.code), codes = new Set(tous.map(a => a.code)), parNom = {};
    tous.forEach(a => { const k = norm(a.nom); if (k) parNom[k] = k in parNom ? null : a.code; });
    liste.forEach(o => { if (!codes.has(o.qui)) { const c = parNom[norm(o.qui)]; if (c) o.qui = c; } }); }
  const dernier = {}; liste.forEach(o => { dernier[o.site] = o.t; });

  /* Retard d'un point à un instant donné (jours depuis le dernier relevé avant cet instant). */
  const parSite = {}; liste.forEach(o => { (parSite[o.site] = parSite[o.site] || []).push(o.t); });
  const retardA = (site, t) => { const l = parSite[site] || []; let d = null; for (const x of l) { if (x <= t) d = x; else break; } return d === null ? Infinity : Math.floor((t - d) / JOUR); };

  /* Score d'un mois (jusqu'à « fin ») : relevés, signalements, rattrapages, bonus du lundi. */
  function classer(moisX, fin) {
    const score = {}, deja = new Set();
    agents.forEach(a => { score[a.code] = 0; });
    liste.forEach(o => {
      if (o.t > fin || moisParis(o.t) !== moisX || !(o.qui in score)) return;
      const cle = o.qui + '|' + o.site + '|' + jourParis(o.t);
      if (deja.has(cle)) return; deja.add(cle);
      score[o.qui] += BAREME.releve;
      if (o.signal) score[o.qui] += BAREME.signal;
      const avant = retardA(o.site, o.t - 1);
      if (avant !== Infinity && avant >= seuilR) score[o.qui] += BAREME.rattrapage;
    });
    for (let d = new Date(moisX + '-01T12:00:00Z'); d.getTime() <= fin && moisParis(d) === moisX; d = new Date(d.getTime() + JOUR)) {
      if (d.getUTCDay() !== 1) continue;
      agents.forEach(a => {
        if (!a.points.length) return;
        let ok = true;
        for (let j = 1; j <= 7 && ok; j++) { const t = d.getTime() - j * JOUR; a.points.forEach(p => { if (points[p] && retardA(p, t) >= seuilR) ok = false; }); }
        if (ok) score[a.code] += BAREME.semaine;
      });
    }
    const cl = agents.filter(a => score[a.code] > 0 || a.points.length).map(a => ({ code: a.code, pseudo: a.pseudo, score: score[a.code] }))
      .sort((a, b) => b.score - a.score || a.pseudo.localeCompare(b.pseudo, 'fr'));
    cl.forEach((x, i) => { x.rang = i > 0 && cl[i - 1].score === x.score ? cl[i - 1].rang : i + 1; });
    return cl;
  }
  const mois = moisParis(maintenant);
  const classement = classer(mois, maintenant.getTime());

  /* Points en retard aujourd'hui. */
  const retards = Object.values(points).map(p => ({ ...p, jours: dernier[p.code] ? Math.floor((maintenant - dernier[p.code]) / JOUR) : null }))
    .filter(p => p.jours === null || p.jours >= seuil);
  const nomMois = maintenant.toLocaleDateString('fr-FR', { month: 'long', timeZone: 'Europe/Paris' });
  const medaille = (r) => r === 1 ? '🥇' : r === 2 ? '🥈' : r === 3 ? '🥉' : r + 'ᵉ';
  const tableauHtml = (moi) => '<table style="border-collapse:collapse;width:100%;max-width:420px;font-size:15px">'
    + classement.slice(0, 8).concat(moi && !classement.slice(0, 8).some(x => x.code === moi) ? classement.filter(x => x.code === moi) : [])
      .map(x => `<tr style="${x.code === moi ? 'font-weight:700;background:#FFF4D6' : ''}"><td style="padding:6px 8px;width:42px">${medaille(x.rang)}</td><td style="padding:6px 8px">${esc(x.code === moi ? 'Toi (' + x.pseudo + ')' : x.pseudo)}</td><td style="padding:6px 8px;text-align:right;white-space:nowrap">${fmt(x.score)} pts</td></tr>`).join('')
    + '</table>';
  const bouton = appli ? `<p style="margin:22px 0"><a href="${esc(appli)}" style="display:inline-block;background:#E8B000;color:#1A1F1C;padding:13px 22px;border-radius:10px;font-weight:700;text-decoration:none">${esc(R['mails.bouton.texte'] || (versPortail ? '📱 Ouvrir l\'appli de la mairie' : '♻️ Ouvrir l\'appli Collecte'))}</a></p>` : '';
  const pied = `<p style="color:#6b6b6b;font-size:13px;margin-top:26px">Collecte — ${esc(nomCommune)}. Règlement : ${esc(rendreReglement(R)).replace(/\n/g, ' ')}</p>`;
  const cadre = (corps) => `<div style="font-family:system-ui,Segoe UI,Arial,sans-serif;color:#1A1F1C;max-width:560px;margin:auto;padding:8px 4px;line-height:1.45">${corps}</div>`;
  /* Mails modifiables : repères communs, logo de la commune (publié avec son appli) et signature. */
  const deCommune = /^[aeiouyhâéèêîôû]/i.test(nomCommune) ? "d'" + nomCommune : 'de ' + nomCommune;
  const dPrec = new Date(mois + '-01T12:00:00Z'); dPrec.setUTCDate(0);
  const moisPrec = moisParis(dPrec), nomMoisPrec = dPrec.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric', timeZone: 'Europe/Paris' });
  const logoUrl = appliCollecte ? appliCollecte.replace(/\/+$/, '') + '/' + (params['commune.logo'] || 'logo.png').replace(/^\/+/, '') : '';
  const VALS = { commune: nomCommune, de_commune: deCommune, mois: nomMois, mois_passe: nomMoisPrec, lien: appli };
  const LOGO = LOGOS[k] && LOGOS[k].b64 ? LOGOS[k] : null;
  const srcLogo = LOGO ? 'cid:logo-commune' : logoUrl;
  const BLOCS = { logo: srcLogo ? `<img src="${esc(srcLogo)}" width="64" alt="${esc(nomCommune)}" style="width:64px;height:auto;display:block;margin:0 0 6px;border-radius:6px">` : '', bouton };
  const signature = remplirMail(R['mails.signature'], VALS, BLOCS);
  const medailleC = (r) => r === 1 ? '🥇' : r === 2 ? '🥈' : r === 3 ? '🥉' : r + 'ᵉ';

  /* Console « Écrire à tous les joueurs » : joueurs du challenge et référents de quartier actifs, adresses lues dans Releveurs. */
  if (MODE === 'annonce') {
    if (!SEULE) { bilan.push({ commune: c.commune, motif: 'annonce : commune non précisée' }); return; }
    const objetA = txt(depart.objet).replace(/\s+/g, ' ').slice(0, 200), texteA = String(depart.texte || '').replace(/\r\n?/g, '\n').slice(0, 8000).trim();
    if (!objetA || !texteA) { bilan.push({ commune: c.commune, motif: 'objet ou texte vide' }); return; }
    const vus = new Set();
    agents.forEach(a => {
      if (!a.email) { bilan.push({ commune: c.commune, agent: a.nom || a.code, motif: 'pas d’e-mail' }); return; }
      const cleA = norm(a.email); if (vus.has(cleA)) return; vus.add(cleA);
      const v = Object.assign({}, VALS, { prenom: a.nom || a.pseudo, pseudo: a.pseudo, mascotte: mascotte(a.pseudo) });
      const corps = texteA.split(/\n{2,}/).map(par => '<p>' + esc(remplirTexte(par, v)).replace(/\n/g, '<br>') + '</p>').join('\n');
      const html = cadre(corps + bouton + signature);
      const objet = remplirTexte(objetA, v);
      const vers = DEST_TEST || a.email;
      const o2 = (DEST_TEST && vers !== a.email ? '[Test → ' + a.email + '] ' : '') + objet;
      sorties.push({ envoyer: !ESSAI || (!!DEST_TEST && sorties.filter(x => x.envoyer).length < 2), a: vers, objet: o2, raw: mime(vers, o2, html, LOGO), agent: a.nom || a.code, annonce: true, commune: c.commune });
    });
    bilan.push({ commune: c.commune, annonce: vus.size + ' destinataire' + (vus.size > 1 ? 's' : '') });
    return;
  }

  /* Le 1er du mois (ou essai depuis la console) : mail des champions du mois écoulé à chaque joueur. */
  if (MODE === 'champions') {
    const finPrec = new Date(mois + '-01T00:00:00+01:00').getTime() - 1;
    const clP = classer(moisPrec, finPrec), haut = clP.filter(x => x.score > 0);
    if (!haut.length) { bilan.push({ commune: c.commune, motif: 'aucun point marqué en ' + nomMoisPrec + ' : pas de mail des champions' }); return; }
    etat.champions = etat.champions || {};
    const podiumHtml = '<table style="border-collapse:collapse;width:100%;max-width:420px;font-size:16px;margin:8px 0">'
      + haut.slice(0, 3).map(x => `<tr><td style="padding:8px;font-size:26px;width:44px">${medailleC(x.rang)}</td><td style="padding:8px;font-weight:700">${mascotte(x.pseudo)} ${esc(x.pseudo)}</td><td style="padding:8px;text-align:right;font-size:20px;font-weight:700;white-space:nowrap">${fmt(x.score)} pts</td></tr>`).join('') + '</table>';
    agents.forEach(a => {
      if (!a.email) { bilan.push({ commune: c.commune, agent: a.nom || a.code, motif: 'pas d’e-mail' }); return; }
      const cle = c.commune + '|' + a.code;
      if (!ESSAI && etat.champions[cle] === moisPrec) { bilan.push({ commune: c.commune, agent: a.nom || a.code, attente: 'déjà envoyé pour ' + nomMoisPrec }); return; }
      const moi = clP.find(x => x.code === a.code) || { score: 0, rang: clP.length + 1 };
      const ton = moi.score > 0 && moi.rang === 1 ? `Tu remportes le classement de ${nomMoisPrec} avec ${fmt(moi.score)} pts ! 🎉`
        : moi.score > 0 && moi.rang <= 3 ? `Tu montes sur le podium : ${medailleC(moi.rang)} avec ${fmt(moi.score)} pts ! 🎉`
        : moi.score > 0 ? `Tu termines ${moi.rang}ᵉ avec ${fmt(moi.score)} pts. Merci pour ta participation !`
        : `Pas de points en ${nomMoisPrec} : ce mois-ci, chaque relevé compte (+${fmt(BAREME.releve)} pts) !`;
      const v = Object.assign({}, VALS, { prenom: a.nom || a.pseudo, pseudo: a.pseudo, mascotte: mascotte(a.pseudo), rang: moi.score > 0 ? moi.rang : '', score: fmt(moi.score), ton_resultat: ton });
      const vainqueur = moi.score > 0 && moi.rang === 1 && R['podium.vainqueur'] !== 'non';
      const recompense = txt(R['podium.recompense']);
      const diplome = `<table role="presentation" style="margin:6px auto 14px;border:3px solid #E8B000;border-radius:16px;background:#FFF6D6;text-align:center;border-collapse:separate"><tr><td style="padding:16px 34px"><div style="font-size:46px;line-height:1.1">${mascotte(a.pseudo)}</div><div style="font-size:21px;font-weight:700;margin-top:4px">${esc(a.pseudo)}</div><div style="font-size:13px;letter-spacing:.06em;text-transform:uppercase;color:#6A5200;font-weight:700;margin-top:4px">Champion de ${esc(nomMoisPrec)}</div><div style="font-size:14px;margin-top:4px">${fmt(moi.score)} pts</div></td></tr></table>`;
      const blocRecompense = recompense ? `<p style="background:#F6F7F4;border-radius:10px;padding:12px 14px"><b>Ta récompense :</b> ${esc(recompense)}</p>` : '';
      const html = vainqueur
        ? cadre(remplirMail(R['mails.vainqueur.corps'], v, Object.assign({}, BLOCS, { podium: podiumHtml, diplome, recompense: blocRecompense })) + signature + pied)
        : cadre(remplirMail(R['mails.champions.corps'], v, Object.assign({}, BLOCS, { podium: podiumHtml })) + signature + pied);
      const objet = (vainqueur ? remplirTexte(R['mails.vainqueur.objet'], v).replace(/\s+/g, ' ').trim() : '')
        || remplirTexte(R['mails.champions.objet'], v).replace(/\s+/g, ' ').trim() || '🏆 Les champions de ' + nomMoisPrec;
      const vers = DEST_TEST || a.email;
      const o2 = (DEST_TEST && vers !== a.email ? '[Test → ' + a.email + '] ' : '') + objet;
      sorties.push({ envoyer: !ESSAI || !!DEST_TEST, a: vers, objet: o2, raw: mime(vers, o2, html, LOGO), cle, champions: moisPrec, agent: a.nom || a.code, pseudo: a.pseudo, rang: moi.rang, score: moi.score, commune: c.commune });
    });
    bilan.push({ commune: c.commune, logo: LOGO ? 'joint au mail' : (LOGOS[k] && LOGOS[k].erreur) || 'lien', champions: nomMoisPrec, podium: haut.slice(0, 3).map(x => x.rang + '. ' + x.pseudo + ' ' + x.score) });
    return;
  }

  function envoyer(cle, a, objet, html, info) {
    const prec = etat.alertesReleve[cle];
    const du = prec ? Math.floor((maintenant - new Date(prec)) / JOUR) : Infinity;
    if (du < RAPPEL_JOURS) { bilan.push({ commune: c.commune, a, attente: 'rappel dans ' + (RAPPEL_JOURS - du) + ' j', ...info }); return; }
    const vers = DEST_TEST || a;
    sorties.push({ envoyer: !ESSAI || !!DEST_TEST, a: vers, objet: (DEST_TEST && vers !== a ? '[Test → ' + a + '] ' : '') + objet, raw: mime(vers, (DEST_TEST && vers !== a ? '[Test → ' + a + '] ' : '') + objet, html, LOGO), cle, ...info, commune: c.commune });
  }

  /* Un mail par agent qui a des points en retard parmi ceux qu'il suit. */
  const suivis = new Set(), alertesDuJour = new Set();
  if (seuil > 0) agents.forEach(a => {
    a.points.forEach(p => suivis.add(p));
    const siens = retards.filter(p => a.points.includes(p.code));
    const cle = c.commune + '|' + a.code;
    if (!siens.length) { delete etat.alertesReleve[cle]; return; }
    if (!a.email) { bilan.push({ commune: c.commune, agent: a.nom || a.code, motif: 'pas d’e-mail', points: siens.map(p => p.code) }); return; }
    const moi = classement.find(x => x.code === a.code) || { score: 0, rang: classement.length + 1 };
    const devant = classement.filter(x => x.score > moi.score).pop();
    const gain = siens.length * (BAREME.releve + BAREME.rattrapage);
    let elan;
    if (!devant) elan = moi.score > 0 ? `Tu es en tête ! Relever ${siens.length > 1 ? 'ces points' : 'ce point'} te rapporte +${fmt(gain)} pts pour garder ta place.` : `Relever ${siens.length > 1 ? 'ces points' : 'ce point'} te rapporte +${fmt(gain)} pts.`;
    else { const ecart = devant.score - moi.score + 1; elan = gain >= ecart ? `Avec ${siens.length > 1 ? 'ces points' : 'ce point'} (+${fmt(gain)} pts), tu passes devant ${esc(devant.pseudo)} et tu prends la ${medaille(devant.rang)} place !` : `Plus que ${fmt(ecart)} pts pour passer devant ${esc(devant.pseudo)} : ${siens.length > 1 ? 'ces points t’en rapportent' : 'ce point t’en rapporte'} déjà ${fmt(gain)}.`; }
    const liste = siens.map(p => `<li style="margin:4px 0"><b>${esc(p.nom)}</b> — ${p.jours === null ? 'pas encore de relevé' : 'sans relevé depuis ' + p.jours + ' jours'} · <b style="color:#1F6B3A">+${BAREME.releve + BAREME.rattrapage} pts</b></li>`).join('');
    const premier = siens[0].nom.replace(/^Îlot\s+/i, '');
    const objetAuto = siens.length > 1 ? `🏆 ${siens.length} points t'attendent — jusqu'à +${fmt(gain)} pts` : `🏆 ${premier} t'attend — +${fmt(gain)} pts à gagner`;
    const v = Object.assign({}, VALS, { prenom: a.nom || a.pseudo, pseudo: a.pseudo, rang: moi.rang, score: fmt(moi.score), objet_auto: objetAuto, premier_point: premier, nb_points: siens.length, gain: fmt(gain),
      phrase_points: siens.length > 1 ? 'Ces points attendent un relevé.' : 'Ce point attend un relevé.' });
    const objet = remplirTexte(R['mails.alerte.objet'], v).replace(/\s+/g, ' ').trim() || objetAuto;
    const html = cadre(remplirMail(R['mails.alerte.corps'], v, Object.assign({}, BLOCS, { liste_points: `<ul style="padding-left:20px">${liste}</ul>`, elan, classement: tableauHtml(a.code) })) + signature + pied);
    alertesDuJour.add(a.code);
    envoyer(cle, a.email, objet, html, { agent: a.nom || a.code, pseudo: a.pseudo, rang: moi.rang, score: moi.score, points: siens.map(p => p.code) });
  });
  if (seuil > 0) {

  /* Points en retard que personne ne suit : la mairie (adresses d'alerte de la commune). */
  const orphelins = retards.filter(p => !suivis.has(p.code));
  const cleM = c.commune + '|_mairie';
  if (!orphelins.length) delete etat.alertesReleve[cleM];
  else if (!c.alertes) bilan.push({ commune: c.commune, motif: 'points en retard sans agent, et pas d’adresse d’alerte', points: orphelins.map(p => p.code) });
  else {
    const html = cadre(`<p>Bonjour,</p><p>${orphelins.length > 1 ? 'Ces points n’ont' : 'Ce point n’a'} pas été relevé${orphelins.length > 1 ? 's' : ''} depuis ${seuil} jours ou plus, et aucun agent ne ${orphelins.length > 1 ? 'les' : 'le'} suit :</p>`
      + `<ul style="padding-left:20px">${orphelins.map(p => `<li><b>${esc(p.nom)}</b> — ${p.jours === null ? 'pas encore de relevé' : p.jours + ' jours'}</li>`).join('')}</ul>`
      + `<p>Pour qu'un agent soit prévenu directement : console → Agents → Modifier → <b>Points suivis</b>.</p>`
      + `<h3 style="margin:22px 0 6px;font-size:16px">🏆 Classement provisoire de ${nomMois}</h3>${tableauHtml('')}${signature}${pied}`);
    envoyer(cleM, c.alertes, `Collecte ${nomCommune} : ${orphelins.length} point${orphelins.length > 1 ? 's' : ''} sans relevé ni agent`, html, { agent: 'mairie', points: orphelins.map(p => p.code) });
  }
  }

  /* Mail « la course » : de temps en temps (au plus tous les course.jours), seulement quand la course bouge.
     Aucune lecture en plus : même classement que les alertes. Pas le 1er ni le 2 (mail des champions). */
  const course = [];
  if (COURSE_JOURS > 0) {
    const jourM = Number(jourParis(maintenant).slice(8, 10));
    const finMois = new Date(Date.UTC(Number(mois.slice(0, 4)), Number(mois.slice(5, 7)), 0)).getUTCDate();
    const restants = finMois - jourM;
    const debutMois = new Date(mois + '-01T00:00:00+01:00').getTime();
    const dateTxt = maintenant.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', timeZone: 'Europe/Paris' });
    const finTxt = restants <= 0 ? 'C’est le dernier jour du mois !' : restants === 1 ? 'Plus qu’un jour avant la fin du mois.' : `Encore ${restants} jours avant la fin du mois.`;
    const joueurs = classement.length, haut = classement[0];
    const maxS = Math.max(1, ...classement.map(x => x.score));
    const courseHtml = (moiC) => '<table role="presentation" style="border-collapse:collapse;width:100%;max-width:460px;font-size:15px">'
      + classement.slice(0, 8).concat(moiC && !classement.slice(0, 8).some(x => x.code === moiC) ? classement.filter(x => x.code === moiC) : []).map(x => {
        const pct = Math.max(4, Math.round(x.score / maxS * 100)), moiL = x.code === moiC;
        return `<tr style="${moiL ? 'font-weight:700' : ''}"><td style="padding:5px 6px;width:34px">${medaille(x.rang)}</td><td style="padding:5px 6px;white-space:nowrap">${mascotte(x.pseudo)} ${esc(moiL ? 'Toi (' + x.pseudo + ')' : x.pseudo)}</td>`
          + `<td style="padding:5px 6px;width:42%"><div style="background:#EEF0EC;border-radius:8px;height:12px"><div style="background:${moiL ? '#E8B000' : '#C9CFC6'};width:${pct}%;height:12px;border-radius:8px"></div></div></td><td style="padding:5px 6px;text-align:right;white-space:nowrap">${fmt(x.score)} pts</td></tr>`;
      }).join('') + '</table>';
    if (jourM <= 2) bilan.push({ commune: c.commune, course: 'pas de mail « la course » le 1er et le 2 (mail des champions)' });
    else if (joueurs < 2) bilan.push({ commune: c.commune, course: 'moins de 2 joueurs au classement' });
    else agents.forEach(a => {
      const moi = classement.find(x => x.code === a.code); if (!moi) return;
      const cle = c.commune + '|' + a.code;
      const prec = etat.course[cle] ? Date.parse(etat.course[cle]) : NaN;
      const ilYa = isFinite(prec) ? Math.floor((maintenant - prec) / JOUR) : Infinity;
      if (!ESSAI && ilYa < COURSE_JOURS) { course.push(a.pseudo + ' : dans ' + (COURSE_JOURS - ilYa) + ' j'); return; }
      if (!ESSAI && alertesDuJour.has(a.code)) { course.push(a.pseudo + ' : déjà un mail d’alerte ce matin'); return; }
      /* Point de comparaison : le dernier mail « la course » de ce mois, sinon il y a course.jours jours. */
      const refT = Math.max(debutMois, isFinite(prec) ? prec : maintenant.getTime() - COURSE_JOURS * JOUR);
      const avant = refT > debutMois ? classer(mois, refT) : [];
      const sA = (code) => { const x = avant.find(y => y.code === code); return x ? x.score : 0; };
      const sN = (code) => { const x = classement.find(y => y.code === code); return x ? x.score : 0; };
      const mM = mascotte(a.pseudo);
      const dePasse = avant.length ? classement.filter(x => x.code !== a.code && sA(x.code) < sA(a.code) && x.score > moi.score) : [];
      const doubles = avant.length ? classement.filter(x => x.code !== a.code && sA(x.code) > sA(a.code) && x.score < moi.score) : [];
      const devant = classement.filter(x => x.score > moi.score).pop();
      const derriere = classement.filter(x => x.score < moi.score)[0];
      const ancienChef = avant.length ? avant[0] : null;
      const nom = (x) => mascotte(x.pseudo) + ' ' + x.pseudo;
      const exAequo = classement.filter(x => x.score === haut.score).length;
      let accroche = '', objetAuto = '';
      if (dePasse.length) { const x = dePasse[0]; accroche = `${esc(nom(x))} vient de te doubler ! Tu es maintenant ${medaille(moi.rang)} sur ${joueurs}.`; objetAuto = `${nom(x)} t’a doublé !`; }
      else if (doubles.length) { const x = doubles[doubles.length - 1]; accroche = `Bravo, tu as doublé ${esc(nom(x))} : te voilà ${medaille(moi.rang)}${moi.rang === 1 ? ', en tête de la course' : ''} !`; objetAuto = `${mM} Tu as doublé ${x.pseudo} !`; }
      else if (ancienChef && haut && exAequo === 1 && haut.code !== ancienChef.code && haut.score > 0) { accroche = `Changement en tête : ${esc(nom(haut))} prend la première place !`; objetAuto = `${nom(haut)} prend la tête de la course`; }
      else if (jourM >= 15 && (!isFinite(prec) || prec < debutMois + 14 * JOUR)) { accroche = exAequo > 1 ? `Mi-course ! ${exAequo} joueurs sont à égalité en tête avec ${fmt(haut.score)} pts : tout reste à jouer.` : `Mi-course ! ${esc(nom(haut))} mène avec ${fmt(haut.score)} pts, mais rien n’est joué.`; objetAuto = `${mM} Mi-course : rien n’est joué !`; }
      else if (restants <= 3 && (!isFinite(prec) || prec < debutMois + (finMois - 4) * JOUR)) { accroche = `Dernière ligne droite : le podium de ${esc(nomMois)} se joue maintenant !`; objetAuto = `${mM} Plus que ${restants + 1} jours pour le podium !`; }
      else if (devant && devant.score - moi.score <= 2 * BAREME.releve) { const e = devant.score - moi.score + 1; accroche = `Plus que ${fmt(e)} pts entre ${esc(nom(devant))} et toi : un ou deux relevés et tu passes devant !`; objetAuto = `${mM} Plus que ${fmt(e)} pts pour doubler ${devant.pseudo}`; }
      else if (moi.score === 0 && jourM >= 7) { accroche = `La course de ${esc(nomMois)} a commencé sans toi : un relevé rapporte +${fmt(BAREME.releve)} pts.`; objetAuto = `${mM} La course a commencé sans toi !`; }
      if (!accroche) { course.push(a.pseudo + ' : rien de neuf'); return; }
      if (!a.email) { bilan.push({ commune: c.commune, agent: a.nom || a.code, motif: 'pas d’e-mail (mail « la course »)' }); return; }
      const elan = !devant ? (moi.score > 0 ? 'Tu es en tête : garde ta place !' : '') + (derriere ? ` ${nom(derriere)} est à ${fmt(moi.score - derriere.score)} pts derrière toi.` : '')
        : `Plus que ${fmt(devant.score - moi.score + 1)} pts pour passer devant ${nom(devant)}.`;
      const v = Object.assign({}, VALS, { prenom: a.nom || a.pseudo, pseudo: a.pseudo, mascotte: mM, rang: moi.rang, score: fmt(moi.score), date: dateTxt, fin_du_mois: finTxt, objet_auto: objetAuto, elan: elan.trim() });
      const html = cadre(remplirMail(R['mails.course.corps'], v, Object.assign({}, BLOCS, { accroche, course: courseHtml(a.code) })) + signature + pied);
      const objet = remplirTexte(R['mails.course.objet'], v).replace(/\s+/g, ' ').trim() || objetAuto;
      const vers = DEST_TEST || a.email;
      const o2 = (DEST_TEST && vers !== a.email ? '[Test → ' + a.email + '] ' : '') + objet;
      sorties.push({ envoyer: !ESSAI || !!DEST_TEST, a: vers, objet: o2, raw: mime(vers, o2, html, LOGO), cle, course: jourParis(maintenant), agent: a.nom || a.code, pseudo: a.pseudo, rang: moi.rang, score: moi.score, commune: c.commune });
      course.push(a.pseudo + ' : ' + objetAuto);
    });
  }
  if (COURSE_JOURS > 0 && course.length) bilan.push({ commune: c.commune, course });
  bilan.push({ commune: c.commune, logo: LOGO ? 'joint au mail' : (LOGOS[k] && LOGOS[k].erreur) || 'lien', seuil, enRetard: retards.map(p => p.code + (p.jours === null ? '' : ' (' + p.jours + ' j)')), classement: classement.slice(0, 5).map(x => x.rang + '. ' + x.pseudo + ' ' + x.score), colonnes: { site: oSite, horodatage: oTs, releveur: oRel, signaux: oSig } });
});

/* Mémoriser les envois réels (pas en essai sans destinataire). */
sorties.forEach(s => { if (s.envoyer && !DEST_TEST && !ESSAI) { if (s.annonce) return; if (s.champions) { etat.champions = etat.champions || {}; etat.champions[s.cle] = s.champions; } else if (s.course) etat.course[s.cle] = maintenant.toISOString(); else etat.alertesReleve[s.cle] = maintenant.toISOString(); } });
return sorties.filter(s => s.envoyer).map(s => ({ json: s }))
  .concat([{ json: { bilan: true, memoire: Object.keys(memNouv__).length ? memNouv__ : undefined, essai: ESSAI, destinataire: DEST_TEST || '', mails: sorties.map(s => ({ a: s.a, objet: s.objet, agent: s.agent, envoye: s.envoyer })), detail: bilan } }]);
