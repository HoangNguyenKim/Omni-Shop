---
name: omnishop-development
description: >-
  Build, change, review and test OmniShop strictly following requirements.md.
  Use for any feature, bug fix, refactor, admin/storefront/backend/database change,
  deployment update, or when checking whether OmniShop code obeys business rules.
---

# OmniShop Development Skill

Skill này hướng dẫn AI làm việc trên OmniShop. **Nguồn chuẩn duy nhất là [`requirements.md`](requirements.md)** — đọc tài liệu đó trước khi sửa code. File này chỉ tóm tắt cách vận hành và các điểm không được quên; nếu có mâu thuẫn, `requirements.md` thắng.

## 1. Quy tắc ưu tiên

1. `requirements.md` > `README.md` > code cũ > code đang làm dở > thói quen/trí nhớ của AI.
2. Không tự thêm tính năng ngoài phạm vi. Mục **2.2 — Không làm đợt này** là danh sách cấm cho đến khi chủ quán duyệt bằng văn bản.
3. Khi yêu cầu mơ hồ: chọn phương án an toàn nhất cho **tiền và dữ liệu khách**, ghi rõ giả định (`ASM-xx`) hoặc câu hỏi mở (`OQ-xx`) vào `requirements.md` nếu cần.
4. Khi chủ quán duyệt thay đổi trong lúc triển khai: **cập nhật `requirements.md` trước, code sau** (xem mục 9 của file này).
5. Không bao giờ báo hoàn thành khi chưa chạy test/kiểm tra liên quan và chưa đối chiếu mã quy tắc.

## 2. Bản đồ quy tắc trong `requirements.md`

| Chủ đề | Mục | Mã quy tắc | Ghi chú |
| :--- | :--- | :--- | :--- |
| Hệ thống chung | 7.1 | `SYS` | Stack, PostgreSQL, backend là nguồn sự thật |
| Thực đơn & sản phẩm | 7.2 | `MENU` | `/menu` chính thức, không biến thể, có `unitNote` |
| Giỏ hàng | 7.3 | `CART` | localStorage, ghi chú món, đối chiếu giá/tồn |
| Đặt hàng & giao hàng | 7.4 | `ORD`, `SHIP` | Hà Nội, ngày giao bắt buộc, phí ship 45.000đ |
| Thanh toán QR + webhook | 7.5 | `PAY` | Trả trước 100%, không xác nhận thủ công, có reload QR |
| Hết hàng & hoàn tiền | 7.6 | `OOS` | Hoàn 100% gồm ship, thủ công, treo nếu không liên hệ được |
| Quản lý đơn admin | 7.7 | `ADM` | Timeline, âm thanh đơn mới, thao tác theo trạng thái |
| Đăng nhập admin | 7.8 | `AUTH` | SĐT + OTP email, không mật khẩu |
| Email | 7.9 | `MAIL` | Chỉ OTP đăng nhập + cảnh báo đổi giá |
| Audit log | 7.10 | `AUD` | Append-only, đủ người/thời gian/cũ→mới |
| Tra cứu đơn khách | 7.11 | `LOOK` | Mã đơn + SĐT, không lộ dữ liệu |
| Cấu hình | 7.12 | `CFG` | Phí ship, ngày nghỉ giao, thời hạn thanh toán |
| Chống race condition | 7.13 | `CONC` | Bắt buộc khi sửa luồng có tranh chấp |
| Phi chức năng | 8 | `NFR` | Hiệu năng, bảo mật, backup, responsive |
| Cấu hình/deploy | 9 | `CFG`, `DEP` | Env, Docker, volume, health check |
| Ca lỗi/ngoại biên | 10 | `EDGE-xx` | Phải xử lý đúng, đặc biệt các ca ⭐ |
| Nghiệm thu | 11 | `AT-xx` | Bằng chứng bắt buộc trước go-live |
| Giả định/lộ trình/DoD | 12 | `ASM-xx` | Mặc định đang có hiệu lực cho đến khi đổi |

## 3. Luật bất biến — nhớ trước khi code

### 3.1 Không được làm

