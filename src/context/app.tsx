import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { themes, type AppTheme, type AppThemeId } from '@/constants/theme';
import type { ExportFormatId } from '@/scrapbook/schema';

export interface Prefs {
  themeId: AppThemeId;
  /** Name used in the Home greeting */
  name: string;
  exportFormat: ExportFormatId;
  exportType: 'png' | 'jpg';
}

const DEFAULT_PREFS: Prefs = { themeId: 'cream', name: '', exportFormat: 'portrait', exportType: 'png' };
const KEY = 'pocketjournal.prefs.v1';

interface AppContextValue {
  theme: AppTheme;
  prefs: Prefs;
  prefsReady: boolean;
  setPrefs: (patch: Partial<Prefs>) => void;
  resetPrefs: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [prefs, setPrefsState] = useState<Prefs>(DEFAULT_PREFS);
  const [prefsReady, setReady] = useState(false);

  useEffect(() => {
    let alive = true;
    AsyncStorage.getItem(KEY)
      .then((raw) => {
        if (!alive) return;
        if (raw) {
          try {
            const parsed = JSON.parse(raw) as Partial<Prefs>;
            setPrefsState({ ...DEFAULT_PREFS, ...parsed, themeId: parsed.themeId && themes[parsed.themeId] ? parsed.themeId : 'cream' });
          } catch {
            /* ignore corrupt prefs */
          }
        }
      })
      .finally(() => alive && setReady(true));
    return () => {
      alive = false;
    };
  }, []);

  const setPrefs = useCallback((patch: Partial<Prefs>) => {
    setPrefsState((prev) => {
      const next = { ...prev, ...patch };
      void AsyncStorage.setItem(KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  const resetPrefs = useCallback(() => {
    setPrefsState(DEFAULT_PREFS);
    void AsyncStorage.removeItem(KEY);
  }, []);

  const value = useMemo<AppContextValue>(
    () => ({ theme: themes[prefs.themeId], prefs, prefsReady, setPrefs, resetPrefs }),
    [prefs, prefsReady, setPrefs, resetPrefs],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}

export const useTheme = () => useApp().theme;
