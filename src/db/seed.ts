import { db, uid, now, getKV, setKV } from './db'
import type { Goal, Challenge, Category, Priority, GoalType, GoalMilestone, BusinessProfile, BusinessProject, AdminItem, SavingsGoal, Habit } from './types'

interface SeedGoal {
  key: string
  title: string
  category: Category
  type?: GoalType
  priority?: Priority
  target?: number
  unit?: string
  description?: string
  critical?: boolean
  milestones?: string[]
  children?: { level: Goal['level']; title: string; period?: string; description?: string }[]
}

export const SEED_GOALS: SeedGoal[] = [
  // 01 — Spiritualité
  { key: 'prieres', title: 'Prier constamment et améliorer ma régularité', category: 'spiritualite', priority: 'critique', milestones: ['Une semaine complète des 5 prières', 'Un mois régulier', 'Trois mois réguliers', 'Six mois réguliers', 'Une année de régularité'] },
  { key: 'hizb20', title: 'Mémoriser 20 Hizb du Coran', category: 'spiritualite', type: 'numeric', target: 20, unit: 'hizb', priority: 'critique', description: 'Progression synchronisée avec le suivi de mémorisation (Spiritualité).' },
  { key: 'allah', title: 'Me rapprocher davantage d’Allah', category: 'spiritualite', priority: 'haute' },
  { key: 'discipline-spi', title: 'Développer une meilleure discipline spirituelle', category: 'spiritualite', priority: 'haute' },
  // 02 — Santé
  { key: 'corps', title: 'Construire un corps fort et en bonne santé', category: 'sante', priority: 'haute' },
  { key: 'condition', title: 'Améliorer ma condition physique et mon endurance', category: 'sante', priority: 'haute' },
  { key: 'tabac', title: 'Être libre du tabac', category: 'sante', type: 'numeric', target: 365, unit: 'jours sans tabac', priority: 'critique', description: 'Synchronisé avec le module Liberté.' },
  { key: 'clean', title: 'Rester clean', category: 'sante', type: 'numeric', target: 365, unit: 'jours clean', priority: 'critique', description: 'Synchronisé avec le module Propreté (total des jours clean, jamais effacé).' },
  { key: 'semi', title: 'Accomplir un semi-marathon', category: 'sante', priority: 'haute', milestones: ['Courir 5 km sans m’arrêter', 'Courir 10 km', 'Courir 15 km', 'S’inscrire à une course', 'Terminer un semi-marathon (21,1 km)'] },
  // 03 — Business
  {
    key: 'kronos',
    title: 'Développer Kronos Guild',
    category: 'business',
    priority: 'critique',
    children: [
      { level: 'year', title: 'Construire une entreprise de montres et accessoires plus solide', period: '2027' },
      { level: 'quarter', title: 'T1 — Améliorer l’activité existante', period: '2027-Q1' },
      { level: 'quarter', title: 'T2 — Élargir la sélection de produits', period: '2027-Q2' },
      { level: 'quarter', title: 'T3 — Améliorer le marketing et les ventes', period: '2027-Q3' },
      { level: 'quarter', title: 'T4 — Consolider et passer à l’échelle', period: '2027-Q4' },
    ],
  },
  { key: 'accessoires-parfums', title: 'Ajouter des accessoires et des parfums à mon activité', category: 'business', priority: 'haute', milestones: ['Choisir les premiers accessoires', 'Lancer les accessoires', 'Trouver un fournisseur de parfums', 'Lancer les parfums'] },
  { key: 'entreprise', title: 'Développer une véritable entreprise', category: 'business', priority: 'haute' },
  { key: 'activite2', title: 'Lancer une deuxième activité', category: 'business', priority: 'moyenne', milestones: ['Choisir l’idée', 'Valider la demande', 'Préparer le lancement', 'Première vente'] },
  { key: 'soeurs', title: 'Aider mes sœurs à développer leurs entreprises', category: 'business', priority: 'haute' },
  { key: 'homme-affaires', title: 'Devenir un homme d’affaires compétent', category: 'business', priority: 'moyenne' },
  // 04 — Éducation
  { key: 'web', title: 'Devenir expert dans la création de sites web', category: 'education', priority: 'haute' },
  { key: 'dev', title: 'Maîtriser le développement logiciel et la logique informatique', category: 'education', priority: 'haute' },
  { key: 'espagnol', title: 'Apprendre l’espagnol', category: 'education', type: 'numeric', target: 1000, unit: 'mots', priority: 'moyenne', description: 'Synchronisé avec le carnet de vocabulaire. Ajuste la cible si besoin.' },
  { key: 'discipline-nouvelle', title: 'Étudier une nouvelle discipline', category: 'education', priority: 'basse' },
  { key: 'livres', title: 'Lire au moins 12 livres pendant l’année', category: 'education', type: 'numeric', target: 12, unit: 'livres', priority: 'haute', description: 'Synchronisé avec la bibliothèque (livres terminés en 2027).' },
  // 05 — Voyages & indépendance
  { key: 'voyage', title: 'Effectuer un voyage', category: 'independance', priority: 'moyenne' },
  { key: 'admin-situation', title: 'Préparer ma situation administrative', category: 'independance', priority: 'haute' },
  { key: 'casnos', title: 'Être en règle avec la CASNOS et les documents nécessaires', category: 'independance', priority: 'haute' },
  { key: 'visa', title: 'Préparer un éventuel dossier de visa', category: 'independance', priority: 'moyenne' },
  { key: 'vehicule', title: 'Acheter ma propre moto ou voiture si mes finances le permettent', category: 'independance', priority: 'moyenne' },
  // 06 — Amour & relations
  { key: 'relation', title: 'Avancer sérieusement dans ma relation', category: 'relations', priority: 'haute' },
  { key: 'avenir', title: 'Construire un avenir ensemble', category: 'relations', priority: 'haute' },
  { key: 'partenaire', title: 'Devenir un meilleur partenaire', category: 'relations', priority: 'haute' },
  // 07 — Famille
  { key: 'parents-fiers', title: 'Rendre mes parents heureux et fiers de moi', category: 'famille', priority: 'haute' },
  { key: 'parents', title: 'Bien traiter mes parents', category: 'famille', priority: 'haute' },
  { key: 'grand-mere', title: 'Prendre soin de ma grand-mère', category: 'famille', priority: 'haute' },
  { key: 'temps-famille', title: 'Passer davantage de temps avec ma famille', category: 'famille', priority: 'moyenne' },
  { key: 'exemple', title: 'Être un bon exemple pour mes sœurs', category: 'famille', priority: 'moyenne' },
  { key: 'aider-soeurs', title: 'Aider mes sœurs dans leurs activités', category: 'famille', priority: 'moyenne' },
  // 08 — Personnalité
  { key: 'discipline', title: 'Devenir plus discipliné', category: 'developpement', priority: 'haute' },
  { key: 'confiance', title: 'Développer ma confiance', category: 'developpement', priority: 'moyenne' },
  { key: 'concentration', title: 'Améliorer ma concentration', category: 'developpement', priority: 'moyenne' },
  { key: 'ie', title: 'Développer mon intelligence émotionnelle', category: 'developpement', priority: 'moyenne' },
  { key: 'patience', title: 'Devenir plus patient, responsable et organisé', category: 'developpement', priority: 'moyenne' },
  { key: 'temps', title: 'Apprendre à mieux gérer mon temps', category: 'developpement', priority: 'moyenne' },
  // 09 — Administration
  { key: 'militaire', title: 'Obtenir mon pass militaire / régler ma situation militaire', category: 'administration', priority: 'critique', critical: true, description: 'Priorité critique. Ajoute les vraies exigences et échéances dans le centre administratif.' },
]

