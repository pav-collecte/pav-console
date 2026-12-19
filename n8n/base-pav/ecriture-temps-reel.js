// Double écriture (préparée le 19/12, PAS ENCORE BRANCHÉE) : après chaque écriture du workflow « PAV — signalements »
// dans le classeur, la même ligne est recopiée dans la base « pav » (mise à jour seulement, jamais de suppression ;
// la copie de nuit reste le filet de sécurité). Une erreur de la base ne bloque jamais l'habitant (nœud « continuer en cas d'erreur »).
// Entrée : la ligne réellement écrite (« Ligne à écrire » : onglet, ligne) et la commune.
const e = $('Signalement').first().json.ecriture;
const commune = String($('Commune (signal)').first().json.commune || '').toLowerCase();
if (!e || !commune) return [{ json: { copier: false } }];
const ligneEcrite = (() => { try { const c = $('Ligne à écrire').first().json.corps; return (c.values || (c.data && c.data[0] && c.data[0].values) || [])[0] || e.ligne; } catch (err) { return e.ligne; } })();
const onglet = e.onglet || (String(e.range || '').split('!')[0]) || 'Signalements';
const txt = v => String(v == null ? '' : v).trim();
const iso = v => { const s = txt(v); if (!s) return null; const d = new Date(s); return isNaN(d) ? null : d.toISOString(); };
const num = v => { const s = txt(v).replace(',', '.'); if (!s) return null; const n = Number(s); return isFinite(n) ? n : null; };
const ent = v => { const n = num(v); return n == null ? null : Math.round(n); };
const url = v => /^https?:\/\//i.test(txt(v)) ? txt(v).slice(0, 500) : /^[A-Za-z0-9_-]{20,80}$/.test(txt(v)) ? 'drive:' + txt(v) : null;
const oui = v => /^(oui|true|vrai|1|x)$/i.test(txt(v));
const r = ligneEcrite.map(txt);
let sig = [], refs = [], comptes = [], msgs = [];
if (onglet === 'Signalements' && r[0]) sig = [{ id: r[0], cree_le: iso(r[1]), categorie: r[2] || null, lat: num(r[3]), lon: num(r[4]), precision_m: ent(r[5]),
  adresse: r[6] || null, lieu: r[7] || null, commentaire: r[8] || null, etat: r[9] || null, compteur: ent(r[10]), priorite: r[12] || null,
  photo_url: url(r[13]), photo_apres_url: url(r[20]), message: r[15] || null, transmis: r[16] || null, par: r[17] || null, maj: iso(r[18]), efface: r[22] || null }];
if (onglet === 'Releveurs' && r[0]) {
  comptes = [{ code: r[0], nom: r[1].slice(0, 80), actif: !/^non$/i.test(r[2]), role: r[3] || null, agenda: r[4] || null, salles: r[8] || null,
    email: r[10].slice(0, 120) || null, pseudo: (r[11] || '').slice(0, 40) || null, podium: oui(r[12]), vue: r[13] || null }];
  if (r[3].toLowerCase() === 'referent') { let info = {}; try { info = JSON.parse(r[14] || '{}') || {}; } catch (err) { info = {}; }
    refs = [{ code: r[0], prenom: r[1].slice(0, 60), actif: oui(r[2]), etat: txt(info.etat) || null, par: txt(info.par) || null, lat: num(info.lat), lon: num(info.lon),
      adresse: txt(info.adresse).slice(0, 200) || null, jeu: oui(r[12]), depuis: iso(info.date) }]; }
}
if (onglet === 'Messages' && r[0]) msgs = [{ id: r[0], ref: r[1] || null, date: iso(r[2]), de: r[3] || null, auteur: r[4] || null, texte: r[5] || null, pj_nom: r[7] || null, pj_type: r[8] || null }];
if (!sig.length && !refs.length && !comptes.length && !msgs.length) return [{ json: { copier: false } }];
return [{ json: { copier: true, commune, sig: JSON.stringify(sig), refs: JSON.stringify(refs), comptes: JSON.stringify(comptes), msgs: JSON.stringify(msgs) } }];
