// Réglages Collecte : demande de la console.
const b = $json.body || $json || {};
return [{ json: { action: String(b.action || ''), commune: String(b.commune || '').trim(), valeurs: b.valeurs && typeof b.valeurs === 'object' ? b.valeurs : null } }];
