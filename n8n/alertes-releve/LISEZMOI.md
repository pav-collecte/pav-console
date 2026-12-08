# Alertes « point sans relevé » (workflow console lv9pUXL5vJ8Er0O_nIRpH)

Nœuds : Alertes relevé : chaque matin (cron 0 7 * * *) → Alertes : depart → Alertes : lire Admin et Communes →
Alertes : communes → Alertes : lire la commune (Parametres, Releveurs A:M, Referentiel, Observations) →
Alertes : calcul → Alertes : mail ? → Alertes : envoyer (Gmail) / Alertes : reponse → Alertes : depuis la console ? → Repondre.
Aussi appelable depuis la console : action `alertes-releve` { commune, essai, destinataire }.

- Activation par commune : Parametres `terrain.alerteMailJours` > 0 (absent = désactivé).
- Anti-relance : données statiques du workflow (`alertesReleve`), rappel tous les 3 jours.
- Barème : 100 / relevé (une fois par point et par jour), +25 signalement, +50 rattrapage, +150 lundi « tournée à jour ».
- Test local : `node test.js`.
- Seuls les agents « Jeu podium » (Releveurs, colonne M = oui, case dans la console) reçoivent un mail et figurent au classement ; les points d'un non-joueur vont à la mairie.
