// ─── Outils communs (copiés en tête de chaque nœud Code) ───
// Repris de agenda-moteur/n8n/js/commun.js (mêmes règles) : garder les deux en accord.
const txt = (v) => (v === undefined || v === null) ? '' : String(v).trim();
const norm = (v) => txt(v).normalize('NFD').split('')
  .filter(ch => ch.charCodeAt(0) < 768 || ch.charCodeAt(0) > 879)
  .join('').toLowerCase().split('')
  .map(ch => ((ch >= 'a' && ch <= 'z') || (ch >= '0' && ch <= '9')) ? ch : '-')
  .join('').split('-').filter(Boolean).join('-');
// Adresse IP du visiteur : DERNIER élément de X-Forwarded-For (celui ajouté par le proxy du serveur), sinon X-Real-IP.
const ipClient = (wh) => { const h = (wh && wh.headers) || {}; const l = txt(h['x-forwarded-for']).split(',').map(txt).filter(Boolean); return l[l.length - 1] || txt(h['x-real-ip']) || 'inconnue'; };
// Compteurs anti-essais : lus dans le sous-workflow partagé « Agenda, Salles, console — compteurs anti-essais ».
const lireEssais = (nom) => { let c = {}; try { c = ($(nom).first().json || {}).compteurs || {}; } catch (err) { c = {}; } if (!c || typeof c !== 'object') c = {}; c = JSON.parse(JSON.stringify(c)); return { essais: c, avant: JSON.stringify(c) }; };
const essaisModifies = (E) => JSON.stringify(E.essais) === E.avant ? undefined : E.essais;
const tableau = (vr) => (vr && vr.values) || [];
const objets = (rows, cols) => {
  const ent = cols || (rows[0] || []).map(txt);
  return rows.slice(1).map((r, i) => { const o = { _ligne: i + 2 }; ent.forEach((h, j) => { if (h) o[h] = txt(r[j]); }); return o; });
};
const COL_EV = ['id', 'titre', 'debut', 'fin', 'journee', 'lieu', 'description', 'etiquettes', 'groupes', 'participants', 'repetition', 'repetition_fin', 'exceptions', 'auteur', 'cree_le', 'modifie_le', 'modifie_par', 'supprime', 'pj', 'prive', 'lien'];
const COL_AGC = ['commune', 'actif', 'depot', 'adresse', 'site', 'titre', 'icone', 'version', 'active_le', 'logo'];
const COL_PORTAIL = ['commune', 'depot', 'modules', 'dates', 'actus_type', 'actus_url', 'facebook', 'instagram', 'panneaupocket', 'maj', 'nb_actus', 'agenda_type', 'agenda_url', 'signalements'];

// QR d'accès dans le mail (21/12, sixtine : « pourquoi ne pas envoyer le QR dans le mail ») : encodeur repris de l'appli (qr.js),
// rendu en tableau HTML (cases colorées, fusionnées par ligne) : s'affiche dans tous les logiciels de mail, sans image ni service extérieur.
/* Encodeur QR minimal — mode octet, correction M, versions 1 à 10.
 *
 * Pourquoi ce fichier existe : le QR de partage encode l'adresse publique de
 * la commune. Figé dans la page, il aurait fallu le regénérer à la main à
 * chaque déploiement, et il aurait menti le jour où l'adresse change. Ici il
 * se fabrique au chargement, à partir de config.json.
 *
 * Portée volontairement courte : une URL tient largement dans la version 10
 * (213 octets). Au-delà, encoder() renvoie null et l'appelant masque le QR
 * plutôt que d'afficher un code faux.
 */

/* ── Tables normalisées (ISO/IEC 18004), niveau de correction M ─────────── */
/* [octets de correction par bloc, [[nombre de blocs, octets de données], …]] */
const EC_M = {
  1:[10,[[1,16]]],  2:[16,[[1,28]]],  3:[26,[[1,44]]],  4:[18,[[2,32]]],
  5:[24,[[2,43]]],  6:[16,[[4,27]]],  7:[18,[[4,31]]],
  8:[22,[[2,38],[2,39]]], 9:[22,[[3,36],[2,37]]], 10:[26,[[4,43],[1,44]]],
};
const ALIGN = {
  1:[], 2:[6,18], 3:[6,22], 4:[6,26], 5:[6,30],
  6:[6,34], 7:[6,22,38], 8:[6,24,42], 9:[6,26,46], 10:[6,28,50],
};
const VERSION_BITS = { 7:0x07C94, 8:0x085BC, 9:0x09A99, 10:0x0A4D3 };
const FORMAT_M = [0x5412,0x5125,0x5E7C,0x5B4B,0x45F9,0x40CE,0x4F97,0x4AA0];

/* ── Corps de Galois GF(256), polynôme 0x11D ────────────────────────────── */
const EXP = new Uint8Array(512), LOG = new Uint8Array(256);
for (let i = 0, x = 1; i < 255; i++) {
  EXP[i] = x; LOG[x] = i;
  x <<= 1; if (x & 0x100) x ^= 0x11D;
}
for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
const mul = (a, b) => (a && b) ? EXP[LOG[a] + LOG[b]] : 0;

/* Polynôme générateur de degré n. */
function generateur(n) {
  let g = [1];
  for (let i = 0; i < n; i++) {
    const s = [...g, 0];
    for (let j = 0; j < g.length; j++) s[j + 1] ^= mul(g[j], EXP[i]);
    g = s;
  }
  return g;
}

