// Commun aux 3 nœuds « Base : … » (double écriture des comptes depuis la console, 19/12) : commune de la requête.
const corps = (() => { try { return $('API console').first().json.body || {}; } catch (e) { return {}; } })();
const txt = v => (v === undefined || v === null) ? '' : String(v).trim();
const norm = v => txt(v).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const commune = norm(corps.commune);
const oui = v => /^(oui|true|vrai|1|x)$/i.test(txt(v));
const sortie = (comptes, suppr, renommer) => commune ? [{ json: { copier: true, commune, comptes: JSON.stringify(comptes || []), suppr: JSON.stringify(suppr || []), renommer: JSON.stringify(renommer || []) } }] : [{ json: { copier: false } }];
