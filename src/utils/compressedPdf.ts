import { jsPDF as BaseJsPDF, jsPDFOptions } from 'jspdf';

type RGB = [number, number, number];
type DarkRect = { x: number; y: number; w: number; h: number };

const luminance = ([r, g, b]: RGB): number => 0.299 * r + 0.587 * g + 0.114 * b;
const saturationSpan = ([r, g, b]: RGB): number => Math.max(r, g, b) - Math.min(r, g, b);
const clampByte = (n: number): number => Math.max(0, Math.min(255, Math.round(n)));

const parseHexRgb = (hex: string): RGB | null => {
  const clean = hex.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{3}$/.test(clean)) {
    return [
      parseInt(clean[0] + clean[0], 16),
      parseInt(clean[1] + clean[1], 16),
      parseInt(clean[2] + clean[2], 16),
    ];
  }
  if (/^[0-9a-fA-F]{6}$/.test(clean)) {
    return [
      parseInt(clean.slice(0, 2), 16),
      parseInt(clean.slice(2, 4), 16),
      parseInt(clean.slice(4, 6), 16),
    ];
  }
  return null;
};

const parseColorArgsToRgb = (args: any[]): RGB | null => {
  if (args.length === 0) return null;
  const first = args[0];

  if (typeof first === 'string') {
    const parsedHex = parseHexRgb(first);
    if (parsedHex) return parsedHex;
    const numeric = Number(first);
    if (Number.isFinite(numeric)) {
      const g = clampByte(numeric <= 1 && numeric >= 0 && first.includes('.') ? numeric * 255 : numeric);
      return [g, g, g];
    }
    return null;
  }

  if (args.length === 1 && typeof first === 'number') {
    const g = clampByte(first);
    return [g, g, g];
  }

  if (args.length >= 4 && args.slice(0, 4).every((v) => typeof v === 'number')) {
    const [c, m, y, k] = args;
    const r = 255 * (1 - c / 100) * (1 - k / 100);
    const g = 255 * (1 - m / 100) * (1 - k / 100);
    const b = 255 * (1 - y / 100) * (1 - k / 100);
    return [clampByte(r), clampByte(g), clampByte(b)];
  }

  if (args.length >= 3 && args.slice(0, 3).every((v) => typeof v === 'number')) {
    return [clampByte(args[0]), clampByte(args[1]), clampByte(args[2])];
  }

  return null;
};

/**
 * Normalizes PDF text colors for crisp printing:
 * - On white/light backgrounds: any gray/slate/muted text becomes pure black (0, 0, 0),
 *   and overly bright pastel chromatic colors are deepened for strong print contrast.
 * - On dark filled backgrounds (headers/banners): gray/muted text becomes pure white
 *   (255, 255, 255) so text never disappears against a dark banner.
 * - Pure/near white text (lum >= 215) is always preserved for colored table headers.
 */
const normalizeTextRgbForPrint = (rgb: RGB, onDarkBg: boolean): RGB => {
  const lum = luminance(rgb);
  const span = saturationSpan(rgb);

  if (onDarkBg) {
    if (span <= 55 && lum < 235) {
      return [255, 255, 255];
    }
    return rgb;
  }

  // Keep white / near-white text untouched (used on colored table headers / badges)
  if (lum >= 215 && span <= 40) {
    return [255, 255, 255];
  }

  // Convert all gray / slate / charcoal / muted tones on light paper to pure black
  if (span <= 55) {
    return [0, 0, 0];
  }

  // Deepen overly bright / pastel chromatic colors for crisp ink contrast on paper
  if (lum > 120) {
    const scale = 100 / lum;
    return [
      clampByte(rgb[0] * scale),
      clampByte(rgb[1] * scale),
      clampByte(rgb[2] * scale),
    ];
  }

  return rgb;
};

/**
 * Enhanced jsPDF class with built-in compression and print-ideal color enforcement.
 * NOTE: jsPDF attaches most drawing methods directly as own properties inside super(),
 * so we wrap those instance methods inside the constructor so they are never shadowed.
 */