/* Reste de la division du bloc par le générateur : les octets de correction. */
function correction(bloc, n) {
  const g = generateur(n), r = new Uint8Array(bloc.length + n);
  r.set(bloc);
  for (let i = 0; i < bloc.length; i++) {
    const c = r[i];
    if (!c) continue;
    for (let j = 0; j < g.length; j++) r[i + j] ^= mul(g[j], c);
  }
  return r.slice(bloc.length);
}

/* ── Flux binaire ───────────────────────────────────────────────────────── */
function bits(octets, version) {
  const total = EC_M[version][1].reduce((a, [n, d]) => a + n * d, 0);
  const tailleLongueur = version >= 10 ? 16 : 8;
  const b = [];
  const pousser = (v, n) => { for (let i = n - 1; i >= 0; i--) b.push((v >> i) & 1); };
  pousser(0b0100, 4);                 // mode octet
  pousser(octets.length, tailleLongueur);
  for (const o of octets) pousser(o, 8);
  if (b.length > total * 8) return null;
  for (let i = 0; i < 4 && b.length < total * 8; i++) b.push(0);  // terminateur
  while (b.length % 8) b.push(0);
  const mots = [];
  for (let i = 0; i < b.length; i += 8) {
    let v = 0; for (let j = 0; j < 8; j++) v = (v << 1) | b[i + j];
    mots.push(v);
  }
  for (let i = 0; mots.length < total; i++) mots.push(i % 2 ? 0x11 : 0xEC);
  return mots;
}

/* Les blocs sont entrelacés : un octet de chaque bloc à tour de rôle. */
function entrelacer(mots, version) {
  const [nEC, groupes] = EC_M[version];
  const blocs = [], ecs = [];
  let p = 0;
  for (const [nb, taille] of groupes) {
    for (let i = 0; i < nb; i++) {
      const bloc = mots.slice(p, p + taille); p += taille;
      blocs.push(bloc); ecs.push(correction(bloc, nEC));
    }
  }
  const out = [];
  const maxD = Math.max(...blocs.map(b => b.length));
  for (let i = 0; i < maxD; i++) for (const b of blocs) if (i < b.length) out.push(b[i]);
  for (let i = 0; i < nEC; i++) for (const e of ecs) out.push(e[i]);
  return out;
}

/* ── Trame ──────────────────────────────────────────────────────────────── */
function trame(version) {
  const n = version * 4 + 17;
  const m = Array.from({ length: n }, () => new Int8Array(n).fill(-1));  // -1 = libre
  const pose = (x, y, v) => { if (x >= 0 && y >= 0 && x < n && y < n) m[y][x] = v; };

  // Trois repères de position, avec leur séparateur blanc.
  for (const [cx, cy] of [[0,0],[n-7,0],[0,n-7]]) {
    for (let dy = -1; dy <= 7; dy++) for (let dx = -1; dx <= 7; dx++) {
      const bord = dx === 0 || dx === 6 || dy === 0 || dy === 6;
      const coeur = dx >= 2 && dx <= 4 && dy >= 2 && dy <= 4;
      const dedans = dx >= 0 && dx <= 6 && dy >= 0 && dy <= 6;
      pose(cx + dx, cy + dy, dedans && (bord || coeur) ? 1 : 0);
    }
  }
  // Repères d'alignement, sauf là où ils chevaucheraient un repère de position.
  const a = ALIGN[version];
  for (const cy of a) for (const cx of a) {
    if ((cx < 8 && cy < 8) || (cx < 8 && cy > n - 9) || (cx > n - 9 && cy < 8)) continue;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++)
      pose(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1 ? 1 : 0);
  }
  // Lignes de synchronisation.
  for (let i = 8; i < n - 8; i++) { pose(i, 6, i % 2 ? 0 : 1); pose(6, i, i % 2 ? 0 : 1); }
  pose(8, n - 8, 1);                                   // module toujours noir
  // Emplacements réservés au format (remplis après le masquage).
  for (let i = 0; i < 9; i++) { if (m[8][i] === -1) pose(i, 8, 0); if (m[i][8] === -1) pose(8, i, 0); }
  for (let i = 0; i < 8; i++) { pose(n - 1 - i, 8, 0); pose(8, n - 1 - i, 0); }
  // Information de version, à partir de la version 7.
  if (version >= 7) {
    const v = VERSION_BITS[version];
    for (let i = 0; i < 18; i++) {
      const b = (v >> i) & 1, r = Math.floor(i / 3), c = i % 3;
      pose(r, n - 11 + c, b); pose(n - 11 + c, r, b);
    }
  }
  return m;
}

/* Parcours en zigzag, de droite à gauche, en sautant la colonne de synchro. */
function remplir(m, mots) {
  const n = m.length, flux = [];
  for (const o of mots) for (let i = 7; i >= 0; i--) flux.push((o >> i) & 1);
  let k = 0, montant = true;
  for (let col = n - 1; col > 0; col -= 2) {
    if (col === 6) col--;
    for (let i = 0; i < n; i++) {
      const y = montant ? n - 1 - i : i;
      for (const x of [col, col - 1]) {
        if (m[y][x] !== -1) continue;
        m[y][x] = k < flux.length ? flux[k++] : 0;
      }
    }
    montant = !montant;
  }
}

const MASQUES = [
  (y,x) => (y + x) % 2 === 0,
  (y)   => y % 2 === 0,
  (y,x) => x % 3 === 0,
  (y,x) => (y + x) % 3 === 0,
  (y,x) => (Math.floor(y / 2) + Math.floor(x / 3)) % 2 === 0,
  (y,x) => (y * x) % 2 + (y * x) % 3 === 0,
  (y,x) => ((y * x) % 2 + (y * x) % 3) % 2 === 0,
  (y,x) => ((y + x) % 2 + (y * x) % 3) % 2 === 0,
];

