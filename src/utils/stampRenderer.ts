export type StampTemplateId =
  | 'round_classic'
  | 'round_seal'
  | 'oval_admin'
  | 'rect_framed'
  | 'octagonal_seal'
  | 'banner_validation';

export type StampFontFamily = 'sans' | 'serif' | 'mono';
export type StampBorderWeight = 'fine' | 'standard' | 'bold';
export type StampEmblem = 'none' | 'star' | 'laurel' | 'shield' | 'book' | 'logo';

export interface StampConfig {
  name: string;
  template: StampTemplateId;
  color: string;
  topText: string;
  bottomText: string;
  centerLine1: string;
  centerLine2: string;
  centerLine3: string;
  font: StampFontFamily;
  borderWeight: StampBorderWeight;
  emblem: StampEmblem;
  ringTextScale: number; // 0.75 - 1.35
  centerTextScale: number; // 0.75 - 1.35
  rotation: number; // -20 - 20 degrees
  inkEffect: boolean;
  showSideStars: boolean;
  uppercase: boolean;
  letterSpacing: number; // 0 - 4
  logoDataUrl?: string;
}

export interface StampPresetTemplate {
  id: StampTemplateId;
  label: string;
  description: string;
  aspect: 'square' | 'wide';
  defaults: Partial<StampConfig>;
}

export const STAMP_INK_COLORS = [
  { name: 'Bleu officiel', value: '#1D4ED8' },
  { name: 'Bleu nuit', value: '#1E3A8A' },
  { name: 'Rouge administratif', value: '#B91C1C' },
  { name: 'Vert émeraude', value: '#047857' },
  { name: 'Noir encre', value: '#111827' },
  { name: 'Violet institutionnel', value: '#6D28D9' },
  { name: 'Bronze / Or foncé', value: '#92400E' },
];

export const STAMP_TEMPLATES: StampPresetTemplate[] = [
  {
    id: 'round_classic',
    label: 'Rond officiel',
    description: 'Double cercle avec texte circulaire haut/bas',
    aspect: 'square',
    defaults: {
      centerLine1: 'LE FONDÉ',
      centerLine2: 'Direction Générale',
      showSideStars: true,
      emblem: 'star',
      rotation: 0,
    },
  },
  {
    id: 'round_seal',
    label: 'Sceau cranté',
    description: 'Anneau épais, filet pointillé et bandeau central',
    aspect: 'square',
    defaults: {
      centerLine1: 'DIRECTION',
      centerLine2: 'Sceau Officiel',
      showSideStars: true,
      emblem: 'shield',
      rotation: 0,
    },
  },
  {
    id: 'oval_admin',
    label: 'Ovale administratif',
    description: 'Format ovale classique pour actes et courriers',
    aspect: 'wide',
    defaults: {
      centerLine1: 'LE FONDÉ',
      centerLine2: 'Administration',
      showSideStars: true,
      emblem: 'none',
      rotation: 0,
    },
  },
  {
    id: 'rect_framed',
    label: 'Rectangle encadré',
    description: 'Double cadre structuré pour signature et mentions',
    aspect: 'wide',
    defaults: {
      centerLine1: 'CERTIFIÉ CONFORME',
      centerLine2: 'Direction Générale',
      showSideStars: false,
      emblem: 'none',
      rotation: 0,
    },
  },
  {
    id: 'octagonal_seal',
    label: 'Sceau octogonal',
    description: 'Bordure géométrique à 8 côtés et cœur circulaire',
    aspect: 'square',
    defaults: {
      centerLine1: 'SCOLARITÉ',
      centerLine2: 'Visa Officiel',
      showSideStars: true,
      emblem: 'book',
      rotation: 0,
    },
  },
  {
    id: 'banner_validation',
    label: 'Tampon de validation',
    description: 'Bandeau incliné pour Payé, Approuvé ou Original',
    aspect: 'wide',
    defaults: {
      centerLine1: 'APPROUVÉ',
      centerLine2: 'Le Fondé',
      showSideStars: false,
      emblem: 'none',
      rotation: -12,
    },
  },
];