export class jsPDF extends BaseJsPDF {
  constructor(options?: jsPDFOptions);
  constructor(
    orientation?: 'p' | 'portrait' | 'l' | 'landscape',
    unit?: 'pt' | 'px' | 'in' | 'mm' | 'cm' | 'ex' | 'em' | 'pc',
    format?: string | number[],
    compress?: boolean
  );
  constructor(...args: any[]) {
    if (args.length === 0) {
      super({ compress: true });
    } else if (typeof args[0] === 'object' && args[0] !== null) {
      super({ ...args[0], compress: true });
    } else {
      const [orientation = 'p', unit = 'mm', format = 'a4'] = args;
      super({ orientation, unit, format, compress: true });
    }

    const self = this as any;
    let currentFillLum = 255;
    let rawTextRgb: RGB = [0, 0, 0];
    const darkRectsByPage: Record<number, DarkRect[]> = {};

    const getActivePage = (): number => {
      try {
        const info = self.internal?.getCurrentPageInfo?.();
        if (info && typeof info.pageNumber === 'number') return info.pageNumber;
        return self.getNumberOfPages?.() || 1;
      } catch {
        return 1;
      }
    };

    const recordDarkRect = (x: number, y: number, w: number, h: number, style?: string | null) => {
      try {
        const isFilled = style === 'F' || style === 'FD' || style === 'DF';
        if (!isFilled || currentFillLum >= 120) return;
        const page = getActivePage();
        if (!darkRectsByPage[page]) darkRectsByPage[page] = [];
        darkRectsByPage[page].push({ x, y, w, h });
      } catch {
        // non-fatal
      }
    };

    const isPointInsideDarkRect = (x: number, y: number): boolean => {
      const page = getActivePage();
      const rects = darkRectsByPage[page];
      if (!rects || rects.length === 0) return false;
      for (let i = rects.length - 1; i >= 0; i--) {
        const r = rects[i];
        if (x >= r.x - 1 && x <= r.x + r.w + 1 && y >= r.y - 4 && y <= r.y + r.h + 4) {
          return true;
        }
      }
      return false;
    };

    const origAddPage = self.addPage?.bind(self);
    if (origAddPage) {
      self.addPage = (...pageArgs: any[]) => {
        const res = origAddPage(...pageArgs);
        const page = getActivePage();
        darkRectsByPage[page] = [];
        currentFillLum = 255;
        return res;
      };
    }

    const origSetFillColor = self.setFillColor?.bind(self);
    if (origSetFillColor) {
      self.setFillColor = (...colorArgs: any[]) => {
        const rgb = parseColorArgsToRgb(colorArgs);
        if (rgb) {
          currentFillLum = luminance(rgb);
        }
        return origSetFillColor(...colorArgs);
      };
    }

    const origRect = self.rect?.bind(self);
    if (origRect) {
      self.rect = (x: number, y: number, w: number, h: number, style?: string | null) => {
        recordDarkRect(x, y, w, h, style);
        return origRect(x, y, w, h, style);
      };
    }

    const origRoundedRect = self.roundedRect?.bind(self);
    if (origRoundedRect) {
      self.roundedRect = (
        x: number,
        y: number,
        w: number,
        h: number,
        rx: number,
        ry: number,
        style?: string | null
      ) => {
        recordDarkRect(x, y, w, h, style);
        return origRoundedRect(x, y, w, h, rx, ry, style);
      };
    }

    const origSetTextColor = self.setTextColor?.bind(self);
    if (origSetTextColor) {
      self.setTextColor = (...colorArgs: any[]) => {
        const rgb = parseColorArgsToRgb(colorArgs);
        if (!rgb) {
          return origSetTextColor(...colorArgs);
        }
        rawTextRgb = rgb;
        const normalized = normalizeTextRgbForPrint(rgb, false);
        return origSetTextColor(normalized[0], normalized[1], normalized[2]);
      };
    }

    const origText = self.text?.bind(self);
    if (origText) {
      self.text = (text: any, x: number, y: number, textOptions?: any, transform?: any) => {
        if (typeof x === 'number' && typeof y === 'number' && origSetTextColor) {
          if (isPointInsideDarkRect(x, y)) {
            const darkSafe = normalizeTextRgbForPrint(rawTextRgb, true);
            origSetTextColor(darkSafe[0], darkSafe[1], darkSafe[2]);
            const res = origText(text, x, y, textOptions, transform);
            const lightSafe = normalizeTextRgbForPrint(rawTextRgb, false);
            origSetTextColor(lightSafe[0], lightSafe[1], lightSafe[2]);
            return res;
          }
        }
        return origText(text, x, y, textOptions, transform);
      };
    }

    const origAddImage = self.addImage?.bind(self);
    if (origAddImage) {
      self.addImage = (...imgArgs: any[]) => {
        try {
          const imageData = imgArgs[0];
          if (typeof imgArgs[1] === 'string') {
            if (!imgArgs[7] || imgArgs[7] === 'NONE' || imgArgs[7] === 'FAST') {
              imgArgs[7] = 'SLOW';
            }
            if (typeof imageData === 'string' && imageData.length > 100 && !imgArgs[6]) {
              let hash = 0;
              for (let i = 0; i < Math.min(imageData.length, 500); i++) {
                hash = ((hash << 5) - hash) + imageData.charCodeAt(i);
                hash |= 0;
              }
              imgArgs[6] = `img_${Math.abs(hash).toString(36)}`;
            }
          }
          return origAddImage(...imgArgs);
        } catch (e) {
          console.warn("jsPDF addImage safe fallback:", e);
          return self;
        }
      };
    }

    // Default initial text color to crisp pure black
    if (origSetTextColor) {
      origSetTextColor(0, 0, 0);
    }

    // Expose read-only diagnostic helper for automated checks if needed
    self.__isPointInsideDarkRect = isPointInsideDarkRect;
  }
}

export type { jsPDFOptions };
export default jsPDF;
