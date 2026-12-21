import {
  ArrowDown,
  ArrowUp,
  Check,
  ClipboardList,
  Eye,
  EyeOff,
  FileText,
  HelpCircle,
  ImagePlus,
  MapPin,
  MessageSquareText,
  Plus,
  Save,
  Sparkles,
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
  type ReactNode,
} from 'react';
import { useSiteSettings } from '../context/SiteSettingsContext';
import {
  BanhChungSvg,
  LiXiEnvelopeSvg,
  TetBlossomBranchSvg,
  TetCornerOrnamentSvg,
} from '../components/Tet2027Theme';
import { adminSaveSettings, adminUploadImage } from '../services/api';
import type { FaqItemConfig, SiteSettings } from '../types/shop';
import {
  ORDER_TEMPLATE_VARIABLES,
  PREORDER_TEMPLATE_VARIABLES,
  renderMessageTemplate,
  type TemplateVariableGroup,
  type TemplateVariableMeta,
} from '../utils/format';
import {
  ADMIN_INPUT_CLASS,
  ADMIN_LABEL_CLASS,
  ADMIN_TEXTAREA_CLASS,
  prepareAndResizeImage,
  validateImageFile,
} from './adminUtils';

interface ContentAndTemplatesTabProps {
  showToast: (message: string, tone?: 'success' | 'error') => void;
}

type SubSectionId = 'menu' | 'faq' | 'preorder' | 'visit' | 'templates' | 'tet';
type TemplateKind = 'order' | 'preorder';

const SUB_SECTIONS: Array<{
  id: SubSectionId;
  label: string;
  icon: typeof FileText;
}> = [
  { id: 'menu', label: 'Ghi chú Thực đơn', icon: UtensilsCrossed },
  { id: 'faq', label: 'Cẩm nang & FAQ', icon: HelpCircle },
  { id: 'preorder', label: 'Đặt cỗ · Số lượng', icon: ClipboardList },
  { id: 'visit', label: 'Đường đến (Visit)', icon: MapPin },
  { id: 'templates', label: 'Mẫu tin nhắn đơn', icon: MessageSquareText },
  { id: 'tet', label: 'Chủ đề Tết 2027', icon: Sparkles },
];

const VARIABLE_GROUP_STYLES: Record<
  TemplateVariableGroup,
  {
    chip: string;
    dot: string;
    groupLabel: string;
  }
> = {
  order: {
    chip: 'bg-[#283E30]/12 border-[#283E30]/30 text-[#283E30] hover:bg-[#283E30]/20',
    dot: 'bg-[#283E30]',
    groupLabel: 'Đơn & Món',
  },
  price: {
    chip: 'bg-[#B83B2B]/12 border-[#B83B2B]/32 text-[#B83B2B] hover:bg-[#B83B2B]/20',
    dot: 'bg-[#B83B2B]',
    groupLabel: 'Giá tiền',
  },
  customer: {
    chip: 'bg-[#D99B26]/18 border-[#D99B26]/45 text-[#7A5208] hover:bg-[#D99B26]/28',
    dot: 'bg-[#D99B26]',
    groupLabel: 'Khách hàng',
  },
  preorder: {
    chip: 'bg-[#EFECE4] border-[#222423]/25 text-[#222423] hover:bg-[#E5E0D5]',
    dot: 'bg-[#4A4D4A]',
    groupLabel: 'Yêu cầu đặt cỗ',
  },
};

