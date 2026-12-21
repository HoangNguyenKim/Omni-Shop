import { useCallback, useEffect, useRef, useState } from 'react';
import { AdminApp } from './admin/AdminApp';
import { BakeScheduleSection } from './components/BakeScheduleSection';
import {
  CartDrawer,
  type CompletedOrderModalData,
} from './components/CartDrawer';
import { CartFlyLayer } from './components/CartFlyLayer';
import { CookingAndFaqSection } from './components/CookingAndFaqSection';
import { FloatingSectionDotsAndDock } from './components/FloatingSectionDotsAndDock';
import { Header } from './components/Header';
import { HeroSection } from './components/HeroSection';
import { OrderSuccessModal } from './components/OrderSuccessModal';
import { PreOrderAndVisitFooter } from './components/PreOrderAndVisitFooter';
import { ProductDetailModal } from './components/ProductDetailModal';
import { ProductShowcase } from './components/ProductShowcase';
import { SignatureShowcase } from './components/SignatureShowcase';
import { StatStripAndStory } from './components/StatStripAndStory';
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
import { fetchCategories, fetchProducts } from './services/api';
import type { Category, Product } from './types/shop';

function isAdminRoutePath(pathname: string): boolean {
  const normalized = pathname.replace(/\/+$/, '') || '/';
  return (
    normalized === '/admin' ||
    normalized.startsWith('/admin/') ||
    normalized === '/quan-tri' ||
    normalized.startsWith('/quan-tri/')
  );
}

function StorefrontView() {
  const { settings } = useSiteSettings();
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [usingFallback, setUsingFallback] = useState(false);

  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [completedOrder, setCompletedOrder] =
    useState<CompletedOrderModalData | null>(null);
  const tetEnabled = settings.tetThemeEnabled;

  useEffect(() => {
    let active = true;
    Promise.all([fetchCategories(), fetchProducts(null)])
      .then(([catRes, prodRes]) => {
        if (!active) return;
        setCategories(catRes.data);
        setProducts(prodRes.data);
        setUsingFallback(catRes.fromFallback || prodRes.fromFallback);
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
      <Header />

      <main className="flex-1">
        <HeroSection />
        <Tet2027CountdownStrip />
        <Tet2027ShowcaseStrip />
        <StatStripAndStory />
        <TetSectionDivider enabled={tetEnabled} />
        <SignatureShowcase
          products={products}
          loading={loading}
          onSelectProduct={setSelectedProduct}
        />
        <TetSectionDivider enabled={tetEnabled} />
        <BakeScheduleSection />
        <ProductShowcase
          categories={categories}
          products={products}
          usingFallback={usingFallback}
          onSelectProduct={setSelectedProduct}
        />
        <TetSectionDivider enabled={tetEnabled} />
        <CookingAndFaqSection />
        <PreOrderAndVisitFooter />
      </main>

      <CartFlyLayer />
      <FloatingSectionDotsAndDock />

      <ProductDetailModal
        product={selectedProduct}
        onClose={() => setSelectedProduct(null)}
      />

      <CartDrawer onOrderCompleted={setCompletedOrder} />

      <OrderSuccessModal
        data={completedOrder}
        onClose={() => setCompletedOrder(null)}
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

  if (isAdminRoutePath(pathname)) {
    return <AdminApp onNavigateHome={handleNavigateHome} />;
  }

  return <StorefrontView />;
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
