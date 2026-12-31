import { jsPDF } from './compressedPdf';
import autoTable from 'jspdf-autotable';
import { generateQRCodeDataUrl } from './qrAuth';
import { formatClassName } from './format';
import { AppreciationRule, formatAverage, getAppreciationFromRules } from './gradeAppreciations';

export const isPrimaryOrMaternelleClass = (classe: any, fallbackCycle?: string): boolean => {
  const txt = `${classe?.cycle || ''} ${classe?.niveau || ''} ${classe?.nom || ''} ${fallbackCycle || ''}`.toLowerCase();
  if (['secondaire', 'college', 'collège', 'lycee', 'lycée', '6e', '5e', '4e', '3e', '2nde', '1ere', '1ère', 'tle', 'terminale'].some(k => txt.includes(k))) {
    return false;
  }
  return ['maternelle', 'primaire', 'ci', 'cp', 'ce1', 'ce2', 'cm1', 'cm2', 'petite section', 'moyenne section', 'grande section'].some(k => txt.includes(k));
};

export const isConduiteSubject = (m: any): boolean => {
  if (!m) return false;
  if (Number(m.est_disciplinaire) === 1 || m.est_disciplinaire === true) return true;
  const n = String(m.matiere_nom || m.nom || '').toLowerCase();
  return n.includes('conduite') || n.includes('discipline') || n.includes('assiduité');
};

export const getAppreciation = (
  moy: number | null,
  gradingScale = 20,
  rules?: AppreciationRule[] | string | null
): string => {
  return getAppreciationFromRules(moy, rules, gradingScale);
};

export const getEvaluationTitleSuffix = (evalType: string | undefined, trimestre: number, isPrimaryDoc: boolean): string => {
  const trimText = trimestre === 1 ? 'PREMIER' : trimestre === 2 ? 'DEUXIÈME' : 'TROISIÈME';
  if (!isPrimaryDoc || !evalType || evalType === 'global' || evalType === 'trimestre') {
    return `DU ${trimText} TRIMESTRE`;
  }
  const clean = String(evalType).replace(/_(NoteObtenue|NotePerfectionnement|note_obtenue|note_perfectionnement)$/i, '').trim();
  const upper = clean.toUpperCase();
  if (/^EVAL\s*(\d+)$/i.test(clean)) {
    const num = clean.match(/\d+/)?.[0] || '1';
    return `DE L'ÉVALUATION N°${num}`;
  }
  if (upper.includes('COMPOSITION')) return `DE LA ${upper}`;
  if (upper.includes('DEVOIR') || upper.includes('CONTRÔLE') || upper.includes('CONTROLE')) return `DU ${upper}`;
  return `DU ${upper}`;
};

export interface SubjectGradeResult {
  matiere_id: number;
  matiere_nom: string;
  parent_id?: number | null;
  categorie?: string | null;
  est_disciplinaire?: number | boolean;
  base_sur?: number;
  sur?: number;
  noteObtenue: number | null;
  notePerfectionnement: number | null;
  i1?: number | null;
  i2?: number | null;
  i3?: number | null;
  i4?: number | null;
  mi: number | null;
  d1: number | null;
  d2: number | null;
  moy: number | null;
  coef: number;
  moyCoef: number | null;
  appreciation: string;
  rank?: number;
  moyenneClasse?: number;
  forteMoyenne?: number;
  faibleMoyenne?: number;
  seuil?: string;
  seuilAtteint?: string;
  hasChildren?: boolean;
}

export interface StudentTrimesterResult {
  subjectsGrades: SubjectGradeResult[];
  globalMoy: number;
  totalMoyCoef: number;
  totalCoef: number;
  hasData: boolean;
  rank?: number;
  effectif?: number;
  forteMoyenne?: number;
  faibleMoyenne?: number;
  moyenneClasse?: number;
  seuil?: string;
  seuilAtteint?: string;
  discipline?: number | null;
  disciplineMoy?: number | null;
  totalSubjectsCount?: number;
  validatedSubjectsCount?: number;
}

export const calculateStudentGradesExact = (
  eleveId: number,
  notes: any[],
  matieres: any[],
  trimestre: number,
  classeDetails: any,
  targetEval?: string,
  gradingScale = 20
): StudentTrimesterResult => {
  const isPrimaryClass = isPrimaryOrMaternelleClass(classeDetails);
  const safeNotes = Array.isArray(notes) ? notes : [];
  const activeMatieres = isPrimaryClass
    ? (matieres || []).filter((m: any) => !isConduiteSubject(m))
    : (matieres || []);

  const studentNotes = safeNotes.filter(
    n => Number(n.eleve_id) === Number(eleveId) && Number(n.trimestre) === Number(trimestre)
  );

  const subjectsGrades: SubjectGradeResult[] = activeMatieres.map((m: any) => {
    const getNote = (type: string) => {
      const noteObj = studentNotes.find(
        n =>
          Number(n.matiere_id) === Number(m.matiere_id) &&
          (n.type_evaluation === type || String(n.type_evaluation || '').endsWith(`_${type}`)) &&
          (!targetEval || n.type_evaluation === targetEval || String(n.type_evaluation || '').startsWith(`${targetEval}_`))
      );
      return noteObj && noteObj.note !== null && noteObj.note !== undefined ? Number(noteObj.note) : null;
    };

    const noteObtenue = getNote('NoteObtenue') ?? getNote('note_obtenue');
    const notePerfectionnement = getNote('NotePerfectionnement') ?? getNote('note_perfectionnement');
    const i1 = getNote('I1');
    const i2 = getNote('I2');
    const i3 = getNote('I3');
    const i4 = getNote('I4');
    const miImported = getNote('MI');
    const d1 = getNote('Dev1');
    const d2 = getNote('Dev2');

    let moy: number | null = null;
    if (Number(m.est_disciplinaire) === 1 || m.est_disciplinaire === true) {
      const dNote = studentNotes.find(
        n =>
          Number(n.matiere_id) === Number(m.matiere_id) &&
          (n.type_evaluation === 'NoteDisciplinaire' || n.type_evaluation === 'Disciplinaire')
      );
      moy = dNote && dNote.note !== null && dNote.note !== undefined ? Number(dNote.note) : null;
    } else if (isPrimaryClass) {
      const subjectNotes = studentNotes.filter(
        n =>
          Number(n.matiere_id) === Number(m.matiere_id) &&
          (!targetEval || n.type_evaluation === targetEval || String(n.type_evaluation || '').startsWith(`${targetEval}_`))
      );
      const evalMap = new Map<string, { noteObt?: number; notePerf?: number; singleNote?: number }>();
      subjectNotes.forEach(n => {
        const rawType = String(n.type_evaluation || '');
        const evalBase = rawType.replace(/_(NoteObtenue|NotePerfectionnement|note_obtenue|note_perfectionnement)$/i, '');
        if (!evalMap.has(evalBase)) evalMap.set(evalBase, {});
        const item = evalMap.get(evalBase)!;
        if (/NoteObtenue$/i.test(rawType) || rawType === 'NoteObtenue') {
          item.noteObt = n.note !== null && n.note !== undefined ? Number(n.note) : undefined;
        } else if (/NotePerfectionnement$/i.test(rawType) || rawType === 'NotePerfectionnement') {
          item.notePerf = n.note !== null && n.note !== undefined ? Number(n.note) : undefined;
        } else if (n.note !== null && n.note !== undefined) {
          item.singleNote = Number(n.note);
        }
      });

      const scores: number[] = [];
      evalMap.forEach(item => {
        if (item.noteObt !== undefined || item.notePerf !== undefined) {
          scores.push(Math.min(gradingScale, Math.max(0, (item.noteObt || 0) + (item.notePerf || 0))));
        } else if (item.singleNote !== undefined) {
          scores.push(item.singleNote);
        }
      });
      if (scores.length > 0) {
        moy = scores.reduce((a, b) => a + b, 0) / scores.length;
      } else {
        const legacy = [i1, i2, i3, i4, d1, d2].filter(v => v !== null) as number[];
        if (legacy.length > 0) moy = legacy.reduce((a, b) => a + b, 0) / legacy.length;
      }
    } else {
      const interrogations = [i1, i2, i3, i4].filter(v => v !== null) as number[];
      const miCalc = interrogations.length > 0 ? interrogations.reduce((a, b) => a + b, 0) / interrogations.length : null;
      const mi = miImported !== null ? miImported : miCalc;
      const comps = [mi, d1, d2].filter(v => v !== null) as number[];
      moy = comps.length > 0 ? comps.reduce((a, b) => a + b, 0) / comps.length : null;
    }

    const interrogations = [i1, i2, i3, i4].filter(v => v !== null) as number[];
    const miCalc = interrogations.length > 0 ? interrogations.reduce((a, b) => a + b, 0) / interrogations.length : null;
    const mi = miImported !== null ? miImported : miCalc;
    const coef = Number(m.coefficient) > 0 ? Number(m.coefficient) : 1;
    const moyCoef = moy !== null ? moy * coef : null;
    const pct = moy !== null && gradingScale > 0 ? (moy / gradingScale) * 100 : null;
    const seuil = pct === null ? '-' : pct >= 50 ? 'Validé' : 'Non validé';

    return {
      matiere_id: Number(m.matiere_id),
      matiere_nom: m.matiere_nom || m.nom || 'Matière',
      parent_id: m.parent_id || null,
      categorie: m.categorie || null,
      est_disciplinaire: m.est_disciplinaire,
      base_sur: m.base_sur || m.sur || gradingScale,
      sur: m.sur || m.base_sur || gradingScale,
      noteObtenue,
      notePerfectionnement,
      i1, i2, i3, i4,
      mi, d1, d2, moy, coef, moyCoef,
      appreciation: getAppreciation(moy, gradingScale),
      seuil,
      seuilAtteint: pct === null ? '-' : pct >= 50 ? 'Oui' : 'Non'
    };
  });

  const finalGrades = subjectsGrades.map(sg => {
    const children = subjectsGrades.filter(other => Number(other.parent_id) === Number(sg.matiere_id));
    if (children.length > 0) {
      const validChildren = children.filter(c => c.moy !== null);
      if (validChildren.length > 0) {
        const avgMoy = validChildren.reduce((acc, c) => acc + (c.moy || 0), 0) / validChildren.length;
        return { ...sg, moy: avgMoy, moyCoef: avgMoy * sg.coef, appreciation: getAppreciation(avgMoy, gradingScale), hasChildren: true };
      }
      return { ...sg, hasChildren: true };
    }
    return sg;
  });

  const validGrades = finalGrades.filter(sg => {
    const hasChildren = finalGrades.some(other => Number(other.parent_id) === Number(sg.matiere_id));
    if (hasChildren) return false;
    return sg.moy !== null && sg.moy !== undefined;
  });

  const totalMoyCoef = validGrades.reduce((acc, sg) => acc + (sg.moy || 0) * (sg.coef || 1), 0);
  const totalCoef = validGrades.reduce((acc, sg) => acc + (sg.coef || 1), 0);
  const globalMoy = totalCoef > 0 ? totalMoyCoef / totalCoef : 0;
  const totalSubjectsCount = validGrades.length;
  const validatedSubjectsCount = validGrades.filter(sg => (sg.moy || 0) >= gradingScale / 2).length;
  const disciplineGradeObj = isPrimaryClass ? null : finalGrades.find(sg => isConduiteSubject(sg));

  return {
    subjectsGrades: finalGrades,
    globalMoy,
    totalMoyCoef,
    totalCoef,
    hasData: validGrades.length > 0,
    seuil: totalSubjectsCount > 0 ? `${validatedSubjectsCount}/${totalSubjectsCount}` : '-',
    seuilAtteint: totalSubjectsCount > 0 && validatedSubjectsCount >= Math.ceil(totalSubjectsCount / 2) ? 'Oui' : totalSubjectsCount > 0 ? 'Non' : '-',
    disciplineMoy: disciplineGradeObj ? disciplineGradeObj.moy : null,
    totalSubjectsCount,
    validatedSubjectsCount
  };
};

