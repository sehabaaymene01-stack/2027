# 2027 — Nouvelle Ère

Application web progressive (PWA) pour iPhone, entièrement en français, qui sert de quartier général personnel pour l'année 2027 : vision, objectifs, habitudes, défis, business, finances, santé, spiritualité, liberté (tabac), propreté, journal, bilans et rapport de fin d'année.

**Toutes les données restent sur l'appareil** (IndexedDB). Il n'y a ni compte, ni serveur, ni synchronisation, ni outil d'analyse, ni appel à un service tiers.

## Démarrer

```bash
npm install
npm run dev        # serveur de développement
npm run build      # vérification TypeScript + build de production dans dist/
npm run preview    # sert dist/ sur http://localhost:4173
npx vitest run     # tests unitaires et d'intégration (base simulée par fake-indexeddb)
npm run lint       # oxlint
```

Vérifications visuelles et de bout en bout (Playwright + Chromium) :

```bash
npm run build && npm run preview &
node scripts/shoot.mjs http://localhost:4173/ /tmp/captures / /goals /settings --w=375 --h=667 [--light]
node scripts/e2e.mjs  http://localhost:4173/ /tmp/e2e
```

## Installer sur iPhone

1. Héberger le dossier `dist/` sur n'importe quel hébergement statique en **HTTPS** (Netlify, Cloudflare Pages, GitHub Pages, un serveur personnel…). Grâce à la base relative (`base: './'`), l'app fonctionne à la racine d'un domaine comme dans un sous-dossier.
2. Ouvrir l'adresse dans **Safari**, toucher **Partager**, puis **Sur l'écran d'accueil**.
3. Ouvrir ensuite l'app depuis l'icône : elle fonctionne hors ligne. Ses données sont séparées de celles de Safari.

Le guide détaillé est aussi dans l'app : Paramètres → Installer sur iPhone.

## Architecture

| Dossier | Contenu |
|---|---|
| `src/db/` | Schéma Dexie versionné (`db.ts`, migrations v1 → v2), types (`types.ts`), données initiales idempotentes (`seed.ts`), actions métier (`actions.ts`) |
| `src/lib/` | Calculs purs et testés : dates locales, séries d'habitudes, progression des objectifs, scores, finances/business, tabac, propreté, défis, succès, statistiques de période, sauvegarde, chiffrement |
| `src/components/` | Kit d'interface (`ui.tsx`), feuilles de saisie, graphiques Recharts, rappels, mise à jour PWA |
| `src/screens/` | Un fichier par écran, chargé à la demande |
| `src/app/` | Routeur par hash, hooks réactifs, verrouillage par code PIN |
| `src/test/` | Tests Vitest |
| `scripts/` | Génération des icônes, captures d'écran, parcours de bout en bout |

## Sécurité et confidentialité

- Le **code PIN** est stocké haché (PBKDF2-SHA256, 150 000 itérations). Il verrouille l'interface (toute l'app ou certains modules) mais **ne chiffre pas** la base IndexedDB.
- L'**export chiffré** utilise AES-256-GCM avec une clé dérivée du mot de passe (PBKDF2). Sans mot de passe, la sauvegarde est illisible et irrécupérable.
- Les sauvegardes JSON sont validées avant toute restauration : application, format, version de base, identifiants manquants ou en double, somme de contrôle SHA-256, puis détection d'une sauvegarde déjà importée. La restauration demande une confirmation écrite.

L'état d'avancement détaillé est dans [DEVELOPMENT_STATUS.md](DEVELOPMENT_STATUS.md).
