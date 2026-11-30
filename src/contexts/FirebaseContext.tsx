import React, { createContext, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, User as FirebaseUser } from 'firebase/auth';
import { auth } from '../lib/firebase';
import { firestoreDbService } from '../services/firestoreDbService';

export type FirestoreConnectionState = 'checking' | 'connected' | 'offline';

interface FirebaseContextValue {
  firebaseReady: boolean;
  firebaseUser: FirebaseUser | null;
  firestoreStatus: FirestoreConnectionState;
  firestoreDatabaseId: string;
  firestoreDbService: typeof firestoreDbService;
}

const FirebaseContext = createContext<FirebaseContextValue | undefined>(undefined);

export function FirebaseProvider({ children }: { children: React.ReactNode }) {
  const [firebaseReady, setFirebaseReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);

  useEffect(() => {
    let active = true;

    const unsubscribe = onAuthStateChanged(auth, (fbUser) => {
      if (!active) return;
      setFirebaseUser(fbUser);
      setFirebaseReady(true);
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  return (
    <FirebaseContext.Provider
      value={{
        firebaseReady,
        firebaseUser,
        firestoreStatus: 'offline',
        firestoreDatabaseId: 'postgresql',
        firestoreDbService,
      }}
    >
      {children}
    </FirebaseContext.Provider>
  );
}

export function useFirebase() {
  const ctx = useContext(FirebaseContext);
  if (!ctx) {
    throw new Error('useFirebase must be used within a FirebaseProvider');
  }
  return ctx;
}
