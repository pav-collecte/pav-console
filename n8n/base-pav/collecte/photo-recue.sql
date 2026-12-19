-- Collecte (20/12, étape C2) : une photo (identifiant uuid) n'est traitée qu'une fois, même envoyée deux fois en même temps.
INSERT INTO pav.photos_recues (commune, uuid) VALUES (lower(btrim($1)), btrim($2)) ON CONFLICT DO NOTHING RETURNING true AS nouvelle;
