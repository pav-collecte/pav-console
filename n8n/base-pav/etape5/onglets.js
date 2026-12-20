// Portail étape B (20/12) : lignes brutes des onglets d'agenda et de salles, pour la base. Lecture refusée → commune laissée telle quelle.
const demandes = $('Plages agenda et salles').all();
return $input.all().map((it, i) => {
  const d = (demandes[i] || {}).json || {};
  const vr = it.json.valueRanges;
  if (it.json.error || !Array.isArray(vr) || !d.commune) return null;
  const onglets = vr.map(v => ({ onglet: String(v.range || '').split('!')[0].replace(/'/g, ''), lignes: v.values || [] })).filter(o => o.onglet);
  return { json: { commune: d.commune, onglets: JSON.stringify(onglets), n: onglets.map(o => o.onglet + ':' + o.lignes.length).join(', ') } };
}).filter(Boolean);
