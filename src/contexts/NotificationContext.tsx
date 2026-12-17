import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { apiFetch, isRateLimited } from '../utils/api';
import { useAuth } from './AuthContext';
import { CycleScope, getActiveSpaceFromBrowser, normalizeCycleScope, withCycleQuery } from '../utils/cycleScope';

export interface AppNotification {
  id: number;
  utilisateur_id: number;
  titre: string;
  message: string;
  type?: 'info' | 'warning' | 'error' | 'success' | 'danger';
  lu: number;
  lien?: string | null;
  date_creation: string;
  school_id?: number;
  cycle?: string | null;
}

export interface NotificationContextType {
  notifications: AppNotification[];
  unreadCount: number;
  floatingNotifs: AppNotification[];
  selectedDetailNotif: AppNotification | null;
  fetchNotifications: () => Promise<void>;
  openNotification: (notif: AppNotification) => Promise<void>;
  markAsRead: (id: number) => Promise<void>;
  markPathNotificationsAsRead: (path: string) => Promise<void>;
  getUnreadCountForPath: (path: string) => number;
  markAllAsRead: () => Promise<void>;
  deleteNotification: (id: number, e?: React.MouseEvent) => Promise<void>;
  closeDetailModal: () => void;
  dismissFromFloating: (id: number) => void;
}

const NotificationContext = createContext<NotificationContextType | undefined>(undefined);

export function matchesNotificationCycle(notif: AppNotification, cycle: CycleScope): boolean {
  if (cycle === 'all') return true;
  const explicitCycle = normalizeCycleScope(notif.cycle);
  if (explicitCycle !== 'all') {
    return explicitCycle === cycle;
  }
  const lien = (notif.lien || '').toLowerCase();
  if (lien) {
    const hasPrim = lien.includes('primaire') || lien.includes('maternelle') || lien.includes('cycle=primaire');
    const hasSec = lien.includes('secondaire') || lien.includes('cycle=secondaire') || lien.includes('collecte-enseignants');
    if (hasPrim && !hasSec) return cycle === 'primaire';
    if (hasSec && !hasPrim) return cycle === 'secondaire';
  }
  const text = `${notif.titre || ''} ${notif.message || ''}`.toLowerCase();
  const textPrim = /\b(maternelle|primaire|maternelle\s*&\s*primaire|cp|ce1|ce2|cm1|cm2)\b/.test(text) && !text.includes('secondaire');
  const textSec = /\b(secondaire|collège|college|lycée|lycee|6ème|6eme|5ème|5eme|4ème|4eme|3ème|3eme|2nde|1ère|terminale)\b/.test(text) && !text.includes('primaire') && !text.includes('maternelle');
  if (textPrim) return cycle === 'primaire';
  if (textSec) return cycle === 'secondaire';
  return true;
}

