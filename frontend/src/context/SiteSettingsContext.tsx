import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  FALLBACK_SITE_SETTINGS,
  normalizeSiteSettings,
} from '../data/fallbackCatalog';
import { fetchSiteSettings, getDevStoredSettings } from '../services/api';
import type { ContactChannel, SiteSettings } from '../types/shop';

export interface SiteSettingsContextValue {
  settings: SiteSettings;
  loadingSettings: boolean;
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

  const rawFb = (settings.fbPageId || '').trim();
  if (/^https?:\/\/m\.me\//i.test(rawFb)) {
    return rawFb;
  }
  if (/^https?:\/\//i.test(rawFb)) {
    try {
      const url = new URL(rawFb);
      const slug = url.pathname.replace(/^\/+|\/+$/g, '').split('/')[0];
      if (slug) return `https://m.me/${slug}`;
    } catch {
      // ignore invalid URL
    }
  }
  return `https://m.me/${rawFb.replace(/^@/, '')}`;
}

export function SiteSettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<SiteSettings>(
    () => getDevStoredSettings() ?? normalizeSiteSettings(FALLBACK_SITE_SETTINGS),
  );
  const [loadingSettings, setLoadingSettings] = useState<boolean>(true);
  const [fromFallback, setFromFallback] = useState<boolean>(true);

  const refreshSettings = useCallback(async () => {
    setLoadingSettings(true);
    try {
      const res = await fetchSiteSettings();
      setSettings(res.data);
      setFromFallback(res.fromFallback);
    } finally {
      setLoadingSettings(false);
    }
  }, []);

  const updateLocalSettings = useCallback((next: SiteSettings) => {
    setSettings(normalizeSiteSettings(next));
  }, []);

  useEffect(() => {
    void refreshSettings();
  }, [refreshSettings]);

  useEffect(() => {
    const onSettingsSaved = (e: Event) => {
      const custom = e as CustomEvent<SiteSettings>;
      if (custom.detail) {
        setSettings(normalizeSiteSettings(custom.detail));
      }
    };
    window.addEventListener('omnishop-settings-saved', onSettingsSaved);
    return () => {
      window.removeEventListener('omnishop-settings-saved', onSettingsSaved);
    };
  }, []);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const suffix = settings.brandSubtitle
      ? ` — ${settings.brandSubtitle}`
      : '';
    document.title = `${settings.brandName}${suffix}`;
  }, [settings.brandName, settings.brandSubtitle]);

  const value = useMemo<SiteSettingsContextValue>(
    () => ({
      settings,
      loadingSettings,
      fromFallback,
      refreshSettings,
      updateLocalSettings,
    }),
    [settings, loadingSettings, fromFallback, refreshSettings, updateLocalSettings],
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
      fromFallback: true,
      refreshSettings: async () => {},
      updateLocalSettings: () => {},
    };
  }
  return ctx;
}
