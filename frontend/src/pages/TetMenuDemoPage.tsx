import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowDownWideNarrow,
  ArrowUpNarrowWide,
  Check,
  ChevronDown,
  RotateCcw,
  Search,
  ShoppingBag,
  SlidersHorizontal,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  formatPriceDigits,
  parsePriceDigits,
} from '../admin/adminUtils';
import { TetHeaderDecorSvg } from '../components/Tet2027Theme';
import { TetMenuItemModal } from '../components/TetMenuItemModal';
import { useCart, type CartActionResult } from '../context/CartContext';
import { useSiteSettings } from '../context/SiteSettingsContext';
import {
  TET_MENU_CATEGORIES,
  TET_MENU_MOCK_ITEMS,
  type TetMenuCategoryId,
  type TetMenuItem,
  type TetMenuVariant,
} from '../data/tetMenuMockData';
import type { Product } from '../types/shop';
import { formatVND } from '../utils/format';

interface TetMenuDemoPageProps {
  onNavigateHome: () => void;
}

type SortOrder = 'default' | 'asc' | 'desc';

const ITEMS_PER_PAGE = 12;
const SETTLE_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

function mapTetItemToProduct(
  item: TetMenuItem,
  variant: TetMenuVariant,
): Product {
  const idx = TET_MENU_MOCK_ITEMS.findIndex((x) => x.id === item.id);
  const categoryNumericId =
    item.categoryId === 'gio-cha' ? 1 : item.categoryId === 'nem-tuoi' ? 2 : 3;
  return {
    id: 10000 + (idx >= 0 ? idx + 1 : 99),
    categoryId: categoryNumericId,
    name: item.name,
    slug: item.id,
    description: item.fullDesc,
    ingredients: item.ingredients,
    cookingGuide: item.servingNote,
    badgeText: item.tetBadge ?? null,
    weightOrUnit: variant.label,
    price: variant.price,
    imageUrl: item.imageUrl,
    isAvailable: item.inStock && variant.inStock,
    isFeatured: false,
  };
}