/* Pénalités normalisées : on garde le masque qui rend le code le plus lisible. */
function penalite(g) {
  const n = g.length; let p = 0;
  const serie = ligne => {
    let c = 1;
    for (let i = 1; i < n; i++) {
      if (ligne[i] === ligne[i - 1]) { c++; if (c === 5) p += 3; else if (c > 5) p++; }
      else c = 1;
    }
  };
  for (let y = 0; y < n; y++) serie(g[y]);
  for (let x = 0; x < n; x++) serie(g.map(r => r[x]));
  for (let y = 0; y < n - 1; y++) for (let x = 0; x < n - 1; x++)
    if (g[y][x] === g[y][x+1] && g[y][x] === g[y+1][x] && g[y][x] === g[y+1][x+1]) p += 3;
  const motif = [1,0,1,1,1,0,1,0,0,0,0];
  const cherche = l => {
    for (let i = 0; i + 11 <= n; i++) {
      let ok1 = true, ok2 = true;
      for (let j = 0; j < 11; j++) {
        if (l[i + j] !== motif[j]) ok1 = false;
        if (l[i + j] !== motif[10 - j]) ok2 = false;
      }
      if (ok1 || ok2) p += 40;
    }
  };
  for (let y = 0; y < n; y++) cherche(g[y]);
  for (let x = 0; x < n; x++) cherche(g.map(r => r[x]));
  let noirs = 0;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) noirs += g[y][x];
  p += Math.floor(Math.abs(noirs * 100 / (n * n) - 50) / 5) * 10;
  return p;
}

/* Renvoie une matrice de 0/1, ou null si le texte ne tient pas. */
function qrEncoder(texte) {
  const octets = [...new TextEncoder().encode(String(texte))];
  let version = 0, mots = null;
  for (let v = 1; v <= 10; v++) { const b = bits(octets, v); if (b) { version = v; mots = b; break; } }
  if (!version) return null;

  const reserve = trame(version);                     // sert de masque des zones fixes
  const base = trame(version);
  remplir(base, entrelacer(mots, version));

  let meilleur = null, meilleurScore = Infinity, meilleurMasque = 0;
  for (let k = 0; k < 8; k++) {
    const g = base.map((r, y) => Array.from(r, (v, x) =>
      reserve[y][x] === -1 && MASQUES[k](y, x) ? v ^ 1 : v));
    const s = penalite(g);
    if (s < meilleurScore) { meilleurScore = s; meilleur = g; meilleurMasque = k; }
  }

  // Information de format, écrite en double exemplaire.
  const n = meilleur.length, f = FORMAT_M[meilleurMasque];
  for (let i = 0; i < 15; i++) {
    const b = (f >> (14 - i)) & 1;   // bit de poids fort en premier
    if (i < 6)       { meilleur[8][i] = b;         meilleur[n-1-i][8] = b; }
    else if (i === 6){ meilleur[8][7] = b;         meilleur[n-7][8]   = b; }
    else if (i === 7){ meilleur[8][8] = b;         meilleur[8][n-8]   = b; }
    else if (i === 8){ meilleur[7][8] = b;         meilleur[8][n-7]   = b; }
    else             { meilleur[14-i][8] = b;      meilleur[8][n-15+i] = b; }
  }
  meilleur[n-8][8] = 1;
  return meilleur;
}


function qrTableau(texte, taille) {
  const m = qrEncoder(texte); if (!m) return '';
  const n = m.length, marge = 2, t = Math.max(3, Math.round((taille || 180) / (n + 2 * marge))), tot = n + 2 * marge;
  const lignes = [];
  for (let y = -marge; y < n + marge; y++) {
    let cases = '', x = -marge;
    while (x < n + marge) {
      const v = (y >= 0 && y < n && x >= 0 && x < n) ? m[y][x] : 0; let l = 1;
      while (x + l < n + marge && ((y >= 0 && y < n && x + l >= 0 && x + l < n) ? m[y][x + l] : 0) === v) l++;
      cases += '<td' + (l > 1 ? ' colspan="' + l + '"' : '') + ' style="width:' + (t * l) + 'px;height:' + t + 'px;padding:0;background:' + (v ? '#000000' : '#FFFFFF') + '"></td>';
      x += l;
    }
    lignes.push('<tr>' + cases + '</tr>');
  }
  return '<table role="img" aria-label="QR code" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;table-layout:fixed;width:' + (t * tot) + 'px;line-height:0;font-size:0">' + lignes.join('') + '</table>';
}

// Gérer l'équipe depuis l'appli de la mairie (18/12, maquette validée par sixtine).
// Réservé à l'administrateur DE LA commune : code administrateur commun, administrateur terrain (role admin)
// ou administrateur de l'Agenda. Il ne voit et ne modifie que l'onglet Releveurs de sa commune et les droits
// des tuiles de Mes outils (Portail_Communes colonnes N, P, Q), comme la grille « Qui a quoi » de la console.
// Actions : equipe_liste · equipe_enregistrer { changements } · equipe_ajouter { nom, email, agenda, salles, outils }
//           equipe_acces { id, nom } · equipe_mail { id, nom, a, lien } · equipe_nouveau_code { id, nom } · equipe_actif { id, nom, actif } · equipe_retirer { id, nom }
// Une personne est désignée par sa ligne (id) ET son nom : si la liste a bougé entre-temps, on refuse au lieu de se tromper.
// Les codes ne sortent que pour equipe_acces, equipe_ajouter et equipe_nouveau_code (pour envoyer l'accès).
const ctx = $('Commune (équipe)').first().json;
const ESSAIS = lireEssais('Lire les compteurs (équipe)');
const fin = (reponse, statut, ecritures, mail) => [{ json: { statut: statut || 200, reponse, ecritures: ecritures || [], mail: mail || null, compteurs: essaisModifies(ESSAIS) } }];
const ACTIONS = ['equipe_liste', 'equipe_enregistrer', 'equipe_ajouter', 'equipe_acces', 'equipe_mail', 'equipe_nouveau_code', 'equipe_actif', 'equipe_role', 'equipe_retirer'];
if (!ACTIONS.includes(ctx.action)) return fin({ ok: false, message: 'Action inconnue.' }, 400);
const b = ctx.body || {};
const COMMUN = '15Mjor-aB39gRht-vi6V8_C67I0llUqXoEjUMbc4oftA';
const SH = 'https://sheets.googleapis.com/v4/spreadsheets/';

