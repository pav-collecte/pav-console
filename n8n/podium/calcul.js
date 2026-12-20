// Podium des releveurs, côté appli Collecte (workflow « PAV — validation terrain des points »).
// Actions : « podium » (lecture) et « pseudo » (changer son pseudo). Authentifié par le code agent
// (nœud « Verifier le code »). Entrée : « Podium : lire » (valueRanges : Parametres, Releveurs A:L,
// Referentiel, Observations). Le classement ne montre que des pseudos. Seuls les agents qui ont la case
// « Jeu podium » cochée dans la console (Releveurs, colonne M « podium ») participent.
const txt = (v) => (v === undefined || v === null) ? '' : String(v).trim();
const norm = (v) => txt(v).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const JOUR = 864e5;

const wh = $('Webhook PAV').first().json;
const body = wh.body || {};
const action = txt(body.action);
const MOI = txt(body.code).toUpperCase();
const verif = (() => { try { return $('Verifier le code').first().json; } catch (e) { return {}; } })();
const maintenant = body.maintenant_test ? new Date(body.maintenant_test) : new Date();
const vr = $input.first().json.valueRanges || [];
const tableau = (x) => (x && x.values) || [];

const params = Object.fromEntries(tableau(vr[0]).map(r => [txt(r[0]), txt(r[1])]));
/* Réglages Collecte (alertes du matin et jeu podium) : modèle commun + surcharge par commune.
   Modèle : onglet Admin du classeur commun, clés « modele.<clé> ». Commune : onglet Parametres
   de son classeur, clé « <clé> ». Valeur vide = hérite (commune → modèle → défaut ci-dessous).
   Ce bloc est recopié tel quel dans : console (onglet Réglages Collecte), n8n « Params : calcul »,
   « Alertes : calcul » et « Podium : calcul ». */
