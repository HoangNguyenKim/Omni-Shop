import {
  Check,
  CheckCircle2,
  FolderKanban,
  ImagePlus,
  LayoutGrid,
  List,
  PackageX,
  Pencil,
  Plus,
  Search,
  Star,
  Trash2,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react';
import { useSiteSettings } from '../context/SiteSettingsContext';
import {
  adminCreateCategory,
  adminCreateProduct,
  adminDeleteCategory,
  adminDeleteProduct,
  adminFetchProducts,
  adminUpdateCategory,
  adminUpdateProduct,
  adminUploadImage,
  fetchCategories,
} from '../services/api';
import type { Category, Product } from '../types/shop';
import { formatVND } from '../utils/format';
import {
  ADMIN_INPUT_CLASS,
  ADMIN_LABEL_CLASS,
  ADMIN_TEXTAREA_CLASS,
  formatPriceDigits,
  parsePriceDigits,
  prepareAndResizeImage,
  readVietnameseCurrency,
  slugifyVietnamese,
  validateImageFile,
} from './adminUtils';

interface ProductsAndStockTabProps {
  showToast: (message: string, tone?: 'success' | 'error') => void;
}

interface DishFormState {
  name: string;
  slug: string;
  categoryId: number;
  price: string;
  weightOrUnit: string;
  badgeText: string;
  imageUrl: string;
  detailImageUrl: string;
  description: string;
  ingredients: string;
  cookingGuide: string;
  dippingNote: string;
  storageNote: string;
  isAvailable: boolean;
  isFeatured: boolean;
}

const QUICK_BADGE_SUGGESTIONS = [
  'Bán chạy',
  'Đặc trưng',
  'Nướng than',
  'Cuốn tươi',
  'Ủ lá ổi',
  'Đãi khách',
  'Cho bé',
];

function createEmptyDishForm(defaultCategoryId: number): DishFormState {
  return {
    name: '',
    slug: '',
    categoryId: defaultCategoryId,
    price: formatPriceDigits(135000),
    weightOrUnit: 'Đòn 500g',
    badgeText: '',
    imageUrl: '/images/products/gio-lua-la-chuoi.jpg',
    detailImageUrl: '',
    description: '',
    ingredients: '',
    cookingGuide: '',
    dippingNote: '',
    storageNote: '',
    isAvailable: true,
    isFeatured: false,
  };
}

function productToFormState(product: Product): DishFormState {
  return {
    name: product.name,
    slug: product.slug,
    categoryId: product.categoryId,
    price: formatPriceDigits(Math.round(product.price)),
    weightOrUnit: product.weightOrUnit,
    badgeText: product.badgeText ?? '',
    imageUrl: product.imageUrl,
    detailImageUrl: product.detailImageUrl ?? '',
    description: product.description,
    ingredients: product.ingredients ?? '',
    cookingGuide: product.cookingGuide ?? '',
    dippingNote: product.dippingNote ?? '',
    storageNote: product.storageNote ?? '',
    isAvailable: product.isAvailable,
    isFeatured: product.isFeatured,
  };
}

export function ProductsAndStockTab({ showToast }: ProductsAndStockTabProps) {
  const { settings } = useSiteSettings();
  const isTet = settings.tetThemeEnabled;
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');
  const [filterKey, setFilterKey] = useState<'ALL' | 'OUT_OF_STOCK' | number>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Quick per-card states
  const [busyProductId, setBusyProductId] = useState<number | null>(null);
  const [bulkStockBusy, setBulkStockBusy] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [editingPriceId, setEditingPriceId] = useState<number | null>(null);
  const [inlinePriceValue, setInlinePriceValue] = useState('');

  // Category manager panel state
  const [showCategoryPanel, setShowCategoryPanel] = useState(false);
  const [catDrafts, setCatDrafts] = useState<
    Record<number, { name: string; displayOrder: string }>
  >({});
  const [newCategoryName, setNewCategoryName] = useState('');
  const [catBusy, setCatBusy] = useState(false);
  const [confirmDeleteCatId, setConfirmDeleteCatId] = useState<number | null>(null);

  // Dish Create/Edit Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [dishForm, setDishForm] = useState<DishFormState>(() => createEmptyDishForm(1));
  const [showManualImageUrl, setShowManualImageUrl] = useState(false);
  const [previewMode, setPreviewMode] = useState<'card' | 'detail'>('card');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [uploadingDetailPhoto, setUploadingDetailPhoto] = useState(false);
  const [savingDish, setSavingDish] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const detailFileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([fetchCategories(), adminFetchProducts()])
      .then(([catRes, prodRes]) => {
        if (!active) return;
        const sortedCats = [...catRes.data].sort(
          (a, b) => a.displayOrder - b.displayOrder || a.id - b.id,
        );
        setCategories(sortedCats);
        setProducts(prodRes.data);
        const drafts: Record<number, { name: string; displayOrder: string }> = {};
        for (const c of sortedCats) {
          drafts[c.id] = { name: c.name, displayOrder: String(c.displayOrder) };
        }
        setCatDrafts(drafts);
      })
      .catch((err) => {
        if (!active) return;
        showToast(
          err instanceof Error ? err.message : 'Không thể tải danh sách thực đơn.',
          'error',
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [showToast]);

  // Hỗ trợ phím Escape đóng Modal / bảng Danh mục & khóa cuộn nền khi mở Modal
  useEffect(() => {
    if (!modalOpen && !showCategoryPanel) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (modalOpen) {
        if (!savingDish && !uploadingPhoto) {
          setModalOpen(false);
        }
      } else if (showCategoryPanel && !catBusy) {
        setShowCategoryPanel(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [modalOpen, showCategoryPanel, savingDish, uploadingPhoto, catBusy]);

  useEffect(() => {
    if (!modalOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [modalOpen]);

  const categoryMap = useMemo(() => {
    const map = new Map<number, Category>();
    for (const c of categories) map.set(c.id, c);
    return map;
  }, [categories]);

  const counts = useMemo(() => {
    let inStock = 0;
    let outOfStock = 0;
    let featured = 0;
    const byCategory = new Map<number, number>();
    for (const p of products) {
      if (p.isAvailable) inStock += 1;
      else outOfStock += 1;
      if (p.isFeatured) featured += 1;
      byCategory.set(p.categoryId, (byCategory.get(p.categoryId) ?? 0) + 1);
    }
    return { inStock, outOfStock, featured, byCategory };
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      if (filterKey === 'OUT_OF_STOCK' && p.isAvailable) return false;
      if (typeof filterKey === 'number' && p.categoryId !== filterKey) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.slug.toLowerCase().includes(q) ||
        p.weightOrUnit.toLowerCase().includes(q) ||
        (p.badgeText ?? '').toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q)
      );
    });
  }, [products, filterKey, searchQuery]);

  const handleToggleAvailability = async (product: Product) => {
    const nextAvailable = !product.isAvailable;
    setBusyProductId(product.id);
    try {
      const updated = await adminUpdateProduct(product.id, {
        isAvailable: nextAvailable,
      });
      setProducts((prev) => prev.map((p) => (p.id === product.id ? updated : p)));
      showToast(
        nextAvailable
          ? `Đã mở bán lại: ${product.name} ✓`
          : `Đã chuyển sang Tạm hết: ${product.name}`,
        'success',
      );
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Không thể đổi trạng thái còn/hết hàng.',
        'error',
      );
    } finally {
      setBusyProductId(null);
    }
  };

  const handleToggleFeatured = async (product: Product) => {
    const nextFeatured = !product.isFeatured;
    setBusyProductId(product.id);
    try {
      const updated = await adminUpdateProduct(product.id, {
        isFeatured: nextFeatured,
      });
      setProducts((prev) => prev.map((p) => (p.id === product.id ? updated : p)));
      showToast(
        nextFeatured
          ? `Đã gắn Món nổi bật: ${product.name} ✓`
          : `Đã gỡ khỏi Món nổi bật: ${product.name}`,
        'success',
      );
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Không thể cập nhật trạng thái nổi bật.',
        'error',
      );
    } finally {
      setBusyProductId(null);
    }
  };

  const handleSaveInlinePrice = async (product: Product) => {
    const parsed = parsePriceDigits(inlinePriceValue);
    if (!Number.isFinite(parsed) || parsed < 1000) {
      showToast('Giá bán vui lòng nhập từ 1.000₫ trở lên.', 'error');
      return;
    }
    setBusyProductId(product.id);
    try {
      const updated = await adminUpdateProduct(product.id, { price: parsed });
      setProducts((prev) => prev.map((p) => (p.id === product.id ? updated : p)));
      setEditingPriceId(null);
      showToast(`Đã cập nhật giá ${formatVND(parsed)} cho ${product.name} ✓`, 'success');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Không thể cập nhật giá món ăn.',
        'error',
      );
    } finally {
      setBusyProductId(null);
    }
  };

  const handleBulkSetAvailability = async (targetAvailable: boolean) => {
    const toUpdate = products.filter((p) => p.isAvailable !== targetAvailable);
    if (toUpdate.length === 0) return;

    setBulkStockBusy(true);
    try {
      const updatedList = await Promise.all(
        toUpdate.map((p) =>
          adminUpdateProduct(p.id, { isAvailable: targetAvailable }),
        ),
      );
      const updatedMap = new Map(updatedList.map((u) => [u.id, u]));
      setProducts((prev) => prev.map((p) => updatedMap.get(p.id) ?? p));
      showToast(
        targetAvailable
          ? `Đã mở bán lại toàn bộ ${updatedList.length} món ✓`
          : `Đã chuyển toàn bộ ${updatedList.length} món sang Tạm hết ✓`,
        'success',
      );
    } catch (err) {
      showToast(
        err instanceof Error
          ? err.message
          : 'Không thể cập nhật hàng loạt lúc này.',
        'error',
      );
    } finally {
      setBulkStockBusy(false);
    }
  };

  const handleConfirmDeleteProduct = async (product: Product) => {
    setBusyProductId(product.id);
    try {
      await adminDeleteProduct(product.id);
      setProducts((prev) => prev.filter((p) => p.id !== product.id));
      setConfirmDeleteId(null);
      showToast(`Đã xóa món "${product.name}" khỏi thực đơn.`, 'success');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Không thể xóa món ăn này.',
        'error',
      );
    } finally {
      setBusyProductId(null);
    }
  };

  // Category CRUD handlers
  const handleAddCategory = async (e: FormEvent) => {
    e.preventDefault();
    const name = newCategoryName.trim();
    if (!name) return;
    setCatBusy(true);
    try {
      const slug = slugifyVietnamese(name) || `danh-muc-${Date.now()}`;
      const nextOrder =
        categories.length > 0
          ? Math.max(...categories.map((c) => c.displayOrder)) + 1
          : 1;
      const created = await adminCreateCategory({
        name,
        slug,
        displayOrder: nextOrder,
      });
      setCategories((prev) =>
        [...prev, created].sort((a, b) => a.displayOrder - b.displayOrder || a.id - b.id),
      );
      setCatDrafts((prev) => ({
        ...prev,
        [created.id]: {
          name: created.name,
          displayOrder: String(created.displayOrder),
        },
      }));
      setNewCategoryName('');
      showToast(`Đã thêm danh mục "${created.name}" ✓`, 'success');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Không thể tạo danh mục mới.',
        'error',
      );
    } finally {
      setCatBusy(false);
    }
  };

  const handleSaveCategory = async (cat: Category) => {
    const draft = catDrafts[cat.id];
    if (!draft) return;
    const trimmedName = draft.name.trim();
    if (!trimmedName) {
      showToast('Tên danh mục không được để trống.', 'error');
      return;
    }
    const orderNum = Number(draft.displayOrder) || cat.displayOrder;
    setCatBusy(true);
    try {
      const updated = await adminUpdateCategory(cat.id, {
        name: trimmedName,
        slug: slugifyVietnamese(trimmedName) || cat.slug,
        displayOrder: orderNum,
      });
      setCategories((prev) =>
        prev
          .map((c) => (c.id === cat.id ? updated : c))
          .sort((a, b) => a.displayOrder - b.displayOrder || a.id - b.id),
      );
      showToast(`Đã lưu danh mục "${updated.name}" ✓`, 'success');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Không thể lưu danh mục.',
        'error',
      );
    } finally {
      setCatBusy(false);
    }
  };

  const handleDeleteCategory = async (cat: Category) => {
    const count = counts.byCategory.get(cat.id) ?? 0;
    if (count > 0) {
      showToast(
        `Danh mục "${cat.name}" đang có ${count} món. Hãy chuyển hoặc xóa món trước.`,
        'error',
      );
      setConfirmDeleteCatId(null);
      return;
    }
    setCatBusy(true);
    try {
      await adminDeleteCategory(cat.id);
      setCategories((prev) => prev.filter((c) => c.id !== cat.id));
      if (filterKey === cat.id) setFilterKey('ALL');
      setConfirmDeleteCatId(null);
      showToast(`Đã xóa danh mục "${cat.name}".`, 'success');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Không thể xóa danh mục này.',
        'error',
      );
    } finally {
      setCatBusy(false);
    }
  };

  // Dish Modal handlers
  const openCreateModal = () => {
    const defaultCatId = categories[0]?.id ?? 1;
    setEditingProduct(null);
    setDishForm(createEmptyDishForm(defaultCatId));
    setShowManualImageUrl(false);
    setPreviewMode('card');
    setModalError(null);
    setModalOpen(true);
  };

  const openEditModal = (product: Product) => {
    setEditingProduct(product);
    setDishForm(productToFormState(product));
    setShowManualImageUrl(false);
    setPreviewMode('card');
    setModalError(null);
    setModalOpen(true);
  };

  const handleDishNameChange = (nextName: string) => {
    setDishForm((prev) => ({
      ...prev,
      name: nextName,
      slug: editingProduct ? prev.slug : slugifyVietnamese(nextName),
    }));
  };

  const handleDishPhotoUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const validationError = validateImageFile(file);
    if (validationError) {
      setModalError(validationError);
      return;
    }

    setUploadingPhoto(true);
    setModalError(null);
    try {
      const optimizedFile = await prepareAndResizeImage(file, {
        targetWidth: 1200,
        targetHeight: 750,
        mode: 'cover',
      });
      const { url } = await adminUploadImage(optimizedFile);
      setDishForm((prev) => ({ ...prev, imageUrl: url }));
      showToast('Đã tự động căn khung 1200×750 px & tải ảnh món lên ✓', 'success');
    } catch (err) {
      setModalError(
        err instanceof Error ? err.message : 'Không thể tải ảnh lên lúc này.',
      );
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleDishDetailPhotoUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const validationError = validateImageFile(file);
    if (validationError) {
      setModalError(validationError);
      return;
    }

    setUploadingDetailPhoto(true);
    setModalError(null);
    try {
      const optimizedFile = await prepareAndResizeImage(file, {
        targetWidth: 960,
        targetHeight: 1200,
        mode: 'cover',
      });
      const { url } = await adminUploadImage(optimizedFile);
      setDishForm((prev) => ({ ...prev, detailImageUrl: url }));
      setPreviewMode('detail');
      showToast('Đã tự căn khung dọc 960×1200 px & tải ảnh chi tiết lên ✓', 'success');
    } catch (err) {
      setModalError(
        err instanceof Error ? err.message : 'Không thể tải ảnh chi tiết lúc này.',
      );
    } finally {
      setUploadingDetailPhoto(false);
    }
  };

  const handleSaveDishModal = async (e: FormEvent) => {
    e.preventDefault();
    const trimmedName = dishForm.name.trim();
    const finalSlug =
      dishForm.slug.trim() || slugifyVietnamese(trimmedName) || `mon-${Date.now()}`;
    const parsedPrice = parsePriceDigits(dishForm.price);

    if (!trimmedName) {
      setModalError('Vui lòng nhập tên món ăn.');
      return;
    }
    if (!Number.isFinite(parsedPrice) || parsedPrice < 1000) {
      setModalError('Giá bán hợp lệ cần từ 1.000₫ trở lên.');
      return;
    }
    if (!dishForm.weightOrUnit.trim()) {
      setModalError('Vui lòng nhập quy cách / định lượng (ví dụ: Đòn 500g).');
      return;
    }
    if (!dishForm.imageUrl.trim()) {
      setModalError('Vui lòng tải ảnh món ăn hoặc dán đường dẫn ảnh.');
      return;
    }
    if (!dishForm.description.trim()) {
      setModalError('Vui lòng nhập mô tả ngắn giới thiệu món ăn.');
      return;
    }

    const payload: Omit<Product, 'id' | 'createdAt' | 'category'> = {
      name: trimmedName,
      slug: finalSlug,
      categoryId: Number(dishForm.categoryId) || (categories[0]?.id ?? 1),
      price: parsedPrice,
      weightOrUnit: dishForm.weightOrUnit.trim(),
      badgeText: dishForm.badgeText.trim() ? dishForm.badgeText.trim() : null,
      imageUrl: dishForm.imageUrl.trim(),
      detailImageUrl: dishForm.detailImageUrl.trim()
        ? dishForm.detailImageUrl.trim()
        : null,
      description: dishForm.description.trim(),
      ingredients: dishForm.ingredients.trim() ? dishForm.ingredients.trim() : null,
      cookingGuide: dishForm.cookingGuide.trim() ? dishForm.cookingGuide.trim() : null,
      dippingNote: dishForm.dippingNote.trim() ? dishForm.dippingNote.trim() : null,
      storageNote: dishForm.storageNote.trim() ? dishForm.storageNote.trim() : null,
      isAvailable: dishForm.isAvailable,
      isFeatured: dishForm.isFeatured,
    };

    setSavingDish(true);
    setModalError(null);
    try {
      if (editingProduct) {
        const updated = await adminUpdateProduct(editingProduct.id, payload);
        setProducts((prev) =>
          prev.map((p) => (p.id === editingProduct.id ? updated : p)),
        );
        showToast(`Đã cập nhật món "${updated.name}" ✓`, 'success');
      } else {
        const created = await adminCreateProduct(payload);
        setProducts((prev) => [created, ...prev]);
        showToast(`Đã thêm món mới "${created.name}" ✓`, 'success');
      }
      setModalOpen(false);
    } catch (err) {
      setModalError(
        err instanceof Error ? err.message : 'Không thể lưu thông tin món ăn.',
      );
    } finally {
      setSavingDish(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-[#FFFFFF] border border-[#222423]/8 rounded-[12px] p-10 text-center shadow-2xs">
        <p className="m-0 font-serif text-[18px] text-[#222423]">
          Đang tải thực đơn và trạng thái mẻ hàng...
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6 min-w-0">
      {/* 4 Thẻ chỉ số KPI Studio */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-[#FFFFFF] rounded-[12px] p-4 sm:p-5 border border-[#222423]/8 shadow-2xs flex items-center justify-between gap-2 min-w-0">
          <div className="min-w-0">
            <p className="m-0 text-[12px] font-medium text-[#6E716D] truncate">
              Tổng thực đơn
            </p>
            <p className="m-0 mt-1 price-num font-serif text-[26px] sm:text-[30px] leading-none font-semibold text-[#222423]">
              {products.length}
            </p>
          </div>
          <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-[10px] bg-[#222423]/6 text-[#222423] flex items-center justify-center shrink-0">
            <UtensilsCrossed className="w-5 h-5" strokeWidth={1.8} />
          </div>
        </div>

        <div className="bg-[#FFFFFF] rounded-[12px] p-4 sm:p-5 border border-[#283E30]/18 shadow-2xs flex items-center justify-between gap-2 min-w-0">
          <div className="min-w-0">
            <p className="m-0 text-[12px] font-medium text-[#283E30] truncate">
              Đang mở bán
            </p>
            <p className="m-0 mt-1 price-num font-serif text-[26px] sm:text-[30px] leading-none font-semibold text-[#283E30]">
              {counts.inStock}
            </p>
          </div>
          <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-[10px] bg-[#283E30]/10 text-[#283E30] flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5" strokeWidth={1.85} />
          </div>
        </div>

        <div className="bg-[#FFFFFF] rounded-[12px] p-4 sm:p-5 border border-[#B83B2B]/20 shadow-2xs flex items-center justify-between gap-2 min-w-0">
          <div className="min-w-0">
            <p className="m-0 text-[12px] font-medium text-[#9A2E20] truncate">
              Tạm hết mẻ
            </p>
            <p className="m-0 mt-1 price-num font-serif text-[26px] sm:text-[30px] leading-none font-semibold text-[#B83B2B]">
              {counts.outOfStock}
            </p>
          </div>
          <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-[10px] bg-[#B83B2B]/10 text-[#B83B2B] flex items-center justify-center shrink-0">
            <PackageX className="w-5 h-5" strokeWidth={1.85} />
          </div>
        </div>

        <div className="bg-[#FFFFFF] rounded-[12px] p-4 sm:p-5 border border-[#D99B26]/28 shadow-2xs flex items-center justify-between gap-2 min-w-0">
          <div className="min-w-0">
            <p className="m-0 text-[12px] font-medium text-[#8C5E0B] truncate">
              Món nổi bật
            </p>
            <p className="m-0 mt-1 price-num font-serif text-[26px] sm:text-[30px] leading-none font-semibold text-[#8C5E0B]">
              {counts.featured}
            </p>
          </div>
          <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-[10px] bg-[#D99B26]/16 text-[#B57B14] flex items-center justify-center shrink-0">
            <Star className="w-5 h-5 fill-[#D99B26] text-[#D99B26]" strokeWidth={1.8} />
          </div>
        </div>
      </div>

      {/* Thanh điều khiển Studio Control Bar */}
      <div className="bg-[#FFFFFF] rounded-[12px] p-3.5 sm:p-4 border border-[#222423]/8 shadow-2xs space-y-3.5 min-w-0">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3.5 min-w-0">
          {/* Trái: Bộ lọc nhóm món */}
          <div className="w-full xl:w-auto min-w-0 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <div className="flex items-center gap-1.5 min-w-max pb-0.5">
              <button
                type="button"
                onClick={() => setFilterKey('ALL')}
                className={`h-9 px-3.5 rounded-full text-[13px] font-medium whitespace-nowrap border cursor-pointer transition-all ${
                  filterKey === 'ALL'
                    ? 'bg-[#283E30] border-[#283E30] text-[#FFFFFF] shadow-2xs'
                    : 'bg-[#FAF9F6] border-[#222423]/12 text-[#4A4D4A] hover:text-[#222423] hover:bg-[#EFECE4]'
                }`}
              >
                Tất cả ({products.length})
              </button>

              <button
                type="button"
                onClick={() => setFilterKey('OUT_OF_STOCK')}
                className={`h-9 px-3.5 rounded-full text-[13px] font-medium whitespace-nowrap border cursor-pointer transition-all ${
                  filterKey === 'OUT_OF_STOCK'
                    ? 'bg-[#B83B2B] border-[#B83B2B] text-[#FFFFFF] shadow-2xs'
                    : 'bg-[#FAF9F6] border-[#B83B2B]/22 text-[#9A2E20] hover:bg-[#B83B2B]/10'
                }`}
              >
                Tạm hết ({counts.outOfStock})
              </button>

              {categories.map((cat) => {
                const cCount = counts.byCategory.get(cat.id) ?? 0;
                const active = filterKey === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setFilterKey(cat.id)}
                    className={`h-9 px-3.5 rounded-full text-[13px] font-medium whitespace-nowrap border cursor-pointer transition-all ${
                      active
                        ? 'bg-[#283E30] border-[#283E30] text-[#FFFFFF] shadow-2xs'
                        : 'bg-[#FAF9F6] border-[#222423]/12 text-[#4A4D4A] hover:text-[#222423] hover:bg-[#EFECE4]'
                    }`}
                  >
                    {cat.name} ({cCount})
                  </button>
                );
              })}
            </div>
          </div>

          {/* Phải: Tìm kiếm + Đổi chế độ xem + Danh mục + Thêm món */}
          <div className="flex flex-wrap items-center gap-2 shrink-0 min-w-0">
            <div className="relative flex-1 min-w-[160px] sm:w-56">
              <Search className="w-4 h-4 text-[#6E716D] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm tên món, quy cách..."
                aria-label="Tìm kiếm món ăn"
                className="w-full min-w-0 h-10 pl-9 pr-8 rounded-[8px] border border-[#222423]/14 bg-[#FAF9F6] focus:bg-[#FFFFFF] text-[16px] sm:text-[13.5px] text-[#222423] placeholder:text-[#6E716D]/75 focus:border-[#283E30] focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Xóa từ khóa tìm kiếm"
                  className="absolute right-1 top-1/2 -translate-y-1/2 w-7 h-7 flex items-center justify-center text-[#6E716D] hover:text-[#222423] bg-transparent border-0 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Bộ chuyển Lưới ảnh vs Bảng nhanh */}
            <div
              role="group"
              aria-label="Chế độ hiển thị thực đơn"
              className="inline-flex p-1 rounded-[8px] bg-[#F2EFE9] border border-[#222423]/10 shrink-0"
            >
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                className={`h-8 px-2.5 rounded-[6px] text-[12.5px] font-medium inline-flex items-center gap-1.5 border-0 cursor-pointer transition-all ${
                  viewMode === 'grid'
                    ? 'bg-[#FFFFFF] text-[#222423] shadow-2xs font-semibold'
                    : 'bg-transparent text-[#6E716D] hover:text-[#222423]'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden min-[440px]:inline">Lưới ảnh</span>
              </button>

              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`h-8 px-2.5 rounded-[6px] text-[12.5px] font-medium inline-flex items-center gap-1.5 border-0 cursor-pointer transition-all ${
                  viewMode === 'table'
                    ? 'bg-[#FFFFFF] text-[#222423] shadow-2xs font-semibold'
                    : 'bg-transparent text-[#6E716D] hover:text-[#222423]'
                }`}
              >
                <List className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden min-[440px]:inline">Bảng nhanh</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => setShowCategoryPanel((prev) => !prev)}
              className={`btn-step h-10 px-3.5 rounded-[8px] border text-[13px] font-medium inline-flex items-center gap-1.5 cursor-pointer shrink-0 ${
                showCategoryPanel
                  ? 'bg-[#283E30]/10 border-[#283E30]/35 text-[#283E30]'
                  : 'bg-[#FAF9F6] border-[#222423]/14 text-[#222423] hover:bg-[#EFECE4]'
              }`}
            >
              <FolderKanban className="w-4 h-4 shrink-0" />
              <span>Danh mục</span>
            </button>

            <button
              type="button"
              onClick={openCreateModal}
              className="btn-step h-10 px-4 rounded-[8px] bg-[#283E30] hover:bg-[#1E3024] text-[#FFFFFF] text-[13px] font-semibold inline-flex items-center gap-1.5 border-0 cursor-pointer shadow-xs shrink-0"
            >
              <Plus className="w-4 h-4 shrink-0" />
              <span>Thêm món mới</span>
            </button>
          </div>
        </div>

        {/* Ghi chú nhanh kích thước ảnh món ăn & Nút mở/đóng mẻ hàng loạt */}
        <div className="pt-2.5 border-t border-[#222423]/8 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 text-[12px] text-[#4A4D4A]">
          <span>
            <strong className="text-[#283E30]">Ảnh món ăn:</strong> Hệ thống{' '}
            <strong className="text-[#222423]">tự động cắt chuẩn 1200 × 750 px (tỷ lệ ngang 16:10)</strong>{' '}
            &amp; giảm dung lượng ngay khi bạn chọn ảnh từ điện thoại/máy tính.
          </span>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {counts.outOfStock > 0 && (
              <button
                type="button"
                disabled={bulkStockBusy}
                onClick={() => void handleBulkSetAvailability(true)}
                className="h-8 px-3 rounded-[7px] bg-[#283E30]/10 hover:bg-[#283E30]/18 border border-[#283E30]/28 text-[#283E30] text-[12px] font-semibold cursor-pointer disabled:opacity-50"
              >
                Mở bán tất cả ({counts.outOfStock} món đang hết)
              </button>
            )}
            {counts.inStock > 0 && (
              <button
                type="button"
                disabled={bulkStockBusy}
                onClick={() => void handleBulkSetAvailability(false)}
                className="h-8 px-3 rounded-[7px] bg-[#B83B2B]/8 hover:bg-[#B83B2B]/16 border border-[#B83B2B]/25 text-[#9A2E20] text-[12px] font-semibold cursor-pointer disabled:opacity-50"
              >
                Báo tạm hết tất cả món
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Khung quản lý danh mục thu gọn */}
      {showCategoryPanel && (
        <div className="bg-[#FFFFFF] border border-[#283E30]/25 rounded-[12px] p-4 sm:p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="m-0 font-serif text-[19px] text-[#222423]">
                Quản lý nhóm danh mục thực đơn
              </h3>
              <p className="m-0 mt-0.5 text-[12.5px] text-[#6E716D]">
                Đổi tên nhóm món, thứ tự hiển thị hoặc thêm nhóm mới trên thanh thực đơn.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowCategoryPanel(false)}
              aria-label="Đóng bảng danh mục"
              className="w-8 h-8 rounded-[7px] border border-[#222423]/14 bg-[#FAF9F6] flex items-center justify-center text-[#4A4D4A] cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            {categories.map((cat) => {
              const draft = catDrafts[cat.id] ?? {
                name: cat.name,
                displayOrder: String(cat.displayOrder),
              };
              const dishCount = counts.byCategory.get(cat.id) ?? 0;

              return (
                <div
                  key={cat.id}
                  className="p-3.5 rounded-[9px] bg-[#FAF9F6] border border-[#222423]/10 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11.5px] font-semibold text-[#6E716D]">
                      Nhóm #{cat.id} · {dishCount} món
                    </span>
                    <div className="flex items-center gap-1.5">
                      <label
                        htmlFor={`cat-order-${cat.id}`}
                        className="text-[11.5px] text-[#6E716D]"
                      >
                        Thứ tự:
                      </label>
                      <input
                        id={`cat-order-${cat.id}`}
                        type="number"
                        min={1}
                        value={draft.displayOrder}
                        onChange={(e) =>
                          setCatDrafts((prev) => ({
                            ...prev,
                            [cat.id]: { ...draft, displayOrder: e.target.value },
                          }))
                        }
                        className="w-14 h-8 px-2 rounded-[6px] border border-[#222423]/16 bg-[#FFFFFF] text-[16px] sm:text-[13px] text-center"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      aria-label={`Tên danh mục ${cat.name}`}
                      value={draft.name}
                      onChange={(e) =>
                        setCatDrafts((prev) => ({
                          ...prev,
                          [cat.id]: { ...draft, name: e.target.value },
                        }))
                      }
                      className={`${ADMIN_INPUT_CLASS} flex-1 min-w-[140px] h-9`}
                    />

                    <button
                      type="button"
                      disabled={catBusy}
                      onClick={() => void handleSaveCategory(cat)}
                      className="h-9 px-3 rounded-[7px] bg-[#283E30] hover:bg-[#1E3024] text-[#FFFFFF] text-[12.5px] font-medium border-0 cursor-pointer disabled:opacity-60"
                    >
                      Lưu
                    </button>

                    {confirmDeleteCatId === cat.id ? (
                      <>
                        <button
                          type="button"
                          disabled={catBusy}
                          onClick={() => void handleDeleteCategory(cat)}
                          className="h-9 px-2.5 rounded-[7px] bg-[#B83B2B] text-[#FFFFFF] text-[12px] font-medium border-0 cursor-pointer"
                        >
                          Xóa!
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteCatId(null)}
                          className="h-9 px-2 rounded-[7px] border border-[#222423]/18 bg-[#FFFFFF] text-[12px] cursor-pointer"
                        >
                          Hủy
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        disabled={catBusy}
                        onClick={() => setConfirmDeleteCatId(cat.id)}
                        className="h-9 px-2.5 rounded-[7px] border border-[#222423]/14 bg-[#FFFFFF] hover:border-[#B83B2B]/50 hover:text-[#B83B2B] text-[#6E716D] text-[12.5px] cursor-pointer"
                      >
                        Xóa
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <form
            onSubmit={handleAddCategory}
            className="pt-3 border-t border-[#222423]/8 flex flex-col sm:flex-row gap-2.5"
          >
            <input
              type="text"
              value={newCategoryName}
              onChange={(e) => setNewCategoryName(e.target.value)}
              placeholder="Nhập tên nhóm thực đơn mới (VD: Mâm Cỗ & Quà Biếu)..."
              className={`${ADMIN_INPUT_CLASS} flex-1`}
              disabled={catBusy}
            />
            <button
              type="submit"
              disabled={catBusy || !newCategoryName.trim()}
              className="btn-step h-11 px-5 rounded-[8px] bg-[#283E30] hover:bg-[#1E3024] disabled:opacity-50 text-[#FFFFFF] text-[13.5px] font-semibold border-0 cursor-pointer shrink-0"
            >
              + Thêm nhóm mới
            </button>
          </form>
        </div>
      )}

      {/* Kết quả rỗng */}
      {filteredProducts.length === 0 ? (
        <div className="bg-[#FFFFFF] border border-[#222423]/8 rounded-[12px] p-10 text-center shadow-2xs">
          <p className="m-0 font-serif text-[19px] text-[#222423]">
            Không tìm thấy món ăn phù hợp
          </p>
          <p className="m-0 mt-1 text-[13.5px] text-[#6E716D]">
            Hãy thử đổi từ khóa tìm kiếm hoặc chọn nhóm danh mục khác.
          </p>
        </div>
      ) : viewMode === 'grid' ? (
        /* Chế độ Mặc định: Lưới 3 cột Thẻ Món Boutique */
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filteredProducts.map((product) => {
            const catName =
              categoryMap.get(product.categoryId)?.name ?? 'Chưa phân nhóm';
            const isBusy = busyProductId === product.id;

            return (
              <article
                key={product.id}
                className={`bg-[#FFFFFF] rounded-[12px] border overflow-hidden shadow-2xs hover:shadow-[0_16px_34px_-16px_rgba(24,34,29,0.16)] transition-all flex flex-col justify-between min-w-0 ${
                  product.isAvailable
                    ? 'border-[#222423]/10'
                    : 'border-[#B83B2B]/32 bg-[#FFFDFC]'
                }`}
              >
                {/* Ảnh đầu thẻ 16:10 + Nhãn nổi */}
                <div className="relative aspect-[16/10] bg-[#EFECE4] overflow-hidden group">
                  <img
                    src={product.imageUrl}
                    alt={product.name}
                    loading="lazy"
                    className={`w-full h-full object-cover transition-transform duration-500 group-hover:scale-105 ${
                      !product.isAvailable ? 'opacity-65 grayscale-[35%]' : ''
                    }`}
                  />

                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-[#141A17]/60 via-transparent to-[#141A17]/25 pointer-events-none"
                  />

                  {/* Góc trên trái: Nhãn băng rôn (chỉ hiện khi có nhập nhãn — đồng bộ trang khách) */}
                  {product.badgeText?.trim() && (
                    <span className="absolute top-3 left-3 z-10 px-2.5 py-1 rounded-[6px] bg-[#FFFFFF]/95 backdrop-blur-xs text-[#222423] text-[11px] font-semibold shadow-xs max-w-[58%] truncate">
                      {product.badgeText.trim()}
                    </span>
                  )}

                  {/* Góc trên phải: Nút 1-click Ngôi sao Nổi bật */}
                  <button
                    type="button"
                    aria-pressed={product.isFeatured}
                    disabled={isBusy}
                    onClick={() => void handleToggleFeatured(product)}
                    className={`absolute top-3 right-3 z-10 h-7 px-2.5 rounded-full text-[11.5px] font-semibold inline-flex items-center gap-1 border cursor-pointer transition-all disabled:opacity-60 ${
                      product.isFeatured
                        ? 'bg-[#D99B26] border-[#D99B26] text-[#FFFFFF] shadow-xs'
                        : 'bg-[#18221D]/65 hover:bg-[#18221D]/85 border-[#FFFFFF]/25 text-[#FAF7F2]'
                    }`}
                  >
                    <Star
                      className={`w-3 h-3 shrink-0 ${
                        product.isFeatured ? 'fill-[#FFFFFF]' : ''
                      }`}
                    />
                    <span>Nổi bật</span>
                  </button>

                  {/* Góc dưới trái: Viên thuốc trạng thái trực quan */}
                  <span
                    className={`absolute bottom-3 left-3 z-10 px-2.5 py-1 rounded-full text-[11px] font-semibold inline-flex items-center gap-1.5 shadow-xs ${
                      product.isAvailable
                        ? 'bg-[#1F6E43] text-[#FFFFFF]'
                        : 'bg-[#B83B2B] text-[#FFFFFF]'
                    }`}
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-[#FFFFFF]" />
                    <span>
                      {product.isAvailable ? 'Đang mở bán' : 'Tạm hết mẻ'}
                    </span>
                  </span>

                  {/* Lớp phủ nút Sửa nhanh trên Desktop Hover */}
                  <div className="hidden sm:flex absolute inset-0 bg-[#18221D]/45 opacity-0 group-hover:opacity-100 transition-opacity items-center justify-center p-4">
                    <button
                      type="button"
                      onClick={() => openEditModal(product)}
                      className="h-9.5 px-4 rounded-[8px] bg-[#FFFFFF] hover:bg-[#FAF9F6] text-[#222423] text-[13px] font-semibold shadow-md border-0 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5 text-[#283E30]" />
                      <span>Sửa món &amp; Đổi ảnh</span>
                    </button>
                  </div>
                </div>

                {/* Thân thẻ: Tên món, mô tả & Hộp Giá tương tác */}
                <div className="p-4 sm:p-5 flex-1 flex flex-col min-w-0">
                  <p className="m-0 text-[12px] font-medium text-[#6E716D] truncate">
                    {catName} · {product.weightOrUnit}
                  </p>

                  <h3 className="m-0 mt-1 font-serif text-[19px] font-semibold leading-[1.28] text-[#222423] break-words">
                    {product.name}
                  </h3>

                  <p className="m-0 mt-1.5 text-[13.5px] leading-[1.55] text-[#6E716D] line-clamp-2">
                    {product.description}
                  </p>

                  {/* Hộp giá bán tương tác */}
                  <div className="mt-auto pt-4">
                    <div className="p-3 rounded-[8px] bg-[#F7F5F0] border border-[#222423]/8 flex flex-wrap items-center justify-between gap-2">
                      {editingPriceId === product.id ? (
                        <div className="w-full space-y-1.5">
                          <div className="flex flex-wrap items-center gap-1.5 w-full">
                            <input
                              type="text"
                              inputMode="numeric"
                              value={inlinePriceValue}
                              onChange={(e) =>
                                setInlinePriceValue(formatPriceDigits(e.target.value))
                              }
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  void handleSaveInlinePrice(product);
                                } else if (e.key === 'Escape') {
                                  setEditingPriceId(null);
                                }
                              }}
                              aria-label={`Giá mới cho ${product.name}`}
                              placeholder="VD: 135.000"
                              className="flex-1 min-w-[96px] h-8 px-2.5 rounded-[6px] border border-[#283E30] bg-[#FFFFFF] text-[16px] sm:text-[14px] font-semibold price-num"
                            />
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleSaveInlinePrice(product)}
                              className="h-8 px-2.5 rounded-[6px] bg-[#283E30] text-[#FFFFFF] text-[12px] font-semibold border-0 cursor-pointer inline-flex items-center gap-1"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>Lưu</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingPriceId(null)}
                              className="h-8 px-2 rounded-[6px] border border-[#222423]/16 bg-[#FFFFFF] text-[12px] cursor-pointer"
                            >
                              Hủy
                            </button>
                          </div>
                          {parsePriceDigits(inlinePriceValue) > 0 && (
                            <p className="m-0 text-[11.5px] text-[#283E30] font-medium">
                              {readVietnameseCurrency(parsePriceDigits(inlinePriceValue))}
                            </p>
                          )}
                        </div>
                      ) : (
                        <>
                          <div className="flex items-baseline gap-2 min-w-0">
                            <span className="text-[12px] text-[#6E716D]">Giá bán:</span>
                            <span className="price-num font-serif text-[18px] font-bold text-[#283E30]">
                              {formatVND(product.price)}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingPriceId(product.id);
                              setInlinePriceValue(
                                formatPriceDigits(Math.round(product.price)),
                              );
                            }}
                            className="h-7.5 px-2.5 rounded-[6px] bg-[#FFFFFF] hover:bg-[#EFECE4] border border-[#222423]/14 text-[12px] font-medium text-[#222423] cursor-pointer"
                          >
                            Sửa giá
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {/* Chân thẻ: Công tắc iOS Còn hàng / Tạm hết + Chi tiết & Xóa */}
                <div className="px-4 sm:px-5 py-3.5 bg-[#FAF9F6] border-t border-[#222423]/8 flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={product.isAvailable}
                    aria-label={`Trạng thái ${product.name}: ${
                      product.isAvailable ? 'Còn hàng' : 'Tạm hết'
                    }`}
                    disabled={isBusy}
                    onClick={() => void handleToggleAvailability(product)}
                    className="inline-flex items-center gap-2.5 bg-transparent border-0 p-0 cursor-pointer disabled:opacity-60"
                  >
                    <span
                      className={`relative inline-flex w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 ${
                        product.isAvailable ? 'bg-[#283E30]' : 'bg-[#B83B2B]/85'
                      }`}
                    >
                      <span
                        className={`inline-block w-5 h-5 rounded-full bg-[#FFFFFF] shadow-sm transform transition-transform ${
                          product.isAvailable ? 'translate-x-5' : 'translate-x-0'
                        }`}
                      />
                    </span>
                    <span
                      className={`text-[13px] font-semibold ${
                        product.isAvailable ? 'text-[#283E30]' : 'text-[#9A2E20]'
                      }`}
                    >
                      {product.isAvailable ? 'Còn hàng' : 'Tạm hết'}
                    </span>
                  </button>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEditModal(product)}
                      className="h-8.5 px-3 rounded-[7px] border border-[#222423]/16 bg-[#FFFFFF] hover:bg-[#EFECE4] text-[#222423] text-[12.5px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5 text-[#283E30] shrink-0" />
                      <span>Chi tiết &amp; Ảnh</span>
                    </button>

                    {confirmDeleteId === product.id ? (
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleConfirmDeleteProduct(product)}
                          className="h-8.5 px-2.5 rounded-[7px] bg-[#B83B2B] hover:bg-[#9A2E20] text-[#FFFFFF] text-[12px] font-semibold border-0 cursor-pointer"
                        >
                          Xóa!
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="h-8.5 px-2 rounded-[7px] border border-[#222423]/18 bg-[#FFFFFF] text-[12px] cursor-pointer"
                        >
                          Hủy
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setConfirmDeleteId(product.id)}
                        aria-label={`Xóa món ${product.name}`}
                        className="w-8.5 h-8.5 rounded-[7px] border border-[#222423]/14 bg-[#FFFFFF] hover:border-[#B83B2B]/50 hover:text-[#B83B2B] text-[#6E716D] inline-flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        /* Chế độ Bảng nhanh (Compact Price & Stock Table) */
        <div className="bg-[#FFFFFF] rounded-[12px] border border-[#222423]/10 shadow-2xs overflow-hidden">
          <div className="w-full overflow-x-auto">
            <table className="w-full border-collapse text-left min-w-[680px]">
              <thead>
                <tr className="bg-[#FAF9F6] border-b border-[#222423]/10 text-[11.5px] uppercase tracking-[0.08em] text-[#6E716D]">
                  <th className="py-3.5 px-4 font-semibold">Món ăn</th>
                  <th className="py-3.5 px-4 font-semibold">Danh mục &amp; Quy cách</th>
                  <th className="py-3.5 px-4 font-semibold">Giá bán</th>
                  <th className="py-3.5 px-4 font-semibold">Nổi bật</th>
                  <th className="py-3.5 px-4 font-semibold">Trạng thái kho</th>
                  <th className="py-3.5 px-4 font-semibold text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#222423]/8 text-[13.5px]">
                {filteredProducts.map((product) => {
                  const catName =
                    categoryMap.get(product.categoryId)?.name ?? 'Chưa phân nhóm';
                  const isBusy = busyProductId === product.id;

                  return (
                    <tr key={product.id} className="hover:bg-[#FAF9F6]/70">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <img
                            src={product.imageUrl}
                            alt={product.name}
                            className="w-11 h-11 rounded-[6px] object-cover bg-[#EFECE4] border border-[#222423]/10 shrink-0"
                          />
                          <div className="min-w-0">
                            <p className="m-0 font-serif text-[15.5px] font-semibold text-[#222423]">
                              {product.name}
                            </p>
                            {product.badgeText && (
                              <span className="text-[11px] text-[#283E30] font-medium">
                                {product.badgeText}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>

                      <td className="py-3 px-4 text-[#4A4D4A]">
                        <span className="block font-medium text-[#222423]">{catName}</span>
                        <span className="text-[12px] text-[#6E716D]">
                          {product.weightOrUnit}
                        </span>
                      </td>

                      <td className="py-3 px-4">
                        {editingPriceId === product.id ? (
                          <div className="space-y-1">
                            <div className="flex items-center gap-1.5">
                              <input
                                type="text"
                                inputMode="numeric"
                                value={inlinePriceValue}
                                onChange={(e) =>
                                  setInlinePriceValue(formatPriceDigits(e.target.value))
                                }
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.preventDefault();
                                    void handleSaveInlinePrice(product);
                                  } else if (e.key === 'Escape') {
                                    setEditingPriceId(null);
                                  }
                                }}
                                aria-label={`Giá mới cho ${product.name}`}
                                className="w-28 h-8 px-2 rounded-[6px] border border-[#283E30] bg-[#FFFFFF] text-[14px] font-semibold price-num"
                              />
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleSaveInlinePrice(product)}
                                className="h-8 px-2.5 rounded-[6px] bg-[#283E30] text-[#FFFFFF] text-[12px] font-semibold border-0 cursor-pointer"
                              >
                                Lưu
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingPriceId(null)}
                                className="h-8 px-2 rounded-[6px] border border-[#222423]/16 bg-[#FFFFFF] text-[12px] cursor-pointer"
                              >
                                Hủy
                              </button>
                            </div>
                            {parsePriceDigits(inlinePriceValue) > 0 && (
                              <p className="m-0 text-[11px] text-[#283E30]">
                                {readVietnameseCurrency(parsePriceDigits(inlinePriceValue))}
                              </p>
                            )}
                          </div>
                        ) : (
                          <div className="flex items-center gap-2">
                            <span className="price-num font-serif text-[15.5px] font-bold text-[#283E30]">
                              {formatVND(product.price)}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingPriceId(product.id);
                                setInlinePriceValue(
                                  formatPriceDigits(Math.round(product.price)),
                                );
                              }}
                              className="text-[11.5px] text-[#6E716D] hover:text-[#283E30] underline bg-transparent border-0 p-0 cursor-pointer"
                            >
                              Đổi giá
                            </button>
                          </div>
                        )}
                      </td>

                      <td className="py-3 px-4">
                        <button
                          type="button"
                          aria-pressed={product.isFeatured}
                          disabled={isBusy}
                          onClick={() => void handleToggleFeatured(product)}
                          className={`h-7.5 px-2.5 rounded-full text-[12px] font-medium inline-flex items-center gap-1 border cursor-pointer ${
                            product.isFeatured
                              ? 'bg-[#D99B26]/16 border-[#D99B26]/45 text-[#8C5E0B]'
                              : 'bg-[#FFFFFF] border-[#222423]/15 text-[#6E716D]'
                          }`}
                        >
                          <Star
                            className={`w-3.5 h-3.5 ${
                              product.isFeatured ? 'fill-[#D99B26] text-[#D99B26]' : ''
                            }`}
                          />
                          <span>{product.isFeatured ? 'Có' : 'Không'}</span>
                        </button>
                      </td>

                      <td className="py-3 px-4">
                        <button
                          type="button"
                          role="switch"
                          aria-checked={product.isAvailable}
                          aria-label={`Trạng thái kho ${product.name}: ${
                            product.isAvailable ? 'Còn hàng' : 'Tạm hết'
                          }`}
                          disabled={isBusy}
                          onClick={() => void handleToggleAvailability(product)}
                          className="inline-flex items-center gap-2 bg-transparent border-0 p-0 cursor-pointer disabled:opacity-60"
                        >
                          <span
                            className={`relative inline-flex w-11 h-6 rounded-full p-0.5 transition-colors ${
                              product.isAvailable ? 'bg-[#283E30]' : 'bg-[#B83B2B]/85'
                            }`}
                          >
                            <span
                              className={`inline-block w-5 h-5 rounded-full bg-[#FFFFFF] shadow-sm transform transition-transform ${
                                product.isAvailable ? 'translate-x-5' : 'translate-x-0'
                              }`}
                            />
                          </span>
                          <span
                            className={`text-[12.5px] font-semibold ${
                              product.isAvailable ? 'text-[#283E30]' : 'text-[#9A2E20]'
                            }`}
                          >
                            {product.isAvailable ? 'Còn hàng' : 'Tạm hết'}
                          </span>
                        </button>
                      </td>

                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditModal(product)}
                            className="h-8 px-3 rounded-[6px] border border-[#222423]/16 bg-[#FFFFFF] hover:bg-[#EFECE4] text-[12.5px] font-medium cursor-pointer"
                          >
                            Sửa món
                          </button>

                          {confirmDeleteId === product.id ? (
                            <>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleConfirmDeleteProduct(product)}
                                className="h-8 px-2.5 rounded-[6px] bg-[#B83B2B] text-[#FFFFFF] text-[12px] font-semibold border-0 cursor-pointer"
                              >
                                Xóa!
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="h-8 px-2 rounded-[6px] border border-[#222423]/18 bg-[#FFFFFF] text-[12px] cursor-pointer"
                              >
                                Hủy
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => setConfirmDeleteId(product.id)}
                              aria-label={`Xóa món ${product.name}`}
                              className="w-8 h-8 rounded-[6px] border border-[#222423]/14 bg-[#FFFFFF] hover:border-[#B83B2B]/50 hover:text-[#B83B2B] text-[#6E716D] inline-flex items-center justify-center cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Studio Modal 2 Cột Rộng để Thêm / Sửa Món & Ảnh */}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="dish-modal-title"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !savingDish && !uploadingPhoto) {
              setModalOpen(false);
            }
          }}
          className="fixed inset-0 z-50 bg-[#141A17]/65 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div className="w-full max-w-4xl max-h-[93dvh] bg-[#F4F1EA] border border-[#222423]/15 rounded-t-[14px] sm:rounded-[12px] flex flex-col overflow-hidden shadow-2xl">
            <div className="px-5 sm:px-7 py-4 bg-[#FFFFFF] border-b border-[#222423]/10 flex items-center justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <p className="m-0 text-[11px] uppercase tracking-[0.14em] font-semibold text-[#283E30]">
                  STUDIO THỰC ĐƠN
                </p>
                <h3
                  id="dish-modal-title"
                  className="m-0 mt-0.5 font-serif text-[20px] sm:text-[23px] text-[#222423] truncate"
                >
                  {editingProduct
                    ? `Chỉnh sửa: ${editingProduct.name}`
                    : 'Thêm món mới vào thực đơn'}
                </h3>
              </div>

              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Đóng cửa sổ chỉnh sửa"
                className="w-9 h-9 rounded-[8px] border border-[#222423]/14 bg-[#FAF9F6] hover:bg-[#EFECE4] flex items-center justify-center text-[#222423] cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              id="dish-editor-form"
              onSubmit={handleSaveDishModal}
              className="flex-1 overflow-y-auto p-4 sm:p-7 space-y-5"
            >
              {modalError && (
                <div
                  role="alert"
                  className="p-3.5 rounded-[8px] bg-[#B83B2B]/10 border border-[#B83B2B]/35 text-[#9A2E20] text-[13.5px]"
                >
                  {modalError}
                </div>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* Cột trái Modal: Khu tải ảnh & Xem trước thẻ món trực tiếp */}
                <div className="lg:col-span-5 space-y-4">
                  <div className="bg-[#FFFFFF] rounded-[12px] p-4 border border-[#222423]/10 shadow-2xs space-y-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <p className="m-0 text-[11.5px] uppercase tracking-[0.12em] font-semibold text-[#283E30]">
                          ✦ Xem trước trực tiếp
                        </p>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                            isTet
                              ? 'bg-[#9E1B1B]/12 text-[#9E1B1B]'
                              : 'bg-[#283E30]/10 text-[#283E30]'
                          }`}
                        >
                          {isTet ? 'Tết 2027' : 'Bản cũ'}
                        </span>
                      </div>
                      <div className="inline-flex p-0.5 rounded-[7px] bg-[#F7F5F0] border border-[#222423]/12">
                        <button
                          type="button"
                          onClick={() => setPreviewMode('card')}
                          className={`h-7 px-2.5 rounded-[5px] text-[11.5px] font-semibold border-0 cursor-pointer transition-colors ${
                            previewMode === 'card'
                              ? 'bg-[#283E30] text-[#FFFFFF]'
                              : 'bg-transparent text-[#4A4D4A] hover:text-[#222423]'
                          }`}
                        >
                          Thẻ ngoài (16:10)
                        </button>
                        <button
                          type="button"
                          onClick={() => setPreviewMode('detail')}
                          className={`h-7 px-2.5 rounded-[5px] text-[11.5px] font-semibold border-0 cursor-pointer transition-colors ${
                            previewMode === 'detail'
                              ? 'bg-[#283E30] text-[#FFFFFF]'
                              : 'bg-transparent text-[#4A4D4A] hover:text-[#222423]'
                          }`}
                        >
                          Chi tiết món (Popup)
                        </button>
                      </div>
                    </div>

                    {previewMode === 'card' ? (
                      <div
                        className={`p-3 rounded-[10px] border ${
                          isTet
                            ? 'bg-[#FDF7EC] border-[#D4A024]/35'
                            : 'bg-[#EFECE4] border-[#222423]/10'
                        }`}
                      >
                        <div
                          className={`rounded-[3px] border overflow-hidden ${
                            isTet
                              ? 'bg-[#FFFDF8] border-[#B82925]/20'
                              : 'bg-[#FAF9F5] border-[#222423]/10'
                          }`}
                        >
                          <div className="relative aspect-[16/10] bg-[#E6E2D8] overflow-hidden">
                            {dishForm.imageUrl ? (
                              <img
                                src={dishForm.imageUrl}
                                alt={dishForm.name || 'Xem trước ảnh món'}
                                className={`w-full h-full object-cover ${
                                  !dishForm.isAvailable ? 'opacity-65 grayscale-[35%]' : ''
                                }`}
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-[12.5px] text-[#6E716D]">
                                Chưa chọn ảnh thẻ ngoài
                              </div>
                            )}
                            {(!dishForm.isAvailable || dishForm.badgeText.trim()) && (
                              <span
                                className={`absolute top-2.5 left-2.5 -rotate-3 px-2.5 py-0.5 text-[10.5px] font-semibold shadow-2xs ${
                                  !dishForm.isAvailable
                                    ? 'bg-[#3A3D3B] text-[#FAF9F5] border border-[#3A3D3B]'
                                    : 'bg-[#FFFFFF] text-[#222423] border border-[#222423]'
                                }`}
                              >
                                {!dishForm.isAvailable
                                  ? 'Tạm hết mẻ'
                                  : dishForm.badgeText.trim()}
                              </span>
                            )}
                          </div>

                          <div className="p-3.5 space-y-1.5">
                            <p className="m-0 font-serif text-[17px] font-semibold text-[#222423]">
                              {dishForm.name.trim() || 'Tên món đặc sản'}
                            </p>
                            <p className="m-0 text-[11.5px] text-[#6E716D]">
                              Quy cách: {dishForm.weightOrUnit || 'Đòn 500g'}
                            </p>
                            {dishForm.description.trim() && (
                              <p className="m-0 text-[12px] text-[#4A4D4A] line-clamp-2">
                                {dishForm.description}
                              </p>
                            )}
                            <div className="pt-2 flex items-center justify-between gap-2">
                              <span className="price-num inline-flex items-center gap-1.5 h-7 px-2.5 rounded-full border border-[#222423]/40 bg-[#FFFFFF] text-[12px] font-semibold text-[#222423]">
                                <span className="w-1.5 h-1.5 rounded-full border border-[#222423]/60" />
                                <span>{formatVND(parsePriceDigits(dishForm.price))}</span>
                              </span>
                              {!dishForm.isAvailable ? (
                                <span className="h-7 px-2.5 rounded-[2px] bg-[#E5E3DC] border border-[#222423]/12 text-[#6E716D] text-[11.5px] font-medium inline-flex items-center">
                                  Tạm hết
                                </span>
                              ) : (
                                <span
                                  className={`h-7 px-2.5 rounded-[2px] text-[11.5px] font-medium inline-flex items-center border ${
                                    isTet
                                      ? 'bg-[#9E1B1B] border-[#E5B84B]/55 text-[#FFF9EC]'
                                      : 'bg-[#283E30] border-[#283E30] text-[#FFFFFF]'
                                  }`}
                                >
                                  + Thêm giỏ
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="rounded-[10px] border border-[#231F20]/15 overflow-hidden bg-[#FAF7F2] grid grid-cols-12">
                        <div className="col-span-5 relative bg-[#F2ECE1] min-h-[225px] border-r border-[#231F20]/10">
                          {(dishForm.detailImageUrl.trim() || dishForm.imageUrl) ? (
                            <img
                              src={dishForm.detailImageUrl.trim() || dishForm.imageUrl}
                              alt={dishForm.name || 'Xem trước ảnh chi tiết'}
                              className={`w-full h-full object-cover block ${
                                !dishForm.isAvailable ? 'opacity-65 grayscale-[35%]' : ''
                              }`}
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-[11px] text-[#6E716D] p-2 text-center">
                              Chưa có ảnh
                            </div>
                          )}
                          {(!dishForm.isAvailable || dishForm.badgeText.trim()) && (
                            <span
                              className={`absolute top-2 left-2 -rotate-2 px-2 py-0.5 text-[10px] font-semibold shadow-2xs ${
                                !dishForm.isAvailable
                                  ? 'bg-[#3A3D3B] text-[#FAF9F5]'
                                  : 'bg-[#FFFFFF] text-[#222423] border border-[#222423]'
                              }`}
                            >
                              {!dishForm.isAvailable
                                ? 'Tạm hết mẻ'
                                : dishForm.badgeText.trim()}
                            </span>
                          )}
                        </div>
                        <div className="col-span-7 p-3 flex flex-col justify-between gap-2 min-w-0">
                          <div className="space-y-1.5">
                            <p className="m-0 text-[10px] text-[#6A615B] leading-snug">
                              <span
                                className={`font-medium ${
                                  isTet ? 'text-[#9E1B1B]' : 'text-[#283E30]'
                                }`}
                              >
                                {dishForm.weightOrUnit || 'Quy cách'}
                              </span>
                              {!dishForm.isAvailable ? (
                                <span> · Tạm hết mẻ</span>
                              ) : dishForm.badgeText.trim() ? (
                                <>
                                  <span> · </span>
                                  <span
                                    className={`font-medium ${
                                      isTet ? 'text-[#9E1B1B]' : 'text-[#283E30]'
                                    }`}
                                  >
                                    {dishForm.badgeText.trim()}
                                  </span>
                                </>
                              ) : null}
                              {dishForm.isFeatured && dishForm.isAvailable && (
                                <span> · Món đặt nhiều</span>
                              )}
                            </p>
                            <p className="m-0 font-serif text-[15px] font-semibold leading-snug text-[#231F20]">
                              {dishForm.name.trim() || 'Tên món đặc sản'}
                            </p>
                            <p className="m-0 price-num font-serif text-[14.5px] font-bold text-[#B83B2B]">
                              {formatVND(parsePriceDigits(dishForm.price))}
                            </p>
                            <p className="m-0 text-[11px] leading-[1.45] text-[#4A433F] line-clamp-3">
                              {dishForm.description.trim() || 'Mô tả hương vị món ăn...'}
                            </p>
                            {dishForm.ingredients.trim() && (
                              <p className="m-0 pt-1 text-[10.5px] text-[#6A615B] line-clamp-2 border-t border-[#231F20]/8">
                                <strong className="text-[#231F20]">Nguyên liệu:</strong>{' '}
                                {dishForm.ingredients}
                              </p>
                            )}
                          </div>

                          <div className="pt-2 border-t border-[#231F20]/10">
                            {!dishForm.isAvailable ? (
                              <div className="h-7 rounded-[4px] bg-[#E5E3DC] border border-[#231F20]/12 text-[#6A615B] text-[10.5px] font-medium flex items-center justify-center">
                                Tạm hết mẻ hôm nay
                              </div>
                            ) : (
                              <div
                                className={`h-7 rounded-[4px] text-[#FAF7F2] text-[10.5px] font-medium flex items-center justify-center price-num ${
                                  isTet ? 'bg-[#C4251D]' : 'bg-[#B83B2B]'
                                }`}
                              >
                                Thêm vào giỏ — {formatVND(parsePriceDigits(dishForm.price))}
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    )}

                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                      onChange={handleDishPhotoUpload}
                      className="hidden"
                    />
                    <input
                      ref={detailFileInputRef}
                      type="file"
                      accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                      onChange={handleDishDetailPhotoUpload}
                      className="hidden"
                    />

                    <div className="space-y-2">
                      <button
                        type="button"
                        disabled={uploadingPhoto}
                        onClick={() => fileInputRef.current?.click()}
                        className="btn-step w-full min-h-10 py-2 px-3.5 rounded-[8px] bg-[#283E30] hover:bg-[#1E3024] disabled:opacity-60 text-[#FFFFFF] text-[13px] font-semibold inline-flex items-center justify-center gap-2 border-0 cursor-pointer"
                      >
                        <ImagePlus className="w-4 h-4 shrink-0" />
                        <span>
                          {uploadingPhoto
                            ? 'Đang căn khung 16:10...'
                            : 'Tải ảnh thẻ ngoài (ngang 16:10)'}
                        </span>
                      </button>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={uploadingDetailPhoto}
                          onClick={() => detailFileInputRef.current?.click()}
                          className="btn-step flex-1 min-h-9.5 py-2 px-3 rounded-[8px] border border-[#283E30]/35 bg-[#FAF9F6] hover:bg-[#EFECE4] disabled:opacity-60 text-[#283E30] text-[12.5px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <ImagePlus className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            {uploadingDetailPhoto
                              ? 'Đang căn khung dọc...'
                              : dishForm.detailImageUrl.trim()
                                ? 'Đổi ảnh chi tiết (dọc 4:5)'
                                : 'Tải riêng ảnh chi tiết (dọc 4:5)'}
                          </span>
                        </button>
                        {dishForm.detailImageUrl.trim() && (
                          <button
                            type="button"
                            onClick={() =>
                              setDishForm((prev) => ({ ...prev, detailImageUrl: '' }))
                            }
                            title="Bỏ ảnh chi tiết riêng để dùng chung ảnh thẻ ngoài"
                            className="h-9.5 px-2.5 rounded-[8px] border border-[#B83B2B]/30 bg-[#FFFFFF] text-[#B83B2B] text-[12px] font-medium cursor-pointer shrink-0"
                          >
                            Bỏ ảnh riêng
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="p-3 rounded-[8px] bg-[#FAF9F6] border border-[#283E30]/18 text-[11.5px] leading-[1.55] text-[#4A4D4A] space-y-1">
                      <p className="m-0 font-semibold text-[#283E30]">
                        2 định dạng ảnh hiển thị tự động:
                      </p>
                      <ul className="m-0 pl-4 space-y-0.5">
                        <li>
                          <strong className="text-[#222423]">Thẻ ngoài:</strong> ngang{' '}
                          <code className="font-semibold text-[#283E30]">1200×750 px (16:10)</code>.
                        </li>
                        <li>
                          <strong className="text-[#222423]">Popup chi tiết:</strong> dọc{' '}
                          <code className="font-semibold text-[#283E30]">960×1200 px (4:5)</code> — nếu không tải riêng sẽ tự dùng lại ảnh thẻ ngoài.
                        </li>
                      </ul>
                    </div>

                    <div>
                      <button
                        type="button"
                        onClick={() => setShowManualImageUrl((prev) => !prev)}
                        className="text-[12px] text-[#6E716D] hover:text-[#283E30] underline bg-transparent border-0 p-0 cursor-pointer"
                      >
                        {showManualImageUrl
                          ? 'Ẩn ô dán link ảnh'
                          : 'Hoặc dán link ảnh có sẵn (nâng cao)'}
                      </button>

                      {showManualImageUrl && (
                        <div className="mt-2 space-y-2">
                          <input
                            id="dish-image-url"
                            type="text"
                            aria-label="Đường dẫn ảnh thẻ ngoài"
                            value={dishForm.imageUrl}
                            onChange={(e) =>
                              setDishForm((prev) => ({
                                ...prev,
                                imageUrl: e.target.value,
                              }))
                            }
                            placeholder="Link ảnh thẻ ngoài (/uploads/... hoặc https://...)"
                            className={ADMIN_INPUT_CLASS}
                          />
                          <input
                            id="dish-detail-image-url"
                            type="text"
                            aria-label="Đường dẫn ảnh chi tiết món"
                            value={dishForm.detailImageUrl}
                            onChange={(e) =>
                              setDishForm((prev) => ({
                                ...prev,
                                detailImageUrl: e.target.value,
                              }))
                            }
                            placeholder="Link ảnh chi tiết riêng (để trống nếu dùng chung ảnh ngoài)"
                            className={ADMIN_INPUT_CLASS}
                          />
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Trạng thái mở bán & Nổi bật */}
                  <div className="bg-[#FFFFFF] rounded-[12px] p-4 border border-[#222423]/10 space-y-3">
                    <label className="flex items-center justify-between gap-3 cursor-pointer">
                      <span className="text-[13.5px] font-semibold text-[#222423]">
                        Đang còn hàng (cho khách đặt)
                      </span>
                      <input
                        type="checkbox"
                        checked={dishForm.isAvailable}
                        onChange={(e) =>
                          setDishForm((prev) => ({
                            ...prev,
                            isAvailable: e.target.checked,
                          }))
                        }
                        className="w-4.5 h-4.5 accent-[#283E30]"
                      />
                    </label>

                    <label className="flex items-center justify-between gap-3 cursor-pointer pt-2.5 border-t border-[#222423]/8">
                      <span className="text-[13.5px] font-semibold text-[#222423]">
                        Gắn sao Món nổi bật đầu trang
                      </span>
                      <input
                        type="checkbox"
                        checked={dishForm.isFeatured}
                        onChange={(e) =>
                          setDishForm((prev) => ({
                            ...prev,
                            isFeatured: e.target.checked,
                          }))
                        }
                        className="w-4.5 h-4.5 accent-[#283E30]"
                      />
                    </label>
                  </div>
                </div>

                {/* Cột phải Modal: Các trường thông tin chi tiết */}
                <div className="lg:col-span-7 bg-[#FFFFFF] rounded-[12px] p-4 sm:p-6 border border-[#222423]/10 shadow-2xs space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="sm:col-span-2">
                      <label htmlFor="dish-name" className={ADMIN_LABEL_CLASS}>
                        Tên món ăn <span className="text-[#B83B2B]">*</span>
                      </label>
                      <input
                        id="dish-name"
                        type="text"
                        required
                        value={dishForm.name}
                        onChange={(e) => handleDishNameChange(e.target.value)}
                        placeholder="VD: Giò lụa lá chuối Ước Lễ"
                        className={ADMIN_INPUT_CLASS}
                      />
                    </div>

                    <div>
                      <label htmlFor="dish-category" className={ADMIN_LABEL_CLASS}>
                        Nhóm danh mục <span className="text-[#B83B2B]">*</span>
                      </label>
                      <select
                        id="dish-category"
                        value={dishForm.categoryId}
                        onChange={(e) =>
                          setDishForm((prev) => ({
                            ...prev,
                            categoryId: Number(e.target.value),
                          }))
                        }
                        className={ADMIN_INPUT_CLASS}
                      >
                        {categories.map((cat) => (
                          <option key={cat.id} value={cat.id}>
                            {cat.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label htmlFor="dish-weight" className={ADMIN_LABEL_CLASS}>
                        Định lượng / Quy cách <span className="text-[#B83B2B]">*</span>
                      </label>
                      <input
                        id="dish-weight"
                        type="text"
                        required
                        value={dishForm.weightOrUnit}
                        onChange={(e) =>
                          setDishForm((prev) => ({
                            ...prev,
                            weightOrUnit: e.target.value,
                          }))
                        }
                        placeholder="VD: Đòn 500g, Hộp 10 cuốn"
                        className={ADMIN_INPUT_CLASS}
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label htmlFor="dish-price" className={ADMIN_LABEL_CLASS}>
                        Giá bán (VNĐ) <span className="text-[#B83B2B]">*</span>
                      </label>
                      <input
                        id="dish-price"
                        type="text"
                        inputMode="numeric"
                        required
                        value={dishForm.price}
                        onChange={(e) =>
                          setDishForm((prev) => ({
                            ...prev,
                            price: formatPriceDigits(e.target.value),
                          }))
                        }
                        placeholder="VD: 135.000"
                        className={`${ADMIN_INPUT_CLASS} price-num font-semibold`}
                      />
                      {parsePriceDigits(dishForm.price) > 0 && (
                        <p className="m-0 mt-1 text-[12px] font-medium text-[#283E30]">
                          Bằng chữ: {readVietnameseCurrency(parsePriceDigits(dishForm.price))}
                        </p>
                      )}
                    </div>

                    <div className="sm:col-span-2 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <label htmlFor="dish-badge" className="text-[12.5px] font-semibold tracking-[0.01em] text-[#222423]/90">
                          Nhãn tag góc ảnh (để trống để ẩn hoàn toàn)
                        </label>
                        {dishForm.badgeText.trim() && (
                          <button
                            type="button"
                            onClick={() =>
                              setDishForm((prev) => ({ ...prev, badgeText: '' }))
                            }
                            className="text-[12px] text-[#B83B2B] hover:underline bg-transparent border-0 p-0 cursor-pointer"
                          >
                            Không gắn nhãn
                          </button>
                        )}
                      </div>
                      <input
                        id="dish-badge"
                        type="text"
                        maxLength={60}
                        value={dishForm.badgeText}
                        onChange={(e) =>
                          setDishForm((prev) => ({ ...prev, badgeText: e.target.value }))
                        }
                        placeholder="Nhập nhãn tùy ý hoặc chọn nhanh bên dưới (để trống = không hiện tag)"
                        className={ADMIN_INPUT_CLASS}
                      />
                      <div className="flex flex-wrap gap-1.5">
                        {QUICK_BADGE_SUGGESTIONS.map((tag) => {
                          const selected = dishForm.badgeText.trim() === tag;
                          return (
                            <button
                              key={tag}
                              type="button"
                              onClick={() =>
                                setDishForm((prev) => ({
                                  ...prev,
                                  badgeText: selected ? '' : tag,
                                }))
                              }
                              className={`px-2.5 py-1 rounded-full text-[11.5px] font-medium border cursor-pointer transition-colors ${
                                selected
                                  ? 'bg-[#283E30] text-[#FFFFFF] border-[#283E30]'
                                  : 'bg-[#FAF9F6] text-[#4A4D4A] border-[#222423]/14 hover:border-[#283E30]/50'
                              }`}
                            >
                              {tag}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="sm:col-span-2">
                      <label htmlFor="dish-desc" className={ADMIN_LABEL_CLASS}>
                        Mô tả hương vị món ăn <span className="text-[#B83B2B]">*</span>
                      </label>
                      <textarea
                        id="dish-desc"
                        rows={3}
                        required
                        value={dishForm.description}
                        onChange={(e) =>
                          setDishForm((prev) => ({
                            ...prev,
                            description: e.target.value,
                          }))
                        }
                        placeholder="Giới thiệu nét đặc sắc của món ăn..."
                        className={ADMIN_TEXTAREA_CLASS}
                      />
                    </div>

                    <div>
                      <label htmlFor="dish-ingredients" className={ADMIN_LABEL_CLASS}>
                        Thành phần nguyên liệu
                      </label>
                      <textarea
                        id="dish-ingredients"
                        rows={2}
                        value={dishForm.ingredients}
                        onChange={(e) =>
                          setDishForm((prev) => ({
                            ...prev,
                            ingredients: e.target.value,
                          }))
                        }
                        className={ADMIN_TEXTAREA_CLASS}
                      />
                    </div>

                    <div>
                      <label htmlFor="dish-cooking" className={ADMIN_LABEL_CLASS}>
                        Cách dùng / Chiên hấp
                      </label>
                      <textarea
                        id="dish-cooking"
                        rows={2}
                        value={dishForm.cookingGuide}
                        onChange={(e) =>
                          setDishForm((prev) => ({
                            ...prev,
                            cookingGuide: e.target.value,
                          }))
                        }
                        className={ADMIN_TEXTAREA_CLASS}
                      />
                    </div>

                    <div>
                      <label htmlFor="dish-dipping" className={ADMIN_LABEL_CLASS}>
                        Gợi ý nước chấm
                      </label>
                      <textarea
                        id="dish-dipping"
                        rows={2}
                        value={dishForm.dippingNote}
                        onChange={(e) =>
                          setDishForm((prev) => ({
                            ...prev,
                            dippingNote: e.target.value,
                          }))
                        }
                        className={ADMIN_TEXTAREA_CLASS}
                      />
                    </div>

                    <div>
                      <label htmlFor="dish-storage" className={ADMIN_LABEL_CLASS}>
                        Hướng dẫn bảo quản
                      </label>
                      <textarea
                        id="dish-storage"
                        rows={2}
                        value={dishForm.storageNote}
                        onChange={(e) =>
                          setDishForm((prev) => ({
                            ...prev,
                            storageNote: e.target.value,
                          }))
                        }
                        className={ADMIN_TEXTAREA_CLASS}
                      />
                    </div>
                  </div>
                </div>
              </div>
            </form>

            <div className="px-5 sm:px-7 py-4 bg-[#FFFFFF] border-t border-[#222423]/10 flex items-center justify-end gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                disabled={savingDish}
                className="h-10 px-4 rounded-[8px] border border-[#222423]/16 bg-[#FAF9F6] hover:bg-[#EFECE4] text-[#222423] text-[13.5px] font-medium cursor-pointer"
              >
                Hủy bỏ
              </button>
              <button
                type="submit"
                form="dish-editor-form"
                disabled={savingDish || uploadingPhoto}
                className="btn-step h-10 px-5 rounded-[8px] bg-[#283E30] hover:bg-[#1E3024] disabled:opacity-60 text-[#FFFFFF] text-[13.5px] font-semibold border-0 cursor-pointer shadow-xs"
              >
                {savingDish
                  ? 'Đang lưu...'
                  : editingProduct
                    ? 'Lưu cập nhật món'
                    : 'Thêm vào thực đơn'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
