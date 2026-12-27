import { useCallback, useEffect, useRef, useState } from 'react';
import { AdminApp } from './admin/AdminApp';
import {
  CartDrawer,
  type CompletedOrderModalData,
} from './components/CartDrawer';
import { CartFlyLayer } from './components/CartFlyLayer';
import { FloatingSectionDotsAndDock } from './components/FloatingSectionDotsAndDock';
import { Header } from './components/Header';
import { HeroSection } from './components/HeroSection';
import { OrderSuccessModal } from './components/OrderSuccessModal';
import { PreOrderAndVisitFooter } from './components/PreOrderAndVisitFooter';
import { ProductDetailModal } from './components/ProductDetailModal';
import { ProductShowcase } from './components/ProductShowcase';
import { SignatureShowcase } from './components/SignatureShowcase';
import { TetMenuDemoPage } from './pages/TetMenuDemoPage';
import {
  Tet2027CountdownStrip,
  Tet2027ShowcaseStrip,
  Tet2027TopRibbon,
  TetSectionDivider,
} from './components/Tet2027Theme';
import { CartProvider } from './context/CartContext';
import {
  SiteSettingsProvider,
  useSiteSettings,
} from './context/SiteSettingsContext';
import { fetchProducts } from './services/api';
import type { Product } from './types/shop';

function isAdminRoutePath(pathname: string): boolean {
  const normalized = pathname.replace(/\/+$/, '') || '/';
  return (
    normalized === '/admin' ||
    normalized.startsWith('/admin/') ||
    normalized === '/quan-tri' ||
    normalized.startsWith('/quan-tri/')
  );
}

function isMenuRoutePath(pathname: string): boolean {
  const normalized = pathname.replace(/\/+$/, '') || '/';
  return (
    normalized === '/menu' ||
    normalized.startsWith('/menu/') ||
    normalized === '/thuc-don' ||
    normalized.startsWith('/thuc-don/')
  );
}

function StorefrontView({ onNavigateMenu }: { onNavigateMenu: () => void }) {
  const { settings } = useSiteSettings();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const tetEnabled = settings.tetThemeEnabled;

  useEffect(() => {
    let active = true;
    fetchProducts(null)
      .then((prodRes) => {
        if (!active) return;
        setProducts(prodRes.data);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div
      className={`min-h-screen flex flex-col bg-[#F7F5F0] text-[#222423] ${
        tetEnabled ? 'theme-tet-2027' : ''
      }`}
    >
      <a
        href="#thuc-don"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2 focus:bg-[#283E30] focus:text-[#FFFFFF] focus:rounded-[2px]"
      >
        Chuyển thẳng tới Thực đơn
      </a>

      <Tet2027TopRibbon />
      <Header onNavigateMenu={onNavigateMenu} />

      <main className="flex-1">
        <HeroSection />
        <Tet2027CountdownStrip />
        <Tet2027ShowcaseStrip />
        <TetSectionDivider enabled={tetEnabled} />
        <SignatureShowcase
          products={products}
          loading={loading}
          onSelectProduct={setSelectedProduct}
        />
        <TetSectionDivider enabled={tetEnabled} />
        <ProductShowcase
          featuredProduct={products.find((p) => p.isFeatured) ?? products[0] ?? null}
          onNavigateMenu={onNavigateMenu}
        />
        <TetSectionDivider enabled={tetEnabled} />
        <PreOrderAndVisitFooter />
      </main>

      <FloatingSectionDotsAndDock />

      <ProductDetailModal
        product={selectedProduct}
        onClose={() => setSelectedProduct(null)}
      />
    </div>
  );
}

function AppRouter() {
  const { refreshSettings } = useSiteSettings();
  const refreshRef = useRef(refreshSettings);
  refreshRef.current = refreshSettings;

  const [pathname, setPathname] = useState<string>(() =>
    typeof window !== 'undefined' ? window.location.pathname : '/',
  );
  const [completedOrder, setCompletedOrder] =
    useState<CompletedOrderModalData | null>(null);

  useEffect(() => {
    const handlePopState = () => {
      const nextPath = window.location.pathname;
      setPathname(nextPath);
      if (!isAdminRoutePath(nextPath)) {
        void refreshRef.current();
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const handleNavigateHome = useCallback(() => {
    window.history.pushState({}, '', '/');
    setPathname('/');
    void refreshRef.current();
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const handleNavigateMenu = useCallback(() => {
    window.history.pushState({}, '', '/menu');
    setPathname('/menu');
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  if (isAdminRoutePath(pathname)) {
    return <AdminApp onNavigateHome={handleNavigateHome} />;
  }

  return (
    <>
      {isMenuRoutePath(pathname) ? (
        <TetMenuDemoPage onNavigateHome={handleNavigateHome} />
      ) : (
        <StorefrontView onNavigateMenu={handleNavigateMenu} />
      )}

      <CartFlyLayer />
      <CartDrawer onOrderCompleted={setCompletedOrder} />
      <OrderSuccessModal
        data={completedOrder}
        onClose={() => setCompletedOrder(null)}
      />
    </>
  );
}

export default function App() {
  return (
    <SiteSettingsProvider>
      <CartProvider>
        <AppRouter />
      </CartProvider>
    </SiteSettingsProvider>
  );
}
