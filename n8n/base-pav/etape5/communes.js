// Étape 5 (20/12) : onglets Communes et Portail_Communes du classeur commun, et lignes « modele.* » de l'onglet Admin,
// pour la base. Rien d'autre de l'onglet Admin (codes, mots de passe) ne part.
const j = $('Lire le classeur commun').first().json;
const vr = j.valueRanges || [];
const tab = v => (v && v.values) || [];
const txt = v => String(v == null ? '' : v).trim();
const norm = v => txt(v).toLowerCase();
const objets = rows => { const h = (rows[0] || []).map(txt); return rows.slice(1).map(r => Object.fromEntries(h.map((k, i) => [k, txt(r[i])]).filter(([k]) => k))); };
const portail = objets(tab(vr[2]));
const communes = objets(tab(vr[1])).filter(c => txt(c.commune)).map(c => ({
  commune: norm(c.commune), donnees: c, portail: portail.find(p => norm(p.commune) === norm(c.commune)) || null }));
const SECRET = /code|mot.?de.?passe|motdepasse|password|identifiant|jeton|token|secret|api.?key|cle.?api/i;
const modele = tab(vr[0]).map(r => ({ cle: txt(r[0]), valeur: txt(r[1]) }))
  .filter(p => p.cle.startsWith('modele.') && !SECRET.test(p.cle)).map(p => ({ cle: p.cle.slice(7), valeur: p.valeur, description: null }));
if (!communes.length) throw new Error('Onglet Communes vide : rien à copier');
return [{ json: { communes: JSON.stringify(communes), modele: JSON.stringify(modele), n: { communes: communes.length, modele: modele.length } } }];
