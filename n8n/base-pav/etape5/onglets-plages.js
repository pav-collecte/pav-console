// Portail étape B (20/12) : onglets d'agenda et de salles à recopier pour chaque commune, seulement si l'appli y est en service
// (un onglet absent ferait échouer toute la lecture). Agenda_Communes / Salles_Communes : colonne A commune, B actif.
// Points de collecte (20/12) : onglet Referentiel de chaque commune (lignes brutes), pour la carte et la météo.
const vr = ($('Lire le classeur commun').first().json || {}).valueRanges || [];
const txt = v => String(v == null ? '' : v).trim();
const norm = v => txt(v).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const actif = (k, c) => ((vr[k] && vr[k].values) || []).slice(1).some(r => norm(r[0]) === norm(c) && norm(r[1]) !== 'non');
return $input.all().map(it => {
  const c = it.json.commune, onglets = ['Referentiel!A:Z'];
  if (actif(3, c)) onglets.push('Agenda_Groupes!A:B', 'Agenda_Evenements!A:U');
  if (actif(4, c)) onglets.push('Salles_Reservations!A:W');
  if (!onglets.length || !it.json.classeur) return null;
  return { json: { commune: c, classeur: it.json.classeur, plages: onglets.map(r => 'ranges=' + encodeURIComponent(r)).join('&') } };
}).filter(Boolean);
