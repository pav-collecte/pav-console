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
const nb = (k, d) => { const n = Number(params[k]); return params[k] !== undefined && params[k] !== '' && isFinite(n) && n >= 0 ? Math.round(n) : d; };
const BAREME = { releve: nb('podium.releve', 100), signal: nb('podium.signal', 25), rattrapage: nb('podium.rattrapage', 50), semaine: nb('podium.semaine', 150) };
const ACTIF = !['non', '0', 'false', 'faux'].includes(norm(params['podium.actif']));
const SEUIL = Number(params['terrain.alerteMailJours']) > 0 ? Number(params['terrain.alerteMailJours']) : nb('podium.rattrapageJours', 7) || 7;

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
  ligne: i + 2, code: txt(r[0]).toUpperCase(), actif: norm(r[2]) !== 'non',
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
const oSite = col(obs.cols, /^site_code$/, /^site$/, /site/), oTs = col(obs.cols, /^horodatage$/, /^ts$/, /horodatage|date/), oRel = col(obs.cols, /^releveur$/, /releveur|code_agent|agent_code/);
const oSig = obs.cols.filter(x => /plein|depot/.test(x) && !/agent/.test(x));
const liste = obs.lignes.map(l => ({ site: txt(l[oSite]).toUpperCase(), t: Date.parse(l[oTs]), qui: txt(l[oRel]).toUpperCase(), signal: oSig.some(s => vrai(l[s])) }))
  .filter(o => o.site && isFinite(o.t) && o.t <= maintenant.getTime()).sort((a, b) => a.t - b.t);
const parSite = {}; liste.forEach(o => { (parSite[o.site] = parSite[o.site] || []).push(o.t); });
const retardA = (site, t) => { const l = parSite[site] || []; let d = null; for (const x of l) { if (x <= t) d = x; else break; } return d === null ? Infinity : Math.floor((t - d) / JOUR); };

function scores(mois, fin) {
  const s = {}, detail = {}, deja = new Set();
  actifs.forEach(a => { s[a.code] = 0; detail[a.code] = { releves: 0, signaux: 0, rattrapages: 0, semaines: 0 }; });
  liste.forEach(o => {
    if (o.t > fin || moisParis(o.t) !== mois || !(o.qui in s)) return;
    const cle = o.qui + '|' + o.site + '|' + jourParis(o.t);
    if (deja.has(cle)) return; deja.add(cle);
    s[o.qui] += BAREME.releve; detail[o.qui].releves++;
    if (o.signal) { s[o.qui] += BAREME.signal; detail[o.qui].signaux++; }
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
  ok: true, participe: true, actif: ACTIF, mois, nomMois: nomMois(mois), bareme: BAREME, seuil: SEUIL,
  classement: cl.map(publie),
  moi: m ? { rang: m.rang, score: m.score, pseudo: m.pseudo, perso: !!(moi && moi.pseudoPerso), detail: m.detail, sur: cl.length,
    devant: devant ? { pseudo: devant.pseudo, ecart: devant.score - m.score + 1 } : null } : null,
  champions: { mois: moisPrec, nomMois: nomMois(moisPrec), podium: clPrec.slice(0, 3).map(publie) }
} } }];