const hexToRgb = (hex?: string): [number, number, number] => {
  if (!hex || typeof hex !== 'string') return [1, 62, 251];
  const clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    return [
      parseInt(clean[0] + clean[0], 16) || 1,
      parseInt(clean[1] + clean[1], 16) || 62,
      parseInt(clean[2] + clean[2], 16) || 251
    ];
  }
  if (clean.length === 6) {
    return [
      parseInt(clean.substring(0, 2), 16) || 0,
      parseInt(clean.substring(2, 4), 16) || 0,
      parseInt(clean.substring(4, 6), 16) || 0
    ];
  }
  return [1, 62, 251];
};

const formatRankShort = (rank: number | undefined, sexe?: string): string => {
  if (!rank || rank <= 0) return '-';
  if (rank === 1) return sexe === 'F' ? '1ère' : '1er';
  return `${rank}e`;
};

const formatRankPrimary = (rank: number | undefined, sexe?: string): string => {
  if (!rank || rank <= 0) return '-';
  if (rank === 1) return sexe === 'F' ? '1ère' : '1er';
  return `${rank}ème`;
};

const formatBirthDate = (raw?: string | null): string => {
  if (!raw) return '-';
  const d = new Date(raw);
  if (!Number.isNaN(d.getTime())) {
    return d.toLocaleDateString('fr-FR');
  }
  return String(raw);
};

