// Départ des alertes « point sans relevé » et du mail « la course » (chaque matin), du mail des champions
// (le 1er du mois à 8 h), ou depuis la console : essais (alertes-releve, champions-releve) et
// « Écrire à tous les joueurs » (annonce-joueurs : objet + texte, essai ou envoi réel).
const b = $json.body;
const champ = !!$json.champions || !!(b && b.action === 'champions-releve');
if (b) {
  const annonce = b.action === 'annonce-joueurs';
  return [{ json: { console: true, mode: annonce ? 'annonce' : champ ? 'champions' : 'alertes', essai: b.essai !== false, destinataire: String(b.destinataire || '').trim(), commune: String(b.commune || '').trim(),
    objet: annonce ? String(b.objet || '').slice(0, 200) : '', texte: annonce ? String(b.texte || '').slice(0, 8000) : '' } }];
}
return [{ json: { console: false, mode: champ ? 'champions' : 'alertes', essai: false, destinataire: '', commune: '' } }];
