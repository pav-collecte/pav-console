// Lignes à copier pour chaque commune : sans image, sans pièce jointe, sans e-mail ni empreinte d'appareil,
// le code d'accès des référents part seulement pour être haché par PostgreSQL (jamais stocké).
const communes = $('Communes à copier').all();
const txt = v => String(v == null ? '' : v).trim();
const iso = v => { const s = txt(v); if (!s) return null; const d = new Date(s); return isNaN(d) ? null : d.toISOString(); };
const num = v => { const s = txt(v).replace(',', '.'); if (!s) return null; const n = Number(s); return isFinite(n) ? n : null; };
const ent = v => { const n = num(v); return n == null ? null : Math.round(n); };
const url = v => /^https?:\/\//i.test(txt(v)) ? txt(v).slice(0, 500) : null;
const oui = v => /^(oui|true|1|x)$/i.test(txt(v));
return $input.all().map((it, i) => {
  const commune = communes[i].json.commune;
  const vr = it.json.valueRanges;
  if (it.json.error || !Array.isArray(vr)) return { json: { commune, ignore: true, raison: JSON.stringify(it.json.error || {}).slice(0, 200) } };
  const rows = k => ((vr[k] && vr[k].values) || []).slice(1);
  const refs = rows(0).filter(r => txt(r[0]) && txt(r[3]).toLowerCase() === 'referent').map(r => {
    let info = {}; try { info = JSON.parse(txt(r[14]) || '{}') || {}; } catch (e) { info = {}; }
    return { code: txt(r[0]), prenom: txt(r[1]).slice(0, 60), actif: oui(r[2]), etat: txt(info.etat) || null, par: txt(info.par) || null,
      lat: num(info.lat), lon: num(info.lon), adresse: txt(info.adresse).slice(0, 200) || null, jeu: oui(r[12]), depuis: iso(info.date) };
  });
  const sig = rows(1).filter(r => txt(r[0])).map(r => ({ id: txt(r[0]), cree_le: iso(r[1]), categorie: txt(r[2]) || null, lat: num(r[3]), lon: num(r[4]),
    precision_m: ent(r[5]), adresse: txt(r[6]) || null, lieu: txt(r[7]) || null, commentaire: txt(r[8]) || null, etat: txt(r[9]) || null,
    compteur: ent(r[10]), priorite: txt(r[12]) || null, photo_url: url(r[13]), photo_apres_url: url(r[20]), message: txt(r[15]) || null,
    transmis: txt(r[16]) || null, par: txt(r[17]) || null, maj: iso(r[18]), efface: txt(r[22]) || null }));
  const msgs = rows(2).filter(r => txt(r[0])).map(r => ({ id: txt(r[0]), ref: txt(r[1]) || null, date: iso(r[2]), de: txt(r[3]) || null,
    auteur: txt(r[4]) || null, texte: txt(r[5]) || null, pj_nom: txt(r[7]) || null, pj_type: txt(r[8]) || null }));
  return { json: { commune, sig: JSON.stringify(sig), refs: JSON.stringify(refs), msgs: JSON.stringify(msgs), n: { sig: sig.length, refs: refs.length, msgs: msgs.length } } };
}).filter(x => !x.json.ignore);
