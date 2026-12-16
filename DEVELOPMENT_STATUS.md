# État du développement — 2027 Nouvelle Ère

Dernière mise à jour : 16 décembre 2026 · version 1.0.0 · schéma de base v2

## Résumé

L'application est complète et utilisable : les 26 écrans sont implémentés, branchés sur la base locale et vérifiés en build de production. Aucun écran n'est un simple gabarit, et aucun graphique n'affiche de données fictives. Quand une mesure n'a pas de données, l'app affiche un état vide ou « — ».

## Modules

| Module | État | Points clés |
|---|---|---|
| Accueil | ✅ | Compte à rebours / progression de l'année, score de transformation (8 domaines, définition affichée), « Ta prochaine action » (accepter / plus tard / ignorer), priorités du jour, habitudes, statistiques rapides (seulement celles qui ont des données), citations intégrées et personnelles, actions rapides |
| Objectifs | ✅ | 9 catégories préchargées, hiérarchie année → trimestre → mois → semaine → action, 6 types de mesure, jalons, journal de progression, archiver / reporter / reprioriser / supprimer (suppression en cascade des sous-objectifs ; les tâches liées sont conservées et déliées), pass militaire en priorité critique |
| Habitudes | ✅ | Quotidienne / jours choisis / X par semaine, états fait / manqué / non applicable, séries actuelle et record, calendrier mensuel, carte de chaleur annuelle, taux de réussite |
| Planificateur | ✅ | Vues jour / semaine / mois / à planifier, priorités Critique → Basse, récurrence, sous-tâches, report (compté), déplacement par appui long (tactile) ou glisser-déposer (souris) sans compter de report, plan suggéré. Les tâches non terminées ne sont jamais supprimées en silence |
| Défis | ✅ | Bibliothèque de 54 défis avec notes de sécurité, détail, recherche, filtres, défis personnalisés, planification, tentatives multiples, alerte au-delà de 4 défis actifs. Jeûne sans pression |
| Futur moi | ✅ | Texte « Le 31 décembre 2027, je veux être… », tableau de vision par sections (images, légendes, affirmations), points d'étape avec photo et capture automatique des mesures réelles, comparaison départ / aujourd'hui |
| Liberté (tabac) | ✅ | Date d'arrêt, séries, cigarettes évitées, argent économisé (seulement si la consommation de référence et le prix sont renseignés), parcours de rechute (déclencheur, message bienveillant, nouveau plan), paliers, aucune promesse médicale |
| Propreté | ✅ | Vocabulaire limité (Clean, Non clean, Série actuelle, Meilleure série, Objectif, Reprendre le contrôle), bilan quotidien, déclencheurs, bouton d'urgence et plan en 6 étapes, protégé par PIN par défaut, un écart n'efface jamais l'historique |
| Business | ✅ | Kronos Guild, Nouvelle activité, Aide aux entreprises de mes sœurs ; ventes / dépenses / remboursements en DA ; chiffre d'affaires distinct du bénéfice ; objectifs mensuels ; projets (montres, accessoires, parfums, futurs) ; coffre à idées avec conversion en projet ; comparaison des activités |
| Finances perso | ✅ | Séparées du business ; budget, catégories (personnalisables), récurrences, épargne (moto, voiture, voyage, business, urgence) avec montant mensuel nécessaire, vue annuelle |
| Santé | ✅ | Sport, poids / pas / sommeil, nutrition, records ; alerte de repos après 6 jours consécutifs |
| Spiritualité | ✅ | Prières (à l'heure / en retard / manquée), grille des 60 Hizb par quarts, séances de Coran, réflexion |
| Journal | ✅ | Questions du jour, humeur, gratitude, photos, recherche, calendrier |
| Bibliothèque | ✅ | Objectif de 12 livres (seuls ceux terminés en 2027 comptent), progression par pages, notes, citations ; espagnol : carnet de vocabulaire, révision, sessions, série ; cours et sessions d'apprentissage avec graphique mensuel |
| Expériences | ✅ | Liste de 100 expériences (limite appliquée), galerie photo / liste, catégories, souvenirs |
| Documents | ✅ | Militaire (critique), CASNOS, passeport, visa, autres ; statut, prochaine action, liste de pièces, échéances / rendez-vous / expiration, alertes. Aucune exigence légale inventée |
| Relations | ✅ | Personnes, dates importantes (gère le 29 février), moments de contact, idées d'activités et de cadeaux, notes ; module verrouillable |
| Progression | ✅ | Vue d'ensemble, domaines, comparaisons ; chaque mesure a une définition ; calendrier de vie sur 365 jours |
| Bilans | ✅ | Hebdomadaire (6 questions, 3 priorités transformables en tâches du lundi) et mensuel (auto-évaluation sur 10 par domaine), chiffres calculés et comparés à la période précédente, comparaison libre entre deux mois |
| Succès | ✅ | 16 succès calculés uniquement à partir des données, jamais retirés une fois obtenus, célébration animée discrète |
| Bilan annuel | ✅ | Chiffres de l'année, score, ambitions évaluées **par l'utilisateur** (aucun échec automatique), livres, expériences, succès, section « EST-CE QUE JE SUIS DEVENU L'HOMME QUE JE VOULAIS ÊTRE ? », impression / PDF via le navigateur et export JSON |
| Paramètres | ✅ | Profil, thème clair / sombre, éléments de l'accueil, citations, rappels (horaires de prière saisis manuellement), PIN (définir / changer / supprimer, modules protégés, verrouillage automatique), sauvegarde JSON et chiffrée, restauration validée, réinitialisation avec confirmation écrite, guide d'installation iOS, limites et confidentialité |
| Accompagnement | ✅ | Prochaine action notée selon la priorité, l'échéance et la régularité ; messages d'accompagnement (série en danger, objectif critique sans étape, bilan à faire…) |
| Accueil de départ | ✅ | 9 étapes, toutes facultatives, bouton « Passer la configuration », PIN facultatif |

## Données et confidentialité

- IndexedDB via Dexie, schéma versionné (v1 → v2 avec migration testée). Les données de départ sont idempotentes (`seedVersion`).
- Aucun appel réseau vers un tiers. Persistance demandée via `navigator.storage.persist()`.
- Sauvegarde : fichier JSON avec photos encodées, nombre d'éléments, date, somme SHA-256. À l'import : vérification de l'application, du format et de la version, des identifiants manquants ou en double et de la somme de contrôle, détection d'un fichier déjà importé, puis confirmation écrite « RESTAURER ».
- Export chiffré AES-256-GCM (PBKDF2). Le PIN est haché (PBKDF2) et **ne chiffre pas la base**, ce que l'interface explique.

## Tests et vérifications

- `npx vitest run` : **48 tests** répartis en 3 fichiers. Ils couvrent les dates locales ; les séries et taux d'habitudes (non applicable, hebdomadaires) ; la progression des objectifs ; les tâches (récurrence, report) ; les défis (tentatives, réussite) ; le tabac (séries, économies, rechutes) ; la propreté ; le budget et l'épargne ; le chiffre d'affaires, distinct du bénéfice ; les scores ; les succès ; l'aller-retour de sauvegarde avec photo ; le refus d'un fichier altéré ; le chiffrement et le PIN ; la migration v1 → v2 ; les statistiques de période (null sans données) ; les instantanés ; les dates anniversaires.
- `npm run build` : TypeScript strict sans erreur, PWA générée (service worker, précache, manifeste).
- `npm run lint` : 0 erreur (avertissements de style React restants, sans effet fonctionnel).
- `scripts/shoot.mjs` : les 33 routes ont été capturées sans erreur console en 390×844, 375×667 (petit iPhone) et 820×1180 (tablette), en thèmes sombre et clair.
- `scripts/e2e.mjs`, parcours de bout en bout réussi à la racine comme dans un sous-dossier : livre, vocabulaire, expérience, point de départ, PIN et verrouillage du module, export, refus d'un fichier altéré, suppression puis restauration, thème clair.
- Déplacement tactile dans le planificateur vérifié par appui long simulé, sans incrémenter le compteur de reports.

## Limites connues (assumées)

- **Notifications** : sans serveur, iOS ne permet pas de programmer des notifications quand l'app est fermée. Les rappels s'affichent quand l'app est ouverte (bannière, et notification système si elle est autorisée). L'interface le dit clairement.
- **Pas de synchronisation** entre appareils, par choix (stockage local uniquement). Pour changer de téléphone : export puis import.
- Les **horaires de prière** ne sont pas calculés : ils sont saisis manuellement.
- Le bundle principal pèse environ 600 Ko (environ 197 Ko compressé), et les graphiques sont chargés à part. Il est mis en cache par le service worker après la première visite.
- L'impression du bilan annuel passe par la boîte d'impression du navigateur (sur iPhone : Partager → Imprimer → enregistrer en PDF).

## Pistes suivantes

- Découper davantage le bundle principal (framer-motion, Dexie) si le premier chargement doit être plus rapide.
- Ajouter une langue supplémentaire : les textes sont centralisés par écran, une extraction i18n serait nécessaire.
- Résorber les avertissements oxlint `set-state-in-effect` dans les formulaires (initialisation à l'ouverture des feuilles).
