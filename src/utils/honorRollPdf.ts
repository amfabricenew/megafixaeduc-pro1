import { jsPDF } from './compressedPdf';
import autoTable from 'jspdf-autotable';

export type HonorAwardType =
  | 'tableau_honneur'
  | 'felicitations'
  | 'both'
  | 'separate_both'
  | 'matiere';

export type HonorTemplateId =
  | 'classique_royal'
  | 'laurier_prestige'
  | 'moderne_epure'
  | 'minimaliste_noir'
  | 'officiel_ruban';

export interface HonorTemplatePreset {
  id: HonorTemplateId;
  label: string;
  description: string;
  primaryHex: string;
  accentHex: string;
  badgeText: string;
}

export const HONOR_TEMPLATE_PRESETS: HonorTemplatePreset[] = [
  {
    id: 'classique_royal',
    label: 'Classique Officiel',
    description: 'Double cadre marine & or avec ornements d\'angle et ruban institutionnel.',
    primaryHex: '#142a60',
    accentHex: '#925e06',
    badgeText: 'Recommandé',
  },
  {
    id: 'laurier_prestige',
    label: 'Prestige & Laurier',
    description: 'Cadre or fin et palmes de laurier encadrant le nom du lauréat.',
    primaryHex: '#5b3a05',
    accentHex: '#0f172a',
    badgeText: 'Cérémonial',
  },
  {
    id: 'moderne_epure',
    label: 'Moderne Épuré',
    description: 'Bande latérale verticale sobre, typographie contemporaine, économe en encre.',
    primaryHex: '#065f46',
    accentHex: '#0f172a',
    badgeText: 'Épuré',
  },
  {
    id: 'minimaliste_noir',
    label: 'Éco Noir & Blanc',
    description: '100 % noir sur fond blanc, parfait pour photocopies et imprimantes laser.',
    primaryHex: '#000000',
    accentHex: '#000000',
    badgeText: 'Impression Éco',
  },
  {
    id: 'officiel_ruban',
    label: 'Diplôme Académique',
    description: 'Quadruple filet symétrique, médaillon de rang circulaire et bandeau souligné.',
    primaryHex: '#431478',
    accentHex: '#925e06',
    badgeText: 'Solennel',
  },
];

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
  countryName?: string;
  flagCode?: string;
  flagImageDataUrl?: string | null;
  showFlag?: boolean;
  flagPosition?: 'top_right' | 'top_center';
  anneeScolaire: string;
  periodeLabel: string; // ex: "1er Trimestre" / "2e Semestre" / "Bilan Annuel"
  scopeTitle: string; // ex: "Classe de 6ème A" / "Promotion 6ème" / "Cycle Primaire"
  scopeCategory: 'classe' | 'promotion' | 'cycle' | 'ecole' | 'matiere';
  awardType: HonorAwardType;
  customTitle?: string;
  customCitation?: string;
  signatoryTitle?: string;
  signatoryName?: string;
  signatory2Title?: string;
  signatory2Name?: string;
  issueDate?: string;
  stampDataUrl?: string | null;
  gradingScale?: number;
  topN?: number;
  filename?: string;
  template?: HonorTemplateId;
}

export interface CountryFlagPreset {
  code: string;
  label: string;
}

export const COUNTRY_FLAG_PRESETS: CountryFlagPreset[] = [
  { code: 'BJ', label: 'Bénin' },
  { code: 'TG', label: 'Togo' },
  { code: 'CI', label: "Côte d'Ivoire" },
  { code: 'SN', label: 'Sénégal' },
  { code: 'BF', label: 'Burkina Faso' },
  { code: 'ML', label: 'Mali' },
  { code: 'NE', label: 'Niger' },
  { code: 'GN', label: 'Guinée' },
  { code: 'CM', label: 'Cameroun' },
  { code: 'GA', label: 'Gabon' },
  { code: 'CG', label: 'Congo' },
  { code: 'CD', label: 'RD Congo' },
  { code: 'TD', label: 'Tchad' },
  { code: 'MR', label: 'Mauritanie' },
  { code: 'MG', label: 'Madagascar' },
  { code: 'RW', label: 'Rwanda' },
  { code: 'BI', label: 'Burundi' },
  { code: 'MA', label: 'Maroc' },
  { code: 'DZ', label: 'Algérie' },
  { code: 'TN', label: 'Tunisie' },
  { code: 'FR', label: 'France' },
  { code: 'BE', label: 'Belgique' },
  { code: 'CH', label: 'Suisse' },
  { code: 'CA', label: 'Canada' },
  { code: 'HT', label: 'Haïti' },
];

const CURRENCY_TOKENS = new Set([
  'fcfa', 'cfa', 'xof', 'xaf', 'eur', 'euro', 'euros', 'usd', 'gbp', 'mad', 'gnf', 'ngn', 'ghs', 'cdf', 'mzn', 'f cfa',
  '€', '$', '£',
]);

export const sanitizeHonorMotto = (raw?: string | null): string => {
  const val = String(raw || '').trim();
  if (!val) return '';
  if (CURRENCY_TOKENS.has(val.toLowerCase())) return '';
  return val;
};

