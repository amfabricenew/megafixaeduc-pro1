import { useState, useEffect } from 'react';

export type CycleScope = 'all' | 'primaire' | 'secondaire';

const PRIMARY_LEVEL_TOKENS = [
  'maternelle',
  'garderie',
  'creche',
  'crèche',
  'petite section',
  'moyenne section',
  'grande section',
  'ps',
  'ms',
  'gs',
  'primaire',
  'ci',
  'cp',
  'cp1',
  'cp2',
  'ce1',
  'ce2',
  'cm1',
  'cm2',
  'sil',
  'preparatoire',
  'préparatoire',
  'elementaire',
  'élémentaire',
  'moyen 1',
  'moyen 2',
];

const SECONDARY_LEVEL_TOKENS = [
  'secondaire',
  'college',
  'collège',
  'lycee',
  'lycée',
  'technique',
  '6eme',
  '6ème',
  '6e',
  '5eme',
  '5ème',
  '5e',
  '4eme',
  '4ème',
  '4e',
  '3eme',
  '3ème',
  '3e',
  '2nd',
  '2nde',
  'seconde',
  '1ere',
  '1ère',
  'premiere',
  'première',
  'tle',
  'terminale',
  'cap',
  'bep',
  'bac',
];

function normText(v: any): string {
  return String(v || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

export function normalizeCycleScope(raw?: string | null): CycleScope {
  const s = normText(raw);
  if (!s || s === 'all' || s === 'tous' || s === 'general' || s === 'tous les cycles') {
    return 'all';
  }
  if (s.includes('primaire') || s.includes('maternelle')) {
    return 'primaire';
  }
  if (s.includes('secondaire') || s.includes('college') || s.includes('lycee') || s === 'technique') {
    return 'secondaire';
  }
  return 'all';
}

export function getActiveSpaceFromBrowser(): CycleScope {
  if (typeof window === 'undefined') return 'all';
  const pathname = (window.location?.pathname || '').toLowerCase();
  if (pathname.includes('primaire')) return 'primaire';
  if (pathname.includes('secondaire')) return 'secondaire';
  if (pathname === '/accueil' || pathname === '/tableau-de-bord' || pathname === '/') {
    return 'all';
  }
  try {
    const stored = window.localStorage?.getItem('activeSpace');
    return normalizeCycleScope(stored);
  } catch {
    return 'all';
  }
}

export function resolveEffectiveCycle(propCycle?: string | null): CycleScope {
  const normalizedProp = normalizeCycleScope(propCycle);
  if (normalizedProp !== 'all') return normalizedProp;
  return getActiveSpaceFromBrowser();
}

export function useEffectiveCycle(propCycle?: string | null): CycleScope {
  const [scope, setScope] = useState<CycleScope>(() => resolveEffectiveCycle(propCycle));

  useEffect(() => {
    const update = () => setScope(resolveEffectiveCycle(propCycle));
    update();
    window.addEventListener('activeSpaceChanged', update);
    window.addEventListener('popstate', update);
    return () => {
      window.removeEventListener('activeSpaceChanged', update);
      window.removeEventListener('popstate', update);
    };
  }, [propCycle]);

  return scope;
}

function matchesTokenList(text: string, tokens: string[]): boolean {
  if (!text) return false;
  for (const rawTok of tokens) {
    const tok = normText(rawTok);
    if (!tok) continue;
    if (tok.length <= 3) {
      // Word-boundary match for short tokens like ps, ms, gs, ci, cp, 6e, 5e, 4e, 3e, cap, bep, bac, tle
      const re = new RegExp(`(^|[^a-z0-9])${tok}([^a-z0-9]|$)`, 'i');
      if (re.test(text)) return true;
    } else {
      if (text.includes(tok)) return true;
    }
  }
  return false;
}

export function isPrimaryClassRecord(cls: any): boolean {
  if (!cls) return false;
  const cycle = normText(cls.cycle || cls.classe_cycle);
  if (cycle === 'secondaire' || cycle === 'college' || cycle === 'lycee' || cycle === 'technique') {
    return false;
  }
  if (cycle.includes('primaire') || cycle.includes('maternelle')) {
    return true;
  }
  const combined = `${normText(cls.niveau || cls.classe_niveau)} ${normText(cls.nom || cls.classe_nom)}`;
  if (!combined.trim()) return false;
  if (matchesTokenList(combined, PRIMARY_LEVEL_TOKENS)) return true;
  return false;
}

export function isSecondaryClassRecord(cls: any): boolean {
  if (!cls) return false;
  const cycle = normText(cls.cycle || cls.classe_cycle);
  if (cycle.includes('primaire') || cycle.includes('maternelle')) {
    return false;
  }
  if (cycle === 'secondaire' || cycle === 'college' || cycle === 'lycee' || cycle === 'technique') {
    return true;
  }
  if (isPrimaryClassRecord(cls)) return false;
  const combined = `${normText(cls.niveau || cls.classe_niveau)} ${normText(cls.nom || cls.classe_nom)}`;
  if (matchesTokenList(combined, SECONDARY_LEVEL_TOKENS)) return true;
  // Unclassified fallback only when neither primary nor secondary tokens exist and cycle is empty
  return !cycle && Boolean(combined.trim());
}

export function matchesCycleClass(cls: any, targetCycle: CycleScope | string | null | undefined): boolean {
  const scope = normalizeCycleScope(targetCycle);
  if (scope === 'all') return true;
  if (!cls) return false;
  return scope === 'primaire' ? isPrimaryClassRecord(cls) : isSecondaryClassRecord(cls);
}

export function isPrimaryTeacherRecord(teacher: any): boolean {
  if (!teacher) return false;
  const cycle = normText(teacher.cycle);
  if (cycle === 'secondaire') return false;
  if (cycle.includes('primaire') || cycle.includes('maternelle')) return true;
  const titulaireClass = normText(teacher.classe_titulaire_nom);
  const classesNoms = normText(teacher.classes_noms);
  if (matchesTokenList(titulaireClass, PRIMARY_LEVEL_TOKENS)) return true;
  if (!cycle && classesNoms && matchesTokenList(classesNoms, PRIMARY_LEVEL_TOKENS) && !matchesTokenList(classesNoms, SECONDARY_LEVEL_TOKENS)) {
    return true;
  }
  return false;
}

export function isSecondaryTeacherRecord(teacher: any): boolean {
  if (!teacher) return false;
  const cycle = normText(teacher.cycle);
  if (cycle.includes('primaire') || cycle.includes('maternelle')) return false;
  if (cycle === 'secondaire' || cycle === 'college' || cycle === 'lycee' || cycle === 'technique') return true;
  if (isPrimaryTeacherRecord(teacher)) return false;
  const classesNoms = normText(teacher.classes_noms);
  if (classesNoms && matchesTokenList(classesNoms, SECONDARY_LEVEL_TOKENS)) return true;
  return !cycle;
}

export function matchesCycleTeacher(teacher: any, targetCycle: CycleScope | string | null | undefined): boolean {
  const scope = normalizeCycleScope(targetCycle);
  if (scope === 'all') return true;
  if (!teacher) return false;
  return scope === 'primaire' ? isPrimaryTeacherRecord(teacher) : isSecondaryTeacherRecord(teacher);
}

export function isPrimarySubjectRecord(subj: any): boolean {
  if (!subj) return false;
  if (subj.parent_id) return false;
  const cycle = normText(subj.cycle);
  if (cycle === 'secondaire' || cycle === 'technique' || cycle === 'college' || cycle === 'lycee') return false;
  if (cycle.includes('primaire') || cycle.includes('maternelle')) return true;
  const cat = normText(subj.categorie);
  if (cat.includes('primaire') || cat.includes('maternelle')) return true;
  const nom = normText(subj.nom);
  return ['expression ecrite', 'calcul', 'eveil', 'communication orale', 'dictee', 'es -', 'est -', 'ea/'].some(k => nom.includes(k));
}

export function matchesCycleSubject(subj: any, targetCycle: CycleScope | string | null | undefined): boolean {
  const scope = normalizeCycleScope(targetCycle);
  if (scope === 'all') return true;
  if (!subj) return false;
  return scope === 'primaire' ? isPrimarySubjectRecord(subj) : !isPrimarySubjectRecord(subj);
}

export function withCycleQuery(url: string, cycle: CycleScope | string | null | undefined): string {
  const scope = normalizeCycleScope(cycle);
  if (scope === 'all') return url;
  const sep = url.includes('?') ? '&' : '?';
  if (/[?&]cycle=/i.test(url)) return url;
  return `${url}${sep}cycle=${encodeURIComponent(scope)}`;
}