function renderHighlightedTemplate(
  template: string,
  variables: TemplateVariableMeta[],
): ReactNode[] {
  const byKey = new Map(variables.map((v) => [v.key.toLowerCase(), v]));
  const parts = template.split(/(\{[a-z0-9_]+\})/gi);

  return parts.map((part, idx) => {
    const match = /^\{([a-z0-9_]+)\}$/i.exec(part);
    if (!match) {
      return <span key={idx}>{part}</span>;
    }

    const meta = byKey.get(match[1].toLowerCase());
    if (!meta) {
      return (
        <span
          key={idx}
          title="Biến này chưa được hỗ trợ — hãy chọn từ danh sách biến bên trên"
          className="inline-flex items-center px-1.5 py-0.5 mx-0.5 rounded-[5px] border border-dashed border-[#B83B2B]/60 bg-[#B83B2B]/8 text-[#B83B2B] text-[12px] font-semibold align-baseline"
        >
          {part}
        </span>
      );
    }

    const style = VARIABLE_GROUP_STYLES[meta.group];
    return (
      <span
        key={idx}
        title={`${meta.token}: ${meta.description}`}
        className={`inline-flex items-center gap-1 px-1.5 py-0.5 mx-0.5 rounded-[5px] border text-[12px] font-semibold align-baseline ${style.chip}`}
      >
        <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${style.dot}`} />
        <span>{meta.shortLabel}</span>
      </span>
    );
  });
}

export function ContentAndTemplatesTab({
  showToast,
}: ContentAndTemplatesTabProps) {
  const { settings, updateLocalSettings } = useSiteSettings();
  const [form, setForm] = useState<SiteSettings>(() => structuredClone(settings));
  const [activeSection, setActiveSection] = useState<SubSectionId>('menu');
  const [templateKind, setTemplateKind] = useState<TemplateKind>('order');
  const [previewFaqIdx, setPreviewFaqIdx] = useState<number | null>(0);
  const [previewTetWishIdx, setPreviewTetWishIdx] = useState<number | null>(0);
  const [saving, setSaving] = useState(false);
  const [uploadingPreOrderBg, setUploadingPreOrderBg] = useState(false);
  const [uploadingVisitImg, setUploadingVisitImg] = useState(false);

  const preOrderBgInputRef = useRef<HTMLInputElement | null>(null);
  const visitImgInputRef = useRef<HTMLInputElement | null>(null);
  const templateTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    setForm(structuredClone(settings));
  }, [settings]);

  const isDirty = useMemo(
    () => JSON.stringify(form) !== JSON.stringify(settings),
    [form, settings],
  );

  const handleSave = async () => {
    setSaving(true);
    try {
      const cleanedFaq: FaqItemConfig[] = form.faqItems
        .map((item, idx) => ({
          id: item.id || `faq-${idx + 1}`,
          question: item.question.trim(),
          answer: item.answer.trim(),
        }))
        .filter((item) => item.question.length > 0 && item.answer.length > 0);

      const payload: SiteSettings = {
        ...form,
        faqItems: cleanedFaq,
        preOrderBullets: form.preOrderBullets
          .map((b) => b.trim())
          .filter(Boolean),
        preOrderSteps: form.preOrderSteps.map((s) => s.trim()).filter(Boolean),
        preOrderTypes: form.preOrderTypes.map((t) => t.trim()).filter(Boolean),
      };

      const saved = await adminSaveSettings(payload);
      updateLocalSettings(saved);
      setForm(structuredClone(saved));
      showToast('Đã lưu nội dung & mẫu tin nhắn thành công.');
    } catch (err) {
      showToast(
        err instanceof Error
          ? err.message
          : 'Không thể lưu thay đổi lúc này. Vui lòng thử lại.',
        'error',
      );
    } finally {
      setSaving(false);
    }
  };

  const handleUploadPreOrderBg = async (e: ChangeEvent<HTMLInputElement>) => {
    const rawFile = e.target.files?.[0];
    e.target.value = '';
    if (!rawFile) return;

    const errMsg = validateImageFile(rawFile);
    if (errMsg) {
      showToast(errMsg, 'error');
      return;
    }

    setUploadingPreOrderBg(true);
    try {
      const prepared = await prepareAndResizeImage(rawFile, {
        targetWidth: 1600,
        targetHeight: 900,
        mode: 'cover',
      });
      const res = await adminUploadImage(prepared);
      setForm((prev) => ({ ...prev, preOrderBgImage: res.url }));
      showToast('Đã tải ảnh nền mục Đặt cỗ lên thành công.');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Tải ảnh nền thất bại.',
        'error',
      );
    } finally {
      setUploadingPreOrderBg(false);
    }
  };

  const handleUploadVisitImage = async (e: ChangeEvent<HTMLInputElement>) => {
    const rawFile = e.target.files?.[0];
    e.target.value = '';
    if (!rawFile) return;

    const errMsg = validateImageFile(rawFile);
    if (errMsg) {
      showToast(errMsg, 'error');
      return;
    }

    setUploadingVisitImg(true);
    try {
      const prepared = await prepareAndResizeImage(rawFile, {
        targetWidth: 1200,
        targetHeight: 750,
        mode: 'cover',
      });
      const res = await adminUploadImage(prepared);
      setForm((prev) => ({ ...prev, visitImageUrl: res.url }));
      showToast('Đã tải ảnh quầy bếp (mục Đường đến) lên thành công.');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Tải ảnh quầy bếp thất bại.',
        'error',
      );
    } finally {
      setUploadingVisitImg(false);
    }
  };

  const handleAddFaq = () => {
    const newItem: FaqItemConfig = {
      id: `faq-${Date.now()}`,
      question: '',
      answer: '',
    };
    setForm((prev) => ({ ...prev, faqItems: [...prev.faqItems, newItem] }));
  };

  const handleUpdateFaq = (
    idx: number,
    field: 'question' | 'answer',
    value: string,
  ) => {
    setForm((prev) => ({
      ...prev,
      faqItems: prev.faqItems.map((item, i) =>
        i === idx ? { ...item, [field]: value } : item,
      ),
    }));
  };

  const handleMoveFaq = (idx: number, direction: -1 | 1) => {
    setForm((prev) => {
      const target = idx + direction;
      if (target < 0 || target >= prev.faqItems.length) return prev;
      const next = [...prev.faqItems];
      const [moved] = next.splice(idx, 1);
      next.splice(target, 0, moved);
      return { ...prev, faqItems: next };
    });
  };

  const handleDeleteFaq = (idx: number) => {
    setForm((prev) => ({
      ...prev,
      faqItems: prev.faqItems.filter((_, i) => i !== idx),
    }));
  };

  const handleStringListChange = (
    key: 'preOrderBullets' | 'preOrderSteps' | 'preOrderTypes',
    idx: number,
    value: string,
  ) => {
    setForm((prev) => ({
      ...prev,
      [key]: prev[key].map((item, i) => (i === idx ? value : item)),
    }));
  };

  const handleStringListAdd = (
    key: 'preOrderBullets' | 'preOrderSteps' | 'preOrderTypes',
  ) => {
    setForm((prev) => ({ ...prev, [key]: [...prev[key], ''] }));
  };

  const handleStringListDelete = (
    key: 'preOrderBullets' | 'preOrderSteps' | 'preOrderTypes',
    idx: number,
  ) => {
    setForm((prev) => ({
      ...prev,
      [key]: prev[key].filter((_, i) => i !== idx),
    }));
  };

  const activeTemplateField: 'orderMessageTemplate' | 'preOrderMessageTemplate' =
    templateKind === 'order' ? 'orderMessageTemplate' : 'preOrderMessageTemplate';

  const activeTemplateValue = form[activeTemplateField];

  const activeVariables =
    templateKind === 'order'
      ? ORDER_TEMPLATE_VARIABLES
      : PREORDER_TEMPLATE_VARIABLES;

  const handleInsertVariable = (token: string) => {
    const el = templateTextareaRef.current;
    const current = form[activeTemplateField];

    if (!el) {
      setForm((prev) => ({
        ...prev,
        [activeTemplateField]: `${current}${token}`,
      }));
      return;
    }

    const start = el.selectionStart ?? current.length;
    const end = el.selectionEnd ?? current.length;
    const nextValue = `${current.slice(0, start)}${token}${current.slice(end)}`;

    setForm((prev) => ({
      ...prev,
      [activeTemplateField]: nextValue,
    }));

    window.requestAnimationFrame(() => {
      el.focus();
      const nextPos = start + token.length;
      el.setSelectionRange(nextPos, nextPos);
    });
  };

  const sampleRenderedMessage = useMemo(() => {
    const brandUpper = (form.brandName || 'LENA LE').toUpperCase();
    if (templateKind === 'order') {
      return renderMessageTemplate(activeTemplateValue, {
        ten_quan: brandUpper,
        so_luong_mon: '2',
        danh_sach_mon: [
          '1. Giò lụa lá chuối Ước Lễ (Đòn 500g) × 1 = 135.000₫',
          '2. Nem tôm đất chưa rán (Hộp 10 cuốn lớn) × 1 = 125.000₫',
        ].join('\n'),
        tong_tien: '260.000₫',
        ten_khach: 'Nguyễn Minh Anh',
        so_dien_thoai: form.hotline || '0962835015',
        dia_chi: form.district || 'Khu đô thị Văn Quán, Hà Đông, Hà Nội',
        ghi_chu:
          'Hình thức: Giao tận nơi · Khung giờ: Mẻ chiều nóng · Thanh toán: Tiền mặt (COD)',
      });
    }

    return renderMessageTemplate(activeTemplateValue, {
      ten_quan: brandUpper,
      ten_khach: 'Nguyễn Minh Anh',
      so_dien_thoai: form.hotline || '0962835015',
      loai_yeu_cau:
        form.preOrderTypes[0] || 'Đặt mâm cỗ cúng / giỗ chạp gia đình',
      noi_dung_yeu_cau:
        'Cần 3 đòn giò lụa 1kg buộc lạt đỏ và 4 hộp nem tôm, giao sáng Thứ Bảy lúc 08:30.',
    });
  }, [
    activeTemplateValue,
    form.brandName,
    form.district,
    form.hotline,
    form.preOrderTypes,
    templateKind,
  ]);

  const hasMenuFooter =
    form.menuFooterNote.trim().length > 0 ||
    form.menuFooterHighlight.trim().length > 0;

  return (
    <div className="space-y-5 pb-24">
      {/* Đầu mục + Thanh chuyển 4 khu vực dạng Pill đồng bộ Dashboard */}
      <div className="bg-[#FFFFFF] rounded-[12px] p-4 sm:p-5 border border-[#222423]/10 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="m-0 font-serif text-[20px] sm:text-[22px] text-[#222423]">
              Nội dung trang &amp; Mẫu tin nhắn đơn
            </h2>
            <p className="m-0 mt-1 text-[13px] text-[#6E716D]">
              Sửa, xóa hoặc ẩn trực tiếp ghi chú Thực đơn, câu hỏi FAQ, khu vực
              Đặt cỗ và mẫu tin nhắn Zalo / Facebook.
            </p>
          </div>
          <button
            type="button"
            disabled={saving || !isDirty}
            onClick={() => void handleSave()}
            className="btn-step h-10 px-4 rounded-[8px] bg-[#283E30] hover:bg-[#1E3024] disabled:opacity-45 text-[#FFFFFF] text-[13.5px] font-semibold inline-flex items-center justify-center gap-2 border-0 cursor-pointer shrink-0"
          >
            <Save className="w-4 h-4 shrink-0" />
            <span>{saving ? 'Đang lưu...' : 'Lưu thay đổi'}</span>
          </button>
        </div>

        <div
          role="tablist"
          aria-label="Chọn khu vực chỉnh sửa"
          className="flex flex-wrap items-center gap-2 pt-3 border-t border-[#222423]/8"
        >
          {SUB_SECTIONS.map((sec) => {
            const Icon = sec.icon;
            const active = activeSection === sec.id;
            return (
              <button
                key={sec.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveSection(sec.id)}
                className={`h-9.5 px-3.5 rounded-full text-[13px] font-medium inline-flex items-center gap-1.5 border cursor-pointer transition-colors ${
                  active
                    ? 'bg-[#283E30] text-[#FFFFFF] border-[#283E30]'
                    : 'bg-[#FAF9F6] text-[#222423] border-[#222423]/14 hover:border-[#283E30]/50'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{sec.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* MỤC 1: GHI CHÚ & TIÊU ĐỀ THỰC ĐƠN */}
      {activeSection === 'menu' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          <div className="xl:col-span-7 space-y-5">
            <div className="bg-[#FFFFFF] rounded-[12px] p-5 sm:p-6 border border-[#222423]/10 shadow-xs space-y-4">
              <div>
                <h3 className="m-0 font-serif text-[18px] text-[#222423]">
                  Tiêu đề &amp; Hướng dẫn đầu bảng Thực đơn
                </h3>
                <p className="m-0 mt-1 text-[12.5px] text-[#6E716D]">
                  Món ăn và danh mục vẫn chỉnh sửa trực tiếp ở tab{' '}
                  <strong className="text-[#222423]">Thực đơn &amp; Mẻ hàng</strong>.
                </p>
              </div>

              <div>
                <label htmlFor="menu-title" className={ADMIN_LABEL_CLASS}>
                  Tiêu đề mục Thực đơn
                </label>
                <input
                  id="menu-title"
                  type="text"
                  value={form.menuTitle}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, menuTitle: e.target.value }))
                  }
                  placeholder="VD: Thực đơn"
                  className={ADMIN_INPUT_CLASS}
                />
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label htmlFor="menu-desc" className="text-[12.5px] font-semibold text-[#222423]/90">
                    Đoạn hướng dẫn ngắn (để trống để ẩn)
                  </label>
                  {form.menuDescription.trim() && (
                    <button
                      type="button"
                      onClick={() =>
                        setForm((prev) => ({ ...prev, menuDescription: '' }))
                      }
                      className="text-[12px] text-[#B83B2B] hover:underline bg-transparent border-0 p-0 cursor-pointer"
                    >
                      Xóa trống
                    </button>
                  )}
                </div>
                <textarea
                  id="menu-desc"
                  rows={2}
                  value={form.menuDescription}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      menuDescription: e.target.value,
                    }))
                  }
                  className={ADMIN_TEXTAREA_CLASS}
                />
              </div>
            </div>

            <div className="bg-[#FFFFFF] rounded-[12px] p-5 sm:p-6 border border-[#222423]/10 shadow-xs space-y-4">
              <div>
                <h3 className="m-0 font-serif text-[18px] text-[#222423]">
                  Dòng ghi chú chân bảng Thực đơn
                </h3>
                <p className="m-0 mt-1 text-[12.5px] text-[#6E716D]">
                  Xóa trống cả 2 ô bên dưới nếu bạn muốn ẩn hoàn toàn thanh ghi
                  chú dưới cùng của bảng giá.
                </p>
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label htmlFor="menu-footer-note" className="text-[12.5px] font-semibold text-[#222423]/90">
                    Ghi chú bên trái (cam kết / đóng gói)
                  </label>
                  {form.menuFooterNote.trim() && (
                    <button
                      type="button"
                      onClick={() =>
                        setForm((prev) => ({ ...prev, menuFooterNote: '' }))
                      }
                      className="text-[12px] text-[#B83B2B] hover:underline bg-transparent border-0 p-0 cursor-pointer"
                    >
                      Xóa trống
                    </button>
                  )}
                </div>
                <textarea
                  id="menu-footer-note"
                  rows={2}
                  value={form.menuFooterNote}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      menuFooterNote: e.target.value,
                    }))
                  }
                  placeholder="VD: * Tất cả sản phẩm đều không hàn the..."
                  className={ADMIN_TEXTAREA_CLASS}
                />
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label htmlFor="menu-footer-highlight" className="text-[12.5px] font-semibold text-[#222423]/90">
                    Điểm nhấn bên phải (chữ màu nhấn nổi bật)
                  </label>
                  {form.menuFooterHighlight.trim() && (
                    <button
                      type="button"
                      onClick={() =>
                        setForm((prev) => ({ ...prev, menuFooterHighlight: '' }))
                      }
                      className="text-[12px] text-[#B83B2B] hover:underline bg-transparent border-0 p-0 cursor-pointer"
                    >
                      Xóa trống
                    </button>
                  )}
                </div>
                <input
                  id="menu-footer-highlight"
                  type="text"
                  value={form.menuFooterHighlight}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      menuFooterHighlight: e.target.value,
                    }))
                  }
                  placeholder="VD: Miễn phí túi đá gel giữ lạnh nội thành"
                  className={ADMIN_INPUT_CLASS}
                />
              </div>
            </div>
          </div>

          {/* Cột phải: Xem trước chân bảng Thực đơn (đồng bộ Tết 2027 / Bản cũ) */}
          <div className="xl:col-span-5 xl:sticky xl:top-6 space-y-4">
            <div className="bg-[#FFFFFF] rounded-[12px] p-5 border border-[#222423]/10 shadow-xs space-y-4">
              <div className="flex items-center justify-between gap-2">
                <p className="m-0 text-[11px] uppercase tracking-[0.14em] font-semibold text-[#283E30]">
                  ✦ Xem trước mục Thực đơn
                </p>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10.5px] font-semibold ${
                    form.tetThemeEnabled
                      ? 'bg-[#9E1B1B]/12 text-[#9E1B1B]'
                      : 'bg-[#283E30]/10 text-[#283E30]'
                  }`}
                >
                  {form.tetThemeEnabled ? 'Chủ đề Tết 2027' : 'Bản thường'}
                </span>
              </div>

              <div
                className={`p-4 rounded-[8px] border space-y-3 ${
                  form.tetThemeEnabled
                    ? 'bg-[#F7EAD3] border-[#D4A024]/35'
                    : 'bg-[#EFECE4] border-[#222423]/10'
                }`}
              >
                <div>
                  <p
                    className={`m-0 text-[10px] uppercase tracking-[0.14em] font-semibold ${
                      form.tetThemeEnabled ? 'text-[#9E1B1B]' : 'text-[#283E30]'
                    }`}
                  >
                    ✦ MENU
                  </p>
                  <p className="m-0 mt-0.5 font-serif text-[22px] text-[#222423]">
                    {form.menuTitle.trim() || 'Thực đơn'}
                  </p>
                  {form.menuDescription.trim() && (
                    <p className="m-0 mt-1 text-[12.5px] leading-[1.55] text-[#4A4D4A]">
                      {form.menuDescription}
                    </p>
                  )}
                </div>

                <div
                  className={`relative overflow-hidden rounded-[6px] p-4 ${
                    form.tetThemeEnabled
                      ? 'bg-[#FFFDF8] border-2 border-[#D4A024]/55'
                      : 'bg-[#FFFFFF] border border-[#222423]/10'
                  }`}
                >
                  {form.tetThemeEnabled && (
                    <>
                      <TetCornerOrnamentSvg position="tl" sizeClass="w-5 h-5" />
                      <TetCornerOrnamentSvg position="tr" sizeClass="w-5 h-5" />
                      <TetCornerOrnamentSvg position="bl" sizeClass="w-5 h-5" />
                      <TetCornerOrnamentSvg position="br" sizeClass="w-5 h-5" />
                      <TetBlossomBranchSvg
                        variant="mai"
                        className="pointer-events-none absolute top-0 right-0 w-24 h-16 opacity-75"
                      />
                    </>
                  )}
                  <div
                    className={`relative z-10 py-2 text-[12px] text-[#6E716D] border-b border-dashed ${
                      form.tetThemeEnabled
                        ? 'border-[#D4A024]/50'
                        : 'border-[#222423]/15'
                    }`}
                  >
                    Danh sách món &amp; bảng giá hiển thị ở đây...
                  </div>

                  {hasMenuFooter ? (
                    <div className="relative z-10 pt-3 text-[11.5px] leading-[1.5] text-[#6E716D] flex flex-col gap-1.5">
                      <div className="flex items-center gap-2">
                        {form.tetThemeEnabled && (
                          <BanhChungSvg className="w-6 h-6 shrink-0" />
                        )}
                        {form.menuFooterNote.trim() && (
                          <span>{form.menuFooterNote}</span>
                        )}
                      </div>
                      {form.menuFooterHighlight.trim() && (
                        <span
                          className={`font-semibold ${
                            form.tetThemeEnabled
                              ? 'text-[#9E1B1B]'
                              : 'text-[#283E30]'
                          }`}
                        >
                          {form.menuFooterHighlight}
                        </span>
                      )}
                    </div>
                  ) : (
                    <p className="relative z-10 m-0 pt-3 text-[11.5px] italic text-[#6E716D]">
                      Thanh ghi chú chân bảng đang được ẩn (cả 2 ô đều trống).
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MỤC 2: CẨM NANG & FAQ */}
      {activeSection === 'faq' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          <div className="xl:col-span-7 space-y-5">
            <div className="bg-[#FFFFFF] rounded-[12px] p-5 sm:p-6 border border-[#222423]/10 shadow-xs space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="m-0 font-serif text-[18px] text-[#222423]">
                    Hiển thị &amp; Tiêu đề Cẩm nang FAQ
                  </h3>
                  <p className="m-0 mt-0.5 text-[12.5px] text-[#6E716D]">
                    Tắt công tắc bên phải nếu bạn muốn ẩn hoàn toàn mục FAQ khỏi
                    trang khách.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    setForm((prev) => ({ ...prev, faqEnabled: !prev.faqEnabled }))
                  }
                  className={`h-9 px-3.5 rounded-full text-[12.5px] font-semibold inline-flex items-center gap-1.5 border cursor-pointer transition-colors ${
                    form.faqEnabled
                      ? 'bg-[#283E30] text-[#FFFFFF] border-[#283E30]'
                      : 'bg-[#EFECE4] text-[#4A4D4A] border-[#222423]/18'
                  }`}
                >
                  {form.faqEnabled ? (
                    <>
                      <Eye className="w-3.5 h-3.5" />
                      <span>Đang hiển thị</span>
                    </>
                  ) : (
                    <>
                      <EyeOff className="w-3.5 h-3.5" />
                      <span>Đang ẩn mục FAQ</span>
                    </>
                  )}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label htmlFor="faq-eyebrow" className={ADMIN_LABEL_CLASS}>
                    Nhãn nhỏ phía trên
                  </label>
                  <input
                    id="faq-eyebrow"
                    type="text"
                    value={form.faqEyebrow}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, faqEyebrow: e.target.value }))
                    }
                    className={ADMIN_INPUT_CLASS}
                  />
                </div>
                <div>
                  <label htmlFor="faq-title" className={ADMIN_LABEL_CLASS}>
                    Tiêu đề chính
                  </label>
                  <input
                    id="faq-title"
                    type="text"
                    value={form.faqTitle}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, faqTitle: e.target.value }))
                    }
                    className={ADMIN_INPUT_CLASS}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="faq-desc" className={ADMIN_LABEL_CLASS}>
                  Đoạn mô tả bên dưới tiêu đề
                </label>
                <textarea
                  id="faq-desc"
                  rows={2}
                  value={form.faqDescription}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      faqDescription: e.target.value,
                    }))
                  }
                  className={ADMIN_TEXTAREA_CLASS}
                />
              </div>
            </div>

            <div className="bg-[#FFFFFF] rounded-[12px] p-5 sm:p-6 border border-[#222423]/10 shadow-xs space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h3 className="m-0 font-serif text-[18px] text-[#222423]">
                    Danh sách câu hỏi ({form.faqItems.length})
                  </h3>
                  <p className="m-0 mt-0.5 text-[12.5px] text-[#6E716D]">
                    Mã số Q.01, Q.02... sẽ tự động đánh lại theo thứ tự bạn sắp
                    xếp.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleAddFaq}
                  className="btn-step h-9 px-3.5 rounded-[8px] bg-[#283E30] hover:bg-[#1E3024] text-[#FFFFFF] text-[13px] font-semibold inline-flex items-center gap-1.5 border-0 cursor-pointer shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  <span>Thêm câu hỏi</span>
                </button>
              </div>

              {form.faqItems.length === 0 ? (
                <div className="p-6 rounded-[10px] bg-[#FAF9F6] border border-dashed border-[#222423]/20 text-center text-[13px] text-[#6E716D]">
                  Chưa có câu hỏi nào. Khi để trống danh sách, mục FAQ sẽ tự ẩn
                  khỏi trang bán hàng.
                </div>
              ) : (
                <div className="space-y-3.5">
                  {form.faqItems.map((item, idx) => (
                    <div
                      key={item.id}
                      className="p-4 rounded-[10px] bg-[#FAF9F6] border border-[#222423]/12 space-y-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="price-num px-2.5 py-0.5 rounded-full bg-[#283E30]/12 text-[#283E30] text-[12px] font-semibold">
                          Q.{String(idx + 1).padStart(2, '0')}
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => handleMoveFaq(idx, -1)}
                            title="Đưa lên trên"
                            className="w-8 h-8 rounded-[6px] border border-[#222423]/14 bg-[#FFFFFF] hover:bg-[#EFECE4] disabled:opacity-35 inline-flex items-center justify-center text-[#222423] cursor-pointer"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === form.faqItems.length - 1}
                            onClick={() => handleMoveFaq(idx, 1)}
                            title="Đưa xuống dưới"
                            className="w-8 h-8 rounded-[6px] border border-[#222423]/14 bg-[#FFFFFF] hover:bg-[#EFECE4] disabled:opacity-35 inline-flex items-center justify-center text-[#222423] cursor-pointer"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteFaq(idx)}
                            title="Xóa câu hỏi này"
                            className="w-8 h-8 rounded-[6px] border border-[#B83B2B]/25 bg-[#FFFFFF] hover:bg-[#B83B2B] hover:text-[#FFFFFF] inline-flex items-center justify-center text-[#B83B2B] cursor-pointer transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <div>
                        <label className={ADMIN_LABEL_CLASS}>Câu hỏi</label>
                        <input
                          type="text"
                          value={item.question}
                          onChange={(e) =>
                            handleUpdateFaq(idx, 'question', e.target.value)
                          }
                          placeholder="Nhập nội dung câu hỏi khách hay hỏi..."
                          className={ADMIN_INPUT_CLASS}
                        />
                      </div>

                      <div>
                        <label className={ADMIN_LABEL_CLASS}>Câu trả lời</label>
                        <textarea
                          rows={3}
                          value={item.answer}
                          onChange={(e) =>
                            handleUpdateFaq(idx, 'answer', e.target.value)
                          }
                          placeholder="Nhập hướng dẫn / câu trả lời rõ ràng của bếp..."
                          className={ADMIN_TEXTAREA_CLASS}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Cột phải: Xem trước FAQ */}
          <div className="xl:col-span-5 xl:sticky xl:top-6">
            <div className="bg-[#FFFFFF] rounded-[12px] p-5 border border-[#222423]/10 shadow-xs space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <p className="m-0 text-[11px] uppercase tracking-[0.14em] font-semibold text-[#283E30]">
                  ✦ Xem trước mục FAQ
                </p>
                <div className="flex items-center gap-1.5">
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10.5px] font-semibold ${
                      form.tetThemeEnabled
                        ? 'bg-[#9E1B1B]/12 text-[#9E1B1B]'
                        : 'bg-[#283E30]/10 text-[#283E30]'
                    }`}
                  >
                    {form.tetThemeEnabled ? 'Tết 2027' : 'Bản cũ'}
                  </span>
                  {!form.faqEnabled && (
                    <span className="px-2 py-0.5 rounded-full bg-[#B83B2B]/12 text-[#B83B2B] text-[11px] font-semibold">
                      Đang ẩn trên web
                    </span>
                  )}
                </div>
              </div>

              <div
                className={`p-4 rounded-[8px] border space-y-3 transition-opacity ${
                  form.tetThemeEnabled
                    ? 'bg-[#F7EAD3] border-[#D4A024]/35'
                    : 'bg-[#EFECE4] border-[#222423]/10'
                } ${form.faqEnabled ? 'opacity-100' : 'opacity-50'}`}
              >
                <div className="space-y-1.5">
                  {form.faqEyebrow.trim() && (
                    <p
                      className={`m-0 text-[10px] uppercase tracking-[0.14em] font-semibold ${
                        form.tetThemeEnabled ? 'text-[#9E1B1B]' : 'text-[#283E30]'
                      }`}
                    >
                      ✦ {form.faqEyebrow}
                    </p>
                  )}
                  <p className="m-0 font-serif text-[20px] text-[#222423] whitespace-pre-line">
                    {form.faqTitle || 'Câu hỏi thường gặp'}
                  </p>
                  {form.faqDescription.trim() && (
                    <p className="m-0 text-[12px] leading-[1.55] text-[#4A4D4A]">
                      {form.faqDescription}
                    </p>
                  )}
                  <span
                    className={`mt-1 inline-flex items-center gap-1.5 h-8 px-3 rounded-[3px] text-[11.5px] font-medium border ${
                      form.tetThemeEnabled
                        ? 'bg-[#5E1212] border-[#E5B84B]/45 text-[#FFF9EC]'
                        : 'bg-[#222423] border-[#222423] text-[#FFFFFF]'
                    }`}
                  >
                    <span className="price-num">Gọi hỏi {form.hotline}</span>
                  </span>
                </div>

                <div className="space-y-2">
                  {form.faqItems.map((item, idx) => {
                    const isOpen = previewFaqIdx === idx;
                    const code = `Q.${String(idx + 1).padStart(2, '0')}`;
                    return (
                      <div
                        key={item.id}
                        className={`rounded-[6px] overflow-hidden ${
                          form.tetThemeEnabled
                            ? isOpen
                              ? 'bg-[#FFFDF8] border border-[#D4A024]/60 border-l-4 border-l-[#9E1B1B]'
                              : 'bg-[#FFFDF8] border border-[#D4A024]/35'
                            : 'bg-[#FFFFFF] border border-[#222423]/10'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => setPreviewFaqIdx(isOpen ? null : idx)}
                          className="w-full px-3 py-2.5 flex items-center justify-between gap-2 text-left bg-transparent border-0 cursor-pointer"
                        >
                          <span className="text-[12.5px] font-semibold text-[#222423] line-clamp-2 flex items-center gap-1.5">
                            {form.tetThemeEnabled ? (
                              <span className="price-num shrink-0 px-1.5 py-0.5 rounded-[3px] bg-[#9E1B1B] border border-[#E5B84B] text-[#F7D57E] font-serif text-[10.5px] font-bold">
                                {code}
                              </span>
                            ) : (
                              <span className="price-num font-serif text-[#6E716D]">
                                {code}
                              </span>
                            )}
                            <span>{item.question.trim() || '(Chưa nhập câu hỏi)'}</span>
                          </span>
                          <span
                            aria-hidden="true"
                            className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 transition-transform ${
                              isOpen
                                ? form.tetThemeEnabled
                                  ? 'rotate-45 bg-[#9E1B1B] text-[#F7D57E] border-[#E5B84B]'
                                  : 'rotate-45 bg-[#283E30] text-[#FFFFFF] border-[#283E30]'
                                : form.tetThemeEnabled
                                  ? 'border-[#D4A024]/60 text-[#9E1B1B]'
                                  : 'border-[#222423]/15 text-[#222423]'
                            }`}
                          >
                            <Plus className="w-3 h-3" />
                          </span>
                        </button>
                        {isOpen && (
                          <div className="px-3 pb-2.5 pt-1.5 border-t border-[#222423]/8 text-[12px] leading-[1.55] text-[#4A4D4A] whitespace-pre-line">
                            {item.answer.trim() || '(Chưa nhập câu trả lời)'}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MỤC 3: ĐẶT MÂM CỖ · ĐƠN SỐ LƯỢNG */}
      {activeSection === 'preorder' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          <div className="xl:col-span-7 space-y-5">
            <div className="bg-[#FFFFFF] rounded-[12px] p-5 sm:p-6 border border-[#222423]/10 shadow-xs space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="m-0 font-serif text-[18px] text-[#222423]">
                    Nội dung khu vực Đặt mâm cỗ · Số lượng
                  </h3>
                  <p className="m-0 mt-0.5 text-[12.5px] text-[#6E716D]">
                    Chỉnh sửa toàn bộ chữ, ảnh nền, cam kết và nút tắt/bật khu
                    vực đặt trước.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setForm((prev) => ({
                      ...prev,
                      preOrderEnabled: !prev.preOrderEnabled,
                    }))
                  }
                  className={`h-9 px-3.5 rounded-full text-[12.5px] font-semibold inline-flex items-center gap-1.5 border cursor-pointer transition-colors ${
                    form.preOrderEnabled
                      ? 'bg-[#283E30] text-[#FFFFFF] border-[#283E30]'
                      : 'bg-[#EFECE4] text-[#4A4D4A] border-[#222423]/18'
                  }`}
                >
                  {form.preOrderEnabled ? (
                    <>
                      <Eye className="w-3.5 h-3.5" />
                      <span>Đang hiển thị</span>
                    </>
                  ) : (
                    <>
                      <EyeOff className="w-3.5 h-3.5" />
                      <span>Đang ẩn mục này</span>
                    </>
                  )}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className={ADMIN_LABEL_CLASS}>Nhãn nhỏ</label>
                  <input
                    type="text"
                    value={form.preOrderEyebrow}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        preOrderEyebrow: e.target.value,
                      }))
                    }
                    className={ADMIN_INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className={ADMIN_LABEL_CLASS}>Tiêu đề dòng 1</label>
                  <input
                    type="text"
                    value={form.preOrderTitleLine1}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        preOrderTitleLine1: e.target.value,
                      }))
                    }
                    className={ADMIN_INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className={ADMIN_LABEL_CLASS}>Tiêu đề dòng 2</label>
                  <input
                    type="text"
                    value={form.preOrderTitleLine2}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        preOrderTitleLine2: e.target.value,
                      }))
                    }
                    className={ADMIN_INPUT_CLASS}
                  />
                </div>
              </div>

              <div>
                <label className={ADMIN_LABEL_CLASS}>Câu mở đầu nổi bật</label>
                <textarea
                  rows={2}
                  value={form.preOrderSubtitle}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      preOrderSubtitle: e.target.value,
                    }))
                  }
                  className={ADMIN_TEXTAREA_CLASS}
                />
              </div>

              <div>
                <label className={ADMIN_LABEL_CLASS}>Đoạn mô tả chi tiết</label>
                <textarea
                  rows={3}
                  value={form.preOrderDescription}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      preOrderDescription: e.target.value,
                    }))
                  }
                  className={ADMIN_TEXTAREA_CLASS}
                />
              </div>

              {/* Ảnh nền */}
              <div className="p-3.5 rounded-[10px] bg-[#FAF9F6] border border-[#222423]/12 flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="m-0 text-[12.5px] font-semibold text-[#222423]">
                    Ảnh nền khu vực Đặt cỗ
                  </p>
                  <p className="m-0 mt-0.5 text-[11.5px] text-[#6E716D] truncate max-w-[320px]">
                    {form.preOrderBgImage || 'Không dùng ảnh nền (nền tối trơn)'}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    ref={preOrderBgInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => void handleUploadPreOrderBg(e)}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={uploadingPreOrderBg}
                    onClick={() => preOrderBgInputRef.current?.click()}
                    className="btn-step h-9 px-3 rounded-[8px] bg-[#283E30] hover:bg-[#1E3024] disabled:opacity-60 text-[#FFFFFF] text-[12.5px] font-semibold inline-flex items-center gap-1.5 border-0 cursor-pointer"
                  >
                    <ImagePlus className="w-3.5 h-3.5" />
                    <span>
                      {uploadingPreOrderBg ? 'Đang tải...' : 'Đổi ảnh nền'}
                    </span>
                  </button>
                  {form.preOrderBgImage.trim() && (
                    <button
                      type="button"
                      onClick={() =>
                        setForm((prev) => ({ ...prev, preOrderBgImage: '' }))
                      }
                      className="h-9 px-2.5 rounded-[8px] border border-[#B83B2B]/25 bg-[#FFFFFF] text-[#B83B2B] text-[12.5px] font-medium cursor-pointer"
                    >
                      Bỏ ảnh
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Cam kết & Bước quy trình */}
            <div className="bg-[#FFFFFF] rounded-[12px] p-5 sm:p-6 border border-[#222423]/10 shadow-xs space-y-5">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="m-0 font-serif text-[16.5px] text-[#222423]">
                    Dòng cam kết (dấu tích vàng)
                  </h4>
                  <button
                    type="button"
                    onClick={() => handleStringListAdd('preOrderBullets')}
                    className="h-8 px-3 rounded-[7px] bg-[#283E30]/10 hover:bg-[#283E30]/20 text-[#283E30] text-[12.5px] font-semibold inline-flex items-center gap-1 border-0 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Thêm dòng</span>
                  </button>
                </div>
                <div className="space-y-2">
                  {form.preOrderBullets.map((bullet, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <input
                        type="text"
                        value={bullet}
                        onChange={(e) =>
                          handleStringListChange(
                            'preOrderBullets',
                            idx,
                            e.target.value,
                          )
                        }
                        className={ADMIN_INPUT_CLASS}
                      />
                      <button
                        type="button"
                        onClick={() =>
                          handleStringListDelete('preOrderBullets', idx)
                        }
                        aria-label="Xóa dòng cam kết"
                        className="w-10 h-11 rounded-[8px] border border-[#B83B2B]/25 bg-[#FFFFFF] hover:bg-[#B83B2B] hover:text-[#FFFFFF] text-[#B83B2B] inline-flex items-center justify-center shrink-0 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-4 border-t border-[#222423]/10 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="m-0 font-serif text-[16.5px] text-[#222423]">
                    Các bước quy trình đặt trước
                  </h4>
                  <button
                    type="button"
                    onClick={() => handleStringListAdd('preOrderSteps')}
                    className="h-8 px-3 rounded-[7px] bg-[#283E30]/10 hover:bg-[#283E30]/20 text-[#283E30] text-[12.5px] font-semibold inline-flex items-center gap-1 border-0 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Thêm bước</span>
                  </button>
                </div>
                <div className="space-y-2">
                  {form.preOrderSteps.map((step, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <input
                        type="text"
                        value={step}
                        onChange={(e) =>
                          handleStringListChange(
                            'preOrderSteps',
                            idx,
                            e.target.value,
                          )
                        }
                        className={ADMIN_INPUT_CLASS}
                      />
                      <button
                        type="button"
                        onClick={() =>
                          handleStringListDelete('preOrderSteps', idx)
                        }
                        aria-label="Xóa bước"
                        className="w-10 h-11 rounded-[8px] border border-[#B83B2B]/25 bg-[#FFFFFF] hover:bg-[#B83B2B] hover:text-[#FFFFFF] text-[#B83B2B] inline-flex items-center justify-center shrink-0 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Form bên phải & Danh sách Loại đơn */}
            <div className="bg-[#FFFFFF] rounded-[12px] p-5 sm:p-6 border border-[#222423]/10 shadow-xs space-y-4">
              <h3 className="m-0 font-serif text-[18px] text-[#222423]">
                Form Yêu cầu đặt cỗ &amp; Danh sách Loại đơn
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className={ADMIN_LABEL_CLASS}>Tiêu đề Form</label>
                  <input
                    type="text"
                    value={form.preOrderFormTitle}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        preOrderFormTitle: e.target.value,
                      }))
                    }
                    className={ADMIN_INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className={ADMIN_LABEL_CLASS}>Chữ trên nút gửi</label>
                  <input
                    type="text"
                    value={form.preOrderSubmitLabel}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        preOrderSubmitLabel: e.target.value,
                      }))
                    }
                    className={ADMIN_INPUT_CLASS}
                  />
                </div>
              </div>

              <div>
                <label className={ADMIN_LABEL_CLASS}>Ghi chú dưới tiêu đề Form</label>
                <input
                  type="text"
                  value={form.preOrderFormSubtitle}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      preOrderFormSubtitle: e.target.value,
                    }))
                  }
                  className={ADMIN_INPUT_CLASS}
                />
              </div>

              <div className="pt-2 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-[12.5px] font-semibold text-[#222423]/90">
                    Các lựa chọn trong ô &ldquo;Loại đơn&rdquo;
                  </label>
                  <button
                    type="button"
                    onClick={() => handleStringListAdd('preOrderTypes')}
                    className="h-8 px-3 rounded-[7px] bg-[#283E30]/10 hover:bg-[#283E30]/20 text-[#283E30] text-[12.5px] font-semibold inline-flex items-center gap-1 border-0 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Thêm loại đơn</span>
                  </button>
                </div>
                {form.preOrderTypes.map((opt, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={opt}
                      onChange={(e) =>
                        handleStringListChange(
                          'preOrderTypes',
                          idx,
                          e.target.value,
                        )
                      }
                      className={ADMIN_INPUT_CLASS}
                    />
                    <button
                      type="button"
                      onClick={() =>
                        handleStringListDelete('preOrderTypes', idx)
                      }
                      aria-label="Xóa loại đơn"
                      className="w-10 h-11 rounded-[8px] border border-[#B83B2B]/25 bg-[#FFFFFF] hover:bg-[#B83B2B] hover:text-[#FFFFFF] text-[#B83B2B] inline-flex items-center justify-center shrink-0 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Cột phải: Xem trước thẻ Đặt cỗ (đồng bộ Tết 2027 / Bản cũ) */}
          <div className="xl:col-span-5 xl:sticky xl:top-6">
            <div
              className={`relative overflow-hidden text-[#FAF7F2] rounded-[12px] p-5 sm:p-6 border shadow-sm space-y-4 ${
                form.tetThemeEnabled
                  ? 'bg-[#5E0E0E] border-[#E5B84B]/65'
                  : 'bg-[#1B1E1C] border-[#283E30]'
              }`}
            >
              {form.preOrderBgImage.trim() && (
                <img
                  src={form.preOrderBgImage}
                  alt=""
                  aria-hidden="true"
                  className={`absolute inset-0 w-full h-full object-cover pointer-events-none ${
                    form.tetThemeEnabled ? 'opacity-20' : 'opacity-28'
                  }`}
                />
              )}
              <div
                aria-hidden="true"
                className={`absolute inset-0 pointer-events-none bg-gradient-to-b ${
                  form.tetThemeEnabled
                    ? 'from-[#6E1111]/90 via-[#5A0C0C]/88 to-[#4A0909]/92'
                    : 'from-[#161917]/90 via-[#161917]/86 to-[#161917]/92'
                }`}
              />

              <div className="relative z-10 flex items-center justify-between gap-2">
                <p className="m-0 text-[11px] uppercase tracking-[0.15em] font-semibold text-[#F4CE6A]">
                  ✦ Xem trước mục Đặt cỗ
                </p>
                <div className="flex items-center gap-1.5">
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10.5px] font-semibold ${
                      form.tetThemeEnabled
                        ? 'bg-[#F4CE6A]/20 text-[#F4CE6A] border border-[#F4CE6A]/35'
                        : 'bg-[#FFFFFF]/12 text-[#FAF7F2]'
                    }`}
                  >
                    {form.tetThemeEnabled ? 'Tết 2027' : 'Bản cũ'}
                  </span>
                  {!form.preOrderEnabled && (
                    <span className="px-2 py-0.5 rounded-full bg-[#B83B2B] text-[#FFFFFF] text-[11px] font-semibold">
                      Đang ẩn
                    </span>
                  )}
                </div>
              </div>

              <div className={`relative z-10 ${form.preOrderEnabled ? '' : 'opacity-45'}`}>
                <p className="m-0 text-[10px] uppercase tracking-[0.14em] font-semibold text-[#D99B26]">
                  ✦ {form.preOrderEyebrow || 'ORDER'}
                </p>
                <h4 className="m-0 mt-1 font-serif text-[21px] leading-[1.2] text-[#FFFFFF]">
                  {form.preOrderTitleLine1 || 'Đặt mâm cỗ · đơn số lượng'}{' '}
                  {form.preOrderTitleLine2}
                </h4>
                {form.preOrderSubtitle.trim() && (
                  <p className="m-0 mt-2 text-[12.5px] text-[#FAF7F2]/88">
                    {form.preOrderSubtitle}
                  </p>
                )}

                {form.preOrderBullets.length > 0 && (
                  <ul className="list-none m-0 mt-3 p-0 space-y-1.5 text-[12px] text-[#FAF7F2]/85">
                    {form.preOrderBullets.filter(Boolean).map((b, i) => (
                      <li key={i} className="flex items-start gap-1.5">
                        <Check className="w-3.5 h-3.5 mt-0.5 text-[#D99B26] shrink-0" />
                        <span>{b}</span>
                      </li>
                    ))}
                  </ul>
                )}

                {form.preOrderSteps.filter(Boolean).length > 0 && (
                  <div
                    className={`mt-3.5 pt-3 border-t flex flex-wrap gap-1.5 text-[10.5px] ${
                      form.tetThemeEnabled
                        ? 'border-[#F4CE6A]/25'
                        : 'border-[#FFFFFF]/14'
                    }`}
                  >
                    {form.preOrderSteps.filter(Boolean).map((step, i) => (
                      <span
                        key={i}
                        className={`px-2 py-0.5 rounded-full border ${
                          form.tetThemeEnabled
                            ? 'bg-[#4A0909]/70 border-[#F4CE6A]/35 text-[#FFF6DF]'
                            : 'bg-[#FFFFFF]/10 border-[#FFFFFF]/18 text-[#FAF7F2]'
                        }`}
                      >
                        {step}
                      </span>
                    ))}
                  </div>
                )}

                <div
                  className={`mt-4 text-[#222423] rounded-[8px] p-4 space-y-2.5 ${
                    form.tetThemeEnabled
                      ? 'bg-[#FFFDF8] border-2 border-[#E5B84B]/65'
                      : 'bg-[#FFFFFF]'
                  }`}
                >
                  <div>
                    <p className="m-0 font-serif text-[15.5px] font-semibold">
                      {form.preOrderFormTitle || 'Yêu cầu đặt cỗ · số lượng'}
                    </p>
                    {form.preOrderFormSubtitle.trim() && (
                      <p className="m-0 mt-0.5 text-[11px] text-[#6E716D]">
                        {form.preOrderFormSubtitle}
                      </p>
                    )}
                  </div>
                  <select
                    aria-label="Xem trước danh sách loại đơn"
                    className="w-full h-9 px-2.5 rounded-[5px] border border-[#222423]/18 text-[12.5px] bg-[#FAF9F6] text-[#222423]"
                  >
                    {(form.preOrderTypes.filter(Boolean).length > 0
                      ? form.preOrderTypes.filter(Boolean)
                      : ['(Chưa có lựa chọn loại đơn)']
                    ).map((opt, idx) => (
                      <option key={idx}>{opt}</option>
                    ))}
                  </select>
                  <div
                    className={`h-9 rounded-[5px] text-[#FFFFFF] text-[12.5px] font-medium flex items-center justify-center ${
                      form.tetThemeEnabled ? 'bg-[#9E1B1B]' : 'bg-[#283E30]'
                    }`}
                  >
                    {form.preOrderSubmitLabel.trim() ||
                      'Gửi yêu cầu đặt bếp qua Zalo'}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MỤC 4: ĐƯỜNG ĐẾN · GIỜ MỞ BẾP (VISIT) */}
      {activeSection === 'visit' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          <div className="xl:col-span-7 space-y-5">
            <div className="bg-[#FFFFFF] rounded-[12px] p-5 sm:p-6 border border-[#222423]/10 shadow-xs space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="m-0 font-serif text-[18px] text-[#222423]">
                    Mục Đường đến · Giờ mở bếp (VISIT)
                  </h3>
                  <p className="m-0 mt-0.5 text-[12.5px] text-[#6E716D]">
                    Giờ mở bếp, Ngày nghỉ, Địa chỉ &amp; SĐT tự lấy từ tab{' '}
                    <strong className="text-[#222423]">Thương hiệu &amp; Liên hệ</strong>.
                    Tại đây bạn chỉnh ảnh quầy bếp, dòng Giao &amp; Nhận và link bản đồ.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    setForm((prev) => ({
                      ...prev,
                      visitEnabled: !prev.visitEnabled,
                    }))
                  }
                  className={`h-9 px-3.5 rounded-full text-[12.5px] font-semibold inline-flex items-center gap-1.5 border cursor-pointer transition-colors ${
                    form.visitEnabled
                      ? 'bg-[#283E30] text-[#FFFFFF] border-[#283E30]'
                      : 'bg-[#EFECE4] text-[#4A4D4A] border-[#222423]/18'
                  }`}
                >
                  {form.visitEnabled ? (
                    <>
                      <Eye className="w-3.5 h-3.5" />
                      <span>Đang hiển thị</span>
                    </>
                  ) : (
                    <>
                      <EyeOff className="w-3.5 h-3.5" />
                      <span>Đang ẩn mục Visit</span>
                    </>
                  )}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className={ADMIN_LABEL_CLASS}>Nhãn nhỏ phía trên</label>
                  <input
                    type="text"
                    value={form.visitEyebrow}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        visitEyebrow: e.target.value,
                      }))
                    }
                    placeholder="VD: VISIT"
                    className={ADMIN_INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className={ADMIN_LABEL_CLASS}>Tiêu đề chính</label>
                  <input
                    type="text"
                    value={form.visitTitle}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        visitTitle: e.target.value,
                      }))
                    }
                    placeholder="VD: Đường đến · giờ mở bếp"
                    className={ADMIN_INPUT_CLASS}
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label className="text-[12.5px] font-semibold text-[#222423]/90">
                    Dòng &ldquo;Giao &amp; Nhận&rdquo; (để trống để ẩn dòng này)
                  </label>
                  {form.visitDeliveryNote.trim() && (
                    <button
                      type="button"
                      onClick={() =>
                        setForm((prev) => ({ ...prev, visitDeliveryNote: '' }))
                      }
                      className="text-[12px] text-[#B83B2B] hover:underline bg-transparent border-0 p-0 cursor-pointer"
                    >
                      Xóa trống
                    </button>
                  )}
                </div>
                <input
                  type="text"
                  value={form.visitDeliveryNote}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      visitDeliveryNote: e.target.value,
                    }))
                  }
                  placeholder="VD: Ghé lấy trực tiếp tại quầy hoặc giao hỏa tốc giữ lạnh 1–2 giờ"
                  className={ADMIN_INPUT_CLASS}
                />
              </div>

              <div>
                <label className={ADMIN_LABEL_CLASS}>
                  Link Google Maps cho nút &ldquo;Xem khu vực bếp&rdquo; (tùy chọn)
                </label>
                <input
                  type="url"
                  value={form.visitMapUrl}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      visitMapUrl: e.target.value,
                    }))
                  }
                  placeholder="Dán link Google Maps của quán (để trống sẽ tự tìm theo địa chỉ)"
                  className={ADMIN_INPUT_CLASS}
                />
              </div>
            </div>

            <div className="bg-[#FFFFFF] rounded-[12px] p-5 sm:p-6 border border-[#222423]/10 shadow-xs space-y-4">
              <h3 className="m-0 font-serif text-[18px] text-[#222423]">
                Thẻ ảnh quầy bếp bên phải
              </h3>

              <div className="p-3.5 rounded-[10px] bg-[#FAF9F6] border border-[#222423]/12 flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="m-0 text-[12.5px] font-semibold text-[#222423]">
                    Ảnh quầy bếp / món đặc trưng (tỷ lệ ngang 16:10)
                  </p>
                  <p className="m-0 mt-0.5 text-[11.5px] text-[#6E716D] truncate max-w-[320px]">
                    {form.visitImageUrl || 'Chưa chọn ảnh (ẩn khung ảnh)'}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    ref={visitImgInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => void handleUploadVisitImage(e)}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={uploadingVisitImg}
                    onClick={() => visitImgInputRef.current?.click()}
                    className="btn-step h-9 px-3 rounded-[8px] bg-[#283E30] hover:bg-[#1E3024] disabled:opacity-60 text-[#FFFFFF] text-[12.5px] font-semibold inline-flex items-center gap-1.5 border-0 cursor-pointer"
                  >
                    <ImagePlus className="w-3.5 h-3.5" />
                    <span>{uploadingVisitImg ? 'Đang tải...' : 'Đổi ảnh 16:10'}</span>
                  </button>
                  {form.visitImageUrl.trim() && (
                    <button
                      type="button"
                      onClick={() =>
                        setForm((prev) => ({ ...prev, visitImageUrl: '' }))
                      }
                      className="h-9 px-2.5 rounded-[8px] border border-[#B83B2B]/25 bg-[#FFFFFF] text-[#B83B2B] text-[12.5px] font-medium cursor-pointer"
                    >
                      Bỏ ảnh
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className={ADMIN_LABEL_CLASS}>Nhãn nhỏ trên thẻ ảnh</label>
                  <input
                    type="text"
                    value={form.visitCardEyebrow}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        visitCardEyebrow: e.target.value,
                      }))
                    }
                    placeholder="VD: QUẦY BẾP & GIAO NHANH"
                    className={ADMIN_INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className={ADMIN_LABEL_CLASS}>
                    Chữ nút màu đỏ (để trống để ẩn nút)
                  </label>
                  <input
                    type="text"
                    value={form.visitCtaLabel}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        visitCtaLabel: e.target.value,
                      }))
                    }
                    placeholder="VD: Chọn món giao ngay"
                    className={ADMIN_INPUT_CLASS}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Cột phải: Xem trước mục Visit */}
          <div className="xl:col-span-5 xl:sticky xl:top-6">
            <div className="bg-[#FFFFFF] rounded-[12px] p-5 border border-[#222423]/10 shadow-xs space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <p className="m-0 text-[11px] uppercase tracking-[0.14em] font-semibold text-[#283E30]">
                  ✦ Xem trước mục Đường đến (VISIT)
                </p>
                <div className="flex items-center gap-1.5">
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10.5px] font-semibold ${
                      form.tetThemeEnabled
                        ? 'bg-[#9E1B1B]/12 text-[#9E1B1B]'
                        : 'bg-[#283E30]/10 text-[#283E30]'
                    }`}
                  >
                    {form.tetThemeEnabled ? 'Tết 2027' : 'Bản cũ'}
                  </span>
                  {!form.visitEnabled && (
                    <span className="px-2 py-0.5 rounded-full bg-[#B83B2B]/12 text-[#B83B2B] text-[11px] font-semibold">
                      Đang ẩn trên web
                    </span>
                  )}
                </div>
              </div>

              <div
                className={`p-4 rounded-[8px] border space-y-4 transition-opacity ${
                  form.tetThemeEnabled
                    ? 'bg-[#FDF7EC] border-[#D4A024]/35'
                    : 'bg-[#F7F5F0] border-[#222423]/10'
                } ${form.visitEnabled ? 'opacity-100' : 'opacity-45'}`}
              >
                <div>
                  {form.visitEyebrow.trim() && (
                    <p
                      className={`m-0 text-[10px] uppercase tracking-[0.14em] font-semibold ${
                        form.tetThemeEnabled ? 'text-[#9E1B1B]' : 'text-[#283E30]'
                      }`}
                    >
                      ✦ {form.visitEyebrow}
                    </p>
                  )}
                  <p className="m-0 mt-0.5 pb-2 border-b border-[#222423] font-serif text-[20px] text-[#222423]">
                    {form.visitTitle.trim() || 'Đường đến · giờ mở bếp'}
                  </p>
                  <div className="divide-y divide-[#222423]/10 text-[12px]">
                    <div className="py-1.5 flex justify-between gap-2">
                      <span className="font-semibold text-[#222423] shrink-0">Giờ mở bếp</span>
                      <span className="text-[#4A4D4A] text-right">{form.hours}</span>
                    </div>
                    <div className="py-1.5 flex justify-between gap-2">
                      <span className="font-semibold text-[#222423] shrink-0">Ngày nghỉ</span>
                      <span className="text-[#4A4D4A] text-right">{form.closedDays}</span>
                    </div>
                    <div className="py-1.5 flex justify-between gap-2">
                      <span className="font-semibold text-[#222423] shrink-0">Địa chỉ</span>
                      <span className="text-[#4A4D4A] text-right line-clamp-2">{form.district}</span>
                    </div>
                    {form.visitDeliveryNote.trim() && (
                      <div className="py-1.5 flex justify-between gap-2">
                        <span className="font-semibold text-[#222423] shrink-0">Giao &amp; Nhận</span>
                        <span className="text-[#4A4D4A] text-right">{form.visitDeliveryNote}</span>
                      </div>
                    )}
                    <div className="py-1.5 flex justify-between gap-2">
                      <span className="font-semibold text-[#222423] shrink-0">Điện thoại</span>
                      <span className="price-num text-[#4A4D4A]">{form.hotline}</span>
                    </div>
                  </div>
                </div>

                <div className="bg-[#FFFFFF] rounded-[6px] border border-[#222423]/12 overflow-hidden">
                  {form.visitImageUrl.trim() && (
                    <div className="aspect-[16/10] bg-[#EFECE4] overflow-hidden">
                      <img
                        src={form.visitImageUrl}
                        alt="Xem trước ảnh quầy bếp"
                        className="w-full h-full object-cover block"
                      />
                    </div>
                  )}
                  <div className="p-3.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      {form.visitCardEyebrow.trim() && (
                        <p
                          className={`m-0 text-[10px] uppercase tracking-[0.1em] font-semibold ${
                            form.tetThemeEnabled
                              ? 'text-[#9E1B1B]'
                              : 'text-[#283E30]'
                          }`}
                        >
                          {form.visitCardEyebrow}
                        </p>
                      )}
                      <p className="m-0 mt-0.5 font-serif text-[13.5px] text-[#222423] line-clamp-2">
                        {form.district}
                      </p>
                    </div>
                    {form.visitCtaLabel.trim() && (
                      <span
                        className={`px-2.5 py-1.5 rounded-[3px] text-[#FFFFFF] text-[11px] font-medium shrink-0 ${
                          form.tetThemeEnabled ? 'bg-[#C4251D]' : 'bg-[#B83B2B]'
                        }`}
                      >
                        {form.visitCtaLabel}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MỤC 5: MẪU TIN NHẮN TẠO ĐƠN & YÊU CẦU (CÓ BIẾN TÔ MÀU) */}
      {activeSection === 'templates' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          <div className="xl:col-span-7 space-y-5">
            <div className="bg-[#FFFFFF] rounded-[12px] p-5 sm:p-6 border border-[#222423]/10 shadow-xs space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="m-0 font-serif text-[18px] text-[#222423]">
                    Chỉnh sửa mẫu tin nhắn tự động
                  </h3>
                  <p className="m-0 mt-0.5 text-[12.5px] text-[#6E716D]">
                    Bấm vào các thẻ màu bên dưới để chèn biến tự động (giá tiền,
                    danh sách món, tên khách...) vào đúng vị trí con trỏ.
                  </p>
                </div>

                {/* Chuyển giữa 2 mẫu tin nhắn */}
                <div className="inline-flex p-1 rounded-[9px] bg-[#F7F5F0] border border-[#222423]/12">
                  <button
                    type="button"
                    onClick={() => setTemplateKind('order')}
                    className={`h-8 px-3 rounded-[7px] text-[12.5px] font-semibold border-0 cursor-pointer transition-colors ${
                      templateKind === 'order'
                        ? 'bg-[#283E30] text-[#FFFFFF]'
                        : 'bg-transparent text-[#4A4D4A] hover:text-[#222423]'
                    }`}
                  >
                    Mẫu Tạo đơn hàng
                  </button>
                  <button
                    type="button"
                    onClick={() => setTemplateKind('preorder')}
                    className={`h-8 px-3 rounded-[7px] text-[12.5px] font-semibold border-0 cursor-pointer transition-colors ${
                      templateKind === 'preorder'
                        ? 'bg-[#283E30] text-[#FFFFFF]'
                        : 'bg-transparent text-[#4A4D4A] hover:text-[#222423]'
                    }`}
                  >
                    Mẫu Yêu cầu đặt cỗ
                  </button>
                </div>
              </div>

              {/* Bảng chú giải màu & Nút bấm chèn biến */}
              <div className="p-3.5 rounded-[10px] bg-[#FAF9F6] border border-[#222423]/12 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[12px] font-semibold text-[#222423] inline-flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-[#D99B26]" />
                    <span>Bấm để chèn biến vào mẫu:</span>
                  </span>
                  <div className="flex flex-wrap items-center gap-2.5 text-[11px] text-[#6E716D]">
                    {(['order', 'price', 'customer', 'preorder'] as TemplateVariableGroup[])
                      .filter((g) => activeVariables.some((v) => v.group === g))
                      .map((g) => (
                        <span key={g} className="inline-flex items-center gap-1">
                          <span
                            className={`w-2 h-2 rounded-full ${VARIABLE_GROUP_STYLES[g].dot}`}
                          />
                          <span>{VARIABLE_GROUP_STYLES[g].groupLabel}</span>
                        </span>
                      ))}
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  {activeVariables.map((v) => {
                    const style = VARIABLE_GROUP_STYLES[v.group];
                    return (
                      <button
                        key={v.key}
                        type="button"
                        title={v.description}
                        onClick={() => handleInsertVariable(v.token)}
                        className={`px-2.5 py-1.5 rounded-[7px] border text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${style.chip}`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full shrink-0 ${style.dot}`}
                        />
                        <span>{v.label}</span>
                        <code className="text-[11px] opacity-75 font-mono">
                          {v.token}
                        </code>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Ô soạn thảo mẫu */}
              <div>
                <label htmlFor="template-editor" className={ADMIN_LABEL_CLASS}>
                  {templateKind === 'order'
                    ? 'Nội dung mẫu tin nhắn Tạo đơn (Giỏ hàng → Zalo / Facebook)'
                    : 'Nội dung mẫu tin nhắn Yêu cầu đặt cỗ (Form Đặt trước → Zalo)'}
                </label>
                <textarea
                  ref={templateTextareaRef}
                  id="template-editor"
                  rows={12}
                  value={activeTemplateValue}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      [activeTemplateField]: e.target.value,
                    }))
                  }
                  className={`${ADMIN_TEXTAREA_CLASS} font-mono text-[13px]`}
                />
              </div>

              {/* Khung đọc cấu trúc có tô màu biến trực quan */}
              <div className="p-4 rounded-[10px] bg-[#FAF9F6] border border-[#222423]/12 space-y-2">
                <p className="m-0 text-[11.5px] uppercase tracking-[0.1em] font-semibold text-[#283E30]">
                  Cấu trúc mẫu dễ đọc (các biến được tô màu theo nhóm)
                </p>
                <div className="text-[13px] leading-[1.85] text-[#222423] whitespace-pre-wrap break-words">
                  {renderHighlightedTemplate(
                    activeTemplateValue,
                    activeVariables,
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Cột phải: Xem trước tin nhắn thực tế (thẻ tối đồng bộ Dashboard) */}
          <div className="xl:col-span-5 xl:sticky xl:top-6">
            <div className="bg-[#18221D] text-[#FAF7F2] rounded-[12px] p-5 sm:p-6 border border-[#283E30] shadow-sm space-y-4">
              <div>
                <p className="m-0 text-[11px] uppercase tracking-[0.15em] font-semibold text-[#D99B26]">
                  ✦ Xem trước tin nhắn thực tế
                </p>
                <h4 className="m-0 mt-1 font-serif text-[19px] text-[#FAF7F2]">
                  {templateKind === 'order'
                    ? 'Phiếu đặt món khách dán vào Zalo / FB'
                    : 'Yêu cầu đặt cỗ khách gửi qua Zalo'}
                </h4>
                <p className="m-0 mt-1 text-[12px] text-[#FAF7F2]/70">
                  Tự động ghép thử tên quán, món ăn và số tiền mẫu để bạn kiểm
                  tra định dạng trước khi lưu.
                </p>
              </div>

              <div className="p-4 rounded-[9px] bg-[#FAF7F2] text-[#222423] text-[13px] leading-[1.65] whitespace-pre-wrap break-words font-sans border border-[#FFFFFF]/20 shadow-inner">
                {sampleRenderedMessage}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MỤC 6: CHỦ ĐỀ TẾT ĐINH MÙI 2027 */}
      {activeSection === 'tet' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          <div className="xl:col-span-7 space-y-5">
            <div className="bg-[#FFFFFF] rounded-[12px] p-5 sm:p-6 border border-[#222423]/10 shadow-xs space-y-4">
              <div>
                <h3 className="m-0 font-serif text-[18px] text-[#222423]">
                  Chọn giao diện trang bán hàng
                </h3>
                <p className="m-0 mt-0.5 text-[12.5px] text-[#6E716D]">
                  Bật/tắt 1 chạm giữa giao diện Tết 2027 hiện tại và giao diện
                  thường (cũ), sau đó bấm Lưu (hoặc dùng nút chuyển nhanh trên
                  thanh đầu trang Admin).
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <button
                  type="button"
                  onClick={() =>
                    setForm((prev) => ({ ...prev, tetThemeEnabled: true }))
                  }
                  className={`p-4 rounded-[10px] text-left border-2 cursor-pointer transition-all ${
                    form.tetThemeEnabled
                      ? 'bg-[#9E1B1B]/8 border-[#9E1B1B] shadow-xs'
                      : 'bg-[#FAF9F6] border-[#222423]/12 hover:border-[#9E1B1B]/45'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-serif text-[15.5px] font-bold text-[#9E1B1B]">
                      Giao diện Tết 2027 (Hiện tại)
                    </span>
                    {form.tetThemeEnabled && (
                      <span className="px-2 py-0.5 rounded-full bg-[#9E1B1B] text-[#FFF6DF] text-[10.5px] font-semibold">
                        Đang chọn
                      </span>
                    )}
                  </div>
                  <p className="m-0 mt-1.5 text-[12px] leading-[1.55] text-[#4A4D4A]">
                    Tông đỏ son – vàng đồng, thanh menu hoa đào &amp; đồng xu, 4
                    ô đếm ngược Giao Thừa, Mâm Cỗ Xuân &amp; 3 Bao Lì Xì, lịch 4
                    mẻ timeline.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setForm((prev) => ({ ...prev, tetThemeEnabled: false }))
                  }
                  className={`p-4 rounded-[10px] text-left border-2 cursor-pointer transition-all ${
                    !form.tetThemeEnabled
                      ? 'bg-[#283E30]/8 border-[#283E30] shadow-xs'
                      : 'bg-[#FAF9F6] border-[#222423]/12 hover:border-[#283E30]/45'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-serif text-[15.5px] font-bold text-[#283E30]">
                      Giao diện thường (Bản cũ)
                    </span>
                    {!form.tetThemeEnabled && (
                      <span className="px-2 py-0.5 rounded-full bg-[#283E30] text-[#FFFFFF] text-[10.5px] font-semibold">
                        Đang chọn
                      </span>
                    )}
                  </div>
                  <p className="m-0 mt-1.5 text-[12px] leading-[1.55] text-[#4A4D4A]">
                    Tông giấy dó – xanh lá chuối tối giản, dải 4 chỉ số thống kê
                    gốc, thích hợp dùng quanh năm sau dịp Tết.
                  </p>
                </button>
              </div>
            </div>

            <div className="bg-[#FFFFFF] rounded-[12px] p-5 sm:p-6 border border-[#222423]/10 shadow-xs space-y-4">
              <div>
                <h3 className="m-0 font-serif text-[18px] text-[#222423]">
                  Nội dung 3 Bao Lì Xì (Phúc · Lộc · Thọ)
                </h3>
                <p className="m-0 mt-0.5 text-[12.5px] text-[#6E716D]">
                  Khi khách bấm vào từng bao lì xì ở khối Xuân 2027, lời chúc tương
                  ứng bên dưới sẽ mở ra.
                </p>
              </div>

              <div className="space-y-3.5">
                {['Phúc', 'Lộc', 'Thọ'].map((envLabel, idx) => {
                  const wish = form.tetWishes[idx] ?? {
                    tag: `Lộc ${idx + 1}`,
                    title: '',
                    body: '',
                  };
                  const updateWish = (
                    field: 'tag' | 'title' | 'body',
                    value: string,
                  ) => {
                    setForm((prev) => {
                      const next = [0, 1, 2].map((i) => ({
                        ...(prev.tetWishes[i] ?? {
                          tag: `Lộc ${i + 1}`,
                          title: '',
                          body: '',
                        }),
                      }));
                      next[idx] = { ...next[idx], [field]: value };
                      return { ...prev, tetWishes: next };
                    });
                  };

                  return (
                    <div
                      key={envLabel}
                      className="p-4 rounded-[10px] bg-[#FAF9F6] border border-[#222423]/12 space-y-3"
                    >
                      <div className="flex items-center gap-2">
                        <span className="px-2.5 py-0.5 rounded-full bg-[#9E1B1B] text-[#F7D57E] text-[12px] font-semibold">
                          Bao Lì Xì #{idx + 1} · {envLabel}
                        </span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                          <label className={ADMIN_LABEL_CLASS}>Nhãn nhỏ</label>
                          <input
                            type="text"
                            value={wish.tag}
                            onChange={(e) => updateWish('tag', e.target.value)}
                            className={ADMIN_INPUT_CLASS}
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className={ADMIN_LABEL_CLASS}>Tiêu đề lời chúc</label>
                          <input
                            type="text"
                            value={wish.title}
                            onChange={(e) => updateWish('title', e.target.value)}
                            className={ADMIN_INPUT_CLASS}
                          />
                        </div>
                      </div>
                      <div>
                        <label className={ADMIN_LABEL_CLASS}>Nội dung lời chúc</label>
                        <textarea
                          rows={2}
                          value={wish.body}
                          onChange={(e) => updateWish('body', e.target.value)}
                          className={ADMIN_TEXTAREA_CLASS}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Cột phải: Xem trước đúng giao diện khối Xuân Đinh Mùi 2027 (hoặc Bản cũ) */}
          <div className="xl:col-span-5 xl:sticky xl:top-6">
            {form.tetThemeEnabled ? (
              <div className="relative overflow-hidden rounded-[12px] p-5 sm:p-6 bg-[radial-gradient(ellipse_at_top,_#9C1818_0%,_#760F0F_58%,_#5B0A0A_100%)] text-[#FFF8E7] border-2 border-[#E5B84B]/65 shadow-sm text-center space-y-4">
                <TetCornerOrnamentSvg position="tl" sizeClass="w-7 h-7" />
                <TetCornerOrnamentSvg position="tr" sizeClass="w-7 h-7" />
                <TetCornerOrnamentSvg position="bl" sizeClass="w-7 h-7" />
                <TetCornerOrnamentSvg position="br" sizeClass="w-7 h-7" />

                <p className="relative z-10 m-0 text-[10.5px] uppercase tracking-[0.15em] font-semibold text-[#F4CE6A]">
                  ✦ Xem trước khối Mâm Cỗ Xuân 2027
                </p>

                <div className="relative z-10 space-y-1">
                  <p className="m-0 font-serif text-[21px] font-bold leading-tight text-[#FFF9EC]">
                    Mâm Cỗ Xuân Tròn Vị
                  </p>
                  <p className="m-0 font-serif italic text-[20px] font-semibold leading-tight text-[#F4CE6A]">
                    Quà Biếu Đậm Tình
                  </p>
                </div>

                <div className="relative z-10 flex items-center justify-center gap-2">
                  <span className="h-8 px-3 rounded-[5px] bg-[#F4CE6A] text-[#6B0F0F] text-[11.5px] font-bold inline-flex items-center">
                    Xem thực đơn Tết →
                  </span>
                  <span className="h-8 px-3 rounded-[5px] bg-[#5A0A0A]/75 border border-[#F4CE6A]/45 text-[#FFF8E7] text-[11.5px] font-semibold inline-flex items-center">
                    Đặt cỗ · Hộp quà biếu
                  </span>
                </div>

                <div className="relative z-10 p-4 rounded-[10px] bg-[#5A0A0A]/65 border border-[#F4CE6A]/35 space-y-3">
                  <p className="m-0 text-[10.5px] uppercase tracking-[0.14em] font-bold text-[#F4CE6A]">
                    HÁI LỘC ĐẦU XUÂN · BẤM THỬ BAO LÌ XÌ
                  </p>
                  <div className="flex items-center justify-center gap-3">
                    {(['Phúc', 'Lộc', 'Thọ'] as const).map((lbl, idx) => (
                      <button
                        key={lbl}
                        type="button"
                        onClick={() =>
                          setPreviewTetWishIdx((prev) => (prev === idx ? null : idx))
                        }
                        className={`bg-transparent border-0 p-0.5 cursor-pointer transition-transform ${
                          previewTetWishIdx === idx ? '-translate-y-1.5 scale-105' : 'hover:-translate-y-1'
                        }`}
                        aria-label={`Xem thử bao lì xì ${lbl}`}
                      >
                        <LiXiEnvelopeSvg label={lbl} className="w-12 h-16" />
                      </button>
                    ))}
                  </div>

                  {previewTetWishIdx !== null && form.tetWishes[previewTetWishIdx] && (
                    <div className="p-3 rounded-[7px] bg-[#FFF8E7] text-[#2B1814] text-left border border-[#E5B84B] space-y-1">
                      <span className="inline-block px-2 py-0.5 rounded-full bg-[#9E1B1B] text-[#F7D57E] text-[9.5px] font-bold uppercase">
                        {form.tetWishes[previewTetWishIdx].tag || `Lộc ${previewTetWishIdx + 1}`}
                      </span>
                      <p className="m-0 font-serif text-[13px] font-bold text-[#9E1B1B]">
                        {form.tetWishes[previewTetWishIdx].title || '(Chưa nhập tiêu đề lời chúc)'}
                      </p>
                      <p className="m-0 text-[11.5px] leading-[1.45] text-[#4A2F28]">
                        {form.tetWishes[previewTetWishIdx].body || '(Chưa nhập nội dung lời chúc)'}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="bg-[#FFFFFF] rounded-[12px] p-5 border border-[#222423]/12 shadow-xs space-y-3">
                <p className="m-0 text-[11px] uppercase tracking-[0.14em] font-semibold text-[#283E30]">
                  ✦ Đang chọn Giao diện thường (Bản cũ)
                </p>
                <div className="p-4 rounded-[8px] bg-[#F7F5F0] border border-[#222423]/10 space-y-2 text-[12.5px] text-[#4A4D4A]">
                  <p className="m-0 font-serif text-[16px] font-semibold text-[#222423]">
                    Bố cục tối giản giấy dó – xanh lá chuối
                  </p>
                  <p className="m-0 leading-[1.55]">
                    Khối Mâm Cỗ Xuân 2027, 4 ô Đếm ngược Giao Thừa, tràng pháo và
                    3 Bao Lì Xì sẽ được ẩn hoàn toàn trên trang khách hàng.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Thanh Lưu ghim nổi dưới đáy màn hình đồng bộ BrandAndContactTab */}
      {isDirty && (
        <div className="fixed bottom-3 left-3 right-3 lg:left-[296px] lg:right-8 z-40 bg-[#18221D] text-[#FAF7F2] rounded-[12px] p-3.5 sm:px-5 border border-[#D99B26]/50 shadow-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-2.5 h-2.5 rounded-full bg-[#D99B26] shrink-0" />
            <span className="text-[13.5px] font-medium truncate">
              Bạn có thay đổi nội dung / mẫu tin nhắn chưa lưu.
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={saving}
              onClick={() => setForm(structuredClone(settings))}
              className="h-9.5 px-3.5 rounded-[8px] border border-[#FFFFFF]/20 bg-transparent hover:bg-[#FFFFFF]/10 text-[#FAF7F2] text-[13px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>Hủy sửa</span>
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSave()}
              className="btn-step h-9.5 px-4 rounded-[8px] bg-[#D99B26] hover:bg-[#C2881D] disabled:opacity-60 text-[#18221D] text-[13px] font-bold inline-flex items-center gap-1.5 border-0 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{saving ? 'Đang lưu...' : 'Lưu tất cả thay đổi'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