export const detectCountryFlagCode = (text?: string | null): string => {
  const norm = String(text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
  if (!norm) return '';
  const matchers: Array<[string, RegExp]> = [
    ['BJ', /\bbenin/],
    ['TG', /\btogo/],
    ['CI', /cote\s*d['’ ]?\s*ivoire|\bivoir/],
    ['SN', /\bsenegal/],
    ['BF', /\bburkina/],
    ['ML', /\bmali\b|\brepublique du mali/],
    ['NE', /\bniger\b(?!ia)/],
    ['GN', /\bguinee/],
    ['CM', /\bcameroun|\bcameroon/],
    ['GA', /\bgabon/],
    ['CD', /rd\s*congo|democratique du congo|\brdc\b/],
    ['CG', /\bcongo/],
    ['TD', /\btchad|\bchad/],
    ['MR', /\bmauritani/],
    ['MG', /\bmadagascar/],
    ['RW', /\brwanda/],
    ['BI', /\bburundi/],
    ['MA', /\bmaroc|\bmorocco/],
    ['DZ', /\balgeri/],
    ['TN', /\btunisi/],
    ['FR', /\bfrance|\bfrancaise/],
    ['BE', /\bbelgiq|\bbelgium/],
    ['CH', /\bsuisse|\bswitzerland/],
    ['CA', /\bcanada/],
    ['HT', /\bhaiti/],
  ];
  for (const [code, rx] of matchers) {
    if (rx.test(norm)) return code;
  }
  return '';
};

const drawFivePointStar = (
  doc: jsPDF,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  color: [number, number, number]
) => {
  doc.setFillColor(color[0], color[1], color[2]);
  const pts: Array<[number, number]> = [];
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (-90 + i * 36) * (Math.PI / 180);
    pts.push([cx + Math.cos(angle) * r, cy + Math.sin(angle) * r]);
  }
  // Draw filled star via triangles from center to keep compatibility across jsPDF builds
  for (let i = 0; i < pts.length; i++) {
    const p1 = pts[i];
    const p2 = pts[(i + 1) % pts.length];
    doc.triangle(cx, cy, p1[0], p1[1], p2[0], p2[1], 'F');
  }
};

const drawCountryFlag = (
  doc: jsPDF,
  flagCode: string,
  customFlagDataUrl: string | null | undefined,
  x: number,
  y: number,
  w: number,
  h: number
): boolean => {
  if (customFlagDataUrl && typeof customFlagDataUrl === 'string' && customFlagDataUrl.startsWith('data:image/')) {
    const ok = tryAddImage(doc, customFlagDataUrl, x, y, w, h);
    if (ok) {
      doc.setDrawColor(60, 60, 60);
      doc.setLineWidth(0.25);
      doc.rect(x, y, w, h, 'S');
      return true;
    }
  }
  const code = String(flagCode || '').toUpperCase().trim();
  if (!code) return false;

  const rectFill = (rx: number, ry: number, rw: number, rh: number, c: [number, number, number]) => {
    doc.setFillColor(c[0], c[1], c[2]);
    doc.rect(rx, ry, rw, rh, 'F');
  };

  let drawn = true;
  switch (code) {
    case 'BJ': // Bénin
      rectFill(x, y, w * 0.4, h, [0, 135, 81]);
      rectFill(x + w * 0.4, y, w * 0.6, h * 0.5, [252, 209, 22]);
      rectFill(x + w * 0.4, y + h * 0.5, w * 0.6, h * 0.5, [232, 17, 45]);
      break;
    case 'TG': // Togo
      for (let i = 0; i < 5; i++) {
        rectFill(x, y + (h / 5) * i, w, h / 5, i % 2 === 0 ? [0, 106, 78] : [255, 206, 0]);
      }
      rectFill(x, y, w * 0.42, (h / 5) * 3, [210, 16, 52]);
      drawFivePointStar(doc, x + w * 0.21, y + (h / 5) * 1.5, h * 0.17, h * 0.07, [255, 255, 255]);
      break;
    case 'CI': // Côte d'Ivoire
      rectFill(x, y, w / 3, h, [247, 127, 0]);
      rectFill(x + w / 3, y, w / 3, h, [255, 255, 255]);
      rectFill(x + (2 * w) / 3, y, w / 3, h, [0, 158, 96]);
      break;
    case 'SN': // Sénégal
      rectFill(x, y, w / 3, h, [0, 133, 63]);
      rectFill(x + w / 3, y, w / 3, h, [253, 239, 66]);
      rectFill(x + (2 * w) / 3, y, w / 3, h, [227, 27, 35]);
      drawFivePointStar(doc, x + w / 2, y + h / 2, h * 0.19, h * 0.08, [0, 133, 63]);
      break;
    case 'BF': // Burkina Faso
      rectFill(x, y, w, h / 2, [239, 43, 45]);
      rectFill(x, y + h / 2, w, h / 2, [0, 158, 73]);
      drawFivePointStar(doc, x + w / 2, y + h / 2, h * 0.18, h * 0.075, [252, 209, 22]);
      break;
    case 'ML': // Mali
      rectFill(x, y, w / 3, h, [20, 181, 58]);
      rectFill(x + w / 3, y, w / 3, h, [252, 209, 22]);
      rectFill(x + (2 * w) / 3, y, w / 3, h, [206, 17, 38]);
      break;
    case 'NE': // Niger
      rectFill(x, y, w, h / 3, [224, 82, 6]);
      rectFill(x, y + h / 3, w, h / 3, [255, 255, 255]);
      rectFill(x, y + (2 * h) / 3, w, h / 3, [13, 176, 43]);
      doc.setFillColor(224, 82, 6);
      doc.circle(x + w / 2, y + h / 2, h * 0.13, 'F');
      break;
    case 'GN': // Guinée
      rectFill(x, y, w / 3, h, [206, 17, 38]);
      rectFill(x + w / 3, y, w / 3, h, [252, 209, 22]);
      rectFill(x + (2 * w) / 3, y, w / 3, h, [0, 148, 96]);
      break;
    case 'CM': // Cameroun
      rectFill(x, y, w / 3, h, [0, 122, 94]);
      rectFill(x + w / 3, y, w / 3, h, [206, 17, 38]);
      rectFill(x + (2 * w) / 3, y, w / 3, h, [252, 209, 22]);
      drawFivePointStar(doc, x + w / 2, y + h / 2, h * 0.18, h * 0.075, [252, 209, 22]);
      break;
    case 'GA': // Gabon
      rectFill(x, y, w, h / 3, [0, 158, 96]);
      rectFill(x, y + h / 3, w, h / 3, [252, 209, 22]);
      rectFill(x, y + (2 * h) / 3, w, h / 3, [58, 117, 196]);
      break;
    case 'CG': // Congo
      rectFill(x, y, w, h, [251, 222, 74]);
      doc.setFillColor(0, 149, 67);
      doc.triangle(x, y, x + w * 0.68, y, x, y + h, 'F');
      doc.setFillColor(220, 36, 31);
      doc.triangle(x + w, y + h, x + w * 0.32, y + h, x + w, y, 'F');
      break;
    case 'CD': // RD Congo
      rectFill(x, y, w, h, [0, 127, 255]);
      doc.setDrawColor(247, 214, 24);
      doc.setLineWidth(h * 0.28);
      doc.line(x + w * 0.06, y + h * 0.94, x + w * 0.94, y + h * 0.06);
      doc.setDrawColor(206, 16, 33);
      doc.setLineWidth(h * 0.18);
      doc.line(x + w * 0.06, y + h * 0.94, x + w * 0.94, y + h * 0.06);
      drawFivePointStar(doc, x + w * 0.22, y + h * 0.24, h * 0.16, h * 0.065, [247, 214, 24]);
      break;
    case 'TD': // Tchad
      rectFill(x, y, w / 3, h, [0, 38, 100]);
      rectFill(x + w / 3, y, w / 3, h, [254, 203, 0]);
      rectFill(x + (2 * w) / 3, y, w / 3, h, [198, 12, 48]);
      break;
    case 'MR': // Mauritanie
      rectFill(x, y, w, h, [0, 98, 51]);
      rectFill(x, y, w, h * 0.18, [208, 28, 31]);
      rectFill(x, y + h * 0.82, w, h * 0.18, [208, 28, 31]);
      doc.setFillColor(255, 196, 0);
      doc.circle(x + w / 2, y + h * 0.52, h * 0.22, 'F');
      doc.setFillColor(0, 98, 51);
      doc.circle(x + w / 2, y + h * 0.45, h * 0.2, 'F');
      drawFivePointStar(doc, x + w / 2, y + h * 0.42, h * 0.09, h * 0.038, [255, 196, 0]);
      break;
    case 'MG': // Madagascar
      rectFill(x, y, w / 3, h, [255, 255, 255]);
      rectFill(x + w / 3, y, (2 * w) / 3, h / 2, [252, 61, 50]);
      rectFill(x + w / 3, y + h / 2, (2 * w) / 3, h / 2, [0, 126, 58]);
      break;
    case 'RW': // Rwanda
      rectFill(x, y, w, h * 0.5, [0, 161, 222]);
      rectFill(x, y + h * 0.5, w, h * 0.25, [250, 210, 1]);
      rectFill(x, y + h * 0.75, w, h * 0.25, [32, 96, 61]);
      doc.setFillColor(229, 190, 1);
      doc.circle(x + w * 0.8, y + h * 0.24, h * 0.11, 'F');
      break;
    case 'BI': // Burundi
      rectFill(x, y, w, h, [206, 17, 38]);
      doc.setFillColor(30, 181, 58);
      doc.triangle(x, y, x + w / 2, y + h / 2, x, y + h, 'F');
      doc.triangle(x + w, y, x + w / 2, y + h / 2, x + w, y + h, 'F');
      doc.setDrawColor(255, 255, 255);
      doc.setLineWidth(h * 0.11);
      doc.line(x, y, x + w, y + h);
      doc.line(x + w, y, x, y + h);
      doc.setFillColor(255, 255, 255);
      doc.circle(x + w / 2, y + h / 2, h * 0.23, 'F');
      drawFivePointStar(doc, x + w / 2, y + h * 0.39, h * 0.07, h * 0.03, [206, 17, 38]);
      drawFivePointStar(doc, x + w / 2 - h * 0.1, y + h * 0.56, h * 0.07, h * 0.03, [206, 17, 38]);
      drawFivePointStar(doc, x + w / 2 + h * 0.1, y + h * 0.56, h * 0.07, h * 0.03, [206, 17, 38]);
      break;
    case 'MA': // Maroc
      rectFill(x, y, w, h, [193, 39, 45]);
      drawFivePointStar(doc, x + w / 2, y + h / 2, h * 0.22, h * 0.09, [0, 98, 51]);
      break;
    case 'DZ': // Algérie
      rectFill(x, y, w / 2, h, [0, 98, 51]);
      rectFill(x + w / 2, y, w / 2, h, [255, 255, 255]);
      doc.setFillColor(210, 16, 52);
      doc.circle(x + w / 2, y + h / 2, h * 0.23, 'F');
      doc.setFillColor(255, 255, 255);
      doc.circle(x + w / 2 + h * 0.07, y + h / 2, h * 0.18, 'F');
      drawFivePointStar(doc, x + w / 2 + h * 0.12, y + h / 2, h * 0.09, h * 0.04, [210, 16, 52]);
      break;
    case 'TN': // Tunisie
      rectFill(x, y, w, h, [231, 0, 19]);
      doc.setFillColor(255, 255, 255);
      doc.circle(x + w / 2, y + h / 2, h * 0.25, 'F');
      doc.setFillColor(231, 0, 19);
      doc.circle(x + w / 2, y + h / 2, h * 0.17, 'F');
      doc.setFillColor(255, 255, 255);
      doc.circle(x + w / 2 + h * 0.05, y + h / 2, h * 0.135, 'F');
      drawFivePointStar(doc, x + w / 2 + h * 0.08, y + h / 2, h * 0.08, h * 0.035, [231, 0, 19]);
      break;
    case 'FR': // France
      rectFill(x, y, w / 3, h, [0, 85, 164]);
      rectFill(x + w / 3, y, w / 3, h, [255, 255, 255]);
      rectFill(x + (2 * w) / 3, y, w / 3, h, [239, 65, 53]);
      break;
    case 'BE': // Belgique
      rectFill(x, y, w / 3, h, [0, 0, 0]);
      rectFill(x + w / 3, y, w / 3, h, [250, 224, 66]);
      rectFill(x + (2 * w) / 3, y, w / 3, h, [237, 41, 57]);
      break;
    case 'CH': // Suisse
      rectFill(x, y, w, h, [218, 41, 28]);
      rectFill(x + w * 0.42, y + h * 0.18, w * 0.16, h * 0.64, [255, 255, 255]);
      rectFill(x + w * 0.28, y + h * 0.4, w * 0.44, h * 0.2, [255, 255, 255]);
      break;
    case 'CA': // Canada
      rectFill(x, y, w * 0.25, h, [216, 6, 33]);
      rectFill(x + w * 0.25, y, w * 0.5, h, [255, 255, 255]);
      rectFill(x + w * 0.75, y, w * 0.25, h, [216, 6, 33]);
      doc.setFillColor(216, 6, 33);
      doc.triangle(x + w / 2, y + h * 0.25, x + w * 0.4, y + h * 0.58, x + w * 0.6, y + h * 0.58, 'F');
      rectFill(x + w * 0.48, y + h * 0.58, w * 0.04, h * 0.18, [216, 6, 33]);
      break;
    case 'HT': // Haïti
      rectFill(x, y, w, h / 2, [0, 32, 159]);
      rectFill(x, y + h / 2, w, h / 2, [210, 16, 52]);
      rectFill(x + w * 0.43, y + h * 0.4, w * 0.14, h * 0.2, [255, 255, 255]);
      break;
    default:
      drawn = false;
  }

  if (drawn) {
    doc.setDrawColor(60, 60, 60);
    doc.setLineWidth(0.25);
    doc.rect(x, y, w, h, 'S');
  }
  return drawn;
};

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

const drawLaurelSprig = (
  doc: jsPDF,
  cx: number,
  cy: number,
  side: -1 | 1,
  color: [number, number, number]
) => {
  doc.setDrawColor(color[0], color[1], color[2]);
  doc.setFillColor(color[0], color[1], color[2]);
  doc.setLineWidth(0.5);
  const steps = 6;
  const radius = 14;
  for (let i = 0; i < steps; i++) {
    const angle = (-65 + i * 24) * (Math.PI / 180);
    const x = cx + side * Math.cos(angle) * radius;
    const y = cy + Math.sin(angle) * radius;
    const leafAngle = angle + (side === 1 ? 0.35 : -0.35);
    doc.ellipse(x, y, 2.5, 1.0, 'F');
    doc.line(
      x - Math.cos(leafAngle) * 1.8,
      y - Math.sin(leafAngle) * 1.8,
      x + Math.cos(leafAngle) * 1.8,
      y + Math.sin(leafAngle) * 1.8
    );
  }
  // Curved stem
  doc.setLineWidth(0.45);
  for (let i = 0; i < steps - 1; i++) {
    const a1 = (-65 + i * 24) * (Math.PI / 180);
    const a2 = (-65 + (i + 1) * 24) * (Math.PI / 180);
    doc.line(
      cx + side * Math.cos(a1) * (radius - 0.5),
      cy + Math.sin(a1) * (radius - 0.5),
      cx + side * Math.cos(a2) * (radius - 0.5),
      cy + Math.sin(a2) * (radius - 0.5)
    );
  }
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
  const tpl: HonorTemplateId = options.template || 'classique_royal';

  // Palette optimized for crisp printing on white paper
  const basePalettes: Record<typeof effectiveType, { primary: [number, number, number]; accent: [number, number, number]; lightTint: [number, number, number]; defaultTitle: string; defaultSubtitle: string }> = {
    tableau_honneur: {
      primary: [20, 42, 96],
      accent: [146, 94, 6],
      lightTint: [248, 245, 236],
      defaultTitle: "TABLEAU D'HONNEUR",
      defaultSubtitle: "CERTIFICAT DE MÉRITE ET D'EXCELLENCE SCOLAIRE",
    },
    felicitations: {
      primary: [6, 95, 70],
      accent: [146, 94, 6],
      lightTint: [240, 248, 244],
      defaultTitle: "DIPLÔME DE FÉLICITATIONS",
      defaultSubtitle: "FÉLICITATIONS OFFICIELLES DU CONSEIL DE CLASSE",
    },
    both: {
      primary: [20, 42, 96],
      accent: [6, 95, 70],
      lightTint: [243, 246, 250],
      defaultTitle: "TABLEAU D'HONNEUR & FÉLICITATIONS",
      defaultSubtitle: "DISTINCTION D'EXCELLENCE ACADÉMIQUE",
    },
    matiere: {
      primary: [67, 20, 120],
      accent: [146, 94, 6],
      lightTint: [246, 244, 252],
      defaultTitle: `EXCELLENCE EN ${(entry.matiere_nom || 'MATIÈRE').toUpperCase()}`,
      defaultSubtitle: "DIPLÔME DU MEILLEUR RÉSULTAT DISCIPLINAIRE",
    },
  };

  const rawPal = basePalettes[effectiveType];
  const pal =
    tpl === 'minimaliste_noir'
      ? {
          ...rawPal,
          primary: [0, 0, 0] as [number, number, number],
          accent: [0, 0, 0] as [number, number, number],
          lightTint: [255, 255, 255] as [number, number, number],
        }
      : tpl === 'laurier_prestige'
      ? {
          ...rawPal,
          primary: [91, 58, 5] as [number, number, number],
          accent: [15, 23, 42] as [number, number, number],
          lightTint: [250, 247, 239] as [number, number, number],
        }
      : tpl === 'moderne_epure'
      ? {
          ...rawPal,
          primary: [6, 95, 70] as [number, number, number],
          accent: [15, 23, 42] as [number, number, number],
          lightTint: [244, 248, 246] as [number, number, number],
        }
      : tpl === 'officiel_ruban'
      ? {
          ...rawPal,
          primary: [67, 20, 120] as [number, number, number],
          accent: [146, 94, 6] as [number, number, number],
          lightTint: [248, 246, 252] as [number, number, number],
        }
      : rawPal;

  const isModern = tpl === 'moderne_epure';
  const isMono = tpl === 'minimaliste_noir';
  const isLaurel = tpl === 'laurier_prestige';
  const isAcademic = tpl === 'officiel_ruban';

  // White base page (print-friendly)
  doc.setFillColor(255, 255, 255);
  doc.rect(0, 0, pageW, pageH, 'F');

  // === TEMPLATE-SPECIFIC FRAMES & ORNAMENTS ===
  if (isModern) {
    // Sleek vertical accent bar left + thin horizontal baseline
    doc.setFillColor(pal.primary[0], pal.primary[1], pal.primary[2]);
    doc.rect(0, 0, 14, pageH, 'F');
    doc.setFillColor(pal.accent[0], pal.accent[1], pal.accent[2]);
    doc.rect(14, 0, 1.5, pageH, 'F');
    doc.setDrawColor(0, 0, 0);
    doc.setLineWidth(0.35);
    doc.rect(20, 10, pageW - 30, pageH - 20, 'S');
  } else if (isMono) {
    // Ultra-clean black-and-white geometric frame (zero color ink)
    doc.setDrawColor(0, 0, 0);
    doc.setLineWidth(1.6);
    doc.rect(10, 10, pageW - 20, pageH - 20, 'S');
    doc.setLineWidth(0.4);
    doc.rect(13, 13, pageW - 26, pageH - 26, 'S');
    // Small black corner squares
    const sq = 3;
    doc.setFillColor(0, 0, 0);
    doc.rect(10, 10, sq, sq, 'F');
    doc.rect(pageW - 10 - sq, 10, sq, sq, 'F');
    doc.rect(10, pageH - 10 - sq, sq, sq, 'F');
    doc.rect(pageW - 10 - sq, pageH - 10 - sq, sq, sq, 'F');
  } else if (isLaurel) {
    // Prestige gold-bronze double border with soft inner dots
    doc.setDrawColor(pal.primary[0], pal.primary[1], pal.primary[2]);
    doc.setLineWidth(1.8);
    doc.rect(9, 9, pageW - 18, pageH - 18, 'S');
    doc.setDrawColor(pal.accent[0], pal.accent[1], pal.accent[2]);
    doc.setLineWidth(0.4);
    doc.rect(12, 12, pageW - 24, pageH - 24, 'S');
    doc.setDrawColor(pal.primary[0], pal.primary[1], pal.primary[2]);
    doc.setLineWidth(0.8);
    doc.rect(14.5, 14.5, pageW - 29, pageH - 29, 'S');
    drawCornerOrnament(doc, 16.5, 16.5, 1, 1, pal.primary);
    drawCornerOrnament(doc, pageW - 16.5, 16.5, -1, 1, pal.primary);
    drawCornerOrnament(doc, 16.5, pageH - 16.5, 1, -1, pal.primary);
    drawCornerOrnament(doc, pageW - 16.5, pageH - 16.5, -1, -1, pal.primary);
  } else if (isAcademic) {
    // Quadruple symmetrical border + top/bottom crest notches
    doc.setDrawColor(pal.primary[0], pal.primary[1], pal.primary[2]);
    doc.setLineWidth(2.6);
    doc.rect(8, 8, pageW - 16, pageH - 16, 'S');
    doc.setDrawColor(pal.accent[0], pal.accent[1], pal.accent[2]);
    doc.setLineWidth(0.9);
    doc.rect(11.5, 11.5, pageW - 23, pageH - 23, 'S');
    doc.setDrawColor(pal.primary[0], pal.primary[1], pal.primary[2]);
    doc.setLineWidth(0.35);
    doc.rect(13.5, 13.5, pageW - 27, pageH - 27, 'S');
    doc.setDrawColor(pal.accent[0], pal.accent[1], pal.accent[2]);
    doc.setLineWidth(0.35);
    doc.rect(15.5, 15.5, pageW - 31, pageH - 31, 'S');
    // Subtle corner diamonds
    [
      [15.5, 15.5],
      [pageW - 15.5, 15.5],
      [15.5, pageH - 15.5],
      [pageW - 15.5, pageH - 15.5],
    ].forEach(([dx, dy]) => {
      doc.setFillColor(pal.primary[0], pal.primary[1], pal.primary[2]);
      doc.circle(dx, dy, 1.8, 'F');
      doc.setFillColor(pal.accent[0], pal.accent[1], pal.accent[2]);
      doc.circle(dx, dy, 0.9, 'F');
    });
  } else {
    // classique_royal
    doc.setDrawColor(pal.primary[0], pal.primary[1], pal.primary[2]);
    doc.setLineWidth(2.4);
    doc.rect(9, 9, pageW - 18, pageH - 18, 'S');
    doc.setDrawColor(pal.accent[0], pal.accent[1], pal.accent[2]);
    doc.setLineWidth(0.7);
    doc.rect(12.5, 12.5, pageW - 25, pageH - 25, 'S');
    doc.setDrawColor(pal.primary[0], pal.primary[1], pal.primary[2]);
    doc.setLineWidth(0.35);
    doc.rect(14.5, 14.5, pageW - 29, pageH - 29, 'S');
    drawCornerOrnament(doc, 16, 16, 1, 1, pal.accent);
    drawCornerOrnament(doc, pageW - 16, 16, -1, 1, pal.accent);
    drawCornerOrnament(doc, 16, pageH - 16, 1, -1, pal.accent);
    drawCornerOrnament(doc, pageW - 16, pageH - 16, -1, -1, pal.accent);
  }

  // Adjust center slightly right for modern sidebar template
  const contentCx = isModern ? cx + 4 : cx;
  const logoX = isModern ? 27 : 24;

  // Header band: logo left, school identity centered, academic year badge right
  const hasLogo = tryAddImage(doc, options.schoolLogo, logoX, 20, 22, 22);
  if (!hasLogo) {
    doc.setDrawColor(pal.primary[0], pal.primary[1], pal.primary[2]);
    doc.setLineWidth(0.5);
    doc.circle(logoX + 11, 31, 9.5, 'S');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(pal.primary[0], pal.primary[1], pal.primary[2]);
    const initials = (options.schoolName || 'EP')
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map(w => w[0]?.toUpperCase() || '')
      .join('');
    doc.text(initials || 'EP', logoX + 11, 33, { align: 'center' });
  }

  const showFlag = options.showFlag !== false;
  const flagPos = options.flagPosition || 'top_right';
  const resolvedFlagCode = (options.flagCode !== undefined ? options.flagCode : detectCountryFlagCode(`${options.republique || ''} ${options.countryName || ''}`));
  const hasFlagToDraw = showFlag && (Boolean(options.flagImageDataUrl) || Boolean(resolvedFlagCode));

  let headerY = hasFlagToDraw && flagPos === 'top_center' ? 28.5 : 24;
  if (hasFlagToDraw && flagPos === 'top_center') {
    drawCountryFlag(doc, resolvedFlagCode, options.flagImageDataUrl, contentCx - 7, 15.8, 14, 9.2);
  }
  if (options.republique) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(0, 0, 0);
    doc.text(options.republique.toUpperCase(), contentCx, headerY, { align: 'center' });
    headerY += hasFlagToDraw && flagPos === 'top_center' ? 3.8 : 4.2;
  }
  if (options.ministere) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.4);
    doc.setTextColor(0, 0, 0);
    doc.text(options.ministere, contentCx, headerY, { align: 'center', maxWidth: 175 });
    headerY += hasFlagToDraw && flagPos === 'top_center' ? 3.8 : 4.5;
  }

  doc.setFont(isModern ? 'helvetica' : 'times', 'bold');
  doc.setFontSize(hasFlagToDraw && flagPos === 'top_center' ? 14.5 : (isModern ? 15.5 : 17));
  doc.setTextColor(isMono ? 0 : pal.primary[0], isMono ? 0 : pal.primary[1], isMono ? 0 : pal.primary[2]);
  doc.text((options.schoolName || 'ÉTABLISSEMENT SCOLAIRE').toUpperCase(), contentCx, headerY + (hasFlagToDraw && flagPos === 'top_center' ? 1.2 : 2), { align: 'center', maxWidth: 185 });
  headerY += hasFlagToDraw && flagPos === 'top_center' ? 5.6 : 7.5;

  const contactBits = [options.schoolAddress, options.schoolPhone, options.schoolEmail].filter(Boolean);
  if (contactBits.length > 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.6);
    doc.setTextColor(0, 0, 0);
    doc.text(contactBits.join('  •  '), contentCx, headerY, { align: 'center', maxWidth: 195 });
    headerY += 4;
  }

  // Right header slot: crisp country flag above academic year badge (when top_right)
  if (hasFlagToDraw && flagPos === 'top_right') {
    const flagW = 16.5;
    const flagH = 10.8;
    const flagX = pageW - 45 - flagW / 2;
    drawCountryFlag(doc, resolvedFlagCode, options.flagImageDataUrl, flagX, 16.8, flagW, flagH);

    doc.setDrawColor(pal.accent[0], pal.accent[1], pal.accent[2]);
    doc.setFillColor(pal.lightTint[0], pal.lightTint[1], pal.lightTint[2]);
    doc.setLineWidth(0.5);
    doc.roundedRect(pageW - 66, 29.8, 42, 13.8, isModern ? 0.5 : 2, isModern ? 0.5 : 2, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.5);
    doc.setTextColor(0, 0, 0);
    doc.text('ANNÉE SCOLAIRE', pageW - 45, 34.8, { align: 'center' });
    doc.setFontSize(9.2);
    doc.setTextColor(isMono ? 0 : pal.primary[0], isMono ? 0 : pal.primary[1], isMono ? 0 : pal.primary[2]);
    doc.text(options.anneeScolaire || '—', pageW - 45, 40.8, { align: 'center' });
  } else {
    doc.setDrawColor(pal.accent[0], pal.accent[1], pal.accent[2]);
    doc.setFillColor(pal.lightTint[0], pal.lightTint[1], pal.lightTint[2]);
    doc.setLineWidth(0.5);
    doc.roundedRect(pageW - 66, 21, 42, 16, isModern ? 0.5 : 2, isModern ? 0.5 : 2, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.8);
    doc.setTextColor(0, 0, 0);
    doc.text('ANNÉE SCOLAIRE', pageW - 45, 26.8, { align: 'center' });
    doc.setFontSize(9.5);
    doc.setTextColor(isMono ? 0 : pal.primary[0], isMono ? 0 : pal.primary[1], isMono ? 0 : pal.primary[2]);
    doc.text(options.anneeScolaire || '—', pageW - 45, 33.2, { align: 'center' });
  }

  // Horizontal divider under header
  doc.setDrawColor(pal.accent[0], pal.accent[1], pal.accent[2]);
  doc.setLineWidth(isMono ? 0.6 : 0.8);
  doc.line(isModern ? 28 : 30, 46.5, pageW - 24, 46.5);

  // Main certificate title
  const titleText = (options.customTitle && options.customTitle.trim())
    ? options.customTitle.trim().toUpperCase()
    : rawPal.defaultTitle;

  if (isMono) {
    // Print-eco outlined black box (zero solid fill)
    doc.setDrawColor(0, 0, 0);
    doc.setLineWidth(1.0);
    doc.rect(contentCx - 102, 52, 204, 16, 'S');
    doc.setLineWidth(0.35);
    doc.rect(contentCx - 100.5, 53.5, 201, 13, 'S');
    doc.setFont('times', 'bold');
    doc.setFontSize(effectiveType === 'both' ? 16.5 : 20);
    doc.setTextColor(0, 0, 0);
    doc.text(titleText, contentCx, 62.8, { align: 'center', maxWidth: 194 });
  } else if (isModern) {
    // Minimal left-aligned accent underline heading
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(effectiveType === 'both' ? 18 : 21.5);
    doc.setTextColor(pal.primary[0], pal.primary[1], pal.primary[2]);
    doc.text(titleText, contentCx, 62.5, { align: 'center', maxWidth: 220 });
    doc.setDrawColor(pal.primary[0], pal.primary[1], pal.primary[2]);
    doc.setLineWidth(1.2);
    doc.line(contentCx - 48, 66.5, contentCx + 48, 66.5);
  } else if (isLaurel) {
    // Refined double-ruled title band on light tint
    doc.setFillColor(pal.lightTint[0], pal.lightTint[1], pal.lightTint[2]);
    doc.setDrawColor(pal.primary[0], pal.primary[1], pal.primary[2]);
    doc.setLineWidth(0.8);
    doc.rect(contentCx - 104, 52, 208, 16, 'FD');
    doc.setLineWidth(0.35);
    doc.line(contentCx - 104, 54, contentCx + 104, 54);
    doc.line(contentCx - 104, 66, contentCx + 104, 66);
    doc.setFont('times', 'bold');
    doc.setFontSize(effectiveType === 'both' ? 16.5 : 20);
    doc.setTextColor(pal.primary[0], pal.primary[1], pal.primary[2]);
    doc.text(titleText, contentCx, 62.5, { align: 'center', maxWidth: 196 });
  } else {
    // classique_royal & officiel_ruban solid ribbon
    doc.setFillColor(pal.primary[0], pal.primary[1], pal.primary[2]);
    doc.roundedRect(contentCx - 102, 52.5, 204, 16, isAcademic ? 0.8 : 2.5, isAcademic ? 0.8 : 2.5, 'F');
    if (isAcademic) {
      doc.setDrawColor(pal.accent[0], pal.accent[1], pal.accent[2]);
      doc.setLineWidth(0.5);
      doc.rect(contentCx - 100.2, 54.3, 200.4, 12.4, 'S');
    }
    doc.setFont('times', 'bold');
    doc.setFontSize(effectiveType === 'both' ? 16.5 : 20);
    doc.setTextColor(255, 255, 255);
    doc.text(titleText, contentCx, 63, { align: 'center', maxWidth: 196 });
  }

  // Subtitle + Period
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(isMono ? 0 : pal.accent[0], isMono ? 0 : pal.accent[1], isMono ? 0 : pal.accent[2]);
  doc.text(rawPal.defaultSubtitle, contentCx, 75, { align: 'center' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(0, 0, 0);
  const scopeLabel = entry.scopeLabel || options.scopeTitle;
  doc.text(`${options.periodeLabel}  •  ${scopeLabel}`, contentCx, 82, { align: 'center', maxWidth: 230 });

  // Lead-in sentence
  doc.setFont(isModern ? 'helvetica' : 'times', 'italic');
  doc.setFontSize(11.5);
  doc.setTextColor(0, 0, 0);
  doc.text('La Direction et le Conseil de Classe décernent la présente distinction à :', contentCx, 93, { align: 'center' });

  // Student Name centerpiece (with optional laurel sprigs on laurier_prestige)
  const fullName = `${(entry.nom || '').toUpperCase()} ${entry.prenom || ''}`.trim();
  const nameY = 107.5;
  if (isLaurel) {
    const spread = Math.min(108, Math.max(76, fullName.length * 3.5 + 18));
    drawLaurelSprig(doc, contentCx - spread, nameY - 3, -1, pal.primary);
    drawLaurelSprig(doc, contentCx + spread, nameY - 3, 1, pal.primary);
  }
  doc.setFont(isModern ? 'helvetica' : 'times', 'bold');
  doc.setFontSize(isModern ? 24 : 26);
  doc.setTextColor(0, 0, 0);
  doc.text(fullName, contentCx, nameY, { align: 'center', maxWidth: 220 });

  // Crisp underline beneath student name
  const nameLineHalf = Math.min(98, Math.max(55, fullName.length * 3.0));
  doc.setDrawColor(isMono ? 0 : pal.accent[0], isMono ? 0 : pal.accent[1], isMono ? 0 : pal.accent[2]);
  doc.setLineWidth(isAcademic ? 0.5 : 1.0);
  doc.line(contentCx - nameLineHalf, 111, contentCx + nameLineHalf, 111);
  if (isAcademic) {
    doc.line(contentCx - nameLineHalf + 10, 112.5, contentCx + nameLineHalf - 10, 112.5);
  }

  // Student meta line
  const metaParts: string[] = [];
  if (entry.classe_nom) metaParts.push(`Classe : ${entry.classe_nom}`);
  if (entry.niveau && !entry.classe_nom?.toLowerCase().includes(entry.niveau.toLowerCase())) {
    metaParts.push(`Niveau : ${entry.niveau}`);
  }
  if (entry.matricule) metaParts.push(`Matricule : ${entry.matricule}`);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(0, 0, 0);
  doc.text(metaParts.join('   |   '), contentCx, 119.5, { align: 'center' });

  // Stats row
  const showSeuilBox = Boolean(entry.isPrimaryCycle && entry.seuilLabel && effectiveType !== 'matiere');
  const boxCount = showSeuilBox ? 3 : 2;
  const boxW = showSeuilBox ? 64 : 78;
  const boxGap = 10;
  const totalBoxesW = boxCount * boxW + (boxCount - 1) * boxGap;
  let bx = contentCx - totalBoxesW / 2;
  const by = 126;
  const bh = 20;

  if (isAcademic) {
    // Circular medallion on the left for rank + clean rectangle stats
    const medX = contentCx - 80;
    const medY = by + 10;
    doc.setFillColor(pal.lightTint[0], pal.lightTint[1], pal.lightTint[2]);
    doc.setDrawColor(pal.accent[0], pal.accent[1], pal.accent[2]);
    doc.setLineWidth(0.9);
    doc.circle(medX, medY, 12.5, 'FD');
    doc.setLineWidth(0.35);
    doc.circle(medX, medY, 10.5, 'S');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6);
    doc.setTextColor(0, 0, 0);
    doc.text('RANG', medX, medY - 4, { align: 'center' });
    doc.setFont('times', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(pal.primary[0], pal.primary[1], pal.primary[2]);
    doc.text(`${formatRank(entry.rang, entry.sexe)}${entry.effectif ? `/${entry.effectif}` : ''}`, medX, medY + 3.5, { align: 'center' });

    bx = contentCx - 52;
  } else {
    // Box 1: Rank
    doc.setFillColor(pal.lightTint[0], pal.lightTint[1], pal.lightTint[2]);
    doc.setDrawColor(isMono ? 0 : pal.primary[0], isMono ? 0 : pal.primary[1], isMono ? 0 : pal.primary[2]);
    doc.setLineWidth(0.5);
    doc.roundedRect(bx, by, boxW, bh, isModern ? 0.5 : 2, isModern ? 0.5 : 2, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(0, 0, 0);
    doc.text('CLASSEMENT', bx + boxW / 2, by + 6, { align: 'center' });
    doc.setFont(isModern ? 'helvetica' : 'times', 'bold');
    doc.setFontSize(14);
    doc.setTextColor(isMono ? 0 : pal.primary[0], isMono ? 0 : pal.primary[1], isMono ? 0 : pal.primary[2]);
    const rankText = `${formatRank(entry.rang, entry.sexe)}${entry.effectif ? ` / ${entry.effectif}` : ''}`;
    doc.text(rankText, bx + boxW / 2, by + 14.5, { align: 'center' });
    bx += boxW + boxGap;
  }

  // Box 2: Moyenne
  doc.setFillColor(pal.lightTint[0], pal.lightTint[1], pal.lightTint[2]);
  doc.setDrawColor(isMono ? 0 : pal.accent[0], isMono ? 0 : pal.accent[1], isMono ? 0 : pal.accent[2]);
  doc.setLineWidth(0.5);
  doc.roundedRect(bx, by, boxW, bh, isModern ? 0.5 : 2, isModern ? 0.5 : 2, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(0, 0, 0);
  doc.text(effectiveType === 'matiere' ? 'NOTE / MOYENNE' : 'MOYENNE GÉNÉRALE', bx + boxW / 2, by + 6, { align: 'center' });
  doc.setFont(isModern ? 'helvetica' : 'times', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(isMono ? 0 : pal.accent[0], isMono ? 0 : pal.accent[1], isMono ? 0 : pal.accent[2]);
  doc.text(formatScore(entry.moyenne, scale), bx + boxW / 2, by + 14.5, { align: 'center' });
  bx += boxW + boxGap;

  // Box 3 (Maternelle & Primaire only): Seuil de réussite
  if (showSeuilBox) {
    doc.setFillColor(pal.lightTint[0], pal.lightTint[1], pal.lightTint[2]);
    doc.setDrawColor(isMono ? 0 : pal.primary[0], isMono ? 0 : pal.primary[1], isMono ? 0 : pal.primary[2]);
    doc.roundedRect(bx, by, boxW, bh, isModern ? 0.5 : 2, isModern ? 0.5 : 2, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(0, 0, 0);
    doc.text('SEUIL DE RÉUSSITE', bx + boxW / 2, by + 6, { align: 'center' });
    doc.setFont(isModern ? 'helvetica' : 'times', 'bold');
    doc.setFontSize(12.5);
    doc.setTextColor(isMono ? 0 : pal.primary[0], isMono ? 0 : pal.primary[1], isMono ? 0 : pal.primary[2]);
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

  doc.setFont(isModern ? 'helvetica' : 'times', 'italic');
  doc.setFontSize(11);
  doc.setTextColor(0, 0, 0);
  doc.text(`« ${citation} »`, contentCx, 154, { align: 'center', maxWidth: 225 });

  // Footer: date, optional 2nd signatory (Censeur / Directeur des études...), stamp, primary signatory
  const issueDate = options.issueDate || new Date().toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' });
  const cleanMotto = sanitizeHonorMotto(options.schoolMotto);
  const sig2Title = (options.signatory2Title || '').trim();
  const sig2Name = (options.signatory2Name || '').trim();
  const hasSecondSignatory = Boolean(sig2Title || sig2Name);
  const sigTitle = (options.signatoryTitle && options.signatoryTitle.trim()) || 'Le Chef d’Établissement';
  const sigName = (options.signatoryName || '').trim();

  if (hasSecondSignatory) {
    // Dual-signatory balanced footer:
    // Left: 2nd signatory (e.g. Le Censeur / Le Directeur des Études)
    // Center: issue date + stamp
    // Right: primary signatory (e.g. Le Proviseur / Le Directeur)
    const leftSigX = isModern ? 64 : 60;
    const rightSigX = pageW - 60;

    if (sig2Title) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(0, 0, 0);
      doc.text(sig2Title, leftSigX, 170, { align: 'center', maxWidth: 74 });
    }
    doc.setDrawColor(0, 0, 0);
    doc.setLineWidth(0.35);
    doc.line(leftSigX - 30, 185, leftSigX + 30, 185);
    if (isAcademic) {
      doc.setLineWidth(0.2);
      doc.line(leftSigX - 26, 186.5, leftSigX + 26, 186.5);
    }
    if (sig2Name) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(0, 0, 0);
      doc.text(sig2Name, leftSigX, 191, { align: 'center', maxWidth: 74 });
    }

    // Center: Issue date neatly above stamp (no currency)
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.8);
    doc.setTextColor(0, 0, 0);
    doc.text(`Délivré le ${issueDate}`, contentCx, 165, { align: 'center' });
    if (options.stampDataUrl) {
      tryAddImage(doc, options.stampDataUrl, contentCx - 13, 167, 26, 26);
    }

    // Right: Primary signatory
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(0, 0, 0);
    doc.text(sigTitle, rightSigX, 170, { align: 'center', maxWidth: 74 });
    doc.setDrawColor(0, 0, 0);
    doc.setLineWidth(0.35);
    doc.line(rightSigX - 30, 185, rightSigX + 30, 185);
    if (isAcademic) {
      doc.setLineWidth(0.2);
      doc.line(rightSigX - 26, 186.5, rightSigX + 26, 186.5);
    }
    if (sigName) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(0, 0, 0);
      doc.text(sigName, rightSigX, 191, { align: 'center', maxWidth: 74 });
    }
  } else {
    // Single-signatory footer: date left (with optional non-currency motto), stamp center, signatory right
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(0, 0, 0);
    doc.text(`Délivré le ${issueDate}`, isModern ? 28 : 26, 174);
    if (cleanMotto) {
      doc.setFont(isModern ? 'helvetica' : 'times', 'italic');
      doc.setFontSize(8.5);
      doc.setTextColor(0, 0, 0);
      doc.text(cleanMotto, isModern ? 28 : 26, 181, { maxWidth: 95 });
    }

    if (options.stampDataUrl) {
      tryAddImage(doc, options.stampDataUrl, contentCx - 16, 163, 32, 32);
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(0, 0, 0);
    doc.text(sigTitle, pageW - 58, 170, { align: 'center', maxWidth: 76 });

    doc.setDrawColor(0, 0, 0);
    doc.setLineWidth(0.35);
    doc.line(pageW - 88, 185, pageW - 28, 185);
    if (isAcademic) {
      doc.setLineWidth(0.2);
      doc.line(pageW - 84, 186.5, pageW - 32, 186.5);
    }

    if (sigName) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(0, 0, 0);
      doc.text(sigName, pageW - 58, 191, { align: 'center', maxWidth: 76 });
    }
  }
};

export const downloadJsPdfDocument = (doc: jsPDF, filename = 'document.pdf') => {
  const safeName = String(filename || 'document.pdf')
    .replace(/[<>:"/\\|?*\x00-\x1F]+/g, '_')
    .replace(/\s+/g, '_');
  const finalName = safeName.toLowerCase().endsWith('.pdf') ? safeName : `${safeName}.pdf`;
  try {
    const blob = doc.output('blob');
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = finalName;
    a.rel = 'noopener';
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      try { document.body.removeChild(a); } catch {}
      try { URL.revokeObjectURL(url); } catch {}
    }, 1500);
  } catch (blobErr) {
    console.warn('Blob PDF download failed, falling back to doc.save():', blobErr);
    doc.save(finalName);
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
        downloadJsPdfDocument(doc, fallbackFilename);
      } finally {
        cleanup();
      }
    };
  } catch {
    downloadJsPdfDocument(doc, fallbackFilename);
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
    downloadJsPdfDocument(doc, filename);
  }
};

