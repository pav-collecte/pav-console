const fs = require('fs');
const code = fs.readFileSync(__dirname + '/calcul.full.js', 'utf8');
const admin = [['cle', 'valeur', 'description'], ['collecte.codeAdmin', 'X'], ['modele.podium.releve', '120']];
const param = [['cle', 'valeur', 'description'], ['commune.nom', 'Albon'], ['terrain.alerteMailJours', ''], ['podium.semaine', '200']];
const run = (d, cible) => new Function('$', '$input', code)(
  (n) => ({ first: () => ({ json: n === 'Params : commune' ? d : { valueRanges: [{ values: admin }, { values: [] }] } }) }),
  { first: () => ({ json: { valueRanges: [{ values: cible }] } }) })[0].json;
console.log(JSON.stringify(run({ action: 'collecte-params', commune: 'albon', classeur: 'C1' }, param).reponse.effectif));
console.log(JSON.stringify(run({ action: 'collecte-params-ecrire', commune: 'albon', classeur: 'C1', valeurs: { 'terrain.alerteMailJours': '7', 'podium.semaine': '', 'podium.actif': 'oui' } }, param)));
console.log(JSON.stringify(run({ action: 'collecte-params-ecrire', commune: '', valeurs: { 'podium.releve': '100', 'alertes.rappelJours': '4' } }, admin)));
try { run({ action: 'collecte-params-ecrire', commune: 'albon', classeur: 'C1', valeurs: { 'terrain.alerteMailJours': '700' } }, param); } catch (e) { console.log('erreur attendue :', e.message); }
