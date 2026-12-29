import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { apiFetch } from '../utils/api';
import { fetchAccountPreferences, saveAccountPreferences } from '../utils/accountPreferences';
import { Language, translations, frToEnPhrases, enToFrPhrases, translateText } from '../i18n/translations';

export type { Language };

interface TranslationContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (keyOrPhrase: string) => string;
}

const TranslationContext = createContext<TranslationContextType | undefined>(undefined);

export const TranslationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [language, setLanguageState] = useState<Language>(() => {
    try {
      const saved = localStorage.getItem('app_language');
      if (saved === 'en' || saved === 'fr') return saved;
    } catch {
      // ignore
    }
    return 'fr';
  });

  const languageRef = useRef<Language>(language);
  languageRef.current = language;

  const t = useCallback((keyOrPhrase: string): string => {
    if (!keyOrPhrase) return '';
    const currentLang = languageRef.current;
    if (currentLang === 'fr') {
      return translations.fr[keyOrPhrase] || enToFrPhrases[keyOrPhrase] || translateText(keyOrPhrase, 'fr');
    }
    // English mode
    if (translations.en[keyOrPhrase]) {
      return translations.en[keyOrPhrase];
    }
    if (frToEnPhrases[keyOrPhrase]) {
      return frToEnPhrases[keyOrPhrase];
    }
    return translateText(keyOrPhrase, 'en');
  }, []);

  const setLanguage = useCallback((newLang: Language) => {
    setLanguageState(newLang);
    languageRef.current = newLang;
    try {
      localStorage.setItem('app_language', newLang);
      document.documentElement.lang = newLang;
      window.dispatchEvent(new CustomEvent('appLanguageChanged', { detail: { language: newLang } }));

      // Persist per-account preference on server so PC & phone always share the same language
      const token = localStorage.getItem('token');
      if (token) {
        void saveAccountPreferences({ language: newLang });
        // Also keep school default aligned when changed by admin/direction
        apiFetch('/api/school-info', {
          headers: { 'Authorization': `Bearer ${token}` }
        })
          .then(res => res.json())
          .then(data => {
            if (data && data.langue !== newLang) {
              apiFetch('/api/school-info', {
                method: 'PUT',
                headers: {
                  'Content-Type': 'application/json',
                  'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({ ...data, langue: newLang })
              }).catch(() => {});
            }
          })
          .catch(() => {});
      }
    } catch (e) {
      console.warn("Error saving language preference:", e);
    }
  }, []);

  // Sync document language attribute on language change
  useEffect(() => {
    try {
      document.documentElement.lang = language;
    } catch {}
  }, [language]);

  const lastSyncedSchoolLangRef = React.useRef<string | null>(null);

  // Always reconcile language from the server for authenticated accounts so PC & phone stay uniform
  useEffect(() => {
    const applyLang = (nextLang: Language) => {
      if (languageRef.current === nextLang) return;
      languageRef.current = nextLang;
      setLanguageState(nextLang);
      try {
        window.localStorage?.setItem('app_language', nextLang);
        document.documentElement.lang = nextLang;
      } catch {}
    };

    const syncFromServer = async (force = false) => {
      let token: string | null = null;
      try {
        token = window.localStorage?.getItem('token') || null;
      } catch {
        token = null;
      }
      if (!token) return;
      const prefs = await fetchAccountPreferences(force);
      if (prefs?.language === 'en' || prefs?.language === 'fr') {
        lastSyncedSchoolLangRef.current = prefs.language;
        applyLang(prefs.language);
        return;
      }
      try {
        const res = await apiFetch('/api/school-info', {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        const data = await res.json();
        if (data && (data.langue === 'en' || data.langue === 'fr')) {
          lastSyncedSchoolLangRef.current = data.langue;
          applyLang(data.langue as Language);
        }
      } catch {
        // ignore network hiccup
      }
    };

    void syncFromServer(false);

    const handleSchoolInfoChange = () => {
      void syncFromServer(true);
    };
    const handleSyncedEvent = (e: Event) => {
      const lang = (e as CustomEvent<{ language?: string }>)?.detail?.language;
      if (lang === 'en' || lang === 'fr') {
        lastSyncedSchoolLangRef.current = lang;
        applyLang(lang);
      }
    };
    const handleVisibility = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        void syncFromServer(false);
      }
    };

    window.addEventListener('schoolInfoChanged', handleSchoolInfoChange);
    window.addEventListener('appLanguageSynced', handleSyncedEvent);
    window.addEventListener('focus', handleVisibility);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('schoolInfoChanged', handleSchoolInfoChange);
      window.removeEventListener('appLanguageSynced', handleSyncedEvent);
      window.removeEventListener('focus', handleVisibility);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  // Comprehensive, ultra-smooth DOM Localization Engine
  // Translates all text nodes, options, placeholders, titles, and aria attributes across all screens and modals
  useEffect(() => {
    if (language !== 'en') {
      // Revert translated elements cleanly back to French
      try {
        const revertElement = (root: Node) => {
          const walker = document.createTreeWalker(
            root,
            NodeFilter.SHOW_TEXT,
            {
              acceptNode: (node: Node) => {
                const parent = node.parentElement;
                if (!parent) return NodeFilter.FILTER_REJECT;
                const tag = parent.tagName.toLowerCase();
                if (tag === 'script' || tag === 'style') return NodeFilter.FILTER_REJECT;
                return NodeFilter.FILTER_ACCEPT;
              }
            }
          );

          let node = walker.nextNode();
          while (node) {
            if ((node as any).__origFr) {
              node.nodeValue = (node as any).__origFr;
              delete (node as any).__origFr;
              delete (node as any).__megTrans;
            } else if ((node as any).__megTrans) {
              // Node was translated but origFr wasn't retained, use reverse dictionary
              const currentVal = node.nodeValue;
              if (currentVal) {
                const frVal = translateText(currentVal.trim(), 'fr');
                if (frVal !== currentVal.trim()) {
                  node.nodeValue = currentVal.replace(currentVal.trim(), frVal);
                }
              }
              delete (node as any).__megTrans;
            }
            node = walker.nextNode();
          }

          // Revert placeholders
          const inputs = document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('[data-orig-placeholder]');
          inputs.forEach((inp) => {
            if (inp.dataset.origPlaceholder) {
              inp.placeholder = inp.dataset.origPlaceholder;
              delete inp.dataset.origPlaceholder;
            }
            delete (inp as any).__megTrans;
          });

          // Revert titles
          const titled = document.querySelectorAll<HTMLElement>('[data-orig-title]');
          titled.forEach((el) => {
            if (el.dataset.origTitle) {
              el.title = el.dataset.origTitle;
              delete el.dataset.origTitle;
            }
            delete (el as any).__megTransTitle;
          });

          // Revert aria-labels
          const ariaEl = document.querySelectorAll<HTMLElement>('[data-orig-aria]');
          ariaEl.forEach((el) => {
            if (el.dataset.origAria) {
              el.setAttribute('aria-label', el.dataset.origAria);
              delete el.dataset.origAria;
            }
            delete (el as any).__megTransAria;
          });

          // Revert options
          const options = document.querySelectorAll<HTMLOptionElement>('option[data-orig-text]');
          options.forEach((opt) => {
            if (opt.dataset.origText) {
              opt.textContent = opt.dataset.origText;
              delete opt.dataset.origText;
            }
          });
        };

        if (document.body) {
          revertElement(document.body);
        }
      } catch (e) {
        console.warn("Revert translation error:", e);
      }
      return;
    }

    // English mode active: walk initial document or only newly added subtrees via rAF
    let timerId: any = null;
    let rafId: number | null = null;
    let isTranslating = false;
    const pendingRoots = new Set<Node>();

    const translateTextNode = (textNode: Node) => {
      if ((textNode as any).__megTrans) return;
      const parent = textNode.parentElement;
      if (!parent) return;
      const tag = parent.tagName.toLowerCase();
      if (
        tag === 'script' ||
        tag === 'style' ||
        tag === 'svg' ||
        tag === 'path' ||
        tag === 'code' ||
        tag === 'pre' ||
        tag === 'textarea' ||
        tag === 'input'
      ) {
        return;
      }
      const val = textNode.nodeValue;
      if (!val) return;
      const trimmed = val.trim();
      if (!trimmed) return;
      const trans = translateText(trimmed, 'en');
      if (trans !== trimmed) {
        if (!(textNode as any).__origFr) {
          (textNode as any).__origFr = val;
        }
        textNode.nodeValue = val.replace(trimmed, trans);
        (textNode as any).__megTrans = true;
      }
    };

    const translateSubtree = (root: Node) => {
      if (!root) return;
      if (root.nodeType === Node.TEXT_NODE) {
        translateTextNode(root);
        return;
      }
      if (root.nodeType !== Node.ELEMENT_NODE) return;
      const rootEl = root as HTMLElement;

      // 1. Translate inputs & textareas placeholders
      if (rootEl.matches?.('input[placeholder], textarea[placeholder]')) {
        const inp = rootEl as HTMLInputElement | HTMLTextAreaElement;
        if (inp.placeholder && !(inp as any).__megTrans) {
          const trimmed = inp.placeholder.trim();
          const trans = translateText(trimmed, 'en');
          if (trans !== trimmed) {
            if (!inp.dataset.origPlaceholder) inp.dataset.origPlaceholder = inp.placeholder;
            inp.placeholder = trans;
            (inp as any).__megTrans = true;
          }
        }
      }
      const inputs = rootEl.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input[placeholder], textarea[placeholder]');
      inputs.forEach((inp) => {
        if (inp.placeholder && !(inp as any).__megTrans) {
          const trimmed = inp.placeholder.trim();
          const trans = translateText(trimmed, 'en');
          if (trans !== trimmed) {
            if (!inp.dataset.origPlaceholder) inp.dataset.origPlaceholder = inp.placeholder;
            inp.placeholder = trans;
            (inp as any).__megTrans = true;
          }
        }
      });

      // 2. Translate titles and aria-labels
      const titled = rootEl.querySelectorAll<HTMLElement>('[title]');
      titled.forEach((el) => {
        if (el.title && !(el as any).__megTransTitle) {
          const tVal = el.title.trim();
          const trans = translateText(tVal, 'en');
          if (trans !== tVal) {
            if (!el.dataset.origTitle) el.dataset.origTitle = el.title;
            el.title = trans;
            (el as any).__megTransTitle = true;
          }
        }
      });

      const ariaList = rootEl.querySelectorAll<HTMLElement>('[aria-label]');
      ariaList.forEach((el) => {
        const aria = el.getAttribute('aria-label');
        if (aria && !(el as any).__megTransAria) {
          const aVal = aria.trim();
          const trans = translateText(aVal, 'en');
          if (trans !== aVal) {
            if (!el.dataset.origAria) el.dataset.origAria = aria;
            el.setAttribute('aria-label', trans);
            (el as any).__megTransAria = true;
          }
        }
      });

      // 3. Translate select <option> texts
      const options = rootEl.querySelectorAll<HTMLOptionElement>('option');
      options.forEach((opt) => {
        const optText = opt.textContent;
        if (optText && !opt.dataset.origText) {
          const trimmed = optText.trim();
          const trans = translateText(trimmed, 'en');
          if (trans !== trimmed) {
            opt.dataset.origText = optText;
            opt.textContent = optText.replace(trimmed, trans);
          }
        }
      });

      // 4. Translate text nodes inside this subtree
      const walker = document.createTreeWalker(
        rootEl,
        NodeFilter.SHOW_TEXT,
        {
          acceptNode: (node: Node) => {
            if ((node as any).__megTrans) return NodeFilter.FILTER_REJECT;
            const parent = node.parentElement;
            if (!parent) return NodeFilter.FILTER_REJECT;
            const tag = parent.tagName.toLowerCase();
            if (
              tag === 'script' ||
              tag === 'style' ||
              tag === 'svg' ||
              tag === 'path' ||
              tag === 'code' ||
              tag === 'pre' ||
              tag === 'textarea' ||
              tag === 'input'
            ) {
              return NodeFilter.FILTER_REJECT;
            }
            const val = node.nodeValue;
            if (!val || val.trim().length === 0) return NodeFilter.FILTER_REJECT;
            return NodeFilter.FILTER_ACCEPT;
          }
        }
      );

      let currentNode = walker.nextNode();
      while (currentNode) {
        translateTextNode(currentNode);
        currentNode = walker.nextNode();
      }
    };

    const translateElements = (roots?: Node[]) => {
      if (isTranslating) return;
      isTranslating = true;
      try {
        if (!document.body) return;
        if (roots && roots.length > 0) {
          for (const root of roots) {
            if (document.body.contains(root)) {
              translateSubtree(root);
            }
          }
        } else {
          translateSubtree(document.body);
        }
      } catch (err) {
        console.warn("DOM translation pass error:", err);
      } finally {
        isTranslating = false;
      }
    };

    const schedulePass = (delay = 60) => {
      if (timerId) clearTimeout(timerId);
      timerId = setTimeout(() => {
        translateElements();
      }, delay);
    };

    const flushPendingRoots = () => {
      rafId = null;
      if (pendingRoots.size === 0) return;
      const batch = Array.from(pendingRoots);
      pendingRoots.clear();
      translateElements(batch);
    };

    // Initial full pass
    translateElements();
    schedulePass(220);

    // Route changes & custom events
    const handleNavigation = () => {
      schedulePass(50);
      schedulePass(220);
    };

    window.addEventListener('popstate', handleNavigation);
    window.addEventListener('hashchange', handleNavigation);
    window.addEventListener('pageChanged', handleNavigation);
    window.addEventListener('activeSpaceChanged', handleNavigation);

    // Mutation observer for dynamically inserted tabs, modals, tables, toasts
    const observer = new MutationObserver((mutations) => {
      let hasNewNodes = false;
      for (let i = 0; i < mutations.length; i++) {
        const mut = mutations[i];
        if (mut.addedNodes && mut.addedNodes.length > 0) {
          for (let j = 0; j < mut.addedNodes.length; j++) {
            const n = mut.addedNodes[j];
            if (n.nodeType === Node.ELEMENT_NODE || n.nodeType === Node.TEXT_NODE) {
              pendingRoots.add(n);
              hasNewNodes = true;
            }
          }
        }
      }

      if (hasNewNodes && rafId === null) {
        rafId = window.requestAnimationFrame(flushPendingRoots);
      }
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: false,
      characterData: false
    });

    return () => {
      if (timerId) clearTimeout(timerId);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      pendingRoots.clear();
      window.removeEventListener('popstate', handleNavigation);
      window.removeEventListener('hashchange', handleNavigation);
      window.removeEventListener('pageChanged', handleNavigation);
      window.removeEventListener('activeSpaceChanged', handleNavigation);
      observer.disconnect();
    };
  }, [language]);

  return (
    <TranslationContext.Provider value={{ language, setLanguage, t }}>
      {children}
    </TranslationContext.Provider>
  );
};

export const useTranslation = () => {
  const context = useContext(TranslationContext);
  if (context === undefined) {
    throw new Error('useTranslation must be used within a TranslationProvider');
  }
  return context;
};
