import { jsPDF } from './compressedPdf';
import autoTable from 'jspdf-autotable';

export type HonorAwardType =
  | 'tableau_honneur'
  | 'felicitations'
  | 'both'
  | 'separate_both'
  | 'matiere';

export interface HonorStudentEntry {
  id: number;
  matricule?: string;
  nom: string;
  prenom: string;
  sexe?: string;
  classe_nom: string;
  niveau?: string;
  cycleKey?: string;
  isPrimaryCycle?: boolean;
  rang: number;
  effectif?: number;
  moyenne: number;
  seuilLabel?: string;
  seuilAtteint?: boolean;
  mentionAuto?: string;
  matiere_nom?: string;
  scopeLabel?: string;
}

export interface HonorCertificateOptions {
  schoolName: string;
  schoolLogo?: string | null;
  schoolAddress?: string;
  schoolPhone?: string;
  schoolEmail?: string;
  schoolMotto?: string;
  republique?: string;
  ministere?: string;
  anneeScolaire: string;
  periodeLabel: string; // ex: "1er Trimestre" / "2e Semestre" / "Bilan Annuel"
  scopeTitle: string; // ex: "Classe de 6ème A" / "Promotion 6ème" / "Cycle Primaire"
  scopeCategory: 'classe' | 'promotion' | 'cycle' | 'ecole' | 'matiere';
  awardType: HonorAwardType;
  customTitle?: string;
  customCitation?: string;
  signatoryTitle?: string;
  signatoryName?: string;
  issueDate?: string;
  stampDataUrl?: string | null;
  gradingScale?: number;
  topN?: number;
  filename?: string;
}

export interface PalmaresSummarySection {
  title: string;
  subtitle?: string;
  isPrimaryCycle?: boolean;
  columnsLabel?: string;
  rows: HonorStudentEntry[];
}

const formatRank = (rank: number, sexe?: string): string => {
  if (rank === 1) return sexe === 'F' ? '1ère' : '1er';
  return `${rank}e`;
};

const formatScore = (val: number, scale = 20): string => {
  const num = Number.isFinite(val) ? val : 0;
  return `${num.toFixed(2).replace('.', ',')} / ${scale}`;
};

const detectImageFormat = (dataUrl: string): 'PNG' | 'JPEG' | 'WEBP' => {
  if (dataUrl.startsWith('data:image/jpeg') || dataUrl.startsWith('data:image/jpg')) return 'JPEG';
  if (dataUrl.startsWith('data:image/webp')) return 'WEBP';
  return 'PNG';
};

