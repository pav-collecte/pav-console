-- Collecte (19/12, étape C1) : le compte du releveur lu dans la base (empreinte du code), sous la forme d'une ligne de l'onglet Releveurs.
SELECT upper(btrim($2)) AS code, nom, CASE WHEN actif IS FALSE THEN 'non' ELSE 'oui' END AS actif, coalesce(role, '') AS role,
       coalesce(agenda, '') AS agenda, coalesce(salles, '') AS salles, coalesce(email, '') AS email, coalesce(pseudo, '') AS pseudo,
       CASE WHEN podium THEN 'oui' ELSE 'non' END AS podium, coalesce(vue, '') AS vue, coalesce(points, '') AS points
FROM pav.comptes WHERE commune = lower(btrim($1)) AND btrim($2) <> '' AND code_hash = encode(sha256(convert_to(upper(btrim($2)), 'UTF8')), 'hex') LIMIT 1;
