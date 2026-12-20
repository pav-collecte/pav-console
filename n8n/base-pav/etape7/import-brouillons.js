// Import unique des brouillons (20/12, v13) : lignes de l'onglet Brouillons → un élément par brouillon (logo à déposer à part).
const v = ($input.first().json || {}).values || [];
const out = [];
v.slice(1).forEach(r => {
  const id = String((r && r[0]) || '').trim();
  if (!id) return;
  let d = {}; try { d = JSON.parse(r.slice(3).map(x => (x === undefined || x === null) ? '' : String(x)).join('')); } catch (e) { d = {}; }
  const logo = String(d.logo || ''); const sansLogo = Object.assign({}, d); delete sansLogo.logo;
  let logo64 = '', logoMime = '';
  if (logo.startsWith('data:image/') && logo.indexOf(';base64,') > 0) { logoMime = logo.slice(5, logo.indexOf(';')); logo64 = logo.slice(logo.indexOf(',') + 1); }
  out.push({ json: { op: 'ecrire', id, nom: String(r[1] || '').trim() || id, maj: String(r[2] || ''), donnees: JSON.stringify(sansLogo), logo: logo64 ? '' : (/^https?:\/\//i.test(logo) ? logo : ''), logo64, logoMime } });
});
return out;
