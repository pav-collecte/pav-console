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
// Portail étape A (20/12) : onglets bruts pour l'appli de la mairie. Lecture : Admin, Communes, Portail_Communes, Agenda_Communes, Salles_Communes.
const PUBLIC = /^alertes\.[a-z0-9-]+\.(site|facebook_page|instagram)$/, PRESENT = /^alertes\.[a-z0-9-]+\.(identifiant|motdepasse|panneaupocket)$/;
const adminPublic = tab(vr[0]).map(r => [txt(r[0]), txt(r[1])]).filter(([k, v]) => v && v !== '-' && (PUBLIC.test(k) || PRESENT.test(k)))
  .map(([k, v]) => [k, PRESENT.test(k) ? '•' : v]);
const onglets = [['Admin_public', adminPublic], ['Communes', tab(vr[1])], ['Portail_Communes', tab(vr[2])]];
if (vr.length >= 5) { onglets.push(['Agenda_Communes', tab(vr[3])]); onglets.push(['Salles_Communes', tab(vr[4])]); }
// v10 (20/12) : code administrateur de la console, pour que la base en garde l'EMPREINTE (calculée par la requête, jamais stockée en clair).
const ADMIN_EMPREINTE = ['console.codeAdmin'];
const admin = tab(vr[0]).map(r => ({ cle: txt(r[0]), code: txt(r[1]) })).filter(p => ADMIN_EMPREINTE.includes(p.cle) && p.code.length >= 8);
return [{ json: { communes: JSON.stringify(communes), admin: JSON.stringify(admin), modele: JSON.stringify(modele), onglets: JSON.stringify(onglets.map(([onglet, lignes]) => ({ onglet, lignes }))),
  n: { communes: communes.length, modele: modele.length, onglets: onglets.length } } }];