- Không dùng mock/shardcode thực đơn ở production (`tetMenuMockData.ts` phải bị loại khỏi luồng chạy thật).
- Không đưa lại **biến thể món** (`variantId`, `variantLabel`, mảng variants). Mỗi món = 1 gói/khẩu phần, 1 giá, 1 trạng thái còn/hết, có `unitNote` sau tên.
- Không đăng nhập admin bằng mật khẩu/tên đăng nhập; không còn tài khoản mặc định `admin/Admin@123456`, không có tab đổi mật khẩu.
- Không COD, không tiền mặt, không khách tự đến lấy, không giao ngoài Hà Nội, không chia vùng phí ship, không chọn khung giờ.
- Không cho khách tự huỷ/sửa đổi đơn, đổi địa chỉ/ngày giao, tự hoàn tiền.
- Không có ưu đãi/tích điểm/tặng quà/freeship/mã giảm giá.
- Không có nút/API **"Xác nhận thanh toán thủ công"** cho bất kỳ ai; chỉ webhook hợp lệ mới đánh dấu đã thanh toán.
- Không hoàn tiền tự động qua cổng; hoàn tiền là chuyển khoản tay ngoài hệ thống rồi admin bấm "Đã hoàn tiền".
- Không gửi email khi nhập sai OTP; không gửi email "đăng nhập thành công" riêng ngoài email OTP.
- Không gửi email cảnh báo khi đổi phí ship/cấu hình khác; chỉ gửi khi đăng nhập và khi đổi giá món.
- Không làm SEO, đa ngôn ngữ, PWA, tài khoản khách, phân quyền nhân viên.
- Không tin giá/tổng tiền/phí ship do client gửi; backend luôn tự tính lại.
- Không lưu OTP dạng rõ, không log OTP/bí mật/PII không cần thiết, không commit `.env`.
- Không dùng SQLite/JSON fallback cho production.

### 3.2 Nghiệp vụ cốt lõi

**Vai trò:** chỉ có Khách vãng lai (không tài khoản) và Admin. Mọi admin (chủ + nhân viên) toàn quyền như nhau; admin lấy từ env `ADMIN_USERS` dạng `SĐT:Tên`; email nhận OTP/cảnh báo từ env `TRUSTED_EMAILS`. Sửa danh sách = sửa env + restart, không có UI quản lý.

**Thực đơn & giỏ:**
- `/menu` là thực đơn chính thức lâu dài (giao diện Tết), dữ liệu backend; lọc/tìm/sắp xếp/phân trang 12 món/trang.
- Giỏ ở `localStorage`; mỗi dòng khoá theo sản phẩm + ghi chú đã chuẩn hoá; `lineNote` ≤ 200 ký tự; số lượng 1..99; tối đa 50 dòng.
- Công thức: `tổng = Σ(đơn giá × số lượng) + phí ship`. Không có dòng giảm giá.
- Khi mở giỏ/thanh toán/tạo đơn: đối chiếu lại giá và còn hàng; món hết báo rõ và không cho đặt.

**Đặt hàng & giao hàng:**
- Bắt buộc: tên, SĐT (chuẩn hoá `0xxxxxxxxx`), quận/huyện + phường/xã Hà Nội, địa chỉ chi tiết, **ngày giao**.
- Ngày giao: từ **ngày mai đến hết 14 ngày** (giờ `Asia/Ho_Chi_Minh`), trừ `blockedDeliveryDates`; không có mặc định; không khung giờ; không đổi sau khi đặt (cả admin).
- Phí ship cố định mặc định **45.000đ/đơn**, admin sửa 1 ô (0–200.000đ), áp dụng đơn mới.
- Giá món, phí ship, tên món, `unitNote`, `lineNote` là **snapshot** lúc tạo đơn; đổi giá/phí sau đó không ảnh hưởng đơn cũ.
- Chống trùng: cùng SĐT + cùng giỏ trong 60 giây khi đang có `PENDING_PAYMENT` → trả lại đơn cũ; dùng `idempotencyKey` + khoá DB (`CONC-11`).
- Giới hạn: tối đa 5 đơn `PENDING_PAYMENT`/SĐT, 10 đơn/giờ/IP → 429.

**Trạng thái đơn — chỉ các chuyển hợp lệ sau:**

