// Départ des alertes « point sans relevé » : chaque matin (envoi réel) ou depuis la console (essai).
const b = $json.body;
if (b) return [{ json: { console: true, essai: b.essai !== false, destinataire: String(b.destinataire || '').trim(), commune: String(b.commune || '').trim() } }];
return [{ json: { console: false, essai: false, destinataire: '', commune: '' } }];
