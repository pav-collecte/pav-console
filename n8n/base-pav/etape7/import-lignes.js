// Import unique des barèmes (20/12, v12) : lignes des onglets, telles quelles (texte), une par version.
const src = $('Sources des barèmes').all();
const txt = v => (v === undefined || v === null) ? '' : String(v).trim();
const lignes = [], bilan = [];
$input.all().forEach((it, i) => {
  const s = (src[i] || {}).json || {};
  const rows = (it.json && it.json.values) || [];
  const h = (rows[0] || []).map(x => txt(x).toLowerCase());
  const iV = h.indexOf('version'), iD = h.indexOf('depuis'), iN = h.indexOf('nom'), iB = h.indexOf('bareme'), iC = h.indexOf('creee_le');
  let n = 0;
  if (iV >= 0 && iD >= 0 && iB >= 0) rows.slice(1).filter(r => txt(r[iV]) && txt(r[iB])).forEach(r => { n++;
    lignes.push({ commune: s.commune, version: txt(r[iV]), depuis: txt(r[iD]).slice(0, 10), nom: iN >= 0 ? txt(r[iN]) : '', bareme: txt(r[iB]), creee_le: iC >= 0 ? txt(r[iC]) : '' }); });
  bilan.push(s.commune + ' ' + n + (it.json && it.json.error ? ' (pas d’onglet)' : ''));
});
return [{ json: { lignes: JSON.stringify(lignes), n: lignes.length, bilan: bilan.join(', ') } }];