// Exact helper from Grades.tsx to abbreviate and clean subject names for primary / maternelle
const formatPrimarySubjectName = (rawName: string): string => {
  if (!rawName) return '';
  let name = rawName.trim();
  name = name.replace(/^[\s\-•*]+\s*/, '');

  name = name.replace(/^lecture\s*[-:/]?\s*(compréhension\s+de\s+l['’]écrit)/i, "Compréhension de l'écrit");
  name = name.replace(/^lecture\s*[-:/]?\s*(compréhension)/i, "Compréhension de l'écrit");
  name = name.replace(/^lecture\s*[-:/]?\s*(exploitation\s+de\s+texte)/i, "Exploitation de texte");
  name = name.replace(/^lecture\s*[-:/]?\s*(vocabulaire)/i, "Vocabulaire");

  if (/^éducation\s+scientifique/i.test(name) || /sciences?\s+et\s+technologie/i.test(name) || /^est$/i.test(name)) {
    return 'EST';
  }
  if (/^éducation\s+aux\s+droits\s+humains/i.test(name) || /^éducation\s+sociale/i.test(name) || /^edh$/i.test(name)) {
    return 'EDH / Éduc. Sociale';
  }
  if (/^éducation\s+physique/i.test(name) || /^eps$/i.test(name)) {
    return 'EPS';
  }
  if (/^éducation\s+(civique|morale)/i.test(name) || /^ecm$/i.test(name) || /^emc$/i.test(name)) {
    return 'ECM';
  }
  if (/^éducation\s+artistique/i.test(name) || /^ea$/i.test(name)) {
    return 'Éduc. Artistique';
  }
  if (/^production\s+d['’]écrits?/i.test(name)) {
    return "Production d'écrits";
  }

  return name;
};

const parseJsonArray = (val: any): any[] | null => {
  if (!val) return null;
  if (Array.isArray(val)) return val;
  if (typeof val === 'string' && val.trim().length > 0) {
    try {
      const parsed = JSON.parse(val);
      if (Array.isArray(parsed)) return parsed;
    } catch {
      return null;
    }
  }
  return null;
};

const calculateCategoryAverage = (grades: SubjectGradeResult[], category: 'Littéraire' | 'Scientifique' | 'Autres'): string => {
  const isMatch = (g: SubjectGradeResult) => {
    const cat = (g.categorie || '').toLowerCase();
    const nom = (g.matiere_nom || '').toLowerCase();

    const isLitName = nom.includes('fran') || nom.includes('lect') || nom.includes('comm') ||
                      nom.includes('angl') || nom.includes('espa') || nom.includes('alle') ||
                      nom.includes('hist') || nom.includes('géo') || nom.includes('geo') ||
                      nom.includes('lettr') || nom.includes('lang');

    const isSciName = nom.includes('math') || nom.includes('svt') || nom.includes('pct') ||
                      (nom.includes('physiq') && !nom.includes('educ') && !nom.includes('sport')) ||
                      nom.includes('chimi') || nom.includes('scien') ||
                      nom.includes('techn');

    if (category === 'Littéraire') {
      return isLitName || cat.includes('littér') || cat.includes('litter') || cat.includes('langue') || cat.includes('lettre') || cat.includes('humaine');
    }
    if (category === 'Scientifique') {
      return (isSciName || cat.includes('scientifiq') || cat.includes('science') || cat.includes('techno') || cat.includes('math')) && !cat.includes('humaine') && !isLitName;
    }
    if (category === 'Autres') {
      if (nom.includes('eps') || nom.includes('sport') || nom.includes('conduite') || nom.includes('discipline')) return true;

      const isLit = isLitName || cat.includes('littér') || cat.includes('litter') || cat.includes('langue') || cat.includes('lettre') || cat.includes('humaine');
      const isSci = (isSciName || cat.includes('scientifiq') || cat.includes('science') || cat.includes('techno') || cat.includes('math')) && !cat.includes('humaine') && !isLitName;
      return !isLit && !isSci;
    }
    return false;
  };

  const leafGrades = grades.filter(g => {
    if (g.moy === null || g.moy === undefined) return false;
    const hasChildren = grades.some(other => Number(other.parent_id) === Number(g.matiere_id));
    if (hasChildren) return false;

    if (isMatch(g)) return true;
    const parent = grades.find(p => Number(p.matiere_id) === Number(g.parent_id));
    if (parent && isMatch(parent)) return true;

    return false;
  });

  if (leafGrades.length === 0) return '-';

  const sumMoyCoef = leafGrades.reduce((acc, g) => acc + (Number(g.moy) * (g.coef || 1)), 0);
  const sumCoef = leafGrades.reduce((acc, g) => acc + (g.coef || 1), 0);

  return sumCoef > 0 ? formatAverage(sumMoyCoef / sumCoef) : '-';
};

export interface OfficialBulletinParams {
  eleve: any;
  classeDetails: any;
  schoolInfo: any;
  bulletinHeaderData?: any;
  trimestre: number;
  evalType?: string;
  trimesterMetrics: StudentTrimesterResult;
  allTrimesters?: Record<number, StudentTrimesterResult>;
  mentions?: any[];
  exclusions?: any[];
  selectedBulletinStamp?: string | null;
  gradingScale?: number;
  passingScore?: number;
  appreciationRules?: AppreciationRule[] | string | null;
}

/**
 * Generates an official student bulletin PDF matching the exact layout,
 * header slot positioning, grouped tables, summary boxes, signatures,
 * stamps, QR box, and footer produced by the school account (Grades.tsx).
 */
export const generateOfficialBulletinPdf = async (params: OfficialBulletinParams): Promise<jsPDF> => {
  const {
    eleve,
    classeDetails,
    schoolInfo,
    bulletinHeaderData,
    trimestre,
    evalType,
    trimesterMetrics,
    allTrimesters,
    mentions = [],
    exclusions = [],
    selectedBulletinStamp,
    gradingScale = 20,
    passingScore = 10,
    appreciationRules
  } = params;
  const activeAppreciationRules = appreciationRules ?? schoolInfo?.appreciation_rules ?? null;

  const doc = new jsPDF() as any;

  const studentClassName = formatClassName(
    eleve?.classe_nom || classeDetails?.nom || classeDetails?.nom_classe || ''
  );
  const safeClassName = studentClassName.trim().replace(/\s+/g, '_') || 'CLASSE';
  const safeNom = String(eleve?.nom || 'NOM').trim().replace(/\s+/g, '_');
  const safePrenom = String(eleve?.prenom || 'PRENOM').trim().replace(/\s+/g, '_');

  doc.setProperties({
    title: `${safeNom}_${safePrenom}_${safeClassName}_T${trimestre}`
  });

  const isPrim = isPrimaryOrMaternelleClass(classeDetails, classeDetails?.cycle);
  const isPrimaryDoc = isPrim;

  // Global Statistics from server snapshot
  const effectif = Number(trimesterMetrics?.effectif || classeDetails?.effectif || 0);
  const forteMoyenne = Number(trimesterMetrics?.forteMoyenne || 0);
  const faibleMoyenne = Number(trimesterMetrics?.faibleMoyenne || 0);
  const moyenneClasse = Number(trimesterMetrics?.moyenneClasse || 0);
  const globalMoy = Number(trimesterMetrics?.globalMoy || 0);
  const hasData = Boolean(trimesterMetrics?.hasData);
  const globalRank = Number(trimesterMetrics?.rank || 0);
  const studentRankStr = hasData ? formatRankShort(globalRank, eleve?.sexe) : '-';

  // Exclusion check (Conduite - Secondaire uniquement)
  const disciplineFromSubjects = isPrim
    ? null
    : (trimesterMetrics?.subjectsGrades || []).find(sg => isConduiteSubject(sg))?.moy ?? null;
  const disciplineMoy = trimesterMetrics?.disciplineMoy ?? trimesterMetrics?.discipline ?? disciplineFromSubjects;
  const isAutoExclu = !isPrim && disciplineMoy !== null && disciplineMoy !== undefined && Number(disciplineMoy) < 7;
  const manualExclusion = isPrim
    ? null
    : (exclusions || []).find((ex: any) => Number(ex.eleve_id) === Number(eleve?.id) && Number(ex.trimestre) === Number(trimestre));
  const isActuallyExclu = isPrim ? false : (manualExclusion ? Number(manualExclusion.exclu) === 1 : isAutoExclu);

  // Outer Main Border (exact match to Grades.tsx)
  doc.setDrawColor(0);
  doc.setLineWidth(0.5);
  doc.rect(10, 10, 190, 277);

  // Header Data Configuration & Defaults
  const primaryThemeColor = bulletinHeaderData?.couleur_principale || schoolInfo?.couleur_primaire || '#013efb';
  const themeRgb = hexToRgb(primaryThemeColor);

  const nomEcole = bulletinHeaderData?.nom_ecole || schoolInfo?.nom || 'COMPLEXE SCOLAIRE';
  const sloganEcole = bulletinHeaderData?.slogan_ecole || schoolInfo?.slogan || bulletinHeaderData?.statut_ecole || (
    schoolInfo?.devise && !['fcfa', 'eur', 'usd', 'xof', 'cfa'].includes(String(schoolInfo.devise).toLowerCase().trim())
      ? schoolInfo.devise
      : ''
  ) || '';
  const adresseEcole = bulletinHeaderData?.adresse || schoolInfo?.adresse || '';
  const telEcole = bulletinHeaderData?.telephone || schoolInfo?.telephone || '';
  const emailEcole = bulletinHeaderData?.email || schoolInfo?.email || '';
  const bpEcole = bulletinHeaderData?.boite_postale || schoolInfo?.boite_postale || '';

  const nomPays = bulletinHeaderData?.nom_pays || schoolInfo?.pays || 'RÉPUBLIQUE DU BÉNIN';
  const devisePays = bulletinHeaderData?.devise_pays || 'Fraternité - Justice - Travail';
  const ministere = bulletinHeaderData?.ministere_tutelle || (
    isPrim
      ? 'MINISTÈRE DES ENSEIGNEMENTS MATERNEL ET PRIMAIRE'
      : 'MINISTÈRE DES ENSEIGNEMENTS SECONDAIRE, TECHNIQUE ET DE LA FORMATION PROFESSIONNELLE'
  );
  const direction = bulletinHeaderData?.direction_departementale || '';
  const inspection = bulletinHeaderData?.inspection_zone || '';

  const posTutelle = bulletinHeaderData?.position_tutelle || 'gauche';
  const alignTutelle = bulletinHeaderData?.alignement_tutelle || 'center';
  const posEcole = bulletinHeaderData?.position_etablissement || 'droite';
  const alignEcole = bulletinHeaderData?.alignement_etablissement || 'center';
  const posLogo = bulletinHeaderData?.position_logo || 'centre';

  const showNomPays = bulletinHeaderData?.afficher_nom_pays !== 0;
  const showDevisePays = bulletinHeaderData?.afficher_devise_pays === 1;
  const showMinistere = bulletinHeaderData?.afficher_ministere !== 0;
  const showDirection = bulletinHeaderData?.afficher_direction_departementale !== 0 && !!direction;
  const showInspection = bulletinHeaderData?.afficher_inspection_zone !== 0 && !!inspection;

  const showNomEcole = bulletinHeaderData?.afficher_nom_ecole !== 0;
  const showSloganEcole = (bulletinHeaderData?.afficher_slogan_ecole !== 0 && bulletinHeaderData?.afficher_statut_ecole !== 0) && !!sloganEcole;
  const showAdresse = bulletinHeaderData?.afficher_adresse !== 0 && !!adresseEcole;
  const showTel = bulletinHeaderData?.afficher_telephone !== 0 && !!telEcole;
  const showEmail = bulletinHeaderData?.afficher_email !== 0 && !!emailEcole;
  const showBp = bulletinHeaderData?.afficher_boite_postale !== 0 && !!bpEcole;
  const showLogo = bulletinHeaderData?.afficher_logo !== 0 && posLogo !== 'aucun';

  const getSlotX = (position: string, align: string) => {
    if (position === 'centre') {
      return { x: 105, align: align as 'center' | 'left' | 'right' };
    }
    if (position === 'droite') {
      if (align === 'right') return { x: 195, align: 'right' as const };
      if (align === 'left') return { x: 135, align: 'left' as const };
      return { x: 165, align: 'center' as const };
    }
    if (align === 'right') return { x: 75, align: 'right' as const };
    if (align === 'left') return { x: 15, align: 'left' as const };
    return { x: 45, align: 'center' as const };
  };

  doc.setTextColor(0, 0, 0);

  // Draw Tutelle Block
  const tutelleCoords = getSlotX(posTutelle, alignTutelle);
  let currentTutelleY = 17.5;

  if (showNomPays) {
    doc.setFontSize(9.5);
    doc.setFont('helvetica', 'bold');
    doc.text(String(nomPays).toUpperCase(), tutelleCoords.x, currentTutelleY, { align: tutelleCoords.align });
    currentTutelleY += 4.0;
  }
  if (showDevisePays && devisePays) {
    doc.setFontSize(7.5);
    doc.setFont('helvetica', 'italic');
    doc.text(devisePays, tutelleCoords.x, currentTutelleY, { align: tutelleCoords.align });
    currentTutelleY += 3.5;
  }
  if (showMinistere && ministere) {
    doc.setFontSize(6.5);
    doc.setFont('helvetica', 'bold');
    const minLines = doc.splitTextToSize(String(ministere).toUpperCase(), 62);
    doc.text(minLines, tutelleCoords.x, currentTutelleY, { align: tutelleCoords.align });
    currentTutelleY += minLines.length * 3.2;
  }
  if (showDirection) {
    doc.setFontSize(6);
    doc.setFont('helvetica', 'normal');
    const dirLines = doc.splitTextToSize(String(direction).toUpperCase(), 62);
    doc.text(dirLines, tutelleCoords.x, currentTutelleY, { align: tutelleCoords.align });
    currentTutelleY += dirLines.length * 3.0;
  }
  if (showInspection) {
    doc.setFontSize(6);
    doc.setFont('helvetica', 'normal');
    const inspLines = doc.splitTextToSize(String(inspection).toUpperCase(), 62);
    doc.text(inspLines, tutelleCoords.x, currentTutelleY, { align: tutelleCoords.align });
    currentTutelleY += inspLines.length * 3.0;
  }

  // Draw School Identity Block
  const ecoleCoords = getSlotX(posEcole, alignEcole);
  let currentEcoleY = 17.5;

  if (showNomEcole) {
    doc.setFontSize(10.5);
    doc.setFont('helvetica', 'bold');
    const ecoleLines = doc.splitTextToSize(String(nomEcole).toUpperCase(), 62);
    doc.text(ecoleLines, ecoleCoords.x, currentEcoleY, { align: ecoleCoords.align });
    currentEcoleY += ecoleLines.length * 4.2;
  }
  if (showSloganEcole && sloganEcole) {
    doc.setFontSize(7);
    doc.setFont('helvetica', 'italic');
    const sloganLines = doc.splitTextToSize(`« ${sloganEcole} »`, 62);
    doc.text(sloganLines, ecoleCoords.x, currentEcoleY, { align: ecoleCoords.align });
    currentEcoleY += sloganLines.length * 3.4;
  }
  if (showAdresse) {
    doc.setFontSize(6.5);
    doc.setFont('helvetica', 'normal');
    doc.text(`Add: ${adresseEcole}`, ecoleCoords.x, currentEcoleY, { align: ecoleCoords.align });
    currentEcoleY += 3.2;
  }
  if (showTel) {
    doc.setFontSize(6.5);
    doc.setFont('helvetica', 'normal');
    doc.text(`Tél: ${telEcole}`, ecoleCoords.x, currentEcoleY, { align: ecoleCoords.align });
    currentEcoleY += 3.2;
  }
  if (showEmail) {
    doc.setFontSize(6.5);
    doc.setFont('helvetica', 'normal');
    doc.text(`Email: ${emailEcole}`, ecoleCoords.x, currentEcoleY, { align: ecoleCoords.align });
    currentEcoleY += 3.2;
  }
  if (showBp) {
    doc.setFontSize(6.5);
    doc.setFont('helvetica', 'normal');
    doc.text(`BP: ${bpEcole}`, ecoleCoords.x, currentEcoleY, { align: ecoleCoords.align });
    currentEcoleY += 3.2;
  }

  // Draw Logo (25mm at y=16.5)
  if (showLogo) {
    const logoData = bulletinHeaderData?.logo || schoolInfo?.logo;
    if (logoData && typeof logoData === 'string' && logoData.startsWith('data:image')) {
      try {
        const logoSize = 25;
        const logoX = posLogo === 'gauche' ? 16 : posLogo === 'droite' ? 166 : (105 - logoSize / 2);
        const logoFmt = logoData.startsWith('data:image/jpeg') || logoData.startsWith('data:image/jpg') ? 'JPEG' : 'PNG';
        doc.addImage(logoData, logoFmt, logoX, 16.5, logoSize, logoSize);
      } catch (imgErr) {
        console.warn('Could not embed logo image in PDF:', imgErr);
      }
    }
  }

  // Divider line under header
  doc.setLineWidth(0.4);
  doc.setDrawColor(themeRgb[0], themeRgb[1], themeRgb[2]);
  doc.line(15, 49.5, 195, 49.5);

  // Student Info Grid (no outer box, exact colon alignment from Grades.tsx)
  doc.setFontSize(8.5);
  doc.setTextColor(0, 0, 0);
  const infoY = 54.5;
  const directorNom = bulletinHeaderData?.nom_directeur || schoolInfo?.nom_directeur || schoolInfo?.nom_fondateur || '';
  const anneeScolaire = schoolInfo?.annee_active || '2025-2026';

  // Left Column (colons at X=34)
  doc.setFont('helvetica', 'normal');
  doc.text('Matricule', 15, infoY);
  doc.text(':', 34, infoY);
  doc.setFont('helvetica', 'bold');
  doc.text(`${eleve?.matricule || '-'}`, 36.5, infoY);

  doc.setFont('helvetica', 'normal');
  doc.text('Nom', 15, infoY + 4.2);
  doc.text(':', 34, infoY + 4.2);
  doc.setFont('helvetica', 'bold');
  doc.text(`${eleve?.nom || ''}`, 36.5, infoY + 4.2);

  doc.setFont('helvetica', 'normal');
  doc.text('Prénom(s)', 15, infoY + 8.4);
  doc.text(':', 34, infoY + 8.4);
  doc.setFont('helvetica', 'bold');
  doc.text(`${eleve?.prenom || ''}`, 36.5, infoY + 8.4);

  doc.setFont('helvetica', 'normal');
  doc.text('Sexe', 15, infoY + 12.6);
  doc.text(':', 34, infoY + 12.6);
  doc.setFont('helvetica', 'bold');
  doc.text(`${eleve?.sexe === 'F' ? 'Fille (F)' : 'Garçon (M)'}`, 36.5, infoY + 12.6);

  doc.setFont('helvetica', 'normal');
  doc.text('Né(e) le', 15, infoY + 16.8);
  doc.text(':', 34, infoY + 16.8);
  doc.setFont('helvetica', 'bold');
  const birthDateStr = formatBirthDate(eleve?.date_naissance);
  const birthPlaceStr = eleve?.lieu_naissance ? ` à ${eleve.lieu_naissance}` : '';
  doc.text(`${birthDateStr}${birthPlaceStr}`, 36.5, infoY + 16.8);

  // Center Column (colons at X=120)
  const midX = 96;
  const midColonX = 120;
  const midValX = 122.5;

  doc.setFont('helvetica', 'normal');
  doc.text('Année Scolaire', midX, infoY);
  doc.text(':', midColonX, infoY);
  doc.setFont('helvetica', 'bold');
  doc.text(`${anneeScolaire}`, midValX, infoY);

  doc.setFont('helvetica', 'normal');
  doc.text('Classe', midX, infoY + 4.2);
  doc.text(':', midColonX, infoY + 4.2);
  doc.setFont('helvetica', 'bold');
  doc.text(`${studentClassName || '-'}`, midValX, infoY + 4.2);

  doc.setFont('helvetica', 'normal');
  doc.text('Effectif', midX, infoY + 8.4);
  doc.text(':', midColonX, infoY + 8.4);
  doc.setFont('helvetica', 'bold');
  doc.text(`${effectif} élève(s)`, midValX, infoY + 8.4);

  doc.setFont('helvetica', 'normal');
  doc.text('Statut', midX, infoY + 12.6);
  doc.text(':', midColonX, infoY + 12.6);
  doc.setFont('helvetica', 'bold');
  const defaultStatut = hasData
    ? (globalMoy >= passingScore ? 'Passant' : 'Redoublant(e)')
    : (eleve?.redoublant ? 'Redoublant(e)' : 'Passant');
  doc.text(`${eleve?.statut || defaultStatut}`, midValX, infoY + 12.6);

  doc.setFont('helvetica', 'normal');
  doc.text('Trimestre', midX, infoY + 16.8);
  doc.text(':', midColonX, infoY + 16.8);
  doc.setFont('helvetica', 'bold');
  doc.text(`${trimestre === 1 ? '1er Trimestre' : trimestre === 2 ? '2ème Trimestre' : '3ème Trimestre'}`, midValX, infoY + 16.8);

  // QR Code Authentication positioned neatly to the right of student info
  try {
    const qrDataUrl = await generateQRCodeDataUrl({
      docType: 'bulletin',
      docTitle: `Bulletin Scolaire - Trimestre ${trimestre}`,
      reference: `BUL-T${trimestre}-${eleve?.matricule || eleve?.id}`,
      schoolName: nomEcole,
      beneficiaryNom: eleve?.nom || '',
      beneficiaryPrenom: eleve?.prenom || '',
      matricule: eleve?.matricule || '',
      classe: studentClassName,
      anneeScolaire,
      trimestre,
      moyenne: hasData ? formatAverage(globalMoy) : '-',
      rang: studentRankStr,
      dateEmission: new Date().toISOString().split('T')[0],
      signataire: directorNom || 'La Direction'
    }, { size: 140, margin: 0 });

    if (qrDataUrl) {
      const qrSize = 19.5;
      const qrX = 173;
      const qrY = 51;

      doc.setDrawColor(215, 222, 230);
      doc.setLineWidth(0.25);
      doc.roundedRect(qrX - 1.2, qrY - 1, qrSize + 2.4, qrSize + 4.8, 1, 1, 'S');
      doc.addImage(qrDataUrl, 'PNG', qrX, qrY, qrSize, qrSize);

      doc.setFontSize(5.2);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(themeRgb[0], themeRgb[1], themeRgb[2]);
      doc.text('AUTHENTICITÉ', qrX + qrSize / 2, qrY + qrSize + 2.5, { align: 'center' });
      doc.setTextColor(0, 0, 0);
    }
  } catch (qrErr) {
    console.warn('QR Code generation error for student header:', qrErr);
  }

  // Title Banner - Dynamic Trimester in Title
  const trimText = trimestre === 1 ? 'PREMIER' : trimestre === 2 ? 'DEUXIÈME' : 'TROISIÈME';
  const evalSuffix = getEvaluationTitleSuffix(evalType, trimestre, isPrimaryDoc);
  const prep = isPrimaryDoc ? 'DU' : 'DE';
  let customTitle = `BULLETIN DE NOTES ${prep} ${trimText} TRIMESTRE`;

  if (isPrimaryDoc && evalType && evalType !== 'global' && evalType !== 'trimestre') {
    customTitle = `BULLETIN DE NOTES ${evalSuffix}`;
  } else if (bulletinHeaderData?.titre_bulletin) {
    const bTitle = String(bulletinHeaderData.titre_bulletin).trim().toUpperCase();
    if (bTitle !== 'BULLETIN DE NOTES' && bTitle !== 'BULLETIN') {
      customTitle = bTitle.includes('TRIMESTRE') ? bTitle : `${bTitle} ${prep} ${trimText} TRIMESTRE`;
    }
  }
  if (!isPrimaryDoc && (!bulletinHeaderData?.titre_bulletin || ['BULLETIN DE NOTES', 'BULLETIN'].includes(String(bulletinHeaderData.titre_bulletin).trim().toUpperCase()))) {
    customTitle = `BULLETIN DE NOTES DE ${trimText} TRIMESTRE`;
  }

  doc.setFillColor(themeRgb[0], themeRgb[1], themeRgb[2]);
  doc.roundedRect(15, 76.5, 180, 6.5, 1.5, 1.5, 'F');
  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(255, 255, 255);
  doc.text(customTitle, 105, 81.0, { align: 'center' });
  doc.setTextColor(0, 0, 0);

  // Filter & Order Subjects exactly as in Grades.tsx
  const visibleMatieresConfig = parseJsonArray(bulletinHeaderData?.matieres_visibles);
  const customMatieresOrdre = parseJsonArray(bulletinHeaderData?.matieres_ordre);

  const classMatieresList = Array.isArray(classeDetails?.matieres) ? classeDetails.matieres : [];
  const classMatiereIds = new Set(classMatieresList.map((m: any) => Number(m.matiere_id || m.id)));

  let sourceSubjects: any[] = Array.isArray(trimesterMetrics?.subjectsGrades)
    ? [...trimesterMetrics.subjectsGrades]
    : [];

  // Fallback if subjectsGrades is empty (e.g. previewing before any grades are imported)
  if (sourceSubjects.length === 0 && classMatieresList.length > 0) {
    sourceSubjects = classMatieresList.map((m: any) => ({
      matiere_id: Number(m.matiere_id || m.id),
      matiere_nom: m.matiere_nom || m.nom || 'Matière',
      parent_id: m.parent_id || null,
      categorie: m.categorie || null,
      est_disciplinaire: m.est_disciplinaire,
      base_sur: m.base_sur || m.sur || gradingScale,
      sur: m.sur || m.base_sur || gradingScale,
      noteObtenue: null,
      notePerfectionnement: null,
      mi: null,
      d1: null,
      d2: null,
      moy: null,
      coef: Number(m.coefficient) > 0 ? Number(m.coefficient) : 1,
      moyCoef: null,
      appreciation: '-'
    }));
  }

  if (isPrimaryDoc) {
    sourceSubjects = sourceSubjects.filter((sg: any) => {
      if (isConduiteSubject(sg)) return false;
      const cat = String(sg.categorie || '').toLowerCase();
      if (cat.includes('collège') || cat.includes('lycée') || (cat.includes('secondaire') && !cat.includes('primaire'))) {
        return false;
      }
      if (visibleMatieresConfig && visibleMatieresConfig.length > 0) {
        return visibleMatieresConfig.includes(sg.matiere_id) ||
          visibleMatieresConfig.includes(String(sg.matiere_id)) ||
          visibleMatieresConfig.includes(sg.matiere_nom) ||
          visibleMatieresConfig.some((v: any) => typeof v === 'string' && v.toLowerCase() === String(sg.matiere_nom || '').toLowerCase()) ||
          (sg.parent_id && (visibleMatieresConfig.includes(sg.parent_id) || visibleMatieresConfig.includes(String(sg.parent_id))));
      }
      return true;
    });
  } else {
    sourceSubjects = sourceSubjects.filter((sg: any) => {
      if (classMatiereIds.size > 0 && !classMatiereIds.has(Number(sg.matiere_id))) return false;
      if (visibleMatieresConfig && visibleMatieresConfig.length > 0) {
        return visibleMatieresConfig.includes(sg.matiere_id) ||
          visibleMatieresConfig.includes(String(sg.matiere_id)) ||
          (sg.parent_id && (visibleMatieresConfig.includes(sg.parent_id) || visibleMatieresConfig.includes(String(sg.parent_id))));
      }
      return true;
    });
  }

  // Group and sort subjects: Parent followed by its children
  const groupedSubjects: any[] = [];
  let parents = sourceSubjects.filter(sg => !sg.parent_id);
  const children = sourceSubjects.filter(sg => sg.parent_id);

  const sortByOrder = (list: any[]) => {
    if (!customMatieresOrdre || customMatieresOrdre.length === 0) return list;
    return [...list].sort((a, b) => {
      const idxA = customMatieresOrdre.indexOf(a.matiere_id) !== -1
        ? customMatieresOrdre.indexOf(a.matiere_id)
        : customMatieresOrdre.indexOf(String(a.matiere_id));
      const idxB = customMatieresOrdre.indexOf(b.matiere_id) !== -1
        ? customMatieresOrdre.indexOf(b.matiere_id)
        : customMatieresOrdre.indexOf(String(b.matiere_id));
      if (idxA !== -1 && idxB !== -1) return idxA - idxB;
      if (idxA !== -1) return -1;
      if (idxB !== -1) return 1;
      return String(a.matiere_nom || '').localeCompare(String(b.matiere_nom || ''));
    });
  };

  parents = sortByOrder(parents);

  parents.forEach(p => {
    const subSubjects = sortByOrder(children.filter(c => Number(c.parent_id) === Number(p.matiere_id)));
    if (subSubjects.length > 0) {
      groupedSubjects.push({ ...p, isParent: true, subCount: subSubjects.length });
      subSubjects.forEach((s, idx) => {
        groupedSubjects.push({
          ...s,
          isChild: true,
          isFirstChild: idx === 0,
          subCount: subSubjects.length,
          parentNom: p.matiere_nom
        });
      });
    } else {
      groupedSubjects.push(p);
    }
  });

  // Orphaned children
  children.forEach(c => {
    if (!parents.find(p => Number(p.matiere_id) === Number(c.parent_id))) {
      groupedSubjects.push(c);
    }
  });

  // Grades Table
  const tableData: any[] = [];

  if (isPrimaryDoc) {
    groupedSubjects.forEach((sg) => {
      const noteObtVal = sg.noteObtenue !== null && sg.noteObtenue !== undefined
        ? Number(sg.noteObtenue)
        : (sg.mi !== null && sg.mi !== undefined ? Number(sg.mi) : null);
      const notePerfVal = sg.notePerfectionnement !== null && sg.notePerfectionnement !== undefined
        ? Number(sg.notePerfectionnement)
        : null;
      let noteTotVal = sg.moy !== null && sg.moy !== undefined ? Number(sg.moy) : null;

      if (noteTotVal === null && (noteObtVal !== null || notePerfVal !== null)) {
        noteTotVal = (noteObtVal || 0) + (notePerfVal || 0);
      }

      const noteObtStr = noteObtVal !== null && Number.isFinite(noteObtVal) ? formatAverage(noteObtVal) : '-';
      const notePerfStr = notePerfVal !== null && Number.isFinite(notePerfVal) ? formatAverage(notePerfVal) : '-';
      const noteTotStr = noteTotVal !== null && Number.isFinite(noteTotVal) ? formatAverage(noteTotVal) : '-';
      const baseSurStr = String(sg.base_sur || sg.sur || gradingScale);
      const validationStr = noteTotVal !== null && Number.isFinite(noteTotVal)
        ? (noteTotVal >= passingScore ? 'Validé' : 'Non validé')
        : '-';
      const appreciationStr = noteTotVal !== null && Number.isFinite(noteTotVal)
        ? (activeAppreciationRules ? getAppreciation(noteTotVal, gradingScale, activeAppreciationRules) : (sg.appreciation && sg.appreciation !== '-' ? sg.appreciation : getAppreciation(noteTotVal, gradingScale, activeAppreciationRules)))
        : '-';

      if (sg.isParent) {
        tableData.push([
          { content: formatPrimarySubjectName(sg.matiere_nom), colSpan: 7, styles: { fontStyle: 'bold', fillColor: [240, 245, 245], halign: 'left', textColor: [0, 0, 0] } }
        ]);
      } else if (sg.isChild) {
        tableData.push([
          `   • ${formatPrimarySubjectName(sg.matiere_nom)}`,
          noteObtStr,
          notePerfStr,
          noteTotStr,
          baseSurStr,
          validationStr,
          appreciationStr
        ]);
      } else {
        tableData.push([
          formatPrimarySubjectName(sg.matiere_nom),
          noteObtStr,
          notePerfStr,
          noteTotStr,
          baseSurStr,
          validationStr,
          appreciationStr
        ]);
      }
    });

    if (tableData.length === 0) {
      tableData.push([{ content: 'Aucune note disponible pour le moment', colSpan: 7, styles: { halign: 'center', fontStyle: 'italic', textColor: [0, 0, 0] } }]);
    }

    autoTable(doc, {
      startY: 83,
      margin: { left: 15, right: 15 },
      tableWidth: 180,
      head: [['DISCIPLINE / ACTIVITÉ', 'NOTE OBT.', 'NOTE PERF.', 'NOTE TOTALE', 'SUR', 'VALIDATION', 'APP.']],
      body: tableData,
      theme: 'grid',
      styles: {
        fontSize: 7.5,
        cellPadding: 1.6,
        overflow: 'linebreak',
        textColor: [0, 0, 0],
        lineColor: [210, 210, 210],
        lineWidth: 0.15
      },
      headStyles: {
        fillColor: themeRgb,
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        halign: 'center',
        fontSize: 7.5,
        cellPadding: 1.8
      },
      columnStyles: {
        0: { cellWidth: 64, halign: 'left' },
        1: { cellWidth: 17, halign: 'center' },
        2: { cellWidth: 17, halign: 'center' },
        3: { cellWidth: 22, halign: 'center', fontStyle: 'bold' },
        4: { cellWidth: 14, halign: 'center' },
        5: { cellWidth: 22, halign: 'center' },
        6: { cellWidth: 24, halign: 'center' }
      }
    });
  } else {
    groupedSubjects.forEach((sg) => {
      const rankStr = sg.rank && Number(sg.rank) > 0
        ? formatRankShort(Number(sg.rank), eleve?.sexe)
        : '-';
      const miStr = sg.mi !== null && sg.mi !== undefined && Number.isFinite(Number(sg.mi)) ? formatAverage(sg.mi) : '-';
      const d1Str = sg.d1 !== null && sg.d1 !== undefined && Number.isFinite(Number(sg.d1)) ? formatAverage(sg.d1) : '-';
      const d2Str = sg.d2 !== null && sg.d2 !== undefined && Number.isFinite(Number(sg.d2)) ? formatAverage(sg.d2) : '-';
      const moyStr = sg.moy !== null && sg.moy !== undefined && Number.isFinite(Number(sg.moy)) ? formatAverage(sg.moy) : '-';
      const coefStr = sg.coef !== undefined && sg.coef !== null ? String(sg.coef) : '-';
      const moyCoefStr = sg.moyCoef !== null && sg.moyCoef !== undefined && Number.isFinite(Number(sg.moyCoef)) ? formatAverage(sg.moyCoef) : '-';
      const appStr = sg.moy !== null && sg.moy !== undefined && Number.isFinite(Number(sg.moy))
        ? (activeAppreciationRules ? getAppreciation(sg.moy, gradingScale, activeAppreciationRules) : (sg.appreciation && sg.appreciation !== '-' ? sg.appreciation : getAppreciation(sg.moy, gradingScale, activeAppreciationRules)))
        : '-';

      if (sg.isChild) {
        if (sg.isFirstChild) {
          tableData.push([
            { content: sg.parentNom, rowSpan: sg.subCount, styles: { fontStyle: 'bold', halign: 'center', valign: 'middle', textColor: [0, 0, 0] } },
            String(sg.matiere_nom || '').replace(/^[\s\-•*]+\s*/, ''),
            miStr,
            d1Str,
            d2Str,
            moyStr,
            coefStr,
            moyCoefStr,
            rankStr,
            appStr
          ]);
        } else {
          tableData.push([
            String(sg.matiere_nom || '').replace(/^[\s\-•*]+\s*/, ''),
            miStr,
            d1Str,
            d2Str,
            moyStr,
            coefStr,
            moyCoefStr,
            rankStr,
            appStr
          ]);
        }
      } else if (!sg.isParent) {
        if (Number(sg.est_disciplinaire) === 1 || sg.est_disciplinaire === true || isConduiteSubject(sg)) {
          tableData.push([
            { content: sg.matiere_nom, colSpan: 2 },
            { content: 'Note Unique Disciplinaire', colSpan: 3, styles: { halign: 'center', fontStyle: 'italic', textColor: [0, 0, 0] } },
            moyStr,
            coefStr,
            moyCoefStr,
            rankStr,
            appStr
          ]);
        } else {
          tableData.push([
            { content: sg.matiere_nom, colSpan: 2 },
            miStr,
            d1Str,
            d2Str,
            moyStr,
            coefStr,
            moyCoefStr,
            rankStr,
            appStr
          ]);
        }
      }
    });

    if (tableData.length === 0) {
      tableData.push([{ content: 'Aucune note disponible pour ce trimestre', colSpan: 10, styles: { halign: 'center', fontStyle: 'italic', textColor: [0, 0, 0] } }]);
    }

    // Secondary Total Row (matching Grades.tsx style)
    const totalMoyCoefNum = Number(trimesterMetrics?.totalMoyCoef || 0);
    const totalCoefNum = Number(trimesterMetrics?.totalCoef || 0);
    tableData.push([
      { content: 'TOTAL :', colSpan: 2, styles: { fontStyle: 'bold', halign: 'center', fillColor: [240, 245, 245], textColor: [0, 0, 0] } },
      { content: '', colSpan: 3, styles: { fillColor: [240, 245, 245] } },
      { content: hasData ? formatAverage(totalMoyCoefNum) : '-', styles: { fontStyle: 'bold', halign: 'center', fillColor: [240, 245, 245], textColor: [0, 0, 0] } },
      { content: hasData ? totalCoefNum.toString() : '-', styles: { fontStyle: 'bold', halign: 'center', fillColor: [240, 245, 245], textColor: [0, 0, 0] } },
      { content: hasData ? formatAverage(totalMoyCoefNum) : '-', styles: { fontStyle: 'bold', halign: 'center', fillColor: [240, 245, 245], textColor: [0, 0, 0] } },
      { content: '', colSpan: 2, styles: { fillColor: [240, 245, 245] } }
    ]);

    autoTable(doc, {
      startY: 83,
      margin: { left: 15, right: 15 },
      tableWidth: 180,
      head: [['MATIÈRE', '', 'MI', 'DEV 1', 'DEV 2', 'MOY.', 'COEF.', 'MOY. COEF.', 'RANG', 'APP. DU PROF']],
      body: tableData,
      theme: 'grid',
      styles: { fontSize: 7.5, cellPadding: 1.8, textColor: [0, 0, 0], lineColor: [210, 210, 210], lineWidth: 0.15 },
      headStyles: { fillColor: themeRgb, textColor: [255, 255, 255], fontStyle: 'bold', halign: 'center' },
      columnStyles: {
        0: { cellWidth: 26, halign: 'left' },
        1: { cellWidth: 26, halign: 'left' },
        2: { halign: 'center' },
        3: { halign: 'center' },
        4: { halign: 'center' },
        5: { halign: 'center', fontStyle: 'bold' },
        6: { halign: 'center' },
        7: { halign: 'center', fontStyle: 'bold' },
        8: { halign: 'center' },
        9: { halign: 'center' }
      }
    });
  }

  // Helper to render digital stamp centered in director signature box
  const drawDirectorStamp = (sigY: number, sigBoxW: number, sigBoxH: number) => {
    const sigData = selectedBulletinStamp || bulletinHeaderData?.signature_tampon || bulletinHeaderData?.signature || schoolInfo?.signature || schoolInfo?.tampon || schoolInfo?.cachet;
    const showSignature = Boolean(selectedBulletinStamp) || bulletinHeaderData?.afficher_signature !== 0;

    if (showSignature && sigData && typeof sigData === 'string' && sigData.startsWith('data:image')) {
      try {
        const props = doc.getImageProperties ? doc.getImageProperties(sigData) : null;
        const natW = props?.width || 38;
        const natH = props?.height || 14;
        const maxW = selectedBulletinStamp ? 30 : 38;
        const maxH = selectedBulletinStamp ? 16 : 14;
        const scale = Math.min(maxW / natW, maxH / natH);
        const sigImgW = Math.max(1, natW * scale);
        const sigImgH = Math.max(1, natH * scale);
        const sigImgX = 108 + (sigBoxW - sigImgW) / 2;
        const sigImgY = sigY + 4.8 + (sigBoxH - 9.0 - sigImgH) / 2;
        const imgFmt = sigData.startsWith('data:image/jpeg') || sigData.startsWith('data:image/jpg') ? 'JPEG' : 'PNG';
        doc.addImage(sigData, imgFmt, sigImgX, sigImgY, sigImgW, sigImgH);
      } catch (sigErr) {
        console.warn('Could not embed signature image in PDF:', sigErr);
      }
    }
  };

  if (isPrimaryDoc) {
    // Primary & Maternelle Bottom Layout (exact match to Grades.tsx)
    const tableFinalY = doc.lastAutoTable?.finalY || 180;
    const targetBottomY = 282;
    const sigBoxH = 26;
    const sigY = targetBottomY - sigBoxH; // 256
    const sigBoxW = 87;
    const gap = 2.5;

    const availableAboveSig = Math.max(sigY - tableFinalY - (gap * 3), 45);
    const pointH = Math.min(Math.max(availableAboveSig * 0.22, 14), 18);
    const obsH = Math.min(Math.max(availableAboveSig * 0.44, 20), 32);
    const parentH = Math.min(Math.max(availableAboveSig - pointH - obsH, 18), 30);

    const pointY = tableFinalY + gap;
    const obsY = pointY + pointH + gap;
    const parentY = obsY + obsH + gap;

    // 1. POINT DE L'ÉVALUATION
    doc.setDrawColor(themeRgb[0], themeRgb[1], themeRgb[2]);
    doc.setLineWidth(0.35);
    doc.setFillColor(252, 252, 252);
    doc.roundedRect(15, pointY, 180, pointH, 1.2, 1.2, 'FD');

    doc.setFillColor(themeRgb[0], themeRgb[1], themeRgb[2]);
    doc.roundedRect(15, pointY, 180, 4.5, 1.2, 1.2, 'F');
    doc.setFontSize(8.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(255, 255, 255);
    doc.text("POINT DE L'ÉVALUATION", 105, pointY + 3.4, { align: 'center' });
    doc.setTextColor(0, 0, 0);

    const rankPrimStr = hasData ? formatRankPrimary(globalRank, eleve?.sexe) : '-';
    const pointLine1Y = pointY + 4.5 + (pointH - 4.5) * 0.38;
    const pointLine2Y = pointY + 4.5 + (pointH - 4.5) * 0.78;

    doc.setFontSize(8.5);
    doc.setFont('helvetica', 'normal');
    doc.text('Moyenne :', 20, pointLine1Y);
    doc.setFont('helvetica', 'bold');
    doc.text(hasData ? `${formatAverage(globalMoy)}` : '-', 38, pointLine1Y);
    doc.setFont('helvetica', 'normal');
    doc.text(`sur ${gradingScale}`, 49, pointLine1Y);

    doc.text('Rang :', 115, pointLine1Y);
    doc.setFont('helvetica', 'bold');
    doc.text(`${rankPrimStr}`, 127, pointLine1Y);
    doc.setFont('helvetica', 'normal');
    doc.text(`sur ${effectif} élève(s)`, 137, pointLine1Y);

    doc.text('Seuil :', 20, pointLine2Y);
    doc.setFont('helvetica', 'bold');
    doc.text(`${trimesterMetrics?.seuil || '-'}`, 32, pointLine2Y);

    doc.setFont('helvetica', 'normal');
    doc.text('Seuil Atteint :', 115, pointLine2Y);
    doc.setFont('helvetica', 'bold');
    const seuilAtt = trimesterMetrics?.seuilAtteint || '-';
    if (seuilAtt === 'Oui') {
      doc.setTextColor(16, 185, 129);
    } else if (seuilAtt === 'Non') {
      doc.setTextColor(239, 68, 68);
    } else {
      doc.setTextColor(0, 0, 0);
    }
    doc.text(`${seuilAtt}`, 138, pointLine2Y);
    doc.setTextColor(0, 0, 0);

    // 2. APPRÉCIATION & OBSERVATION DE L'ENSEIGNANT
    doc.setDrawColor(themeRgb[0], themeRgb[1], themeRgb[2]);
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(15, obsY, 180, obsH, 1.2, 1.2, 'FD');

    doc.setFillColor(themeRgb[0], themeRgb[1], themeRgb[2]);
    doc.roundedRect(15, obsY, 180, 4.5, 1.2, 1.2, 'F');
    doc.setFontSize(8.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(255, 255, 255);
    doc.text("APPRÉCIATION & OBSERVATION DE L'ENSEIGNANT", 105, obsY + 3.4, { align: 'center' });
    doc.setTextColor(0, 0, 0);

    doc.setFontSize(8.5);
    doc.setFont('helvetica', 'normal');
    doc.text('Appréciation :', 20, obsY + 8.8);
    doc.setFont('helvetica', 'bold');
    doc.text(`${hasData ? getAppreciation(globalMoy, gradingScale, activeAppreciationRules) : '-'}`, 43, obsY + 8.8);

    const obsDottedStart = obsY + 12.8;
    const obsLineStep = Math.max((obsH - 14.5) / 3.5, 3.2);
    doc.setFont('helvetica', 'normal');
    doc.text('Observation :', 20, obsDottedStart);
    doc.setDrawColor(180, 180, 180);
    doc.setLineWidth(0.2);
    doc.setLineDashPattern([0.8, 1.2], 0);
    doc.line(42, obsDottedStart, 190, obsDottedStart);
    for (let l = 1; l <= 3; l++) {
      const ly = obsDottedStart + obsLineStep * l;
      doc.line(20, ly, 190, ly);
    }
    doc.setLineDashPattern([], 0);

    // 3. AVIS DU PARENT / TUTEUR
    doc.setDrawColor(themeRgb[0], themeRgb[1], themeRgb[2]);
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(15, parentY, 180, parentH, 1.2, 1.2, 'FD');

    doc.setFillColor(themeRgb[0], themeRgb[1], themeRgb[2]);
    doc.roundedRect(15, parentY, 180, 4.5, 1.2, 1.2, 'F');
    doc.setFontSize(8.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(255, 255, 255);
    doc.text('AVIS DU PARENT / TUTEUR', 105, parentY + 3.4, { align: 'center' });
    doc.setTextColor(0, 0, 0);

    const parentDottedStart = parentY + 8.2;
    const parentLineStep = Math.max((parentH - 9.5) / 3.5, 3.2);
    doc.setDrawColor(180, 180, 180);
    doc.setLineWidth(0.2);
    doc.setLineDashPattern([0.8, 1.2], 0);
    for (let l = 0; l < 4; l++) {
      const ly = parentDottedStart + parentLineStep * l;
      doc.line(20, ly, 190, ly);
    }
    doc.setLineDashPattern([], 0);

    // 4. SIGNATURES
    doc.setDrawColor(themeRgb[0], themeRgb[1], themeRgb[2]);
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(15, sigY, sigBoxW, sigBoxH, 1.2, 1.2, 'FD');

    doc.setFillColor(themeRgb[0], themeRgb[1], themeRgb[2]);
    doc.roundedRect(15, sigY, sigBoxW, 4.5, 1.2, 1.2, 'F');
    doc.setFontSize(8.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(255, 255, 255);
    doc.text("VISA DE L'ENSEIGNANT(E)", 15 + sigBoxW / 2, sigY + 3.4, { align: 'center' });
    doc.setTextColor(0, 0, 0);

    const enseignantNom = bulletinHeaderData?.nom_prof_principal || classeDetails?.enseignant_nom || classeDetails?.professeur_principal || (classeDetails?.enseignant ? `${classeDetails.enseignant.prenom || ''} ${classeDetails.enseignant.nom || ''}`.trim() : '') || "L'Enseignant(e)";
    doc.setFontSize(8);
    doc.setFont('helvetica', 'bold');
    doc.text(enseignantNom, 15 + sigBoxW / 2, sigY + sigBoxH - 3.2, { align: 'center' });

    doc.setDrawColor(themeRgb[0], themeRgb[1], themeRgb[2]);
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(108, sigY, sigBoxW, sigBoxH, 1.2, 1.2, 'FD');

    doc.setFillColor(themeRgb[0], themeRgb[1], themeRgb[2]);
    doc.roundedRect(108, sigY, sigBoxW, 4.5, 1.2, 1.2, 'F');
    doc.setFontSize(8.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(255, 255, 255);
    const signTitle = bulletinHeaderData?.titre_directeur ? String(bulletinHeaderData.titre_directeur).toUpperCase() : 'LE DIRECTEUR';
    doc.text(signTitle, 108 + sigBoxW / 2, sigY + 3.4, { align: 'center' });
    doc.setTextColor(0, 0, 0);

    drawDirectorStamp(sigY, sigBoxW, sigBoxH);
    if (directorNom) {
      doc.setFontSize(8);
      doc.setFont('helvetica', 'bold');
      doc.text(directorNom, 108 + sigBoxW / 2, sigY + sigBoxH - 3.2, { align: 'center' });
    }
  } else {
    // Secondary Layout (exact match to Grades.tsx)
    const tableFinalY = doc.lastAutoTable?.finalY || 180;
    const targetBottomY = 282;
    const sigBoxH = 26;
    const sigY = targetBottomY - sigBoxH; // 256
    const sigBoxW = 87;
    const gap = 2.5;

    const availableAboveSig = Math.max(sigY - tableFinalY - (gap * 2), 45);
    const row1H = Math.min(Math.max(availableAboveSig * 0.52, 22), 34);
    const row2H = Math.min(Math.max(availableAboveSig - row1H, 20), 32);
    const row1Y = tableFinalY + gap;
    const row2Y = row1Y + row1H + gap;

    const t1 = allTrimesters?.[1];
    const t2 = allTrimesters?.[2];
    const t3 = allTrimesters?.[3];

    // 1. ROW 1: RAPPORT TRIMESTRIEL (Left: 120mm) & BILAN CATÉGORIEL (Right: 57mm)
    const rapportX = 15;
    const rapportW = 120;
    doc.setDrawColor(themeRgb[0], themeRgb[1], themeRgb[2]);
    doc.setLineWidth(0.3);
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(rapportX, row1Y, rapportW, row1H, 1.2, 1.2, 'FD');

    doc.setFillColor(themeRgb[0], themeRgb[1], themeRgb[2]);
    doc.roundedRect(rapportX, row1Y, rapportW, 4.5, 1.2, 1.2, 'F');
    doc.setFontSize(8.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(255, 255, 255);
    doc.text('RAPPORT TRIMESTRIEL', rapportX + rapportW / 2, row1Y + 3.4, { align: 'center' });
    doc.setTextColor(0, 0, 0);

    const colW = rapportW / 4;
    const headerRowY = row1Y + 8.2;
    doc.setFontSize(7.5);
    doc.setFont('helvetica', 'bold');
    doc.setFillColor(245, 247, 248);
    doc.rect(rapportX + 1, row1Y + 5.0, rapportW - 2, 4.5, 'F');
    doc.text('PÉRIODE', rapportX + colW * 0.5, headerRowY, { align: 'center' });
    doc.text('MOYENNE', rapportX + colW * 1.5, headerRowY, { align: 'center' });
    doc.text('RANG', rapportX + colW * 2.5, headerRowY, { align: 'center' });
    doc.text('APPRÉCIATION', rapportX + colW * 3.5, headerRowY, { align: 'center' });

    const dataRowY = row1Y + 13.5;
    doc.setFontSize(8);
    doc.setFont('helvetica', 'normal');

    if (trimestre === 1) {
      doc.text('1er Trimestre', rapportX + colW * 0.5, dataRowY, { align: 'center' });
      doc.setFont('helvetica', 'bold');
      doc.text(hasData ? formatAverage(globalMoy) : '-', rapportX + colW * 1.5, dataRowY, { align: 'center' });
      doc.text(studentRankStr, rapportX + colW * 2.5, dataRowY, { align: 'center' });
      doc.setFont('helvetica', 'normal');
      doc.text(hasData ? getAppreciation(globalMoy, gradingScale, activeAppreciationRules) : '-', rapportX + colW * 3.5, dataRowY, { align: 'center' });
    } else if (trimestre === 2) {
      const t1Has = Boolean(t1?.hasData);
      doc.text('1er Trim.', rapportX + colW * 0.5, dataRowY - 1, { align: 'center' });
      doc.text(t1Has ? formatAverage(t1!.globalMoy) : '-', rapportX + colW * 1.5, dataRowY - 1, { align: 'center' });
      doc.text(t1Has ? formatRankShort(t1!.rank, eleve?.sexe) : '-', rapportX + colW * 2.5, dataRowY - 1, { align: 'center' });
      doc.text(t1Has ? getAppreciation(t1!.globalMoy, gradingScale, activeAppreciationRules) : '-', rapportX + colW * 3.5, dataRowY - 1, { align: 'center' });

      doc.text('2ème Trim.', rapportX + colW * 0.5, dataRowY + 3.8, { align: 'center' });
      doc.setFont('helvetica', 'bold');
      doc.text(hasData ? formatAverage(globalMoy) : '-', rapportX + colW * 1.5, dataRowY + 3.8, { align: 'center' });
      doc.text(studentRankStr, rapportX + colW * 2.5, dataRowY + 3.8, { align: 'center' });
      doc.setFont('helvetica', 'normal');
      doc.text(hasData ? getAppreciation(globalMoy, gradingScale, activeAppreciationRules) : '-', rapportX + colW * 3.5, dataRowY + 3.8, { align: 'center' });
    } else {
      const t1Has = Boolean(t1?.hasData);
      const t2Has = Boolean(t2?.hasData);
      doc.text('1er Trim.', rapportX + colW * 0.5, dataRowY - 2.2, { align: 'center' });
      doc.text(t1Has ? formatAverage(t1!.globalMoy) : '-', rapportX + colW * 1.5, dataRowY - 2.2, { align: 'center' });
      doc.text(t1Has ? formatRankShort(t1!.rank, eleve?.sexe) : '-', rapportX + colW * 2.5, dataRowY - 2.2, { align: 'center' });
      doc.text(t1Has ? getAppreciation(t1!.globalMoy, gradingScale, activeAppreciationRules) : '-', rapportX + colW * 3.5, dataRowY - 2.2, { align: 'center' });

      doc.text('2ème Trim.', rapportX + colW * 0.5, dataRowY + 1.8, { align: 'center' });
      doc.text(t2Has ? formatAverage(t2!.globalMoy) : '-', rapportX + colW * 1.5, dataRowY + 1.8, { align: 'center' });
      doc.text(t2Has ? formatRankShort(t2!.rank, eleve?.sexe) : '-', rapportX + colW * 2.5, dataRowY + 1.8, { align: 'center' });
      doc.text(t2Has ? getAppreciation(t2!.globalMoy, gradingScale, activeAppreciationRules) : '-', rapportX + colW * 3.5, dataRowY + 1.8, { align: 'center' });

      doc.text('3ème Trim.', rapportX + colW * 0.5, dataRowY + 5.8, { align: 'center' });
      doc.setFont('helvetica', 'bold');
      doc.text(hasData ? formatAverage(globalMoy) : '-', rapportX + colW * 1.5, dataRowY + 5.8, { align: 'center' });
      doc.text(studentRankStr, rapportX + colW * 2.5, dataRowY + 5.8, { align: 'center' });
      doc.setFont('helvetica', 'normal');
      doc.text(hasData ? getAppreciation(globalMoy, gradingScale, activeAppreciationRules) : '-', rapportX + colW * 3.5, dataRowY + 5.8, { align: 'center' });
    }

    // Class Performance Bar at bottom of Rapport Trimestriel
    const classStatY = row1Y + row1H - 2.6;
    doc.setFillColor(245, 247, 248);
    doc.rect(rapportX + 1, row1Y + row1H - 5.5, rapportW - 2, 4.8, 'F');
    doc.setFontSize(7.2);
    doc.setFont('helvetica', 'normal');
    doc.text(`Forte moy. : ${forteMoyenne > 0 ? formatAverage(forteMoyenne) : '0,00'}`, rapportX + 5, classStatY);
    doc.text(`Faible moy. : ${faibleMoyenne > 0 ? formatAverage(faibleMoyenne) : '0,00'}`, rapportX + 46, classStatY);
    doc.setFont('helvetica', 'bold');
    doc.text(`Moy. Classe : ${moyenneClasse > 0 ? formatAverage(moyenneClasse) : '0,00'}`, rapportX + 86, classStatY);

    // BILAN CATÉGORIEL (Right: 57mm)
    const bilanX = rapportX + rapportW + 3;
    const bilanW = 57;
    doc.setDrawColor(themeRgb[0], themeRgb[1], themeRgb[2]);
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(bilanX, row1Y, bilanW, row1H, 1.2, 1.2, 'FD');

    doc.setFillColor(themeRgb[0], themeRgb[1], themeRgb[2]);
    doc.roundedRect(bilanX, row1Y, bilanW, 4.5, 1.2, 1.2, 'F');
    doc.setFontSize(8.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(255, 255, 255);
    doc.text('BILAN CATÉGORIEL', bilanX + bilanW / 2, row1Y + 3.4, { align: 'center' });
    doc.setTextColor(0, 0, 0);

    const litMoy = calculateCategoryAverage(trimesterMetrics?.subjectsGrades || [], 'Littéraire');
    const sciMoy = calculateCategoryAverage(trimesterMetrics?.subjectsGrades || [], 'Scientifique');
    const autMoy = calculateCategoryAverage(trimesterMetrics?.subjectsGrades || [], 'Autres');

    const bilanStep = (row1H - 7.5) / 3;
    doc.setFontSize(8);
    doc.setFont('helvetica', 'normal');
    doc.text('Disciplines Littéraires :', bilanX + 4, row1Y + 7.5 + bilanStep * 0.5);
    doc.setFont('helvetica', 'bold');
    doc.text(litMoy !== '-' ? `${litMoy} / ${gradingScale}` : '-', bilanX + bilanW - 4, row1Y + 7.5 + bilanStep * 0.5, { align: 'right' });

    doc.setFont('helvetica', 'normal');
    doc.text('Disciplines Scientifiques :', bilanX + 4, row1Y + 7.5 + bilanStep * 1.5);
    doc.setFont('helvetica', 'bold');
    doc.text(sciMoy !== '-' ? `${sciMoy} / ${gradingScale}` : '-', bilanX + bilanW - 4, row1Y + 7.5 + bilanStep * 1.5, { align: 'right' });

    doc.setFont('helvetica', 'normal');
    doc.text('Autres disciplines :', bilanX + 4, row1Y + 7.5 + bilanStep * 2.5);
    doc.setFont('helvetica', 'bold');
    doc.text(autMoy !== '-' ? `${autMoy} / ${gradingScale}` : '-', bilanX + bilanW - 4, row1Y + 7.5 + bilanStep * 2.5, { align: 'right' });

    const studentMentions = (mentions || []).find((m: any) =>
      Number(m.eleve_id) === Number(eleve?.id) && Number(m.trimestre) === Number(trimestre)
    ) || {};

    const conseilItems = [
      { label: 'Assiduité', key: 'assiduite' },
      { label: 'Discipline', key: 'discipline' },
      { label: "Tableau d'Honneur", key: 'tableau_honneur' },
      { label: 'Félicitations', key: 'felicitations' },
      { label: 'Encouragements', key: 'encouragements' }
    ];

    // 2. ROW 2: T3 (BILAN ANNUEL & CONSEIL) vs T1/T2 (CONSEIL & OBSERVATION)
    if (trimestre === 3) {
      const bilanAnnuelX = 15;
      const bilanAnnuelW = 96;
      doc.setDrawColor(themeRgb[0], themeRgb[1], themeRgb[2]);
      doc.setFillColor(255, 255, 255);
      doc.roundedRect(bilanAnnuelX, row2Y, bilanAnnuelW, row2H, 1.2, 1.2, 'FD');

      doc.setFillColor(themeRgb[0], themeRgb[1], themeRgb[2]);
      doc.roundedRect(bilanAnnuelX, row2Y, bilanAnnuelW, 4.5, 1.2, 1.2, 'F');
      doc.setFontSize(8.5);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(255, 255, 255);
      doc.text('BILAN ANNUEL & DÉCISION', bilanAnnuelX + bilanAnnuelW / 2, row2Y + 3.4, { align: 'center' });
      doc.setTextColor(0, 0, 0);

      const t1Val = t1?.hasData ? Number(t1.globalMoy) : null;
      const t2Val = t2?.hasData ? Number(t2.globalMoy) : null;
      const t3Val = (t3?.hasData ? Number(t3.globalMoy) : (hasData ? globalMoy : null));
      const validAnnuals = [t1Val, t2Val, t3Val].filter((v): v is number => v !== null && Number.isFinite(v));
      const annualMoy = validAnnuals.length > 0 ? validAnnuals.reduce((a, b) => a + b, 0) / validAnnuals.length : 0;

      const bStep = (row2H - 7) / 3;
      doc.setFontSize(7.8);
      doc.setFont('helvetica', 'normal');
      doc.text('Moy. T1 :', bilanAnnuelX + 4, row2Y + 7 + bStep * 0.4);
      doc.setFont('helvetica', 'bold');
      doc.text(t1Val !== null ? formatAverage(t1Val) : '-', bilanAnnuelX + 22, row2Y + 7 + bStep * 0.4);

      doc.setFont('helvetica', 'normal');
      doc.text('Moy. T2 :', bilanAnnuelX + 4, row2Y + 7 + bStep * 1.3);
      doc.setFont('helvetica', 'bold');
      doc.text(t2Val !== null ? formatAverage(t2Val) : '-', bilanAnnuelX + 22, row2Y + 7 + bStep * 1.3);

      doc.setFont('helvetica', 'normal');
      doc.text('Moy. T3 :', bilanAnnuelX + 4, row2Y + 7 + bStep * 2.2);
      doc.setFont('helvetica', 'bold');
      doc.text(t3Val !== null ? formatAverage(t3Val) : '-', bilanAnnuelX + 22, row2Y + 7 + bStep * 2.2);

      doc.setDrawColor(220, 220, 220);
      doc.line(bilanAnnuelX + 38, row2Y + 5.5, bilanAnnuelX + 38, row2Y + row2H - 1.5);

      doc.setFontSize(8.5);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(0, 0, 0);
      doc.text('MOY. ANNUELLE :', bilanAnnuelX + 42, row2Y + 9.5);
      doc.setFontSize(10);
      doc.setTextColor(themeRgb[0], themeRgb[1], themeRgb[2]);
      doc.text(validAnnuals.length > 0 ? `${formatAverage(annualMoy)} / ${gradingScale}` : '-', bilanAnnuelX + bilanAnnuelW - 4, row2Y + 9.5, { align: 'right' });

      const decision = validAnnuals.length === 0 ? 'EN COURS' : (annualMoy >= passingScore ? 'ADMIS(E)' : 'REDOUBLE');
      const badgeW = 48;
      const badgeH = 7.5;
      const badgeX = bilanAnnuelX + 42 + (bilanAnnuelW - 42 - badgeW) / 2;
      const badgeY = row2Y + 14.5;

      if (decision === 'ADMIS(E)') {
        doc.setFillColor(209, 250, 229);
        doc.setDrawColor(16, 185, 129);
        doc.setTextColor(6, 95, 70);
      } else if (decision === 'REDOUBLE') {
        doc.setFillColor(254, 226, 226);
        doc.setDrawColor(239, 68, 68);
        doc.setTextColor(153, 27, 27);
      } else {
        doc.setFillColor(245, 247, 248);
        doc.setDrawColor(160, 160, 160);
        doc.setTextColor(0, 0, 0);
      }
      doc.roundedRect(badgeX, badgeY, badgeW, badgeH, 1.5, 1.5, 'FD');
      doc.setFontSize(9);
      doc.setFont('helvetica', 'bold');
      doc.text(decision, badgeX + badgeW / 2, badgeY + 5.2, { align: 'center' });
      doc.setTextColor(0, 0, 0);

      // CONSEIL DE CLASSE (Right: 81mm)
      const conseilX = bilanAnnuelX + bilanAnnuelW + 3;
      const conseilW = 81;
      doc.setDrawColor(themeRgb[0], themeRgb[1], themeRgb[2]);
      doc.setFillColor(255, 255, 255);
      doc.roundedRect(conseilX, row2Y, conseilW, row2H, 1.2, 1.2, 'FD');

      doc.setFillColor(themeRgb[0], themeRgb[1], themeRgb[2]);
      doc.roundedRect(conseilX, row2Y, conseilW, 4.5, 1.2, 1.2, 'F');
      doc.setFontSize(8.5);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(255, 255, 255);
      doc.text('CONSEIL DE CLASSE', conseilX + conseilW / 2, row2Y + 3.4, { align: 'center' });
      doc.setTextColor(0, 0, 0);

      const itemStep = (row2H - 7) / conseilItems.length;
      doc.setFontSize(7.5);
      doc.setFont('helvetica', 'normal');
      conseilItems.forEach((item, i) => {
        const itemY = row2Y + 7.5 + i * itemStep;
        doc.text(item.label, conseilX + 4, itemY + 2.5);
        doc.setDrawColor(180, 180, 180);
        doc.roundedRect(conseilX + conseilW - 14, itemY, 10, 3.8, 0.8, 0.8);
        if (studentMentions[item.key] === 1) {
          doc.setFont('helvetica', 'bold');
          doc.text('X', conseilX + conseilW - 10.5, itemY + 2.8);
          doc.setFont('helvetica', 'normal');
        }
      });
    } else {
      // T1 / T2: Conseil de Classe (Left: 88mm) & Observation (Right: 89mm)
      const conseilX = 15;
      const conseilW = 88;
      doc.setDrawColor(themeRgb[0], themeRgb[1], themeRgb[2]);
      doc.setFillColor(255, 255, 255);
      doc.roundedRect(conseilX, row2Y, conseilW, row2H, 1.2, 1.2, 'FD');

      doc.setFillColor(themeRgb[0], themeRgb[1], themeRgb[2]);
      doc.roundedRect(conseilX, row2Y, conseilW, 4.5, 1.2, 1.2, 'F');
      doc.setFontSize(8.5);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(255, 255, 255);
      doc.text('CONSEIL DE CLASSE', conseilX + conseilW / 2, row2Y + 3.4, { align: 'center' });
      doc.setTextColor(0, 0, 0);

      const itemStep = (row2H - 7) / conseilItems.length;
      doc.setFontSize(7.5);
      doc.setFont('helvetica', 'normal');
      conseilItems.forEach((item, i) => {
        const itemY = row2Y + 7.5 + i * itemStep;
        doc.text(item.label, conseilX + 4, itemY + 2.5);
        doc.setDrawColor(180, 180, 180);
        doc.roundedRect(conseilX + conseilW - 16, itemY, 12, 3.8, 0.8, 0.8);
        if (studentMentions[item.key] === 1) {
          doc.setFont('helvetica', 'bold');
          doc.text('X', conseilX + conseilW - 11.5, itemY + 2.8);
          doc.setFont('helvetica', 'normal');
        }
      });

      const obsX = conseilX + conseilW + 3;
      const obsW = 89;
      doc.setDrawColor(themeRgb[0], themeRgb[1], themeRgb[2]);
      doc.setFillColor(255, 255, 255);
      doc.roundedRect(obsX, row2Y, obsW, row2H, 1.2, 1.2, 'FD');

      doc.setFillColor(themeRgb[0], themeRgb[1], themeRgb[2]);
      doc.roundedRect(obsX, row2Y, obsW, 4.5, 1.2, 1.2, 'F');
      doc.setFontSize(8.5);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(255, 255, 255);
      doc.text('OBSERVATION / APPRÉCIATION GÉNÉRALE', obsX + obsW / 2, row2Y + 3.4, { align: 'center' });
      doc.setTextColor(0, 0, 0);

      const dottedStart = row2Y + 9.5;
      const dottedStep = (row2H - 12) / 2.5;
      doc.setDrawColor(180, 180, 180);
      doc.setLineWidth(0.2);
      doc.setLineDashPattern([0.8, 1.2], 0);
      for (let l = 0; l < 3; l++) {
        const ly = dottedStart + dottedStep * l;
        doc.line(obsX + 4, ly, obsX + obsW - 4, ly);
      }
      doc.setLineDashPattern([], 0);
    }

    // 3. ROW 3: SIGNATURES
    doc.setDrawColor(themeRgb[0], themeRgb[1], themeRgb[2]);
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(15, sigY, sigBoxW, sigBoxH, 1.2, 1.2, 'FD');

    doc.setFillColor(themeRgb[0], themeRgb[1], themeRgb[2]);
    doc.roundedRect(15, sigY, sigBoxW, 4.5, 1.2, 1.2, 'F');
    doc.setFontSize(8.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(255, 255, 255);
    const profTitle = bulletinHeaderData?.titre_prof_principal || 'LE PROFESSEUR PRINCIPAL';
    doc.text(String(profTitle).toUpperCase(), 15 + sigBoxW / 2, sigY + 3.4, { align: 'center' });
    doc.setTextColor(0, 0, 0);

    const profNom = bulletinHeaderData?.nom_prof_principal || classeDetails?.professeur_principal || classeDetails?.enseignant_nom || (classeDetails?.enseignant ? `${classeDetails.enseignant.prenom || ''} ${classeDetails.enseignant.nom || ''}`.trim() : '') || '';
    if (profNom) {
      doc.setFontSize(8);
      doc.setFont('helvetica', 'bold');
      doc.text(profNom, 15 + sigBoxW / 2, sigY + sigBoxH - 3.2, { align: 'center' });
    }

    doc.setDrawColor(themeRgb[0], themeRgb[1], themeRgb[2]);
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(108, sigY, sigBoxW, sigBoxH, 1.2, 1.2, 'FD');

    doc.setFillColor(themeRgb[0], themeRgb[1], themeRgb[2]);
    doc.roundedRect(108, sigY, sigBoxW, 4.5, 1.2, 1.2, 'F');
    doc.setFontSize(8.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(255, 255, 255);
    const signTitle = bulletinHeaderData?.titre_directeur ? String(bulletinHeaderData.titre_directeur).toUpperCase() : "LE CHEF D'ÉTABLISSEMENT";
    doc.text(signTitle, 108 + sigBoxW / 2, sigY + 3.4, { align: 'center' });
    doc.setTextColor(0, 0, 0);

    drawDirectorStamp(sigY, sigBoxW, sigBoxH);
    if (directorNom) {
      doc.setFontSize(8);
      doc.setFont('helvetica', 'bold');
      doc.text(directorNom, 108 + sigBoxW / 2, sigY + sigBoxH - 3.2, { align: 'center' });
    }
  }

  // Security Footer Line under main frame (pure black for optimal print clarity)
  doc.setFontSize(6.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(0, 0, 0);
  doc.text("Document officiel certifié • Scannez le QR Code pour vérifier l'authenticité numérique de ce bulletin", 105, 290.5, { align: 'center' });

  // EXCLU(E) Stamp (Secondary only)
  if (isActuallyExclu) {
    doc.saveGraphicsState();
    try {
      if (typeof doc.GState !== 'undefined') {
        doc.setGState(new doc.GState({ opacity: 0.85 }));
      }
    } catch { /* ignore */ }
    doc.setTextColor(220, 38, 38);
    doc.setFontSize(60);
    doc.setFont('helvetica', 'bold');
    doc.text('EXCLU(E)', 105, 180, { align: 'center', angle: 25 });
    doc.restoreGraphicsState();
  }

  return doc;
};

export const generateOfficialBulletinPreviewBlobUrl = async (params: OfficialBulletinParams): Promise<string> => {
  const doc = await generateOfficialBulletinPdf(params);
  const blob = doc.output('blob');
  return URL.createObjectURL(blob);
};

export const downloadOfficialBulletinPdf = async (params: OfficialBulletinParams, filename?: string): Promise<void> => {
  const doc = await generateOfficialBulletinPdf(params);
  const safeName = `${params.eleve?.nom || 'Eleve'}_${params.eleve?.prenom || ''}`.trim().replace(/[^a-zA-Z0-9]/g, '_');
  const outName = filename || `Bulletin_T${params.trimestre}_${safeName}.pdf`;
  try {
    const blob = doc.output('blob');
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = outName;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 1000);
  } catch {
    doc.save(outName);
  }
};
