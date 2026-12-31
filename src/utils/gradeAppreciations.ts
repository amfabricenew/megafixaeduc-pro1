export interface AppreciationRule {
  min: number;
  label: string;
}

export const DEFAULT_APPRECIATION_RULES_20: AppreciationRule[] = [
  { min: 16, label: 'Très Bien' },
  { min: 14, label: 'Bien' },
  { min: 12, label: 'Assez Bien' },
  { min: 10, label: 'Passable' },
  { min: 5, label: 'Insuffisant' },
  { min: 0, label: 'Très insuffisant' },
];

export const DEFAULT_APPRECIATION_RULES_100: AppreciationRule[] = [
  { min: 80, label: 'Très Bien' },
  { min: 70, label: 'Bien' },
  { min: 60, label: 'Assez Bien' },
  { min: 50, label: 'Passable' },
  { min: 25, label: 'Insuffisant' },
  { min: 0, label: 'Très insuffisant' },
];

export function getDefaultAppreciationRules(gradingScale = 20): AppreciationRule[] {
  const base = Number(gradingScale) > 20 ? DEFAULT_APPRECIATION_RULES_100 : DEFAULT_APPRECIATION_RULES_20;
  return base.map((r) => ({ ...r }));
}

export function normalizeAppreciationRules(
  raw: unknown,
  gradingScale = 20
): AppreciationRule[] {
  let parsed: unknown = raw;
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return getDefaultAppreciationRules(gradingScale);
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      return getDefaultAppreciationRules(gradingScale);
    }
  }
  if (!Array.isArray(parsed) || parsed.length === 0) {
    return getDefaultAppreciationRules(gradingScale);
  }

  const cleaned: AppreciationRule[] = [];
  const seenMins = new Set<number>();

  for (const item of parsed) {
    if (!item || typeof item !== 'object') continue;
    const rawMin = (item as any).min;
    const rawLabel = (item as any).label;
    const minNum = Number(rawMin);
    const labelStr = String(rawLabel ?? '').trim();
    if (!Number.isFinite(minNum) || minNum < 0 || !labelStr) continue;
    const roundedMin = Math.round(minNum * 100) / 100;
    if (seenMins.has(roundedMin)) continue;
    seenMins.add(roundedMin);
    cleaned.push({ min: roundedMin, label: labelStr.slice(0, 60) });
  }

  if (cleaned.length === 0) {
    return getDefaultAppreciationRules(gradingScale);
  }

  cleaned.sort((a, b) => b.min - a.min);
  return cleaned;
}

export function getAppreciationFromRules(
  moy: number | string | null | undefined,
  rules?: AppreciationRule[] | string | null,
  gradingScale = 20
): string {
  if (moy === null || moy === undefined || moy === '') return '-';
  const num = Number(moy);
  if (!Number.isFinite(num)) return '-';

  const scale = Number.isFinite(Number(gradingScale)) && Number(gradingScale) > 0
    ? Number(gradingScale)
    : 20;

  const activeRules = normalizeAppreciationRules(rules, scale);
  const maxRuleMin = activeRules.reduce((max, r) => Math.max(max, r.min), 0);

  // If rules are configured on /20 (default) but the school uses another scale (e.g. /100),
  // convert the average proportionally to /20 before matching.
  const comparable = maxRuleMin <= 20 && scale !== 20 ? (num / scale) * 20 : num;

  for (const rule of activeRules) {
    if (comparable >= rule.min) {
      return rule.label;
    }
  }
  return activeRules[activeRules.length - 1]?.label || 'Très insuffisant';
}

/**
 * Formats an average or grade with always 2 decimal places using French comma notation.
 * Example: 10 -> "10,00", 9 -> "9,00", 12.5 -> "12,50".
 */
export function formatAverage(
  value: number | string | null | undefined,
  fallback = '-'
): string {
  if (value === null || value === undefined || value === '') return fallback;
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return num.toFixed(2).replace('.', ',');
}
