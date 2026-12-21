// Inversion des points, étape 2 (21/12) : le Référentiel vient de la base (« Referentiel (base, __FLUX__) ») et prend ici
// la forme que donnait la lecture Google, pour que le calcul suivant reste identique. Formats : valeurs (batchGet) ou grille.
const FORMAT = '__FORMAT__';
const txt = v => (v === undefined || v === null) ? '' : String(v).trim();
const B = $input.first().json || {};
const parse = v => { if (typeof v === 'string') { try { return JSON.parse(v); } catch (e) { return null; } } return v; };
const lignes = parse(B.lignes);
if (!Array.isArray(lignes) || !lignes.length) throw new Error('Référentiel de la commune introuvable dans la base : réessayez dans un instant.');
const obs = parse(B.obs) || [];
const commune = txt(($('API console').first().json.body || {}).commune).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const params = [['cle', 'valeur'], ['commune.prefixeCode', txt(B.prefixe)]];
const colA = lignes.map(r => [txt((r || [])[0])]);
const obsC = [['site_code']].concat(obs.map(c => [c]));
const grille = (titre, rows) => ({ properties: { sheetId: 0, title: titre }, data: [{ rowData: rows.map(r => ({ values: (r || []).map(v => ({ formattedValue: txt(v) })) })) }] });
const base = { _commune: commune, _lignes: lignes };
if (FORMAT === 'valeurs-points') return [{ json: Object.assign(base, { valueRanges: [{ values: params }, { values: colA }, { values: obsC }] }) }];
if (FORMAT === 'valeurs-import') return [{ json: Object.assign(base, { valueRanges: [{ values: params }, { values: colA }] }) }];
if (FORMAT === 'grille-A') return [{ json: Object.assign(base, { sheets: [grille('Referentiel', colA)] }) }];
return [{ json: Object.assign(base, { sheets: [grille('Referentiel', lignes.map(r => (r || []).slice(0, 10))), grille('Observations', obsC)] }) }];