const REGLEMENT_DEFAUT = "Classement remis à zéro le 1er de chaque mois.\n+{releve} pts par point relevé (une fois par point et par jour).\n+{rattrapage} pts de plus si le point attendait depuis {seuil} jours ou plus.\n+{signal} pts par signalement confirmé (conteneur plein, dépôt sauvage).\n+{semaine} pts chaque lundi si aucun de tes points suivis n'a pris de retard la semaine passée.\nSeul ton pseudo apparaît dans le classement.";
const SPEC_COLLECTE = [
  { cle: 'terrain.alerteMailJours', groupe: 'Alertes du matin', lib: "Mail aux agents après X jours sans relevé d'un de leurs points", aide: '0 = pas d’alerte ; 7 conseillé', defaut: '0', type: 'entier', min: 0, max: 99, unite: 'jours' },
  { cle: 'alertes.rappelJours', groupe: 'Alertes du matin', lib: 'Pas plus d’un rappel au même agent tous les', aide: 'le mail ne revient pas chaque matin', defaut: '3', type: 'entier', min: 1, max: 30, unite: 'jours' },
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
/* Réglages en vigueur : commune → modèle commun (onglet Admin, lu par « Code admin commun ») → défaut. */
const MODELE_C = (() => { try { return modeleDepuisAdmin($('Code admin commun').first().json.values || []); } catch (e) { return {}; } })();
const R = reglagesCollecte(MODELE_C, params);
const BAREME = { releve: Number(R['podium.releve']), signal: Number(R['podium.signal']), rattrapage: Number(R['podium.rattrapage']), semaine: Number(R['podium.semaine']) };
const ACTIF = R['podium.actif'] !== 'non';
const SEUIL = Number(R['terrain.alerteMailJours']) > 0 ? Number(R['terrain.alerteMailJours']) : (Number(R['podium.seuilRattrapage']) || 7);
const MOT = '';
/* Course à l'ouverture de l'appli (console → Jeu & alertes) : jour (une fois par jour), toujours, non. Clé récente,
   lue directement (la copie du bloc de réglages de ce nœud est plus ancienne). */
const OUVERTURE = (() => { const v = txt(params['podium.ouverture']) || txt(MODELE_C['podium.ouverture']); return ['jour', 'toujours', 'non'].includes(v) ? v : 'jour'; })();
const REGLEMENT = rendreReglement(R);

const jourParis = (d) => new Date(d).toLocaleDateString('fr-CA', { timeZone: 'Europe/Paris' });
const moisParis = (d) => jourParis(d).slice(0, 7);
function objets(rows) {
  if (!rows.length) return { cols: [], lignes: [] };
  const cols = rows[0].map(c => norm(c));
  return { cols, lignes: rows.slice(1).map(r => Object.fromEntries(cols.map((c, i) => [c, txt(r[i])]))) };
}
const col = (cols, ...m) => { for (const r of m) { const c = cols.find(x => r.test(x)); if (c) return c; } return null; };
const vrai = (v) => { const t = norm(v); return !!t && !['0', 'non', 'false', 'faux', 'no', '-'].includes(t); };

const ANIMAUX = ['Hérisson', 'Renard', 'Blaireau', 'Castor', 'Faucon', 'Lynx', 'Chamois', 'Bouquetin', 'Héron', 'Écureuil', 'Hibou', 'Martinet', 'Loriot', 'Sanglier', 'Chevreuil', 'Milan'];
const ADJ = ['vert', 'agile', 'malin', 'rapide', 'discret', 'vaillant', 'curieux', 'joyeux', 'rusé', 'tenace', 'futé', 'matinal'];
function pseudoDe(code) { let h = 0; for (const ch of code) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return ANIMAUX[h % ANIMAUX.length] + ' ' + ADJ[(h >>> 8) % ADJ.length]; }

/* Agents : A code, B nom, C actif, … J points, K email, L pseudo, M podium (oui = participe). Ligne de la feuille = indice + 1. */
const lignesR = tableau(vr[1]);
const agents = lignesR.slice(1).map((r, i) => ({
  ligne: i + 2, code: txt(r[0]).toUpperCase(), nom: txt(r[1]), actif: norm(r[2]) !== 'non',
  points: txt(r[9]).toUpperCase().split(/[,;\s]+/).filter(Boolean), pseudoPerso: txt(r[11]), joue: ['oui', 'true', '1', 'x', 'vrai'].includes(norm(r[12]))
})).filter(a => a.code && !/^code/i.test(a.code));
agents.forEach(a => { a.pseudo = a.pseudoPerso || pseudoDe(a.code); });
const actifs = agents.filter(a => a.actif && a.joue);
const moi = agents.find(a => a.code === MOI) || null;

/* ---------- Changer de pseudo ---------- */
if (action === 'pseudo') {
  const p = txt(body.pseudo).replace(/\s+/g, ' ');
  const err = (m) => [{ json: { ecrire: false, reponse: { ok: false, erreur: m } } }];
  if (!moi) return err("Seuls les agents de la commune ont un pseudo (pas le code administrateur commun).");
  if (!moi.joue) return err("Tu ne participes pas au podium : demande à la mairie de cocher « Jeu podium » sur ta fiche.");
  if (p.length < 3 || p.length > 24) return err('Ton pseudo doit faire entre 3 et 24 caractères.');
  if (!/^[\p{L}\p{N}][\p{L}\p{N} '’._-]*$/u.test(p)) return err('Lettres, chiffres, espaces, tirets et apostrophes seulement.');
  const n = norm(p).replace(/[^a-z0-9]/g, '');
  const INTERDITS = ['con', 'conne', 'connard', 'connasse', 'pute', 'putain', 'salope', 'encule', 'merde', 'bite', 'couille', 'nique', 'fdp', 'pd', 'nazi', 'hitler', 'admin', 'administrateur', 'mairie', 'maire'];
  if (INTERDITS.some(m => n === m || (m.length >= 5 && n.includes(m)))) return err('Ce pseudo n’est pas accepté : choisis-en un autre.');
  if (agents.some(a => a.code !== MOI && norm(a.pseudo).replace(/[^a-z0-9]/g, '') === n)) return err('Ce pseudo est déjà pris dans la commune.');
  const entete = norm((lignesR[0] || [])[11]) !== 'pseudo';
  return [{ json: { ecrire: true, ligne: moi.ligne, pseudo: p, entete, reponse: { ok: true, pseudo: p } } }];
}

/* ---------- Classement ---------- */
const ref = objets(tableau(vr[2]));
const cCode = col(ref.cols, /^site_code$/, /^code$/, /^site$/, /code/), cAct = col(ref.cols, /^actif$/, /actif|statut|etat/);
const points = new Set();
ref.lignes.forEach(l => {
  const c = txt(l[cCode]).toUpperCase(); if (!c) return;
  const a = cAct ? norm(l[cAct]) : 'oui';
  if (a && !['oui', 'true', '1', 'actif', 'en service'].includes(a)) return;
  points.add(c);
});
const obs = objets(tableau(vr[3]));
const oSite = col(obs.cols, /^site_code$/, /^site$/, /site/), oTs = col(obs.cols, /^horodatage$/, /^ts$/, /horodatage|date/), oRel = col(obs.cols, /^releveur_code$/, /^releveur$/, /releveur|code_agent|agent_code/);
const oSig = obs.cols.filter(x => /plein|depot/.test(x) && !/agent/.test(x));
const liste = obs.lignes.map(l => ({ site: txt(l[oSite]).toUpperCase(), t: Date.parse(l[oTs]), qui: txt(l[oRel]).toUpperCase(), signal: oSig.some(s => vrai(l[s])) }))
  .filter(o => o.site && isFinite(o.t) && o.t <= maintenant.getTime()).sort((a, b) => a.t - b.t);
/* L'auteur d'un relevé est le code de l'agent (colonne releveur_code) ou, pour les relevés plus anciens, son nom (colonne releveur). */
{ const codes = new Set(agents.map(a => a.code)), parNom = {};
  agents.forEach(a => { const k = norm(a.nom); if (k) parNom[k] = k in parNom ? null : a.code; });
  liste.forEach(o => { if (!codes.has(o.qui)) { const c = parNom[norm(o.qui)]; if (c) o.qui = c; } }); }
const parSite = {}; liste.forEach(o => { (parSite[o.site] = parSite[o.site] || []).push(o.t); });
const retardA = (site, t) => { const l = parSite[site] || []; let d = null; for (const x of l) { if (x <= t) d = x; else break; } return d === null ? Infinity : Math.floor((t - d) / JOUR); };

function scores(mois, fin) {
  const s = {}, detail = {}, deja = new Set();
  actifs.forEach(a => { s[a.code] = 0; detail[a.code] = { releves: 0, signaux: 0, rattrapages: 0, semaines: 0 }; });
  /* Signalement compté si l'un des relevés du jour (même agent, même point) en contient un : ne dépend pas de l'ordre des lignes. */
  const sigJour = new Set();
  liste.forEach(o => { if (o.signal && o.t <= fin && moisParis(o.t) === mois) sigJour.add(o.qui + '|' + o.site + '|' + jourParis(o.t)); });
  liste.forEach(o => {
    if (o.t > fin || moisParis(o.t) !== mois || !(o.qui in s)) return;
    const cle = o.qui + '|' + o.site + '|' + jourParis(o.t);
    if (deja.has(cle)) return; deja.add(cle);
    s[o.qui] += BAREME.releve; detail[o.qui].releves++;
    if (sigJour.has(cle)) { s[o.qui] += BAREME.signal; detail[o.qui].signaux++; }
    const avant = retardA(o.site, o.t - 1);
    if (avant !== Infinity && avant >= SEUIL) { s[o.qui] += BAREME.rattrapage; detail[o.qui].rattrapages++; }
  });
  for (let d = new Date(mois + '-01T12:00:00Z'); d.getTime() <= fin && moisParis(d) === mois; d = new Date(d.getTime() + JOUR)) {
    if (d.getUTCDay() !== 1) continue;
    actifs.forEach(a => {
      if (!a.points.length) return;
      let ok = true;
      for (let j = 1; j <= 7 && ok; j++) { const t = d.getTime() - j * JOUR; a.points.forEach(p => { if (points.has(p) && retardA(p, t) >= SEUIL) ok = false; }); }
      if (ok) { s[a.code] += BAREME.semaine; detail[a.code].semaines++; }
    });
  }
  const cl = actifs.filter(a => s[a.code] > 0 || a.points.length || a.code === MOI)
    .map(a => ({ code: a.code, pseudo: a.pseudo, score: s[a.code], detail: detail[a.code] }))
    .sort((a, b) => b.score - a.score || a.pseudo.localeCompare(b.pseudo, 'fr'));
  cl.forEach((x, i) => { x.rang = i > 0 && cl[i - 1].score === x.score ? cl[i - 1].rang : i + 1; });
  return cl;
}

if (!moi || !moi.joue) return [{ json: { ecrire: false, reponse: { ok: true, participe: false, actif: ACTIF } } }];
const mois = moisParis(maintenant);
const cl = scores(mois, maintenant.getTime());
const dPrec = new Date(mois + '-01T12:00:00Z'); dPrec.setUTCDate(0);
const moisPrec = moisParis(dPrec);
const clPrec = scores(moisPrec, new Date(mois + '-01T00:00:00+01:00').getTime() - 1).filter(x => x.score > 0);
const nomMois = (m) => new Date(m + '-15T12:00:00Z').toLocaleDateString('fr-FR', { month: 'long', year: 'numeric', timeZone: 'Europe/Paris' });

const m = cl.find(x => x.code === MOI);
const devant = m ? cl.filter(x => x.score > m.score).pop() : null;
const publie = (x) => ({ rang: x.rang, pseudo: x.pseudo, score: x.score, moi: x.code === MOI });
return [{ json: { ecrire: false, reponse: {
  ok: true, participe: true, actif: ACTIF, ouverture: OUVERTURE, mot: MOT, reglement: REGLEMENT, mois, nomMois: nomMois(mois), bareme: BAREME, seuil: SEUIL,
  classement: cl.map(publie),
  moi: m ? { rang: m.rang, score: m.score, pseudo: m.pseudo, perso: !!(moi && moi.pseudoPerso), detail: m.detail, sur: cl.length,
    devant: devant ? { pseudo: devant.pseudo, ecart: devant.score - m.score + 1 } : null } : null,
  champions: { mois: moisPrec, nomMois: nomMois(moisPrec), podium: clPrec.slice(0, 3).map(publie) }
} } }];