const g = $('Lire l équipe').first().json || {};
if (g.error || !Array.isArray(g.sheets)) throw new Error('Google est saturé pour le moment, réessayez dans une minute.');
const feuille = t => g.sheets.find(s => s.properties && s.properties.title === t);
const lignes = f => ((f && f.data && f.data[0] && f.data[0].rowData) || []).map(r => (r.values || []).map(v => txt(v && v.formattedValue)));
const rel = feuille('Releveurs');
if (!rel) throw new Error('Onglet Releveurs introuvable.');
const R = lignes(rel), PARAMS = lignes(feuille('Parametres'));
const jsonDe = s => { try { const o = JSON.parse(s || '{}'); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; } };
const util = R.map((r, i) => ({ ligne: i + 1, code: txt(r[0]).toUpperCase(), nom: txt(r[1]), actif: txt(r[2]).toLowerCase() === 'non' ? 'non' : 'oui', role: txt(r[3]).toLowerCase(),
  agenda: ['oui', 'admin'].includes(txt(r[4]).toLowerCase()) ? txt(r[4]).toLowerCase() : 'non', salles: ['oui', 'gestion'].includes(txt(r[8]).toLowerCase()) ? txt(r[8]).toLowerCase() : 'non',
  email: txt(r[10]), info: jsonDe(r[14]) }))
  .filter(u => u.ligne > 1 && u.code && u.code.toLowerCase().indexOf('code') !== 0);

// ── Qui demande ? Anti-essais comme l'espace équipe : 5 codes inconnus / 15 min / IP → 15 min de blocage ──
const code = txt(b.code).toUpperCase();
const t0 = Date.now(), cle = 'equipe:' + ctx.ip, suivi = ESSAIS.essais[cle] || { t: [], bloque: 0 };
if (suivi.bloque > t0) return fin({ ok: false, message: 'Trop de codes erronés : réessayez dans ' + Math.ceil((suivi.bloque - t0) / 60000) + ' min.' }, 429);
const echec = (message, statut) => {
  suivi.t = (suivi.t || []).filter(t => t0 - t < 15 * 60000).concat(t0);
  if (suivi.t.length >= 5) { suivi.bloque = t0 + 15 * 60000; suivi.t = []; }
  ESSAIS.essais[cle] = suivi;
  return fin({ ok: false, message }, statut);
};
let moi;
if (ctx.codeAdminCommun.length >= 10 && code === ctx.codeAdminCommun.toUpperCase()) moi = { code, admin: true, ligne: 0 };
else {
  const u = util.find(x => x.code === code);
  if (!/^[A-Z0-9-]{3,40}$/.test(code) || !u) return echec('Code inconnu.', 401);
  if (u.actif === 'non') return fin({ ok: false, message: 'Accès suspendu : voyez avec la mairie.' }, 403);
  moi = u;
}
delete ESSAIS.essais[cle];
const listeEquipe = ((ctx.portail || {}).outils || {}).equipe;
if (!(moi.admin || (moi.role !== 'referent' && (Array.isArray(listeEquipe) ? listeEquipe.map(x => txt(x).toUpperCase()).includes(moi.code) : (moi.role === 'admin' || moi.agenda === 'admin')))))
  return fin({ ok: false, message: 'Réservé aux personnes qui ont « Équipe » dans la grille de la console (par défaut : Agenda admin ou administrateur terrain).' }, 403);