| Từ | Sang | Điều kiện |
| :--- | :--- | :--- |
| `PENDING_PAYMENT` | `PAID` | Webhook hợp lệ, đúng tiền, đúng mã QR `ACTIVE`, trong hạn, món còn hàng |
| `PENDING_PAYMENT` | `OUT_OF_STOCK` | Webhook hợp lệ nhưng có món hết hàng |
| `PENDING_PAYMENT` | `CANCELLED_UNPAID` | Quá hạn (`PAYMENT_TIMEOUT`) hoặc món hết trước khi trả tiền (`ITEM_OUT_OF_STOCK`) |
| `CANCELLED_UNPAID` (`PAYMENT_TIMEOUT`) | `PENDING_PAYMENT` | Bấm "Lấy mã QR mới": còn ≤ 24h từ lúc tạo đơn, ≤ 5 lần, món còn hàng |
| `CANCELLED_UNPAID` (`PAYMENT_TIMEOUT`) | `PAID` / `OUT_OF_STOCK` | Webhook nhận đúng hạn nhưng job hết hạn đã ghi trước, mã chưa bị thay thế (`CONC-07`) |
| `PAID` | `SHIPPED` | Admin bấm "Đã ship" |
| `SHIPPED` | `COMPLETED` | Admin bấm "Hoàn tất" |
| `PAID` | `OUT_OF_STOCK` | Admin bấm "Hết hàng" (chưa ship) |
| `OUT_OF_STOCK` | `CANCELLED_REFUNDED` | Admin đã chuyển khoản hoàn và bấm "Đã hoàn tiền" |
| `PAID` / `SHIPPED` | `NO_SHOW` | Admin bấm "Khách không nhận hàng", chỉ từ ngày giao trở đi |

Mọi chuyển khác → **409**, không đổi dữ liệu. Mỗi lần chuyển ghi timeline bất biến (trước → sau, thời gian, tên + SĐT admin, lý do) và audit log.

**Thanh toán & QR:**
- Chỉ QR động + webhook (SePay hoặc tương đương). QR đúng `total`, nội dung đúng `paymentCode`. Webhook phải xác thực chữ ký/API key, idempotent theo `gatewayTransactionId`.
- Hạn thanh toán mặc định 15 phút (admin chỉnh 5–30 phút).
- Hết hạn: đơn `CANCELLED_UNPAID`/`PAYMENT_TIMEOUT`, mã `EXPIRED`, hiện nút **"Lấy mã QR mới"**. Cấp mã mới `ACTIVE` (`attemptNo`, `qrReloadCount`), hạn mới, mã cũ `SUPERSEDED` vĩnh viễn. Tiền vào mã cũ → `UNMATCHED` "Mã QR cũ đã bị thay thế".
- Mọi giao dịch không khớp (sai tiền, sai/thiếu mã, mã cũ, đơn hết hạn/đã huỷ/đã thanh toán) → lưu `UNMATCHED` kèm lý do, không đổi đơn; admin xử lý tay và đánh dấu đã xử lý kèm ghi chú bắt buộc.
- Trang thanh toán cập nhật trạng thái ≤ 3 giây sau webhook; nếu khách đóng tab vẫn tra cứu được.

**Hết hàng sau thanh toán:**
- Chỉ nút "Hết hàng" trên đơn `PAID` (chưa ship). Hộp thoại xác nhận hiện SĐT khách cỡ lớn bấm gọi.
- Hoàn **100% cả đơn gồm phí ship**, không hoàn một phần, không đổi món trong hệ thống. Cam kết trong 24 giờ.
- Trước khi bấm "Đã hoàn tiền" phải nhập đủ: ngân hàng, số tài khoản, tên chủ tài khoản.
- Gọi 2 lần cách ≥ 5 phút không được → đơn **giữ nguyên `OUT_OF_STOCK`** ("Hết hàng – chờ khách phản hồi"), không tự huỷ/không tự hoàn. Khách không cần thao tác gì trên web.
- Khách không nhận hàng đúng ngày (sau 2 cuộc gọi cách ≥ 5 phút/sai địa chỉ/từ chối) → `NO_SHOW`, **không hoàn tiền**, chỉ từ ngày giao trở đi.

