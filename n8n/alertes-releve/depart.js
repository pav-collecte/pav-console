// Départ des alertes « point sans relevé » (chaque matin) et du mail des champions (le 1er du mois à 8 h),
// ou essai depuis la console (actions alertes-releve et champions-releve).
const b = $json.body;
const champ = !!$json.champions || !!(b && b.action === 'champions-releve');
if (b) return [{ json: { console: true, mode: champ ? 'champions' : 'alertes', essai: b.essai !== false, destinataire: String(b.destinataire || '').trim(), commune: String(b.commune || '').trim() } }];
return [{ json: { console: false, mode: champ ? 'champions' : 'alertes', essai: false, destinataire: '', commune: '' } }];
