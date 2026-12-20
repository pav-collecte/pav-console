// Observations (20/12) : la base fait foi. Pour chaque commune, les relevés de la base absents de l'onglet Observations
// (lu cette nuit) y sont recopiés à la fin, colonnes dans l'ordre de l'en-tête. Onglet illisible → rien n'est écrit.
const txt = v => String(v == null ? '' : v).trim();
const communes = $('Communes à copier').all().map(i => i.json);
const lus = $('Lire la commune').all().map(i => i.json || {});
const base = {}; $input.all().forEach(i => { const r = i.json || {}; if (r.commune && r.uuid_photo) (base[r.commune] = base[r.commune] || []).push(r); });
const sortie = [];
communes.forEach((c, k) => {
  const lu = lus[k] || {}; const vr = lu.valueRanges;
  if (lu.error || !Array.isArray(vr) || !vr[2] || !Array.isArray(vr[2].values) || !vr[2].values.length) return;
  const rows = vr[2].values, h = rows[0].map(x => txt(x).toLowerCase());
  const iU = h.indexOf('uuid_photo'), iF = h.indexOf('flux');
  if (iU < 0 || iF < 0) return;
  const vus = {}; rows.slice(1).forEach(r => { const cle = txt(r[iU]) + '|' + txt(r[iF]); if (txt(r[iU])) vus[cle] = (vus[cle] || 0) + 1; });
  const manquants = (base[c.commune] || []).filter(b => Number(b.rang || 1) > (vus[b.uuid_photo + '|' + b.flux] || 0));
  if (!manquants.length) return;
  const valeurs = manquants.map(b => {
    const d = b.donnees || {};
    const lien = String(b.lien_photo || '').startsWith('drive:') ? String(b.lien_photo).slice(6) : txt(b.lien_photo);
    return h.map(col => {
      if (col === 'uuid_photo') return b.uuid_photo; if (col === 'flux') return b.flux;
      if (col === 'site_code') return txt(b.site_code || d.site_code); if (col === 'lien_photo') return lien;
      if (col === 'horodatage') return txt(d.horodatage) || (b.horodatage ? new Date(b.horodatage).toISOString() : '');
      const v = d[col]; return v === undefined || v === null ? '' : (typeof v === 'object' ? JSON.stringify(v) : v);
    });
  });
  sortie.push({ json: { commune: c.commune, classeur: c.classeur, corps: { values: valeurs }, n: valeurs.length } });
});
return sortie;
