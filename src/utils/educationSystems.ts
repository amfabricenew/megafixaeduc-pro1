export type EducationPeriodType = 'trimestre' | 'semestre' | 'etape' | 'term';

export interface EducationMention {
  min: number;
  label: string;
}

export interface CountryEducationProfile {
  code: string;
  country: string;
  aliases: string[];
  republicLabel: string;
  flagEmoji: string;
  flagUrl: string;
  systemName: string;
  ministry: string;
  currency: string;
  timezone: string;
  phonePrefix: string;
  defaultLanguage: 'fr' | 'en';
  gradingScale: 20 | 100;
  passingScore: number;
  periodType: EducationPeriodType;
  periodCount: 2 | 3;
  periodLabels: string[];
  periodShortLabels: string[];
  cycles: {
    maternelle: string[];
    primaire: string[];
    college: string[];
    lycee: string[];
  };
  exams: string[];
  academicYearStartMonth: number;
  sampleCity: string;
  mentions: EducationMention[];
  defaultEvalColumns: {
    primaire: string[];
    secondaire: string[];
  };
  summary: string;
}

const FR_MENTIONS_20: EducationMention[] = [
  { min: 16, label: 'Très Bien' },
  { min: 14, label: 'Bien' },
  { min: 12, label: 'Assez Bien' },
  { min: 10, label: 'Passable' },
  { min: 5, label: 'Insuffisant' },
  { min: 0, label: 'Très insuffisant' },
];

const FR_MENTIONS_100: EducationMention[] = [
  { min: 85, label: 'Excellent' },
  { min: 75, label: 'Très Bien' },
  { min: 65, label: 'Bien' },
  { min: 50, label: 'Passable' },
  { min: 25, label: 'Insuffisant' },
  { min: 0, label: 'Très insuffisant' },
];

const EN_MENTIONS_100: EducationMention[] = [
  { min: 80, label: 'A (Distinction)' },
  { min: 70, label: 'B (Very Good)' },
  { min: 60, label: 'C (Credit)' },
  { min: 50, label: 'D (Pass)' },
  { min: 0, label: 'F (Fail)' },
];

const flagFor = (code: string) => `https://flagcdn.com/w80/${code.toLowerCase()}.png`;