export const STAMP_TEXT_PRESETS = [
  {
    label: 'Le Fondé',
    values: {
      name: 'Cachet du Fondé',
      centerLine1: 'LE FONDÉ',
      centerLine2: 'Administration Générale',
    },
  },
  {
    label: 'Direction',
    values: {
      name: 'Direction Générale',
      centerLine1: 'DIRECTION',
      centerLine2: 'Le Directeur',
    },
  },
  {
    label: 'Certifié conforme',
    values: {
      name: 'Certifié conforme',
      centerLine1: 'CERTIFIÉ',
      centerLine2: 'CONFORME À L\'ORIGINAL',
    },
  },
  {
    label: 'Payé',
    values: {
      name: 'Tampon Payé',
      centerLine1: 'PAYÉ',
      centerLine2: 'Comptabilité',
    },
  },
  {
    label: 'Secrétariat',
    values: {
      name: 'Secrétariat Général',
      centerLine1: 'SECRÉTARIAT',
      centerLine2: 'Général',
    },
  },
  {
    label: 'Censorat',
    values: {
      name: 'Visa Censorat',
      centerLine1: 'CENSORAT',
      centerLine2: 'Études & Discipline',
    },
  },
];

export function createDefaultStampConfig(schoolInfo?: any): StampConfig {
  const schoolName = String(schoolInfo?.nom || 'ÉTABLISSEMENT SCOLAIRE').trim();
  const cityOrCountry = [schoolInfo?.pays, schoolInfo?.telephone].filter(Boolean)[0] || 'ADMINISTRATION SCOLAIRE';
  const currentYear = new Date().getFullYear();
  return {
    name: 'Cachet officiel du Fondé',
    template: 'round_classic',
    color: '#1D4ED8',
    topText: schoolName.slice(0, 48),
    bottomText: String(cityOrCountry).slice(0, 40),
    centerLine1: 'LE FONDÉ',
    centerLine2: 'Direction Générale',
    centerLine3: `${currentYear} - ${currentYear + 1}`,
    font: 'serif',
    borderWeight: 'standard',
    emblem: 'star',
    ringTextScale: 1,
    centerTextScale: 1,
    rotation: 0,
    inkEffect: true,
    showSideStars: true,
    uppercase: true,
    letterSpacing: 1.4,
    logoDataUrl: typeof schoolInfo?.logo === 'string' && schoolInfo.logo.startsWith('data:image/')
      ? schoolInfo.logo
      : undefined,
  };
}

export function getStampFontStack(font: StampFontFamily): string {
  switch (font) {
    case 'serif':
      return '"Georgia", "Times New Roman", "Playfair Display", serif';
    case 'mono':
      return '"JetBrains Mono", "Courier New", monospace';
    default:
      return '"Plus Jakarta Sans", "Helvetica Neue", Arial, sans-serif';
  }
}

export function getStampDimensions(template: StampTemplateId): { width: number; height: number } {
  const tpl = STAMP_TEMPLATES.find(t => t.id === template);
  if (tpl?.aspect === 'wide') {
    return { width: 520, height: 320 };
  }
  return { width: 400, height: 400 };
}

export function getBorderStroke(weight: StampBorderWeight): { outer: number; inner: number; hairline: number } {
  switch (weight) {
    case 'fine':
      return { outer: 3.5, inner: 1.5, hairline: 1 };
    case 'bold':
      return { outer: 7, inner: 3, hairline: 1.8 };
    default:
      return { outer: 5, inner: 2.2, hairline: 1.3 };
  }
}

