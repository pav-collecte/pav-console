// Étape 5 (20/12) : onglet Parametres de chaque commune, pour la base (clé, valeur, description).
// Une commune dont l'onglet est illisible est laissée telle quelle en base (pas d'effacement).
const communes = $('Communes à copier').all();
const txt = v => String(v == null ? '' : v).trim();
const SECRET = /mot.?de.?passe|motdepasse|password|jeton|token|secret|api.?key|cle.?api|codeadmin/i;
return $input.all().map((it, i) => {
  const commune = communes[i].json.commune;
  const vr = it.json.valueRanges;
  if (it.json.error || !Array.isArray(vr)) return null;
  const rows = ((vr[0] && vr[0].values) || []).filter(r => txt(r[0]) && txt(r[0]).toLowerCase() !== 'cle');
  const params = rows.map(r => ({ cle: txt(r[0]), valeur: txt(r[1]), description: txt(r[2]) || null })).filter(p => !SECRET.test(p.cle));
  if (!params.length) return null;
  return { json: { commune, params: JSON.stringify(params), n: params.length } };
}).filter(Boolean);
