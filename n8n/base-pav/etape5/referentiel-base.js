// Points de collecte (20/12) : lignes de l'onglet Referentiel sous la forme du nœud Google (une par point, clés = en-têtes,
// row_number = numéro de ligne). Classeur seulement si la base n'a pas l'onglet ou ne répond pas.
let lus = null; try { if ($('Referentiel (classeur)').isExecuted) lus = $('Referentiel (classeur)').all().map(i => i.json); } catch (e) { lus = null; }
if (lus) return lus.map(j => ({ json: j }));
const rows = (($('Referentiel (base)').first().json || {}).lignes) || [];
const h = (rows[0] || []).map(x => String(x == null ? '' : x).trim());
return rows.slice(1).map((r, i) => { const o = { row_number: i + 2 }; h.forEach((k, j) => { if (k) o[k] = r[j] === undefined || r[j] === null ? '' : r[j]; }); return { json: o }; })
  .filter(x => Object.keys(x.json).some(k => k !== 'row_number' && String(x.json[k]).trim() !== ''));
