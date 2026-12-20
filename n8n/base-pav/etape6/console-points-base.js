// Console (20/12, v11) : « Lire le Referentiel » (A:G, valeurs brutes) depuis la base. La copie est faite en valeurs affichées
// (virgule décimale) : lat, lon et nb_unites sont remis en nombres. Lecture Google si elle a eu lieu.
let g = null; try { if ($('Lire le Referentiel (Google)').isExecuted) g = $('Lire le Referentiel (Google)').first().json; } catch (e) { g = null; }
if (g) return [{ json: g }];
let l = $('Referentiel (base, console)').first().json.lignes; if (typeof l === 'string') { try { l = JSON.parse(l); } catch (e) { l = []; } }
const nb = v => { const s = String(v == null ? '' : v).trim().replace(/\s/g, '').replace(',', '.'); return s !== '' && isFinite(Number(s)) ? Number(s) : (v == null ? '' : v); };
const values = (l || []).map((r, i) => { const x = (r || []).slice(0, 7); if (i > 0) [2, 3, 5].forEach(k => { if (k < x.length) x[k] = nb(x[k]); }); return x; });
return [{ json: { range: 'Referentiel!A1:G', values, base: true } }];
