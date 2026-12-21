import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  FileText,
  Image,
  LogOut,
  ShieldCheck,
  Sparkles,
  Store,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type MouseEvent } from 'react';
import { useSiteSettings } from '../context/SiteSettingsContext';
import { adminGetMe, adminLogout, adminSaveSettings } from '../services/api';
import { AdminLogin } from './AdminLogin';
import { BannersAndStoryTab } from './BannersAndStoryTab';
import { BrandAndContactTab } from './BrandAndContactTab';
import { ContentAndTemplatesTab } from './ContentAndTemplatesTab';
import { ProductsAndStockTab } from './ProductsAndStockTab';
import { SecurityTab } from './SecurityTab';

type AdminTabId = 'catalog' | 'brand' | 'banners' | 'content' | 'security';

interface ToastState {
  id: number;
  message: string;
  tone: 'success' | 'error';
}

interface AdminAppProps {
  onNavigateHome: () => void;
}

const ADMIN_TABS: Array<{
  id: AdminTabId;
  label: string;
  mobileLabel: string;
  subtitle: string;
  icon: typeof UtensilsCrossed;
}> = [
  {
    id: 'catalog',
    label: 'Thực đơn & Mẻ hàng',
    mobileLabel: 'Thực đơn & Mẻ hàng',
    subtitle: 'Giá bán, ảnh & còn/hết',
    icon: UtensilsCrossed,
  },
  {
    id: 'brand',
    label: 'Thương hiệu & Liên hệ',
    mobileLabel: 'Thương hiệu & Liên hệ',
    subtitle: 'Logo, tên quán, Zalo/FB',
    icon: Store,
  },
  {
    id: 'banners',
    label: 'Banner & Chuyện bếp',
    mobileLabel: 'Banner & Chuyện bếp',
    subtitle: 'Slide ảnh bìa & chuyện bếp',
    icon: Image,
  },
  {
    id: 'content',
    label: 'Nội dung & Mẫu đơn',
    mobileLabel: 'Nội dung & Mẫu đơn',
    subtitle: 'FAQ, Đặt cỗ, Tết 2027 & mẫu đơn',
    icon: FileText,
  },
  {
    id: 'security',
    label: 'Tài khoản & Mật khẩu',
    mobileLabel: 'Mật khẩu',
    subtitle: 'Đổi mật khẩu quản trị',
    icon: ShieldCheck,
  },
];

