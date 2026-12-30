import { jsPDF } from './compressedPdf';
import autoTable from 'jspdf-autotable';
import { generateQRCodeDataUrl } from './qrAuth';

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

export const getAppreciation = (moy: number | null, gradingScale = 20): string => {
  if (moy === null || moy === undefined || !Number.isFinite(Number(moy))) return '-';
  const ratio = gradingScale > 0 ? (Number(moy) / gradingScale) * 20 : Number(moy);
  if (ratio >= 16) return 'Très Bien';
  if (ratio >= 14) return 'Bien';
  if (ratio >= 12) return 'Assez Bien';
  if (ratio >= 10) return 'Passable';
  if (ratio >= 8) return 'Médiocre';
  return 'Insuffisant';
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
  return `— ${upper}`;
};

export interface SubjectGradeResult {
  matiere_id: number;
  matiere_nom: string;
  parent_id?: number | null;
  categorie?: string | null;
  est_disciplinaire?: number | boolean;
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
    const seuil = pct === null ? '-' : pct >= 67 ? 'S3' : pct >= 50 ? 'S2' : 'S1';

    return {
      matiere_id: Number(m.matiere_id),
      matiere_nom: m.matiere_nom || m.nom || 'Matière',
      parent_id: m.parent_id || null,
      categorie: m.categorie || null,
      est_disciplinaire: m.est_disciplinaire,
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
  const globalPct = gradingScale > 0 ? (globalMoy / gradingScale) * 100 : 0;

  return {
    subjectsGrades: finalGrades,
    globalMoy,
    totalMoyCoef,
    totalCoef,
    hasData: validGrades.length > 0,
    seuil: validGrades.length > 0 ? (globalPct >= 67 ? 'S3' : globalPct >= 50 ? 'S2' : 'S1') : '-',
    seuilAtteint: validGrades.length > 0 ? (globalPct >= 50 ? 'Oui' : 'Non') : '-'
  };
};

const hexToRgb = (hex?: string): [number, number, number] => {
  if (!hex || typeof hex !== 'string') return [15, 23, 42];
  const clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    return [
      parseInt(clean[0] + clean[0], 16) || 15,
      parseInt(clean[1] + clean[1], 16) || 23,
      parseInt(clean[2] + clean[2], 16) || 42
    ];
  }
  if (clean.length === 6) {
    return [
      parseInt(clean.substring(0, 2), 16) || 15,
      parseInt(clean.substring(2, 4), 16) || 23,
      parseInt(clean.substring(4, 6), 16) || 42
    ];
  }
  return [15, 23, 42];
};

const formatRank = (rank: number | undefined, sexe?: string): string => {
  if (!rank || rank <= 0) return '-';
  if (rank === 1) return sexe === 'F' ? '1ère' : '1er';
  return `${rank}ème`;
};