export function escapeXml(value: string): string {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function formatText(value: string, uppercase: boolean): string {
  const trimmed = String(value || '').trim();
  return uppercase ? trimmed.toUpperCase() : trimmed;
}

function fitFontSize(text: string, base: number, maxChars: number, min: number): number {
  const len = Math.max(1, text.length);
  if (len <= maxChars) return base;
  return Math.max(min, base * (maxChars / len));
}

function octagonPoints(cx: number, cy: number, r: number): string {
  const pts: string[] = [];
  for (let i = 0; i < 8; i++) {
    const angle = (Math.PI / 8) + (i * Math.PI) / 4;
    pts.push(`${(cx + r * Math.cos(angle)).toFixed(2)},${(cy + r * Math.sin(angle)).toFixed(2)}`);
  }
  return pts.join(' ');
}

function renderEmblemSvgString(emblem: StampEmblem, cx: number, cy: number, color: string, size: number, logoDataUrl?: string): string {
  if (emblem === 'none') return '';
  if (emblem === 'logo' && logoDataUrl && /^data:image\/(png|jpeg|jpg|webp|gif);base64,/i.test(logoDataUrl)) {
    const half = size * 0.9;
    return `<g opacity="0.88">
      <image href="${escapeXml(logoDataUrl)}" x="${cx - half}" y="${cy - half}" width="${half * 2}" height="${half * 2}" preserveAspectRatio="xMidYMid meet" />
    </g>`;
  }
  if (emblem === 'star') {
    const outer = size * 0.55;
    const inner = size * 0.23;
    const pts: string[] = [];
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? outer : inner;
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      pts.push(`${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`);
    }
    return `<polygon points="${pts.join(' ')}" fill="${color}" />`;
  }
  if (emblem === 'shield') {
    const s = size * 0.52;
    return `<path d="M${cx} ${cy - s} L${cx + s * 0.82} ${cy - s * 0.55} V${cy + s * 0.05} C${cx + s * 0.82} ${cy + s * 0.62} ${cx + s * 0.36} ${cy + s * 0.92} ${cx} ${cy + s * 1.05} C${cx - s * 0.36} ${cy + s * 0.92} ${cx - s * 0.82} ${cy + s * 0.62} ${cx - s * 0.82} ${cy + s * 0.05} V${cy - s * 0.55} Z" fill="none" stroke="${color}" stroke-width="2.2" />
      <path d="M${cx} ${cy - s * 0.42} L${cx + s * 0.25} ${cy + s * 0.08} L${cx} ${cy + s * 0.48} L${cx - s * 0.25} ${cy + s * 0.08} Z" fill="${color}" opacity="0.85" />`;
  }
  if (emblem === 'book') {
    const w = size * 0.65;
    const h = size * 0.45;
    return `<g stroke="${color}" stroke-width="2" fill="none" stroke-linejoin="round">
      <path d="M${cx} ${cy - h * 0.3} C${cx - w * 0.4} ${cy - h * 0.65} ${cx - w} ${cy - h * 0.45} ${cx - w} ${cy - h * 0.2} V${cy + h * 0.65} C${cx - w} ${cy + h * 0.4} ${cx - w * 0.4} ${cy + h * 0.25} ${cx} ${cy + h * 0.6}" />
      <path d="M${cx} ${cy - h * 0.3} C${cx + w * 0.4} ${cy - h * 0.65} ${cx + w} ${cy - h * 0.45} ${cx + w} ${cy - h * 0.2} V${cy + h * 0.65} C${cx + w} ${cy + h * 0.4} ${cx + w * 0.4} ${cy + h * 0.25} ${cx} ${cy + h * 0.6}" />
      <line x1="${cx}" y1="${cy - h * 0.3}" x2="${cx}" y2="${cy + h * 0.6}" />
    </g>`;
  }
  if (emblem === 'laurel') {
    return `<g stroke="${color}" stroke-width="2" fill="none" stroke-linecap="round">
      <path d="M${cx - size * 0.25} ${cy + size * 0.48} C${cx - size * 0.72} ${cy + size * 0.2} ${cx - size * 0.72} ${cy - size * 0.35} ${cx - size * 0.22} ${cy - size * 0.48}" />
      <path d="M${cx + size * 0.25} ${cy + size * 0.48} C${cx + size * 0.72} ${cy + size * 0.2} ${cx + size * 0.72} ${cy - size * 0.35} ${cx + size * 0.22} ${cy - size * 0.48}" />
      <circle cx="${cx}" cy="${cy}" r="${size * 0.14}" fill="${color}" stroke="none" />
    </g>`;
  }
  return '';
}

