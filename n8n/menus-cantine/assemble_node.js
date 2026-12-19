// Assemble le fichier de donnees et detecte si quelque chose a change depuis la veille.
// Dates (19/12) : elles viennent du decoupage par semaine (en-tete du PDF + nom du jour), jamais du modele ;
// le libelle (« Lundi 4 janvier ») est recalcule depuis la date.
const annonces = $('Extraire annonces').first().json;
const decoupe = $('Decouper par semaine').first().json;
const reponse = $input.first().json;
let brut = '';
try { brut = (reponse.content || []).map(c => c.text || '').join(''); } catch (e) { brut = ''; }
brut = brut.trim().replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
let lus = [];
try { lus = JSON.parse(brut); } catch (e) { lus = []; }
if (!Array.isArray(lus)) lus = [];
const NOMS = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];
const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const libelle = iso => { const d = new Date(iso + 'T12:00:00Z'); const n = d.getUTCDate(); return NOMS[d.getUTCDay()] + ' ' + (n === 1 ? '1er' : n) + ' ' + MOIS[d.getUTCMonth()]; };
const okDate = s => /^\d{4}-\d{2}-\d{2}$/.test(String(s || '')) && !isNaN(new Date(s + 'T12:00:00Z'));
let jours;
if (decoupe.decoupe && Array.isArray(decoupe.jours) && decoupe.jours.length) {
  const parDate = {};
  lus.forEach(j => { if (j && okDate(j.date) && Array.isArray(j.plats)) parDate[j.date] = j.plats.map(p => String(p).trim()).filter(Boolean); });
  // Un jour oublie par le modele garde ses lignes brutes : aucun jour du PDF ne disparait.
  jours = decoupe.jours.map(d => ({ date: d.date, libelle: libelle(d.date),
    plats: (parDate[d.date] && parDate[d.date].length) ? parDate[d.date] : String(d.brut || '').split('\n').map(x => x.trim()).filter(x => x && !/^\(\d+\)$/.test(x)) }))
    .filter(j => j.plats.length);
} else {
  jours = lus.filter(j => j && okDate(j.date) && Array.isArray(j.plats) && j.plats.length).map(j => ({ date: j.date, libelle: libelle(j.date), plats: j.plats }));
}
jours.sort((a, b) => a.date.localeCompare(b.date));

const d = new Date();
const p = n => (n < 10 ? '0' : '') + n;
const maj = p(d.getDate()) + '/' + p(d.getMonth() + 1) + '/' + d.getFullYear();

const donnees = {
  maj,
  periode: annonces.periode || '',
  pdf: annonces.pdf || '',
  portail: annonces.portail,
  tarifs: annonces.tarifs || [],
  jours
};

const contenu = 'Menus et tarifs de la cantine - fichier genere automatiquement, ne pas modifier a la main.\n' + JSON.stringify(donnees, null, 1);
const empreinte = JSON.stringify({ p: donnees.periode, t: donnees.tarifs, j: jours.map(x => x.date + ':' + x.plats.join('|')).join(';') });
const stat = $getWorkflowStaticData('global');
const change = stat.empreinte !== empreinte;
stat.empreinte = empreinte;

return [{ json: { change, contenu, resume: donnees.jours.length + ' jours, ' + donnees.tarifs.length + ' tarifs', periode: donnees.periode } }];