export const EDUCATION_SYSTEMS: CountryEducationProfile[] = [
  {
    code: 'BJ',
    country: 'Bénin',
    aliases: ['benin', 'république du bénin', 'republique du benin', 'bj'],
    republicLabel: 'RÉPUBLIQUE DU BÉNIN',
    flagEmoji: '🇧🇯',
    flagUrl: flagFor('bj'),
    systemName: 'Système éducatif béninois (APC)',
    ministry: 'MEMP / MESTFP',
    currency: 'FCFA',
    timezone: 'Africa/Porto-Novo',
    phonePrefix: '+229',
    defaultLanguage: 'fr',
    gradingScale: 20,
    passingScore: 10,
    periodType: 'trimestre',
    periodCount: 3,
    periodLabels: ['1er Trimestre', '2e Trimestre', '3e Trimestre'],
    periodShortLabels: ['T1', 'T2', 'T3'],
    cycles: {
      maternelle: ['Maternelle 1', 'Maternelle 2'],
      primaire: ['CI', 'CP', 'CE1', 'CE2', 'CM1', 'CM2'],
      college: ['6e', '5e', '4e', '3e'],
      lycee: ['2nde', '1re', 'Terminale'],
    },
    exams: ['CEP', 'BEPC', 'BAC'],
    academicYearStartMonth: 9,
    sampleCity: 'Cotonou',
    mentions: FR_MENTIONS_20,
    defaultEvalColumns: {
      primaire: ['EvalFormative', 'EvalSommative1', 'EvalSommative2'],
      secondaire: ['EvalFormative', 'EvalSommative1', 'I1', 'I2', 'Dev1', 'Composition'],
    },
    summary: '3 Trimestres · Notation /20 · CEP, BEPC, BAC · FCFA',
  },
  {
    code: 'TG',
    country: 'Togo',
    aliases: ['togo', 'république togolaise', 'republique togolaise', 'tg'],
    republicLabel: 'RÉPUBLIQUE TOGOLAISE',
    flagEmoji: '🇹🇬',
    flagUrl: flagFor('tg'),
    systemName: 'Système éducatif togolais',
    ministry: 'MEPST',
    currency: 'FCFA',
    timezone: 'Africa/Lome',
    phonePrefix: '+228',
    defaultLanguage: 'fr',
    gradingScale: 20,
    passingScore: 10,
    periodType: 'trimestre',
    periodCount: 3,
    periodLabels: ['1er Trimestre', '2e Trimestre', '3e Trimestre'],
    periodShortLabels: ['T1', 'T2', 'T3'],
    cycles: {
      maternelle: ['Petite Section', 'Moyenne Section', 'Grande Section'],
      primaire: ['CP1', 'CP2', 'CE1', 'CE2', 'CM1', 'CM2'],
      college: ['6e', '5e', '4e', '3e'],
      lycee: ['2nde', '1re', 'Terminale'],
    },
    exams: ['CEPD', 'BEPC', 'BAC I', 'BAC II'],
    academicYearStartMonth: 9,
    sampleCity: 'Lomé',
    mentions: FR_MENTIONS_20,
    defaultEvalColumns: {
      primaire: ['EvalFormative', 'EvalSommative1', 'EvalSommative2'],
      secondaire: ['EvalFormative', 'EvalSommative1', 'I1', 'I2', 'Dev1', 'Composition'],
    },
    summary: '3 Trimestres · Notation /20 · CEPD, BEPC, BAC I & II · FCFA',
  },
  {
    code: 'CI',
    country: "Côte d'Ivoire",
    aliases: ['cote divoire', "cote d'ivoire", 'côte d’ivoire', 'ivory coast', 'ci'],
    republicLabel: "RÉPUBLIQUE DE CÔTE D'IVOIRE",
    flagEmoji: '🇨🇮',
    flagUrl: flagFor('ci'),
    systemName: 'Système éducatif ivoirien (APC)',
    ministry: 'MENA',
    currency: 'FCFA',
    timezone: 'Africa/Abidjan',
    phonePrefix: '+225',
    defaultLanguage: 'fr',
    gradingScale: 20,
    passingScore: 10,
    periodType: 'trimestre',
    periodCount: 3,
    periodLabels: ['1er Trimestre', '2e Trimestre', '3e Trimestre'],
    periodShortLabels: ['T1', 'T2', 'T3'],
    cycles: {
      maternelle: ['Petite Section', 'Moyenne Section', 'Grande Section'],
      primaire: ['CP1', 'CP2', 'CE1', 'CE2', 'CM1', 'CM2'],
      college: ['6e', '5e', '4e', '3e'],
      lycee: ['2nde', '1re', 'Terminale'],
    },
    exams: ['CEPE', 'BEPC', 'BAC'],
    academicYearStartMonth: 9,
    sampleCity: 'Abidjan',
    mentions: FR_MENTIONS_20,
    defaultEvalColumns: {
      primaire: ['EvalFormative', 'EvalSommative1', 'EvalSommative2'],
      secondaire: ['EvalFormative', 'EvalSommative1', 'I1', 'I2', 'Dev1', 'Composition'],
    },
    summary: '3 Trimestres · Notation /20 · CEPE, BEPC, BAC · FCFA',
  },
  {
    code: 'SN',
    country: 'Sénégal',
    aliases: ['senegal', 'sénégal', 'sn'],
    republicLabel: 'RÉPUBLIQUE DU SÉNÉGAL',
    flagEmoji: '🇸🇳',
    flagUrl: flagFor('sn'),
    systemName: 'Système éducatif sénégalais',
    ministry: 'MEN Sénégal',
    currency: 'FCFA',
    timezone: 'Africa/Dakar',
    phonePrefix: '+221',
    defaultLanguage: 'fr',
    gradingScale: 20,
    passingScore: 10,
    periodType: 'semestre',
    periodCount: 2,
    periodLabels: ['1er Semestre', '2e Semestre'],
    periodShortLabels: ['S1', 'S2'],
    cycles: {
      maternelle: ['Petite Section', 'Moyenne Section', 'Grande Section'],
      primaire: ['CI', 'CP', 'CE1', 'CE2', 'CM1', 'CM2'],
      college: ['6e', '5e', '4e', '3e'],
      lycee: ['2nde', '1re', 'Terminale'],
    },
    exams: ['CFEE', 'BFEM', 'BAC'],
    academicYearStartMonth: 10,
    sampleCity: 'Dakar',
    mentions: FR_MENTIONS_20,
    defaultEvalColumns: {
      primaire: ['EvalFormative', 'EvalSommative1', 'EvalSommative2'],
      secondaire: ['EvalFormative', 'I1', 'I2', 'Dev1', 'Composition'],
    },
    summary: '2 Semestres · Notation /20 · CFEE, BFEM, BAC · FCFA',
  },
  {
    code: 'CM',
    country: 'Cameroun',
    aliases: ['cameroun', 'cameroon', 'cm'],
    republicLabel: 'RÉPUBLIQUE DU CAMEROUN',
    flagEmoji: '🇨🇲',
    flagUrl: flagFor('cm'),
    systemName: 'Système éducatif camerounais',
    ministry: 'MINEDUB / MINESEC',
    currency: 'FCFA',
    timezone: 'Africa/Douala',
    phonePrefix: '+237',
    defaultLanguage: 'fr',
    gradingScale: 20,
    passingScore: 10,
    periodType: 'trimestre',
    periodCount: 3,
    periodLabels: ['1er Trimestre', '2e Trimestre', '3e Trimestre'],
    periodShortLabels: ['T1', 'T2', 'T3'],
    cycles: {
      maternelle: ['Petite Section', 'Moyenne Section', 'Grande Section'],
      primaire: ['SIL', 'CP', 'CE1', 'CE2', 'CM1', 'CM2'],
      college: ['6e', '5e', '4e', '3e'],
      lycee: ['2nde', '1re', 'Terminale'],
    },
    exams: ['CEP', 'BEPC', 'Probatoire', 'BAC'],
    academicYearStartMonth: 9,
    sampleCity: 'Yaoundé',
    mentions: FR_MENTIONS_20,
    defaultEvalColumns: {
      primaire: ['EvalFormative', 'EvalSommative1', 'EvalSommative2'],
      secondaire: ['EvalFormative', 'I1', 'Dev1', 'Composition'],
    },
    summary: '3 Trimestres · Notation /20 · CEP, BEPC, Probatoire, BAC · FCFA',
  },
  {
    code: 'BF',
    country: 'Burkina Faso',
    aliases: ['burkina faso', 'burkina', 'bf'],
    republicLabel: 'BURKINA FASO',
    flagEmoji: '🇧🇫',
    flagUrl: flagFor('bf'),
    systemName: 'Système éducatif burkinabè',
    ministry: 'MENAPLN',
    currency: 'FCFA',
    timezone: 'Africa/Ouagadougou',
    phonePrefix: '+226',
    defaultLanguage: 'fr',
    gradingScale: 20,
    passingScore: 10,
    periodType: 'trimestre',
    periodCount: 3,
    periodLabels: ['1er Trimestre', '2e Trimestre', '3e Trimestre'],
    periodShortLabels: ['T1', 'T2', 'T3'],
    cycles: {
      maternelle: ['Petite Section', 'Moyenne Section', 'Grande Section'],
      primaire: ['CP1', 'CP2', 'CE1', 'CE2', 'CM1', 'CM2'],
      college: ['6e', '5e', '4e', '3e'],
      lycee: ['2nde', '1re', 'Terminale'],
    },
    exams: ['CEP', 'BEPC', 'BAC'],
    academicYearStartMonth: 10,
    sampleCity: 'Ouagadougou',
    mentions: FR_MENTIONS_20,
    defaultEvalColumns: {
      primaire: ['EvalFormative', 'EvalSommative1', 'EvalSommative2'],
      secondaire: ['EvalFormative', 'I1', 'I2', 'Dev1', 'Composition'],
    },
    summary: '3 Trimestres · Notation /20 · CEP, BEPC, BAC · FCFA',
  },
  {
    code: 'ML',
    country: 'Mali',
    aliases: ['mali', 'ml'],
    republicLabel: 'RÉPUBLIQUE DU MALI',
    flagEmoji: '🇲🇱',
    flagUrl: flagFor('ml'),
    systemName: 'Système éducatif malien',
    ministry: 'MEN Mali',
    currency: 'FCFA',
    timezone: 'Africa/Bamako',
    phonePrefix: '+223',
    defaultLanguage: 'fr',
    gradingScale: 20,
    passingScore: 10,
    periodType: 'trimestre',
    periodCount: 3,
    periodLabels: ['1er Trimestre', '2e Trimestre', '3e Trimestre'],
    periodShortLabels: ['T1', 'T2', 'T3'],
    cycles: {
      maternelle: ['Petite Section', 'Moyenne Section', 'Grande Section'],
      primaire: ['1re Année', '2e Année', '3e Année', '4e Année', '5e Année', '6e Année'],
      college: ['7e Année', '8e Année', '9e Année'],
      lycee: ['10e Année', '11e Année', '12e Année (Tle)'],
    },
    exams: ['CFEP', 'DEF', 'BAC'],
    academicYearStartMonth: 10,
    sampleCity: 'Bamako',
    mentions: FR_MENTIONS_20,
    defaultEvalColumns: {
      primaire: ['EvalFormative', 'EvalSommative1', 'EvalSommative2'],
      secondaire: ['EvalFormative', 'I1', 'Dev1', 'Composition'],
    },
    summary: '3 Trimestres · Notation /20 · DEF, BAC · FCFA',
  },
  {
    code: 'NE',
    country: 'Niger',
    aliases: ['niger', 'ne'],
    republicLabel: 'RÉPUBLIQUE DU NIGER',
    flagEmoji: '🇳🇪',
    flagUrl: flagFor('ne'),
    systemName: 'Système éducatif nigérien',
    ministry: 'MEN Niger',
    currency: 'FCFA',
    timezone: 'Africa/Niamey',
    phonePrefix: '+227',
    defaultLanguage: 'fr',
    gradingScale: 20,
    passingScore: 10,
    periodType: 'trimestre',
    periodCount: 3,
    periodLabels: ['1er Trimestre', '2e Trimestre', '3e Trimestre'],
    periodShortLabels: ['T1', 'T2', 'T3'],
    cycles: {
      maternelle: ['Petite Section', 'Moyenne Section', 'Grande Section'],
      primaire: ['CI', 'CP', 'CE1', 'CE2', 'CM1', 'CM2'],
      college: ['6e', '5e', '4e', '3e'],
      lycee: ['2nde', '1re', 'Terminale'],
    },
    exams: ['CFEPD', 'BEPC', 'BAC'],
    academicYearStartMonth: 10,
    sampleCity: 'Niamey',
    mentions: FR_MENTIONS_20,
    defaultEvalColumns: {
      primaire: ['EvalFormative', 'EvalSommative1', 'EvalSommative2'],
      secondaire: ['EvalFormative', 'I1', 'Dev1', 'Composition'],
    },
    summary: '3 Trimestres · Notation /20 · CFEPD, BEPC, BAC · FCFA',
  },
  {
    code: 'GN',
    country: 'Guinée',
    aliases: ['guinee', 'guinée', 'guinea', 'gn'],
    republicLabel: 'RÉPUBLIQUE DE GUINÉE',
    flagEmoji: '🇬🇳',
    flagUrl: flagFor('gn'),
    systemName: 'Système éducatif guinéen',
    ministry: 'MEPU-A',
    currency: 'GNF',
    timezone: 'Africa/Conakry',
    phonePrefix: '+224',
    defaultLanguage: 'fr',
    gradingScale: 20,
    passingScore: 10,
    periodType: 'trimestre',
    periodCount: 3,
    periodLabels: ['1er Trimestre', '2e Trimestre', '3e Trimestre'],
    periodShortLabels: ['T1', 'T2', 'T3'],
    cycles: {
      maternelle: ['Petite Section', 'Moyenne Section', 'Grande Section'],
      primaire: ['1re Année', '2e Année', '3e Année', '4e Année', '5e Année', '6e Année'],
      college: ['7e Année', '8e Année', '9e Année', '10e Année'],
      lycee: ['11e Année', '12e Année', 'Terminale'],
    },
    exams: ['CEE', 'BEPC', 'BAC'],
    academicYearStartMonth: 10,
    sampleCity: 'Conakry',
    mentions: FR_MENTIONS_20,
    defaultEvalColumns: {
      primaire: ['EvalFormative', 'EvalSommative1', 'EvalSommative2'],
      secondaire: ['EvalFormative', 'I1', 'Dev1', 'Composition'],
    },
    summary: '3 Trimestres · Notation /20 · CEE, BEPC, BAC · GNF',
  },
  {
    code: 'GA',
    country: 'Gabon',
    aliases: ['gabon', 'ga'],
    republicLabel: 'RÉPUBLIQUE GABONAISE',
    flagEmoji: '🇬🇦',
    flagUrl: flagFor('ga'),
    systemName: 'Système éducatif gabonais',
    ministry: 'MEN Gabon',
    currency: 'FCFA',
    timezone: 'Africa/Libreville',
    phonePrefix: '+241',
    defaultLanguage: 'fr',
    gradingScale: 20,
    passingScore: 10,
    periodType: 'trimestre',
    periodCount: 3,
    periodLabels: ['1er Trimestre', '2e Trimestre', '3e Trimestre'],
    periodShortLabels: ['T1', 'T2', 'T3'],
    cycles: {
      maternelle: ['3 ans', '4 ans', '5 ans'],
      primaire: ['1re Année', '2e Année', '3e Année', '4e Année', '5e Année'],
      college: ['6e', '5e', '4e', '3e'],
      lycee: ['2nde', '1re', 'Terminale'],
    },
    exams: ['CEP', 'BEPC', 'BAC'],
    academicYearStartMonth: 9,
    sampleCity: 'Libreville',
    mentions: FR_MENTIONS_20,
    defaultEvalColumns: {
      primaire: ['EvalFormative', 'EvalSommative1', 'EvalSommative2'],
      secondaire: ['EvalFormative', 'I1', 'Dev1', 'Composition'],
    },
    summary: '3 Trimestres · Notation /20 · CEP, BEPC, BAC · FCFA',
  },
  {
    code: 'CG',
    country: 'Congo',
    aliases: ['congo', 'congo-brazzaville', 'republique du congo', 'cg'],
    republicLabel: 'RÉPUBLIQUE DU CONGO',
    flagEmoji: '🇨🇬',
    flagUrl: flagFor('cg'),
    systemName: 'Système éducatif congolais',
    ministry: 'MEPPSA',
    currency: 'FCFA',
    timezone: 'Africa/Brazzaville',
    phonePrefix: '+242',
    defaultLanguage: 'fr',
    gradingScale: 20,
    passingScore: 10,
    periodType: 'trimestre',
    periodCount: 3,
    periodLabels: ['1er Trimestre', '2e Trimestre', '3e Trimestre'],
    periodShortLabels: ['T1', 'T2', 'T3'],
    cycles: {
      maternelle: ['Petite Section', 'Moyenne Section', 'Grande Section'],
      primaire: ['CP1', 'CP2', 'CE1', 'CE2', 'CM1', 'CM2'],
      college: ['6e', '5e', '4e', '3e'],
      lycee: ['2nde', '1re', 'Terminale'],
    },
    exams: ['CEPE', 'BEPC', 'BAC'],
    academicYearStartMonth: 10,
    sampleCity: 'Brazzaville',
    mentions: FR_MENTIONS_20,
    defaultEvalColumns: {
      primaire: ['EvalFormative', 'EvalSommative1', 'EvalSommative2'],
      secondaire: ['EvalFormative', 'I1', 'Dev1', 'Composition'],
    },
    summary: '3 Trimestres · Notation /20 · CEPE, BEPC, BAC · FCFA',
  },
  {
    code: 'CD',
    country: 'RDC',
    aliases: ['rdc', 'drc', 'congo-kinshasa', 'republique democratique du congo', 'république démocratique du congo', 'cd'],
    republicLabel: 'RÉPUBLIQUE DÉMOCRATIQUE DU CONGO',
    flagEmoji: '🇨🇩',
    flagUrl: flagFor('cd'),
    systemName: 'Système éducatif congolais (RDC)',
    ministry: 'EPST / MIN-EDUC',
    currency: 'CDF',
    timezone: 'Africa/Kinshasa',
    phonePrefix: '+243',
    defaultLanguage: 'fr',
    gradingScale: 20,
    passingScore: 10,
    periodType: 'semestre',
    periodCount: 2,
    periodLabels: ['1er Semestre', '2e Semestre'],
    periodShortLabels: ['S1', 'S2'],
    cycles: {
      maternelle: ['1re Maternelle', '2e Maternelle', '3e Maternelle'],
      primaire: ['1re Primaire', '2e Primaire', '3e Primaire', '4e Primaire', '5e Primaire', '6e Primaire'],
      college: ['7e EB', '8e EB'],
      lycee: ['1re Humanités', '2e Humanités', '3e Humanités', '4e Humanités'],
    },
    exams: ['ENAFEP', 'TENASOSP', 'EXETAT'],
    academicYearStartMonth: 9,
    sampleCity: 'Kinshasa',
    mentions: FR_MENTIONS_20,
    defaultEvalColumns: {
      primaire: ['EvalFormative', 'EvalSommative1', 'EvalSommative2'],
      secondaire: ['I1', 'I2', 'Dev1', 'Composition'],
    },
    summary: '2 Semestres · Notation /20 · ENAFEP, TENASOSP, EXETAT · CDF',
  },
  {
    code: 'MG',
    country: 'Madagascar',
    aliases: ['madagascar', 'mg'],
    republicLabel: 'RÉPUBLIQUE DE MADAGASCAR',
    flagEmoji: '🇲🇬',
    flagUrl: flagFor('mg'),
    systemName: 'Système éducatif malgache',
    ministry: 'MEN Madagascar',
    currency: 'MGA',
    timezone: 'Indian/Antananarivo',
    phonePrefix: '+261',
    defaultLanguage: 'fr',
    gradingScale: 20,
    passingScore: 10,
    periodType: 'trimestre',
    periodCount: 3,
    periodLabels: ['1er Trimestre', '2e Trimestre', '3e Trimestre'],
    periodShortLabels: ['T1', 'T2', 'T3'],
    cycles: {
      maternelle: ['Petite Section', 'Moyenne Section', 'Grande Section'],
      primaire: ['11e (CP1)', '10e (CP2)', '9e (CE)', '8e (CM1)', '7e (CM2)'],
      college: ['6e', '5e', '4e', '3e'],
      lycee: ['2nde', '1re', 'Terminale'],
    },
    exams: ['CEPE', 'BEPC', 'BACC'],
    academicYearStartMonth: 9,
    sampleCity: 'Antananarivo',
    mentions: FR_MENTIONS_20,
    defaultEvalColumns: {
      primaire: ['EvalFormative', 'EvalSommative1', 'EvalSommative2'],
      secondaire: ['EvalFormative', 'I1', 'Dev1', 'Composition'],
    },
    summary: '3 Trimestres · Notation /20 · CEPE, BEPC, BACC · MGA',
  },
  {
    code: 'MA',
    country: 'Maroc',
    aliases: ['maroc', 'morocco', 'ma'],
    republicLabel: 'ROYAUME DU MAROC',
    flagEmoji: '🇲🇦',
    flagUrl: flagFor('ma'),
    systemName: 'Système éducatif marocain',
    ministry: 'MENPS Maroc',
    currency: 'MAD',
    timezone: 'Africa/Casablanca',
    phonePrefix: '+212',
    defaultLanguage: 'fr',
    gradingScale: 20,
    passingScore: 10,
    periodType: 'semestre',
    periodCount: 2,
    periodLabels: ['1er Semestre', '2e Semestre'],
    periodShortLabels: ['S1', 'S2'],
    cycles: {
      maternelle: ['PS', 'MS', 'GS'],
      primaire: ['1re AP', '2e AP', '3e AP', '4e AP', '5e AP', '6e AP'],
      college: ['1re AC', '2e AC', '3e AC'],
      lycee: ['Tronc Commun', '1re Bac', '2e Bac'],
    },
    exams: ['Certificat Primaire', 'Brevet Collégial', 'Baccalauréat'],
    academicYearStartMonth: 9,
    sampleCity: 'Casablanca',
    mentions: FR_MENTIONS_20,
    defaultEvalColumns: {
      primaire: ['EvalFormative', 'EvalSommative1', 'EvalSommative2'],
      secondaire: ['I1', 'Dev1', 'Composition'],
    },
    summary: '2 Semestres · Notation /20 · Brevet, Baccalauréat · MAD',
  },
  {
    code: 'TN',
    country: 'Tunisie',
    aliases: ['tunisie', 'tunisia', 'tn'],
    republicLabel: 'RÉPUBLIQUE TUNISIENNE',
    flagEmoji: '🇹🇳',
    flagUrl: flagFor('tn'),
    systemName: 'Système éducatif tunisien',
    ministry: 'Ministère de l’Éducation',
    currency: 'TND',
    timezone: 'Africa/Tunis',
    phonePrefix: '+216',
    defaultLanguage: 'fr',
    gradingScale: 20,
    passingScore: 10,
    periodType: 'trimestre',
    periodCount: 3,
    periodLabels: ['1er Trimestre', '2e Trimestre', '3e Trimestre'],
    periodShortLabels: ['T1', 'T2', 'T3'],
    cycles: {
      maternelle: ['Préparatoire'],
      primaire: ['1re Base', '2e Base', '3e Base', '4e Base', '5e Base', '6e Base'],
      college: ['7e Base', '8e Base', '9e Base'],
      lycee: ['1re Sec', '2e Sec', '3e Sec', '4e Sec (Bac)'],
    },
    exams: ['Concours 6e', 'Concours 9e', 'Baccalauréat'],
    academicYearStartMonth: 9,
    sampleCity: 'Tunis',
    mentions: FR_MENTIONS_20,
    defaultEvalColumns: {
      primaire: ['EvalFormative', 'EvalSommative1', 'EvalSommative2'],
      secondaire: ['EvalFormative', 'Dev1', 'Composition'],
    },
    summary: '3 Trimestres · Notation /20 · Concours 6e/9e, BAC · TND',
  },
  {
    code: 'DZ',
    country: 'Algérie',
    aliases: ['algerie', 'algérie', 'algeria', 'dz'],
    republicLabel: 'RÉPUBLIQUE ALGÉRIENNE',
    flagEmoji: '🇩🇿',
    flagUrl: flagFor('dz'),
    systemName: 'Système éducatif algérien',
    ministry: 'MEN Algérie',
    currency: 'DZD',
    timezone: 'Africa/Algiers',
    phonePrefix: '+213',
    defaultLanguage: 'fr',
    gradingScale: 20,
    passingScore: 10,
    periodType: 'trimestre',
    periodCount: 3,
    periodLabels: ['1er Trimestre', '2e Trimestre', '3e Trimestre'],
    periodShortLabels: ['T1', 'T2', 'T3'],
    cycles: {
      maternelle: ['Préparatoire'],
      primaire: ['1re AP', '2e AP', '3e AP', '4e AP', '5e AP'],
      college: ['1re AM', '2e AM', '3e AM', '4e AM'],
      lycee: ['1re AS', '2e AS', '3e AS'],
    },
    exams: ['5e AP', 'BEM', 'BAC'],
    academicYearStartMonth: 9,
    sampleCity: 'Alger',
    mentions: FR_MENTIONS_20,
    defaultEvalColumns: {
      primaire: ['EvalFormative', 'EvalSommative1', 'EvalSommative2'],
      secondaire: ['EvalFormative', 'Dev1', 'Composition'],
    },
    summary: '3 Trimestres · Notation /20 · 5e AP, BEM, BAC · DZD',
  },
  {
    code: 'HT',
    country: 'Haïti',
    aliases: ['haiti', 'haïti', 'ht'],
    republicLabel: "RÉPUBLIQUE D'HAÏTI",
    flagEmoji: '🇭🇹',
    flagUrl: flagFor('ht'),
    systemName: 'Système éducatif haïtien',
    ministry: 'MENFP',
    currency: 'HTG',
    timezone: 'America/Port-au-Prince',
    phonePrefix: '+509',
    defaultLanguage: 'fr',
    gradingScale: 100,
    passingScore: 50,
    periodType: 'trimestre',
    periodCount: 3,
    periodLabels: ['1er Trimestre', '2e Trimestre', '3e Trimestre'],
    periodShortLabels: ['T1', 'T2', 'T3'],
    cycles: {
      maternelle: ['Préscolaire 1', 'Préscolaire 2', 'Préscolaire 3'],
      primaire: ['1re AF', '2e AF', '3e AF', '4e AF', '5e AF', '6e AF'],
      college: ['7e AF', '8e AF', '9e AF'],
      lycee: ['NS1', 'NS2', 'NS3', 'NS4'],
    },
    exams: ['9e AF', 'Baccalauréat (NS4)'],
    academicYearStartMonth: 9,
    sampleCity: 'Port-au-Prince',
    mentions: FR_MENTIONS_100,
    defaultEvalColumns: {
      primaire: ['EvalFormative', 'EvalSommative1', 'EvalSommative2'],
      secondaire: ['EvalFormative', 'Dev1', 'Composition'],
    },
    summary: '3 Trimestres · Notation /100 · 9e AF, NS4 · HTG',
  },
  {
    code: 'FR',
    country: 'France',
    aliases: ['france', 'fr'],
    republicLabel: 'RÉPUBLIQUE FRANÇAISE',
    flagEmoji: '🇫🇷',
    flagUrl: flagFor('fr'),
    systemName: 'Éducation Nationale (France)',
    ministry: 'MENJ',
    currency: 'EUR',
    timezone: 'Europe/Paris',
    phonePrefix: '+33',
    defaultLanguage: 'fr',
    gradingScale: 20,
    passingScore: 10,
    periodType: 'trimestre',
    periodCount: 3,
    periodLabels: ['1er Trimestre', '2e Trimestre', '3e Trimestre'],
    periodShortLabels: ['T1', 'T2', 'T3'],
    cycles: {
      maternelle: ['PS', 'MS', 'GS'],
      primaire: ['CP', 'CE1', 'CE2', 'CM1', 'CM2'],
      college: ['6e', '5e', '4e', '3e'],
      lycee: ['Seconde', 'Première', 'Terminale'],
    },
    exams: ['DNB (Brevet)', 'Baccalauréat'],
    academicYearStartMonth: 9,
    sampleCity: 'Paris',
    mentions: FR_MENTIONS_20,
    defaultEvalColumns: {
      primaire: ['EvalFormative', 'EvalSommative1', 'EvalSommative2'],
      secondaire: ['EvalFormative', 'I1', 'Dev1', 'Composition'],
    },
    summary: '3 Trimestres · Notation /20 · DNB, Baccalauréat · EUR',
  },
  {
    code: 'BE',
    country: 'Belgique',
    aliases: ['belgique', 'belgium', 'be'],
    republicLabel: 'ROYAUME DE BELGIQUE',
    flagEmoji: '🇧🇪',
    flagUrl: flagFor('be'),
    systemName: 'Système éducatif belge (FWB)',
    ministry: 'Fédération Wallonie-Bruxelles',
    currency: 'EUR',
    timezone: 'Europe/Brussels',
    phonePrefix: '+32',
    defaultLanguage: 'fr',
    gradingScale: 20,
    passingScore: 10,
    periodType: 'trimestre',
    periodCount: 3,
    periodLabels: ['1re Période', '2e Période', '3e Période'],
    periodShortLabels: ['P1', 'P2', 'P3'],
    cycles: {
      maternelle: ['M1', 'M2', 'M3'],
      primaire: ['1re Primaire', '2e Primaire', '3e Primaire', '4e Primaire', '5e Primaire', '6e Primaire'],
      college: ['1re Sec', '2e Sec', '3e Sec'],
      lycee: ['4e Sec', '5e Sec', '6e Sec'],
    },
    exams: ['CEB', 'CE1D', 'CESS'],
    academicYearStartMonth: 9,
    sampleCity: 'Bruxelles',
    mentions: FR_MENTIONS_20,
    defaultEvalColumns: {
      primaire: ['EvalFormative', 'EvalSommative1', 'EvalSommative2'],
      secondaire: ['EvalFormative', 'Dev1', 'Composition'],
    },
    summary: '3 Périodes · Notation /20 · CEB, CE1D, CESS · EUR',
  },
  {
    code: 'CA',
    country: 'Canada',
    aliases: ['canada', 'quebec', 'québec', 'ca'],
    republicLabel: 'CANADA — QUÉBEC',
    flagEmoji: '🇨🇦',
    flagUrl: flagFor('ca'),
    systemName: 'Système québécois (MEQ)',
    ministry: 'Ministère de l’Éducation (QC)',
    currency: 'CAD',
    timezone: 'America/Toronto',
    phonePrefix: '+1',
    defaultLanguage: 'fr',
    gradingScale: 100,
    passingScore: 60,
    periodType: 'etape',
    periodCount: 3,
    periodLabels: ['1re Étape', '2e Étape', '3e Étape'],
    periodShortLabels: ['É1', 'É2', 'É3'],
    cycles: {
      maternelle: ['Maternelle 4 ans', 'Maternelle 5 ans'],
      primaire: ['1re Année', '2e Année', '3e Année', '4e Année', '5e Année', '6e Année'],
      college: ['Secondaire 1', 'Secondaire 2', 'Secondaire 3'],
      lycee: ['Secondaire 4', 'Secondaire 5'],
    },
    exams: ['Épreuves ministérielles', 'DES'],
    academicYearStartMonth: 8,
    sampleCity: 'Montréal',
    mentions: FR_MENTIONS_100,
    defaultEvalColumns: {
      primaire: ['EvalFormative', 'EvalSommative1', 'EvalSommative2'],
      secondaire: ['EvalFormative', 'Dev1', 'Composition'],
    },
    summary: '3 Étapes · Notation /100 (seuil 60) · DES · CAD',
  },
  {
    code: 'NG',
    country: 'Nigeria',
    aliases: ['nigeria', 'nigéria', 'ng'],
    republicLabel: 'FEDERAL REPUBLIC OF NIGERIA',
    flagEmoji: '🇳🇬',
    flagUrl: flagFor('ng'),
    systemName: 'Nigerian 6-3-3-4 System',
    ministry: 'Federal Ministry of Education',
    currency: 'NGN',
    timezone: 'Africa/Lagos',
    phonePrefix: '+234',
    defaultLanguage: 'en',
    gradingScale: 100,
    passingScore: 50,
    periodType: 'term',
    periodCount: 3,
    periodLabels: ['1st Term', '2nd Term', '3rd Term'],
    periodShortLabels: ['Term 1', 'Term 2', 'Term 3'],
    cycles: {
      maternelle: ['Nursery 1', 'Nursery 2', 'KG'],
      primaire: ['Primary 1', 'Primary 2', 'Primary 3', 'Primary 4', 'Primary 5', 'Primary 6'],
      college: ['JSS 1', 'JSS 2', 'JSS 3'],
      lycee: ['SSS 1', 'SSS 2', 'SSS 3'],
    },
    exams: ['BECE', 'WASSCE (WAEC)', 'NECO'],
    academicYearStartMonth: 9,
    sampleCity: 'Lagos',
    mentions: EN_MENTIONS_100,
    defaultEvalColumns: {
      primaire: ['EvalFormative', 'EvalSommative1', 'EvalSommative2'],
      secondaire: ['I1', 'I2', 'Dev1', 'Composition'],
    },
    summary: '3 Terms · Grading /100 · BECE, WAEC, NECO · NGN',
  },
  {
    code: 'GH',
    country: 'Ghana',
    aliases: ['ghana', 'gh'],
    republicLabel: 'REPUBLIC OF GHANA',
    flagEmoji: '🇬🇭',
    flagUrl: flagFor('gh'),
    systemName: 'Ghanaian Education System (GES)',
    ministry: 'GES / Ministry of Education',
    currency: 'GHS',
    timezone: 'Africa/Accra',
    phonePrefix: '+233',
    defaultLanguage: 'en',
    gradingScale: 100,
    passingScore: 50,
    periodType: 'term',
    periodCount: 3,
    periodLabels: ['1st Term', '2nd Term', '3rd Term'],
    periodShortLabels: ['Term 1', 'Term 2', 'Term 3'],
    cycles: {
      maternelle: ['KG 1', 'KG 2'],
      primaire: ['Basic 1', 'Basic 2', 'Basic 3', 'Basic 4', 'Basic 5', 'Basic 6'],
      college: ['JHS 1', 'JHS 2', 'JHS 3'],
      lycee: ['SHS 1', 'SHS 2', 'SHS 3'],
    },
    exams: ['BECE', 'WASSCE'],
    academicYearStartMonth: 9,
    sampleCity: 'Accra',
    mentions: EN_MENTIONS_100,
    defaultEvalColumns: {
      primaire: ['EvalFormative', 'EvalSommative1', 'EvalSommative2'],
      secondaire: ['I1', 'I2', 'Dev1', 'Composition'],
    },
    summary: '3 Terms · Grading /100 · BECE, WASSCE · GHS',
  },
  {
    code: 'US',
    country: 'États-Unis',
    aliases: ['etats-unis', 'états-unis', 'usa', 'united states', 'us'],
    republicLabel: 'UNITED STATES OF AMERICA',
    flagEmoji: '🇺🇸',
    flagUrl: flagFor('us'),
    systemName: 'US K-12 System',
    ministry: 'State Dept. of Education',
    currency: 'USD',
    timezone: 'America/New_York',
    phonePrefix: '+1',
    defaultLanguage: 'en',
    gradingScale: 100,
    passingScore: 60,
    periodType: 'semestre',
    periodCount: 2,
    periodLabels: ['Semester 1', 'Semester 2'],
    periodShortLabels: ['S1', 'S2'],
    cycles: {
      maternelle: ['Pre-K', 'Kindergarten'],
      primaire: ['Grade 1', 'Grade 2', 'Grade 3', 'Grade 4', 'Grade 5'],
      college: ['Grade 6', 'Grade 7', 'Grade 8'],
      lycee: ['Grade 9', 'Grade 10', 'Grade 11', 'Grade 12'],
    },
    exams: ['High School Diploma', 'SAT', 'ACT'],
    academicYearStartMonth: 8,
    sampleCity: 'New York',
    mentions: EN_MENTIONS_100,
    defaultEvalColumns: {
      primaire: ['EvalFormative', 'EvalSommative1', 'EvalSommative2'],
      secondaire: ['I1', 'Dev1', 'Composition'],
    },
    summary: '2 Semesters · Grading /100 · High School Diploma · USD',
  },
  {
    code: 'GB',
    country: 'Royaume-Uni',
    aliases: ['royaume-uni', 'uk', 'united kingdom', 'england', 'gb'],
    republicLabel: 'UNITED KINGDOM',
    flagEmoji: '🇬🇧',
    flagUrl: flagFor('gb'),
    systemName: 'UK National Curriculum',
    ministry: 'Department for Education',
    currency: 'GBP',
    timezone: 'Europe/London',
    phonePrefix: '+44',
    defaultLanguage: 'en',
    gradingScale: 100,
    passingScore: 50,
    periodType: 'term',
    periodCount: 3,
    periodLabels: ['Autumn Term', 'Spring Term', 'Summer Term'],
    periodShortLabels: ['T1', 'T2', 'T3'],
    cycles: {
      maternelle: ['Nursery', 'Reception'],
      primaire: ['Year 1', 'Year 2', 'Year 3', 'Year 4', 'Year 5', 'Year 6'],
      college: ['Year 7', 'Year 8', 'Year 9'],
      lycee: ['Year 10', 'Year 11', 'Year 12', 'Year 13'],
    },
    exams: ['GCSE', 'A-Level'],
    academicYearStartMonth: 9,
    sampleCity: 'London',
    mentions: EN_MENTIONS_100,
    defaultEvalColumns: {
      primaire: ['EvalFormative', 'EvalSommative1', 'EvalSommative2'],
      secondaire: ['I1', 'Dev1', 'Composition'],
    },
    summary: '3 Terms · Grading /100 · GCSE, A-Level · GBP',
  },
  {
    code: 'INTL',
    country: 'Autre pays',
    aliases: ['autre', 'autre pays', 'other', 'international', 'intl'],
    republicLabel: 'ÉTABLISSEMENT INTERNATIONAL',
    flagEmoji: '🌍',
    flagUrl: '',
    systemName: 'Système international personnalisable',
    ministry: 'Ministère de l’Éducation',
    currency: 'USD',
    timezone: 'UTC',
    phonePrefix: '+',
    defaultLanguage: 'fr',
    gradingScale: 20,
    passingScore: 10,
    periodType: 'trimestre',
    periodCount: 3,
    periodLabels: ['1er Trimestre', '2e Trimestre', '3e Trimestre'],
    periodShortLabels: ['T1', 'T2', 'T3'],
    cycles: {
      maternelle: ['Maternelle 1', 'Maternelle 2'],
      primaire: ['CP', 'CE1', 'CE2', 'CM1', 'CM2'],
      college: ['6e', '5e', '4e', '3e'],
      lycee: ['2nde', '1re', 'Terminale'],
    },
    exams: ['Certificat Primaire', 'Brevet', 'Baccalauréat'],
    academicYearStartMonth: 9,
    sampleCity: 'Votre ville',
    mentions: FR_MENTIONS_20,
    defaultEvalColumns: {
      primaire: ['EvalFormative', 'EvalSommative1', 'EvalSommative2'],
      secondaire: ['EvalFormative', 'I1', 'Dev1', 'Composition'],
    },
    summary: '3 Trimestres · Notation /20 (modifiable) · USD',
  },
];