export function buildStampSvgMarkup(config: StampConfig, uid = 'exp'): string {
  const { width, height } = getStampDimensions(config.template);
  const cx = width / 2;
  const cy = height / 2;
  const safeColor = /^#[0-9a-fA-F]{6}$/.test(config.color) ? config.color : '#1D4ED8';
  const stroke = getBorderStroke(config.borderWeight);
  const fontFamily = getStampFontStack(config.font);

  const topText = formatText(config.topText, config.uppercase);
  const bottomText = formatText(config.bottomText, config.uppercase);
  const c1 = formatText(config.centerLine1, config.uppercase);
  const c2 = formatText(config.centerLine2, config.uppercase);
  const c3 = formatText(config.centerLine3, config.uppercase);

  const ls = Number.isFinite(config.letterSpacing) ? config.letterSpacing : 1.4;
  const rScale = Math.min(1.35, Math.max(0.75, config.ringTextScale || 1));
  const cScale = Math.min(1.35, Math.max(0.75, config.centerTextScale || 1));
  const rot = Math.min(20, Math.max(-20, config.rotation || 0));

  const filterDef = config.inkEffect
    ? `<filter id="ink-${uid}" x="-5%" y="-5%" width="110%" height="110%">
        <feTurbulence type="fractalNoise" baseFrequency="0.65" numOctaves="2" seed="7" result="noise" />
        <feColorMatrix type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 18 -8" in="noise" result="maskNoise" />
        <feComposite in="SourceGraphic" in2="maskNoise" operator="out" result="distressed" />
        <feBlend in="distressed" in2="SourceGraphic" mode="normal" />
      </filter>`
    : '';

  const filterAttr = config.inkEffect ? ` filter="url(#ink-${uid})"` : '';
  const defs: string[] = [filterDef];
  let body = '';

  if (config.template === 'round_classic' || config.template === 'round_seal') {
    const outerR = 178;
    const midR = 166;
    const textR = 136;
    const innerR = 112;

    defs.push(`<path id="topArc-${uid}" d="M ${cx - textR},${cy} A ${textR},${textR} 0 1,1 ${cx + textR},${cy}" />`);
    defs.push(`<path id="botArc-${uid}" d="M ${cx - textR},${cy} A ${textR},${textR} 0 1,0 ${cx + textR},${cy}" />`);

    const topFs = fitFontSize(topText, 21 * rScale, 26, 12);
    const botFs = fitFontSize(bottomText, 19 * rScale, 26, 11);
    const c1Fs = fitFontSize(c1, 27 * cScale, 12, 13);
    const c2Fs = fitFontSize(c2, 15 * cScale, 22, 9.5);
    const c3Fs = fitFontSize(c3, 12.5 * cScale, 24, 9);

    if (config.template === 'round_seal') {
      body += `<circle cx="${cx}" cy="${cy}" r="${outerR + 4}" fill="none" stroke="${safeColor}" stroke-width="${stroke.outer * 1.15}" stroke-dasharray="10 5" />`;
      body += `<circle cx="${cx}" cy="${cy}" r="${midR}" fill="none" stroke="${safeColor}" stroke-width="${stroke.inner}" />`;
      body += `<circle cx="${cx}" cy="${cy}" r="${innerR}" fill="none" stroke="${safeColor}" stroke-width="${stroke.inner}" />`;
      body += `<circle cx="${cx}" cy="${cy}" r="${innerR - 7}" fill="none" stroke="${safeColor}" stroke-width="${stroke.hairline}" stroke-dasharray="4 3" />`;
    } else {
      body += `<circle cx="${cx}" cy="${cy}" r="${outerR}" fill="none" stroke="${safeColor}" stroke-width="${stroke.outer}" />`;
      body += `<circle cx="${cx}" cy="${cy}" r="${midR}" fill="none" stroke="${safeColor}" stroke-width="${stroke.hairline}" />`;
      body += `<circle cx="${cx}" cy="${cy}" r="${innerR}" fill="none" stroke="${safeColor}" stroke-width="${stroke.inner}" />`;
    }

    if (topText) {
      body += `<text fill="${safeColor}" font-family="${escapeXml(fontFamily)}" font-size="${topFs.toFixed(1)}" font-weight="700" letter-spacing="${ls}">
        <textPath href="#topArc-${uid}" startOffset="50%" text-anchor="middle">${escapeXml(topText)}</textPath>
      </text>`;
    }
    if (bottomText) {
      body += `<text fill="${safeColor}" font-family="${escapeXml(fontFamily)}" font-size="${botFs.toFixed(1)}" font-weight="700" letter-spacing="${ls}">
        <textPath href="#botArc-${uid}" startOffset="50%" text-anchor="middle" dominant-baseline="hanging">${escapeXml(bottomText)}</textPath>
      </text>`;
    }
    if (config.showSideStars) {
      body += `<text x="${cx - textR}" y="${cy + 7}" fill="${safeColor}" font-size="18" text-anchor="middle">★</text>`;
      body += `<text x="${cx + textR}" y="${cy + 7}" fill="${safeColor}" font-size="18" text-anchor="middle">★</text>`;
    }

    if (config.template === 'round_seal') {
      body += `<rect x="${cx - 102}" y="${cy - 24}" width="204" height="48" rx="4" fill="none" stroke="${safeColor}" stroke-width="${stroke.inner}" />`;
      body += renderEmblemSvgString(config.emblem, cx, cy - 56, safeColor, 26, config.logoDataUrl);
      body += `<text x="${cx}" y="${cy + 9}" fill="${safeColor}" font-family="${escapeXml(fontFamily)}" font-size="${c1Fs.toFixed(1)}" font-weight="800" text-anchor="middle" letter-spacing="${ls * 0.8}">${escapeXml(c1)}</text>`;
      if (c2) {
        body += `<text x="${cx}" y="${cy + 48}" fill="${safeColor}" font-family="${escapeXml(fontFamily)}" font-size="${c2Fs.toFixed(1)}" font-weight="700" text-anchor="middle" letter-spacing="${ls * 0.4}">${escapeXml(c2)}</text>`;
      }
      if (c3) {
        body += `<text x="${cx}" y="${cy + 70}" fill="${safeColor}" font-family="${escapeXml(fontFamily)}" font-size="${c3Fs.toFixed(1)}" font-weight="600" text-anchor="middle">${escapeXml(c3)}</text>`;
      }
    } else {
      body += renderEmblemSvgString(config.emblem, cx, cy - 52, safeColor, 26, config.logoDataUrl);
      body += `<line x1="${cx - 76}" y1="${cy - 25}" x2="${cx + 76}" y2="${cy - 25}" stroke="${safeColor}" stroke-width="${stroke.hairline}" />`;
      body += `<text x="${cx}" y="${cy + 5}" fill="${safeColor}" font-family="${escapeXml(fontFamily)}" font-size="${c1Fs.toFixed(1)}" font-weight="800" text-anchor="middle" letter-spacing="${ls * 0.7}">${escapeXml(c1)}</text>`;
      body += `<line x1="${cx - 76}" y1="${cy + 20}" x2="${cx + 76}" y2="${cy + 20}" stroke="${safeColor}" stroke-width="${stroke.hairline}" />`;
      if (c2) {
        body += `<text x="${cx}" y="${cy + 43}" fill="${safeColor}" font-family="${escapeXml(fontFamily)}" font-size="${c2Fs.toFixed(1)}" font-weight="700" text-anchor="middle" letter-spacing="${ls * 0.35}">${escapeXml(c2)}</text>`;
      }
      if (c3) {
        body += `<text x="${cx}" y="${cy + 65}" fill="${safeColor}" font-family="${escapeXml(fontFamily)}" font-size="${c3Fs.toFixed(1)}" font-weight="600" text-anchor="middle">${escapeXml(c3)}</text>`;
      }
    }
  } else if (config.template === 'oval_admin') {
    const rx = 232;
    const ry = 136;
    const trx = 194;
    const try_ = 100;

    defs.push(`<path id="ovalTop-${uid}" d="M ${cx - trx},${cy} A ${trx},${try_} 0 1,1 ${cx + trx},${cy}" />`);
    defs.push(`<path id="ovalBot-${uid}" d="M ${cx - trx},${cy} A ${trx},${try_} 0 1,0 ${cx + trx},${cy}" />`);

    const topFs = fitFontSize(topText, 19 * rScale, 30, 11);
    const botFs = fitFontSize(bottomText, 17 * rScale, 30, 10);
    const c1Fs = fitFontSize(c1, 28 * cScale, 15, 14);
    const c2Fs = fitFontSize(c2, 15 * cScale, 28, 10);
    const c3Fs = fitFontSize(c3, 13 * cScale, 28, 9.5);

    body += `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="none" stroke="${safeColor}" stroke-width="${stroke.outer}" />`;
    body += `<ellipse cx="${cx}" cy="${cy}" rx="${rx - 10}" ry="${ry - 10}" fill="none" stroke="${safeColor}" stroke-width="${stroke.hairline}" />`;
    body += `<ellipse cx="${cx}" cy="${cy}" rx="${rx - 54}" ry="${ry - 50}" fill="none" stroke="${safeColor}" stroke-width="${stroke.inner}" />`;

    if (topText) {
      body += `<text fill="${safeColor}" font-family="${escapeXml(fontFamily)}" font-size="${topFs.toFixed(1)}" font-weight="700" letter-spacing="${ls}">
        <textPath href="#ovalTop-${uid}" startOffset="50%" text-anchor="middle">${escapeXml(topText)}</textPath>
      </text>`;
    }
    if (bottomText) {
      body += `<text fill="${safeColor}" font-family="${escapeXml(fontFamily)}" font-size="${botFs.toFixed(1)}" font-weight="700" letter-spacing="${ls}">
        <textPath href="#ovalBot-${uid}" startOffset="50%" text-anchor="middle" dominant-baseline="hanging">${escapeXml(bottomText)}</textPath>
      </text>`;
    }
    if (config.showSideStars) {
      body += `<text x="${cx - trx + 6}" y="${cy + 6}" fill="${safeColor}" font-size="16" text-anchor="middle">★</text>`;
      body += `<text x="${cx + trx - 6}" y="${cy + 6}" fill="${safeColor}" font-size="16" text-anchor="middle">★</text>`;
    }

    if (config.emblem !== 'none') {
      body += renderEmblemSvgString(config.emblem, cx, cy - 42, safeColor, 22, config.logoDataUrl);
      body += `<text x="${cx}" y="${cy + 6}" fill="${safeColor}" font-family="${escapeXml(fontFamily)}" font-size="${c1Fs.toFixed(1)}" font-weight="800" text-anchor="middle" letter-spacing="${ls * 0.7}">${escapeXml(c1)}</text>`;
    } else {
      body += `<text x="${cx}" y="${cy - 4}" fill="${safeColor}" font-family="${escapeXml(fontFamily)}" font-size="${c1Fs.toFixed(1)}" font-weight="800" text-anchor="middle" letter-spacing="${ls * 0.7}">${escapeXml(c1)}</text>`;
    }
    if (c2) {
      body += `<text x="${cx}" y="${cy + 26}" fill="${safeColor}" font-family="${escapeXml(fontFamily)}" font-size="${c2Fs.toFixed(1)}" font-weight="700" text-anchor="middle" letter-spacing="${ls * 0.35}">${escapeXml(c2)}</text>`;
    }
    if (c3) {
      body += `<text x="${cx}" y="${cy + 48}" fill="${safeColor}" font-family="${escapeXml(fontFamily)}" font-size="${c3Fs.toFixed(1)}" font-weight="600" text-anchor="middle">${escapeXml(c3)}</text>`;
    }
  } else if (config.template === 'rect_framed') {
    const topFs = fitFontSize(topText, 18 * rScale, 32, 11);
    const botFs = fitFontSize(bottomText, 14 * rScale, 38, 10);
    const c1Fs = fitFontSize(c1, 32 * cScale, 16, 15);
    const c2Fs = fitFontSize(c2, 17 * cScale, 30, 10.5);
    const c3Fs = fitFontSize(c3, 14 * cScale, 34, 9.5);

    body += `<rect x="26" y="34" width="${width - 52}" height="${height - 68}" rx="12" fill="none" stroke="${safeColor}" stroke-width="${stroke.outer}" />`;
    body += `<rect x="38" y="46" width="${width - 76}" height="${height - 92}" rx="6" fill="none" stroke="${safeColor}" stroke-width="${stroke.hairline}" />`;
    body += `<line x1="38" y1="98" x2="${width - 38}" y2="98" stroke="${safeColor}" stroke-width="${stroke.inner}" />`;
    body += `<line x1="38" y1="${height - 86}" x2="${width - 38}" y2="${height - 86}" stroke="${safeColor}" stroke-width="${stroke.inner}" />`;

    if (config.showSideStars) {
      body += `<text x="58" y="79" fill="${safeColor}" font-size="14" text-anchor="middle">★</text>`;
      body += `<text x="${width - 58}" y="79" fill="${safeColor}" font-size="14" text-anchor="middle">★</text>`;
    }
    if (topText) {
      body += `<text x="${cx}" y="78" fill="${safeColor}" font-family="${escapeXml(fontFamily)}" font-size="${topFs.toFixed(1)}" font-weight="700" text-anchor="middle" letter-spacing="${ls}">${escapeXml(topText)}</text>`;
    }
    if (config.emblem !== 'none') {
      body += renderEmblemSvgString(config.emblem, cx, 130, safeColor, 20, config.logoDataUrl);
      body += `<text x="${cx}" y="176" fill="${safeColor}" font-family="${escapeXml(fontFamily)}" font-size="${c1Fs.toFixed(1)}" font-weight="800" text-anchor="middle" letter-spacing="${ls * 0.8}">${escapeXml(c1)}</text>`;
    } else {
      body += `<text x="${cx}" y="158" fill="${safeColor}" font-family="${escapeXml(fontFamily)}" font-size="${c1Fs.toFixed(1)}" font-weight="800" text-anchor="middle" letter-spacing="${ls * 0.8}">${escapeXml(c1)}</text>`;
    }
    if (c2) {
      body += `<text x="${cx}" y="198" fill="${safeColor}" font-family="${escapeXml(fontFamily)}" font-size="${c2Fs.toFixed(1)}" font-weight="700" text-anchor="middle" letter-spacing="${ls * 0.4}">${escapeXml(c2)}</text>`;
    }
    if (c3) {
      body += `<text x="${cx}" y="220" fill="${safeColor}" font-family="${escapeXml(fontFamily)}" font-size="${c3Fs.toFixed(1)}" font-weight="600" text-anchor="middle">${escapeXml(c3)}</text>`;
    }
    if (bottomText) {
      body += `<text x="${cx}" y="${height - 59}" fill="${safeColor}" font-family="${escapeXml(fontFamily)}" font-size="${botFs.toFixed(1)}" font-weight="700" text-anchor="middle" letter-spacing="${ls * 0.8}">${escapeXml(bottomText)}</text>`;
    }
  } else if (config.template === 'octagonal_seal') {
    const outerPts = octagonPoints(cx, cy, 180);
    const innerPts = octagonPoints(cx, cy, 165);
    const textR = 128;
    const innerR = 104;

    defs.push(`<path id="octTop-${uid}" d="M ${cx - textR},${cy} A ${textR},${textR} 0 1,1 ${cx + textR},${cy}" />`);
    defs.push(`<path id="octBot-${uid}" d="M ${cx - textR},${cy} A ${textR},${textR} 0 1,0 ${cx + textR},${cy}" />`);

    const topFs = fitFontSize(topText, 19 * rScale, 25, 11);
    const botFs = fitFontSize(bottomText, 17 * rScale, 25, 10);
    const c1Fs = fitFontSize(c1, 25 * cScale, 12, 13);
    const c2Fs = fitFontSize(c2, 14 * cScale, 22, 9.5);
    const c3Fs = fitFontSize(c3, 12 * cScale, 22, 9);

    body += `<polygon points="${outerPts}" fill="none" stroke="${safeColor}" stroke-width="${stroke.outer}" stroke-linejoin="miter" />`;
    body += `<polygon points="${innerPts}" fill="none" stroke="${safeColor}" stroke-width="${stroke.hairline}" />`;
    body += `<circle cx="${cx}" cy="${cy}" r="${innerR}" fill="none" stroke="${safeColor}" stroke-width="${stroke.inner}" />`;

    if (topText) {
      body += `<text fill="${safeColor}" font-family="${escapeXml(fontFamily)}" font-size="${topFs.toFixed(1)}" font-weight="700" letter-spacing="${ls}">
        <textPath href="#octTop-${uid}" startOffset="50%" text-anchor="middle">${escapeXml(topText)}</textPath>
      </text>`;
    }
    if (bottomText) {
      body += `<text fill="${safeColor}" font-family="${escapeXml(fontFamily)}" font-size="${botFs.toFixed(1)}" font-weight="700" letter-spacing="${ls}">
        <textPath href="#octBot-${uid}" startOffset="50%" text-anchor="middle" dominant-baseline="hanging">${escapeXml(bottomText)}</textPath>
      </text>`;
    }
    if (config.showSideStars) {
      body += `<text x="${cx - textR}" y="${cy + 6}" fill="${safeColor}" font-size="16" text-anchor="middle">★</text>`;
      body += `<text x="${cx + textR}" y="${cy + 6}" fill="${safeColor}" font-size="16" text-anchor="middle">★</text>`;
    }
    body += renderEmblemSvgString(config.emblem, cx, cy - 48, safeColor, 24, config.logoDataUrl);
    body += `<line x1="${cx - 70}" y1="${cy - 22}" x2="${cx + 70}" y2="${cy - 22}" stroke="${safeColor}" stroke-width="${stroke.hairline}" />`;
    body += `<text x="${cx}" y="${cy + 6}" fill="${safeColor}" font-family="${escapeXml(fontFamily)}" font-size="${c1Fs.toFixed(1)}" font-weight="800" text-anchor="middle" letter-spacing="${ls * 0.7}">${escapeXml(c1)}</text>`;
    body += `<line x1="${cx - 70}" y1="${cy + 20}" x2="${cx + 70}" y2="${cy + 20}" stroke="${safeColor}" stroke-width="${stroke.hairline}" />`;
    if (c2) {
      body += `<text x="${cx}" y="${cy + 42}" fill="${safeColor}" font-family="${escapeXml(fontFamily)}" font-size="${c2Fs.toFixed(1)}" font-weight="700" text-anchor="middle">${escapeXml(c2)}</text>`;
    }
    if (c3) {
      body += `<text x="${cx}" y="${cy + 62}" fill="${safeColor}" font-family="${escapeXml(fontFamily)}" font-size="${c3Fs.toFixed(1)}" font-weight="600" text-anchor="middle">${escapeXml(c3)}</text>`;
    }
  } else if (config.template === 'banner_validation') {
    const topFs = fitFontSize(topText, 14 * rScale, 36, 9.5);
    const botFs = fitFontSize(bottomText, 13 * rScale, 40, 9);
    const c1Fs = fitFontSize(c1, 44 * cScale, 12, 20);
    const c2Fs = fitFontSize(c2, 16 * cScale, 32, 10);
    const c3Fs = fitFontSize(c3, 13 * cScale, 34, 9);

    body += `<rect x="42" y="84" width="${width - 84}" height="${height - 168}" rx="10" fill="none" stroke="${safeColor}" stroke-width="${stroke.outer * 1.1}" />`;
    body += `<rect x="52" y="94" width="${width - 104}" height="${height - 188}" rx="6" fill="none" stroke="${safeColor}" stroke-width="${stroke.hairline}" />`;
    if (topText) {
      body += `<text x="${cx}" y="114" fill="${safeColor}" font-family="${escapeXml(fontFamily)}" font-size="${topFs.toFixed(1)}" font-weight="700" text-anchor="middle" letter-spacing="${ls}">${escapeXml(topText)}</text>`;
    }
    body += `<text x="${cx}" y="168" fill="${safeColor}" font-family="${escapeXml(fontFamily)}" font-size="${c1Fs.toFixed(1)}" font-weight="900" text-anchor="middle" letter-spacing="${Math.max(1.5, ls * 1.6)}">${escapeXml(c1)}</text>`;
    const sub = [c2, c3].filter(Boolean).join(' · ');
    if (sub) {
      body += `<text x="${cx}" y="198" fill="${safeColor}" font-family="${escapeXml(fontFamily)}" font-size="${c2Fs.toFixed(1)}" font-weight="700" text-anchor="middle" letter-spacing="${ls * 0.5}">${escapeXml(sub)}</text>`;
    }
    if (bottomText) {
      body += `<text x="${cx}" y="218" fill="${safeColor}" font-family="${escapeXml(fontFamily)}" font-size="${botFs.toFixed(1)}" font-weight="600" text-anchor="middle" opacity="0.9">${escapeXml(bottomText)}</text>`;
    }
    if (c3 && !c2) {
      body += `<text x="${cx}" y="198" fill="${safeColor}" font-family="${escapeXml(fontFamily)}" font-size="${c3Fs.toFixed(1)}" font-weight="600" text-anchor="middle">${escapeXml(c3)}</text>`;
    }
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">
    <defs>${defs.join('\n')}</defs>
    <g transform="rotate(${rot}, ${cx}, ${cy})"${filterAttr}>
      ${body}
    </g>
  </svg>`;
}

export async function renderStampToPngDataUrl(config: StampConfig, scale = 2.5): Promise<string> {
  const { width, height } = getStampDimensions(config.template);
  // SVG filters like feTurbulence can occasionally cause tainted/blank canvas rendering in some browsers,
  // so export crisp vector shapes with subtle ink alpha when inkEffect is on.
  const exportConfig: StampConfig = { ...config, inkEffect: false };
  const svgMarkup = buildStampSvgMarkup(exportConfig, 'pngexp');
  const svgBlob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(svgBlob);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = (err) => reject(err);
      image.src = url;
    });

    const canvas = document.createElement('canvas');
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas indisponible');

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    if (config.inkEffect) {
      // Subtle authentic stamp speckle distress using deterministic pseudo-random erasing
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      let seed = 1337;
      const rand = () => {
        seed = (seed * 16807) % 2147483647;
        return (seed - 1) / 2147483646;
      };
      const speckCount = Math.round((canvas.width * canvas.height) / 680);
      for (let i = 0; i < speckCount; i++) {
        const x = rand() * canvas.width;
        const y = rand() * canvas.height;
        const r = 0.6 + rand() * 1.6;
        ctx.fillRect(x, y, r, r);
      }
      ctx.globalCompositeOperation = 'source-over';
    }

    return canvas.toDataURL('image/png');
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function downloadDataUrl(dataUrl: string, filename: string) {
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export function downloadSvgFile(svgMarkup: string, filename: string) {
  const blob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  try {
    downloadDataUrl(url, filename);
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
