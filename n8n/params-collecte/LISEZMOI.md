# Réglages Collecte : modèle commun + commune (+ agent)

- Spécification unique : `spec.js` (recopiée dans les nœuds n8n « Params : calcul » ; « Alertes : calcul » et « Podium : calcul » en ont une copie plus ancienne, sans `terrain.vuePoints`, qu'ils n'utilisent pas).
- Valeur en vigueur : commune (Parametres) → modèle commun (Admin, `modele.<clé>`) → défaut.
- `terrain.vuePoints` (tous / siens) : en plus, réglage par agent dans Releveurs colonne N « vue » (vide = hérite), résolu par le nœud « Reponse role » du workflow terrain ; un administrateur terrain voit toujours tout.
- Actions console : `collecte-params`, `collecte-params-ecrire`. Test : `node test.js`.
