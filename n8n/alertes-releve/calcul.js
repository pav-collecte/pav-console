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
const MODELE_C = (() => { try { return modeleDepuisAdmin(((($('Alertes : lire Admin et Communes').first().json.valueRanges || [])[0] || {}).values) || []); } catch (e) { return {}; } })();

const depart = (() => { try { return $('Alertes : depart').first().json; } catch (e) { return {}; } })();
const ESSAI = !!depart.essai, DEST_TEST = txt(depart.destinataire), SEULE = norm(depart.commune);
const maintenant = depart.maintenant ? new Date(depart.maintenant) : new Date();
const etat = $getWorkflowStaticData('global');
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
function pseudoDe(code) { let h = 0; for (const ch of code) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return ANIMAUX[h % ANIMAUX.length] + ' ' + ADJ[(h >>> 8) % ADJ.length]; }

const esc = (t) => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmt = (n) => n.toLocaleString('fr-FR');
const b64 = (s) => Buffer.from(s, 'utf8').toString('base64');
const enTete = (s) => '=?UTF-8?B?' + b64(s) + '?=';
function mime(a, objet, html) {
  const m = ['To: ' + a, 'Subject: ' + enTete(objet), 'MIME-Version: 1.0', 'Content-Type: text/html; charset=UTF-8', 'Content-Transfer-Encoding: base64', '', b64(html).replace(/.{76}/g, '$&\r\n')].join('\r\n');
  return Buffer.from(m, 'utf8').toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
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
  const appli = params['adresses.application'] || c.site || '';
  if (!(seuil > 0)) { bilan.push({ commune: c.commune, motif: 'alertes non activées : délai à 0 (console → Réglages Collecte, pour la commune ou le modèle commun)' }); return; }

  /* Agents (Releveurs : A code, B nom, C actif, … J points, K email, L pseudo, M podium).
     Seuls les agents « Jeu podium » (case cochée dans la console) reçoivent un mail et figurent au classement ;
     les points suivis par un agent non joueur sont traités comme sans agent (mail à la mairie). */
  const agents = tableau(vr[1]).slice(1).map(r => ({
    code: txt(r[0]).toUpperCase(), nom: txt(r[1]), actif: norm(r[2]) !== 'non',
    points: txt(r[9]).toUpperCase().split(/[,;\s]+/).filter(Boolean), email: txt(r[10]), pseudo: txt(r[11]), joue: ['oui', 'true', '1', 'x', 'vrai'].includes(norm(r[12]))
  })).filter(a => a.code && a.actif && a.joue && !/^code/i.test(a.code));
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
  const oSite = col(obs.cols, /^site_code$/, /^site$/, /site/), oTs = col(obs.cols, /^horodatage$/, /^ts$/, /horodatage|date/), oRel = col(obs.cols, /^releveur$/, /releveur|code_agent|agent_code/);
  const oSig = obs.cols.filter(x => /plein|depot/.test(x) && !/agent/.test(x));
  const liste = obs.lignes.map(l => ({ site: txt(l[oSite]).toUpperCase(), t: Date.parse(l[oTs]), qui: txt(l[oRel]).toUpperCase(), signal: oSig.some(s => vrai(l[s])) }))
    .filter(o => o.site && isFinite(o.t) && o.t <= maintenant.getTime()).sort((a, b) => a.t - b.t);
  const dernier = {}; liste.forEach(o => { dernier[o.site] = o.t; });

  /* Retard d'un point à un instant donné (jours depuis le dernier relevé avant cet instant). */
  const parSite = {}; liste.forEach(o => { (parSite[o.site] = parSite[o.site] || []).push(o.t); });
  const retardA = (site, t) => { const l = parSite[site] || []; let d = null; for (const x of l) { if (x <= t) d = x; else break; } return d === null ? Infinity : Math.floor((t - d) / JOUR); };

  /* Score du mois en cours. */
  const mois = moisParis(maintenant), score = {}, deja = new Set();
  agents.forEach(a => { score[a.code] = 0; });
  liste.forEach((o, i) => {
    if (moisParis(o.t) !== mois || !(o.qui in score)) return;
    const cle = o.qui + '|' + o.site + '|' + jourParis(o.t);
    if (deja.has(cle)) return; deja.add(cle);
    score[o.qui] += BAREME.releve;
    if (o.signal) score[o.qui] += BAREME.signal;
    const avant = retardA(o.site, o.t - 1);
    if (avant !== Infinity && avant >= seuil) score[o.qui] += BAREME.rattrapage;
  });
  /* Bonus « tournée à jour » : chaque lundi du mois, pour la semaine écoulée sans aucun point suivi en retard. */
  const debutMois = new Date(mois + '-01T12:00:00');
  for (let d = new Date(debutMois); d <= maintenant; d = new Date(d.getTime() + JOUR)) {
    if (d.getDay() !== 1) continue;
    agents.forEach(a => {
      if (!a.points.length) return;
      let ok = true;
      for (let j = 1; j <= 7 && ok; j++) { const t = d.getTime() - j * JOUR; a.points.forEach(p => { if (points[p] && retardA(p, t) >= seuil) ok = false; }); }
      if (ok) score[a.code] += BAREME.semaine;
    });
  }
  const classement = agents.filter(a => score[a.code] > 0 || a.points.length).map(a => ({ code: a.code, pseudo: a.pseudo, score: score[a.code] }))
    .sort((a, b) => b.score - a.score || a.pseudo.localeCompare(b.pseudo, 'fr'));
  classement.forEach((x, i) => { x.rang = i > 0 && classement[i - 1].score === x.score ? classement[i - 1].rang : i + 1; });

  /* Points en retard aujourd'hui. */
  const retards = Object.values(points).map(p => ({ ...p, jours: dernier[p.code] ? Math.floor((maintenant - dernier[p.code]) / JOUR) : null }))
    .filter(p => p.jours === null || p.jours >= seuil);
  const nomMois = maintenant.toLocaleDateString('fr-FR', { month: 'long', timeZone: 'Europe/Paris' });
  const medaille = (r) => r === 1 ? '🥇' : r === 2 ? '🥈' : r === 3 ? '🥉' : r + 'ᵉ';
  const tableauHtml = (moi) => '<table style="border-collapse:collapse;width:100%;max-width:420px;font-size:15px">'
    + classement.slice(0, 8).concat(moi && !classement.slice(0, 8).some(x => x.code === moi) ? classement.filter(x => x.code === moi) : [])
      .map(x => `<tr style="${x.code === moi ? 'font-weight:700;background:#FFF4D6' : ''}"><td style="padding:6px 8px;width:42px">${medaille(x.rang)}</td><td style="padding:6px 8px">${esc(x.code === moi ? 'Toi (' + x.pseudo + ')' : x.pseudo)}</td><td style="padding:6px 8px;text-align:right;white-space:nowrap">${fmt(x.score)} pts</td></tr>`).join('')
    + '</table>';
  const bouton = appli ? `<p style="margin:22px 0"><a href="${esc(appli)}" style="display:inline-block;background:#E8B000;color:#1A1F1C;padding:13px 22px;border-radius:10px;font-weight:700;text-decoration:none">♻️ Ouvrir l'appli Collecte</a></p>` : '';
  const pied = `<p style="color:#6b6b6b;font-size:13px;margin-top:26px">Collecte — ${esc(nomCommune)}. Règlement : ${esc(rendreReglement(R)).replace(/\n/g, ' ')}</p>`;
  const cadre = (corps) => `<div style="font-family:system-ui,Segoe UI,Arial,sans-serif;color:#1A1F1C;max-width:560px;margin:auto;padding:8px 4px;line-height:1.45">${corps}</div>`;

  function envoyer(cle, a, objet, html, info) {
    const prec = etat.alertesReleve[cle];
    const du = prec ? Math.floor((maintenant - new Date(prec)) / JOUR) : Infinity;
    if (du < RAPPEL_JOURS) { bilan.push({ commune: c.commune, a, attente: 'rappel dans ' + (RAPPEL_JOURS - du) + ' j', ...info }); return; }
    const vers = DEST_TEST || a;
    sorties.push({ envoyer: !ESSAI || !!DEST_TEST, a: vers, objet: (DEST_TEST && vers !== a ? '[Test → ' + a + '] ' : '') + objet, raw: mime(vers, (DEST_TEST && vers !== a ? '[Test → ' + a + '] ' : '') + objet, html), cle, ...info, commune: c.commune });
  }

  /* Un mail par agent qui a des points en retard parmi ceux qu'il suit. */
  const suivis = new Set();
  agents.forEach(a => {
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
    const objet = siens.length > 1 ? `🏆 ${siens.length} points t'attendent — jusqu'à +${fmt(gain)} pts` : `🏆 ${premier} t'attend — +${fmt(gain)} pts à gagner`;
    const html = cadre(`<p>Bonjour ${esc(a.nom || a.pseudo)},</p>`
      + `<p>${siens.length > 1 ? 'Ces points attendent' : 'Ce point attend'} un relevé : c'est le moment de marquer des points !</p><ul style="padding-left:20px">${liste}</ul>`
      + `<p style="font-size:16px"><b>${elan}</b></p>`
      + `<h3 style="margin:22px 0 6px;font-size:16px">🏆 Classement provisoire de ${nomMois}</h3>${tableauHtml(a.code)}${bouton}<p>Merci pour ta tournée !<br>L'équipe Collecte de la mairie ${esc(/^[aeiouyhâéèêîôû]/i.test(nomCommune) ? "d'" + nomCommune : 'de ' + nomCommune)}</p>${pied}`);
    envoyer(cle, a.email, objet, html, { agent: a.nom || a.code, pseudo: a.pseudo, rang: moi.rang, score: moi.score, points: siens.map(p => p.code) });
  });

  /* Points en retard que personne ne suit : la mairie (adresses d'alerte de la commune). */
  const orphelins = retards.filter(p => !suivis.has(p.code));
  const cleM = c.commune + '|_mairie';
  if (!orphelins.length) delete etat.alertesReleve[cleM];
  else if (!c.alertes) bilan.push({ commune: c.commune, motif: 'points en retard sans agent, et pas d’adresse d’alerte', points: orphelins.map(p => p.code) });
  else {
    const html = cadre(`<p>Bonjour,</p><p>${orphelins.length > 1 ? 'Ces points n’ont' : 'Ce point n’a'} pas été relevé${orphelins.length > 1 ? 's' : ''} depuis ${seuil} jours ou plus, et aucun agent ne ${orphelins.length > 1 ? 'les' : 'le'} suit :</p>`
      + `<ul style="padding-left:20px">${orphelins.map(p => `<li><b>${esc(p.nom)}</b> — ${p.jours === null ? 'pas encore de relevé' : p.jours + ' jours'}</li>`).join('')}</ul>`
      + `<p>Pour qu'un agent soit prévenu directement : console → Agents → Modifier → <b>Points suivis</b>.</p>`
      + `<h3 style="margin:22px 0 6px;font-size:16px">🏆 Classement provisoire de ${nomMois}</h3>${tableauHtml('')}${pied}`);
    envoyer(cleM, c.alertes, `Collecte ${nomCommune} : ${orphelins.length} point${orphelins.length > 1 ? 's' : ''} sans relevé ni agent`, html, { agent: 'mairie', points: orphelins.map(p => p.code) });
  }
  bilan.push({ commune: c.commune, seuil, enRetard: retards.map(p => p.code + (p.jours === null ? '' : ' (' + p.jours + ' j)')), classement: classement.slice(0, 5).map(x => x.rang + '. ' + x.pseudo + ' ' + x.score), colonnes: { site: oSite, horodatage: oTs, releveur: oRel, signaux: oSig } });
});

/* Mémoriser les envois réels (pas en essai sans destinataire). */
sorties.forEach(s => { if (s.envoyer && !DEST_TEST && !ESSAI) etat.alertesReleve[s.cle] = maintenant.toISOString(); });
return sorties.filter(s => s.envoyer).map(s => ({ json: s }))
  .concat([{ json: { bilan: true, essai: ESSAI, destinataire: DEST_TEST || '', mails: sorties.map(s => ({ a: s.a, objet: s.objet, agent: s.agent, envoye: s.envoyer })), detail: bilan } }]);