**Đăng nhập, email, audit:**
- Đăng nhập admin: chỉ ô SĐT → nếu thuộc `ADMIN_USERS` gửi OTP 6 số tới **toàn bộ** `TRUSTED_EMAILS`; OTP lưu hash, hạn 5 phút, dùng 1 lần, gửi lại sau 60 giây; tối đa 5 lần gửi/giờ/SĐT, 20 lần/giờ/IP, 5 lần nhập sai/OTP, 10 lần sai/15 phút/SĐT → khoá 15 phút. SĐT lạ báo lỗi chung, **không gửi email**.
- Session cookie `HttpOnly` + `SameSite=Strict` + `Secure`; hết hạn sau 30 phút không thao tác, tối đa 12 giờ; không "ghi nhớ thiết bị"; không token trong localStorage.
- Email chỉ có 2 loại: OTP đăng nhập (kèm tên + SĐT người yêu cầu) và **đổi giá món** (tên món, giá cũ → giá mới, thời gian, người đổi). Đổi giá không đổi số tiền thì không gửi mail.
- Audit log append-only: đăng nhập/xuất, OTP, CRUD món/danh mục, bật/tắt còn-hết, đổi giá (cũ→mới), đổi phí ship/ngày nghỉ/thời hạn, upload ảnh, mọi chuyển trạng thái đơn, thông tin hoàn tiền, đánh dấu hoàn tiền/xử lý giao dịch chưa khớp.

**Admin đơn hàng:**
- Tab/lọc theo trạng thái, tìm mã/SĐT/tên, lọc ngày; chi tiết có đủ khách, địa chỉ, món + ghi chú, tiền, giao dịch, timeline, nút thao tác đúng trạng thái.
- **Âm thanh đơn mới** khi đơn chuyển `PAID`: phát 1 lần/đơn, không cần F5 (realtime hoặc polling ≤ 5 giây), không phát lại đơn cũ khi F5; có công tắc bật/tắt âm thanh; nếu autoplay bị chặn hiện nhắc bật và vẫn hiện badge.

**Tra cứu khách:** `/tra-cuu` cần đúng **mã đơn + SĐT**; sai báo chung "Không tìm thấy đơn hàng"; không có nút huỷ/sửa; rate limit chống dò mã.

## 4. Quy trình bắt buộc khi làm một thay đổi

1. **Đọc trước khi sửa:** đọc phần liên quan trong `requirements.md` (mục 7.x, 10, 11, 12) và file code liên quan. Kiểm tra `git status`/`git diff` để không đè lên việc đang làm dở của người dùng.
2. **Lập bản đồ tác động:** liệt kê rõ mã quy tắc (`MENU-xx`, `PAY-xx`, `CONC-xx`…), trạng thái bị ảnh hưởng, ca `EDGE-xx`, `AT-xx` cần đạt, migration dữ liệu nếu có.
3. **Chốt phương án dữ liệu:** tiền là số nguyên VND; thời gian lưu UTC, tính ngày/giờ theo `Asia/Ho_Chi_Minh`; dùng transaction; thêm unique index/partial unique nếu có ràng buộc duy nhất. Nếu luồng có thể chạy song song → áp dụng mục 5 bên dưới.
4. **Backend trước:** entity/migration → service (kiểm tra quyền + validate + nghiệp vụ + transaction + audit/timeline) → controller/DTO (whitelist, forbid unknown fields) → giới hạn tần suất. Không kiểm tra nghiệp vụ chỉ ở frontend.
5. **Frontend sau:** chỉ hiển thị dữ liệu server trả, báo lỗi tiếng Việt rõ theo trường, có trạng thái loading/disabled chống bấm lặp (nhưng backend vẫn là nơi chống trùng); giữ giao diện Tết, responsive 320px+; admin dùng tốt desktop.
6. **Cập nhật cấu hình/tài liệu:** nếu thêm biến môi trường/route/bảng, cập nhật `.env.example`, `docker-compose.yml`, README vận hành; không đưa bí mật thật vào repo.
7. **Viết/chạy test:** test unit/e2e backend cho quy tắc và `EDGE`; test đồng thời cho luồng tranh chấp; kiểm tra build/lint; thử UI mobile (storefront) và desktop (admin). Chỉ báo hoàn thành khi lệnh test liên quan chạy qua (hoặc nêu rõ lý do không chạy được).