export function TetMenuDemoPage({ onNavigateHome }: TetMenuDemoPageProps) {
  const { settings } = useSiteSettings();
  const { totalQuantity, openDrawer, addItem, cartButtonRef, cartBumpKey } =
    useCart();
  const menuHeadingRef = useRef<HTMLDivElement | null>(null);

  const [selectedCategory, setSelectedCategory] = useState<
    'all' | TetMenuCategoryId
  >('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [sortOrder, setSortOrder] = useState<SortOrder>('default');
  const [onlyInStock, setOnlyInStock] = useState(false);

  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [categoryMenuOpen, setCategoryMenuOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [hideCategoryBar, setHideCategoryBar] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const categoryMenuRef = useRef<HTMLDivElement | null>(null);
  const lastScrollYRef = useRef(0);
  const lastTouchYRef = useRef<number | null>(null);
  const catHideTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (advancedOpen) {
      setHideCategoryBar(false);
      return;
    }

    lastScrollYRef.current = window.scrollY;
    const handleScroll = () => {
      const currentY = Math.max(0, window.scrollY);
      const delta = currentY - lastScrollYRef.current;

      if (delta > 8 && currentY > 40) {
        setHideCategoryBar(true);
        lastScrollYRef.current = currentY;
      } else if (delta < -8) {
        setHideCategoryBar(false);
        lastScrollYRef.current = currentY;
      }
    };

    // Cho phép kéo nhẹ bánh xe lên hoặc vuốt xuống ở đầu trang để hiện lại thanh danh mục ngay cả khi danh mục chỉ có ít món
    const handleWheel = (e: WheelEvent) => {
      if (e.deltaY < -6) {
        setHideCategoryBar(false);
      } else if (e.deltaY > 12 && window.scrollY > 36) {
        setHideCategoryBar(true);
      }
    };

    const handleTouchStart = (e: TouchEvent) => {
      lastTouchYRef.current = e.touches[0]?.clientY ?? null;
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (lastTouchYRef.current === null) return;
      const currentTouchY = e.touches[0]?.clientY ?? lastTouchYRef.current;
      const touchDelta = currentTouchY - lastTouchYRef.current;
      if (touchDelta > 16) {
        setHideCategoryBar(false);
        lastTouchYRef.current = currentTouchY;
      } else if (touchDelta < -16 && window.scrollY > 24) {
        setHideCategoryBar(true);
        lastTouchYRef.current = currentTouchY;
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('wheel', handleWheel, { passive: true });
    window.addEventListener('touchstart', handleTouchStart, { passive: true });
    window.addEventListener('touchmove', handleTouchMove, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('wheel', handleWheel);
      window.removeEventListener('touchstart', handleTouchStart);
      window.removeEventListener('touchmove', handleTouchMove);
    };
  }, [advancedOpen]);

  useEffect(() => {
    return () => {
      if (catHideTimerRef.current !== null) {
        window.clearTimeout(catHideTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!categoryMenuOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (
        categoryMenuRef.current &&
        !categoryMenuRef.current.contains(e.target as Node)
      ) {
        setCategoryMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [categoryMenuOpen]);

  const [activeItem, setActiveItem] = useState<TetMenuItem | null>(null);
  const [logoLoadFailed, setLogoLoadFailed] = useState(false);

  useEffect(() => {
    setLogoLoadFailed(false);
  }, [settings.logoUrl]);

  // Reset về trang 1 khi đổi điều kiện lọc
  useEffect(() => {
    setCurrentPage(1);
  }, [selectedCategory, searchQuery, minPrice, maxPrice, sortOrder, onlyInStock]);

  const minPriceValue = minPrice.trim() ? parsePriceDigits(minPrice) : null;
  const maxPriceValue = maxPrice.trim() ? parsePriceDigits(maxPrice) : null;

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const list = TET_MENU_MOCK_ITEMS.filter((item) => {
      if (selectedCategory !== 'all' && item.categoryId !== selectedCategory) {
        return false;
      }
      if (onlyInStock && !item.inStock) {
        return false;
      }
      const basePrice = item.variants[0]?.price ?? 0;
      if (minPriceValue !== null && basePrice < minPriceValue) {
        return false;
      }
      if (maxPriceValue !== null && basePrice > maxPriceValue) {
        return false;
      }
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.shortDesc.toLowerCase().includes(q) ||
        item.categoryLabel.toLowerCase().includes(q) ||
        (item.tetBadge ?? '').toLowerCase().includes(q)
      );
    });

    if (sortOrder === 'asc') {
      return [...list].sort(
        (a, b) => (a.variants[0]?.price ?? 0) - (b.variants[0]?.price ?? 0),
      );
    }
    if (sortOrder === 'desc') {
      return [...list].sort(
        (a, b) => (b.variants[0]?.price ?? 0) - (a.variants[0]?.price ?? 0),
      );
    }
    return list;
  }, [
    selectedCategory,
    searchQuery,
    minPriceValue,
    maxPriceValue,
    sortOrder,
    onlyInStock,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / ITEMS_PER_PAGE));
  const paginatedItems = useMemo(() => {
    const start = (currentPage - 1) * ITEMS_PER_PAGE;
    return filteredItems.slice(start, start + ITEMS_PER_PAGE);
  }, [filteredItems, currentPage]);

  const handleAddToCart = (
    item: TetMenuItem,
    variant: TetMenuVariant,
    quantity: number,
    note: string,
    sourceEl?: HTMLElement | null,
  ): CartActionResult => {
    const mappedProduct = mapTetItemToProduct(item, variant);
    return addItem(mappedProduct, quantity, sourceEl, {
      variantId: variant.id,
      variantLabel: variant.label,
      itemNote: note,
    });
  };

  const handleResetFilters = () => {
    setSelectedCategory('all');
    setSearchQuery('');
    setMinPrice('');
    setMaxPrice('');
    setSortOrder('default');
    setOnlyInStock(false);
    setCurrentPage(1);
  };

  const handleSelectCategory = (catId: 'all' | TetMenuCategoryId) => {
    setSelectedCategory(catId);
    setHideCategoryBar(false);
    if (catHideTimerRef.current !== null) {
      window.clearTimeout(catHideTimerRef.current);
      catHideTimerRef.current = null;
    }
    menuHeadingRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    if (!advancedOpen) {
      catHideTimerRef.current = window.setTimeout(() => {
        catHideTimerRef.current = null;
        setHideCategoryBar(true);
      }, 320);
    }
  };

  const hasActiveFilter =
    selectedCategory !== 'all' ||
    searchQuery.trim() !== '' ||
    minPrice.trim() !== '' ||
    maxPrice.trim() !== '' ||
    sortOrder !== 'default' ||
    onlyInStock;

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F5F0] text-[#222423]">
      {/* TẦNG 1: Thanh Nav đỏ son Tết 2027 đồng bộ 100% Header trang chủ + Tìm kiếm & Lọc chuẩn Vy Food */}
      <header
        className="sticky top-0 z-30"
        onMouseEnter={() => {
          if (catHideTimerRef.current === null) {
            setHideCategoryBar(false);
          }
        }}
      >
        <div className="relative z-30 bg-gradient-to-r from-[#7B1111] via-[#9E1B1B] to-[#7B1111] border-b-2 border-[#E5B84B]/70 shadow-sm">
          <div className="absolute inset-0 overflow-hidden pointer-events-none">
            <TetHeaderDecorSvg />
          </div>

          <div className="relative z-10 wrap h-[70px] md:h-[78px] flex items-center justify-between gap-2.5 sm:gap-4">
            {/* Trái: Logo + Tên thương hiệu (bấm vào logo để về trang chủ) */}
            {!mobileSearchOpen && (
              <a
                href="/"
                onClick={(e) => {
                  if (
                    e.metaKey ||
                    e.ctrlKey ||
                    e.shiftKey ||
                    e.altKey ||
                    e.button !== 0
                  ) {
                    return;
                  }
                  e.preventDefault();
                  onNavigateHome();
                }}
                aria-label={`${settings.brandName} — Quay về trang chủ`}
                className="inline-flex items-center gap-2 sm:gap-3 min-w-0 shrink-0 no-underline group text-[#FFF9EC]"
              >
                {settings.logoUrl.trim() && !logoLoadFailed ? (
                  <img
                    src={settings.logoUrl}
                    alt={settings.brandName}
                    onError={() => setLogoLoadFailed(true)}
                    className="w-9 h-9 md:w-10 md:h-10 rounded-full object-contain bg-[#FFF9EC] p-0.5 ring-2 ring-[#F4CE6A]/85 shadow-xs shrink-0 transition-transform duration-200 group-hover:scale-105"
                  />
                ) : (
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 48 40"
                    className="w-9 h-8 text-[#F4CE6A] shrink-0 transition-transform duration-200 group-hover:scale-105"
                    fill="none"
                  >
                    <ellipse
                      cx="22"
                      cy="24"
                      rx="17"
                      ry="10"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      fill="#7B1111"
                    />
                    <path
                      d="M14 14.8C13 20 13 28 14 33.2M22 14C21.5 20 21.5 28 22 34M30 14.8C31 20 31 28 30 33.2"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                    />
                    <circle cx="10" cy="24" r="2.2" fill="#F4CE6A" />
                  </svg>
                )}

                <div className="min-w-0 leading-tight">
                  <span className="block font-serif text-[16px] sm:text-[19px] md:text-[21px] font-semibold tracking-[-0.02em] text-[#FFF9EC] truncate">
                    {settings.brandName}
                  </span>
                  <span className="hidden min-[380px]:block text-[9.5px] sm:text-[10.5px] uppercase tracking-[0.1em] sm:tracking-[0.14em] font-medium mt-0.5 text-[#F4CE6A] truncate max-w-[165px] sm:max-w-[250px]">
                    {settings.brandSubtitle.trim() || 'GIÒ CHẢ & NEM TÔM TƯƠI'}
                  </span>
                </div>
              </a>
            )}

            {/* Giữa: Thanh tìm kiếm bo tròn + nút Lọc đỏ nhúng bên trong chuẩn Vy Food */}
            <div
              className={`${
                mobileSearchOpen ? 'flex flex-1' : 'hidden sm:flex flex-1'
              } max-w-[520px] mx-auto`}
            >
              <div className="relative flex items-center w-full h-[42px] rounded-full bg-[#FFFDF8]/95 border border-[#F4CE6A]/65 focus-within:bg-[#FFFFFF] focus-within:border-[#F4CE6A] shadow-2xs transition-colors pl-4 pr-1.5">
                <Search className="w-4 h-4 text-[#6E716D] shrink-0 mr-2.5" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Tìm kiếm món ăn..."
                  aria-label="Tìm kiếm món ăn trong thực đơn"
                  className="flex-1 min-w-0 h-full bg-transparent border-0 outline-none text-[14px] text-[#222423] placeholder:text-[#6E716D]"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Xóa từ khóa"
                    className="w-6 h-6 mr-1 rounded-full hover:bg-[#EFECE4] flex items-center justify-center text-[#6E716D] border-0 bg-transparent cursor-pointer shrink-0"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setAdvancedOpen((prev) => !prev)}
                  aria-expanded={advancedOpen}
                  className={`h-[32px] px-3.5 rounded-full text-[13px] font-semibold inline-flex items-center gap-1.5 border-0 cursor-pointer shrink-0 transition-colors ${
                    advancedOpen || hasActiveFilter
                      ? 'bg-[#7D1313] text-[#FFF9EC]'
                      : 'bg-[#9E1B1B] hover:bg-[#7D1313] text-[#FFF9EC]'
                  }`}
                >
                  <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
                  <span>Lọc</span>
                </button>
              </div>
            </div>

            {/* Phải: Nút mở/đóng tìm kiếm Mobile + Nút Giỏ tạm vàng đồng chuẩn Header Tết */}
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setMobileSearchOpen((prev) => !prev)}
                aria-label={mobileSearchOpen ? 'Đóng tìm kiếm' : 'Mở tìm kiếm'}
                className="sm:hidden w-10 h-10 rounded-[4px] border border-[#F4CE6A]/65 bg-[#5E0B0B]/70 text-[#FFF9EC] flex items-center justify-center cursor-pointer"
              >
                {mobileSearchOpen ? (
                  <X className="w-4.5 h-4.5" />
                ) : (
                  <Search className="w-4.5 h-4.5" />
                )}
              </button>

              {!mobileSearchOpen && (
                <motion.button
                  ref={cartButtonRef}
                  key={cartBumpKey}
                  type="button"
                  onClick={openDrawer}
                  initial={cartBumpKey > 0 ? { scale: 1 } : false}
                  animate={
                    cartBumpKey > 0
                      ? { scale: [1, 1.09, 0.97, 1] }
                      : undefined
                  }
                  transition={{ duration: 0.34 }}
                  aria-label={`Mở giỏ hàng, hiện có ${totalQuantity} phần`}
                  className="btn-step inline-flex items-center gap-1.5 sm:gap-2.5 h-10 sm:h-11 px-3 sm:px-4 md:px-5 rounded-[3px] bg-[#F4CE6A] hover:bg-[#FFE08A] text-[#7B1111] border border-[#FFF4D2]/70 shadow-xs text-[13.5px] sm:text-[14px] font-semibold whitespace-nowrap cursor-pointer"
                >
                  <ShoppingBag
                    className="w-4 h-4 text-[#7B1111] shrink-0"
                    strokeWidth={2}
                  />
                  <span className="hidden min-[420px]:inline">Giỏ Hàng</span>
                  <span className="min-[420px]:hidden">Giỏ</span>
                  <span className="price-num inline-flex items-center justify-center min-w-[21px] h-[21px] px-1.5 rounded-full bg-[#9E1B1B] text-[#FFF9EC] text-[12px] font-bold">
                    {totalQuantity}
                  </span>
                </motion.button>
              )}
            </div>
          </div>
        </div>

        {/* TẦNG 2: Thanh danh mục tự trượt ẩn mượt khi cuộn xuống (chuẩn UX Vy Food, pure GPU transform không giật layout) */}
        <div
          className={`absolute left-0 right-0 top-full z-20 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            hideCategoryBar && !advancedOpen
              ? '-translate-y-full pointer-events-none'
              : 'translate-y-0'
          }`}
        >
          <nav
            aria-label="Danh mục thực đơn Tết"
            className="bg-[#FDF7EC]/98 backdrop-blur-xs border-b border-[#D4A024]/40 shadow-[0_4px_12px_-6px_rgba(123,17,17,0.16)]"
          >
          <div className="wrap">
            <ul className="list-none m-0 p-0 flex items-center justify-between sm:justify-center gap-0.5 sm:gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <li>
                <button
                  type="button"
                  onClick={() => handleSelectCategory('all')}
                  aria-current={selectedCategory === 'all' ? 'page' : undefined}
                  className={`relative h-[44px] px-2.5 sm:px-5 bg-transparent border-0 text-[13px] sm:text-[14px] uppercase tracking-[0.03em] whitespace-nowrap cursor-pointer transition-colors ${
                    selectedCategory === 'all'
                      ? 'font-bold text-[#9E1B1B]'
                      : 'font-medium text-[#5A2A22] hover:text-[#9E1B1B]'
                  }`}
                >
                  <span>Tất cả</span>
                  <span
                    aria-hidden="true"
                    className={`absolute left-2 right-2 sm:left-3 sm:right-3 bottom-0 h-[2.5px] rounded-full bg-gradient-to-r from-[#9E1B1B] via-[#D4A024] to-[#9E1B1B] transition-transform duration-200 origin-center ${
                      selectedCategory === 'all' ? 'scale-x-100' : 'scale-x-0'
                    }`}
                  />
                </button>
              </li>

              {TET_MENU_CATEGORIES.map((cat) => {
                const active = selectedCategory === cat.id;
                return (
                  <li key={cat.id}>
                    <button
                      type="button"
                      onClick={() => handleSelectCategory(cat.id)}
                      aria-current={active ? 'page' : undefined}
                      className={`relative h-[44px] px-2.5 sm:px-5 bg-transparent border-0 text-[13px] sm:text-[14px] uppercase tracking-[0.03em] whitespace-nowrap cursor-pointer transition-colors ${
                        active
                          ? 'font-bold text-[#9E1B1B]'
                          : 'font-medium text-[#5A2A22] hover:text-[#9E1B1B]'
                      }`}
                    >
                      <span>{cat.label}</span>
                      <span
                        aria-hidden="true"
                        className={`absolute left-2 right-2 sm:left-3 sm:right-3 bottom-0 h-[2.5px] rounded-full bg-gradient-to-r from-[#9E1B1B] via-[#D4A024] to-[#9E1B1B] transition-transform duration-200 origin-center ${
                          active ? 'scale-x-100' : 'scale-x-0'
                        }`}
                      />
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </nav>

        {/* THANH LỌC NÂNG CAO TRƯỢT XUỐNG ĐỒNG BỘ TÔNG TẾT (kem vàng ấm · dropdown đỏ-vàng không bị xanh mặc định) */}
        <AnimatePresence initial={false}>
          {advancedOpen && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2, ease: SETTLE_EASE }}
              className="relative z-20 bg-[#FBF3E4] border-b border-[#D4A024]/45 shadow-[0_10px_24px_-14px_rgba(123,17,17,0.22)]"
            >
              <div className="wrap py-3 flex flex-wrap items-center justify-between gap-3 text-[13.5px]">
                {/* Dropdown Phân loại tự thiết kế đồng bộ đỏ son - vàng đồng */}
                <div className="flex items-center gap-2">
                  <span className="text-[#5A2A22] font-semibold whitespace-nowrap">
                    Phân loại
                  </span>
                  <div ref={categoryMenuRef} className="relative">
                    <button
                      type="button"
                      onClick={() => setCategoryMenuOpen((prev) => !prev)}
                      aria-haspopup="listbox"
                      aria-expanded={categoryMenuOpen}
                      className={`h-9 min-w-[132px] px-3 rounded-[6px] bg-[#FFFDF8] border text-[13.5px] font-medium text-[#2B1814] inline-flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                        categoryMenuOpen
                          ? 'border-[#9E1B1B] ring-2 ring-[#9E1B1B]/15'
                          : 'border-[#D4A024]/55 hover:border-[#9E1B1B]'
                      }`}
                    >
                      <span>
                        {selectedCategory === 'all'
                          ? 'Tất cả'
                          : (TET_MENU_CATEGORIES.find(
                              (c) => c.id === selectedCategory,
                            )?.label ?? 'Tất cả')}
                      </span>
                      <ChevronDown
                        className={`w-4 h-4 text-[#9E1B1B] transition-transform duration-200 ${
                          categoryMenuOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>

                    <AnimatePresence>
                      {categoryMenuOpen && (
                        <motion.ul
                          role="listbox"
                          initial={{ opacity: 0, y: 4, scale: 0.98 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, y: 4, scale: 0.98 }}
                          transition={{ duration: 0.14 }}
                          className="list-none m-0 p-1.5 absolute left-0 mt-1.5 w-[170px] rounded-[8px] bg-[#FFFDF8] border border-[#D4A024]/60 shadow-xl z-50 space-y-0.5"
                        >
                          {[
                            { id: 'all' as const, label: 'Tất cả' },
                            ...TET_MENU_CATEGORIES,
                          ].map((opt) => {
                            const isSelected = selectedCategory === opt.id;
                            return (
                              <li key={opt.id}>
                                <button
                                  type="button"
                                  role="option"
                                  aria-selected={isSelected}
                                  onClick={() => {
                                    setSelectedCategory(opt.id);
                                    setCategoryMenuOpen(false);
                                  }}
                                  className={`w-full px-2.5 py-2 rounded-[5px] text-left text-[13px] flex items-center justify-between gap-2 border-0 cursor-pointer transition-colors ${
                                    isSelected
                                      ? 'bg-[#9E1B1B] text-[#FFF9EC] font-semibold'
                                      : 'bg-transparent text-[#2B1814] hover:bg-[#9E1B1B]/10 hover:text-[#9E1B1B] font-medium'
                                  }`}
                                >
                                  <span>{opt.label}</span>
                                  {isSelected && (
                                    <Check className="w-3.5 h-3.5 text-[#F4CE6A] shrink-0" />
                                  )}
                                </button>
                              </li>
                            );
                          })}
                        </motion.ul>
                      )}
                    </AnimatePresence>
                  </div>
                </div>

                {/* Khoảng giá từ - đến có tự động chấm hàng nghìn + đơn vị VND */}
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[#5A2A22] font-semibold">Giá từ</span>
                  <div className="relative">
                    <input
                      type="text"
                      inputMode="numeric"
                      value={minPrice}
                      onChange={(e) =>
                        setMinPrice(formatPriceDigits(e.target.value))
                      }
                      placeholder="100.000"
                      aria-label="Giá tối thiểu (VND)"
                      className="w-[136px] sm:w-[150px] h-9 pl-2.5 pr-11 rounded-[6px] bg-[#FFFDF8] border border-[#D4A024]/55 text-[#2B1814] placeholder:text-[#8C6D63] text-[13.5px] font-medium price-num outline-none focus:border-[#9E1B1B] transition-colors"
                    />
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] font-bold tracking-wide text-[#9E1B1B]/80"
                    >
                      VND
                    </span>
                  </div>
                  <span className="text-[#5A2A22] font-medium">đến</span>
                  <div className="relative">
                    <input
                      type="text"
                      inputMode="numeric"
                      value={maxPrice}
                      onChange={(e) =>
                        setMaxPrice(formatPriceDigits(e.target.value))
                      }
                      placeholder="500.000"
                      aria-label="Giá tối đa (VND)"
                      className="w-[136px] sm:w-[150px] h-9 pl-2.5 pr-11 rounded-[6px] bg-[#FFFDF8] border border-[#D4A024]/55 text-[#2B1814] placeholder:text-[#8C6D63] text-[13.5px] font-medium price-num outline-none focus:border-[#9E1B1B] transition-colors"
                    />
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] font-bold tracking-wide text-[#9E1B1B]/80"
                    >
                      VND
                    </span>
                  </div>
                </div>

                {/* Chỉ còn hàng + Cụm 4 nút điều khiển đồng bộ đỏ son - vàng đồng */}
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    aria-pressed={onlyInStock}
                    onClick={() => setOnlyInStock((prev) => !prev)}
                    className={`h-9 px-3.5 rounded-[6px] text-[12.5px] font-semibold border cursor-pointer transition-colors ${
                      onlyInStock
                        ? 'bg-[#9E1B1B] border-[#E5B84B]/70 text-[#FFF9EC]'
                        : 'bg-[#FFFDF8] border-[#D4A024]/55 text-[#5A2A22] hover:border-[#9E1B1B] hover:text-[#9E1B1B]'
                    }`}
                  >
                    Còn hàng
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setSortOrder((prev) => (prev === 'asc' ? 'default' : 'asc'))
                    }
                    title="Sắp xếp giá tăng dần"
                    aria-label="Sắp xếp giá tăng dần"
                    aria-pressed={sortOrder === 'asc'}
                    className={`w-9 h-9 rounded-[6px] border flex items-center justify-center cursor-pointer transition-colors ${
                      sortOrder === 'asc'
                        ? 'bg-[#9E1B1B] border-[#E5B84B]/70 text-[#FFF9EC]'
                        : 'bg-[#FFFDF8] border-[#D4A024]/55 text-[#5A2A22] hover:bg-[#9E1B1B] hover:border-[#9E1B1B] hover:text-[#FFF9EC]'
                    }`}
                  >
                    <ArrowUpNarrowWide className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setSortOrder((prev) =>
                        prev === 'desc' ? 'default' : 'desc',
                      )
                    }
                    title="Sắp xếp giá giảm dần"
                    aria-label="Sắp xếp giá giảm dần"
                    aria-pressed={sortOrder === 'desc'}
                    className={`w-9 h-9 rounded-[6px] border flex items-center justify-center cursor-pointer transition-colors ${
                      sortOrder === 'desc'
                        ? 'bg-[#9E1B1B] border-[#E5B84B]/70 text-[#FFF9EC]'
                        : 'bg-[#FFFDF8] border-[#D4A024]/55 text-[#5A2A22] hover:bg-[#9E1B1B] hover:border-[#9E1B1B] hover:text-[#FFF9EC]'
                    }`}
                  >
                    <ArrowDownWideNarrow className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={handleResetFilters}
                    title="Đặt lại bộ lọc"
                    aria-label="Đặt lại bộ lọc"
                    className="w-9 h-9 rounded-[6px] bg-[#FFFDF8] border border-[#D4A024]/55 text-[#5A2A22] hover:bg-[#9E1B1B] hover:border-[#9E1B1B] hover:text-[#FFF9EC] flex items-center justify-center cursor-pointer transition-colors"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setCategoryMenuOpen(false);
                      setAdvancedOpen(false);
                    }}
                    title="Đóng thanh lọc"
                    aria-label="Đóng thanh lọc"
                    className="w-9 h-9 rounded-[6px] bg-[#FFFDF8] border border-[#D4A024]/55 text-[#5A2A22] hover:bg-[#7B1111] hover:border-[#7B1111] hover:text-[#FFF9EC] flex items-center justify-center cursor-pointer transition-colors"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        </div>
      </header>

      {/* PHẦN 1: LƯỚI MENU CHUẨN VY FOOD + DESIGN SYSTEM GIẤY DÓ / TẾT TIẾT CHẾ */}
      <main className="flex-1 pt-[62px] sm:pt-[68px] pb-8 sm:pb-10">
        <div ref={menuHeadingRef} className="wrap space-y-5 scroll-mt-[126px]">
          <h1 className="sr-only">Thực đơn đặc sản Tết 2027</h1>

          {/* Empty state chuẩn Vy Food (.no-result) */}
          {filteredItems.length === 0 ? (
            <div className="bg-[#FFFFFF] border border-[#222423]/10 rounded-[8px] py-14 px-6 text-center space-y-3 shadow-2xs">
              <div className="w-14 h-14 rounded-full bg-[#9E1B1B]/8 border border-[#D4A024]/35 text-[#9E1B1B] flex items-center justify-center mx-auto">
                <UtensilsCrossed className="w-6 h-6" />
              </div>
              <h2 className="m-0 font-serif text-[21px] font-semibold text-[#222423]">
                Không tìm thấy món ăn phù hợp
              </h2>
              <p className="m-0 text-[14px] text-[#6E716D] max-w-[44ch] mx-auto">
                {searchQuery.trim()
                  ? `Không có đặc sản nào khớp với từ khóa "${searchQuery.trim()}". Thử tìm "giò", "nem" hoặc mở lại toàn bộ thực đơn.`
                  : 'Không có món ăn nào khớp với khoảng giá hoặc danh mục bạn đang lọc.'}
              </p>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="btn-step h-10 px-6 rounded-full bg-[#9E1B1B] hover:bg-[#7D1313] text-[#FFF9EC] text-[13.5px] font-semibold border border-[#E5B84B]/55 cursor-pointer"
                >
                  Xem lại tất cả món
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Lưới 4 cột Desktop / 3 cột Tablet / 1 cột thẻ ngang Mobile chuẩn Vy Food */}
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5">
                {paginatedItems.map((item, idx) => {
                  const defaultVariant = item.variants[0];
                  return (
                    <motion.article
                      key={item.id}
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{
                        duration: 0.28,
                        delay: Math.min(idx * 0.035, 0.22),
                        ease: SETTLE_EASE,
                      }}
                      onClick={() => setActiveItem(item)}
                      className={`card-lift group cursor-pointer bg-[#FFFFFF] rounded-[7px] border overflow-hidden flex flex-row sm:flex-col justify-between transition-all ${
                        item.inStock
                          ? 'border-[#222423]/10 hover:border-[#9E1B1B]/45'
                          : 'border-[#222423]/10 bg-[#FAF9F5]'
                      }`}
                    >
                      {/* Ảnh món (.card-header): 42% trái trên Mobile, 16:10 trên Desktop */}
                      <div className="relative w-[42%] min-h-[128px] sm:w-full sm:h-[166px] bg-[#EFECE4] overflow-hidden shrink-0">
                        <img
                          src={item.imageUrl}
                          alt={item.name}
                          loading="lazy"
                          decoding="async"
                          className={`photo-zoom w-full h-full object-cover block ${
                            !item.inStock ? 'opacity-65 grayscale-[35%]' : ''
                          }`}
                        />

                        {/* Badge Tết góc trên-phải bo giọt nước chuẩn Vy Food (.card-header strong) */}
                        {(item.tetBadge || !item.inStock) && (
                          <span
                            className={`absolute top-2 right-2 px-2.5 py-0.5 rounded-[20px_20px_20px_0px] text-[11.5px] font-semibold shadow-2xs ${
                              !item.inStock
                                ? 'bg-[#3A3D3B] text-[#FAF9F5]'
                                : 'bg-[#9E1B1B] text-[#FFF8E7] border border-[#E5B84B]/80'
                            }`}
                          >
                            {!item.inStock ? 'Tạm hết' : item.tetBadge}
                          </span>
                        )}
                      </div>

                      {/* Thân thẻ: Căn trái trên Mobile, Căn giữa chuẩn Vy Food trên Desktop */}
                      <div className="p-3.5 sm:p-4 flex-1 flex flex-col justify-between sm:items-center sm:text-center min-w-0 gap-2">
                        <div className="space-y-1 w-full">
                          <h2 className="m-0 font-serif text-[16px] sm:text-[16.5px] font-semibold leading-[1.3] text-[#222423] group-hover:text-[#9E1B1B] transition-colors line-clamp-2">
                            {item.name}
                          </h2>

                          <p className="m-0 text-[13px] text-[#555854] flex items-center sm:justify-center gap-1.5 flex-wrap">
                            <span>{defaultVariant.label}</span>
                            <span aria-hidden="true">·</span>
                            <span
                              className={
                                item.inStock
                                  ? 'text-[#283E30] font-semibold'
                                  : 'text-[#9E1B1B] font-semibold'
                              }
                            >
                              {item.inStock ? 'Còn hàng' : 'Hết mẻ'}
                            </span>
                          </p>
                        </div>

                        {/* Giá + Nút pill ĐẶT MÓN chuẩn Vy Food (.product-price + .card-button) */}
                        <div className="w-full space-y-2 pt-1">
                          <p className="m-0 price-num font-serif text-[16px] sm:text-[17px] font-bold text-[#9E1B1B]">
                            {formatVND(defaultVariant.price)}
                          </p>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setActiveItem(item);
                            }}
                            className={`btn-step w-full sm:w-[90%] mx-auto h-[38px] rounded-full text-[13px] uppercase tracking-[0.03em] font-semibold inline-flex items-center justify-center gap-1.5 border cursor-pointer transition-colors ${
                              !item.inStock
                                ? 'bg-[#EAE7DF] hover:bg-[#DFDBD1] border-[#222423]/18 text-[#3A3D3B]'
                                : 'bg-[#9E1B1B] hover:bg-[#7D1313] border-[#E5B84B]/55 text-[#FFF9EC]'
                            }`}
                          >
                            <ShoppingBag className="w-3.5 h-3.5 shrink-0" />
                            <span>
                              {item.inStock ? 'Đặt món' : 'Xem chi tiết'}
                            </span>
                          </button>
                        </div>
                      </div>
                    </motion.article>
                  );
                })}
              </div>

              {/* Phân trang tròn chuẩn Vy Food (.page-nav) */}
              {totalPages > 1 && (
                <nav
                  aria-label="Phân trang thực đơn"
                  className="pt-3 flex items-center justify-center gap-2.5"
                >
                  {Array.from({ length: totalPages }, (_, i) => i + 1).map(
                    (page) => {
                      const isCurrent = page === currentPage;
                      return (
                        <button
                          key={page}
                          type="button"
                          onClick={() => {
                            setCurrentPage(page);
                            menuHeadingRef.current?.scrollIntoView({
                              behavior: 'smooth',
                              block: 'start',
                            });
                          }}
                          aria-current={isCurrent ? 'page' : undefined}
                          className={`price-num w-8 h-8 rounded-full text-[13.5px] font-semibold border-2 flex items-center justify-center cursor-pointer transition-colors ${
                            isCurrent
                              ? 'bg-[#9E1B1B] border-[#9E1B1B] text-[#FFF9EC]'
                              : 'bg-transparent border-[#222423]/75 text-[#222423] hover:bg-[#9E1B1B] hover:border-[#9E1B1B] hover:text-[#FFF9EC]'
                          }`}
                        >
                          {page}
                        </button>
                      );
                    },
                  )}
                </nav>
              )}
            </>
          )}
        </div>
      </main>

      {/* PHẦN 2: MODAL CHI TIẾT MÓN ĂN CHUẨN VY FOOD */}
      <TetMenuItemModal
        item={activeItem}
        onClose={() => setActiveItem(null)}
        onAddToCart={handleAddToCart}
      />
    </div>
  );
}