// ── Tuiles de Mes outils (mêmes règles que la console, portail-mairie.js) ──
const pt = ctx.portail || { signalements: {}, chatbot: {}, outils: {} };
const mods = ctx.modules || [];
const cols = [];
if (mods.includes('alertes')) cols.push('alertes');
if (mods.includes('signalements')) cols.push('signalements');
if (mods.includes('question') && (pt.chatbot || {}).mode === 'cle') cols.push('chatbot');
if (mods.includes('mails')) cols.push('mails');
if (ctx.portail) cols.push('equipe');   // 18/12 : colonne « Équipe » (tuile Gérer l'équipe), comme dans la console
const up = l => (Array.isArray(l) ? l : []).map(x => txt(x).toUpperCase()).filter(Boolean);
const refChat = txt((pt.chatbot || {}).referent).toUpperCase();
const auto = (o, a) => o === 'equipe' ? a.role !== 'referent' && (a.role === 'admin' || a.agenda === 'admin') : o === 'mails' ? a.role !== 'referent' : o === 'alertes' ? (a.role === 'admin' || ['oui', 'admin'].includes(a.agenda) || a.salles === 'gestion') : false;
const liste = (o, ags) => {
  if (o === 'signalements') return up((pt.signalements || {}).agents);
  if (o === 'chatbot') return up((pt.chatbot || {}).agents).concat(refChat ? [refChat] : []);
  const l = (pt.outils || {})[o];
  return Array.isArray(l) ? up(l) : ags.filter(a => auto(o, a)).map(a => a.code);
};
const vue = (ags) => {
  const L = {}; cols.forEach(o => { L[o] = liste(o, ags); });
  return ags.map(a => ({ id: a.ligne, nom: a.nom, actif: a.actif, role: a.role === 'admin' || a.role === 'referent' ? a.role : '', agenda: a.agenda, salles: a.salles,
    email: a.email, quartier: a.role === 'referent' ? txt(a.info.adresse).replace(/\s+\d{5}\s.*$/, '') : '', moi: !moi.admin && a.ligne === moi.ligne,
    outils: Object.fromEntries(cols.map(o => [o, { on: L[o].includes(a.code), fixe: o === 'chatbot' && a.code === refChat, interdit: (o === 'mails' || o === 'equipe') && a.role === 'referent' }])) }));
};
const NOMS = { alertes: 'Alerte', signalements: 'Signal.', chatbot: 'Chatbot', mails: 'Mails', equipe: 'Équipe' };
const etat = (ags, message) => ({ ok: true, commune: ctx.nomCommune, applis: ctx.applis, cols: cols.map(o => ({ id: o, nom: NOMS[o] })), personnes: vue(ags), message: message || '' });

if (ctx.action === 'equipe_liste') return fin(etat(util));

// ── Écritures : Releveurs de la commune (values:batchUpdate), Portail_Communes (classeur commun), suppression de ligne ──
const ecr = [], dataRel = [];
const cible = (x) => {
  const id = +x.id, u = util.find(a => a.ligne === id);
  if (!u || norm(u.nom) !== norm(x.nom)) throw new Error('La liste a changé depuis votre ouverture : rouvrez « Gérer l’équipe ».');
  return u;
};
// Listes des tuiles après changements, puis cellules N (signalements), P (chatbot), Q (outils) de Portail_Communes.
const ecrirePortail = (apres, bascules, renommer, retirer) => {
  if (!ctx.portail) { if (bascules.length) throw new Error('Appli de la mairie pas réglée pour cette commune (console, onglet Appli mairie).'); return; }
  const sg = JSON.parse(JSON.stringify(pt.signalements || {})), cb = JSON.parse(JSON.stringify(pt.chatbot || {})), out = JSON.parse(JSON.stringify(pt.outils || {}));
  const ch = { N: false, P: false, Q: false };
  cols.forEach(o => {
    const bs = bascules.filter(x => x.o === o);
    if (!bs.length) return;
    let l = liste(o, apres);
    bs.forEach(x => { l = l.filter(c => c !== x.code); if (x.on) l.push(x.code); });
    if (o === 'mails' || o === 'equipe') l = l.filter(c => { const a = apres.find(y => y.code === c); return !a || a.role !== 'referent'; });   // jamais pour un référent
    if (o === 'equipe' && !moi.admin && !l.includes(moi.code)) throw new Error('Vous ne pouvez pas retirer votre propre accès à « Gérer l’équipe ».');
    if (o === 'signalements') { sg.agents = l; ch.N = true; }
    else if (o === 'chatbot') {
      if (refChat && !l.includes(refChat)) throw new Error('Le référent du chatbot garde toujours sa tuile (il se change dans la console).');
      cb.agents = l.filter(c => c !== refChat); ch.P = true;
    } else {
      const a = apres.filter(y => auto(o, y)).map(y => y.code).sort().join();
      if (l.slice().sort().join() === a) delete out[o]; else out[o] = l;
      ch.Q = true;
    }
  });
  // Code changé ou personne retirée : ses droits suivent (ou disparaissent).
  const rep = l => (l || []).map(x => txt(x).toUpperCase()).map(x => renommer && x === renommer[0] ? renommer[1] : x).filter(x => x !== retirer);
  if (renommer || retirer) {
    if (Array.isArray(sg.agents)) { sg.agents = rep(sg.agents); ch.N = true; }
    if (Array.isArray(cb.agents)) { cb.agents = rep(cb.agents); ch.P = true; }
    if (renommer && txt(cb.referent).toUpperCase() === renommer[0]) { cb.referent = renommer[1]; ch.P = true; }
    ['alertes', 'mails', 'equipe'].forEach(k => { if (Array.isArray(out[k])) { out[k] = rep(out[k]); ch.Q = true; } });
  }
  const L = ctx.portail.ligne, data = [];
  if (ch.N) data.push({ range: 'Portail_Communes!N' + L, values: [[JSON.stringify(sg)]] });
  if (ch.P) data.push({ range: 'Portail_Communes!P' + L, values: [[JSON.stringify(cb)]] });
  if (ch.Q) data.push({ range: 'Portail_Communes!Q' + L, values: [[Object.keys(out).length ? JSON.stringify(out) : '']] });
  if (data.length) ecr.push({ url: SH + COMMUN + '/values:batchUpdate', corps: { valueInputOption: 'RAW', data } });
};
const nouveauCode = () => {
  const l = PARAMS.find(r => txt(r[0]) === 'commune.prefixeCode');
  const prefixe = l ? txt(l[1]).toUpperCase() : '';
  if (!prefixe) throw new Error('Préfixe des codes absent (onglet Parametres) : créez la personne dans la console.');
  const existants = new Set(util.map(a => a.code));
  const ALPHA = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const tirer = () => { let s = ''; for (let i = 0; i < 6; i++) { let r; try { const a = new Uint32Array(1); crypto.getRandomValues(a); r = a[0] / 4294967296; } catch (err) { r = Math.random(); } s += ALPHA.charAt(Math.floor(r * ALPHA.length)); } return prefixe + '-' + s; };
  let c = tirer(); while (existants.has(c)) c = tirer();
  return c;
};
const AG = ['non', 'oui', 'admin'], SA = ['non', 'oui', 'gestion'];
const pasMoi = (u, quoi) => { if (!moi.admin && u.ligne === moi.ligne) throw new Error('Vous ne pouvez pas ' + quoi + ' vous-même ici.'); };