const tryAddImage = (
  doc: jsPDF,
  dataUrl: string | null | undefined,
  x: number,
  y: number,
  w: number,
  h: number
) => {
  if (!dataUrl || typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/')) return false;
  try {
    doc.addImage(dataUrl, detectImageFormat(dataUrl), x, y, w, h, undefined, 'FAST');
    return true;
  } catch {
    return false;
  }
};

const drawCornerOrnament = (doc: jsPDF, x: number, y: number, dx: number, dy: number, color: [number, number, number]) => {
  doc.setDrawColor(color[0], color[1], color[2]);
  doc.setLineWidth(0.7);
  doc.line(x, y, x + dx * 10, y);
  doc.line(x, y, x, y + dy * 10);
  doc.setLineWidth(0.35);
  doc.line(x + dx * 2, y + dy * 2, x + dx * 7, y + dy * 2);
  doc.line(x + dx * 2, y + dy * 2, x + dx * 2, y + dy * 7);
  doc.setFillColor(color[0], color[1], color[2]);
  doc.circle(x + dx * 2, y + dy * 2, 0.9, 'F');
};

const drawSingleCertificatePage = (
  doc: jsPDF,
  entry: HonorStudentEntry,
  options: HonorCertificateOptions,
  effectiveType: 'tableau_honneur' | 'felicitations' | 'both' | 'matiere'
) => {
  const pageW = 297;
  const pageH = 210;
  const cx = pageW / 2;
  const scale = options.gradingScale || 20;

  // Palette optimized for crisp printing on white paper
  const palettes: Record<typeof effectiveType, { primary: [number, number, number]; accent: [number, number, number]; lightTint: [number, number, number]; defaultTitle: string; defaultSubtitle: string }> = {
    tableau_honneur: {
      primary: [20, 42, 96],     // Deep navy
      accent: [146, 94, 6],      // Deep gold/bronze (crisp ink on paper)
      lightTint: [248, 245, 236],
      defaultTitle: "TABLEAU D'HONNEUR",
      defaultSubtitle: "CERTIFICAT DE MÉRITE ET D'EXCELLENCE SCOLAIRE",
    },
    felicitations: {
      primary: [6, 95, 70],      // Deep emerald
      accent: [146, 94, 6],      // Deep bronze/gold
      lightTint: [240, 248, 244],
      defaultTitle: "DIPLÔME DE FÉLICITATIONS",
      defaultSubtitle: "FÉLICITATIONS OFFICIELLES DU CONSEIL DE CLASSE",
    },
    both: {
      primary: [20, 42, 96],     // Deep navy
      accent: [6, 95, 70],       // Deep emerald
      lightTint: [243, 246, 250],
      defaultTitle: "TABLEAU D'HONNEUR & FÉLICITATIONS",
      defaultSubtitle: "DISTINCTION D'EXCELLENCE ACADÉMIQUE",
    },
    matiere: {
      primary: [67, 20, 120],    // Deep institutional purple
      accent: [146, 94, 6],      // Deep bronze/gold
      lightTint: [246, 244, 252],
      defaultTitle: `EXCELLENCE EN ${(entry.matiere_nom || 'MATIÈRE').toUpperCase()}`,
      defaultSubtitle: "DIPLÔME DU MEILLEUR RÉSULTAT DISCIPLINAIRE",
    },
  };

  const pal = palettes[effectiveType];

  // White base page (print-friendly)
  doc.setFillColor(255, 255, 255);
  doc.rect(0, 0, pageW, pageH, 'F');

  // Subtle decorative outer/inner frame (sharp lines, minimal ink)
  doc.setDrawColor(pal.primary[0], pal.primary[1], pal.primary[2]);
  doc.setLineWidth(2.4);
  doc.rect(9, 9, pageW - 18, pageH - 18, 'S');

  doc.setDrawColor(pal.accent[0], pal.accent[1], pal.accent[2]);
  doc.setLineWidth(0.7);
  doc.rect(12.5, 12.5, pageW - 25, pageH - 25, 'S');

  doc.setDrawColor(pal.primary[0], pal.primary[1], pal.primary[2]);
  doc.setLineWidth(0.35);
  doc.rect(14.5, 14.5, pageW - 29, pageH - 29, 'S');

  // Four corner flourishes
  drawCornerOrnament(doc, 16, 16, 1, 1, pal.accent);
  drawCornerOrnament(doc, pageW - 16, 16, -1, 1, pal.accent);
  drawCornerOrnament(doc, 16, pageH - 16, 1, -1, pal.accent);
  drawCornerOrnament(doc, pageW - 16, pageH - 16, -1, -1, pal.accent);

  // Header band: logo left, school identity centered, official badge right
  const hasLogo = tryAddImage(doc, options.schoolLogo, 24, 21, 22, 22);
  if (!hasLogo) {
    doc.setDrawColor(pal.primary[0], pal.primary[1], pal.primary[2]);
    doc.setLineWidth(0.5);
    doc.circle(35, 32, 9.5, 'S');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(pal.primary[0], pal.primary[1], pal.primary[2]);
    const initials = (options.schoolName || 'EP')
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map(w => w[0]?.toUpperCase() || '')
      .join('');
    doc.text(initials || 'EP', 35, 34, { align: 'center' });
  }

  let headerY = 25;
  if (options.republique) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(0, 0, 0);
    doc.text(options.republique.toUpperCase(), cx, headerY, { align: 'center' });
    headerY += 4.2;
  }
  if (options.ministere) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(0, 0, 0);
    doc.text(options.ministere, cx, headerY, { align: 'center' });
    headerY += 4.5;
  }

  doc.setFont('times', 'bold');
  doc.setFontSize(17);
  doc.setTextColor(pal.primary[0], pal.primary[1], pal.primary[2]);
  doc.text((options.schoolName || 'ÉTABLISSEMENT SCOLAIRE').toUpperCase(), cx, headerY + 2, { align: 'center', maxWidth: 185 });
  headerY += 7.5;

  const contactBits = [options.schoolAddress, options.schoolPhone, options.schoolEmail].filter(Boolean);
  if (contactBits.length > 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(0, 0, 0);
    doc.text(contactBits.join('  •  '), cx, headerY, { align: 'center', maxWidth: 195 });
    headerY += 4;
  }

  // Academic year badge on top right
  doc.setDrawColor(pal.accent[0], pal.accent[1], pal.accent[2]);
  doc.setFillColor(pal.lightTint[0], pal.lightTint[1], pal.lightTint[2]);
  doc.setLineWidth(0.5);
  doc.roundedRect(pageW - 66, 22, 42, 16, 2, 2, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  doc.setTextColor(0, 0, 0);
  doc.text('ANNÉE SCOLAIRE', pageW - 45, 27.5, { align: 'center' });
  doc.setFontSize(9.5);
  doc.setTextColor(pal.primary[0], pal.primary[1], pal.primary[2]);
  doc.text(options.anneeScolaire || '—', pageW - 45, 34, { align: 'center' });

  // Horizontal divider under header
  doc.setDrawColor(pal.accent[0], pal.accent[1], pal.accent[2]);
  doc.setLineWidth(0.8);
  doc.line(30, 47, pageW - 30, 47);

  // Main certificate title ribbon
  const titleText = (options.customTitle && options.customTitle.trim())
    ? options.customTitle.trim().toUpperCase()
    : pal.defaultTitle;

  doc.setFillColor(pal.primary[0], pal.primary[1], pal.primary[2]);
  doc.roundedRect(cx - 102, 53, 204, 16, 2.5, 2.5, 'F');
  doc.setFont('times', 'bold');
  doc.setFontSize(effectiveType === 'both' ? 16.5 : 20);
  doc.setTextColor(255, 255, 255);
  doc.text(titleText, cx, 63.5, { align: 'center', maxWidth: 196 });

  // Subtitle + Period
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(pal.accent[0], pal.accent[1], pal.accent[2]);
  doc.text(pal.defaultSubtitle, cx, 75.5, { align: 'center' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(0, 0, 0);
  const scopeLabel = entry.scopeLabel || options.scopeTitle;
  doc.text(`${options.periodeLabel}  •  ${scopeLabel}`, cx, 82.5, { align: 'center', maxWidth: 230 });

  // Lead-in sentence
  doc.setFont('times', 'italic');
  doc.setFontSize(12);
  doc.setTextColor(0, 0, 0);
  doc.text('La Direction et le Conseil de Classe décernent la présente distinction à :', cx, 94, { align: 'center' });

  // Student Name centerpiece
  const fullName = `${(entry.nom || '').toUpperCase()} ${entry.prenom || ''}`.trim();
  doc.setFont('times', 'bold');
  doc.setFontSize(26);
  doc.setTextColor(0, 0, 0);
  doc.text(fullName, cx, 108, { align: 'center', maxWidth: 240 });

  // Crisp underline beneath student name
  const nameLineHalf = Math.min(100, Math.max(55, fullName.length * 3.1));
  doc.setDrawColor(pal.accent[0], pal.accent[1], pal.accent[2]);
  doc.setLineWidth(1.0);
  doc.line(cx - nameLineHalf, 111.5, cx + nameLineHalf, 111.5);

  // Student meta line (Classe / Niveau / Matricule)
  const metaParts: string[] = [];
  if (entry.classe_nom) metaParts.push(`Classe : ${entry.classe_nom}`);
  if (entry.niveau && !entry.classe_nom?.toLowerCase().includes(entry.niveau.toLowerCase())) {
    metaParts.push(`Niveau : ${entry.niveau}`);
  }
  if (entry.matricule) metaParts.push(`Matricule : ${entry.matricule}`);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(0, 0, 0);
  doc.text(metaParts.join('   |   '), cx, 119.5, { align: 'center' });

  // Stats pills row (Rank, Average, and Seuil for Maternelle/Primaire OR Subject for matiere)
  const showSeuilBox = Boolean(entry.isPrimaryCycle && entry.seuilLabel && effectiveType !== 'matiere');
  const boxCount = showSeuilBox ? 3 : 2;
  const boxW = showSeuilBox ? 64 : 78;
  const boxGap = 10;
  const totalBoxesW = boxCount * boxW + (boxCount - 1) * boxGap;
  let bx = cx - totalBoxesW / 2;
  const by = 126;
  const bh = 20;

  // Box 1: Rank
  doc.setFillColor(pal.lightTint[0], pal.lightTint[1], pal.lightTint[2]);
  doc.setDrawColor(pal.primary[0], pal.primary[1], pal.primary[2]);
  doc.setLineWidth(0.5);
  doc.roundedRect(bx, by, boxW, bh, 2, 2, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(0, 0, 0);
  doc.text('CLASSEMENT', bx + boxW / 2, by + 6, { align: 'center' });
  doc.setFont('times', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(pal.primary[0], pal.primary[1], pal.primary[2]);
  const rankText = `${formatRank(entry.rang, entry.sexe)}${entry.effectif ? ` / ${entry.effectif}` : ''}`;
  doc.text(rankText, bx + boxW / 2, by + 14.5, { align: 'center' });
  bx += boxW + boxGap;

  // Box 2: Moyenne
  doc.setFillColor(pal.lightTint[0], pal.lightTint[1], pal.lightTint[2]);
  doc.setDrawColor(pal.accent[0], pal.accent[1], pal.accent[2]);
  doc.roundedRect(bx, by, boxW, bh, 2, 2, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(0, 0, 0);
  doc.text(effectiveType === 'matiere' ? 'NOTE / MOYENNE' : 'MOYENNE GÉNÉRALE', bx + boxW / 2, by + 6, { align: 'center' });
  doc.setFont('times', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(pal.accent[0], pal.accent[1], pal.accent[2]);
  doc.text(formatScore(entry.moyenne, scale), bx + boxW / 2, by + 14.5, { align: 'center' });
  bx += boxW + boxGap;

  // Box 3 (Maternelle & Primaire only): Seuil de réussite
  if (showSeuilBox) {
    doc.setFillColor(pal.lightTint[0], pal.lightTint[1], pal.lightTint[2]);
    doc.setDrawColor(pal.primary[0], pal.primary[1], pal.primary[2]);
    doc.roundedRect(bx, by, boxW, bh, 2, 2, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(0, 0, 0);
    doc.text('SEUIL DE RÉUSSITE', bx + boxW / 2, by + 6, { align: 'center' });
    doc.setFont('times', 'bold');
    doc.setFontSize(12.5);
    doc.setTextColor(pal.primary[0], pal.primary[1], pal.primary[2]);
    doc.text(`${entry.seuilLabel} (${entry.seuilAtteint ? 'Atteint' : 'Non atteint'})`, bx + boxW / 2, by + 14.5, { align: 'center' });
  }

  // Citation / Observation
  const defaultCitation =
    effectiveType === 'felicitations'
      ? "Pour son excellence remarquable, sa rigueur exemplaire et ses résultats exceptionnels au cours de cette période."
      : effectiveType === 'matiere'
      ? `Pour sa maîtrise remarquable et sa performance exceptionnelle en ${entry.matiere_nom || 'cette discipline'}.`
      : effectiveType === 'both'
      ? "Pour son travail exemplaire, sa discipline et ses résultats brillants qui honorent l'ensemble de l'établissement."
      : "Pour son assiduité, sa persévérance et la qualité de ses résultats scolaires. Toutes nos encouragements à poursuivre sur cette voie.";

  const citation = (options.customCitation && options.customCitation.trim())
    ? options.customCitation.trim()
    : defaultCitation;

  doc.setFont('times', 'italic');
  doc.setFontSize(11);
  doc.setTextColor(0, 0, 0);
  doc.text(`« ${citation} »`, cx, 156, { align: 'center', maxWidth: 230 });

  // Footer: date left, stamp center, signature right
  const issueDate = options.issueDate || new Date().toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(0, 0, 0);
  doc.text(`Délivré le ${issueDate}`, 26, 174);
  if (options.schoolMotto) {
    doc.setFont('times', 'italic');
    doc.setFontSize(8.5);
    doc.setTextColor(0, 0, 0);
    doc.text(options.schoolMotto, 26, 181, { maxWidth: 95 });
  }

  // Optional electronic stamp
  if (options.stampDataUrl) {
    tryAddImage(doc, options.stampDataUrl, cx - 18, 162, 36, 36);
  }

  // Signatory block
  const sigTitle = (options.signatoryTitle && options.signatoryTitle.trim()) || 'Le Chef d’Établissement';
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(0, 0, 0);
  doc.text(sigTitle, pageW - 58, 169, { align: 'center' });

  doc.setDrawColor(0, 0, 0);
  doc.setLineWidth(0.35);
  doc.line(pageW - 88, 185, pageW - 28, 185);

  if (options.signatoryName && options.signatoryName.trim()) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(0, 0, 0);
    doc.text(options.signatoryName.trim(), pageW - 58, 190.5, { align: 'center' });
  }
};

export const printJsPdfDocument = (doc: jsPDF, fallbackFilename = 'document.pdf') => {
  try {
    const blob = doc.output('blob');
    const url = URL.createObjectURL(blob);
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    iframe.src = url;
    document.body.appendChild(iframe);

    const cleanup = () => {
      setTimeout(() => {
        try { document.body.removeChild(iframe); } catch {}
        try { URL.revokeObjectURL(url); } catch {}
      }, 60_000);
    };

    iframe.onload = () => {
      try {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
      } catch {
        doc.save(fallbackFilename);
      } finally {
        cleanup();
      }
    };
  } catch {
    doc.save(fallbackFilename);
  }
};

export const generateHonorRollCertificatesPdf = (
  entries: HonorStudentEntry[],
  options: HonorCertificateOptions,
  mode: 'download' | 'print' = 'download'
) => {
  if (!entries || entries.length === 0) return;

  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  let isFirstPage = true;

  const typesToRender: Array<'tableau_honneur' | 'felicitations' | 'both' | 'matiere'> =
    options.awardType === 'separate_both'
      ? ['tableau_honneur', 'felicitations']
      : [options.awardType];

  entries.forEach(entry => {
    typesToRender.forEach(t => {
      if (!isFirstPage) doc.addPage('a4', 'landscape');
      isFirstPage = false;
      drawSingleCertificatePage(doc, entry, options, t);
    });
  });

  const safeSlug = (options.scopeTitle || 'palmares')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .toLowerCase();

  const filename = options.filename || `tableau_honneur_${safeSlug}_${options.anneeScolaire.replace(/[^0-9-]/g, '') || 'annee'}.pdf`;

  if (mode === 'print') {
    printJsPdfDocument(doc, filename);
  } else {
    doc.save(filename);
  }
};

export const generatePalmaresSummaryPdf = (
  sections: PalmaresSummarySection[],
  options: Omit<HonorCertificateOptions, 'awardType'> & { reportTitle?: string; awardLabel?: string },
  mode: 'download' | 'print' = 'download'
) => {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = 210;
  const cx = pageW / 2;
  const scale = options.gradingScale || 20;

  // Header
  tryAddImage(doc, options.schoolLogo, 14, 10, 18, 18);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(20, 42, 96);
  doc.text((options.schoolName || 'ÉTABLISSEMENT SCOLAIRE').toUpperCase(), cx, 16, { align: 'center', maxWidth: 145 });

  const contact = [options.schoolAddress, options.schoolPhone].filter(Boolean).join(' • ');
  if (contact) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(0, 0, 0);
    doc.text(contact, cx, 21.5, { align: 'center' });
  }

  doc.setDrawColor(20, 42, 96);
  doc.setLineWidth(0.7);
  doc.line(14, 29, pageW - 14, 29);

  doc.setFont('times', 'bold');
  doc.setFontSize(15);
  doc.setTextColor(0, 0, 0);
  doc.text((options.reportTitle || "PALMARÈS OFFICIEL — TABLEAU D'HONNEUR & FÉLICITATIONS").toUpperCase(), cx, 36.5, { align: 'center', maxWidth: 185 });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(0, 0, 0);
  doc.text(
    `${options.scopeTitle}  •  ${options.periodeLabel}  •  Année scolaire ${options.anneeScolaire}  •  Top ${options.topN || 3}`,
    cx,
    42.5,
    { align: 'center', maxWidth: 185 }
  );

  let currentY = 49;

  sections.forEach(sec => {
    if (!sec.rows || sec.rows.length === 0) return;
    if (currentY > 250) {
      doc.addPage();
      currentY = 18;
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(20, 42, 96);
    doc.text(sec.title, 14, currentY);
    if (sec.subtitle) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(0, 0, 0);
      doc.text(sec.subtitle, pageW - 14, currentY, { align: 'right' });
    }
    currentY += 3;

    const showSeuil = Boolean(sec.isPrimaryCycle);
    const headRow = showSeuil
      ? ['Rang', 'Matricule', 'Élève', 'Classe', 'Seuil', `Moyenne (/${scale})`, 'Distinction']
      : ['Rang', 'Matricule', 'Élève', 'Classe', `Moyenne (/${scale})`, 'Distinction'];

    const bodyRows = sec.rows.map(r => {
      const base = [
        formatRank(r.rang, r.sexe),
        r.matricule || '—',
        `${(r.nom || '').toUpperCase()} ${r.prenom || ''}`.trim(),
        r.classe_nom || '—',
      ];
      if (showSeuil) {
        base.push(r.seuilLabel ? `${r.seuilLabel} (${r.seuilAtteint ? 'Oui' : 'Non'})` : '—');
      }
      base.push(formatScore(r.moyenne, scale));
      base.push(options.awardLabel || r.mentionAuto || "Tableau d'Honneur");
      return base;
    });

    autoTable(doc, {
      startY: currentY,
      head: [headRow],
      body: bodyRows,
      theme: 'grid',
      margin: { left: 14, right: 14 },
      styles: {
        fontSize: 8.5,
        textColor: [0, 0, 0],
        lineColor: [120, 120, 120],
        lineWidth: 0.2,
        cellPadding: 2.3,
      },
      headStyles: {
        fillColor: [20, 42, 96],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
      },
      columnStyles: showSeuil
        ? { 0: { halign: 'center', fontStyle: 'bold', cellWidth: 14 }, 4: { halign: 'center' }, 5: { halign: 'center', fontStyle: 'bold' } }
        : { 0: { halign: 'center', fontStyle: 'bold', cellWidth: 14 }, 4: { halign: 'center', fontStyle: 'bold' } },
    });

    currentY = ((doc as any).lastAutoTable?.finalY || currentY + 25) + 9;
  });

  // Footer signature
  if (currentY > 258) {
    doc.addPage();
    currentY = 24;
  }
  const issueDate = options.issueDate || new Date().toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(0, 0, 0);
  doc.text(`Fait le ${issueDate}`, 14, currentY + 4);

  if (options.stampDataUrl) {
    tryAddImage(doc, options.stampDataUrl, cx - 15, currentY - 2, 30, 30);
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text(options.signatoryTitle || 'Le Chef d’Établissement', pageW - 42, currentY + 4, { align: 'center' });
  if (options.signatoryName) {
    doc.text(options.signatoryName, pageW - 42, currentY + 22, { align: 'center' });
  }

  const filename = options.filename || `palmares_${options.anneeScolaire.replace(/[^0-9-]/g, '') || 'annee'}.pdf`;
  if (mode === 'print') {
    printJsPdfDocument(doc, filename);
  } else {
    doc.save(filename);
  }
};
