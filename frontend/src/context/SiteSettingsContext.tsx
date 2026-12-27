import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { buildFacebookMessengerUrl } from '../admin/adminUtils';
import {
  FALLBACK_SITE_SETTINGS,
  normalizeSiteSettings,
} from '../data/fallbackCatalog';
import { fetchSiteSettings, getDevStoredSettings } from '../services/api';
import type { ContactChannel, SiteSettings } from '../types/shop';

const CACHED_SITE_SETTINGS_KEY = 'omnishop_cached_site_settings_v1';

function readCachedSiteSettings(): SiteSettings | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(CACHED_SITE_SETTINGS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SiteSettings>;
    if (!parsed || typeof parsed !== 'object') return null;
    return normalizeSiteSettings(parsed);
  } catch {
    return null;
  }
}

function writeCachedSiteSettings(settings: SiteSettings): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      CACHED_SITE_SETTINGS_KEY,
      JSON.stringify(settings),
    );
  } catch {
    // Bỏ qua nếu trình duyệt chặn localStorage (chế độ ẩn danh nghiêm ngặt)
  }
}

export interface SiteSettingsContextValue {
  settings: SiteSettings;
  loadingSettings: boolean;
  settingsReady: boolean;
  fromFallback: boolean;
  refreshSettings: () => Promise<void>;
  updateLocalSettings: (next: SiteSettings) => void;
}

const SiteSettingsContext = createContext<SiteSettingsContextValue | null>(
  null,
);

export function getDynamicContactUrl(
  channel: ContactChannel,
  settings: Pick<SiteSettings, 'zaloPhone' | 'hotline' | 'fbPageId'>,
): string {
  if (channel === 'ZALO') {
    const cleanPhone = (settings.zaloPhone || settings.hotline || '').replace(
      /\D/g,
      '',
    );
    return `https://zalo.me/${cleanPhone}`;
  }

  return buildFacebookMessengerUrl(settings.fbPageId || '');
}

export function SiteSettingsProvider({ children }: { children: ReactNode }) {
  const initialCached = useMemo(
    () => readCachedSiteSettings() ?? getDevStoredSettings(),
    [],
  );

  const [settings, setSettings] = useState<SiteSettings>(
    () => initialCached ?? normalizeSiteSettings(FALLBACK_SITE_SETTINGS),
  );
  const [loadingSettings, setLoadingSettings] = useState<boolean>(true);
  const [settingsReady, setSettingsReady] = useState<boolean>(() =>
    Boolean(initialCached),
  );
  const [fromFallback, setFromFallback] = useState<boolean>(() =>
    !initialCached,
  );

  const refreshSettings = useCallback(async () => {
    setLoadingSettings(true);
    try {
      const res = await fetchSiteSettings();
      setSettings(res.data);
      setFromFallback(res.fromFallback);
      if (!res.fromFallback) {
        writeCachedSiteSettings(res.data);
      }
      setSettingsReady(true);
    } finally {
      setLoadingSettings(false);
    }
  }, []);

  const updateLocalSettings = useCallback((next: SiteSettings) => {
    const normalized = normalizeSiteSettings(next);
    setSettings(normalized);
    writeCachedSiteSettings(normalized);
    setSettingsReady(true);
  }, []);

  useEffect(() => {
    void refreshSettings();
  }, [refreshSettings]);

  useEffect(() => {
    const onSettingsSaved = (e: Event) => {
      const custom = e as CustomEvent<SiteSettings>;
      if (custom.detail) {
        const normalized = normalizeSiteSettings(custom.detail);
        setSettings(normalized);
        writeCachedSiteSettings(normalized);
        setSettingsReady(true);
      }
    };
    window.addEventListener('omnishop-settings-saved', onSettingsSaved);
    return () => {
      window.removeEventListener('omnishop-settings-saved', onSettingsSaved);
    };
  }, []);

  useEffect(() => {
    if (typeof document === 'undefined' || !settingsReady) return;
    const name = settings.brandName.trim();
    if (!name) return;
    const suffix = settings.brandSubtitle.trim()
      ? ` — ${settings.brandSubtitle.trim()}`
      : '';
    document.title = `${name}${suffix}`;
  }, [settings.brandName, settings.brandSubtitle, settingsReady]);

  const value = useMemo<SiteSettingsContextValue>(
    () => ({
      settings,
      loadingSettings,
      settingsReady,
      fromFallback,
      refreshSettings,
      updateLocalSettings,
    }),
    [
      settings,
      loadingSettings,
      settingsReady,
      fromFallback,
      refreshSettings,
      updateLocalSettings,
    ],
  );

  return (
    <SiteSettingsContext.Provider value={value}>
      {children}
    </SiteSettingsContext.Provider>
  );
}

export function useSiteSettings(): SiteSettingsContextValue {
  const ctx = useContext(SiteSettingsContext);
  if (!ctx) {
    return {
      settings: normalizeSiteSettings(FALLBACK_SITE_SETTINGS),
      loadingSettings: false,
      settingsReady: true,
      fromFallback: true,
      refreshSettings: async () => {},
      updateLocalSettings: () => {},
    };
  }
  return ctx;
}
