export interface ManualFeatureItem {
  id: string;
  name: string;
  summary: string;
  description: string;
  highlights: string[];
  roles: string[];
  route?: string;
}

export interface ManualChapter {
  id: string;
  number: string;
  title: string;
  subtitle: string;
  iconKey:
    | 'overview'
    | 'cycles'
    | 'grades'
    | 'timetable'
    | 'students'
    | 'finance'
    | 'parent'
    | 'communication'
    | 'integrations'
    | 'superadmin';
  accentHex: string;
  features: ManualFeatureItem[];
}

export interface ManualRoleOverview {
  role: string;
  space: string;
  description: string;
  keyCapabilities: string[];
}

export const APP_MANUAL_META = {
  appName: 'MégafixaEduc Pro',
  publisher: 'MEGAFIXA Tech',
  edition: 'Édition Présentation Complète — 2026',
  classification: 'Usage interne & exclusif — Espace Super Admin',
  tagline:
    "Plateforme SaaS tout-en-un de gestion scolaire multi-établissements pour la Maternelle, le Primaire et le Secondaire.",
  overviewParagraphs: [
    "MégafixaEduc Pro est une suite logicielle intégrée conçue pour digitaliser l'ensemble des processus pédagogiques, administratifs, financiers et relationnels des établissements scolaires d'Afrique francophone et à l'international.",
    "Son architecture multi-écoles (multi-tenant) garantit une isolation stricte des données de chaque établissement, tout en permettant à la direction SaaS (Super Admin) de piloter les abonnements, licences, offres tarifaires, sécurité, maintenance et support depuis une console centrale.",
    "Pensée pour les réalités du terrain, l'application fonctionne sur ordinateur, tablette et smartphone (PWA installable), avec synchronisation continue et mode de résilience hors-ligne.",
  ],
  keyMetrics: [
    { label: 'Cycles couverts', value: 'Maternelle, Primaire & Secondaire' },
    { label: 'Espaces dédiés', value: '9 profils utilisateurs cloisonnés' },
    { label: 'Modules métiers', value: '30+ modules opérationnels intégrés' },
    { label: 'Paiements en ligne', value: 'FedaPay, KKiaPay & MoMo Pay' },
    { label: 'Sécurité documentaire', value: 'QR Code de vérification infalsifiable' },
    { label: 'IA intégrée', value: 'Assistant MégafixaBot & Labo IA' },
  ],
};

export const APP_MANUAL_ROLES: ManualRoleOverview[] = [
  {
    role: 'Super Administrateur SaaS',
    space: 'Console /super-admin',
    description:
      "Pilotage global de la plateforme, gestion des écoles clientes, licences, plans tarifaires, analytics, sécurité et outils documentaires/IA exclusifs.",
    keyCapabilities: [
      'Créer, approuver, suspendre ou restaurer des écoles clientes',
      'Configurer les offres, tarifs et la matrice des fonctionnalités',
      'Accéder au manuel complet PDF et au générateur de prompts IA',
      'Superviser les journaux d’audit, sessions actives et passerelles globales',
    ],
  },
  {
    role: 'Administrateur / Fondateur',
    space: 'Espace Direction Générale',
    description:
      "Gestion complète d'un établissement : structure des cycles, utilisateurs, permissions, cachet électronique, finances et paramètres d'année scolaire.",
    keyCapabilities: [
      'Configurer l’identité visuelle, le logo, le cachet et les signatures',
      'Activer les moyens de paiement en ligne de l’école',
      'Gérer les comptes et droits d’accès fins par module (lecture/écriture)',
      'Consulter les tableaux de bord pédagogiques et financiers consolidés',
    ],
  },
  {
    role: 'Direction / Censeur',
    space: 'Espace Pédagogique',
    description:
      "Supervision des emplois du temps, validation des épreuves, verrouillage des notes, publication des résultats et délivrance des distinctions.",
    keyCapabilities: [
      'Valider les sujets d’examen déposés par les enseignants',
      'Approuver ou refuser les demandes de modification de notes ou d’horaires',
      'Éditer bulletins officiels, palmarès et tableaux d’honneur personnalisés',
      'Piloter les conseils de classe, passages et redoublements',
    ],
  },
  {
    role: 'Secrétariat & Surveillant',
    space: 'Espace Administratif',
    description:
      "Gestion quotidienne des dossiers élèves, inscriptions, certificats de scolarité, badges QR et suivi de l’assiduité/discipline.",
    keyCapabilities: [
      'Inscrire individuellement ou importer en masse les élèves (Excel)',
      'Émettre attestations, certificats de scolarité et transferts',
      'Imprimer les planches A4 de cartes scolaires QR sécurisées',
      'Assurer le pointage quotidien des absences et retards',
    ],
  },
  {
    role: 'Comptable / Économe',
    space: 'Espace Finance',
    description:
      "Encaissement des frais de scolarité, suivi des tranches et impayés, paie des enseignants et tenue de la trésorerie générale.",
    keyCapabilities: [
      'Enregistrer les paiements (espèces, banque, Mobile Money) avec reçus PDF',
      'Suivre les relances, arriérés et taux de recouvrement par classe',
      'Gérer les salaires, avances et fiches de paie du personnel',
      'Ventiler entrées, sorties et rapports de caisse mensuels/annuels',
    ],
  },
  {
    role: 'Enseignant (Primaire & Secondaire)',
    space: 'Espace Enseignant',
    description:
      "Portail adapté au cycle : titulaire unique au Primaire ou professeur spécialiste au Secondaire, dédié à la saisie des notes, cours et épreuves.",
    keyCapabilities: [
      'Consulter ses classes affectées et son emploi du temps personnel',
      'Saisir rapidement les notes ou importer via modèles Excel',
      'Déposer des épreuves et corrigés dans la banque pédagogique',
      'Demander une révision de notes ou un aménagement horaire',
    ],
  },
  {
    role: 'Parent d’élève',
    space: 'Espace Famille (/mon-enfant)',
    description:
      "Suivi fidèle et temps réel de la scolarité de chaque enfant : notes, bulletins officiels identiques à l’école, dossier, distinctions et paiement en ligne.",
    keyCapabilities: [
      'Visualiser les vraies notes, moyennes et rangs publiés par l’école',
      'Prévisualiser et télécharger le bulletin officiel exact et les tableaux d’honneur',
      'Consulter le dossier d’inscription et demander un certificat de scolarité',
      'Payer en ligne (FedaPay, KKiaPay, MoMo Pay) et télécharger les reçus PDF numérotés',
    ],
  },
  {
    role: 'Élève',
    space: 'Espace Apprenant',
    description:
      "Accès simple à l’emploi du temps, aux résultats publiés, à la bibliothèque numérique et à la banque d’épreuves pour réviser.",
    keyCapabilities: [
      'Consulter son planning de cours et ses résultats officiels',
      'Télécharger manuels, résumés de cours et annales d’examens',
      'Envoyer des demandes administratives ou messages autorisés',
    ],
  },
];