const formatNum = (val: number | null | undefined, digits = 2): string => {
  if (val === null || val === undefined || !Number.isFinite(Number(val))) return '-';
  return Number(val).toFixed(digits);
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
}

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
    passingScore = 10
  } = params;

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const isPrimaryDoc = isPrimaryOrMaternelleClass(classeDetails, classeDetails?.cycle);
  const themeRgb = hexToRgb(bulletinHeaderData?.couleur_principale || schoolInfo?.couleur_primaire || '#013efb');

  // Print-ideal outer black double frame
  doc.setDrawColor(0, 0, 0);
  doc.setLineWidth(0.5);
  doc.rect(10, 10, 190, 277);
  doc.setLineWidth(0.2);
  doc.rect(11.5, 11.5, 187, 274);

  // Subtle diagonal watermark motif for official authenticity
  const schoolName = (bulletinHeaderData?.nom_ecole || schoolInfo?.nom || 'ÉTABLISSEMENT SCOLAIRE').toUpperCase();
  doc.saveGraphicsState();
  try {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(34);
    doc.setTextColor(242, 244, 247);
    doc.text(schoolName.slice(0, 28), 105, 165, { align: 'center', angle: 35 });
  } catch { /* ignore */ }
  doc.restoreGraphicsState();

  // Header left (Tutelle / Pays / Direction)
  const nomPays = (bulletinHeaderData?.nom_pays || schoolInfo?.pays || 'RÉPUBLIQUE DU BÉNIN').toUpperCase();
  const devisePays = bulletinHeaderData?.devise_pays || 'Fraternité - Justice - Travail';
  const ministere = (bulletinHeaderData?.ministere_tutelle || (isPrimaryDoc ? 'MINISTÈRE DES ENSEIGNEMENTS MATERNEL ET PRIMAIRE' : 'MINISTÈRE DES ENSEIGNEMENTS SECONDAIRE, TECHNIQUE ET DE LA FORMATION PROFESSIONNELLE')).toUpperCase();
  const dirDep = (bulletinHeaderData?.direction_departementale || '').toUpperCase();
  const inspection = (bulletinHeaderData?.inspection_zone || '').toUpperCase();

  doc.setTextColor(0, 0, 0);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.text(nomPays, 50, 18, { align: 'center' });
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(6.2);
  doc.text(devisePays, 50, 21.5, { align: 'center' });
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6);
  const minLines = doc.splitTextToSize(ministere, 66);
  doc.text(minLines, 50, 25.5, { align: 'center' });
  let leftY = 25.5 + minLines.length * 2.8;
  if (dirDep) {
    const depLines = doc.splitTextToSize(dirDep, 66);
    doc.setFontSize(5.6);
    doc.text(depLines, 50, leftY, { align: 'center' });
    leftY += depLines.length * 2.5;
  }
  if (inspection) {
    doc.setFontSize(5.5);
    doc.text(inspection, 50, leftY, { align: 'center' });
  }

  // Center Logo
  const logoSrc = bulletinHeaderData?.logo || schoolInfo?.logo;
  if (logoSrc && typeof logoSrc === 'string' && logoSrc.startsWith('data:image/')) {
    try {
      const fmt = logoSrc.startsWith('data:image/jpeg') || logoSrc.startsWith('data:image/jpg') ? 'JPEG' : 'PNG';
      doc.addImage(logoSrc, fmt, 93, 15, 24, 24);
    } catch { /* ignore */ }
  }

  // Header right (School info)
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  const nameLines = doc.splitTextToSize(schoolName, 68);
  doc.text(nameLines, 160, 18, { align: 'center' });
  let rightY = 18 + nameLines.length * 3.4;
  if (bulletinHeaderData?.statut_ecole) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.2);
    doc.text(bulletinHeaderData.statut_ecole, 160, rightY, { align: 'center' });
    rightY += 3;
  }
  if (bulletinHeaderData?.devise_ecole || schoolInfo?.slogan) {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(6);
    doc.text(bulletinHeaderData?.devise_ecole || schoolInfo?.slogan, 160, rightY, { align: 'center' });
    rightY += 3;
  }
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.1);
  const addr = bulletinHeaderData?.adresse || schoolInfo?.adresse || '';
  const tel = bulletinHeaderData?.telephone || schoolInfo?.telephone || '';
  const email = bulletinHeaderData?.email || schoolInfo?.email || '';
  const bp = bulletinHeaderData?.boite_postale || schoolInfo?.boite_postale || '';
  if (addr) {
    doc.text(addr, 160, rightY, { align: 'center' });
    rightY += 2.8;
  }
  const contactLine = [tel ? `Tél: ${tel}` : '', bp ? `BP: ${bp}` : ''].filter(Boolean).join(' • ');
  if (contactLine) {
    doc.text(contactLine, 160, rightY, { align: 'center' });
    rightY += 2.8;
  }
  if (email) {
    doc.text(email, 160, rightY, { align: 'center' });
  }

  // Divider below header
  doc.setDrawColor(themeRgb[0], themeRgb[1], themeRgb[2]);
  doc.setLineWidth(0.5);
  doc.line(15, 44.5, 195, 44.5);

  // Student identity box
  const infoY = 48;
  doc.setDrawColor(0, 0, 0);
  doc.setLineWidth(0.3);
  doc.roundedRect(15, infoY, 152, 24, 1.5, 1.5, 'S');

  const fullName = `${String(eleve?.nom || '').toUpperCase()} ${eleve?.prenom || ''}`.trim();
  const studentClassName = classeDetails?.nom || eleve?.classe_nom || '';
  const effectif = trimesterMetrics.effectif || classeDetails?.effectif || 0;
  const studentRankStr = formatRank(trimesterMetrics.rank, eleve?.sexe);
  const directorNom = bulletinHeaderData?.nom_directeur || schoolInfo?.nom_directeur || schoolInfo?.nom_fondateur || '';
  const anneeLibelle = schoolInfo?.annee_active || '2025-2026';

  doc.setFontSize(7.5);
  doc.setTextColor(0, 0, 0);
  const leftLabelX = 18;
  const leftColonX = 43;
  const leftValX = 45.5;
  const midX = 100;
  const midColonX = 123;
  const midValX = 125.5;

  const drawField = (lx: number, cx: number, vx: number, y: number, label: string, val: string) => {
    doc.setFont('helvetica', 'normal');
    doc.text(label, lx, y);
    doc.text(':', cx, y);
    doc.setFont('helvetica', 'bold');
    const clipped = val.length > 29 ? val.slice(0, 28) + '…' : val;
    doc.text(clipped || '-', vx, y);
  };

  drawField(leftLabelX, leftColonX, leftValX, infoY + 5, 'Nom & Prénoms', fullName);
  drawField(leftLabelX, leftColonX, leftValX, infoY + 10.5, 'Matricule', String(eleve?.matricule || '-'));
  drawField(leftLabelX, leftColonX, leftValX, infoY + 16, 'Né(e) le', eleve?.date_naissance ? `${eleve.date_naissance}${eleve?.lieu_naissance ? ' à ' + eleve.lieu_naissance : ''}` : '-');
  drawField(leftLabelX, leftColonX, leftValX, infoY + 21, 'Sexe / Statut', `${eleve?.sexe || '-'} • ${eleve?.redoublant ? 'Redoublant(e)' : 'Passant(e)'}`);

  drawField(midX, midColonX, midValX, infoY + 5, 'Classe', studentClassName);
  drawField(midX, midColonX, midValX, infoY + 10.5, 'Effectif', effectif > 0 ? `${effectif} élèves` : '-');
  drawField(midX, midColonX, midValX, infoY + 16, 'Année scolaire', anneeLibelle);
  drawField(midX, midColonX, midValX, infoY + 21, 'Trimestre', trimestre === 1 ? '1er Trimestre' : trimestre === 2 ? '2ème Trimestre' : '3ème Trimestre');

  // QR Code Authentication
  try {
    const qrDataUrl = await generateQRCodeDataUrl({
      docType: 'bulletin',
      docTitle: `Bulletin Scolaire - Trimestre ${trimestre}`,
      reference: `BUL-T${trimestre}-${eleve?.matricule || eleve?.id}`,
      schoolName,
      beneficiaryNom: eleve?.nom || '',
      beneficiaryPrenom: eleve?.prenom || '',
      matricule: eleve?.matricule || '',
      classe: studentClassName,
      anneeScolaire: anneeLibelle,
      trimestre,
      moyenne: trimesterMetrics.hasData ? trimesterMetrics.globalMoy.toFixed(2) : '0.00',
      rang: studentRankStr,
      dateEmission: new Date().toISOString().split('T')[0],
      signataire: directorNom || 'La Direction'
    }, { size: 140, margin: 0 });
    if (qrDataUrl) {
      const qrSize = 19.5;
      const qrX = 173;
      const qrY = 49.5;
      doc.setDrawColor(0, 0, 0);
      doc.setLineWidth(0.25);
      doc.roundedRect(qrX - 1.2, qrY - 1, qrSize + 2.4, qrSize + 4.8, 1, 1, 'S');
      doc.addImage(qrDataUrl, 'PNG', qrX, qrY, qrSize, qrSize);
      doc.setFontSize(5);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(0, 0, 0);
      doc.text('AUTHENTICITÉ', qrX + qrSize / 2, qrY + qrSize + 2.6, { align: 'center' });
    }
  } catch { /* ignore */ }

  // Title banner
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
  doc.roundedRect(15, 75.5, 180, 6.8, 1.5, 1.5, 'F');
  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(255, 255, 255);
  doc.text(customTitle, 105, 80.2, { align: 'center' });
  doc.setTextColor(0, 0, 0);

  // Check exclusion stamp
  const isExclu = exclusions.some(ex => Number(ex.trimestre) === Number(trimestre) && Number(ex.exclu) === 1);
  if (isExclu) {
    doc.saveGraphicsState();
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(46);
    doc.setTextColor(185, 28, 28);
    doc.text('EXCLU(E)', 105, 155, { align: 'center', angle: 30 });
    doc.restoreGraphicsState();
  }

  const rowsSubjects = trimesterMetrics.subjectsGrades.filter(sg => !sg.hasChildren);
  const signatureDataUrl = selectedBulletinStamp || bulletinHeaderData?.signature_tampon || schoolInfo?.cachet || null;
  const drawStamp = (x: number, y: number, w: number, h: number) => {
    if (!signatureDataUrl || typeof signatureDataUrl !== 'string' || !signatureDataUrl.startsWith('data:image/')) return false;
    try {
      const fmt = signatureDataUrl.startsWith('data:image/jpeg') || signatureDataUrl.startsWith('data:image/jpg') ? 'JPEG' : 'PNG';
      const props = (doc as any).getImageProperties ? doc.getImageProperties(signatureDataUrl) : null;
      const nw = props?.width || 1;
      const nh = props?.height || 1;
      const sc = Math.min(w / nw, h / nh);
      doc.addImage(signatureDataUrl, fmt, x + (w - nw * sc) / 2, y + (h - nh * sc) / 2, nw * sc, nh * sc);
      return true;
    } catch {
      return false;
    }
  };

  if (isPrimaryDoc) {
    const body = rowsSubjects.map(sg => {
      const parent = sg.parent_id ? trimesterMetrics.subjectsGrades.find(p => Number(p.matiere_id) === Number(sg.parent_id)) : null;
      const discipline = parent?.matiere_nom || sg.categorie || '-';
      const noteObt = sg.noteObtenue !== null && sg.noteObtenue !== undefined ? formatNum(sg.noteObtenue, 2) : '-';
      const notePerf = sg.notePerfectionnement !== null && sg.notePerfectionnement !== undefined ? formatNum(sg.notePerfectionnement, 2) : '-';
      const noteTot = sg.moy !== null && sg.moy !== undefined ? formatNum(sg.moy, 2) : '-';
      return [
        discipline,
        sg.matiere_nom,
        noteObt,
        notePerf,
        noteTot,
        sg.seuil || '-',
        sg.seuilAtteint || '-',
        sg.appreciation || '-'
      ];
    });

    autoTable(doc, {
      startY: 85,
      margin: { left: 15, right: 15 },
      head: [['DISCIPLINE', 'ACTIVITÉ', 'NOTE OBT.', 'PERF.', `TOTAL/${gradingScale}`, 'SEUIL', 'ATTEINT', 'APPRÉCIATION']],
      body: body.length > 0 ? body : [['-', 'Aucune note publiée pour cette évaluation', '-', '-', '-', '-', '-', '-']],
      theme: 'grid',
      styles: { fontSize: 7.5, cellPadding: 2, textColor: [0, 0, 0], lineColor: [0, 0, 0], lineWidth: 0.15 },
      headStyles: { fillColor: themeRgb, textColor: [255, 255, 255], fontStyle: 'bold', halign: 'center', fontSize: 7 },
      columnStyles: {
        0: { cellWidth: 32, fontStyle: 'bold' },
        1: { cellWidth: 44 },
        2: { halign: 'center', cellWidth: 16 },
        3: { halign: 'center', cellWidth: 14 },
        4: { halign: 'center', fontStyle: 'bold', cellWidth: 18 },
        5: { halign: 'center', cellWidth: 13 },
        6: { halign: 'center', cellWidth: 15 },
        7: { halign: 'center', cellWidth: 28 }
      }
    });

    const tableFinalY = (doc as any).lastAutoTable?.finalY || 180;
    const sigBoxH = 27;
    const sigY = 255;
    const gap = 3;
    const pointY = tableFinalY + gap;
    const pointH = 18;

    // POINT DE L'ÉVALUATION
    doc.setDrawColor(0, 0, 0);
    doc.setLineWidth(0.3);
    doc.roundedRect(15, pointY, 180, pointH, 1.2, 1.2, 'S');
    doc.setFillColor(themeRgb[0], themeRgb[1], themeRgb[2]);
    doc.roundedRect(15, pointY, 180, 4.8, 1.2, 1.2, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(8);
    doc.setFont('helvetica', 'bold');
    doc.text("POINT DE L'ÉVALUATION", 105, pointY + 3.5, { align: 'center' });
    doc.setTextColor(0, 0, 0);

    doc.setFontSize(8.2);
    doc.setFont('helvetica', 'normal');
    doc.text(`Moyenne : `, 20, pointY + 10);
    doc.setFont('helvetica', 'bold');
    doc.text(trimesterMetrics.hasData ? `${trimesterMetrics.globalMoy.toFixed(2)} / ${gradingScale}` : '-', 37, pointY + 10);
    doc.setFont('helvetica', 'normal');
    doc.text(`Rang : `, 85, pointY + 10);
    doc.setFont('helvetica', 'bold');
    doc.text(trimesterMetrics.hasData ? `${studentRankStr}${effectif ? ' / ' + effectif : ''}` : '-', 97, pointY + 10);
    doc.setFont('helvetica', 'normal');
    doc.text(`Seuil : `, 138, pointY + 10);
    doc.setFont('helvetica', 'bold');
    doc.text(`${trimesterMetrics.seuil || '-'} (${trimesterMetrics.seuilAtteint === 'Oui' ? 'Atteint' : trimesterMetrics.seuilAtteint === 'Non' ? 'Non atteint' : '-'})`, 150, pointY + 10);

    doc.setFont('helvetica', 'normal');
    doc.text(`Moy. Classe : `, 20, pointY + 15.2);
    doc.setFont('helvetica', 'bold');
    doc.text(trimesterMetrics.moyenneClasse ? `${trimesterMetrics.moyenneClasse.toFixed(2)} / ${gradingScale}` : '-', 42, pointY + 15.2);
    doc.setFont('helvetica', 'normal');
    doc.text(`Plus forte : `, 85, pointY + 15.2);
    doc.setFont('helvetica', 'bold');
    doc.text(trimesterMetrics.forteMoyenne ? trimesterMetrics.forteMoyenne.toFixed(2) : '-', 104, pointY + 15.2);
    doc.setFont('helvetica', 'normal');
    doc.text(`Plus faible : `, 138, pointY + 15.2);
    doc.setFont('helvetica', 'bold');
    doc.text(trimesterMetrics.faibleMoyenne ? trimesterMetrics.faibleMoyenne.toFixed(2) : '-', 158, pointY + 15.2);

    // Observations box
    const obsY = pointY + pointH + gap;
    const obsH = Math.max(18, Math.min(28, (sigY - obsY - gap * 2) * 0.55));
    doc.roundedRect(15, obsY, 180, obsH, 1.2, 1.2, 'S');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.text('APPRÉCIATION & OBSERVATIONS DE L\'ENSEIGNANT', 19, obsY + 4.8);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.text(trimesterMetrics.hasData ? getAppreciation(trimesterMetrics.globalMoy, gradingScale) : '—', 19, obsY + 11);

    // Parent opinion box
    const parentY = obsY + obsH + gap;
    const parentH = Math.max(16, sigY - parentY - gap);
    doc.roundedRect(15, parentY, 180, parentH, 1.2, 1.2, 'S');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.text('AVIS ET SIGNATURE DU PARENT / TUTEUR', 19, parentY + 4.8);

    // Signatures
    doc.roundedRect(15, sigY, 87, sigBoxH, 1.2, 1.2, 'S');
    doc.text("Le Maître / L'Enseignant(e)", 58.5, sigY + 5, { align: 'center' });
    if (classeDetails?.enseignant_nom) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7);
      doc.text(classeDetails.enseignant_nom, 58.5, sigY + 24, { align: 'center' });
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.roundedRect(108, sigY, 87, sigBoxH, 1.2, 1.2, 'S');
    doc.text(bulletinHeaderData?.titre_directeur || 'Le Directeur', 151.5, sigY + 5, { align: 'center' });
    drawStamp(130, sigY + 6.5, 43, 15);
    if (directorNom) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.2);
      doc.text(directorNom, 151.5, sigY + 24, { align: 'center' });
    }
  } else {
    // Secondary Layout
    const body = rowsSubjects.map(sg => [
      sg.matiere_nom,
      formatNum(sg.mi, 2),
      formatNum(sg.d1, 2),
      formatNum(sg.d2, 2),
      formatNum(sg.moy, 2),
      String(sg.coef || 1),
      formatNum(sg.moyCoef, 2),
      sg.rank ? formatRank(sg.rank, eleve?.sexe) : '-',
      sg.appreciation || '-'
    ]);

    autoTable(doc, {
      startY: 85,
      margin: { left: 15, right: 15 },
      head: [['MATIÈRE', 'MI', 'DEV 1', 'DEV 2', 'MOY.', 'COEF.', 'MOY. COEF.', 'RANG', 'APP. DU PROF']],
      body: body.length > 0 ? body : [['Aucune note publiée pour ce trimestre', '-', '-', '-', '-', '-', '-', '-', '-']],
      foot: [[
        'TOTAUX',
        '', '', '',
        trimesterMetrics.hasData ? trimesterMetrics.globalMoy.toFixed(2) : '-',
        trimesterMetrics.totalCoef > 0 ? String(trimesterMetrics.totalCoef) : '-',
        trimesterMetrics.totalMoyCoef > 0 ? trimesterMetrics.totalMoyCoef.toFixed(2) : '-',
        studentRankStr,
        getAppreciation(trimesterMetrics.hasData ? trimesterMetrics.globalMoy : null, gradingScale)
      ]],
      theme: 'grid',
      styles: { fontSize: 7.4, cellPadding: 2, textColor: [0, 0, 0], lineColor: [0, 0, 0], lineWidth: 0.15 },
      headStyles: { fillColor: themeRgb, textColor: [255, 255, 255], fontStyle: 'bold', halign: 'center', fontSize: 6.8 },
      footStyles: { fillColor: [241, 245, 249], textColor: [0, 0, 0], fontStyle: 'bold', halign: 'center', lineColor: [0, 0, 0], lineWidth: 0.2 },
      columnStyles: {
        0: { cellWidth: 48, fontStyle: 'bold' },
        1: { halign: 'center', cellWidth: 14 },
        2: { halign: 'center', cellWidth: 14 },
        3: { halign: 'center', cellWidth: 14 },
        4: { halign: 'center', fontStyle: 'bold', cellWidth: 15 },
        5: { halign: 'center', cellWidth: 13 },
        6: { halign: 'center', fontStyle: 'bold', cellWidth: 18 },
        7: { halign: 'center', cellWidth: 14 },
        8: { halign: 'center', cellWidth: 30 }
      }
    });

    const tableFinalY = (doc as any).lastAutoTable?.finalY || 180;
    const row1Y = tableFinalY + 3.5;
    const row1H = 26;

    // RAPPORT TRIMESTRIEL (Left: 120mm)
    const rapportX = 15;
    const rapportW = 120;
    doc.setDrawColor(0, 0, 0);
    doc.setLineWidth(0.3);
    doc.roundedRect(rapportX, row1Y, rapportW, row1H, 1.2, 1.2, 'S');
    doc.setFillColor(themeRgb[0], themeRgb[1], themeRgb[2]);
    doc.roundedRect(rapportX, row1Y, rapportW, 4.8, 1.2, 1.2, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.text('RAPPORT TRIMESTRIEL', rapportX + rapportW / 2, row1Y + 3.5, { align: 'center' });
    doc.setTextColor(0, 0, 0);

    const t1 = allTrimesters?.[1];
    const t2 = allTrimesters?.[2];
    const t3 = allTrimesters?.[3];
    const colW = rapportW / 4;
    doc.setFontSize(6.5);
    doc.setFont('helvetica', 'bold');
    doc.text('PÉRIODE', rapportX + colW * 0.5, row1Y + 9, { align: 'center' });
    doc.text('MOYENNE', rapportX + colW * 1.5, row1Y + 9, { align: 'center' });
    doc.text('RANG', rapportX + colW * 2.5, row1Y + 9, { align: 'center' });
    doc.text('APPRÉCIATION', rapportX + colW * 3.5, row1Y + 9, { align: 'center' });

    const drawTrimRow = (y: number, label: string, res?: StudentTrimesterResult) => {
      doc.setFont('helvetica', 'normal');
      doc.text(label, rapportX + colW * 0.5, y, { align: 'center' });
      doc.setFont('helvetica', 'bold');
      doc.text(res?.hasData ? `${res.globalMoy.toFixed(2)}/${gradingScale}` : '-', rapportX + colW * 1.5, y, { align: 'center' });
      doc.text(res?.hasData ? formatRank(res.rank, eleve?.sexe) : '-', rapportX + colW * 2.5, y, { align: 'center' });
      doc.text(res?.hasData ? getAppreciation(res.globalMoy, gradingScale) : '-', rapportX + colW * 3.5, y, { align: 'center' });
    };
    drawTrimRow(row1Y + 13.8, '1er Trimestre', trimestre >= 1 ? (trimestre === 1 ? trimesterMetrics : t1) : undefined);
    drawTrimRow(row1Y + 18.6, '2ème Trimestre', trimestre >= 2 ? (trimestre === 2 ? trimesterMetrics : t2) : undefined);
    drawTrimRow(row1Y + 23.4, '3ème Trimestre', trimestre >= 3 ? (trimestre === 3 ? trimesterMetrics : t3) : undefined);

    // BILAN CATÉGORIEL (Right: 57mm)
    const bilanX = 138;
    const bilanW = 57;
    doc.roundedRect(bilanX, row1Y, bilanW, row1H, 1.2, 1.2, 'S');
    doc.setFillColor(themeRgb[0], themeRgb[1], themeRgb[2]);
    doc.roundedRect(bilanX, row1Y, bilanW, 4.8, 1.2, 1.2, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.text('BILAN CATÉGORIEL', bilanX + bilanW / 2, row1Y + 3.5, { align: 'center' });
    doc.setTextColor(0, 0, 0);

    doc.setFontSize(6.8);
    doc.setFont('helvetica', 'normal');
    doc.text('Plus forte moy. classe :', bilanX + 3, row1Y + 10.5);
    doc.setFont('helvetica', 'bold');
    doc.text(trimesterMetrics.forteMoyenne ? trimesterMetrics.forteMoyenne.toFixed(2) : '-', bilanX + bilanW - 3, row1Y + 10.5, { align: 'right' });

    doc.setFont('helvetica', 'normal');
    doc.text('Plus faible moy. classe :', bilanX + 3, row1Y + 15.8);
    doc.setFont('helvetica', 'bold');
    doc.text(trimesterMetrics.faibleMoyenne ? trimesterMetrics.faibleMoyenne.toFixed(2) : '-', bilanX + bilanW - 3, row1Y + 15.8, { align: 'right' });

    doc.setFont('helvetica', 'normal');
    doc.text('Moyenne de la classe :', bilanX + 3, row1Y + 21.1);
    doc.setFont('helvetica', 'bold');
    doc.text(trimesterMetrics.moyenneClasse ? trimesterMetrics.moyenneClasse.toFixed(2) : '-', bilanX + bilanW - 3, row1Y + 21.1, { align: 'right' });

    // Row 2: CONSEIL DE CLASSE & BILAN ANNUEL
    const row2Y = row1Y + row1H + 3.5;
    const row2H = 24;
    const mentionObj = mentions.find(m => Number(m.trimestre) === Number(trimestre));
    const checkMark = (ok: boolean) => (ok ? '[X]' : '[ ]');

    doc.roundedRect(15, row2Y, 108, row2H, 1.2, 1.2, 'S');
    doc.setFillColor(themeRgb[0], themeRgb[1], themeRgb[2]);
    doc.roundedRect(15, row2Y, 108, 4.8, 1.2, 1.2, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.text('CONSEIL DE CLASSE', 69, row2Y + 3.5, { align: 'center' });
    doc.setTextColor(0, 0, 0);

    doc.setFontSize(7.2);
    doc.setFont('helvetica', 'bold');
    const isTH = Boolean(mentionObj?.tableau_honneur === 1 || (!mentionObj && trimesterMetrics.hasData && trimesterMetrics.rank && trimesterMetrics.rank <= 5));
    const isFel = Boolean(mentionObj?.felicitations === 1 || (!mentionObj && trimesterMetrics.hasData && trimesterMetrics.rank && trimesterMetrics.rank <= 3));
    const isEnc = Boolean(mentionObj?.encouragements === 1);
    doc.text(`${checkMark(isTH)} Tableau d'Honneur`, 19, row2Y + 11);
    doc.text(`${checkMark(isFel)} Félicitations`, 64, row2Y + 11);
    doc.text(`${checkMark(isEnc)} Encouragements`, 19, row2Y + 17);
    doc.text(`${checkMark(Boolean(mentionObj?.discipline === 1))} Blâme / Avert.`, 64, row2Y + 17);

    // BILAN ANNUEL & DÉCISION
    doc.roundedRect(126, row2Y, 69, row2H, 1.2, 1.2, 'S');
    doc.setFillColor(themeRgb[0], themeRgb[1], themeRgb[2]);
    doc.roundedRect(126, row2Y, 69, 4.8, 1.2, 1.2, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.2);
    doc.text('BILAN ANNUEL & DÉCISION', 160.5, row2Y + 3.5, { align: 'center' });
    doc.setTextColor(0, 0, 0);

    const validTrimMoys = [t1, t2, t3].filter(x => x && x.hasData).map(x => x!.globalMoy);
    const annualMoy = validTrimMoys.length > 0 ? validTrimMoys.reduce((a, b) => a + b, 0) / validTrimMoys.length : trimesterMetrics.globalMoy;
    doc.setFontSize(7.2);
    doc.setFont('helvetica', 'normal');
    doc.text('Moyenne annuelle :', 130, row2Y + 11);
    doc.setFont('helvetica', 'bold');
    doc.text(validTrimMoys.length > 0 ? `${annualMoy.toFixed(2)}/${gradingScale}` : '-', 191, row2Y + 11, { align: 'right' });

    doc.setFont('helvetica', 'normal');
    doc.text('Décision :', 130, row2Y + 17);
    doc.setFont('helvetica', 'bold');
    const decision = trimestre === 3 && validTrimMoys.length > 0
      ? (annualMoy >= passingScore ? 'Admis(e) en classe sup.' : 'Redouble')
      : 'En cours';
    doc.text(decision, 191, row2Y + 17, { align: 'right' });

    // Signatures at bottom
    const sigY = Math.max(row2Y + row2H + 4, 250);
    const sigH = 29;
    doc.roundedRect(15, sigY, 87, sigH, 1.2, 1.2, 'S');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.8);
    doc.text('Le Professeur Principal', 58.5, sigY + 5, { align: 'center' });
    if (classeDetails?.professeur_principal || classeDetails?.enseignant_nom) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7);
      doc.text(classeDetails.professeur_principal || classeDetails.enseignant_nom, 58.5, sigY + 25.5, { align: 'center' });
    }

    doc.roundedRect(108, sigY, 87, sigH, 1.2, 1.2, 'S');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.8);
    doc.text(bulletinHeaderData?.titre_directeur || 'Le Chef d\'Établissement', 151.5, sigY + 5, { align: 'center' });
    drawStamp(130, sigY + 6.5, 43, 16);
    if (directorNom) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.2);
      doc.text(directorNom, 151.5, sigY + 25.5, { align: 'center' });
    }
  }

  return doc;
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
