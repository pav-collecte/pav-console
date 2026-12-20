// Console (20/12, v10) : « Lire Admin et Communes » sous la forme de la lecture Google (valueRanges : Admin, Communes),
// pour que « Vérifier le code admin » et la suite restent inchangés. Lecture Google si elle a eu lieu (action « communes »,
// qui a besoin du code Collecte en clair, ou base incomplète) ; sinon la base : le code saisi n'est rendu « attendu »
// que si son empreinte correspond (un code faux compte comme un essai raté).
let g = null; try { if ($('Lire Admin et Communes (Google)').isExecuted) g = $('Lire Admin et Communes (Google)').first().json; } catch (e) { g = null; }
if (g && g.valueRanges) return [{ json: g }];
const b = $('Admin et communes (base)').first().json;
const body = ($('API console').first().json.body) || {};
const txt = v => (v === undefined || v === null) ? '' : String(v).trim();
const attendu = b.code_ok === true ? txt(body.codeAdmin) : '§'.repeat(12);
let communes = b.communes; if (typeof communes === 'string') { try { communes = JSON.parse(communes); } catch (e) { communes = []; } }
return [{ json: { valueRanges: [{ range: 'Admin!A1:B1', values: [['console.codeAdmin', attendu]] }, { range: 'Communes!A1:Z', values: communes || [] }], base: true } }];