if (ctx.action === 'equipe_enregistrer') {
  const chg = Array.isArray(b.changements) ? b.changements.slice(0, 200) : [];
  if (!chg.length) return fin({ ok: false, message: 'Aucun changement.' }, 400);
  const apres = util.map(a => Object.assign({}, a)), bascules = [];
  chg.forEach(x => {
    const u = cible(x), a = apres.find(y => y.ligne === u.ligne);
    if (x.agenda !== undefined) { if (!AG.includes(x.agenda)) throw new Error('Valeur Agenda inconnue.'); if (!ctx.applis.agenda && x.agenda !== 'non') throw new Error('L’Agenda n’est pas en service dans la commune.'); a.agenda = x.agenda; dataRel.push({ range: 'Releveurs!E' + u.ligne, values: [[x.agenda]] }); }
    if (x.salles !== undefined) { if (!SA.includes(x.salles)) throw new Error('Valeur Salles inconnue.'); if (!ctx.applis.salles && x.salles !== 'non') throw new Error('Les Salles ne sont pas en service dans la commune.'); a.salles = x.salles; dataRel.push({ range: 'Releveurs!I' + u.ligne, values: [[x.salles]] }); }
    if (!moi.admin && u.ligne === moi.ligne && x.agenda !== undefined && x.agenda !== 'admin' && moi.role !== 'admin') throw new Error('Vous ne pouvez pas retirer votre propre droit d’administrateur.');
    Object.keys(x.outils || {}).forEach(o => { if (!cols.includes(o)) throw new Error('Tuile inconnue : ' + o + '.'); bascules.push({ o, code: u.code, on: !!x.outils[o] }); });
  });
  if (dataRel.length) ecr.push({ url: SH + ctx.classeur + '/values:batchUpdate', corps: { valueInputOption: 'RAW', data: dataRel } });
  ecrirePortail(apres, bascules);
  // Réponse calculée sur l'état après écriture (pas de relecture : une lecture Google de moins).
  if (ecr.length) { if (ecr.some(e => e.url.includes(COMMUN))) { const c2 = ecr.find(e => e.url.includes(COMMUN)).corps.data; c2.forEach(d => { const v = JSON.parse(d.values[0][0] || '{}'); if (/!N/.test(d.range)) pt.signalements = v; else if (/!P/.test(d.range)) pt.chatbot = v; else pt.outils = v; }); } }
  return fin(etat(apres, chg.length + (chg.length > 1 ? ' personnes mises à jour.' : ' personne mise à jour.')), 200, ecr);
}

