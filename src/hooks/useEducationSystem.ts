import { useEffect, useState, useCallback } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { apiFetch } from '../utils/api';
import {
  CountryEducationProfile,
  EDUCATION_SYSTEMS,
  resolveEducationSystem,
} from '../utils/educationSystems';

export function useEducationSystem() {
  const { user } = useAuth();
  const [educationSystem, setEducationSystem] = useState<CountryEducationProfile>(() =>
    user?.education_system || resolveEducationSystem('Bénin')
  );

  const loadFromServer = useCallback(async () => {
    const token = typeof window !== 'undefined' ? window.localStorage.getItem('token') : null;
    if (!token) return;
    try {
      const res = await apiFetch('/api/school/education-system');
      if (!res.ok) return;
      const data = await res.json();
      if (data?.education_system) {
        setEducationSystem(data.education_system);
      }
    } catch {
      // keep current fallback
    }
  }, []);

  useEffect(() => {
    if (user?.education_system) {
      setEducationSystem(user.education_system);
    } else if (user) {
      loadFromServer();
    }
  }, [user, loadFromServer]);

  useEffect(() => {
    const handleSchoolUpdate = () => {
      loadFromServer();
    };
    window.addEventListener('schoolInfoChanged', handleSchoolUpdate);
    window.addEventListener('educationSystemChanged', handleSchoolUpdate);
    return () => {
      window.removeEventListener('schoolInfoChanged', handleSchoolUpdate);
      window.removeEventListener('educationSystemChanged', handleSchoolUpdate);
    };
  }, [loadFromServer]);

  return {
    educationSystem,
    allSystems: EDUCATION_SYSTEMS,
    refreshEducationSystem: loadFromServer,
  };
}
