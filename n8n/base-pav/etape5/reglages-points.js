// Points suivis des agents (onglet Releveurs, colonne « points ») : le code part seulement pour être haché par PostgreSQL.
const commune = $('Communes à copier').first().json.commune;
const vr = ($('Lire la commune').first().json || {}).valueRanges || [];
const txt = v => String(v == null ? '' : v).trim();
const rows = (vr[1] && vr[1].values) || [];
const h = (rows[0] || []).map(x => txt(x).toLowerCase());
const iP = h.indexOf('points'), iI = h.indexOf('id'), iG = h.indexOf('groupes');
if (iP < 0 && iI < 0) return [];
const agents = rows.slice(1).filter(r => txt(r[0]) && !/^code/i.test(txt(r[0]))).map(r => ({ code: txt(r[0]), points: iP < 0 ? null : txt(r[iP]).slice(0, 500) || null, agenda_id: iI < 0 ? null : txt(r[iI]).slice(0, 80) || null, groupes: iG < 0 ? null : txt(r[iG]).slice(0, 500) || null }));
return [{ json: { commune, agents: JSON.stringify(agents), n: agents.length } }];
