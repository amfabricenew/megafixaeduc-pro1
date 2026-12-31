import { jsPDF } from '@/src/utils/compressedPdf';
import autoTable from 'jspdf-autotable';
import {
  APP_MANUAL_CHAPTERS,
  APP_MANUAL_FEATURES_COUNT,
  APP_MANUAL_META,
  APP_MANUAL_ROLES,
  ManualChapter,
} from '../constants/appManualData';
import { downloadJsPdfDocument, printJsPdfDocument } from './honorRollPdf';

const loadLogoBase64 = (): Promise<string> => {
  return new Promise((resolve) => {
    if (typeof window === 'undefined') {
      resolve('');
      return;
    }
    const candidates = ['/LOGO_MEGFIXAEDEUC_PRO.png', '/Logo_megafixa.png', '/logo_megafixa.png'];
    let idx = 0;
    const tryNext = () => {
      if (idx >= candidates.length) {
        resolve('');
        return;
      }
      const img = new Image();
      img.crossOrigin = 'Anonymous';
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = img.naturalWidth || img.width;
          canvas.height = img.naturalHeight || img.height;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve('');
            return;
          }
          ctx.drawImage(img, 0, 0);
          resolve(canvas.toDataURL('image/png'));
        } catch {
          resolve('');
        }
      };
      img.onerror = () => {
        idx += 1;
        tryNext();
      };
      img.src = candidates[idx];
    };
    tryNext();
  });
};

const hexToRgbTuple = (hex: string): [number, number, number] => {
  const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex || '');
  return m
    ? [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)]
    : [23, 37, 84];
};

export interface BuildManualPdfOptions {
  chapters?: ManualChapter[];
  includeCover?: boolean;
  includeRoles?: boolean;
  includeToc?: boolean;
  customSubtitle?: string;
}