if (ctx.action === 'equipe_ajouter') {
  const nom = txt(b.nom).slice(0, 80);
  if (nom.length < 2) return fin({ ok: false, message: 'Indiquez le prénom et le nom.' }, 400);
  if (util.some(a => norm(a.nom) === norm(nom))) return fin({ ok: false, message: nom + ' est déjà dans l’équipe.' }, 409);
  const email = /^[^\s@<>"']+@[^\s@<>"']+\.[a-z]{2,}$/i.test(txt(b.email)) ? txt(b.email) : '';
  const referent = b.referent === true;
  const agenda = referent ? 'non' : (AG.includes(b.agenda) && (ctx.applis.agenda || b.agenda === 'non') ? b.agenda : 'non');
  const salles = referent ? 'non' : (SA.includes(b.salles) && (ctx.applis.salles || b.salles === 'non') ? b.salles : 'non');
  const c = nouveauCode(), L = R.length + 1;
  const info = referent ? JSON.stringify({ etat: 'accepte', date: new Date().toISOString(), par: 'appli' }) : '';
  // Écriture à une ligne précise (pas d'« append » : Google peut décaler les colonnes, piège vu le 17/12).
  ecr.push({ url: SH + ctx.classeur + '/values:batchUpdate', corps: { valueInputOption: 'RAW', data: [{ range: 'Releveurs!A' + L + ':O' + L,
    values: [[c, nom, 'oui', referent ? 'referent' : '', agenda, '', '', '', salles, '', email, '', referent ? 'oui' : 'non', '', info]] }] } });
  const neuf = { ligne: L, code: c, nom, actif: 'oui', role: referent ? 'referent' : '', agenda, salles, email, info: {} };
  const apres = util.concat([neuf]);
  const bascules = Object.keys(b.outils || {}).filter(o => cols.includes(o)).map(o => ({ o, code: c, on: !!b.outils[o] }));
  ecrirePortail(apres, bascules);
  return fin(Object.assign(etat(apres, nom + ' est ajouté' + (referent ? ' (référent de quartier : son quartier se règle dans la console).' : '.')), { nouveau: { id: L, nom, code: c, email } }), 200, ecr);
}

const u = cible(b);
if (ctx.action === 'equipe_acces') return fin({ ok: true, id: u.ligne, nom: u.nom, code: u.code, email: u.email, actif: u.actif });

// ── Mail d'accès envoyé par n8n (Gmail du compte PAV), comme « Envoyer l'accès » de la console :
//    même mise en forme (icône, bouton, étapes, code, signature Emetteur), trace « Accès Portail » dans Echanges. ──
if (ctx.action === 'equipe_mail') {
  const a = txt(b.a);
  if (!/^[^\s@<>"',;]+@[^\s@<>"',;]+\.[a-z]{2,}$/i.test(a)) return fin({ ok: false, message: 'Adresse e-mail invalide.' }, 400);
  let base = txt(b.lien).replace(/[?#].*$/, '');
  if (!/^https:\/\/[a-z0-9.-]+\.[a-z]{2,}(\/[A-Za-z0-9._~\/-]*)?$/i.test(base)) return fin({ ok: false, message: 'Adresse de l’appli inconnue.' }, 400);
  if (!base.endsWith('/')) base = base.replace(/[^/]*$/, '');
  if (u.actif === 'non') return fin({ ok: false, message: u.nom + ' est suspendu : rendez-lui l’accès avant de l’envoyer.' }, 409);
  const lien = base + '#code=' + encodeURIComponent(u.code), ico = base + 'icon-192.png';
  const S = ctx.signature || {};
  const H = v => String(v == null ? '' : v).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
  const deNom = n => /^[aeiouyhâàéèêëîïôûü]/i.test(n) ? 'd’' + n : 'de ' + n;
  const nomP = 'Mairie ' + deNom(ctx.nomCommune), F = 'font-family:Arial,Helvetica,sans-serif;';
  const etapes = ['Ouvrez le bouton ci-dessus sur votre téléphone : vous êtes connecté avec votre code.', 'Touchez « Installer » en haut de l’appli, puis confirmez : l’icône de la mairie arrive sur l’écran d’accueil.', 'Vous pouvez ensuite retirer les anciennes icônes (Collecte, Agenda, Salles).'];
  const sigH = (S.nom || S.fonction || S.logo) ? '<p style="margin:14px 0 0;padding-top:10px;border-top:1px solid #E2DED5;' + F + 'font-size:13px;line-height:1.45;color:#1A1F1C">'
    + (/^https:\/\//.test(S.logo || '') ? '<img src="' + H(S.logo) + '" width="64" alt="' + H(S.commune || '') + '" style="width:64px;height:auto;border-radius:6px;display:block;margin:0 0 6px">' : '')
    + [S.nom ? '<b style="font-size:14px">' + H(S.nom) + '</b>' : '', S.fonction ? H(S.fonction) : '', S.commune ? H(S.commune) : '', S.contact ? '<span style="color:#6A716B;font-size:12px">' + H(S.contact) + '</span>' : ''].filter(Boolean).join('<br>') + '</p>' : '';
  const html = '<div style="' + F + 'font-size:14px;line-height:1.5;color:#1A1F1C;max-width:560px">'
    + '<p style="margin:0 0 14px"><img src="' + H(ico) + '" width="56" height="56" alt="" style="width:56px;height:56px;border-radius:12px;vertical-align:middle;margin-right:10px"><b style="font-size:18px;vertical-align:middle">' + H(nomP) + '</b></p>'
    + '<p style="margin:0 0 12px">Bonjour ' + H(u.nom) + ',</p>'
    + '<p style="margin:0 0 14px">Voici votre accès personnel à l’appli de la mairie : tous vos outils au même endroit.</p>'
    + '<p style="margin:0 0 16px"><a href="' + H(lien) + '" style="display:inline-block;background:#1F3A2E;color:#FFFFFF;padding:11px 20px;border-radius:9px;text-decoration:none;font-weight:bold;' + F + '">🏠 Ouvrir l’appli de la mairie</a></p>'
    + '<ol style="margin:0 0 14px 18px;padding:0">' + etapes.map(e => '<li style="margin:0 0 4px">' + H(e) + '</li>').join('') + '</ol>'
    + '<p style="margin:0 0 6px">Votre code, si l’appli vous le redemande : <b style="font-family:Consolas,Menlo,monospace;font-size:15px">' + H(u.code) + '</b></p>'
    // 21/12 : QR du même lien (mail lu sur un ordinateur → scanné avec le téléphone, qui ouvre l'appli dans Safari sur iPhone).
    + (typeof qrTableau === 'function' && qrTableau(lien) ? '<p style="margin:10px 0 6px">Vous lisez ce mail sur un ordinateur ? Scannez ce QR avec l’appareil photo de votre téléphone : l’appli s’ouvre déjà connectée.</p>' + qrTableau(lien, 180) : '')
    + '<p style="margin:10px 0 6px;font-size:13px">📱 Sur iPhone : avant d’ajouter l’appli à l’écran d’accueil, copiez votre code (sous « Mes outils », bouton « Copier ») ; l’appli installée vous le demandera une seule fois (« Coller »).</p>'
    + '<p style="margin:0 0 18px;font-size:12px;color:#6A716B">Ce lien est personnel : ne le transférez pas. Si le bouton ne fonctionne pas, copiez cette adresse : ' + H(lien) + '</p>'
    + sigH + '</div>';
  const texte = 'Bonjour ' + u.nom + ',\n\nVoici votre accès personnel à l’appli de la mairie :\n' + lien + '\n\n' + etapes.map((e, i) => (i + 1) + '. ' + e).join('\n')
    + '\n\nVotre code, si l’appli vous le redemande : ' + u.code
    + '\n\nSur iPhone : avant d’ajouter l’appli à l’écran d’accueil, copiez votre code (sous « Mes outils », bouton « Copier ») ; l’appli installée vous le demandera une seule fois (« Coller »).'
    + '\n\nCe lien est personnel : ne le transférez pas.'
    + ((S.nom || S.fonction) ? '\n\n--\n' + [S.nom, S.fonction, S.commune, S.contact].filter(Boolean).join('\n') : '');
  // Trace dans le journal Echanges du classeur commun (même format que la console : « Accès Portail envoyé à … [code] — adresse »).
  if (ctx.echanges && ctx.echanges.entetes.length) {
    const L = ctx.echanges.lignes + 1, jour = new Date().toISOString().slice(0, 10);
    const v = { id: 'E-' + Date.now().toString(36).toUpperCase() + Math.floor(Math.random() * 1296).toString(36).toUpperCase(), date: jour, commune: ctx.commune, contact: u.nom, type: 'email',
      resume: 'Accès Portail envoyé à ' + u.nom + ' [' + u.code + '] — ' + a + ' (depuis l’appli de la mairie).', fait: 'oui', auteur: 'appli' + (moi.nom ? ' (' + moi.nom + ')' : '') };
    ecr.push({ url: SH + COMMUN + '/values:batchUpdate', corps: { valueInputOption: 'RAW', data: [{ range: 'Echanges!A' + L, values: [ctx.echanges.entetes.map(h => v[h] !== undefined ? v[h] : '')] }] } });
  }
  if (!u.email) ecr.push({ url: SH + ctx.classeur + '/values:batchUpdate', corps: { valueInputOption: 'RAW', data: [{ range: 'Releveurs!K' + u.ligne, values: [[a]] }] } });
  return fin({ ok: true, id: u.ligne, nom: u.nom, message: 'Mail envoyé à ' + a + '.' }, 200, ecr,
    { a, objet: 'Votre accès à l’appli ' + nomP, html, texte, expediteur: txt(S.nom).replace(/[\r\n"<>]+/g, ' ').slice(0, 80), note: 'Accès Portail de ' + u.nom + ' (envoyé depuis l’appli de la mairie)' });
}

if (ctx.action === 'equipe_nouveau_code') {
  pasMoi(u, 'changer le code de');
  const c = nouveauCode();
  ecr.push({ url: SH + ctx.classeur + '/values:batchUpdate', corps: { valueInputOption: 'RAW', data: [{ range: 'Releveurs!A' + u.ligne, values: [[c]] }] } });
  ecrirePortail(util, [], [u.code, c]);
  return fin({ ok: true, id: u.ligne, nom: u.nom, code: c, email: u.email, message: 'Nouveau code créé : l’ancien ne marche plus. Envoyez-lui son nouvel accès.' }, 200, ecr);
}

// Administrateur terrain (18/12, comme l'ancien écran de Collecte) : rôle « admin » en colonne D (jamais pour un référent).
if (ctx.action === 'equipe_role') {
  if (u.role === 'referent') return fin({ ok: false, message: 'Un référent de quartier ne peut pas être administrateur terrain.' }, 409);
  const admin = b.admin === true;
  if (!admin) pasMoi(u, 'retirer le rôle d’administrateur de');
  ecr.push({ url: SH + ctx.classeur + '/values:batchUpdate', corps: { valueInputOption: 'RAW', data: [{ range: 'Releveurs!D' + u.ligne, values: [[admin ? 'admin' : '']] }] } });
  const apres = util.map(a => a.ligne === u.ligne ? Object.assign({}, a, { role: admin ? 'admin' : '' }) : a);
  return fin(etat(apres, u.nom + (admin ? ' est administrateur terrain.' : ' n’est plus administrateur terrain.')), 200, ecr);
}

if (ctx.action === 'equipe_actif') {
  const actif = b.actif === false ? 'non' : 'oui';
  if (actif === 'non') pasMoi(u, 'suspendre');
  ecr.push({ url: SH + ctx.classeur + '/values:batchUpdate', corps: { valueInputOption: 'RAW', data: [{ range: 'Releveurs!C' + u.ligne, values: [[actif]] }] } });
  const apres = util.map(a => a.ligne === u.ligne ? Object.assign({}, a, { actif }) : a);
  return fin(etat(apres, u.nom + (actif === 'non' ? ' est suspendu (ses droits sont gardés).' : ' a de nouveau accès.')), 200, ecr);
}

if (ctx.action === 'equipe_retirer') {
  pasMoi(u, 'retirer');
  if (refChat && u.code === refChat) return fin({ ok: false, message: 'C’est le référent du chatbot : changez d’abord de référent dans la console.' }, 409);
  ecrirePortail(util, [], null, u.code);
  ecr.push({ url: SH + ctx.classeur + ':batchUpdate', corps: { requests: [{ deleteDimension: { range: { sheetId: rel.properties.sheetId, dimension: 'ROWS', startIndex: u.ligne - 1, endIndex: u.ligne } } }] } });
  const apres = util.filter(a => a.ligne !== u.ligne).map(a => a.ligne > u.ligne ? Object.assign({}, a, { ligne: a.ligne - 1 }) : a);
  pt.signalements = Object.assign({}, pt.signalements, { agents: up((pt.signalements || {}).agents).filter(x => x !== u.code) });
  pt.chatbot = Object.assign({}, pt.chatbot, { agents: up((pt.chatbot || {}).agents).filter(x => x !== u.code) });
  ['alertes', 'mails', 'equipe'].forEach(k => { if (Array.isArray((pt.outils || {})[k])) pt.outils[k] = up(pt.outils[k]).filter(x => x !== u.code); });
  return fin(etat(apres, u.nom + ' est retiré de l’équipe.'), 200, ecr);
}
return fin({ ok: false, message: 'Action inconnue.' }, 400);
