// Portail étape B (20/12) : onglets d'agenda et de salles à recopier pour chaque commune, seulement si l'appli y est en service
// (un onglet absent ferait échouer toute la lecture). Agenda_Communes / Salles_Communes : colonne A commune, B actif.
// Points de collecte (20/12) : onglet Referentiel de chaque commune (lignes brutes), pour la carte et la météo.
// 21/12 (étape 1 de l'inversion des points) : le Referentiel est lu à part, en valeurs EXACTES (exact: true → valueRenderOption
// UNFORMATTED_VALUE, dates en texte), pour que la base garde les positions complètes et puisse ensuite faire foi.
const vr = ($('Lire le classeur commun').first().json || {}).valueRanges || [];
const txt = v => String(v == null ? '' : v).trim();
const norm = v => txt(v).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const actif = (k, c) => ((vr[k] && vr[k].values) || []).slice(1).some(r => norm(r[0]) === norm(c) && norm(r[1]) !== 'non');
const plages = l => l.map(r => 'ranges=' + encodeURIComponent(r)).join('&');
const out = [];
$input.all().forEach(it => {
  const c = it.json.commune, onglets = [];
  if (!it.json.classeur) return;
  out.push({ json: { commune: c, classeur: it.json.classeur, plages: plages(['Referentiel!A:Z']), exact: true } });
  if (actif(3, c)) onglets.push('Agenda_Groupes!A:B', 'Agenda_Evenements!A:U');
  if (actif(4, c)) onglets.push('Salles_Reservations!A:W');
  if (onglets.length) out.push({ json: { commune: c, classeur: it.json.classeur, plages: plages(onglets), exact: false } });
});
return out;