Lệnh kiểm tra hiện có của repo (chạy trong thư mục tương ứng):

```powershell
# Backend — D:\Workspace\My Project\OmniShop\backend
npm run lint
npm run test
npm run test:e2e
npm run build

# Frontend — D:\Workspace\My Project\OmniShop\frontend
npm run build
```

## 5. Giao thức chống race condition (bắt buộc — `CONC-01`…`CONC-18`)

PostgreSQL là trọng tài duy nhất. Khoá UI, mutex trong bộ nhớ hay `async` chỉ là phụ.

Công thức chung cho thao tác trên một đơn:

```sql
BEGIN;
-- 1. Khoá dòng đơn trước (mọi luồng cùng thứ tự khoá)
SELECT * FROM orders WHERE id = :orderId FOR UPDATE;

-- 2. Kiểm tra điều kiện nghiệp vụ trên dữ liệu vừa khoá

-- 3. Cập nhật có điều kiện (compare-and-set); bắt buộc affectedRows = 1
UPDATE orders
SET status = 'PAID', paid_at = now()
WHERE id = :orderId
  AND status = 'PENDING_PAYMENT'
  AND payment_code = :code
  AND payment_expires_at >= :receivedAt;

-- 4. Ghi PaymentTransaction (unique gateway_transaction_id),
--    PaymentCode PAID, OrderStatusHistory, AuditLog trong cùng transaction

COMMIT;
-- 5. Chỉ sau commit mới phát âm thanh/gửi email (idempotent, chống trùng)
```

Checklist bắt buộc:

- [ ] Mọi thao tác ghi có tranh chấp nằm trong transaction; không "đọc → kiểm tra → ghi" ngoài khoá.
- [ ] Khoá dòng đơn `FOR UPDATE` khi xử lý webhook, job hết hạn, cấp QR mới, admin chuyển trạng thái/lưu STK/đánh dấu hoàn tiền.
- [ ] Cập nhật trạng thái dạng `UPDATE ... WHERE status = :expected AND <điều kiện>`; affected ≠ 1 → rollback, 409 (hoặc `UNMATCHED` với webhook), không ghi timeline/audit/âm thanh.
- [ ] Unique/partial unique ở DB: `Order.code`, `Order.idempotencyKey`, `PaymentCode.code`, `PaymentTransaction.gatewayTransactionId`, và **mỗi đơn tối đa 1 `PaymentCode` `ACTIVE`** (`WHERE status = 'ACTIVE'`).
- [ ] Webhook idempotent theo `gatewayTransactionId`; chỉ một transaction được chuyển trạng thái và phát âm thanh; âm thanh có khoá duy nhất theo đơn.
- [ ] Tác dụng phụ (âm thanh, email) sau commit; retry không gây trùng; lỗi DB trả 5xx để cổng gửi lại webhook.
- [ ] Webhook đúng hạn vs job hết hạn: `receivedAt` ghi giờ server; nếu job đã ghi `CANCELLED_UNPAID` (`PAYMENT_TIMEOUT`) nhưng mã còn hiện hành (`EXPIRED`, chưa `SUPERSEDED`), `receivedAt ≤ expiresAt` và món còn hàng → webhook thắng, chuyển `PAID` (hoặc `OUT_OF_STOCK`); còn lại `UNMATCHED`.
- [ ] Lấy QR mới đồng thời: request thứ hai khi đơn đã `PENDING_PAYMENT` với mã `ACTIVE` mới → trả đúng QR hiện hành, **không** tạo mã mới/không tăng `qrReloadCount`; mã cũ → `SUPERSEDED`; không bao giờ có 2 mã `ACTIVE`.
- [ ] Job hết hạn dùng `FOR UPDATE SKIP LOCKED`/cập nhật điều kiện, an toàn khi nhiều worker.
- [ ] Tạo đơn trùng: unique `idempotencyKey` + khoá theo `hash(phone + giỏ)`/advisory lock, kiểm tra lại bên trong transaction.
- [ ] OTP: tuần tự theo SĐT, một OTP hiệu lực, tiêu thụ nguyên tử, đếm sai/rate limit nguyên tử trong DB.
- [ ] Đổi giá/tắt món: khoá dòng sản phẩm khi sửa để audit/email ghi đúng chuỗi `cũ → mới`; snapshot đơn không đổi.
- [ ] Bắt deadlock/serialization (`40001`/`40P01`) → rollback, retry tối đa 3 lần; không gọi mạng ngoài (SMTP/ngân hàng) trong transaction.
- [ ] Có test chạy song song thật (nhiều kết nối/barrier) cho `EDGE-77`…`EDGE-90` và `AT-31`…`AT-33`.