function normalizeCountryToken(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[’']/g, '')
    .replace(/\s+/g, ' ');
}

export function resolveEducationSystem(countryOrCode?: string | null): CountryEducationProfile {
  const raw = String(countryOrCode || '').trim();
  if (!raw) return EDUCATION_SYSTEMS[0]; // Bénin default
  const norm = normalizeCountryToken(raw);
  const byCode = EDUCATION_SYSTEMS.find((p) => p.code.toLowerCase() === norm);
  if (byCode) return byCode;
  const byCountry = EDUCATION_SYSTEMS.find((p) => normalizeCountryToken(p.country) === norm);
  if (byCountry) return byCountry;
  const byAlias = EDUCATION_SYSTEMS.find((p) =>
    p.aliases.some((alias) => normalizeCountryToken(alias) === norm)
  );
  if (byAlias) return byAlias;
  const byPartial = EDUCATION_SYSTEMS.find(
    (p) =>
      p.code !== 'INTL' &&
      (norm.includes(normalizeCountryToken(p.country)) ||
        p.aliases.some((alias) => alias.length >= 4 && norm.includes(normalizeCountryToken(alias))))
  );
  if (byPartial) return byPartial;
  return EDUCATION_SYSTEMS[EDUCATION_SYSTEMS.length - 1]; // International fallback
}

export function getDefaultAcademicYearLabel(
  profile: CountryEducationProfile,
  now: Date = new Date()
): string {
  const year = now.getFullYear();
  const month = now.getMonth() + 1;
  const startMonth = profile.academicYearStartMonth || 9;
  const startYear = month >= startMonth ? year : year - 1;
  return `${startYear}-${startYear + 1}`;
}

export function getPeriodLabel(
  profile: CountryEducationProfile,
  periodIndex: number
): string {
  const idx = Math.max(0, Math.min(profile.periodLabels.length - 1, Math.floor(periodIndex) - 1));
  return profile.periodLabels[idx] || `Période ${periodIndex}`;
}

export function getMentionForScore(
  profile: CountryEducationProfile,
  score: number
): string {
  for (const m of profile.mentions) {
    if (score >= m.min) return m.label;
  }
  return profile.mentions[profile.mentions.length - 1]?.label || '';
}

export function serializeEducationSystemConfig(profile: CountryEducationProfile): string {
  return JSON.stringify({
    code: profile.code,
    country: profile.country,
    republicLabel: profile.republicLabel,
    flagEmoji: profile.flagEmoji,
    flagUrl: profile.flagUrl,
    systemName: profile.systemName,
    ministry: profile.ministry,
    currency: profile.currency,
    timezone: profile.timezone,
    phonePrefix: profile.phonePrefix,
    defaultLanguage: profile.defaultLanguage,
    gradingScale: profile.gradingScale,
    passingScore: profile.passingScore,
    periodType: profile.periodType,
    periodCount: profile.periodCount,
    periodLabels: profile.periodLabels,
    periodShortLabels: profile.periodShortLabels,
    cycles: profile.cycles,
    exams: profile.exams,
    academicYearStartMonth: profile.academicYearStartMonth,
    mentions: profile.mentions,
    defaultEvalColumns: profile.defaultEvalColumns,
    summary: profile.summary,
  });
}

export function parseSchoolEducationSystem(school: any): CountryEducationProfile {
  const fallback = resolveEducationSystem(school?.systeme_educatif_code || school?.pays || 'Bénin');
  if (!school?.systeme_educatif_config) return fallback;
  try {
    const parsed =
      typeof school.systeme_educatif_config === 'string'
        ? JSON.parse(school.systeme_educatif_config)
        : school.systeme_educatif_config;
    if (!parsed || typeof parsed !== 'object') return fallback;
    return {
      ...fallback,
      ...parsed,
      currency: school?.devise || parsed.currency || fallback.currency,
      timezone: school?.timezone || parsed.timezone || fallback.timezone,
      gradingScale:
        Number(school?.bareme_notation) === 100 || Number(school?.bareme_notation) === 20
          ? (Number(school.bareme_notation) as 20 | 100)
          : fallback.gradingScale,
      passingScore:
        Number.isFinite(Number(school?.seuil_reussite)) && Number(school?.seuil_reussite) > 0
          ? Number(school.seuil_reussite)
          : fallback.passingScore,
      periodType:
        ['trimestre', 'semestre', 'etape', 'term'].includes(school?.type_periode)
          ? (school.type_periode as EducationPeriodType)
          : fallback.periodType,
    };
  } catch {
    return fallback;
  }
}