export const buildPresentationManualPdf = async (
  options: BuildManualPdfOptions = {}
): Promise<jsPDF> => {
  const chapters = options.chapters && options.chapters.length > 0
    ? options.chapters
    : APP_MANUAL_CHAPTERS;
  const includeCover = options.includeCover !== false;
  const includeRoles = options.includeRoles !== false;
  const includeToc = options.includeToc !== false;

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const logoBase64 = await loadLogoBase64();

  const pageW = 210;
  const pageH = 297;
  const marginX = 14;
  const contentW = pageW - marginX * 2;
  const navy: [number, number, number] = [23, 37, 84];
  const royal: [number, number, number] = [1, 62, 251];
  const amber: [number, number, number] = [217, 119, 6];
  const lightBg: [number, number, number] = [241, 245, 249];
  const pureBlack: [number, number, number] = [0, 0, 0];

  const today = new Date().toLocaleDateString('fr-FR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });

  let y = 20;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageH - 22) {
      doc.addPage();
      y = 20;
    }
  };

  // ==================== COVER PAGE ====================
  if (includeCover) {
    // Clean high-impact top hero band
    doc.setFillColor(navy[0], navy[1], navy[2]);
    doc.rect(0, 0, pageW, 118, 'F');
    doc.setFillColor(royal[0], royal[1], royal[2]);
    doc.rect(0, 115, pageW, 4, 'F');
    doc.setFillColor(amber[0], amber[1], amber[2]);
    doc.rect(0, 119, 68, 3, 'F');

    if (logoBase64) {
      doc.setFillColor(255, 255, 255);
      doc.roundedRect(marginX, 18, 28, 28, 4, 4, 'F');
      try {
        doc.addImage(logoBase64, 'PNG', marginX + 2.5, 20.5, 23, 23);
      } catch {
        // ignore logo failure
      }
    }

    // Exclusive badge
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(pageW - marginX - 66, 22, 66, 9, 4.5, 4.5, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(navy[0], navy[1], navy[2]);
    doc.text('EXCLUSIF • SUPER ADMIN', pageW - marginX - 33, 27.8, { align: 'center' });

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(191, 219, 254);
    doc.text('MANUEL OFFICIEL DE PRÉSENTATION', marginX, 62);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(30);
    doc.setTextColor(255, 255, 255);
    doc.text(APP_MANUAL_META.appName, marginX, 76);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(12);
    doc.setTextColor(241, 245, 249);
    const subText = options.customSubtitle || APP_MANUAL_META.tagline;
    doc.text(doc.splitTextToSize(subText, contentW), marginX, 88);

    // Executive overview section (pure black body text for print clarity)
    y = 138;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(navy[0], navy[1], navy[2]);
    doc.text("PRÉSENTATION GÉNÉRALE DE L'APPLICATION", marginX, y);
    y += 3;
    doc.setDrawColor(royal[0], royal[1], royal[2]);
    doc.setLineWidth(0.7);
    doc.line(marginX, y, marginX + 60, y);
    y += 8;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(pureBlack[0], pureBlack[1], pureBlack[2]);
    APP_MANUAL_META.overviewParagraphs.forEach((p) => {
      const lines = doc.splitTextToSize(p, contentW);
      doc.text(lines, marginX, y);
      y += lines.length * 5.2 + 3.5;
    });

    // Key metrics grid (2 x 3)
    y += 5;
    const cardW = (contentW - 8) / 2;
    const cardH = 19;
    APP_MANUAL_META.keyMetrics.forEach((m, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const cx = marginX + col * (cardW + 8);
      const cy = y + row * (cardH + 5);
      doc.setFillColor(lightBg[0], lightBg[1], lightBg[2]);
      doc.setDrawColor(203, 213, 225);
      doc.setLineWidth(0.3);
      doc.roundedRect(cx, cy, cardW, cardH, 2.5, 2.5, 'FD');
      doc.setFillColor(royal[0], royal[1], royal[2]);
      doc.rect(cx, cy, 2.2, cardH, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(navy[0], navy[1], navy[2]);
      doc.text(m.label.toUpperCase(), cx + 6, cy + 6.8);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(pureBlack[0], pureBlack[1], pureBlack[2]);
      doc.text(m.value, cx + 6, cy + 13.8, { maxWidth: cardW - 9 });
    });

    // Cover metadata footer box
    doc.setDrawColor(148, 163, 184);
    doc.setLineWidth(0.35);
    doc.line(marginX, 256, pageW - marginX, 256);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(pureBlack[0], pureBlack[1], pureBlack[2]);
    doc.text(`${APP_MANUAL_META.publisher} — ${APP_MANUAL_META.edition}`, marginX, 263);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.text(`Édité le ${today}  •  ${chapters.length} chapitres  •  ${APP_MANUAL_FEATURES_COUNT} fiches fonctionnalités`, marginX, 269);
    doc.text(APP_MANUAL_META.classification, marginX, 275);

    doc.addPage();
    y = 20;
  }

  // ==================== TABLE OF CONTENTS ====================
  if (includeToc) {
    doc.setFillColor(navy[0], navy[1], navy[2]);
    doc.roundedRect(marginX, y, contentW, 13, 2, 2, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(255, 255, 255);
    doc.text('SOMMAIRE DU MANUEL DE PRÉSENTATION', marginX + 6, y + 8.5);
    y += 19;

    const tocRows: string[][] = [];
    if (includeRoles) {
      tocRows.push(['00', 'Profils Utilisateurs & Espaces Cloisonnés', `${APP_MANUAL_ROLES.length} rôles`]);
    }
    chapters.forEach((ch) => {
      tocRows.push([ch.number, `${ch.title}\n${ch.subtitle}`, `${ch.features.length} module(s)`]);
    });

    autoTable(doc, {
      startY: y,
      head: [['N°', 'Chapitre / Domaine fonctionnel', 'Contenu']],
      body: tocRows,
      theme: 'grid',
      margin: { left: marginX, right: marginX },
      styles: {
        fontSize: 9,
        textColor: pureBlack,
        lineColor: [180, 190, 200],
        lineWidth: 0.2,
        cellPadding: 3,
        valign: 'middle',
      },
      headStyles: {
        fillColor: royal,
        textColor: [255, 255, 255],
        fontStyle: 'bold',
      },
      columnStyles: {
        0: { halign: 'center', fontStyle: 'bold', cellWidth: 14 },
        1: { cellWidth: 'auto' },
        2: { halign: 'center', cellWidth: 28, fontStyle: 'bold' },
      },
    });

    y = ((doc as any).lastAutoTable?.finalY || y + 60) + 12;
  }

  // ==================== ROLES OVERVIEW ====================
  if (includeRoles) {
    ensureSpace(45);
    doc.setFillColor(navy[0], navy[1], navy[2]);
    doc.roundedRect(marginX, y, contentW, 12, 2, 2, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(255, 255, 255);
    doc.text('00  •  PROFILS UTILISATEURS & ESPACES CLOISONNÉS', marginX + 5, y + 7.8);
    y += 16;

    autoTable(doc, {
      startY: y,
      head: [['Rôle', 'Espace', 'Responsabilités & Actions Clés']],
      body: APP_MANUAL_ROLES.map((r) => [
        r.role,
        r.space,
        `${r.description}\n• ${r.keyCapabilities.join('\n• ')}`,
      ]),
      theme: 'grid',
      margin: { left: marginX, right: marginX },
      styles: {
        fontSize: 8.2,
        textColor: pureBlack,
        lineColor: [170, 180, 195],
        lineWidth: 0.2,
        cellPadding: 2.6,
        valign: 'top',
      },
      headStyles: {
        fillColor: navy,
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 8.5,
      },
      columnStyles: {
        0: { cellWidth: 36, fontStyle: 'bold' },
        1: { cellWidth: 34 },
        2: { cellWidth: 'auto' },
      },
    });

    doc.addPage();
    y = 20;
  }

  // ==================== CHAPTERS & DETAILED FEATURES ====================
  chapters.forEach((chapter, chIdx) => {
    const accentRgb = hexToRgbTuple(chapter.accentHex);

    if (chIdx > 0) {
      ensureSpace(48);
    }

    // Chapter banner
    doc.setFillColor(accentRgb[0], accentRgb[1], accentRgb[2]);
    doc.roundedRect(marginX, y, contentW, 18, 2.5, 2.5, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(255, 255, 255);
    doc.text(`CHAPITRE ${chapter.number}`, marginX + 6, y + 6.5);
    doc.setFontSize(13);
    doc.text(chapter.title, marginX + 6, y + 13.5, { maxWidth: contentW - 12 });
    y += 22;

    doc.setFont('helvetica', 'italic');
    doc.setFontSize(9);
    doc.setTextColor(pureBlack[0], pureBlack[1], pureBlack[2]);
    const subLines = doc.splitTextToSize(chapter.subtitle, contentW);
    doc.text(subLines, marginX, y);
    y += subLines.length * 4.5 + 4;

    chapter.features.forEach((feat) => {
      const descLines = doc.splitTextToSize(feat.description, contentW - 8);
      const bulletLinesCount = feat.highlights.reduce(
        (acc, h) => acc + doc.splitTextToSize(`• ${h}`, contentW - 12).length,
        0
      );
      const estimatedH = 18 + descLines.length * 4.2 + bulletLinesCount * 4.0 + 10;
      ensureSpace(Math.min(estimatedH, 72));

      // Feature header strip
      doc.setFillColor(241, 245, 249);
      doc.setDrawColor(accentRgb[0], accentRgb[1], accentRgb[2]);
      doc.setLineWidth(0.35);
      doc.rect(marginX, y, contentW, 9, 'FD');
      doc.setFillColor(accentRgb[0], accentRgb[1], accentRgb[2]);
      doc.rect(marginX, y, 2.8, 9, 'F');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(pureBlack[0], pureBlack[1], pureBlack[2]);
      doc.text(feat.name, marginX + 5.5, y + 6.1, { maxWidth: contentW - 45 });

      if (feat.route) {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(6.8);
        doc.setTextColor(navy[0], navy[1], navy[2]);
        doc.text(feat.route, pageW - marginX - 3, y + 5.8, { align: 'right', maxWidth: 52 });
      }
      y += 12.5;

      // Summary line
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.8);
      doc.setTextColor(pureBlack[0], pureBlack[1], pureBlack[2]);
      const sumLines = doc.splitTextToSize(feat.summary, contentW - 4);
      doc.text(sumLines, marginX + 3, y);
      y += sumLines.length * 4.1 + 1.8;

      // Full description
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(pureBlack[0], pureBlack[1], pureBlack[2]);
      doc.text(descLines, marginX + 3, y);
      y += descLines.length * 4.0 + 2.5;

      // Highlights
      feat.highlights.forEach((h) => {
        const hLines = doc.splitTextToSize(`• ${h}`, contentW - 10);
        ensureSpace(hLines.length * 4 + 2);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.2);
        doc.setTextColor(pureBlack[0], pureBlack[1], pureBlack[2]);
        doc.text(hLines, marginX + 6, y);
        y += hLines.length * 3.9 + 1;
      });

      // Roles line
      ensureSpace(8);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.8);
      doc.setTextColor(navy[0], navy[1], navy[2]);
      doc.text(`Rôles concernés : ${feat.roles.join(', ')}`, marginX + 3, y + 2);
      y += 6.5;

      doc.setDrawColor(226, 232, 240);
      doc.setLineWidth(0.25);
      doc.line(marginX, y, pageW - marginX, y);
      y += 4.5;
    });

    y += 4;
  });

  // ==================== RUNNING HEADERS & FOOTERS ====================
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    if (includeCover && p === 1) continue;

    // Subtle header
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.25);
    doc.line(marginX, 12, pageW - marginX, 12);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(navy[0], navy[1], navy[2]);
    doc.text(`${APP_MANUAL_META.appName} — Manuel de Présentation (Super Admin)`, marginX, 9.5);
    doc.setFont('helvetica', 'normal');
    doc.text(today, pageW - marginX, 9.5, { align: 'right' });

    // Footer
    doc.setDrawColor(203, 213, 225);
    doc.line(marginX, pageH - 13, pageW - marginX, pageH - 13);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(pureBlack[0], pureBlack[1], pureBlack[2]);
    doc.text(`${APP_MANUAL_META.publisher}  •  Document réservé au Super Administrateur`, marginX, pageH - 8.5);
    doc.setFont('helvetica', 'bold');
    doc.text(`Page ${p} / ${totalPages}`, pageW - marginX, pageH - 8.5, { align: 'right' });
  }

  return doc;
};

export const downloadPresentationManualPdf = async (
  options: BuildManualPdfOptions = {},
  filename = 'Manuel_Presentation_MegafixaEduc_Pro.pdf'
) => {
  const doc = await buildPresentationManualPdf(options);
  downloadJsPdfDocument(doc, filename);
};

export const printPresentationManualPdf = async (
  options: BuildManualPdfOptions = {},
  filename = 'Manuel_Presentation_MegafixaEduc_Pro.pdf'
) => {
  const doc = await buildPresentationManualPdf(options);
  printJsPdfDocument(doc, filename);
};

export const getPresentationManualPreviewBlobUrl = async (
  options: BuildManualPdfOptions = {}
): Promise<string> => {
  const doc = await buildPresentationManualPdf(options);
  const blob = doc.output('blob');
  return URL.createObjectURL(blob);
};