// Helper function to resolve target route from a notification
export function getNotificationTargetRoute(notif: AppNotification, cycle: CycleScope = getActiveSpaceFromBrowser()): string | null {
  if (notif.lien) {
    const raw = notif.lien.trim();
    const clean = raw.split('?')[0].split('#')[0].toLowerCase();
    if (clean === '/documents-demandes' || clean.includes('document')) return '/documents-demandes';
    if (clean === '/emploi-du-temps-requests' || clean === '/demandes-emploi-du-temps' || clean.includes('requests') || clean.includes('ajustement')) {
      return '/emploi-du-temps-requests';
    }
    if (clean === '/epreuves' || clean.includes('epreuve')) return '/epreuves';
    if (clean === '/messagerie' || clean.includes('messagerie')) return '/messagerie';
    if (clean === '/notes' || clean.includes('note') || clean.includes('bulletin')) return '/notes';
    if (clean === '/alertes' || clean.includes('alerte')) return '/alertes';
    if (clean === '/emploi-du-temps' || clean.includes('emploi-du-temps')) return '/emploi-du-temps';
    if (clean === '/bibliotheque' || clean.includes('bibliotheque')) return '/bibliotheque';
    if (clean === '/paiements-primaire') return '/paiements-primaire';
    if (clean === '/paiements-secondaire') return '/paiements-secondaire';
    if (clean === '/paiements' || clean.includes('paiement') || clean.includes('scolarite')) {
      if (cycle === 'primaire') return '/paiements-primaire';
      if (cycle === 'secondaire') return '/paiements-secondaire';
      return '/paiements';
    }
    if (clean.startsWith('/')) return clean;
  }

  // Fallback heuristic based on notification title and message content
  const text = `${notif.titre || ''} ${notif.message || ''}`.toLowerCase();
  
  if (text.includes('document') || text.includes('attestation') || text.includes('certificat')) {
    return '/documents-demandes';
  }
  if (text.includes('demande') && (text.includes('edt') || text.includes('emploi du temps') || text.includes('horaire') || text.includes('cours') || text.includes('créneau') || text.includes('creneau'))) {
    return '/emploi-du-temps-requests';
  }
  if (text.includes('demande') && (text.includes('note') || text.includes('bulletin'))) {
    return '/emploi-du-temps-requests';
  }
  if (text.includes('demande')) {
    return '/documents-demandes';
  }
  if (text.includes('épreuve') || text.includes('epreuve') || text.includes('sujet')) {
    return '/epreuves';
  }
  if (text.includes('message') || text.includes('sms')) {
    return '/messagerie';
  }
  if (text.includes('note') || text.includes('bulletin')) {
    return '/notes';
  }
  if (text.includes('absence') || text.includes('retard') || text.includes('alerte')) {
    return '/alertes';
  }

  return null;
}

// Reuse a single Web Audio context to avoid browser AudioContext limits & memory leaks
let sharedAudioCtx: AudioContext | null = null;

function playNotificationChime() {
  try {
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContextClass) return;
    if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
      sharedAudioCtx = new AudioContextClass();
    }
    const ctx = sharedAudioCtx;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(587.33, now);
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.12);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.45);
  } catch {
    // Non-critical audio chime error
  }
}