export const APP_MANUAL_CHAPTERS: ManualChapter[] = [
  {
    id: 'pilotage',
    number: '01',
    title: 'Architecture, Cycles & Tableaux de Bord',
    subtitle: 'Séparation claire des cycles Maternelle/Primaire et Secondaire avec indicateurs en temps réel.',
    iconKey: 'cycles',
    accentHex: '#013efb',
    features: [
      {
        id: 'multi-cycle',
        name: 'Gestion Multi-Cycles (Maternelle, Primaire & Secondaire)',
        summary: 'Sélecteur d’espace permettant de cloisonner complètement le Primaire, le Secondaire ou la vue Générale.',
        description:
          "Chaque établissement peut gérer ses classes de la Maternelle à la Terminale avec des règles pédagogiques, matières, grilles tarifaires et tableaux de bord strictement adaptés à chaque cycle. Le Super Admin peut également verrouiller ou déverrouiller un cycle par école.",
        highlights: [
          'Primaire/Maternelle : enseignant titulaire unique, double barème (Note Obtenue + Perfectionnement) et évaluation par seuil.',
          'Secondaire : professeurs spécialistes, professeur principal, coefficients par série/niveau et moyennes pondérées.',
          'Filtrage automatique des classes, élèves, paiements, notes et bibliothèques selon l’espace actif.',
        ],
        roles: ['Administrateur', 'Direction', 'Censeur'],
        route: '/accueil, /accueil-primaire, /accueil-secondaire',
      },
      {
        id: 'dashboard-kpi',
        name: 'Tableaux de Bord & Indicateurs Clés (KPI)',
        summary: 'Vue synthétique en temps réel des effectifs, finances, alertes et taux de réussite.',
        description:
          "Les tableaux de bord général et par cycle centralisent les indicateurs décisionnels de l'année scolaire active : répartition garçons/filles, taux d'occupation des salles, recettes encaissées, restes à recouvrer, alertes urgentes et raccourcis opérationnels.",
        highlights: [
          'Graphiques interactifs (évolution des paiements, répartition par classe/sexe, performance globale).',
          'Changement instantané d’année scolaire active ou archivée.',
          'Interface responsive (PC, tablette, smartphone) et installable en PWA.',
        ],
        roles: ['Administrateur', 'Direction', 'Comptable'],
        route: '/tableau-de-bord',
      },
      {
        id: 'annees-scolaires',
        name: 'Multi-Années Scolaires & Archivage',
        summary: 'Gestion de l’année active, historique consultable et clôture sécurisée.',
        description:
          "Toutes les données (inscriptions, classes, notes, paiements, absences, distinctions) sont indexées par année scolaire afin de préserver intégralement l'historique et permettre des comparaisons d'une année sur l'autre.",
        highlights: [
          'Création, activation et archivage des années scolaires sans perte de données.',
          'Consultation des bulletins, reçus et palmarès des années précédentes.',
          'Isolation stricte entre années pour éviter les mélanges d’effectifs.',
        ],
        roles: ['Administrateur', 'Direction'],
        route: '/parametres',
      },
    ],
  },
  {
    id: 'pedagogie',
    number: '02',
    title: 'Classes, Élèves, Enseignants & Matières',
    subtitle: 'Socle académique complet pour structurer l’école de la maternelle à la terminale.',
    iconKey: 'students',
    accentHex: '#049ffb',
    features: [
      {
        id: 'classes',
        name: 'Gestion des Classes & Effectifs',
        summary: 'Paramétrage des niveaux, capacités, titulaires, professeurs principaux et tarifs.',
        description:
          "Créez et organisez toutes les divisions de l'établissement (CI à CM2, 6ème à Terminale, séries A/B/C/D, Maternelle). Chaque classe porte son plafond de conduite, ses frais de scolarité et inscription, ses tranches et ses responsables pédagogiques.",
        highlights: [
          'Affectation du titulaire (Primaire) ou du professeur principal (Secondaire).',
          'Configuration des échéanciers (tranches 1, 2 et 3 avec dates limites).',
          'Suivi instantané des effectifs inscrits, garçons/filles et abandons.',
        ],
        roles: ['Administrateur', 'Direction', 'Secrétariat'],
        route: '/classes',
      },
      {
        id: 'students',
        name: 'Dossiers Élèves, Inscriptions & Import Excel',
        summary: 'Fiche élève complète avec matricule automatique, photo, coordonnées parentales et import massif.',
        description:
          "Centralisez l'identité, l'historique scolaire, les contacts des parents/tuteurs, les pièces d'inscription et les arriérés éventuels. L'import Excel et l'import groupé de photos accélèrent considérablement la rentrée scolaire.",
        highlights: [
          'Génération automatique d’un matricule unique par élève.',
          'Import massif via fichier Excel (.xlsx/.csv) et association par lot des photos.',
          'Création et liaison automatique du compte parent à l’élève.',
        ],
        roles: ['Administrateur', 'Secrétariat', 'Direction'],
        route: '/eleves',
      },
      {
        id: 'promotions',
        name: 'Passages, Redoublements & Réinscriptions',
        summary: 'Décisions de fin d’année et transfert fluide des élèves vers la classe supérieure.',
        description:
          "Automatisez le passage de fin d'année scolaire : admission en classe supérieure, redoublement, transfert ou départ. Les historiques de l'année écoulée restent intacts.",
        highlights: [
          'Traitement individuel ou groupé par classe.',
          'Création automatique des inscriptions dans la nouvelle année scolaire.',
          'Conservation de la continuité des matricules et des arriérés.',
        ],
        roles: ['Administrateur', 'Direction', 'Censeur'],
        route: '/promotions',
      },
      {
        id: 'teachers',
        name: 'Corps Professoral & Collecte Enseignants',
        summary: 'Annuaire complet des enseignants, affectations par matière et formulaires publics de collecte.',
        description:
          "Gérez les fiches enseignants (spécialité, cycle, contact, ancienneté, rémunération, compte utilisateur) et simplifiez l'intégration grâce à un lien public sécurisé permettant aux enseignants de renseigner eux-mêmes leurs informations.",
        highlights: [
          'Affectation fine des enseignants aux classes et matières.',
          'Lien public de collecte (/formulaire-enseignant/:token) avec validation admin.',
          'Génération de fiches récapitulatives PDF des comptes enseignants.',
        ],
        roles: ['Administrateur', 'Direction', 'Censeur'],
        route: '/enseignants, /collecte-enseignants',
      },
      {
        id: 'subjects',
        name: 'Matières, Sous-Matières & Coefficients',
        summary: 'Catalogue structuré par cycle avec coefficients, catégories et discipline/conduite.',
        description:
          "Organisez les disciplines, sous-matières regroupées, catégories pédagogiques (Sciences, Lettres, Sciences Humaines…) et coefficients par classe. La note de Conduite est prise en charge nativement au secondaire.",
        highlights: [
          'Support des matières parent/enfant (moyenne agrégée automatiquement).',
          'Catalogue standard pré-rempli et personnalisable par établissement.',
          'Coefficients distincts par classe et gestion du plafond trimestriel de conduite.',
        ],
        roles: ['Administrateur', 'Direction', 'Censeur'],
        route: '/matieres',
      },
    ],
  },
  {
    id: 'notes-palmares',
    number: '03',
    title: 'Notes, Bulletins Officiels, Statistiques & Tableau d’Honneur',
    subtitle: 'Moteur d’évaluation précis, édition PDF certifiée et palmarès personnalisables.',
    iconKey: 'grades',
    accentHex: '#0f766e',
    features: [
      {
        id: 'grades-entry',
        name: 'Grille de Notes, Saisie Rapide & Import Excel',
        summary: 'Saisie fluide avec en-tête figé, colonne totale des moyennes coefficiées et calcul automatique.',
        description:
          "Enregistrez les notes par évaluation ou importez-les via Excel. L'en-tête des matières reste fixé au défilement vertical (comme la colonne des noms) pour éviter toute erreur de lecture. Une colonne Totale affiche immédiatement la somme des moyennes coefficiées.",
        highlights: [
          'Secondaire : I1..I4, MI, Dev1, Dev2, Moyenne, Moy. coefficiée, Total & Conduite.',
          'Primaire/Maternelle : Note Obtenue + Note de Perfectionnement et validation par seuil.',
          'Verrouillage de saisie par l’administration et workflow de demande de révision.',
        ],
        roles: ['Enseignant', 'Censeur', 'Direction', 'Administrateur'],
        route: '/notes',
      },
      {
        id: 'bulletins-pdf',
        name: 'Bulletins Officiels PDF & Aperçu Permanent',
        summary: 'Bulletins haute définition identiques côté école et côté parent, avec QR Code infalsifiable.',
        description:
          "Générez des bulletins individuels ou fusionnés par classe, personnalisables (ministère, tutelle, logo, drapeau, devise, cachet électronique, signature du chef d'établissement et du professeur principal). L'aperçu est autorisé même si certaines notes ne sont pas encore importées (affichage « - »).",
        highlights: [
          'Rendu officiel strictement identique entre l’espace école et l’espace parent.',
          'QR Code d’authentification vérifiable en ligne (/verifier-document).',
          'Mentions automatiques ou manuelles (Tableau d’Honneur, Félicitations, Encouragements).',
        ],
        roles: ['Administrateur', 'Direction', 'Censeur', 'Parent'],
        route: '/notes, /mon-enfant',
      },
      {
        id: 'stats-pdf',
        name: 'Statistiques Complètes & Export PDF par Matière',
        summary: 'Analyse de la réussite globale, par sexe, par tranche, par matière et par élève.',
        description:
          "La vue Statistiques génère des graphiques interactifs et un rapport PDF prêt à imprimer (texte en noir pur) incluant les indicateurs de classe, la répartition garçons/filles, la distribution des moyennes, la performance par matière (coef, évalués, moyenne, plus forte/plus faible, admis/échecs, taux), le Top 3 par matière et le détail de chaque élève.",
        highlights: [
          'Téléchargement PDF fiabilisé par Blob URL (compatible navigateurs et iframes).',
          'Sauts de page automatiques et protection contre les divisions par zéro.',
          'Export PDF dédié également disponible sur l’onglet des performances par élève.',
        ],
        roles: ['Administrateur', 'Direction', 'Censeur', 'Enseignant'],
        route: '/notes',
      },
      {
        id: 'honor-roll',
        name: 'Tableau d’Honneur, Félicitations & Palmarès',
        summary: 'Délivrance PDF/impression directe pour les Top 3 ou Top 5 par classe, promotion, cycle et matière.',
        description:
          "Accessible dans la rubrique Statistiques, ce module classe automatiquement les meilleurs élèves selon la moyenne (Secondaire) ou la moyenne et le seuil (Maternelle/Primaire), et propose 6 modèles graphiques professionnels de diplômes.",
        highlights: [
          'Personnalisation complète : trimestre/année, Top 3 ou Top 5, titre, citation, devise/slogan (sans monnaie).',
          'Double signataire configurable (ex : Chef d’Établissement + Censeur / Directeur des Études).',
          'Drapeau du pays en icône vectorielle ou image personnalisée + cachet électronique.',
          'Onglet Excellence par Matière avec palmarès PDF et diplômes individuels.',
        ],
        roles: ['Administrateur', 'Direction', 'Censeur'],
        route: '/notes (onglet Statistiques)',
      },
      {
        id: 'exams-space',
        name: 'Espace Examens Blancs & Banque d’Épreuves',
        summary: 'Organisation des sessions d’examen, numéros de table, saisie des notes et dépôt de sujets.',
        description:
          "Pilotez les examens blancs (CEP, BEPC, BAC…) depuis la création de la session jusqu'à la publication des résultats dans le compte parent. La banque d'épreuves centralise sujets, corrigés et validations pédagogiques du Censeur.",
        highlights: [
          'Attribution des candidats, numéros de table et saisie/import Excel des notes d’examen.',
          'Publication contrôlée des résultats et des bulletins d’examen téléchargeables.',
          'Circuit de dépôt enseignant, validation du Censeur et gestion des compositions.',
        ],
        roles: ['Censeur', 'Direction', 'Enseignant', 'Administrateur'],
        route: '/examens-primaire, /examens-secondaire, /epreuves, /epreuves-composition',
      },
    ],
  },
  {
    id: 'planning-vie-scolaire',
    number: '04',
    title: 'Emploi du Temps, Assiduité & Vie Scolaire',
    subtitle: 'Organisation hebdomadaire sans conflit, suivi de présence et gestion des infrastructures.',
    iconKey: 'timetable',
    accentHex: '#7c3aed',
    features: [
      {
        id: 'timetable',
        name: 'Emplois du Temps Interactifs',
        summary: 'Grille hebdomadaire du lundi au samedi avec fusion continue des créneaux et détection des conflits.',
        description:
          "Construisez facilement les emplois du temps de chaque classe avec détection immédiate des chevauchements d'enseignants ou de salles. Les enseignants, parents et élèves ne visualisent que leur planning autorisé.",
        highlights: [
          'Fusion verticale visuelle des cours de plusieurs heures consécutives.',
          'Workflow de demandes de modification d’emploi du temps par les enseignants.',
          'Exportation imprimable pour affichage dans les classes et la salle des professeurs.',
        ],
        roles: ['Administrateur', 'Censeur', 'Enseignant', 'Parent', 'Élève'],
        route: '/emploi-du-temps, /emploi-du-temps-requests',
      },
      {
        id: 'attendance',
        name: 'Assiduité, Absences & Retards (suivi_eleves)',
        summary: 'Pointage journalier des présences, justifications et remontée automatique au tableau de bord parent.',
        description:
          "Les responsables de classe ou surveillants enregistrent les présences, retards et absences justifiées ou non. Les indicateurs d'assiduité alimentent automatiquement le taux de présence et l'espace famille.",
        highlights: [
          'Statuts : présent, absent (justifié / injustifié), retard avec motif et remarque.',
          'Synthèse mensuelle par élève et par classe.',
          'Consultation directe dans le tableau de bord et l’espace parent.',
        ],
        roles: ['Surveillant', 'Direction', 'Enseignant', 'Parent'],
        route: '/alertes, /accueil',
      },
      {
        id: 'infrastructure',
        name: 'Bâtiments, Salles & Ressources Matérielles',
        summary: 'Inventaire physique du patrimoine scolaire et affectation des salles de cours.',
        description:
          "Recensez bâtiments, salles de classe, laboratoires, équipements informatiques, mobilier et matériel pédagogique afin d'optimiser la planification et le suivi de maintenance.",
        highlights: [
          'Suivi de la capacité et de l’état des salles.',
          'Inventaire détaillé des stocks, affectations et états du matériel.',
          'Lien direct avec la planification des emplois du temps et des compositions.',
        ],
        roles: ['Administrateur', 'Direction', 'Secrétariat'],
        route: '/batiments-salles, /ressources-materielles',
      },
      {
        id: 'cards-badges',
        name: 'Cartes Scolaires & Badges QR Sécurisés',
        summary: 'Édition automatique de badges professionnels (85,6 x 54 mm) avec QR code de vérification.',
        description:
          "Générez en un clic les cartes d'élèves et badges du personnel prêts à imprimer en planche A4 et à plastifier. Chaque badge porte un QR code unique vérifiable publiquement.",
        highlights: [
          'Personnalisation des couleurs, logo, photo, signature/cachet et validité.',
          'Impression haute résolution par élève ou par classe complète.',
          'Vérification instantanée d’authenticité via smartphone (/verifier-document).',
        ],
        roles: ['Administrateur', 'Secrétariat', 'Direction'],
        route: '/cartes-et-badges',
      },
    ],
  },
  {
    id: 'administration-rh',
    number: '05',
    title: 'Administration, Recrutement, Documents & Identité',
    subtitle: 'Numérisation complète du secrétariat, des campagnes d’inscription et de la marque école.',
    iconKey: 'overview',
    accentHex: '#334155',
    features: [
      {
        id: 'recruitment-enrollment',
        name: 'Recrutement & Inscriptions en Ligne',
        summary: 'Portails publics de candidature élève/enseignant avec suivi par code dossier.',
        description:
          "Publiez des campagnes d'inscription ou de recrutement accessibles via des liens dédiés. Les familles soumettent leurs dossiers et pièces justificatives en ligne et suivent l'état d'avancement en autonomie.",
        highlights: [
          'Pages publiques dédiées (/public/inscription/:token, /public/recrutement/:token).',
          'Suivi transparent de statut via code unique (/public/suivi-inscription).',
          'Intégration en 1 clic des dossiers approuvés dans la base élèves ou enseignants.',
        ],
        roles: ['Administrateur', 'Secrétariat', 'Direction'],
        route: '/recrutement-inscriptions',
      },
      {
        id: 'admin-staff',
        name: 'Personnel Administratif & Comptes Utilisateurs',
        summary: 'Gestion des membres de l’équipe (direction, censeur, secrétariat, comptable, surveillant) et permissions.',
        description:
          "Créez des comptes sécurisés avec attribution fine des droits d'accès par page (aucun accès, lecture seule, lecture/écriture). Les sessions actives peuvent être contrôlées et révoquées en temps réel.",
        highlights: [
          'Gestion des rôles RBAC stricts et contrôle des accès par module.',
          'Console de supervision des sessions actives (/admin/sessions-actives).',
          'Protection contre l’usurpation et traçabilité complète dans les journaux d’audit.',
        ],
        roles: ['Administrateur', 'Direction'],
        route: '/personnel-administratif, /admin/sessions-actives',
      },
      {
        id: 'doc-requests',
        name: 'Documents Administratifs & Demandes',
        summary: 'Circuit numérique de demande et génération PDF des documents officiels.',
        description:
          "Les parents, élèves et enseignants déposent leurs demandes (certificat de scolarité, attestation de fréquentation, attestation de travail, fiche de transfert…). L'administration traite, signe et met à disposition le PDF officiel avec QR code.",
        highlights: [
          'Modèles PDF prêts à imprimer aux couleurs et cachet de l’établissement.',
          'Notification en temps réel à chaque changement de statut (en attente, validé, refusé).',
          'Historique complet et vérification d’authenticité en ligne.',
        ],
        roles: ['Secrétariat', 'Direction', 'Administrateur', 'Parent', 'Enseignant'],
        route: '/documents-demandes, /documents-administratifs',
      },
      {
        id: 'school-identity',
        name: 'Info École, Cachet Électronique & En-têtes',
        summary: 'Identité complète de l’établissement répercutée sur tous les PDF officiels.',
        description:
          "Configurez le nom, le logo, la couleur primaire, la typographie, le pays, la devise, le barème/seuil de réussite, les moyens de paiement et le cachet électronique officiel de l'établissement.",
        highlights: [
          'Éditeur dédié de cachet électronique circulaire/rectangulaire (/ecole?tab=cachet).',
          'Personnalisation des en-têtes officiels des bulletins par cycle.',
          'Application automatique de la charte visuelle dans toute l’interface et les documents.',
        ],
        roles: ['Administrateur', 'Fondateur', 'Direction'],
        route: '/ecole',
      },
    ],
  },
  {
    id: 'finance',
    number: '06',
    title: 'Finances, Paiements en Ligne, Paie & Trésorerie',
    subtitle: 'Traçabilité financière intégrale, encaissement multicanal et reçus PDF certifiés.',
    iconKey: 'finance',
    accentHex: '#059669',
    features: [
      {
        id: 'tuition-payments',
        name: 'Paiements de Scolarité & Reçus PDF Traçables',
        summary: 'Suivi par élève et par tranche, règlement en ligne et compteur de téléchargement sur chaque reçu.',
        description:
          "Enregistrez les règlements (inscription, scolarité, tranches, arriérés) en espèces, chèque, virement ou en ligne. Chaque reçu PDF format A5 comporte un QR Code et la mention officielle du nombre de téléchargements effectués pour le même paiement.",
        highlights: [
          'Paiement en ligne parent via FedaPay, KKiaPay et MoMo Pay (si activés par l’école).',
          'Calcul instantané des soldes restants par tranche et des arriérés.',
          'Reçus PDF numérotés affichant le compteur officiel de téléchargements (sécurité anti-fraude).',
        ],
        roles: ['Comptable', 'Administrateur', 'Direction', 'Parent'],
        route: '/paiements, /mon-enfant?tab=payments',
      },
      {
        id: 'payroll',
        name: 'Salaires & Paie des Enseignants',
        summary: 'Suivi mensuel des rémunérations, primes, retenues et historiques de versement.',
        description:
          "Pilotez les salaires du corps enseignant et du personnel administratif : définition du barème mensuel ou horaire, génération des paiements mensuels, suivi des soldes payés/dus et impression des justificatifs.",
        highlights: [
          'Vue claire des enseignants payés et des restes à régler par mois.',
          'Historique consolidé relié directement à la trésorerie générale.',
          'Exports et pièces comptables exploitables pour le contrôle financier.',
        ],
        roles: ['Comptable', 'Administrateur', 'Fondateur'],
        route: '/salaires-enseignants',
      },
      {
        id: 'treasury',
        name: 'Trésorerie, Entrées/Sorties & Rapports Financiers',
        summary: 'Tableau de bord financier complet consolidant recettes, dépenses et solde net.',
        description:
          "Suivez en temps réel la santé financière par cycle (Primaire, Secondaire) ou au global : catégories de dépenses, recettes annexes, soldes de caisse, graphiques d'évolution et exports pour les assemblées et bilans.",
        highlights: [
          'Distinction nette des flux par cycle et par nature (scolarité, salaires, charges, investissements).',
          'Calcul automatique du taux de recouvrement et du résultat net.',
          'Rapports financiers filtrables par période et exportables.',
        ],
        roles: ['Comptable', 'Administrateur', 'Fondateur', 'Direction'],
        route: '/finances',
      },
    ],
  },
  {
    id: 'espace-parent',
    number: '07',
    title: 'Espace Parent / Famille & Portail Élève',
    subtitle: 'Transparence totale, résultats authentiques et services dématérialisés aux familles.',
    iconKey: 'parent',
    accentHex: '#0d9488',
    features: [
      {
        id: 'parent-dashboard',
        name: 'Tableau de Bord Parental Multi-Enfants',
        summary: 'Un seul compte parent pour suivre tous ses enfants inscrits avec données réelles synchronisées.',
        description:
          "Dès la connexion, le parent visualise un résumé fidèle de chaque enfant : classe, matricule, vraies moyennes trimestrielles et rangs sans recalcul altérant les données de l'école, statut financier, assiduité et dernières notes publiées.",
        highlights: [
          'Sélecteur multi-enfants clair en haut de la page d’accueil parent.',
          'Liaison fiable par identifiant élève, email ou téléphone parent (avec diagnostic clair en cas d’erreur).',
          'Navigation latérale fluide vers chaque onglet (Notes, Dossier, Examens, Scolarité).',
        ],
        roles: ['Parent'],
        route: '/accueil, /mon-enfant',
      },
      {
        id: 'parent-dossier',
        name: 'Dossier de mon Enfant, Certificat & Tableau d’Honneur',
        summary: 'Consultation des pièces d’inscription, demande de certificat et téléchargement des distinctions.',
        description:
          "L'onglet « Dossier de mon enfant » regroupe les pièces fournies à l'inscription, la liste des pièces demandées par l'établissement, le bouton de demande de certificat de scolarité ainsi que les tableaux d'honneur / félicitations obtenus par l'élève.",
        highlights: [
          'Suivi en temps réel de l’avancement des demandes de documents.',
          'Téléchargement direct du certificat ou du tableau d’honneur PDF dès que l’élève y est qualifié.',
          'Bulletin PDF officiel strictement conforme à celui édité par l’administration.',
        ],
        roles: ['Parent'],
        route: '/mon-enfant?tab=dossier',
      },
      {
        id: 'parent-pay',
        name: 'Paiement en Ligne & Reçus dans l’Espace Famille',
        summary: 'Règlement sécurisé de la scolarité sans se déplacer et historique des reçus certifiés.',
        description:
          "Si l'école a configuré et activé FedaPay, KKiaPay ou MoMo Pay, le parent peut régler tout ou partie des frais directement en ligne et télécharger immédiatement ses reçus PDF portant la mention du nombre de téléchargements.",
        highlights: [
          'Affichage dynamique des seuls moyens de paiement actifs pour l’école.',
          'Mise à jour instantanée du reste à payer après validation du règlement.',
          'Accès permanent aux reçus téléchargeables depuis l’accueil ou l’onglet Scolarité.',
        ],
        roles: ['Parent'],
        route: '/mon-enfant?tab=payments',
      },
    ],
  },
  {
    id: 'communication-ressources',
    number: '08',
    title: 'Bibliothèques, Messagerie, SMS & Alertes',
    subtitle: 'Diffusion rapide de la connaissance et communication directe école-familles.',
    iconKey: 'communication',
    accentHex: '#2563eb',
    features: [
      {
        id: 'digital-lib',
        name: 'Bibliothèque Numérique',
        summary: 'Plateforme documentaire classée par cycle, niveau et catégorie pédagogique.',
        description:
          "Partagez des manuels scolaires PDF, fiches de préparation, résumés de cours, exercices corrigés et livres de lecture accessibles aux enseignants et élèves selon leur cycle.",
        highlights: [
          'Filtrage rapide par cycle, niveau, matière et type de ressource.',
          'Téléchargement et prévisualisation directe.',
          'Alimentation continue par les enseignants et l’administration.',
        ],
        roles: ['Administrateur', 'Enseignant', 'Élève'],
        route: '/bibliotheque',
      },
      {
        id: 'physical-lib',
        name: 'Bibliothèque Scolaire (Ouvrages Physiques)',
        summary: 'Inventaire des livres papier, gestion des prêts/retours et relances.',
        description:
          "Digitalisez votre centre de documentation : suivi des stocks disponibles, emprunts par élève ou enseignant, dates de retour attendues et historique des ouvrages.",
        highlights: [
          'Suivi des quantités totales, empruntées et disponibles.',
          'Gestion des retards et rappels automatisés.',
          'Classement par cycle (Primaire / Secondaire) et discipline.',
        ],
        roles: ['Administrateur', 'Secrétariat', 'Enseignant'],
        route: '/bibliotheque-physique',
      },
      {
        id: 'messaging-alerts',
        name: 'Messagerie Interne, SMS, WhatsApp & Alertes',
        summary: 'Canaux directs entre l’administration, les enseignants, les parents et les élèves.',
        description:
          "Diffusez des communiqués ciblés (par classe, cycle ou rôle), envoyez des notifications internes, SMS ou WhatsApp pour les réunions, absences, échéances de scolarité ou publications de bulletins.",
        highlights: [
          'Notifications temps réel avec badges non-lus dans le menu latéral.',
          'Centre d’alertes et d’annonces officielles (/alertes).',
          'Passerelles email (SMTP), SMS et WhatsApp configurables et testables.',
        ],
        roles: ['Tous les rôles autorisés'],
        route: '/messagerie, /alertes',
      },
    ],
  },
  {
    id: 'integrations-ia',
    number: '09',
    title: 'Google Workspace, IA Intégrée & Sécurité',
    subtitle: 'Productivité collaborative, assistance intelligente et protection des données.',
    iconKey: 'integrations',
    accentHex: '#d97706',
    features: [
      {
        id: 'google-workspace',
        name: 'Suite Google Workspace & Gmail',
        summary: 'Connexion directe à Calendar, Tasks, Docs, Sheets et Gmail depuis l’application.',
        description:
          "Centralisez le travail collaboratif de l'équipe administrative et pédagogique grâce à l'intégration Google Workspace permettant de planifier réunions et tâches, rédiger rapports et tableurs, et consulter la messagerie professionnelle.",
        highlights: [
          'Onglets intégrés : Agenda, Tâches, Docs, Sheets et Boîte Gmail.',
          'Indicateur visuel d’activation dans le menu latéral.',
          'Liaison sécurisée par établissement.',
        ],
        roles: ['Administrateur', 'Direction', 'Enseignant'],
        route: '/workspace, /gmail',
      },
      {
        id: 'ai-features',
        name: 'Assistant IA MégafixaBot & Laboratoire IA',
        summary: 'Accompagnement intelligent 7j/7 et outils d’aide pédagogique/analyse.',
        description:
          "MégafixaBot accompagne les utilisateurs sur l'usage de la plateforme et sur les données autorisées de leur établissement. Le Laboratoire IA offre des capacités avancées d'aide à la rédaction, d'analyse et de préparation pédagogique.",
        highlights: [
          'Widget flottant accessible depuis le menu latéral selon le plan d’abonnement.',
          'Propulsé côté serveur par Gemini (aucune clé exposée côté navigateur).',
          'Fallback contextuel intégré en cas de coupure réseau ou de mode hors-ligne.',
        ],
        roles: ['Selon formule d’abonnement'],
        route: '/lab-ia',
      },
      {
        id: 'security-audit',
        name: 'Sécurité, Journaux d’Audit & Vérification QR',
        summary: 'Traçabilité complète des actions sensibles, sessions sécurisées et sauvegardes.',
        description:
          "Chaque opération critique (modifications de notes, paiements, suppression, réinitialisation de mot de passe, connexions) est journalisée. Les documents officiels disposent d'un portail public de vérification d'authenticité par QR code.",
        highlights: [
          'Authentification JWT avec gestion des sessions actives et expiration d’inactivité.',
          'Sauvegardes locales/cloud et réconciliation sécurisée des données.',
          'Portail public de contrôle documentaire (/verifier-document).',
        ],
        roles: ['Administrateur', 'Super Admin'],
        route: '/audit-logs, /verifier-document',
      },
    ],
  },
  {
    id: 'super-admin',
    number: '10',
    title: 'Console Super Admin SaaS (Exclusif)',
    subtitle: 'Pilotage centralisé des écoles clientes, revenus, licences, sécurité et outils IA internes.',
    iconKey: 'superadmin',
    accentHex: '#172554',
    features: [
      {
        id: 'sa-schools-users',
        name: 'Gestion des Écoles Clientes, Demandes & Utilisateurs',
        summary: 'Cycle de vie complet des établissements SaaS et supervision multi-comptes.',
        description:
          "Approuvez ou rejetez les demandes de création d'école, créez manuellement des établissements avec mots de passe sécurisés, gérez la réinitialisation des accès, restaurez des écoles archivées et contrôlez les utilisateurs actifs/inactifs.",
        highlights: [
          'Notifications temps réel à chaque nouvelle demande d’adhésion ou paiement.',
          'Support d’assistance contrôlé et traçable.',
          'Verrouillage/déverrouillage indépendant des cycles Primaire et Secondaire.',
        ],
        roles: ['Super Admin'],
        route: '/super-admin/clients, /super-admin/users',
      },
      {
        id: 'sa-plans-billing',
        name: 'Offres, Tarifs, Matrice de Fonctionnalités & Licences',
        summary: 'Monétisation SaaS flexible avec clés d’activation et activation granulaire par module.',
        description:
          "Définissez les formules (Essai, Standard, Premium, Excellence…), les plafonds d'élèves/personnel, les modules inclus via la matrice produit, les coupons promo, les abonnements actifs et la génération/renvoi de licences.",
        highlights: [
          'Génération et renvoi automatisé de clés de licence.',
          'Journal des transactions, paiements SaaS et analytique (acquisition, rétention, churn).',
          'Catalogue comparatif prêt à présenter aux prospects.',
        ],
        roles: ['Super Admin'],
        route: '/super-admin/plans, /super-admin/subscriptions, /super-admin/product',
      },
      {
        id: 'sa-manual-and-prompts',
        name: 'Manuel de Présentation PDF & Générateur de Prompts IA',
        summary: 'Outils exclusifs Super Admin pour documenter, présenter et piloter l’application avec l’IA.',
        description:
          "Ce manuel complet est réservé exclusivement au Super Admin et exportable en PDF haute qualité prêt à l'impression ou au partage commercial. Le Générateur de Prompts IA permet de produire instantanément des prompts experts contextualisés sur n'importe quel module de MégafixaEduc Pro (développement, support, marketing, documentation, audit, correction de bug).",
        highlights: [
          'Accès strictement protégé par le rôle super_admin côté frontend et backend.',
          'Export PDF professionnel avec couverture, sommaire, pagination et texte noir optimal à l’impression.',
          'Génération de prompts IA structurés avec variantes, variables, conseils d’utilisation et historique local.',
        ],
        roles: ['Super Admin uniquement'],
        route: '/super-admin/manuel, /super-admin/prompt-ia',
      },
    ],
  },
];

export const APP_MANUAL_FEATURES_COUNT = APP_MANUAL_CHAPTERS.reduce(
  (sum, ch) => sum + ch.features.length,
  0
);
