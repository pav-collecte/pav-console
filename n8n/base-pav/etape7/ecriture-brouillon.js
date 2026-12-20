// v13 (20/12) : brouillons dans la base seule (lecture « Lire les brouillons (ecriture) » = PostgreSQL, même forme que l'onglet).
// Écriture ou suppression d'un brouillon. Rien d'autre n'est créé : la commune n'existe qu'à la validation.
// La requête est lue avant l'aiguillage : $('Action') ne voit que sa première sortie.
const it = $('Admin ?').first().json;
const b = it.body || {};
const action = String(it.action || '');
const v = $json.values || [];
const ids = v.map(r => String((r && r[0]) || '').trim());
if (action === 'brouillon-supprimer') {
  const id = String(b.id || '').trim();
  const i = ids.indexOf(id);
  if (!id || i < 1) throw new Error('Brouillon introuvable.');
  return [{ json: { op: 'supprimer', id, nom: '', maj: '', donnees: '{}', logo: '', logo64: '', reponse: { ok: true, id } } }];
}
const br = b.brouillon || {};
const d = br.donnees || {};
const nom = String((d.params && d.params['commune.nom']) || '').trim();
if (!nom) throw new Error('Indiquez au moins le nom de la commune pour enregistrer le brouillon.');
if (d.points && !Array.isArray(d.points)) throw new Error('Points du brouillon illisibles.');
if (d.agents && !Array.isArray(d.agents)) throw new Error('Agents du brouillon illisibles.');
let id = String(br.id || '').trim();
let i = id ? ids.indexOf(id) : -1;
if (id && i < 1) throw new Error('Brouillon introuvable (supprimé entre-temps ?).');
if (!id) { id = 'b' + Date.now().toString(36); i = Math.max(1, v.length); }
// Pas deux brouillons du même nom, ni un brouillon portant le nom d'une commune existante (y compris dans la corbeille).
const norm = (x) => String(x === undefined || x === null ? '' : x).trim().normalize('NFD').split('')
  .filter(ch => ch.charCodeAt(0) < 768 || ch.charCodeAt(0) > 879).join('').toLowerCase().split('')
  .map(ch => ((ch >= 'a' && ch <= 'z') || (ch >= '0' && ch <= '9')) ? ch : '-').join('').split('-').filter(Boolean).join('-');
const cle = norm(nom);
const dep = String((d.params && d.params['commune.departement']) || '').trim() || '26';
const conseil = ' S’il s’agit d’une autre commune du même nom, ajoutez le département au nom, par exemple « ' + nom + ' (' + dep + ') ».';
const autre = v.find((r, k) => k > 0 && k !== i && String((r && r[0]) || '').trim() && norm(r[1]) === cle);
if (autre) throw new Error('Un brouillon « ' + String(autre[1]) + ' » existe déjà — utilisez « Reprendre » sur celui-ci.' + conseil);
const communesExistantes = (($('Admin ?').first().json || {}).communes) || [];
const dejaC = communesExistantes.find(c => norm(c.commune) === cle || norm(c.nom) === cle);
if (dejaC) throw new Error('La commune « ' + (dejaC.nom || dejaC.commune) + ' » existe déjà' + (dejaC.etat ? ' (dans la corbeille)' : '') + '.' + conseil);
const json = JSON.stringify(d);
if (json.length > 900000) throw new Error('Brouillon trop lourd (logo trop grand ?) : choisissez une image plus légère.');
// v13 (20/12) : le brouillon part dans la base, sans son logo ; un logo neuf (image) est déposé en petit fichier Drive.
const logo = String(d.logo || '');
const sansLogo = Object.assign({}, d); delete sansLogo.logo;
let logo64 = '', logoMime = '';
if (logo.startsWith('data:image/') && logo.indexOf(';base64,') > 0) { logoMime = logo.slice(5, logo.indexOf(';')); logo64 = logo.slice(logo.indexOf(',') + 1); }
const garde = /^drive:[A-Za-z0-9_-]{10,}$/.test(logo) || /^https?:\/\//i.test(logo) ? logo : '';
const maj = new Date().toISOString();
return [{ json: { op: 'ecrire', id, nom, maj, donnees: JSON.stringify(sansLogo), logo: logo64 ? '' : garde, logo64, logoMime, reponse: { ok: true, id, maj, nom } } }];
