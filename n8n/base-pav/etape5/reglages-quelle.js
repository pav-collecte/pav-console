// « PAV — réglages vers la base » (20/12, étape 5c) : appelé par la console juste après un enregistrement réussi
// (réglages, adresses, création/suspension/suppression de commune, agents). Ne reçoit aucune donnée à écrire :
// il relit les classeurs et recopie dans la base. Seule la commune est lue dans la demande.
const b = ($('Webhook réglages').first().json || {}).body || {};
const commune = String(b.commune || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9-]/g, '').slice(0, 60);
return [{ json: { commune } }];