## 6. Dữ liệu, bảo mật, vận hành

- **PostgreSQL 16** cho production; SQLite/JSON chỉ cho dev/test. Dùng migration/seed thật; không mock frontend.
- Bảng/trường tối thiểu theo mục 6 `requirements.md`: `Product`, `Category`, `Order`, `OrderItem`, `PaymentCode`, `PaymentTransaction`, `OrderStatusHistory`, `OtpCode`, `AuditLog`, `SiteSetting` (hoặc tên tương đương nhưng đủ dữ liệu).
- `Order`: có `statusReason`, `qrReloadCount`, `idempotencyKey`, snapshot tiền/ship; `PaymentCode` lưu lịch sử mỗi QR (`ACTIVE`/`EXPIRED`/`SUPERSEDED`/`PAID`).
- Bảo mật: HTTPS production, helmet, CORS whitelist, validate input, rate limit login/OTP/tạo đơn/tra cứu/webhook, upload magic-byte JPEG/PNG/WebP ≤ 5MB đổi tên UUID, escape dữ liệu khách nhập, không lộ PII qua API công khai.
- Hiệu năng: mục tiêu ~2.000 khách/ngày, 200 đồng thời; API đọc p95 < 500ms; tạo đơn < 1s; webhook < 2s; âm thanh admin ≤ 5s.
- Backup DB hằng ngày giữ 30 ngày, volume ảnh giữ khi deploy; `/api/health` kiểm tra DB/cấu hình.
- Thiếu env bắt buộc (DB, `ADMIN_USERS`, `TRUSTED_EMAILS`, SMTP, cổng thanh toán) → báo lỗi rõ khi khởi động/health, không chạy giả lập âm thầm ở production.
- Không làm SEO/đa ngôn ngữ; giao diện tiếng Việt, responsive.

## 7. Playbook nhanh theo loại thay đổi

| Nếu sửa… | Bắt buộc kiểm tra |
| :--- | :--- |
| Món/danh mục/giá/`/menu` | `MENU`, `CART`, `MAIL-03/04`, `AUD`; không biến thể; `unitNote`; đổi giá gửi mail cũ→mới; tắt món ảnh hưởng giỏ/đơn chờ |
| Giỏ/checkout/ngày giao | `CART`, `ORD-01..14`, `SHIP`; Hà Nội only; ngày mai→+14; blocked dates; snapshot; chống trùng; idempotency; không sửa đơn sau đặt |
| QR/webhook/thanh toán | `PAY-01..22`, `CONC-05..10`, `CONC-15..16`, `EDGE-01..16`, `EDGE-77..82`; xác thực webhook, idempotent, `UNMATCHED`, reload QR, mã cũ `SUPERSEDED` |
| Trạng thái đơn/admin | `ADM`, bảng 4.3, `ORD-20/21`, `CONC-02/03/12`; 409 khi sai trạng thái; timeline + audit; âm thanh 1 lần; SĐT bấm gọi |
| Hết hàng/hoàn tiền/no-show | `OOS-01..12`, `SHIP-05..06`; chỉ từ `PAID`; hoàn 100% gồm ship; đủ 3 trường STK; không tự huỷ khi chưa liên hệ được; `NO_SHOW` không hoàn tiền và chỉ từ ngày giao |
| Đăng nhập/OTP/email | `AUTH-01..14`, `MAIL`, `CONC-13`; SĐT+OTP, không mật khẩu; gửi mọi `TRUSTED_EMAILS`; không mail khi sai OTP/SĐT lạ; cookie HttpOnly; rate limit |
| Cấu hình/audit/tra cứu | `CFG`, `AUD`, `LOOK`; audit append-only đủ cũ→mới; lookup cần mã đơn + SĐT; rate limit; env-only với admin/email/SMTP/SePay |
| Deploy/Docker/DB | `SYS-04..08`, `NFR`, mục 9; Postgres 16, volume, health, backup, `.env.example`/`docker-compose.yml`, không bí mật trong repo |

