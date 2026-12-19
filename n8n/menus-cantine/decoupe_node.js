// Découpe le texte du PDF des menus en jours DATÉS, sans IA (19/12) : chaque page = une semaine,
// avec son en-tête « SEMAINE du 4 au 10 janvier » placé n'importe où entre ses jours (lecture du PDF en colonnes).
// Les dates viennent de l'en-tête + du nom du jour, jamais du modèle.
function decouper(texte, periode) {
  const MOIS = ['janvier','fevrier','mars','avril','mai','juin','juillet','aout','septembre','octobre','novembre','decembre'];
  const JOURS = ['lundi','mardi','mercredi','jeudi','vendredi'];
  const sansAcc = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const anPeriode = (String(periode || '').match(/20\d\d/) || [])[0];
  const lignes = String(texte || '').split('\n');
  // Une page du PDF = une semaine. Elle commence par l'avertissement « Ces menus sont validés… » ;
  // son en-tête « SEMAINE du … » peut tomber au milieu de ses jours.
  const pages = [[]];
  lignes.forEach(l => { if (/^ces menus sont valid/.test(sansAcc(l.trim())) && pages[pages.length - 1].length) pages.push([]); pages[pages.length - 1].push(l); });
  const jours = []; let nbSem = 0;
  pages.forEach(pg => {
    let lundi = null, cur = null, enTete = false; const blocs = [];
    for (let i = 0; i < pg.length; i++) {
      const l = pg[i].trim(), s = sansAcc(l);
      const j = JOURS.indexOf(s);
      if (j >= 0) { cur = { jour: j, lignes: [] }; blocs.push(cur); enTete = false; continue; }
      if (/^semaine\b/.test(s) && !lundi) {
        const h = sansAcc([l, pg[i + 1] || '', pg[i + 2] || ''].join(' ')).replace(/\s+/g, ' ');
        const m = h.match(/du (\d{1,2}) ?(?:er)? ?(?:([a-z]+) )?au (\d{1,2}) ?(?:er)? ?([a-z]+)(?: (20\d\d))?/);
        if (m && MOIS.indexOf(m[4]) >= 0) {
          const moisFin = MOIS.indexOf(m[4]), moisDeb = m[2] && MOIS.indexOf(m[2]) >= 0 ? MOIS.indexOf(m[2]) : moisFin;
          const an = Number(m[5] || anPeriode || new Date().getFullYear());
          const d = new Date(Date.UTC(moisDeb > moisFin ? an - 1 : an, moisDeb, Number(m[1])));
          lundi = new Date(d.getTime() - ((d.getUTCDay() + 6) % 7) * 864e5); nbSem++;
        }
        enTete = true; continue;
      }
      if (enTete) continue;   // après l'en-tête : producteurs mis en avant, pas des plats
      if (cur) cur.lignes.push(l);
    }
    if (!lundi) return;
    blocs.forEach(b => {
      const iso = new Date(lundi.getTime() + b.jour * 864e5).toISOString().slice(0, 10);
      jours.push({ date: iso, brut: b.lignes.filter(x => x && !/^\(\d+\)$/.test(x)).join('\n') });
    });
  });
  jours.sort((a, b) => a.date.localeCompare(b.date));
  return { jours, nbSemaines: nbSem, nbPages: pages.length };
}

const texte = ($input.first().json.text || '');
const periode = ($('Extraire annonces').first().json.periode || '');
const r = decouper(texte, periode);
// Format inattendu (aucune semaine reconnue) : on garde l'ancien chemin (texte brut, dates trouvées par le modèle).
if (!r.jours.length) return [{ json: { text: texte, jours: [], decoupe: false } }];
return [{ json: { text: r.jours.map(j => '### ' + j.date + '\n' + j.brut).join('\n\n'), jours: r.jours, decoupe: true, nbSemaines: r.nbSemaines } }];