export const NotificationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [floatingNotifs, setFloatingNotifs] = useState<AppNotification[]>([]);
  const [selectedDetailNotif, setSelectedDetailNotif] = useState<AppNotification | null>(null);

  const userId = user?.id ?? null;
  const [activeCycle, setActiveCycle] = useState<CycleScope>(() => getActiveSpaceFromBrowser());
  const knownNotifIdsRef = useRef<Set<number>>(new Set());
  const initialLoadRef = useRef<boolean>(true);
  const notificationsRef = useRef<AppNotification[]>([]);
  const lastSignatureRef = useRef<string>('');
  const lastFetchAtRef = useRef<number>(0);
  const fetchInFlightRef = useRef<Promise<void> | null>(null);

  useEffect(() => {
    const syncCycle = () => setActiveCycle(getActiveSpaceFromBrowser());
    syncCycle();
    window.addEventListener('activeSpaceChanged', syncCycle);
    window.addEventListener('popstate', syncCycle);
    return () => {
      window.removeEventListener('activeSpaceChanged', syncCycle);
      window.removeEventListener('popstate', syncCycle);
    };
  }, [location.pathname]);

  useEffect(() => {
    notificationsRef.current = notifications;
  }, [notifications]);

  const fetchNotifications = useCallback(async () => {
    if (!userId) {
      lastSignatureRef.current = '';
      setNotifications([]);
      setUnreadCount(0);
      setFloatingNotifs([]);
      return;
    }

    if (fetchInFlightRef.current) {
      return fetchInFlightRef.current;
    }
    const now = Date.now();
    if (now - lastFetchAtRef.current < 10000) {
      return;
    }
    lastFetchAtRef.current = now;

    const promise = (async () => {
      try {
        const res = await apiFetch(withCycleQuery('/api/notifications', activeCycle), {
          headers: { 'X-Background-Poll': '1' }
        });
        if (res.ok) {
          const rawData = await res.json();
          if (Array.isArray(rawData)) {
            const data = activeCycle === 'all'
              ? rawData
              : rawData.filter((n: AppNotification) => matchesNotificationCycle(n, activeCycle));
            const signature = `${activeCycle}|` + data.map((n: AppNotification) => `${n.id}:${n.lu}`).join('|');
            const unread = data.filter((n: AppNotification) => !n.lu);

            const newIncoming = unread.filter(n => !knownNotifIdsRef.current.has(n.id));
            if (!initialLoadRef.current && newIncoming.length > 0) {
              playNotificationChime();
            }

            data.forEach((n: AppNotification) => knownNotifIdsRef.current.add(n.id));
            initialLoadRef.current = false;

            if (signature !== lastSignatureRef.current) {
              lastSignatureRef.current = signature;
              setNotifications(data);
              setUnreadCount(unread.length);
              setFloatingNotifs(unread);
            }
          } else if (lastSignatureRef.current !== '') {
            lastSignatureRef.current = '';
            setNotifications([]);
            setUnreadCount(0);
            setFloatingNotifs([]);
          }
        }
      } catch (err) {
        console.error("Error fetching notifications:", err);
      } finally {
        fetchInFlightRef.current = null;
      }
    })();

    fetchInFlightRef.current = promise;
    return promise;
  }, [userId, activeCycle]);

  useEffect(() => {
    if (!userId) return;

    lastFetchAtRef.current = 0;
    lastSignatureRef.current = '';
    fetchNotifications();
    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      if (isRateLimited()) return;
      fetchNotifications();
    }, 120000);

    const handleRefresh = () => {
      if (isRateLimited()) return;
      fetchNotifications();
    };

    const handleStorage = (e: StorageEvent) => {
      if (e.key === 'megafixa_last_update') {
        fetchNotifications();
      }
    };

    window.addEventListener('refresh_notifications', handleRefresh);
    window.addEventListener('storage', handleStorage);

    return () => {
      clearInterval(interval);
      window.removeEventListener('refresh_notifications', handleRefresh);
      window.removeEventListener('storage', handleStorage);
    };
  }, [userId, activeCycle, fetchNotifications]);

  // Mark notification as read in the backend
  const markAsRead = useCallback(async (id: number) => {
    try {
      // Optimistic state update
      setNotifications(prev => prev.map(n => n.id === id ? { ...n, lu: 1 } : n));
      setUnreadCount(prev => Math.max(0, prev - 1));
      setFloatingNotifs(prev => prev.filter(n => n.id !== id));
      await apiFetch(`/api/notifications/${id}/read`, { method: 'PUT' });
    } catch (err) {
      console.error("Failed to mark notification as read:", err);
    }
  }, []);

  // Count unread notifications targeting a specific route/button
  const getUnreadCountForPath = useCallback((targetPath: string): number => {
    if (!targetPath) return 0;
    const normTarget = targetPath.split('?')[0].split('#')[0].toLowerCase();

    return notifications.filter(notif => {
      if (notif.lu) return false;
      const t = getNotificationTargetRoute(notif, activeCycle);
      if (!t) return false;
      if (t === normTarget) return true;
      if (
        (normTarget === '/emploi-du-temps-requests' || normTarget === '/demandes-emploi-du-temps') &&
        (t === '/emploi-du-temps-requests' || t === '/demandes-emploi-du-temps')
      ) {
        return true;
      }
      return false;
    }).length;
  }, [notifications, activeCycle]);

  // Mark all unread notifications for a specific route as read (e.g. upon opening the page)
  const markPathNotificationsAsRead = useCallback(async (targetPath: string) => {
    if (!targetPath) return;
    const normTarget = targetPath.split('?')[0].split('#')[0].toLowerCase();
    
    const matchingNotifs = notificationsRef.current.filter(notif => {
      if (notif.lu) return false;
      const t = getNotificationTargetRoute(notif, activeCycle);
      if (!t) return false;
      if (t === normTarget) return true;
      if (
        (normTarget === '/emploi-du-temps-requests' || normTarget === '/demandes-emploi-du-temps') &&
        (t === '/emploi-du-temps-requests' || t === '/demandes-emploi-du-temps')
      ) {
        return true;
      }
      return false;
    });

    if (matchingNotifs.length === 0) return;

    const idsToMark = matchingNotifs.map(n => n.id);
    const idSet = new Set(idsToMark);

    // Optimistic local state update
    setNotifications(prev => prev.map(n => idSet.has(n.id) ? { ...n, lu: 1 } : n));
    setUnreadCount(prev => Math.max(0, prev - idsToMark.length));
    setFloatingNotifs(prev => prev.filter(n => !idSet.has(n.id)));

    try {
      await apiFetch('/api/notifications/mark-read-batch', {
        method: 'PUT',
        body: JSON.stringify({ ids: idsToMark })
      });
    } catch (err) {
      console.error("Error marking path notifications as read:", err);
    }
  }, [activeCycle]);

  const lastMarkedPathRef = useRef<string>('');

  // When user opens a page, automatically mark the notifications concerning this page as read after opening
  useEffect(() => {
    if (!location.pathname) return;
    const currentPath = location.pathname.split('?')[0].split('#')[0].toLowerCase();
    
    // Only check once per distinct page navigation
    if (lastMarkedPathRef.current === currentPath) return;
    lastMarkedPathRef.current = currentPath;

    const timer = setTimeout(() => {
      markPathNotificationsAsRead(currentPath);
    }, 600);

    return () => clearTimeout(timer);
  }, [location.pathname, markPathNotificationsAsRead]);

  // Open notification: marks it as read, navigates or displays modal, and makes it disappear from screen
  const openNotification = useCallback(async (notif: AppNotification) => {
    // 1. Immediately remove from floating overlay so it disappears
    setFloatingNotifs(prev => prev.filter(n => n.id !== notif.id));
    
    // 2. Mark as read on server
    if (!notif.lu) {
      await markAsRead(notif.id);
    }

    // 3. If there is a target link, navigate to it
    if (notif.lien) {
      const cleanLien = notif.lien.trim();
      if (cleanLien.startsWith('http://') || cleanLien.startsWith('https://')) {
        window.open(cleanLien, '_blank');
      } else {
        navigate(cleanLien);
      }
    } else {
      // If no link, open the detailed notification modal
      setSelectedDetailNotif(notif);
    }
  }, [markAsRead, navigate]);

  // Dismiss from floating without necessarily navigating (e.g. click X or "Vu")
  const dismissFromFloating = useCallback((id: number) => {
    markAsRead(id);
  }, [markAsRead]);

  // Mark all notifications as read
  const markAllAsRead = useCallback(async () => {
    try {
      await apiFetch('/api/notifications/read-all', { method: 'PUT' });
      setNotifications(prev => prev.map(n => ({ ...n, lu: 1 })));
      setUnreadCount(0);
      setFloatingNotifs([]);
      window.dispatchEvent(new CustomEvent('refresh_notifications'));
    } catch (err) {
      console.error("Failed to mark all as read:", err);
    }
  }, []);

  // Delete notification
  const deleteNotification = useCallback(async (id: number, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    try {
      const targetNotif = notificationsRef.current.find(n => n.id === id);
      await apiFetch(`/api/notifications/${id}`, { method: 'DELETE' });
      setNotifications(prev => prev.filter(n => n.id !== id));
      setFloatingNotifs(prev => prev.filter(n => n.id !== id));
      if (targetNotif && !targetNotif.lu) {
        setUnreadCount(prev => Math.max(0, prev - 1));
      }
      window.dispatchEvent(new CustomEvent('refresh_notifications'));
    } catch (err) {
      console.error("Failed to delete notification:", err);
    }
  }, []);

  const closeDetailModal = useCallback(() => {
    setSelectedDetailNotif(null);
  }, []);

  return (
    <NotificationContext.Provider
      value={{
        notifications,
        unreadCount,
        floatingNotifs,
        selectedDetailNotif,
        fetchNotifications,
        openNotification,
        markAsRead,
        markPathNotificationsAsRead,
        getUnreadCountForPath,
        markAllAsRead,
        deleteNotification,
        closeDetailModal,
        dismissFromFloating,
      }}
    >
      {children}
    </NotificationContext.Provider>
  );
};

export const useNotifications = () => {
  const context = useContext(NotificationContext);
  if (!context) {
    throw new Error('useNotifications must be used within a NotificationProvider');
  }
  return context;
};