type SeedChallenge = Omit<Challenge, 'id' | 'createdAt' | 'updatedAt' | 'status' | 'notes' | 'custom' | 'attempts' | 'requiredDays' | 'countTarget' | 'unit' | 'target'> &
  Partial<Pick<Challenge, 'requiredDays' | 'countTarget' | 'unit' | 'target'>>

const d = (key: string, group: string, category: Category, title: string, durationDays: number, extra: Partial<SeedChallenge> = {}): SeedChallenge => ({
  key,
  group,
  category,
  title,
  description: extra.description ?? title,
  kind: 'daily',
  durationDays,
  ...extra,
})
const c = (key: string, group: string, category: Category, title: string, countTarget: number, unit: string, extra: Partial<SeedChallenge> = {}): SeedChallenge => ({
  key,
  group,
  category,
  title,
  description: extra.description ?? title,
  kind: 'count',
  durationDays: extra.durationDays ?? 365,
  countTarget,
  unit,
  ...extra,
})
const o = (key: string, group: string, category: Category, title: string, extra: Partial<SeedChallenge> = {}): SeedChallenge => ({
  key,
  group,
  category,
  title,
  description: extra.description ?? title,
  kind: 'oneoff',
  durationDays: 1,
  ...extra,
})

const SAFETY_PHYSIQUE = 'Adapte la cible à ton niveau actuel. Écoute ton corps, prévois des jours de repos et consulte un professionnel de santé en cas de doute.'

