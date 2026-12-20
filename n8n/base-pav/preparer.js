// Lignes à copier pour chaque commune : sans image, sans pièce jointe, sans empreinte d'appareil.
// Les codes d'accès partent seulement pour être hachés par PostgreSQL (jamais stockés).
const communes = $('Communes à copier').all();
const txt = v => String(v == null ? '' : v).trim();
const iso = v => { const s = txt(v); if (!s) return null; const d = new Date(s); return isNaN(d) ? null : d.toISOString(); };
const num = v => { const s = txt(v).replace(',', '.'); if (!s) return null; const n = Number(s); return isFinite(n) ? n : null; };
const ent = v => { const n = num(v); return n == null ? null : Math.round(n); };
// Photo : adresse web, ou identifiant de fichier Drive (gardé sous la forme « drive:<id> »).
const url = v => /^https?:\/\//i.test(txt(v)) ? txt(v).slice(0, 500) : /^[A-Za-z0-9_-]{20,80}$/.test(txt(v)) ? 'drive:' + txt(v) : null;
const oui = v => /^(oui|true|vrai|1|x)$/i.test(txt(v));
const objets = rows => { const h = (rows[0] || []).map(x => txt(x).toLowerCase()); return rows.slice(1).map(r => { const o = {}; h.forEach((k, i) => { if (k && !/\s/.test(k)) o[k] = txt(r[i]); }); return o; }); };
return $input.all().map((it, i) => {
  const c = communes[i].json, commune = c.commune;
  const vr = it.json.valueRanges;
  if (it.json.error || !Array.isArray(vr)) return { json: { commune, ignore: true, raison: JSON.stringify(it.json.error || {}).slice(0, 200) } };
  const brut = k => (vr[k] && vr[k].values) || [];
  const rows = k => brut(k).slice(1);
  // 0 Releveurs, 1 Referentiel, 2 Observations, puis 3 Signalements, 4 Messages si le module est en service.
  const rel = rows(0).filter(r => txt(r[0]) && !/^code/i.test(txt(r[0])));
  const comptes = rel.map(r => ({ code: txt(r[0]), nom: txt(r[1]).slice(0, 80), actif: !/^non$/i.test(txt(r[2])), role: txt(r[3]) || null, agenda: txt(r[4]) || null,
    salles: txt(r[8]) || null, email: txt(r[10]).slice(0, 120) || null, pseudo: txt(r[11]).slice(0, 40) || null, podium: oui(r[12]), vue: txt(r[13]) || null, points: txt(r[9]).slice(0, 500) || null, agenda_id: txt(r[5]).slice(0, 80) || null, groupes: txt(r[6]).slice(0, 500) || null }));
  const refs = rel.filter(r => txt(r[3]).toLowerCase() === 'referent').map(r => {
    let info = {}; try { info = JSON.parse(txt(r[14]) || '{}') || {}; } catch (e) { info = {}; }
    return { code: txt(r[0]), prenom: txt(r[1]).slice(0, 60), actif: oui(r[2]), etat: txt(info.etat) || null, par: txt(info.par) || null,
      lat: num(info.lat), lon: num(info.lon), adresse: txt(info.adresse).slice(0, 200) || null, jeu: oui(r[12]), depuis: iso(info.date) };
  });
  const points = objets(brut(1)).filter(p => p.site_code && p.flux).map(p => ({ site_code: p.site_code, flux: p.flux, nom: p.nom || null, lat: num(p.lat), lon: num(p.lon),
    nb_unites: ent(p.nb_unites), actif: p.actif || null, donnees: p }));
  // 20/12 : une photo peut montrer plusieurs conteneurs du même flux (plusieurs lignes) → « rang » 1, 2… dans l'ordre de l'onglet.
  const rangs = {};
  const releves = objets(brut(2)).filter(o => o.uuid_photo && o.flux)
    .map(o => { const k = o.uuid_photo + '|' + o.flux; rangs[k] = (rangs[k] || 0) + 1;
      return { uuid_photo: o.uuid_photo, flux: o.flux, rang: rangs[k], horodatage: iso(o.horodatage), site_code: o.site_code || null, lien_photo: url(o.lien_photo), donnees: Object.assign({}, o, { lien_photo: undefined }) }; });
  let sig = null, msgs = null;
  if (c.signalements) {
    sig = rows(3).filter(r => txt(r[0])).map(r => ({ id: txt(r[0]), cree_le: iso(r[1]), categorie: txt(r[2]) || null, lat: num(r[3]), lon: num(r[4]),
      precision_m: ent(r[5]), adresse: txt(r[6]) || null, lieu: txt(r[7]) || null, commentaire: txt(r[8]) || null, etat: txt(r[9]) || null,
      compteur: ent(r[10]), priorite: txt(r[12]) || null, photo_url: url(r[13]), photo_apres_url: url(r[20]), message: txt(r[15]) || null,
      transmis: txt(r[16]) || null, par: txt(r[17]) || null, maj: iso(r[18]), efface: txt(r[22]) || null }));
    msgs = rows(4).filter(r => txt(r[0])).map(r => ({ id: txt(r[0]), ref: txt(r[1]) || null, date: iso(r[2]), de: txt(r[3]) || null,
      auteur: txt(r[4]) || null, texte: txt(r[5]) || null, pj_nom: txt(r[7]) || null, pj_type: txt(r[8]) || null }));
  }
  return { json: { commune, signalements: c.signalements,
    sig: JSON.stringify(sig || []), refs: JSON.stringify(refs), msgs: JSON.stringify(msgs || []),
    comptes: JSON.stringify(comptes), points: JSON.stringify(points), releves: JSON.stringify(releves),
    n: { comptes: comptes.length, refs: refs.length, points: points.length, releves: releves.length, sig: sig ? sig.length : null, msgs: msgs ? msgs.length : null } } };
}).filter(x => !x.json.ignore);
