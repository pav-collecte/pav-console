// Agents (20/12) : tous les comptes de l'onglet Releveurs de la commune, comme la copie de nuit (même lecture des colonnes).
// Les codes partent seulement pour être hachés par PostgreSQL (jamais stockés). Onglet illisible → rien n'est touché.
const commune = $('Communes à copier').first().json.commune;
const lu = $('Lire la commune').first().json || {};
if (lu.error || !Array.isArray(lu.valueRanges)) return [];
const txt = v => String(v == null ? '' : v).trim();
const oui = v => /^(oui|true|vrai|1|x)$/i.test(txt(v));
const rows = ((lu.valueRanges[1] || {}).values || []).slice(1);
const rel = rows.filter(r => txt(r[0]) && !/^code/i.test(txt(r[0])));
if (!rel.length) return [];
const comptes = rel.map(r => ({ code: txt(r[0]), nom: txt(r[1]).slice(0, 80), actif: !/^non$/i.test(txt(r[2])), role: txt(r[3]) || null, agenda: txt(r[4]) || null,
  salles: txt(r[8]) || null, email: txt(r[10]).slice(0, 120) || null, pseudo: txt(r[11]).slice(0, 40) || null, podium: oui(r[12]), vue: txt(r[13]) || null,
  points: txt(r[9]).slice(0, 500) || null, agenda_id: txt(r[5]).slice(0, 80) || null, groupes: txt(r[6]).slice(0, 500) || null }));
return [{ json: { commune, agents: JSON.stringify(comptes), n: comptes.length } }];