export const SEED_CHALLENGES: SeedChallenge[] = [
  // A — Discipline & spiritualité
  d('meditation30', 'A', 'discipline', 'Méditer 30 minutes par jour pendant 30 jours', 30),
  d('meditation60', 'A', 'discipline', 'Méditer 60 minutes par jour pendant 30 jours', 30),
  d('journal5', 'A', 'developpement', 'Écrire dans mon journal au moins 5 minutes par jour pendant 30 jours', 30),
  d('qiyam', 'A', 'spiritualite', 'Effectuer le Qiyam Layl pendant 30 jours', 30),
  d('hizb-quotidien', 'A', 'spiritualite', 'Lire 2 à 3 Hizb quotidiennement pendant 30 jours', 30),
  d('duhaa', 'A', 'spiritualite', 'Prier Salat Duhaa pendant 30 jours', 30),
  d('baqara', 'A', 'spiritualite', 'Lire Sourate Al-Baqara chaque soir pendant 30 jours', 30),
  d('douche-froide', 'A', 'discipline', 'Prendre une douche froide d’au moins 30 secondes pendant 30 jours consécutifs', 30, { safetyNote: 'À éviter en cas de problème cardiaque ou de contre-indication médicale.' }),
  c('jeune40', 'A', 'spiritualite', 'Jeûner au moins 40 jours durant l’année', 40, 'jours de jeûne', {
    description: 'Objectif religieux personnel. Coche manuellement les jours jeûnés. Ne jeûne jamais lorsque c’est médicalement ou religieusement inapproprié (maladie, voyage, etc.).',
  }),
  // B — Santé
  d('sucre90', 'B', 'sante', 'Éliminer le sucre pendant 90 jours', 90),
  d('macros30', 'B', 'sante', 'Suivre mon alimentation et mes calories/macros pendant 30 jours', 30),
  d('pas10k', 'B', 'sante', 'Marcher 10 000 pas par jour pendant 21 jours', 21, { target: '10 000 pas (ajustable)', safetyNote: SAFETY_PHYSIQUE }),
  d('pompes100', 'B', 'sante', 'Effectuer 100 pompes quotidiennement pendant 30 jours', 30, {
    target: '100 pompes (ajuste selon ton niveau, en séries)',
    safetyNote: 'Commence par un volume adapté (ex. 20–40) et augmente progressivement. Fractionne en séries. ' + SAFETY_PHYSIQUE,
  }),
  d('coucher2230', 'B', 'sante', 'Me coucher avant 22h30, cinq nuits par semaine pendant 90 jours', 90, {
    requiredDays: 64,
    description: 'Cinq nuits par semaine : marque « Non applicable » les nuits libres. Objectif indicatif, adaptable à tes contraintes.',
  }),
  d('reveil5h', 'B', 'sante', 'Me réveiller à 05h00 pendant 90 jours', 90, { safetyNote: 'Garde un sommeil suffisant : décale ton coucher plutôt que de réduire tes nuits.' }),
  d('dehors1h', 'B', 'sante', 'Passer au moins une heure dehors sans téléphone chaque jour pendant 30 jours', 30),
  d('mealprep', 'B', 'sante', 'Créer et suivre un programme de préparation des repas pendant 30 jours', 30),
  // C — Numérique
  d('reseaux30', 'C', 'discipline', 'Supprimer toutes les applications de réseaux sociaux pendant 30 jours', 30),
  d('poche30', 'C', 'discipline', 'Garder mon téléphone dans ma poche pendant les repas et les moments sociaux pendant 30 jours', 30),
  o('sans-internet', 'C', 'discipline', 'Passer une journée complète sans Internet'),
  // D — Finances
  d('depenses90', 'D', 'finances', 'Suivre toutes mes dépenses pendant 90 jours', 90),
  // E — Réflexion
  c('promenades', 'E', 'developpement', 'Faire des promenades en solitaire pour réfléchir', 10, 'promenades'),
  o('20choses', 'E', 'developpement', 'Écrire 20 choses qui me rendent heureux'),
  o('lettre-echecs', 'E', 'developpement', 'Écrire une lettre à mes échecs passés'),
  o('3lecons', 'E', 'developpement', 'Écrire 3 leçons tirées de mes plus grands échecs'),
  o('70ans', 'E', 'developpement', 'Imaginer ma vie à 70 ans et écrire les conseils que je donnerais à mon moi actuel'),
  o('miroir', 'E', 'developpement', 'Me regarder dans les yeux devant un miroir pendant 10 minutes'),
  o('silence', 'E', 'developpement', 'Organiser une journée de silence'),
  o('lettre-futur', 'E', 'developpement', 'Écrire une lettre à mon futur moi à ouvrir 12 mois plus tard'),
  // F — Famille
  c('appels', 'F', 'famille', 'Appeler des personnes simplement pour prendre de leurs nouvelles', 20, 'appels'),
  o('arbre', 'F', 'famille', 'Créer un arbre généalogique'),
  c('temps-famille', 'F', 'famille', 'Passer davantage de temps avec ma famille', 24, 'moments en famille'),
  // G — Culture
  c('livre-mois', 'G', 'education', 'Lire au moins un livre par mois pendant 12 mois', 12, 'livres'),
  c('podcast', 'G', 'education', 'Écouter une nouvelle série de podcasts d’au moins 10 épisodes sur un sujet exigeant', 10, 'épisodes'),
  o('nouveau-plat', 'G', 'education', 'Apprendre et cuisiner un nouveau plat'),
  c('5repas', 'G', 'sante', 'Apprendre à cuisiner 5 repas sains', 5, 'repas'),
  c('bucket100', 'G', 'developpement', 'Créer une bucket list de 100 choses à accomplir', 100, 'idées'),
  o('livre-jour', 'G', 'education', 'Lire un livre en une seule journée'),
  o('documentaire', 'G', 'education', 'Regarder un documentaire sur notre planète'),
  // H — Expériences
  o('album', 'H', 'developpement', 'Créer un album photo'),
  o('arbre-planter', 'H', 'developpement', 'Planter un arbre'),
  o('fleurs', 'H', 'developpement', 'Commander des fleurs pour moi-même'),
  o('etoiles', 'H', 'developpement', 'Passer une nuit sous les étoiles'),
  o('aventure', 'H', 'developpement', 'Organiser une aventure en solitaire'),
  o('cinema', 'H', 'developpement', 'Aller au cinéma tôt le matin lorsque la salle est vide'),
  o('lever-soleil', 'H', 'developpement', 'Regarder le lever du soleil depuis un point élevé'),
  o('filmer', 'H', 'developpement', 'Filmer un moment important de ma vie'),
  o('spa', 'H', 'sante', 'Organiser une journée SPA'),
  o('hijama', 'H', 'sante', 'Faire une séance de hijama si appropriée', { safetyNote: 'Uniquement avec un praticien qualifié et en l’absence de contre-indication médicale.' }),
  o('musee', 'H', 'education', 'Visiter un musée'),
  o('ferme', 'H', 'developpement', 'Passer une journée à la ferme'),
  o('standup', 'H', 'developpement', 'Assister à un spectacle de stand-up'),
  o('journee-offline', 'H', 'discipline', 'Organiser une journée sans Internet'),
  // I — Sport
  o('semi-marathon', 'I', 'sante', 'Courir un semi-marathon', { safetyNote: 'Prépare-toi progressivement sur plusieurs semaines avec un plan adapté à ton niveau.' }),
]