export const generateHonorRollPreviewBlobUrl = (
  entry: HonorStudentEntry,
  options: HonorCertificateOptions
): string => {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const effectiveType: 'tableau_honneur' | 'felicitations' | 'both' | 'matiere' =
    options.awardType === 'separate_both' ? 'tableau_honneur' : options.awardType;
  drawSingleCertificatePage(doc, entry, options, effectiveType);
  const blob = doc.output('blob');
  return URL.createObjectURL(blob);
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
  const summaryShowFlag = options.showFlag !== false;
  const summaryFlagCode = options.flagCode !== undefined ? options.flagCode : detectCountryFlagCode(`${options.republique || ''} ${options.countryName || ''}`);
  if (summaryShowFlag && (options.flagImageDataUrl || summaryFlagCode)) {
    drawCountryFlag(doc, summaryFlagCode, options.flagImageDataUrl, pageW - 30, 12, 16, 10.5);
  }
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(20, 42, 96);
  doc.text((options.schoolName || 'ÉTABLISSEMENT SCOLAIRE').toUpperCase(), cx, 16, { align: 'center', maxWidth: 140 });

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
  const sig2Title = (options.signatory2Title || '').trim();
  const sig2Name = (options.signatory2Name || '').trim();
  const hasSig2 = Boolean(sig2Title || sig2Name);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(0, 0, 0);
  if (hasSig2) {
    doc.text(`Fait le ${issueDate}`, cx, currentY + 2, { align: 'center' });
    if (options.stampDataUrl) {
      tryAddImage(doc, options.stampDataUrl, cx - 13, currentY + 4, 26, 26);
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    if (sig2Title) doc.text(sig2Title, 42, currentY + 9, { align: 'center', maxWidth: 68 });
    if (sig2Name) doc.text(sig2Name, 42, currentY + 26, { align: 'center', maxWidth: 68 });

    doc.text(options.signatoryTitle || 'Le Chef d’Établissement', pageW - 42, currentY + 9, { align: 'center', maxWidth: 68 });
    if (options.signatoryName) {
      doc.text(options.signatoryName, pageW - 42, currentY + 26, { align: 'center', maxWidth: 68 });
    }
  } else {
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
  }

  const filename = options.filename || `palmares_${options.anneeScolaire.replace(/[^0-9-]/g, '') || 'annee'}.pdf`;
  if (mode === 'print') {
    printJsPdfDocument(doc, filename);
  } else {
    downloadJsPdfDocument(doc, filename);
  }
};

export interface StudentSubjectPerfRow {
  eleve_id: number;
  nom: string;
  prenom: string;
  matricule?: string;
  classe_nom?: string;
  sexe?: string;
  moyenneGenerale?: number | null;
  rangClasse?: number | null;
  subjects: Array<{
    matiere_id?: number;
    matiere_nom: string;
    moy: number;
    rangMatiere?: number | null;
  }>;
}

export const generateStudentSubjectPerformancePdf = (
  students: StudentSubjectPerfRow[],
  options: HonorCertificateOptions & { reportTitle?: string; filename?: string },
  mode: 'download' | 'print' = 'download'
) => {
  if (!students || students.length === 0) return;

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = 210;
  const cx = pageW / 2;
  const scale = options.gradingScale || 20;

  // School header
  if (options.logoDataUrl) {
    tryAddImage(doc, options.logoDataUrl, 14, 10, 18, 18);
  }
  const flagEnabled = options.showFlag !== false;
  const resolvedFlagCode = options.flagCode && options.flagCode !== 'auto'
    ? options.flagCode
    : detectCountryFlagCode(options.countryName, options.republique);
  if (flagEnabled && (options.flagImageDataUrl || resolvedFlagCode)) {
    drawCountryFlag(doc, pageW - 31, 13, 17, 11.3, resolvedFlagCode, options.flagImageDataUrl, true);
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12.5);
  doc.setTextColor(0, 0, 0);
  doc.text((options.schoolName || 'ÉTABLISSEMENT SCOLAIRE').toUpperCase(), cx, 16, { align: 'center', maxWidth: 140 });

  const contact = [options.schoolAddress, options.schoolPhone ? `Tél : ${options.schoolPhone}` : '', options.schoolEmail].filter(Boolean).join(' • ');
  if (contact) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(0, 0, 0);
    doc.text(contact, cx, 21.5, { align: 'center', maxWidth: 145 });
  }

  doc.setDrawColor(20, 42, 96);
  doc.setLineWidth(0.7);
  doc.line(14, 29, pageW - 14, 29);

  doc.setFont('times', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(0, 0, 0);
  doc.text((options.reportTitle || 'PERFORMANCE PAR MATIÈRE — PAR ÉLÈVE').toUpperCase(), cx, 36.5, { align: 'center', maxWidth: 185 });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(0, 0, 0);
  doc.text(
    `${options.scopeTitle}  •  ${options.periodeLabel}  •  Année scolaire ${options.anneeScolaire}  •  ${students.length} élève(s)`,
    cx,
    42.5,
    { align: 'center', maxWidth: 185 }
  );

  const bodyRows = students.map((st, idx) => {
    const subjSummary = (st.subjects || [])
      .map(su => {
        const score = formatScore(su.moy, scale);
        const rLabel = su.rangMatiere ? ` (${su.rangMatiere === 1 ? '1er' : `${su.rangMatiere}e`})` : '';
        return `${su.matiere_nom}: ${score}${rLabel}`;
      })
      .join('  •  ');
    const moyStr = st.moyenneGenerale !== null && st.moyenneGenerale !== undefined
      ? formatScore(Number(st.moyenneGenerale), scale)
      : '—';
    const rankStr = st.rangClasse ? formatRank(st.rangClasse, st.sexe) : String(idx + 1);
    return [
      rankStr,
      `${(st.nom || '').toUpperCase()} ${st.prenom || ''}`.trim() + (st.matricule ? `\n(${st.matricule})` : ''),
      st.classe_nom || '—',
      moyStr,
      subjSummary || 'Aucune note',
    ];
  });

  autoTable(doc, {
    startY: 48,
    head: [['Rang', 'Élève', 'Classe', `Moy. (/${scale})`, 'Détail des performances par matière']],
    body: bodyRows,
    theme: 'grid',
    margin: { left: 12, right: 12 },
    styles: {
      fontSize: 7.5,
      textColor: [0, 0, 0],
      lineColor: [110, 110, 110],
      lineWidth: 0.2,
      cellPadding: 2.1,
      valign: 'middle',
    },
    headStyles: {
      fillColor: [20, 42, 96],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8,
    },
    columnStyles: {
      0: { halign: 'center', fontStyle: 'bold', cellWidth: 12 },
      1: { cellWidth: 38, fontStyle: 'bold' },
      2: { halign: 'center', cellWidth: 18 },
      3: { halign: 'center', fontStyle: 'bold', cellWidth: 19 },
      4: { cellWidth: 'auto' },
    },
  });

  const filename = options.filename || `performances_matieres_eleves_${options.anneeScolaire.replace(/[^0-9-]/g, '') || 'annee'}.pdf`;
  if (mode === 'print') {
    printJsPdfDocument(doc, filename);
  } else {
    downloadJsPdfDocument(doc, filename);
  }
};
