-- Import unique des brouillons (20/12, v13) : n'écrase rien de ce qui est déjà en base.
INSERT INTO pav.brouillons (id, nom, maj, donnees, logo) VALUES ($1, $2, $3, $4::jsonb, nullif($5::text, '')) ON CONFLICT (id) DO NOTHING RETURNING id;