## 8. Kiểm thử tối thiểu trước khi báo hoàn thành

- Chạy test backend liên quan (`npm run test`, `npm run test:e2e`) và build frontend/backend.
- Với mỗi thay đổi, nêu rõ đã đối chiếu các `AT-xx` / `EDGE-xx` nào; thêm test mới nếu hành vi chưa được phủ.
- Ca ⭐ trong mục 10 và 11 phải được kiểm chứng trước go-live; không bỏ qua vì "khó xảy ra".
- Với luồng đồng thời: test phải dùng nhiều kết nối/thread thật, không chỉ mock tuần tự; kiểm tra bất biến (không mất tiền, không trùng trạng thái/âm thanh/hoàn tiền, ≤ 1 QR `ACTIVE`/đơn).
- Kiểm tra nhanh UI: storefront 320px+ (mobile), admin desktop; thông báo lỗi tiếng Việt; trạng thái loading/disabled; không lộ dữ liệu khách.
- Definition of Done đầy đủ ở mục 12.5 `requirements.md`.

## 9. Cập nhật `requirements.md` khi có thay đổi được duyệt

Mọi thay đổi nghiệp vụ/phạm vi/quy tắc đã được chủ quán duyệt (chat, văn bản, UAT) **phải làm trước khi code theo thay đổi đó**:

1. Sửa quy tắc liên quan ở mục 4 (trạng thái), 5 (luồng), 6 (dữ liệu), 7 (quy tắc), 8–9 (NFR/deploy), 10 (`EDGE-xx`), 11 (`AT-xx`), 12.2 (`ASM-xx`) nếu cần.
2. Tăng số **Phiên bản** ở header tài liệu (và cập nhật ngày).
3. Thêm một dòng vào bảng **12.7 Nhật ký thay đổi**: ngày, phiên bản, nội dung thay đổi cụ thể, người duyệt (`Chủ quán` hoặc `Chủ quán (yêu cầu qua chat)`).
4. Nếu là mặc định BA đề xuất chưa được chủ quán xác nhận rõ, ghi vào `ASM-xx` và (nếu cần) `OQ-xx`; không tự ý coi là yêu cầu đã chốt.
5. Sau đó mới sửa code/tests và ghi rõ mã quy tắc đã cập nhật.

Không sửa `requirements.md` để hợp thức hoá code sai hoặc vượt phạm vi khi chưa có yêu cầu của chủ quán.

## 10. Bẫy thường gặp ở repo này

- `README.md` và code cũ vẫn còn mô tả đăng nhập mật khẩu admin, COD, nhận tại quán, khung giờ, biến thể → **đã bị thay thế bởi `requirements.md`**; không làm theo tài liệu cũ.
- WIP hiện tại có `frontend/src/data/tetMenuMockData.ts`, `variantId`/`variantLabel` trong giỏ/modal → **phải loại bỏ khỏi luồng production**, thay bằng API thật và `unitNote`; giữ `lineNote` và giao diện Tết.
- WIP giỏ hàng đã chuyển lên context toàn cục và `/menu` đã thành trang chính → giữ hướng này, không quay lại cấu trúc cũ.
- Đừng quên `statusReason` để phân biệt `CANCELLED_UNPAID` do quá hạn (`PAYMENT_TIMEOUT`) với do hết món (`ITEM_OUT_OF_STOCK`): chỉ loại quá hạn mới được lấy QR mới.
- Reload QR không tạo đơn mới và không cho sửa món/giá/địa chỉ/ngày giao; mã cũ phải bị vô hiệu ngay.
- Webhook không được "đoán" đơn theo số tiền hoặc nội dung mờ; mã QR cũ/sai/không khớp phải vào `UNMATCHED`.
- Đừng phát âm thanh cho đơn cũ khi F5 hoặc phát trùng khi webhook retry.
- Đừng quên ghi audit cho cả các thay đổi không gửi email (còn/hết, mô tả, ảnh, phí ship, ngày nghỉ, upload…).