export function AdminApp({ onNavigateHome }: AdminAppProps) {
  const { settings, fromFallback, refreshSettings, updateLocalSettings } =
    useSiteSettings();
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [username, setUsername] = useState('admin');
  const [offlineDemo, setOfflineDemo] = useState(false);
  const [togglingTheme, setTogglingTheme] = useState(false);

  const [activeTab, setActiveTab] = useState<AdminTabId>('catalog');
  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback(
    (message: string, tone: 'success' | 'error' = 'success') => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      const nextId = Date.now();
      setToast({ id: nextId, message, tone });
      toastTimerRef.current = window.setTimeout(() => {
        setToast((prev) => (prev?.id === nextId ? null : prev));
      }, 3600);
    },
    [],
  );

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    let active = true;
    adminGetMe()
      .then((res) => {
        if (!active) return;
        setAuthenticated(Boolean(res.authenticated));
        if (res.username) setUsername(res.username);
        setOfflineDemo(Boolean(res.offlineDemo));
      })
      .catch(() => {
        if (!active) return;
        setAuthenticated(false);
      })
      .finally(() => {
        if (active) setCheckingAuth(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const handleLoginSuccess = (res: { username: string; offlineDemo?: boolean }) => {
    setUsername(res.username || 'admin');
    setOfflineDemo(Boolean(res.offlineDemo));
    setAuthenticated(true);
    void refreshSettings();
  };

  const handleLogout = async () => {
    try {
      await adminLogout();
    } catch {
      // Đảm bảo đăng xuất phía giao diện ngay cả khi mất kết nối tạm thời
    } finally {
      setAuthenticated(false);
      setActiveTab('catalog');
    }
  };

  const handleQuickToggleTetTheme = async () => {
    if (togglingTheme) return;
    const nextEnabled = !settings.tetThemeEnabled;
    setTogglingTheme(true);
    try {
      const saved = await adminSaveSettings({
        ...settings,
        tetThemeEnabled: nextEnabled,
      });
      updateLocalSettings(saved);
      showToast(
        nextEnabled
          ? 'Đã bật Giao diện Tết 2027 (hiện tại) trên trang khách.'
          : 'Đã chuyển về Giao diện thường (cũ) trên trang khách.',
      );
    } catch (err) {
      showToast(
        err instanceof Error
          ? err.message
          : 'Không thể đổi giao diện lúc này. Vui lòng thử lại.',
        'error',
      );
    } finally {
      setTogglingTheme(false);
    }
  };

  const handleStorefrontLinkClick = (e: MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
      return;
    }
    e.preventDefault();
    onNavigateHome();
  };

  if (checkingAuth) {
    return (
      <div className="min-h-[100dvh] bg-[#F2EFE9] text-[#222423] flex items-center justify-center px-4">
        <div className="bg-[#FFFFFF] border border-[#222423]/10 rounded-[12px] px-7 py-6 text-center shadow-sm">
          <div className="w-10 h-10 rounded-[10px] bg-[#283E30] text-[#FAF7F2] flex items-center justify-center mx-auto mb-3">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <p className="m-0 font-serif text-[19px] text-[#222423]">
            Đang mở Studio Quản trị...
          </p>
          <p className="m-0 mt-1 text-[13px] text-[#6E716D]">
            Xác thực phiên bảo mật của chủ tiệm
          </p>
        </div>
      </div>
    );
  }

  if (!authenticated) {
    return (
      <AdminLogin
        onLoginSuccess={handleLoginSuccess}
        onNavigateHome={onNavigateHome}
      />
    );
  }

  const isOfflineMode = offlineDemo || fromFallback;
  const currentTabMeta =
    ADMIN_TABS.find((t) => t.id === activeTab) ?? ADMIN_TABS[0];

  return (
    <div className="min-h-[100dvh] bg-[#F2EFE9] text-[#222423] overflow-x-clip">
      {/* Thanh bên trái Dark Forest-Charcoal cố định trên Desktop */}
      <aside className="hidden lg:flex lg:w-[272px] lg:fixed lg:inset-y-0 lg:left-0 bg-[#18221D] text-[#FAF7F2] flex-col justify-between z-30 border-r border-[#FFFFFF]/10">
        <div className="flex flex-col flex-1 min-h-0">
          {/* Đầu Sidebar: Logo & Thương hiệu */}
          <div className="p-6 border-b border-[#FFFFFF]/10 flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-[10px] bg-[#283E30] border border-[#FFFFFF]/14 flex items-center justify-center shrink-0 shadow-xs">
              {settings.logoUrl ? (
                <img
                  src={settings.logoUrl}
                  alt={settings.brandName}
                  className="w-7 h-7 object-contain rounded-[3px]"
                />
              ) : (
                <svg
                  aria-hidden="true"
                  viewBox="0 0 48 40"
                  className="w-7 h-6 text-[#FAF7F2]"
                  fill="none"
                >
                  <ellipse
                    cx="22"
                    cy="24"
                    rx="17"
                    ry="10"
                    stroke="currentColor"
                    strokeWidth="1.9"
                    fill="#18221D"
                  />
                  <path
                    d="M14 14.8C13 20 13 28 14 33.2M22 14C21.5 20 21.5 28 22 34M30 14.8C31 20 31 28 30 33.2"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                  />
                  <circle cx="10" cy="24" r="2.2" fill="#D99B26" />
                </svg>
              )}
            </div>

            <div className="min-w-0">
              <p className="m-0 font-serif text-[18.5px] font-semibold text-[#FAF7F2] leading-tight truncate">
                {settings.brandName}
              </p>
              <p className="m-0 mt-1 text-[10.5px] uppercase tracking-[0.16em] font-semibold text-[#D99B26]">
                STUDIO QUẢN TRỊ
              </p>
            </div>
          </div>

          {/* Danh mục điều hướng dọc */}
          <nav
            aria-label="Điều hướng Studio Quản trị"
            className="p-4 space-y-1.5 flex-1 overflow-y-auto"
          >
            <p className="m-0 px-3 pb-1.5 text-[10.5px] uppercase tracking-[0.14em] text-[#FAF7F2]/40 font-semibold">
              Không gian làm việc
            </p>

            {ADMIN_TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`w-full text-left px-3.5 py-3 rounded-[9px] flex items-start gap-3 transition-all cursor-pointer border-0 border-l-2 ${
                    isActive
                      ? 'bg-[#283E30] text-[#FFFFFF] shadow-xs border-[#D99B26]'
                      : 'bg-transparent text-[#FAF7F2]/72 hover:text-[#FFFFFF] hover:bg-[#FFFFFF]/6 border-transparent'
                  }`}
                >
                  <div
                    className={`w-8 h-8 rounded-[7px] flex items-center justify-center shrink-0 mt-0.5 ${
                      isActive
                        ? 'bg-[#FFFFFF]/12 text-[#D99B26]'
                        : 'bg-[#FFFFFF]/5 text-[#FAF7F2]/75'
                    }`}
                  >
                    <Icon className="w-4 h-4" strokeWidth={1.9} />
                  </div>

                  <div className="min-w-0 flex-1">
                    <span className="block text-[14px] font-semibold leading-snug truncate">
                      {tab.label}
                    </span>
                    <span
                      className={`block text-[11.5px] mt-0.5 truncate ${
                        isActive ? 'text-[#FAF7F2]/80' : 'text-[#FAF7F2]/48'
                      }`}
                    >
                      {tab.subtitle}
                    </span>
                  </div>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Chân Sidebar: Trạng thái kết nối & Hành động nhanh */}
        <div className="p-4 m-4 rounded-[10px] bg-[#FFFFFF]/6 border border-[#FFFFFF]/10 space-y-3">
          <div className="flex items-start gap-2.5">
            <span
              className={`w-2.5 h-2.5 rounded-full mt-1 shrink-0 ${
                isOfflineMode
                  ? 'bg-[#D99B26]'
                  : 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.75)]'
              }`}
            />
            <div className="min-w-0">
              <p className="m-0 text-[12px] font-semibold text-[#FAF7F2] leading-snug">
                {isOfflineMode
                  ? 'Chế độ xem thử cục bộ'
                  : 'Đã kết nối máy chủ SQL / API'}
              </p>
              <p className="m-0 mt-0.5 text-[11px] text-[#FAF7F2]/55 truncate">
                Tài khoản: {username}
              </p>
            </div>
          </div>

          <div className="space-y-1.5 pt-1">
            <a
              href="/"
              onClick={handleStorefrontLinkClick}
              className="w-full h-9 px-3 rounded-[7px] bg-[#FFFFFF]/12 hover:bg-[#FFFFFF]/20 text-[#FAF7F2] text-[12.5px] font-medium no-underline flex items-center justify-center gap-1.5 transition-colors"
            >
              <span>Xem trang khách hàng</span>
              <ExternalLink className="w-3.5 h-3.5 shrink-0" />
            </a>

            <button
              type="button"
              onClick={() => void handleLogout()}
              className="w-full h-9 px-3 rounded-[7px] border border-[#FFFFFF]/14 bg-transparent hover:bg-[#B83B2B]/28 hover:border-[#B83B2B]/55 text-[#FAF7F2]/85 hover:text-[#FFFFFF] text-[12.5px] font-medium flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" />
              <span>Đăng xuất</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Thanh đầu trang trên Mobile / Tablet (lg:hidden) */}
      <header className="lg:hidden sticky top-0 z-30 bg-[#18221D] text-[#FAF7F2] shadow-md w-full max-w-full min-w-0">
        <div className="px-3.5 sm:px-5 py-2.5 flex items-center justify-between gap-2 min-w-0">
          <div className="min-w-0 flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-[7px] bg-[#283E30] border border-[#FFFFFF]/15 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-4 h-4 text-[#D99B26]" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="font-serif text-[15.5px] sm:text-[17px] font-semibold text-[#FAF7F2] truncate">
                  {settings.brandName}
                </span>
                <span
                  title={
                    isOfflineMode
                      ? 'Chế độ xem thử cục bộ'
                      : 'Đã kết nối máy chủ SQL / API'
                  }
                  className={`w-2 h-2 rounded-full shrink-0 ${
                    isOfflineMode ? 'bg-[#D99B26]' : 'bg-emerald-400'
                  }`}
                />
              </div>
              <p className="m-0 text-[10.5px] text-[#FAF7F2]/60 truncate">
                Studio Quản Trị · {username}
              </p>
            </div>
          </div>

          <div className="shrink-0 flex items-center gap-1.5">
            <button
              type="button"
              disabled={togglingTheme}
              onClick={() => void handleQuickToggleTetTheme()}
              title="Bấm để chuyển nhanh giữa Giao diện Tết 2027 và Giao diện thường (cũ)"
              className={`h-8 px-2.5 rounded-[6px] text-[11.5px] font-semibold inline-flex items-center gap-1 whitespace-nowrap border cursor-pointer transition-colors disabled:opacity-60 ${
                settings.tetThemeEnabled
                  ? 'bg-[#9E1B1B] border-[#E5B84B]/80 text-[#FFF6DF]'
                  : 'bg-[#283E30] border-[#FFFFFF]/20 text-[#FAF7F2]'
              }`}
            >
              <Sparkles className="w-3 h-3 shrink-0" />
              <span>{settings.tetThemeEnabled ? 'Tết 2027' : 'Bản cũ'}</span>
            </button>

            <a
              href="/"
              onClick={handleStorefrontLinkClick}
              className="h-8 px-2.5 rounded-[6px] bg-[#FFFFFF]/12 hover:bg-[#FFFFFF]/20 text-[#FAF7F2] text-[12px] font-medium no-underline inline-flex items-center gap-1 whitespace-nowrap"
            >
              <span>Xem web</span>
              <span aria-hidden="true">↗</span>
            </a>

            <button
              type="button"
              onClick={() => void handleLogout()}
              className="h-8 px-2.5 rounded-[6px] border border-[#FFFFFF]/18 bg-transparent hover:bg-[#B83B2B]/30 text-[#FAF7F2]/90 text-[12px] font-medium inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
            >
              <span>Thoát</span>
            </button>
          </div>
        </div>

        {/* Dải Pill Tabs cuộn ngang gọn mượt trên Mobile */}
        <nav
          aria-label="Các phân mục quản trị"
          className="px-3.5 sm:px-5 py-2.5 bg-[#121A16] border-t border-[#FFFFFF]/10 w-full min-w-0 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          <div className="flex items-center gap-2 min-w-max">
            {ADMIN_TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`h-8.5 px-3.5 rounded-full text-[12.5px] font-medium inline-flex items-center gap-1.5 whitespace-nowrap border cursor-pointer transition-colors ${
                    isActive
                      ? 'bg-[#283E30] border-[#D99B26]/65 text-[#FFFFFF]'
                      : 'bg-[#FFFFFF]/6 border-[#FFFFFF]/10 text-[#FAF7F2]/72 hover:text-[#FFFFFF]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" strokeWidth={1.9} />
                  <span>{tab.mobileLabel}</span>
                </button>
              );
            })}
          </div>
        </nav>
      </header>

      {/* Khung làm việc chính bên phải (Main Content Canvas) */}
      <div className="lg:pl-[272px] min-h-[100dvh] flex flex-col min-w-0">
        {/* Thanh tiêu đề Studio trên Desktop */}
        <div className="hidden lg:flex bg-[#FFFFFF]/90 backdrop-blur-md sticky top-0 z-20 border-b border-[#222423]/8 px-8 xl:px-10 h-[66px] items-center justify-between gap-4">
          <div className="min-w-0">
            <h1 className="m-0 font-serif text-[22px] font-semibold text-[#222423] leading-tight truncate">
              {currentTabMeta.label}
            </h1>
          </div>

          <div className="shrink-0 flex items-center gap-2.5">
            <button
              type="button"
              disabled={togglingTheme}
              onClick={() => void handleQuickToggleTetTheme()}
              title="Bấm để chuyển nhanh giữa Giao diện Tết 2027 (hiện tại) và Giao diện thường (cũ)"
              className={`btn-step h-9 px-3.5 rounded-[8px] text-[12.5px] font-semibold inline-flex items-center gap-1.5 border cursor-pointer transition-colors disabled:opacity-60 ${
                settings.tetThemeEnabled
                  ? 'bg-[#9E1B1B] hover:bg-[#7F1212] border-[#E5B84B] text-[#FFF6DF]'
                  : 'bg-[#FAF9F6] hover:bg-[#EFECE4] border-[#222423]/18 text-[#222423]'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span>
                {togglingTheme
                  ? 'Đang đổi...'
                  : settings.tetThemeEnabled
                    ? 'Giao diện: Tết 2027'
                    : 'Giao diện: Bản cũ'}
              </span>
            </button>

            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[12px] font-medium ${
                isOfflineMode
                  ? 'bg-[#D99B26]/14 text-[#7A5208] border border-[#D99B26]/30'
                  : 'bg-emerald-600/10 text-emerald-900 border border-emerald-600/22'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  isOfflineMode ? 'bg-[#D99B26]' : 'bg-emerald-600'
                }`}
              />
              <span>{isOfflineMode ? 'Lưu cục bộ' : 'Đồng bộ trực tuyến'}</span>
            </span>

            <a
              href="/"
              onClick={handleStorefrontLinkClick}
              className="btn-step h-9 px-3.5 rounded-[8px] border border-[#222423]/14 bg-[#FAF9F6] hover:bg-[#EFECE4] text-[#222423] text-[13px] font-medium no-underline inline-flex items-center gap-1.5"
            >
              <span>Mở trang khách</span>
              <ExternalLink className="w-3.5 h-3.5 text-[#283E30]" />
            </a>

            <button
              type="button"
              onClick={() => void handleLogout()}
              className="btn-step h-9 px-3.5 rounded-[8px] border border-[#222423]/14 bg-[#FFFFFF] hover:border-[#B83B2B]/45 hover:text-[#B83B2B] text-[#4A4D4A] text-[13px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Đăng xuất</span>
            </button>
          </div>
        </div>

        {/* Nội dung Tab */}
        <main className="flex-1 w-full max-w-[1280px] mx-auto p-3.5 min-[380px]:p-4 sm:p-6 lg:p-8 xl:p-10 min-w-0">
          {activeTab === 'catalog' && <ProductsAndStockTab showToast={showToast} />}
          {activeTab === 'brand' && <BrandAndContactTab showToast={showToast} />}
          {activeTab === 'banners' && <BannersAndStoryTab showToast={showToast} />}
          {activeTab === 'content' && (
            <ContentAndTemplatesTab showToast={showToast} />
          )}
          {activeTab === 'security' && (
            <SecurityTab
              username={username}
              offlineDemo={isOfflineMode}
              onLogout={handleLogout}
              showToast={showToast}
            />
          )}
        </main>
      </div>

      {/* Thông báo nổi (Toast) */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed z-50 bottom-4 left-3.5 right-3.5 sm:left-auto sm:right-6 sm:bottom-6 sm:max-w-[420px] px-4 py-3.5 rounded-[10px] shadow-xl border flex items-center justify-between gap-3 text-[13.5px] font-medium ${
            toast.tone === 'error'
              ? 'bg-[#9A2E20] border-[#B83B2B] text-[#FFFFFF]'
              : 'bg-[#18221D] border-[#283E30] text-[#FAF7F2]'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            {toast.tone === 'error' ? (
              <AlertCircle className="w-4 h-4 shrink-0 text-[#FFD2CC]" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0 text-[#D99B26]" />
            )}
            <span className="min-w-0 break-words">{toast.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Đóng thông báo"
            className="w-6 h-6 flex items-center justify-center text-current opacity-75 hover:opacity-100 bg-transparent border-0 cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