export const SUGGESTED_HABITS: { name: string; category: Category; target: string }[] = [
  { name: 'Prier les 5 prières à l’heure', category: 'spiritualite', target: '5 prières' },
  { name: 'Lire / réviser le Coran', category: 'spiritualite', target: '1 séance' },
  { name: 'Séance de sport', category: 'sante', target: '30 min' },
  { name: 'Écrire dans mon journal', category: 'developpement', target: '5 min' },
  { name: 'Lire', category: 'education', target: '20 pages' },
  { name: 'Pratiquer l’espagnol', category: 'education', target: '15 min' },
  { name: 'Travailler sur Kronos Guild', category: 'business', target: '1 action' },
  { name: 'Appeler ou voir un proche', category: 'famille', target: '1 contact' },
  { name: 'Coucher avant 22h30', category: 'sante', target: 'Avant 22h30' },
  { name: 'Pas de réseaux sociaux avant midi', category: 'discipline', target: '' },
]

/** Insère les données de départ une seule fois (idempotent, basé sur des clés). */
export async function seedIfNeeded() {
  const seeded = await getKV<number>('seedVersion', 0)
  if (seeded >= 1) return
  await db.transaction('rw', [db.goals, db.goalMilestones, db.challenges, db.businesses, db.bizProjects, db.admin, db.savingsGoals, db.hizb, db.kv], async () => {
    const t = now()
    const existingGoalKeys = new Set((await db.goals.toArray()).map((g) => g.seedKey))
    let order = 0
    for (const sg of SEED_GOALS) {
      if (existingGoalKeys.has(sg.key)) continue
      const id = uid()
      const goal: Goal = {
        id,
        title: sg.title,
        description: sg.description || '',
        category: sg.category,
        priority: sg.priority || 'moyenne',
        type: sg.type || 'milestone',
        level: 'ambition',
        status: 'active',
        startDate: '2027-01-01',
        deadline: '2027-12-31',
        target: sg.target,
        current: sg.target ? 0 : undefined,
        unit: sg.unit,
        notes: '',
        critical: sg.critical,
        seedKey: sg.key,
        order: order++,
        createdAt: t,
        updatedAt: t,
      }
      await db.goals.add(goal)
      const ms: GoalMilestone[] = (sg.milestones || []).map((title, i) => ({ id: uid(), goalId: id, title, done: false, order: i }))
      if (ms.length) await db.goalMilestones.bulkAdd(ms)
      if (sg.children) {
        let yearId: string | undefined
        for (const ch of sg.children) {
          const cid = uid()
          const quarterDates: Record<string, [string, string]> = {
            '2027-Q1': ['2027-01-01', '2027-03-31'],
            '2027-Q2': ['2027-04-01', '2027-06-30'],
            '2027-Q3': ['2027-07-01', '2027-09-30'],
            '2027-Q4': ['2027-10-01', '2027-12-31'],
          }
          const range = ch.period && quarterDates[ch.period] ? quarterDates[ch.period] : ['2027-01-01', '2027-12-31']
          await db.goals.add({
            id: cid,
            title: ch.title,
            description: ch.description || '',
            category: sg.category,
            priority: sg.priority || 'moyenne',
            type: 'milestone',
            level: ch.level,
            parentId: ch.level === 'year' ? id : yearId || id,
            period: ch.period,
            status: 'active',
            startDate: range[0],
            deadline: range[1],
            notes: '',
            order: order++,
            createdAt: t,
            updatedAt: t,
          })
          if (ch.level === 'year') yearId = cid
        }
      }
    }

    const existingCh = new Set((await db.challenges.toArray()).map((x) => x.key))
    for (const sc of SEED_CHALLENGES) {
      if (existingCh.has(sc.key)) continue
      await db.challenges.add({
        id: uid(),
        ...sc,
        requiredDays: sc.requiredDays ?? sc.durationDays,
        countTarget: sc.countTarget ?? 0,
        unit: sc.unit ?? 'jours',
        target: sc.target ?? '',
        status: 'library',
        notes: '',
        custom: false,
        attempts: 1,
        createdAt: t,
        updatedAt: t,
      })
    }

    if ((await db.businesses.count()) === 0) {
      const biz: BusinessProfile[] = [
        { id: uid(), name: 'Kronos Guild', description: 'Montres, accessoires et parfums.', monthlyTargets: {}, defaultMonthlyTarget: 0, archived: false, order: 0, seedKey: 'kronos', createdAt: t, updatedAt: t },
        { id: uid(), name: 'Nouvelle activité', description: 'Ma deuxième activité — à définir.', monthlyTargets: {}, defaultMonthlyTarget: 0, archived: false, order: 1, seedKey: 'nouvelle', createdAt: t, updatedAt: t },
        { id: uid(), name: 'Aide aux entreprises de mes sœurs', description: 'Soutien, conseils et actions concrètes.', monthlyTargets: {}, defaultMonthlyTarget: 0, archived: false, order: 2, seedKey: 'soeurs', createdAt: t, updatedAt: t },
      ]
      await db.businesses.bulkAdd(biz)
      const projects: BusinessProject[] = ['Montres', 'Accessoires', 'Parfums', 'Futures catégories'].map((title) => ({
        id: uid(),
        businessId: biz[0].id,
        title,
        kind: title.toLowerCase(),
        budget: 0,
        status: title === 'Montres' ? 'en_cours' : 'planifie',
        notes: '',
        milestones: [],
        createdAt: t,
        updatedAt: t,
      }))
      await db.bizProjects.bulkAdd(projects)
    }

    if ((await db.admin.count()) === 0) {
      const mk = (seedKey: string, title: string, area: AdminItem['area'], critical = false): AdminItem => ({
        id: uid(),
        seedKey,
        title,
        area,
        status: 'a_faire',
        critical,
        nextAction: '',
        notes: '',
        checklist: [],
        createdAt: t,
        updatedAt: t,
      })
      await db.admin.bulkAdd([
        mk('militaire', 'Pass militaire / régler ma situation militaire', 'militaire', true),
        mk('casnos', 'Être en règle avec la CASNOS', 'casnos'),
        mk('passeport', 'Passeport', 'passeport'),
        mk('visa', 'Préparation du dossier de visa', 'visa'),
      ])
    }

    if ((await db.savingsGoals.count()) === 0) {
      const sg = (name: string, kind: SavingsGoal['kind']): SavingsGoal => ({ id: uid(), name, kind, target: 0, archived: false, createdAt: t, updatedAt: t })
      await db.savingsGoals.bulkAdd([sg('Moto ou voiture', 'moto'), sg('Voyage', 'voyage'), sg('Investissements business', 'business'), sg('Épargne d’urgence', 'urgence')])
    }

    if ((await db.hizb.count()) === 0) {
      await db.hizb.bulkAdd(Array.from({ length: 60 }, (_, i) => ({ id: `hizb-${i + 1}`, hizb: i + 1, quarters: 0, updatedAt: t })))
    }
    await setKV('seedVersion', 1)
  })
}

export function newHabit(partial: Partial<Habit> & { name: string; category: Category }, startDate: string): Habit {
  const t = now()
  return {
    id: uid(),
    frequency: 'daily',
    weekdays: [0, 1, 2, 3, 4, 5, 6],
    timesPerWeek: 3,
    startDate,
    target: '',
    archived: false,
    order: t,
    createdAt: t,
    updatedAt: t,
    ...partial,
  }
}
