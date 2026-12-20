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
  // v11 : rang = ordre de l'onglet ; masques = lignes écartées (la fiche de la console relit alors Google).
  const tous = rows.map((r, k) => ({ cle: txt(r[0]), valeur: txt(r[1]), description: txt(r[2]) || null, rang: k + 1 }));
  const params = tous.filter(p => !SECRET.test(p.cle));
  if (!params.length) return null;
  return { json: { commune, params: JSON.stringify(params), masques: tous.length - params.length, n: params.length } };
}).filter(Boolean);
