# OmniShop — Tài liệu yêu cầu (Requirements)

| Mục | Nội dung |
| :--- | :--- |
| Phiên bản | 1.2 |
| Ngày lập | 27/12/2026 |
| Cập nhật gần nhất | 27/12/2026 |
| Trạng thái | Đã chốt nghiệp vụ với chủ quán — chờ duyệt khi đọc |
| Đối tượng đọc | AI coding agent và đội phát triển |
| Vị trí | `requirements.md` tại thư mục gốc dự án |
| Ngôn ngữ | Tiếng Việt (sản phẩm chỉ dùng tiếng Việt) |

> **Đây là nguồn chuẩn duy nhất (source of truth) cho việc xây dựng và kiểm thử OmniShop.**
> Khi tài liệu này mâu thuẫn với `README.md`, code cũ hoặc code đang làm dở, **tài liệu này thắng**.
> Không tự ý thêm tính năng ngoài phạm vi. Nếu gặp điểm mơ hồ, ghi vào mục **Câu hỏi mở (12.3)** và chọn phương án an toàn nhất cho dữ liệu/tiền của khách.

## Quy ước đọc tài liệu

- **MUST / BẮT BUỘC**: phải làm đúng, thiếu là lỗi.
- **MUST NOT / KHÔNG ĐƯỢC**: cấm làm.
- **SHOULD / NÊN**: làm nếu không ảnh hưởng tiến độ; bỏ qua phải ghi lý do.
- **MAY / CÓ THỂ**: tuỳ chọn.
- Mỗi quy tắc có mã: `SYS`, `ROLE`, `MENU`, `CART`, `ORD`, `PAY`, `SHIP`, `OOS`, `ADM`, `AUTH`, `MAIL`, `AUD`, `LOOK`, `CFG`, `CONC`, `NFR`.
- Ca lỗi/ngoại biên có mã `EDGE-xx` (mục 10). Tiêu chí nghiệm thu có mã `AT-xx` (mục 11).
- Giả định có mã `ASM-xx` (mục 12.2). Giả định vẫn phải được triển khai đúng như tài liệu cho đến khi chủ quán đổi ý.

### Chỉ dẫn bắt buộc cho AI khi triển khai

1. Đọc toàn bộ tài liệu trước khi sửa code. Mỗi thay đổi lớn phải đối chiếu mã quy tắc liên quan.
2. **Không** triển khai các mục trong phần "Không làm đợt này" (mục 2.2).
3. **Không** dùng dữ liệu mock/hardcode danh mục món ở production; backend là nguồn dữ liệu duy nhất.
4. **Không** đưa lại: biến thể món, đăng nhập bằng mật khẩu, COD, giao ngoài Hà Nội, tự huỷ đơn phía khách, ưu đãi/tặng quà/freeship, xác nhận thanh toán thủ công.
5. Mọi quy tắc nghiệp vụ phải được kiểm tra ở **backend**; frontend chỉ hiển thị và báo lỗi.
6. Mọi thay đổi trạng thái đơn, giá, cấu hình, hoàn tiền phải ghi **audit log** và **timeline đơn hàng**.
7. Viết test cho các luồng chính, các ca `EDGE-xx` và `AT-xx` liên quan trước khi báo hoàn thành.
8. Giữ nguyên các tính năng hiện có không mâu thuẫn với tài liệu này (giao diện Tết, upload ảnh, quản lý món, cài đặt thương hiệu…).
9. **Chống tranh chấp đồng thời**: mọi luồng có thể chạy song song (webhook, hết hạn đơn, lấy QR mới, đặt hàng trùng, admin thao tác đơn, OTP, đổi giá) phải dùng transaction + khoá dòng/ghi nguyên tử theo mục **7.13 (CONC)**; không dùng khoá trong bộ nhớ làm cơ chế duy nhất.
10. **Cập nhật tài liệu khi có thay đổi được duyệt**: trong quá trình triển khai, mọi thay đổi nghiệp vụ/phạm vi/quy tắc đã được chủ quán duyệt (qua chat, văn bản hoặc UAT) **phải được cập nhật ngay vào file này** — sửa quy tắc liên quan, tăng phiên bản, ghi vào **Nhật ký thay đổi (mục 12.7)** kèm ngày và nội dung — **trước khi** tiếp tục code theo thay đổi đó. Không để tài liệu lệch với sản phẩm.

## Mục lục

1. Bối cảnh & mục tiêu
2. Phạm vi
3. Vai trò & phân quyền
4. Thuật ngữ & trạng thái đơn
5. Luồng nghiệp vụ chính
6. Mô hình dữ liệu khái niệm
7. Yêu cầu chức năng chi tiết
8. Yêu cầu phi chức năng
9. Cấu hình, triển khai & vận hành
10. Ca lỗi & ngoại biên (Unhappy paths)
11. Bộ tiêu chí nghiệm thu (Acceptance tests)
12. Giả định, câu hỏi mở & lộ trình

---

## 1. Bối cảnh & mục tiêu

### 1.1 Giới thiệu

**OmniShop** là website bán hàng và quản trị cho cửa hàng đặc sản truyền thống Việt Nam (giò lụa LENA LE, chả bò Đà Nẵng, chả quế nướng ống tre, nem tôm đất chưa rán, chả ram tôm đất Bình Định, nem chua lá ổi, giò thủ xào mộc nhĩ, chả cốm làng Vòng…).

- **Khách hàng (không cần tài khoản)**: xem thực đơn, chọn món, nhập địa chỉ Hà Nội, chọn ngày giao, **thanh toán trước online bằng QR ngân hàng**, theo dõi trạng thái đơn.
- **Chủ quán/nhân viên**: đăng nhập trang `/admin` bằng SĐT + OTP email để quản lý món, giá, đơn hàng, hoàn tiền, cấu hình và xem audit log.

### 1.2 Quy mô vận hành

| Chỉ số | Giá trị |
| :--- | :--- |
| Khách hàng/ngày | Khoảng **2.000 khách** |
| Người dùng đồng thời giờ cao điểm | Khoảng **200 khách** |
| Hình thức bán | Chỉ online, **trả tiền trước 100%** |
| Phạm vi giao | **Chỉ Hà Nội** |
| Phí ship | Cố định **45.000đ/đơn**, admin sửa được |

### 1.3 Mốc thời gian

- Tết Nguyên đán 2027 (Đinh Mùi): **06/02/2027**.
- Hạn phát hành bản chạy chính thức: **trước Tết 1 tháng ≈ 06/01/2027** (ASM-01).
- Ngày lập tài liệu: 27/12/2026.

### 1.4 Hiện trạng code & hướng tiếp tục

- Frontend: React 19 + TypeScript + Vite + Tailwind CSS v4 + Framer Motion; trang bán `/` và `/admin` (alias `/quan-tri`).
- Backend: NestJS + TypeORM; hiện hỗ trợ SQLite/JSON fallback cho dev; deploy Docker.
- **Đang làm dở (chưa commit)**: trang `/menu` giao diện Tết, dữ liệu mock `frontend/src/data/tetMenuMockData.ts`, có biến thể món, ghi chú từng món trong giỏ, giỏ hàng chuyển lên tầng App, trang chủ bỏ giỏ hàng cũ.
- **Hướng đúng cần giữ**: giao diện Tết, `/menu` là thực đơn chính thức, giỏ hàng có ghi chú món.
- **Phải sửa theo tài liệu này**: bỏ biến thể; bỏ mock; thêm thanh toán QR + webhook, đăng nhập SĐT + OTP, đơn giao Hà Nội theo ngày hẹn, trạng thái đơn mới, hết hàng/hoàn tiền, audit log, âm thanh đơn mới, email cảnh báo; chuyển PostgreSQL cho production; bỏ COD/ưu đãi.

---

## 2. Phạm vi

### 2.1 Trong phạm vi đợt này (BẮT BUỘC)

1. Giao diện Tết cho storefront; `/menu` là thực đơn chính thức lâu dài, dữ liệu backend (không mock).
2. Sản phẩm không biến thể; mỗi món 1 gói/1 khẩu phần, có chú thích sau tên; admin thêm/sửa/xoá món, danh mục, ảnh, giá, bật/tắt còn/hết.
3. Giỏ hàng khách vãng lai (localStorage), ghi chú từng món, kiểm tra lại tồn/giá khi mở giỏ và khi đặt.
4. Đặt hàng: tên, SĐT, địa chỉ Hà Nội, **ngày giao bắt buộc**, phí ship cố định admin sửa được; không đổi đơn sau khi đặt.
5. Thanh toán online trước qua **QR động + webhook ngân hàng (SePay hoặc tương đương)**; đơn hết hạn 15 phút; giao dịch chưa khớp xử lý tay.
6. Quản lý đơn trong `/admin`: trạng thái, timeline, âm thanh đơn mới, thao tác Đã ship / Hoàn tất / Hết hàng / Khách không nhận hàng / Đã hoàn tiền.
7. Luồng hàng hết sau thanh toán: gọi khách, nhập STK hoàn, huỷ cả đơn + hoàn 100% (gồm ship), trạng thái chờ khách phản hồi nếu không liên hệ được.
8. Đăng nhập admin bằng **SĐT + OTP 6 số gửi tới toàn bộ email tin cậy**; không mật khẩu.
9. Email cảnh báo: khi đăng nhập (email OTP) và khi đổi giá sản phẩm (tên món, giá cũ → mới) tới toàn bộ email tin cậy.
10. Audit log đầy đủ; tra cứu đơn cho khách bằng mã đơn + SĐT.
11. PostgreSQL 16 cho production; Docker; sẵn sàng chuyển Oracle Cloud.
12. Bộ tiêu chí nghiệm thu, ca lỗi/ngoại biên, kiểm thử tải theo quy mô mục 1.2.

### 2.2 Không làm đợt này (Phase sau / Backlog)

| Mục | Ghi chú |
| :--- | :--- |
| Tài khoản/đăng nhập khách, lịch sử đơn xuyên thiết bị | Khách vãng lai; không đăng nhập |
| COD, giao tiền mặt, khách tự đến lấy | Web chỉ trả trước online, giao tận nơi Hà Nội |
| Khách tự huỷ/đổi đơn trên web | Mọi huỷ do quán xử lý |
| Ưu đãi theo mốc, tặng quà, freeship, mã giảm giá, tích điểm | Chủ quán: "trước mắt chưa có ưu đãi gì" |
| Biến thể món (500g/1kg…), SKU | Mỗi món 1 gói, chú thích sau tên |
| Giao ngoài Hà Nội, chia vùng phí ship | Chỉ Hà Nội, 1 mức phí |
| Giao trong ngày, chọn khung giờ | Chỉ chọn ngày, từ ngày mai |
| Phân quyền nhân viên, tài khoản nhân viên riêng | Nhân viên dùng tài khoản admin như chủ quán |
| Xác nhận thanh toán thủ công | Chỉ webhook hợp lệ đánh dấu đã thanh toán |
| Hoàn tiền tự động qua cổng | Hoàn thủ công qua ngân hàng, ghi nhận trên hệ thống |
| Đa ngôn ngữ, SEO (meta/sitemap/schema), PWA/app | Không cần SEO; chỉ responsive tiếng Việt |
| Khách tự xoá dữ liệu cá nhân, trang chính sách bảo mật đầy đủ | Tính sau; vẫn thu thập tối thiểu và bảo vệ dữ liệu |
| Hoá đơn điện tử, tích hợp kế toán, in nhiệt | Chưa yêu cầu |

### 2.3 Quy tắc bảo toàn hướng phát triển

- `SYS-09 [MUST NOT]` Không triển khai bất kỳ mục nào ở 2.2 nếu chưa có yêu cầu mới bằng văn bản.
- `SYS-10 [MUST]` Các thành phần đang làm dở đi đúng hướng (giao diện Tết, `/menu` chính thức, ghi chú món trong giỏ, cấu trúc giỏ hàng toàn cục) được giữ và hoàn thiện theo tài liệu này.

---

## 3. Vai trò & phân quyền

| Vai trò | Định danh | Quyền |
| :--- | :--- | :--- |
| **Khách** | Không đăng nhập (guest) | Xem menu, giỏ hàng, đặt & thanh toán, tra cứu đơn của mình. **Không** huỷ/đổi đơn. |
| **Admin** | SĐT có trong `ADMIN_USERS` + OTP email | Toàn quyền như nhau: quản lý món, giá, đơn, hoàn tiền, cấu hình, giao dịch chưa khớp, audit log, xem doanh thu. |

- `ROLE-01 [MUST]` Hệ thống chỉ có 2 nhóm tác nhân: Khách và Admin. Không có vai trò trung gian.
- `ROLE-02 [MUST]` Khách không cần đăng nhập/kích hoạt; không có màn hình đăng ký/đăng nhập khách.
- `ROLE-03 [MUST NOT]` Khách không có chức năng huỷ đơn, sửa đơn, đổi địa chỉ/ngày giao, tự hoàn tiền.
- `ROLE-04 [MUST]` Admin là các SĐT khai báo trong biến môi trường `ADMIN_USERS` (định dạng `SĐT:Tên`, nhiều người cách nhau dấu phẩy). Tên chỉ dùng cho log/email/thông báo; **mọi admin có cùng toàn quyền**.
- `ROLE-05 [MUST]` Nhân viên cửa hàng dùng chung tài khoản admin như chủ quán (không tạo tài khoản/role riêng). Việc hạn chế sửa giá dựa vào: máy quản lý đặt tại cửa hàng, OTP gửi email tin cậy, email cảnh báo mọi lần đổi giá, audit log.
- `ROLE-06 [MUST NOT]` Không có đăng ký công khai, không có màn hình thêm/sửa tài khoản admin, không có đổi mật khẩu. Thêm/xoá admin hoặc email tin cậy chỉ bằng sửa biến môi trường khi deploy/restart.
- `ROLE-07 [MUST]` Mọi trang/API `/admin` (trừ API đăng nhập) phải yêu cầu phiên admin hợp lệ; mọi API khách chỉ được trả dữ liệu công khai cần thiết.

---

## 4. Thuật ngữ & trạng thái đơn

### 4.1 Thuật ngữ

| Thuật ngữ | Nghĩa |
| :--- | :--- |
| Khách | Người mua lẻ, không có tài khoản |
| Admin | Một SĐT trong `ADMIN_USERS`, gồm chủ quán và nhân viên |
| Email tin cậy | Danh sách email trong `TRUSTED_EMAILS`, nhận OTP và cảnh báo |
| Ngày giao | Ngày khách chọn nhận hàng lúc đặt (`YYYY-MM-DD`, giờ Việt Nam) |
| Mã đơn | Mã công khai duy nhất của đơn (dùng tra cứu) |
| Mã thanh toán | Nội dung chuyển khoản duy nhất của đơn (dùng đối soát webhook) |
| Hết hàng | Món bị admin tắt "còn hàng" hoặc đơn bị đánh dấu không đủ hàng sau thanh toán |
| Unmatched | Giao dịch tiền vào không khớp đơn nào (sai số tiền/nội dung, đơn hết hạn/đã huỷ…) |

### 4.2 Trạng thái đơn hàng

| Mã | Nhãn hiển thị | Ý nghĩa |
| :--- | :--- | :--- |
| `PENDING_PAYMENT` | Chờ thanh toán | Đơn vừa tạo, chưa có tiền; chờ QR/webhook; hết hạn sau 15 phút |
| `PAID` | Đã thanh toán – Chờ giao | Webhook xác nhận tiền về; chờ quán giao |
| `SHIPPED` | Đã ship | Quán đã giao hàng cho đơn vị giao/nhân viên |
| `COMPLETED` | Hoàn tất | Khách đã nhận hàng |
| `OUT_OF_STOCK` | Hết hàng – chờ xử lý | Đơn đã thanh toán nhưng món không còn; chờ gọi khách, lấy STK, hoàn tiền |
| `CANCELLED_REFUNDED` | Huỷ – Đã hoàn tiền | Đã chuyển hoàn 100% (hàng + ship) cho khách |
| `CANCELLED_UNPAID` | Huỷ – Chưa thanh toán | Quá hạn thanh toán hoặc món hết trước khi khách trả tiền. Riêng lý do **quá hạn thanh toán** có thể mở lại thành `PENDING_PAYMENT` bằng nút "Lấy mã QR mới" (PAY-17, PAY-18) |
| `NO_SHOW` | Khách không nhận hàng | Quá ngày hẹn không nhận được hàng (không liên hệ được, sai địa chỉ, từ chối nhận); mất đơn, không hoàn tiền |

### 4.3 Luật chuyển trạng thái

| Từ | Sang | Điều kiện / tác nhân |
| :--- | :--- | :--- |
| `PENDING_PAYMENT` | `PAID` | Webhook hợp lệ, đúng tiền + đúng mã QR đang hiệu lực (`ACTIVE`) + nhận trong hạn + món còn hàng |
| `PENDING_PAYMENT` | `OUT_OF_STOCK` | Webhook hợp lệ nhưng có món đã hết hàng (ghi nhận đã thanh toán rồi vào luồng hết hàng) |
| `PENDING_PAYMENT` | `CANCELLED_UNPAID` | Hết hạn thanh toán (lý do `PAYMENT_TIMEOUT`), hoặc món hết hàng trước khi khách trả tiền (lý do `ITEM_OUT_OF_STOCK`) |
| `CANCELLED_UNPAID` (lý do `PAYMENT_TIMEOUT`) | `PENDING_PAYMENT` | Khách bấm "Lấy mã QR mới": còn trong 24 giờ từ lúc tạo đơn, chưa reload quá 5 lần, tất cả món còn hàng; sinh `paymentCode` mới, hạn mới, mã cũ bị vô hiệu (PAY-17, PAY-18) |
| `CANCELLED_UNPAID` (lý do `PAYMENT_TIMEOUT`) | `PAID` | **Ngoại lệ tranh chấp**: webhook nhận đúng hạn (`receivedAt ≤ paymentExpiresAt` của mã hiện hành) nhưng job hết hạn đã kịp ghi trước; mã QR chưa bị thay thế và món còn hàng — chuyển thẳng sang `PAID` (CONC-07). Nếu món hết hàng → `OUT_OF_STOCK` |
| `PAID` | `SHIPPED` | Admin bấm "Đã ship" |
| `SHIPPED` | `COMPLETED` | Admin bấm "Hoàn tất" |
| `PAID` | `OUT_OF_STOCK` | Admin bấm "Hết hàng" (chỉ khi chưa ship) |
| `OUT_OF_STOCK` | `CANCELLED_REFUNDED` | Admin bấm "Đã hoàn tiền" sau khi đã chuyển khoản hoàn |
| `PAID` hoặc `SHIPPED` | `NO_SHOW` | Admin bấm "Khách không nhận hàng", chỉ cho phép từ ngày giao trở đi |
| Bất kỳ chuyển khác | — | **Bị từ chối** (HTTP 409), ghi log cảnh báo |

- `ORD-20 [MUST]` Trạng thái kết thúc: `COMPLETED`, `CANCELLED_REFUNDED`, `NO_SHOW`, và `CANCELLED_UNPAID`. Ngoại lệ duy nhất chỉ áp dụng cho `CANCELLED_UNPAID` lý do `PAYMENT_TIMEOUT`: (a) mở lại bằng "Lấy mã QR mới" (PAY-17/PAY-18); (b) nhận webhook đúng hạn bị job hết hạn xử lý trước (CONC-07). Đơn `CANCELLED_UNPAID` do `ITEM_OUT_OF_STOCK` là kết thúc vĩnh viễn. Không có thao tác nào khác đưa đơn ra khỏi trạng thái kết thúc.
- `ORD-21 [MUST]` Mỗi lần chuyển trạng thái tạo một bản ghi timeline không sửa được: trạng thái trước → sau, thời gian, tên + SĐT admin thao tác, ghi chú/lý do (nếu có).

---

## 5. Luồng nghiệp vụ chính

### 5.1 F1 — Khách đặt hàng & thanh toán thành công (happy path)

1. Khách vào `/` hoặc `/menu`, xem món theo danh mục/tìm kiếm, thêm món + số lượng + ghi chú món (tuỳ chọn) vào giỏ.
2. Khách mở giỏ: hệ thống đối chiếu lại giá/còn hàng; hiển thị tạm tính + phí ship.
3. Khách nhập **tên, SĐT, địa chỉ Hà Nội (quận/huyện, phường/xã, địa chỉ chi tiết)**, chọn **ngày giao** bắt buộc; xem tổng tiền = tạm tính + phí ship.
4. Khách bấm đặt hàng → backend kiểm tra toàn bộ, tạo đơn `PENDING_PAYMENT`, mã đơn + mã thanh toán duy nhất, hạn thanh toán 15 phút, chốt giá từng món và phí ship.
5. Trang thanh toán hiển thị **QR động đúng số tiền**, nội dung = mã thanh toán, thông tin ngân hàng, đồng hồ đếm ngược.
6. Khách quét QR/chuyển khoản thành công → ngân hàng gọi webhook → hệ thống xác thực, đối chiếu, đánh dấu `PAID`, lưu giao dịch, ghi audit/timeline, phát sự kiện cho `/admin` (chuông âm thanh).
7. Trang thanh toán tự chuyển sang "Đã thanh toán"; khách nhận mã đơn để tra cứu.
8. Admin thấy đơn ở **Đã thanh toán – Chờ giao**, đến ngày giao thì bấm **Đã ship** → **Hoàn tất**.
9. Khách tra cứu `/tra-cuu` bằng mã đơn + SĐT thấy trạng thái mới nhất.

### 5.2 F2 — Hết hàng sau khi khách đã thanh toán

1. Đơn đang `PAID` (chưa ship), admin phát hiện món không còn hàng → bấm **Hết hàng**.
2. Hộp thoại hiện **SĐT khách cỡ lớn (bấm gọi)**, mã đơn, các món, số tiền đã trả; admin xác nhận → đơn sang `OUT_OF_STOCK`, ghi timeline/audit.
3. Admin gọi khách thông báo, xin **ngân hàng + số tài khoản + tên chủ tài khoản** nhận hoàn, nhập vào đơn.
4. Admin chuyển khoản hoàn **toàn bộ tiền hàng + phí ship** ngoài hệ thống ngân hàng, rồi bấm **Đã hoàn tiền** (nhập mã giao dịch hoàn nếu có).
5. Đơn sang `CANCELLED_REFUNDED`; khách tra cứu thấy "Đã hoàn tiền"; không cần khách thao tác gì trên web.
6. Nếu gọi 2 lần (cách ≥ 5 phút) không liên hệ được → đơn **vẫn ở `OUT_OF_STOCK`** ("Hết hàng – chờ khách phản hồi"), ghi chú timeline; không tự huỷ/không tự hoàn khi chưa có STK.

### 5.3 F3 — Khách không nhận hàng đúng ngày hẹn

1. Đến ngày giao, đơn `PAID`/`SHIPPED` không giao được: không nghe máy sau 2 lần gọi cách ≥ 5 phút, sai/thiếu địa chỉ, hoặc khách từ chối nhận.
2. Admin bấm **Khách không nhận hàng** (chỉ từ ngày giao trở đi) → đơn sang `NO_SHOW`, kết thúc.
3. **Không hoàn tiền**, không giao lại; khách tra cứu thấy lý do.

### 5.4 F4 — Đơn quá hạn thanh toán & lấy mã QR mới

1. Hết hạn thanh toán (mặc định 15 phút kể từ lần phát hành QR gần nhất), job/kiểm tra tự động chuyển `PENDING_PAYMENT` → `CANCELLED_UNPAID` với lý do `PAYMENT_TIMEOUT`.
2. Trang thanh toán hiển thị "Đơn đã hết hạn", vô hiệu QR cũ và hiện nút **"Lấy mã QR mới"** (reload).
3. Khách bấm **"Lấy mã QR mới"**: nếu đơn còn trong 24 giờ kể từ lúc tạo, chưa reload quá 5 lần và tất cả món còn hàng → đơn trở lại `PENDING_PAYMENT` với **mã thanh toán mới + hạn thanh toán mới**; mã QR cũ bị vô hiệu vĩnh viễn (`SUPERSEDED`). Khách quét mã mới để trả; nếu đủ điều kiện, thao tác được thực hiện nguyên tử và chống bấm lặp (CONC-09).
4. Nếu không đủ điều kiện (quá 24 giờ, quá 5 lần, có món hết hàng) → báo rõ lý do; khách phải quay lại giỏ/chọn món khác và đặt đơn mới.
5. Nếu tiền về bằng mã QR cũ sau khi đã lấy mã mới, hoặc về sau khi hết hạn mà không có ngoại lệ CONC-07 → ghi nhận giao dịch `UNMATCHED` để admin xử lý tay (mục 5.5).

### 5.5 F5 — Giao dịch chưa khớp

1. Webhook hợp lệ nhưng không khớp điều kiện thanh toán (sai số tiền, sai/không có mã, đơn đã huỷ/hết hạn/không tồn tại) → lưu giao dịch trạng thái `UNMATCHED`, **không đổi trạng thái đơn**.
2. Admin vào mục **Giao dịch chưa khớp** xem thời gian, số tiền, nội dung, mã giao dịch ngân hàng, lý do.
3. Admin xử lý ngoài hệ thống (liên hệ khách hoàn tiền, hoặc khách đặt đơn mới) rồi bấm **Đánh dấu đã xử lý** kèm ghi chú; ghi audit.

### 5.6 F6 — Đăng nhập admin

1. Admin vào `/admin` → nhập **SĐT** (không có ô mật khẩu).
2. Backend kiểm tra SĐT thuộc `ADMIN_USERS`; nếu không thuộc → báo lỗi chung, **không gửi email**.
3. Nếu hợp lệ → sinh mã OTP 6 số, gửi email tới **toàn bộ `TRUSTED_EMAILS`**; email ghi rõ tên + SĐT người đang yêu cầu đăng nhập.
4. Admin nhập OTP (hiệu lực 5 phút) → tạo phiên đăng nhập (cookie HttpOnly); ghi audit; chuyển vào trang quản trị.
5. Phiên tự hết sau 30 phút không thao tác; lần đăng nhập sau lại cần OTP mới.

### 5.7 F7 — Đổi giá sản phẩm

1. Admin sửa giá một món và lưu (giá mới khác giá cũ).
2. Hệ thống lưu giá mới (áp dụng cho đơn tạo sau thời điểm lưu), ghi audit (giá cũ → mới), và gửi email tới **toàn bộ `TRUSTED_EMAILS`**: tên món, giá cũ, giá mới, thời gian, người đổi.
3. Nếu giá không đổi hoặc chỉ đổi trường khác (ảnh, mô tả, còn/hết…) → không gửi email.

---

## 6. Mô hình dữ liệu khái niệm

> Tên bảng/trường có thể điều chỉnh theo code hiện có, nhưng **phải đủ thông tin** cho các quy tắc ở mục 7. Không dùng mảng biến thể.

### 6.1 Product (Món)
`id`, `categoryId`, `name`, `slug` (nếu cần), `unitNote` (chú thích gói/khẩu phần, vd "12 cuốn", "1kg"), `price` (số nguyên VND), `imageUrl`, `badgeText` (tuỳ chọn), `shortDescription`, `description`, `ingredients`, `cookingGuide`/`servingNote`, `isAvailable` (bool còn hàng), `isFeatured` (bool), `sortOrder`, `createdAt`, `updatedAt`.
**Không có** trường biến thể, tồn kho số lượng, giá theo biến thể.

### 6.2 Category (Danh mục)
`id`, `name`, `slug`, `sortOrder`, `createdAt`, `updatedAt`.

### 6.3 Order (Đơn)
`id`, `code` (mã đơn công khai, duy nhất), `status` (mục 4.2), `statusReason` (`PAYMENT_TIMEOUT` | `ITEM_OUT_OF_STOCK` | null — phân biệt lý do `CANCELLED_UNPAID`), `customerName`, `phone`, `province` (luôn "Hà Nội"), `district`, `ward`, `addressDetail`, `deliveryDate` (date), `subtotal`, `shippingFee`, `total`, `paymentCode` (mã QR **đang hiện hành**, duy nhất, đồng bộ với `PaymentCode` trạng thái `ACTIVE`), `paymentExpiresAt`, `qrReloadCount` (mặc định 0, tối đa 5), `idempotencyKey` (duy nhất, chống tạo trùng), `paidAt`, `refundBankName`, `refundBankAccountNumber`, `refundBankAccountName`, `refundedAt`, `refundTransactionRef`, `noShowReason`, `internalNote`, `createdAt`, `updatedAt`.

### 6.4 OrderItem (Dòng món — snapshot)
`id`, `orderId`, `productId` (tham chiếu mềm), `productName`, `unitNote`, `unitPrice`, `quantity`, `lineNote` (ghi chú khách cho món, ≤200 ký tự), `lineTotal`.

### 6.5 PaymentCode (Mã QR phát hành — lịch sử mỗi lần lấy QR)
`id`, `orderId`, `code` (duy nhất, chính là nội dung chuyển khoản), `attemptNo` (1 = QR đầu tiên; 2..6 = các lần bấm "Lấy mã QR mới"), `amount` (bằng `Order.total`), `expiresAt`, `status` (`ACTIVE` | `EXPIRED` | `SUPERSEDED` | `PAID`), `createdAt`, `supersededAt`, `paidAt`.
- Mỗi đơn chỉ có tối đa **1 bản ghi `ACTIVE`** (partial unique index `WHERE status = 'ACTIVE'`).
- Khi bấm "Lấy mã QR mới": mã cũ `ACTIVE` (hoặc `EXPIRED`) → `SUPERSEDED`; tạo mã mới `ACTIVE`, `attemptNo` tăng 1. Mã `SUPERSEDED` **không bao giờ** được dùng để khớp thanh toán.
- Mã hết hạn do job: `ACTIVE` → `EXPIRED` (chỉ khi đơn chuyển `CANCELLED_UNPAID` lý do `PAYMENT_TIMEOUT`).

### 6.6 PaymentTransaction (Giao dịch thanh toán)
`id`, `orderId` (nullable), `paymentCodeId` (nullable — mã QR được khớp/liên quan nếu tìm thấy), `gateway` (vd `sepay`), `gatewayTransactionId` (duy nhất), `amount`, `content`, `rawPayload` (JSON), `status` (`MATCHED` | `UNMATCHED`), `unmatchedReason`, `receivedAt` (giờ server ghi nhận webhook lần đầu), `handledAt`, `handledNote`.

### 6.7 OrderStatusHistory (Timeline đơn)
`id`, `orderId`, `fromStatus`, `toStatus`, `actorName`, `actorPhone`, `note` (ghi cả lý do `statusReason`/reload QR), `createdAt`.

### 6.8 OtpCode
`id`, `phone`, `codeHash` (không lưu mã rõ), `expiresAt`, `attempts`, `consumedAt`, `createdAt`, `requestIp`.

### 6.9 AuditLog
`id`, `createdAt`, `actorName`, `actorPhone`, `action`, `entityType`, `entityId`, `oldValue` (JSON), `newValue` (JSON), `note`, `ip`, `userAgent`.

### 6.10 SiteSetting (Cấu hình)
`shippingFee` (mặc định 45000), `paymentTimeoutMinutes` (mặc định 15, 5–30), `blockedDeliveryDates` (mảng `YYYY-MM-DD`), cùng các cấu hình thương hiệu/banner/chuyện bếp hiện có. Tài khoản admin và email tin cậy **không lưu DB**, lấy từ biến môi trường.

### 6.11 Ràng buộc dữ liệu
- `ORD-22 [MUST]` `Order.code`, `PaymentCode.code`, `gatewayTransactionId` là duy nhất; tạo bằng CSPRNG hoặc sequence + random, không dễ đoán. `Order.idempotencyKey` duy nhất. Mỗi đơn tối đa 1 `PaymentCode` trạng thái `ACTIVE`.
- `ORD-23 [MUST]` Tất cả tiền là số nguyên VND (không dùng số thực/floating point); thời gian lưu UTC, hiển thị và tính ngày theo `Asia/Ho_Chi_Minh`.
- `ORD-24 [MUST]` Mọi thao tác tạo đơn + dòng món + timeline, cập nhật thanh toán + giao dịch + trạng thái, phát hành QR mới, hoàn tiền + trạng thái phải nằm trong **transaction DB** (all-or-nothing).

---

## 7. Yêu cầu chức năng chi tiết

### 7.1 Hệ thống chung (SYS)

- `SYS-01 [MUST]` Hệ thống gồm storefront cho khách (`/`, `/menu`, `/tra-cuu`, trang thanh toán) và trang quản trị `/admin` (alias `/quan-tri`); routing SPA đúng, không vỡ khi refresh trực tiếp.
- `SYS-02 [MUST]` Toàn bộ giao diện, thông báo lỗi, email dùng tiếng Việt; tiền VND; múi giờ `Asia/Ho_Chi_Minh`.
- `SYS-03 [MUST]` Storefront responsive từ 320px đến 1440px+; trang admin ưu tiên máy tính (1280px+), dùng được trên tablet.
- `SYS-04 [MUST]` Giữ stack hiện tại: React + Vite + TypeScript + Tailwind + Framer Motion (frontend); NestJS + TypeORM (backend); Docker để triển khai. Không thêm framework thay thế khi chưa cần.
- `SYS-05 [MUST]` Production dùng **PostgreSQL 16**. SQLite/local JSON chỉ dùng dev/test; không dùng SQLite cho môi trường chạy thật có thanh toán.
- `SYS-06 [MUST]` Mọi ràng buộc nghiệp vụ kiểm tra ở backend (giá, tồn, ngày giao, phí ship, trạng thái, quyền…). Không tin dữ liệu giá/tổng tiền do client gửi.
- `SYS-07 [MUST NOT]` Không dùng mock catalog (`tetMenuMockData.ts` hoặc tương tự) trong luồng production. `/menu`, trang chủ, giỏ hàng phải đọc từ API backend.
- `SYS-08 [MUST]` Cấu hình nhạy cảm (DB, SMTP, SePay, ADMIN_USERS, TRUSTED_EMAILS) lấy từ biến môi trường; cập nhật `.env.example` và `docker-compose.yml`; không commit bí mật.
- `SYS-11 [MUST]` Backend là nguồn sự thật cho giá và tổng tiền; frontend chỉ hiển thị lại giá trị server tính. (Xem thêm `SYS-09`, `SYS-10` tại mục 2.3.)

### 7.2 Thực đơn & sản phẩm (MENU)

- `MENU-01 [MUST]` `/menu` là **thực đơn chính thức lâu dài** (không phải menu Tết theo mùa), khoác giao diện Tết; trang chủ điều hướng khách sang `/menu`; giỏ hàng truy cập được từ `/menu` và header.
- `MENU-02 [MUST]` Món và danh mục lấy từ backend; xoá/ngừng dùng dữ liệu mock; dữ liệu mẫu thật nằm trong DB/seed.
- `MENU-03 [MUST NOT]` **Không có biến thể**: mỗi món là một gói/khẩu phần duy nhất, một giá, một trạng thái còn/hết. Xoá bộ chọn biến thể, mảng variants khỏi UI/API.
- `MENU-04 [MUST]` Mỗi món có `unitNote` (chú thích gói/khẩu phần, tối đa 60 ký tự, có thể rỗng) hiển thị **sau tên** trong ngoặc, ví dụ: "Nem tôm 1 gói (12 cuốn)", "Giò lụa 1 phần (1kg)".
- `MENU-05 [MUST]` Giá là số nguyên VND, `0 < giá ≤ 100.000.000`; ô nhập giá hỗ trợ dấu chấm hàng nghìn và đọc số tiếng Việt như hiện có.
- `MENU-06 [MUST]` `isAvailable` bật/tắt thủ công theo từng món. Món hết hàng hiển thị nhãn "Tạm hết", không được thêm vào giỏ, không mua được; vẫn xem được chi tiết.
- `MENU-07 [MUST]` Admin thêm/sửa/xoá món với đủ trường: tên, danh mục, giá, `unitNote`, ảnh, nhãn nổi bật, mô tả ngắn/dài, thành phần, cách dùng/bảo quản, còn/hết, nổi bật, thứ tự. Dùng lại tab "Thực đơn & Mẻ hàng" hiện có.
- `MENU-08 [MUST]` Upload ảnh chỉ admin; kiểm tra magic-byte JPEG/PNG/WebP ≤ 5MB; đổi tên UUID; ảnh lỗi/quá lớn báo lỗi, không lưu sản phẩm dở dang.
- `MENU-09 [MUST]` Không cho xoá danh mục còn món; phải chuyển/xoá món trước (hoặc chặn bằng thông báo rõ).
- `MENU-10 [MUST]` `/menu` giữ các khả năng đang có: lọc theo danh mục, tìm theo tên, sắp xếp giá, lọc còn hàng, phân trang 12 món/trang.
- `MENU-11 [MUST]` Bấm tên/thẻ món mở chi tiết: ảnh, tên + `unitNote`, giá, mô tả, thành phần, cách dùng, trạng thái còn/hết, nút thêm giỏ (nếu còn hàng).
- `MENU-12 [MUST]` Món nổi bật trang chủ lấy theo `isFeatured` từ backend; không có danh sách mock riêng.
- `MENU-13 [MUST]` Khi admin chuyển một món sang hết hàng: đơn `PENDING_PAYMENT` chứa món đó không được thanh toán nữa; đơn đã thanh toán xử lý theo luồng hết hàng (mục 7.6); giỏ khách đang mở phải phản ánh khi làm mới/đối chiếu.
- `MENU-14 [MUST]` Hiển thị giá nhất quán toàn site (ví dụ `135.000đ`); backend dùng số nguyên, không dùng dấu phẩy thập phân.

### 7.3 Giỏ hàng (CART)

- `CART-01 [MUST]` Giỏ của khách lưu ở `localStorage` (có phiên bản key); giữ sau khi tải lại trang; không cần đăng nhập.
- `CART-02 [MUST]` Thêm món, tăng/giảm số lượng, xoá dòng; số lượng nguyên `1..99` mỗi dòng; tối đa 50 dòng; số lượng 0 = xoá dòng; vượt giới hạn báo lỗi rõ.
- `CART-03 [MUST]` Mỗi dòng có `lineNote` tuỳ chọn (ghi chú của khách cho món đó, tối đa 200 ký tự sau khi trim). Cùng món nhưng khác `lineNote` là 2 dòng riêng.
- `CART-04 [MUST]` Khoá dòng = sản phẩm + ghi chú đã chuẩn hoá (không còn `variantId`/`variantLabel`).
- `CART-05 [MUST]` Khi mở giỏ và khi vào thanh toán: đối chiếu lại sản phẩm với backend; món hết hàng bị đánh dấu và có nút "Gỡ món tạm hết"; món đổi giá hiển thị giá mới kèm thông báo trước khi đặt.
- `CART-06 [MUST]` Công thức tiền: `tạm tính = Σ(đơn giá × số lượng)`, `tổng = tạm tính + phí ship`. Không có dòng giảm giá/quà tặng/ưu đãi.
- `CART-07 [MUST]` Một đơn chỉ có một địa chỉ và một ngày giao; khách muốn giao nhiều nơi thì đặt nhiều đơn.
- `CART-08 [MUST]` Sản phẩm bị xoá/ẩn khỏi backend được xử lý như hết hàng, không gây lỗi trang.
- `CART-09 [MUST]` Dữ liệu giỏ hỏng/không hợp lệ trong localStorage phải được lọc bỏ an toàn, không crash; giữ các dòng hợp lệ.
- `CART-10 [SHOULD]` Ghi nhớ tên/SĐT/địa chỉ lần đặt trước trên thiết bị (localStorage) để điền sẵn, khách sửa được.

### 7.4 Đặt hàng & giao hàng (ORD, SHIP)

- `ORD-01 [MUST]` Trường bắt buộc khi đặt: tên người nhận (2–100 ký tự), SĐT, quận/huyện + phường/xã thuộc Hà Nội, địa chỉ chi tiết (5–200 ký tự), ngày giao. Khách có thể ghi chú món; ghi chú nội bộ chỉ admin thấy.
- `ORD-02 [MUST]` Chuẩn hoá SĐT Việt Nam về `0xxxxxxxxx` (10 số): bỏ khoảng trắng/dấu chấm/gạch, đổi `+84` thành `0`; sai định dạng báo lỗi.
- `ORD-03 [MUST]` **Chỉ giao Hà Nội**: tỉnh/thành cố định "Hà Nội"; khách chọn quận/huyện và phường/xã trong danh sách Hà Nội; backend từ chối địa chỉ ngoài Hà Nội.
- `ORD-04 [MUST]` **Ngày giao bắt buộc chọn lúc đặt**: chỉ chọn được từ **ngày mai đến hết 14 ngày** tính từ hôm nay (giờ Việt Nam), loại các ngày trong `blockedDeliveryDates`; không có sẵn ngày mặc định; không chọn khung giờ.
- `SHIP-01 [MUST]` Phí ship **cố định 45.000đ/đơn** cho mọi quận/huyện Hà Nội, admin sửa được 1 ô cấu hình (0–200.000đ); không chia vùng, không freeship, không đơn tối thiểu.
- `SHIP-02 [MUST]` Giá trị phí ship và giá món được **chốt tại lúc tạo đơn** (snapshot). Admin đổi giá/phí sau đó không ảnh hưởng đơn đã tạo; chỉ áp dụng đơn mới.
- `SHIP-03 [MUST]` **Không đổi ngày giao/địa chỉ/khách sau khi đặt** — cả khách lẫn admin đều không có chức năng sửa.
- `SHIP-04 [MUST]` Giao hàng vào đúng ngày đã chọn; không có khung giờ.
- `SHIP-05 [MUST]` **Khách không nhận hàng**: từ ngày giao trở đi, nếu không liên hệ được sau 2 lần gọi cách ≥ 5 phút, sai/thiếu địa chỉ hoặc từ chối nhận → admin bấm "Khách không nhận hàng" → `NO_SHOW`; **không hoàn tiền**, không giao lại.
- `SHIP-06 [MUST]` Không cho bấm "Khách không nhận hàng" trước ngày giao; chỉ áp dụng cho đơn `PAID` hoặc `SHIPPED`; backend trả 409 nếu sai.
- `ORD-06 [MUST]` Khi tạo đơn, backend tải sản phẩm từ DB, tự tính lại giá và kiểm tra còn hàng. Nếu lệch giá so với client → trả giá mới để khách xác nhận lại; nếu món hết/không tồn tại → từ chối, nêu rõ món, không tạo đơn.
- `ORD-07 [MUST]` Tạo đơn thành công → lưu snapshot `OrderItem` (tên, `unitNote`, đơn giá, số lượng, `lineNote`, thành tiền), `subtotal`, `shippingFee`, `total`, `paymentCode`, `paymentExpiresAt`.
- `ORD-08 [MUST]` Đơn mới có trạng thái `PENDING_PAYMENT`; hạn thanh toán `paymentTimeoutMinutes` (mặc định **15 phút**, admin chỉnh 5–30). Hết hạn tự chuyển `CANCELLED_UNPAID`, QR vô hiệu.
- `ORD-09 [MUST]` Đơn chờ thanh toán **không trừ tồn kho số lượng** (không có tồn số lượng). Nếu món bị tắt còn hàng trước khi khách trả tiền → đơn không được thanh toán nữa, chuyển `CANCELLED_UNPAID` (hoặc chặn tại bước thanh toán) và báo khách chọn món khác.
- `ORD-10 [MUST]` Chống tạo trùng: cùng SĐT + cùng nội dung giỏ trong vòng 60 giây khi đã có đơn `PENDING_PAYMENT` còn hạn → trả lại đơn cũ, không tạo đơn mới (idempotency key hoặc kiểm tra server).
- `ORD-11 [MUST]` Giới hạn tạo đơn: tối đa 5 đơn `PENDING_PAYMENT`/SĐT và 10 đơn/giờ/IP; vượt → 429 kèm thông báo tiếng Việt.
- `ORD-12 [MUST]` Tạo đơn thành công thì xoá các dòng đã đặt khỏi giỏ; tạo thất bại giữ nguyên giỏ.
- `ORD-13 [MUST]` Sau khi đặt, hiển thị **mã đơn** lớn, rõ và nhắc khách lưu mã để tra cứu; mã đơn và mã thanh toán không trùng nhau và không đoán được.
- `ORD-14 [MUST]` Backend chặn mọi yêu cầu sửa/huỷ đơn từ phía khách (không có API công khai tương ứng).

### 7.5 Thanh toán online (PAY)

- `PAY-01 [MUST]` Chỉ có một hình thức thanh toán: **trả trước online qua QR động + webhook ngân hàng** (SePay hoặc cổng tương đương có webhook). Không COD, không tiền mặt, không khách tự đến lấy.
- `PAY-02 [MUST]` Trang thanh toán hiển thị: mã đơn, số tiền, ảnh QR, tên ngân hàng, số tài khoản, tên chủ tài khoản, nội dung chuyển khoản = mã thanh toán, đồng hồ đếm ngược, trạng thái.
- `PAY-03 [MUST]` QR tạo riêng cho từng đơn: **số tiền đúng bằng `total`**, nội dung đúng bằng `paymentCode`. Thông tin ngân hàng lấy từ biến môi trường/cấu hình, không hardcode.
- `PAY-04 [MUST]` Webhook công khai (không cần đăng nhập admin) nhưng **bắt buộc xác thực** theo chuẩn nhà cung cấp (API key/HMAC chữ ký); sai xác thực → 401/403, bỏ qua, ghi log.
- `PAY-05 [MUST]` Xử lý webhook **idempotent** theo `gatewayTransactionId`: gọi lặp/nhiều lần chỉ tính 1 giao dịch, trả 200, không đổi trạng thái thêm.
- `PAY-06 [MUST]` Điều kiện khớp để đánh dấu `PAID`: đúng số tiền `total`; nội dung chứa `paymentCode` của một `PaymentCode` thuộc đơn đang `ACTIVE` (hoặc `EXPIRED` trong ngoại lệ tranh chấp CONC-07); đơn đang `PENDING_PAYMENT`; `receivedAt` (giờ server) ≤ `paymentExpiresAt` của mã đó; **tất cả món còn hàng**. Khi khớp: lưu giao dịch `MATCHED`, `paidAt`, đổi trạng thái, ghi timeline/audit, phát sự kiện âm thanh cho admin.
- `PAY-07 [MUST]` Nếu tiền khớp một đơn `PENDING_PAYMENT` còn hạn nhưng có món đã hết hàng: vẫn ghi nhận đã thanh toán, chuyển thẳng `OUT_OF_STOCK` và vào luồng hết hàng (mục 7.6) — không tự hoàn, không tự huỷ.
- `PAY-08 [MUST]` Mọi giao dịch không thoả `PAY-06` (sai tiền, sai/thiếu mã, mã `SUPERSEDED`/QR cũ, đơn đã hết hạn/đã huỷ/không tồn tại, đơn đã xử lý xong) → lưu `PaymentTransaction` trạng thái `UNMATCHED` kèm lý do; **không đổi trạng thái đơn**; hiện trong mục "Giao dịch chưa khớp".
- `PAY-09 [MUST]` Webhook lỗi xử lý (DB lỗi…) trả 5xx để cổng gửi lại; ghi log lỗi; không mất giao dịch. Ghi log payload gốc đã lược bớt dữ liệu nhạy cảm.
- `PAY-10 [MUST]` Trang thanh toán cập nhật trạng thái đã thanh toán ≤ 3 giây sau khi webhook xử lý xong (polling 2–3 giây hoặc SSE/WebSocket); nếu khách đóng trang, trạng thái vẫn được lưu và tra cứu được.
- `PAY-11 [MUST]` **Không có** nút/API "Xác nhận thanh toán thủ công" cho bất kỳ ai (kể cả admin). Chỉ webhook hợp lệ đánh dấu đã thanh toán.
- `PAY-12 [MUST]` Hoàn tiền là **chuyển khoản thủ công bên ngoài** (ngân hàng của quán), hệ thống chỉ ghi nhận yêu cầu, thông tin STK nhận hoàn, thời điểm và mã giao dịch hoàn; không cần API hoàn tiền tự động của cổng.
- `PAY-13 [MUST]` Tiền tệ luôn là số nguyên VND; không tính phí/chiết khấu khác; phí ship tính 1 lần/đơn.
- `PAY-14 [MUST]` Mục "Giao dịch chưa khớp" trong `/admin`: danh sách giao dịch `UNMATCHED` (thời gian, số tiền, nội dung, mã giao dịch, lý do); nút **Đánh dấu đã xử lý** kèm ghi chú (bắt buộc ghi chú); ghi audit.
- `PAY-15 [MUST]` Nếu khách tự sửa số tiền/nội dung khi chuyển khoản tay → giao dịch rơi vào `UNMATCHED`, không tự khớp.
- `PAY-16 [MUST]` Webhook đến sau hạn thanh toán (`receivedAt > paymentExpiresAt`) hoặc dùng mã đã `SUPERSEDED`/đơn đã huỷ → `UNMATCHED` (trừ ngoại lệ webhook đúng hạn bị job hết hạn xử lý trước theo CONC-07); admin xử lý tay (hoàn tiền hoặc hướng dẫn khách đặt đơn mới).
- `PAY-17 [MUST]` **Nút "Lấy mã QR mới" (reload QR)**: khi đơn ở `CANCELLED_UNPAID` lý do `PAYMENT_TIMEOUT` hoặc đồng hồ thanh toán đã về 0, trang thanh toán hiển thị rõ "Đơn đã hết hạn", vô hiệu QR cũ và hiện nút **"Lấy mã QR mới"**. Nút gọi API backend (không tự ý tạo mã ở client); trong lúc chờ hiển thị trạng thái đang xử lý và chặn bấm lặp ở UI (backend vẫn là nơi chống trùng).
- `PAY-18 [MUST]` Điều kiện được cấp QR mới (tất cả phải đúng, kiểm tra ở backend):
  1. Đơn đang `CANCELLED_UNPAID` lý do `PAYMENT_TIMEOUT` (hoặc `PENDING_PAYMENT` nhưng `expiresAt` đã qua — xử lý như quá hạn trong cùng giao dịch);
  2. Thời điểm yêu cầu còn trong **24 giờ** kể từ `createdAt` của đơn;
  3. `qrReloadCount < 5` (tối đa 5 lần lấy QR mới cho mỗi đơn);
  4. Tất cả món trong đơn vẫn còn hàng (nếu có món hết → từ chối, giữ nguyên `CANCELLED_UNPAID`, báo tên món để khách chọn lại và đặt đơn mới).
- `PAY-19 [MUST]` Khi cấp QR mới: giữ nguyên mã đơn, các món, số lượng, ghi chú món, địa chỉ, ngày giao, tổng tiền và phí ship (không cho sửa đơn); **vô hiệu hoá mã QR cũ** (`PaymentCode` cũ → `SUPERSEDED`), sinh `PaymentCode` mới (`ACTIVE`, `attemptNo + 1`) với hạn thanh toán mới bằng `paymentTimeoutMinutes` tính từ thời điểm cấp; đơn trở lại `PENDING_PAYMENT`, tăng `qrReloadCount`, ghi timeline + audit. Trang thanh toán hiển thị QR mới + đồng hồ mới, không cần tải lại trang.
- `PAY-20 [MUST]` Tiền chuyển bằng **mã QR cũ** sau khi đã lấy QR mới → `UNMATCHED` với lý do "Mã QR cũ đã bị thay thế" (không tự khớp, không tự chuyển sang mã mới); không đổi trạng thái đơn. Admin xử lý tay theo mục 5.5 (hoàn tiền hoặc hướng dẫn khách đặt lại).
- `PAY-21 [MUST]` Nếu đơn không đủ điều kiện cấp QR mới, API trả lỗi rõ ràng (400/409/410 kèm thông báo tiếng Việt: quá 24 giờ, quá 5 lần, món hết hàng, đơn đã thanh toán/đã huỷ) và giao diện hiển thị lý do + nút trở lại giỏ/chọn món khác; không tạo mã QR mới.
- `PAY-22 [MUST]` Đồng hồ đếm ngược dùng `paymentExpiresAt` do server trả về (không tin giờ máy khách); khi hết giờ giao diện tự chuyển sang trạng thái hết hạn và hiện nút "Lấy mã QR mới"; khi khách bấm thì backend kiểm tra lại giờ server (nếu khách vẫn thanh toán đúng lúc hết hạn xem CONC-07).

### 7.6 Hết hàng sau thanh toán & hoàn tiền (OOS)

- `OOS-01 [MUST]` Nút **"Hết hàng"** hiển thị trên đơn trạng thái `PAID` (Đã thanh toán – Chờ giao), cạnh các thao tác "Đã ship"/"Hoàn tất". Không hiển thị/chấp nhận với `PENDING_PAYMENT`, `SHIPPED`, `COMPLETED`, trạng thái kết thúc khác (API trả 409).
- `OOS-02 [MUST]` Bấm "Hết hàng" mở hộp thoại xác nhận: **SĐT khách cỡ lớn bấm gọi được (`tel:`)**, mã đơn, danh sách món, tổng tiền đã trả, ô ghi chú/lý do (tuỳ chọn). Xác nhận → trạng thái `OUT_OF_STOCK`, lưu `OrderStatusHistory` + audit log.
- `OOS-03 [MUST]` Trong chi tiết đơn và danh sách, SĐT khách là liên kết gọi điện; đơn `OUT_OF_STOCK` được ưu tiên cảnh báo trên trang quản lý đơn.
- `OOS-04 [MUST]` Hoàn tiền hết hàng là **toàn bộ đơn**: 100% tiền hàng + 100% phí ship, không hoàn một phần, không đổi món/thay thế trong hệ thống.
- `OOS-05 [MUST]` Trước khi bấm "Đã hoàn tiền", admin phải nhập đủ: tên ngân hàng, số tài khoản, tên chủ tài khoản nhận hoàn (3 trường bắt buộc, lưu trên đơn, sửa được trước khi hoàn tất).
- `OOS-06 [MUST]` Nút **"Đã hoàn tiền"** chỉ có ở đơn `OUT_OF_STOCK`; xác nhận (kèm mã giao dịch hoàn nếu có, ghi chú tuỳ chọn) → `CANCELLED_REFUNDED`, lưu `refundedAt`, timeline + audit.
- `OOS-07 [MUST]` Cam kết hoàn trong **24 giờ** kể từ khi đánh dấu `OUT_OF_STOCK`; quá 24 giờ chưa `CANCELLED_REFUNDED` → đánh dấu cảnh báo quá hạn trên giao diện admin (SHOULD hiển thị nổi bật).
- `OOS-08 [MUST]` Quy trình khi không liên hệ được khách: gọi tối thiểu 2 lần cách nhau ≥ 5 phút; ghi nhận vào timeline/ghi chú; đơn **giữ nguyên `OUT_OF_STOCK`** ("Hết hàng – chờ khách phản hồi"), không tự huỷ, không tự đánh dấu đã hoàn. Khi khách gọi lại cung cấp STK, admin cập nhật và tiếp tục hoàn.
- `OOS-09 [MUST]` Khách **không cần làm gì trên web** để huỷ đơn; không có nút huỷ đơn cho khách.
- `OOS-10 [MUST]` Trang tra cứu của khách hiển thị đúng trạng thái: `OUT_OF_STOCK` → "Quán đang liên hệ xử lý do hết hàng"; `CANCELLED_REFUNDED` → "Đã hoàn tiền".
- `OOS-11 [MUST]` Mọi thay đổi thông tin nhận hoàn, đánh dấu `CANCELLED_REFUNDED`, ghi chú gọi khách đều phải vào audit log/timeline với tên + SĐT admin thực hiện.
- `OOS-12 [SHOULD]` Trong hộp thoại "Hết hàng" có lối tắt tắt món tương ứng trên thực đơn (nếu chưa tắt), có ghi audit.

### 7.7 Quản lý đơn hàng trong `/admin` (ADM)

- `ADM-01 [MUST]` Mọi trang/API quản trị yêu cầu phiên admin; `/admin` và alias `/quan-tri` vào được trang quản trị.
- `ADM-02 [MUST]` Trang đơn hàng có danh sách + bộ lọc/tab theo trạng thái (Chờ thanh toán, Chờ giao, Đã ship, Hoàn tất, Hết hàng, Đã huỷ, Khách không nhận hàng), tìm theo mã đơn/SĐT/tên, lọc theo ngày giao/ngày tạo; sắp xếp mới nhất trước.
- `ADM-03 [MUST]` Thẻ đơn trong danh sách hiển thị tối thiểu: mã đơn, tên + SĐT khách, ngày giao, tổng tiền, nhãn trạng thái, số món, thời điểm thanh toán.
- `ADM-04 [MUST]` Chi tiết đơn hiển thị: khách (tên, SĐT bấm gọi, địa chỉ đầy đủ), ngày giao, danh sách món (tên + `unitNote`, số lượng, ghi chú món, đơn giá, thành tiền), tạm tính, phí ship, tổng tiền, thông tin giao dịch thanh toán (`gatewayTransactionId`, giờ thanh toán, mã thanh toán), thông tin nhận hoàn (nếu có), ghi chú nội bộ, **timeline trạng thái**, các nút thao tác theo trạng thái.
- `ADM-05 [MUST]` Thao tác theo trạng thái:
  - `PENDING_PAYMENT`: chỉ xem (không có thao tác thủ công).
  - `PAID`: **Đã ship**, **Hết hàng**, **Khách không nhận hàng** (chỉ từ ngày giao trở đi).
  - `SHIPPED`: **Hoàn tất**, **Khách không nhận hàng** (chỉ từ ngày giao trở đi).
  - `OUT_OF_STOCK`: **Đã hoàn tiền** (sau khi đủ thông tin nhận hoàn).
  - Trạng thái kết thúc: không có thao tác.
- `ADM-06 [MUST]` Mỗi thao tác chuyển trạng thái phải hỏi xác nhận ngắn gọn (tránh bấm nhầm) và lưu timeline + audit; API chặn mọi chuyển trạng thái không hợp lệ theo bảng 4.3.
- `ADM-07 [MUST]` **Âm thanh đơn mới**: khi có đơn chuyển sang `PAID` (thanh toán thành công) phát âm thanh thông báo ngay cả khi admin không tải lại trang (realtime hoặc polling ≤ 5 giây); mỗi đơn chỉ phát 1 lần; không phát lại đơn cũ khi tải lại trang.
- `ADM-08 [MUST]` Có công tắc bật/tắt âm thanh (mặc định bật), lưu trên thiết bị; nếu trình duyệt chặn autoplay, hiện lời nhắc "Nhấn để bật âm thanh" và vẫn hiện badge đơn mới.
- `ADM-09 [MUST]` Giao diện đơn hàng tham khảo bố cục các mẫu quản trị đơn hàng phổ biến/mã nguồn mở (danh sách + chi tiết + timeline, thao tác 1 chạm); không sao chép tài sản có bản quyền; dùng thư viện UI hiện có.
- `ADM-10 [MUST NOT]` Không có nút/API "Xác nhận thanh toán thủ công".
- `ADM-11 [MUST]` Mục **Giao dịch chưa khớp** trong `/admin` theo `PAY-14`; mục **Audit log** theo 7.10.
- `ADM-12 [MUST]` Các tab quản trị hiện có (thực đơn, thương hiệu/liên hệ, banner/chuyện bếp, cài đặt…) được giữ; tab đổi mật khẩu bị bỏ; thêm cấu hình phí ship, ngày nghỉ giao, thời hạn thanh toán.
- `ADM-13 [MUST]` Hiển thị an toàn mọi dữ liệu khách nhập (escape/XSS), đặc biệt ghi chú món và địa chỉ.

### 7.8 Đăng nhập admin bằng SĐT + OTP email (AUTH)

- `AUTH-01 [MUST]` Đăng nhập admin **chỉ bằng SĐT + OTP**, không dùng mật khẩu/tên đăng nhập. Xoá các trường mật khẩu, đổi mật khẩu, tài khoản mặc định `admin/Admin@123456` khỏi luồng đăng nhập và tài liệu vận hành.
- `AUTH-02 [MUST]` Danh sách admin lấy từ biến môi trường `ADMIN_USERS`, định dạng các mục cách nhau dấu phẩy: `SĐT:Tên` (ví dụ `0912345678:Nguyễn Văn A,0987654321:Trần Thị B`). SĐT chuẩn hoá như `ORD-02`; trùng SĐT hoặc sai định dạng → cảnh báo và bỏ qua mục lỗi khi khởi động.
- `AUTH-03 [MUST]` Form đăng nhập chỉ có ô SĐT. SĐT không có trong `ADMIN_USERS` → thông báo chung "Số điện thoại không được phép đăng nhập", **không sinh OTP, không gửi email**, vẫn giới hạn tần suất.
- `AUTH-04 [MUST]` SĐT hợp lệ → sinh OTP **6 chữ số** bằng CSPRNG; lưu **hash** của OTP (không lưu mã rõ); hiệu lực **5 phút**; mỗi SĐT chỉ có 1 OTP hiệu lực (gửi mã mới sẽ vô hiệu mã cũ).
- `AUTH-05 [MUST]` Gửi OTP tới **toàn bộ email trong `TRUSTED_EMAILS`** (cùng một mã cho tất cả người nhận); email ghi rõ tên + SĐT người đang yêu cầu đăng nhập.
- `AUTH-06 [MUST]` OTP dùng 1 lần; đúng → tạo phiên admin, vô hiệu OTP, ghi audit, chuyển vào `/admin`. Sai → báo "Mã OTP không đúng", **không gửi email thông báo sai OTP**.
- `AUTH-07 [MUST]` Giới hạn: được gửi lại sau **60 giây**; tối đa **5 lần gửi OTP/giờ/SĐT** và **20 lần gửi/giờ/IP**; tối đa **5 lần nhập sai/OTP** (quá thì vô hiệu OTP, phải yêu cầu mã mới); tối đa **10 lần nhập sai/15 phút/SĐT** → tạm khoá đăng nhập SĐT đó 15 phút. Vượt giới hạn trả 429 + thông báo tiếng Việt.
- `AUTH-08 [MUST]` Phiên đăng nhập lưu trong cookie `HttpOnly`, `SameSite=Strict`, `Secure` ở production; **không lưu token trong localStorage**. Hết hạn do không thao tác sau **30 phút**; thời hạn tuyệt đối tối đa 12 giờ. Không có "ghi nhớ thiết bị".
- `AUTH-09 [MUST]` Mỗi lần đăng nhập đều cần OTP mới; khi phiên hết hạn, mọi request admin trả 401 và giao diện chuyển về form đăng nhập kèm thông báo.
- `AUTH-10 [MUST]` Mọi API admin (trừ request OTP, xác thực OTP) đều qua guard kiểm tra phiên; các API đăng nhập phải có rate limit.
- `AUTH-11 [MUST]` `TRUSTED_EMAILS` định dạng các email cách nhau dấu phẩy; loại trùng, kiểm tra hợp lệ. Nếu danh sách rỗng/không hợp lệ, hoặc thiếu cấu hình gửi mail → **không thể đăng nhập**, ghi lỗi rõ khi khởi động; không có phương án dự phòng SMS/mật khẩu.
- `AUTH-12 [MUST]` Nếu SĐT trong phiên bị xoá khỏi `ADMIN_USERS` (sau restart) → phiên không còn hợp lệ ở request kế tiếp.
- `AUTH-13 [MUST]` Ghi audit mọi lần đăng nhập thành công/thất bại (SĐT, tên nếu khớp, IP, User-Agent, thời gian, lý do thất bại); không gửi email khi nhập sai OTP.
- `AUTH-14 [MUST]` Có nút Đăng xuất: xoá phiên/cookie, ghi audit.

### 7.9 Email (MAIL)

- `MAIL-01 [MUST]` Gửi email qua SMTP/dịch vụ giao dịch cấu hình bằng biến môi trường (`SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM`…); ghi rõ mẫu trong `.env.example` và `docker-compose.yml`.
- `MAIL-02 [MUST]` Email đăng nhập (chứa OTP): gửi tới **tất cả `TRUSTED_EMAILS`**; nội dung gồm tên + SĐT người đang đăng nhập, mã OTP 6 số, hiệu lực 5 phút, thời gian, IP; cảnh báo "Nếu không phải bạn, hãy kiểm tra ngay". Đây đồng thời là email thông báo đăng nhập; **không gửi thêm** email "đăng nhập thành công" riêng.
- `MAIL-03 [MUST]` Email đổi giá: gửi tới **tất cả `TRUSTED_EMAILS`** khi và chỉ khi admin lưu giá sản phẩm mới **khác** giá cũ. Nội dung: tên món, **giá cũ → giá mới**, thời gian, tên + SĐT admin thực hiện, IP (nếu có). Gửi sau khi lưu thành công (bất đồng bộ); lỗi gửi không rollback giá, thử lại tối đa 3 lần và ghi log.
- `MAIL-04 [MUST NOT]` Không gửi email đổi giá khi giá không đổi hoặc khi chỉ đổi ảnh/mô tả/còn-hết/danh mục/thêm-xoá món/phí ship (các việc này chỉ ghi audit).
- `MAIL-05 [MUST]` Email tiếng Việt, có tiêu đề rõ (ví dụ `[OmniShop] Mã đăng nhập admin`, `[OmniShop] Thay đổi giá: <tên món>`); không chứa mật khẩu/bí mật khác; không ghi OTP rõ vào log ứng dụng production.
- `MAIL-06 [MUST]` Nếu gửi OTP thất bại: trả lỗi "Không gửi được mã, vui lòng thử lại sau", ghi log lỗi; không tạo phiên, không lộ mã.
- `MAIL-07 [SHOULD]` Tài liệu hướng dẫn cấu hình SPF/DKIM/DMARC cho tên miền gửi mail để tránh vào spam.

### 7.10 Audit log (AUD)

- `AUD-01 [MUST]` Ghi audit tối thiểu các sự kiện: đăng nhập thành công/thất bại, đăng xuất, gửi OTP (thành công/lỗi), sai OTP (tổng hợp), thêm/sửa/xoá món (kèm **giá cũ → giá mới** khi đổi giá), bật/tắt còn-hết, thêm/sửa/xoá danh mục, sửa phí ship, sửa ngày nghỉ giao, sửa thời hạn thanh toán, sửa cài đặt thương hiệu, upload ảnh, mọi chuyển trạng thái đơn, lưu thông tin nhận hoàn, đánh dấu đã hoàn tiền, đánh dấu đã xử lý giao dịch chưa khớp, đổi giá (kể cả khi gửi email lỗi).
- `AUD-02 [MUST]` Mỗi bản ghi gồm: thời gian, tên admin, SĐT admin, hành động, loại + id đối tượng, giá trị cũ (JSON) và mới (JSON) nếu có, ghi chú, IP, User-Agent.
- `AUD-03 [MUST]` Audit log **chỉ ghi thêm** (append-only): không có API/UI sửa/xoá; cấm sửa bằng ứng dụng.
- `AUD-04 [MUST]` Có trang xem audit log trong `/admin`: lọc theo admin/hành động/loại đối tượng/khoảng thời gian, phân trang, xem chi tiết cũ/mới.
- `AUD-05 [MUST]` Lưu audit log **12 tháng** (ASM-05); job dọn dữ liệu cũ hơn chạy định kỳ hoặc hướng dẫn archive.
- `AUD-06 [MUST]` Timeline đơn (`OrderStatusHistory`) là bản ghi riêng, không sửa/xoá, hiển thị đủ trên chi tiết đơn; audit log vẫn ghi song song.

### 7.11 Tra cứu đơn cho khách (LOOK)

- `LOOK-01 [MUST]` Trang tra cứu công khai `/tra-cuu`: nhập **mã đơn + SĐT** đã dùng khi đặt; thiếu/sai một trong hai → thông báo chung "Không tìm thấy đơn hàng" (không tiết lộ đơn có tồn tại hay không).
- `LOOK-02 [MUST]` Kết quả hiển thị: mã đơn, trạng thái thân thiện + giải thích, ngày giao, danh sách món (tên + `unitNote`, số lượng, ghi chú món, đơn giá, thành tiền), tạm tính, phí ship, tổng tiền, thời điểm thanh toán, trạng thái hoàn tiền (nếu có), timeline rút gọn, hotline/Zalo hỗ trợ.
- `LOOK-03 [MUST NOT]` Không hiển thị thao tác huỷ/sửa đơn; không cho xem thông tin đơn khác.
- `LOOK-04 [MUST]` Giới hạn tra cứu (ví dụ 20 lần/10 phút/IP) để chống dò mã; vượt → 429.
- `LOOK-05 [MUST]` Với đơn `OUT_OF_STOCK`: hiển thị "Quán đang liên hệ xử lý do hết hàng"; `CANCELLED_REFUNDED`: "Đã hoàn tiền"; `NO_SHOW`: "Đơn đã kết thúc do không nhận hàng vào ngày hẹn (không hoàn tiền)"; `CANCELLED_UNPAID`: "Đơn đã huỷ do quá hạn thanh toán / món hết hàng".

### 7.12 Cấu hình & cài đặt (CFG)

- `CFG-01 [MUST]` Cấu hình phí ship: 1 ô số nguyên VND, mặc định **45.000**, phạm vi 0–200.000, lưu ngay khi bấm lưu; chỉ áp dụng đơn tạo mới; ghi audit (giá trị cũ → mới).
- `CFG-02 [MUST]` Cấu hình **ngày nghỉ/ngừng giao**: admin thêm/xoá ngày `YYYY-MM-DD`; ngày trong quá khứ không có tác dụng (bỏ qua/cảnh báo); ngày bị chặn không cho khách chọn khi đặt; ghi audit.
- `CFG-03 [MUST]` Cấu hình thời hạn thanh toán: số phút 5–30, mặc định 15; áp dụng cho đơn tạo mới; ghi audit.
- `CFG-04 [MUST]` Giữ cài đặt thương hiệu hiện có (logo, tên quán, liên hệ, Zalo/Facebook, banner, chuyện bếp…) cho header/footer/chia sẻ; không có cài đặt ưu đãi/COD/giao ngoài Hà Nội.
- `CFG-05 [MUST]` `ADMIN_USERS`, `TRUSTED_EMAILS`, cấu hình SMTP, SePay/ngân hàng chỉ lấy từ biến môi trường; không có giao diện admin sửa các giá trị này.

### 7.13 Chống tranh chấp đồng thời — Race conditions (CONC)

> **Nguyên tắc gốc:** PostgreSQL là **trọng tài duy nhất** cho mọi tranh chấp. Frontend khoá nút, mutex trong bộ nhớ hay `async` chỉ để cải thiện trải nghiệm, **không** phải cơ chế bảo đảm dữ liệu. Mọi luồng dưới đây phải đúng cả khi chạy đồng thời trên nhiều request/nhiều instance backend.

- `CONC-01 [MUST]` Mọi thao tác ghi có tranh chấp (tạo đơn, webhook, hết hạn đơn, cấp QR mới, chuyển trạng thái admin, hoàn tiền, OTP, đổi giá/tắt món) chạy trong **transaction DB**; không dùng mẫu "đọc → kiểm tra → ghi" ngoài transaction/khoá.
- `CONC-02 [MUST]` **Khoá theo đơn**: mọi thao tác trên một đơn (webhook, job hết hạn, lấy QR mới, admin chuyển trạng thái, lưu STK hoàn, đánh dấu đã hoàn tiền) mở đầu bằng khoá dòng đơn `SELECT ... FROM orders WHERE id = ? FOR UPDATE` (hoặc cơ chế tương đương cho kết quả tương đương trong PostgreSQL). Các thao tác trên cùng đơn được tuần tự hoá; thứ tự khoá bảng cố định cho toàn hệ thống để tránh deadlock.
- `CONC-03 [MUST]` **Cập nhật có điều kiện (compare-and-set)**: câu lệnh đổi trạng thái dạng `UPDATE ... SET status = :new WHERE id = :id AND status = :expected AND <điều kiện nghiệp vụ>`; nếu số dòng cập nhật ≠ 1 thì rollback, trả **409** (hoặc `UNMATCHED` với webhook), **không** ghi timeline/audit, **không** phát âm thanh/gửi email.
- `CONC-04 [MUST]` **Ràng buộc duy nhất ở DB** là chốt chặn cuối: `Order.code`, `Order.idempotencyKey`, `PaymentCode.code`, `PaymentTransaction.gatewayTransactionId`; partial unique index bảo đảm mỗi đơn tối đa **1 `PaymentCode` `ACTIVE`**. Vi phạm unique phải được bắt và xử lý nghiệp vụ (trả bản ghi hiện có/200 hoặc 409), không để lỗi 500 thô.
- `CONC-05 [MUST]` **Webhook trùng đồng thời**: chèn `PaymentTransaction` theo `gatewayTransactionId` duy nhất trong cùng transaction với xử lý đơn. Request đến sau (kể cả đồng thời) nhận biết bản ghi đã tồn tại → trả 200, không tạo giao dịch/không đổi trạng thái/không phát âm thanh lần nữa. Chỉ **một** transaction được quyền chuyển đơn sang `PAID`/`OUT_OF_STOCK` và phát sự kiện âm thanh; sự kiện âm thanh có khoá duy nhất theo đơn để chống phát trùng khi retry.
- `CONC-06 [MUST]` **Tác dụng phụ sau commit**: âm thanh, email, thông báo chỉ phát sau khi transaction commit (outbox/after-commit); retry gửi không được tạo hiệu ứng trùng (email đổi giá/âm thanh gắn idempotency). Lỗi gửi mail không rollback giao dịch đã commit. Webhook lỗi DB trả 5xx để cổng gửi lại.
- `CONC-07 [MUST]` **Webhook đúng hạn vs job hết hạn**: ghi `receivedAt` (giờ server) ngay khi nhận webhook. Khi xử lý: khoá dòng đơn rồi mới quyết định. Nếu đơn đã bị job chuyển `CANCELLED_UNPAID` (`PAYMENT_TIMEOUT`) nhưng: mã QR trong nội dung là mã **hiện hành** của đơn (trạng thái `EXPIRED`, không phải `SUPERSEDED`), `receivedAt ≤ expiresAt` của mã đó, và mọi món còn hàng → webhook **thắng**: ghi giao dịch `MATCHED`, mã `PAID`, đơn chuyển `PAID` (hoặc `OUT_OF_STOCK` nếu món hết); ghi timeline/audit, phát âm thanh. Mọi trường hợp khác (mã cũ `SUPERSEDED`, `receivedAt > expiresAt`, đơn đã có QR mới/đã xử lý) → `UNMATCHED` theo PAY-08/PAY-16. Quyết định này là cuối cùng, không đảo ngược.
- `CONC-08 [MUST]` **Job hết hạn**: mỗi chu kỳ chỉ chọn đơn `PENDING_PAYMENT` có `paymentExpiresAt < now()`; dùng khoá `FOR UPDATE SKIP LOCKED` hoặc cập nhật điều kiện tương đương; chỉ chuyển `PENDING_PAYMENT` → `CANCELLED_UNPAID` (`PAYMENT_TIMEOUT`), chuyển `PaymentCode` `ACTIVE` → `EXPIRED`, ghi timeline đúng 1 lần. Chạy nhiều worker/trùng lặp/khởi động lại vẫn idempotent; Webhook vẫn tự kiểm tra hạn nên không phụ thuộc job chạy đúng giờ.
- `CONC-09 [MUST]` **Lấy mã QR mới đồng thời**:
  1. Khoá dòng đơn, kiểm tra lại toàn bộ điều kiện PAY-18 **bên trong transaction**.
  2. Nếu một request khác vừa cấp QR mới thành công (đơn đang `PENDING_PAYMENT` với mã `ACTIVE` còn hạn) → request hiện tại **trả về đúng QR hiện hành (200)**, không tạo mã mới, không tăng `qrReloadCount`.
  3. Nếu đơn đã `PAID`/`OUT_OF_STOCK`/trạng thái kết thúc khác hoặc món hết hàng/quá hạn mức → trả 409/400 kèm lý do, không thay đổi gì.
  4. Nếu hợp lệ: tăng `qrReloadCount`, mã cũ → `SUPERSEDED`, tạo `PaymentCode` mới `ACTIVE` (`attemptNo + 1`) với `code` mới và `expiresAt` mới, đơn → `PENDING_PAYMENT`, ghi timeline + audit, tất cả trong một transaction. Tại mọi thời điểm mỗi đơn chỉ có tối đa 1 mã `ACTIVE`; mã do server sinh, không nhận từ client.
- `CONC-10 [MUST]` **Đối chiếu mã thanh toán**: tra cứu `PaymentCode.code` duy nhất theo token nội dung chuyển khoản (không so khớp mờ/đoán). Nếu mã thuộc trạng thái `SUPERSEDED` của đơn nào → ghi `UNMATCHED` lý do "Mã QR cũ đã bị thay thế", lưu `orderId`/`paymentCodeId` để admin đối chiếu, **không** tự áp sang mã mới. Mã của đơn khác hoặc không tồn tại → `UNMATCHED`, không tự gộp.
- `CONC-11 [MUST]` **Tạo đơn trùng đồng thời**: client gửi `idempotencyKey` (UUID) cho mỗi lượt thanh toán; unique index trên `Order.idempotencyKey`. Ngoài ra, trong transaction tạo đơn dùng khoá theo `hash(phone + cart fingerprint)` (ví dụ `pg_advisory_xact_lock`) rồi **kiểm tra lại** đơn `PENDING_PAYMENT` cùng SĐT + cùng giỏ trong 60 giây; chỉ một request tạo đơn, các request còn lại nhận cùng mã đơn cũ (200). Không dựa vào kiểm tra trước khi ghi.
- `CONC-12 [MUST]` **Admin thao tác đồng thời**: mọi chuyển trạng thái/hoàn tiền dùng `expectedStatus` + khoá dòng; request thua nhận 409 và dữ liệu không đổi. Bấm "Đã hoàn tiền" hai lần/hai máy cùng lúc → chỉ một lần thành công, `refundedAt` ghi một lần, không nhân đôi audit/tiền hoàn. Lưu thông tin nhận hoàn cũng tuần tự hoá theo đơn.
- `CONC-13 [MUST]` **OTP đồng thời**: tuần tự hoá theo SĐT (advisory lock/khoá dòng). Chỉ một OTP hiệu lực/SĐT; yêu cầu gửi đồng thời cùng SĐT → chỉ một mã được gửi, các yêu cầu khác tuân thủ cooldown 60 giây (429). Xác thực dùng cập nhật nguyên tử (`consumedAt IS NULL`, `attempts < 5`, `expiresAt > now()`, hash khớp); hai request xác thực cùng mã đồng thời → chỉ một request tạo phiên, request kia bị từ chối. Đếm sai/giới hạn tần suất là phép tăng nguyên tử trong DB.
- `CONC-14 [MUST]` **Đổi giá/tắt món đồng thời**: admin sửa sản phẩm khoá dòng sản phẩm, đọc giá cũ và ghi giá mới trong cùng transaction để audit/email ghi đúng chuỗi `giá cũ → giá mới` không mất cập nhật; tạo đơn chỉ đọc snapshot đã commit tại thời điểm tạo và không đổi snapshot sau đó. Hai admin sửa cùng món được tuần tự hoá (người sau thấy giá người trước làm giá cũ).
- `CONC-15 [MUST]` **Deadlock/lỗi serialization**: bắt lỗi `40001`/`40P01` (hoặc tương đương), rollback toàn bộ rồi thử lại tối đa 3 lần có độ trễ ngắn; chỉ thử lại các bước idempotent và không phát sinh tác dụng phụ bên ngoài trước commit. Hết lượt → trả 5xx kèm log; webhook sẽ được cổng gửi lại; không để dữ liệu nửa vời.
- `CONC-16 [MUST]` **Webhook vs tắt còn hàng**: kết quả tuỳ thứ tự commit nhưng phải nhất quán: (a) nếu webhook kiểm tra tồn và khớp trước → đơn `PAID` (nếu món sau đó bị tắt, admin dùng nút "Hết hàng" theo OOS); (b) nếu tắt món commit trước → đơn đã thanh toán vào thẳng `OUT_OF_STOCK`. Trong cả hai trường hợp giao dịch tiền đều được lưu, không mất tiền, không có trạng thái `PAID` mà thiếu giao dịch hay ngược lại. Không dùng transaction dài bao gồm gọi SMTP/ngân hàng.
- `CONC-17 [SHOULD]` Dùng mức cô lập PostgreSQL `READ COMMITTED` kèm khoá dòng/CAS là đủ; nếu dùng `SERIALIZABLE` phải xử lý retry theo CONC-15. Transaction ngắn, không gọi mạng bên ngoài bên trong transaction.
- `CONC-18 [MUST]` **Kiểm thử đồng thời**: có test dùng nhiều kết nối/thread chạy song song (barrier) cho các ca `EDGE-77`…`EDGE-90`; kiểm tra bất biến: mỗi đơn ≤ 1 mã `ACTIVE`, không chuyển trạng thái trùng, không mất `PaymentTransaction`, không phát âm thanh trùng, chỉ 1 OTP được tiêu thụ, chỉ 1 hoàn tiền, không tạo trùng đơn; tổng tiền khớp đối soát.

---

## 8. Yêu cầu phi chức năng (NFR)

- `NFR-01 [MUST]` **Hiệu năng**: chịu được **200 người dùng đồng thời** và **2.000 đơn/ngày**; API đọc phổ biến p95 < 500ms; tạo đơn < 1s (không tính thời gian chờ ngân hàng); xử lý webhook < 2s; âm thanh đơn mới ở admin ≤ 5s sau khi webhook xong (mục tiêu ≤ 3s).
- `NFR-02 [MUST]` **Kiểm thử tải** trước go-live: mô phỏng 200 phiên đồng thời (xem menu, thêm giỏ, tạo đơn, webhook) và kiểm tra không lỗi 5xx, không rò rỉ kết nối DB; ghi lại kết quả.
- `NFR-03 [MUST]` **Độ sẵn sàng**: mục tiêu 99,5% trong giai đoạn Tết; có `/api/health` kiểm tra DB, cấu hình email/SePay; lỗi hiển thị thông báo tiếng Việt thân thiện, có nút thử lại/gọi/Zalo.
- `NFR-04 [MUST]` **CSDL**: PostgreSQL 16 cho production; dùng transaction cho đơn/thanh toán/hoàn tiền/audit; index cho mã đơn, mã thanh toán, SĐT, trạng thái, ngày giao; không dùng SQLite cho chạy thật.
- `NFR-05 [MUST]` **Sao lưu**: tự động sao lưu DB hằng ngày, giữ tối thiểu 30 ngày (ASM-06); volume ảnh upload được giữ khi deploy lại; có tài liệu và đã thử khôi phục.
- `NFR-06 [MUST]` **Bảo mật**: HTTPS ở production; cookie phiên HttpOnly/SameSite=Strict/Secure; helmet; CORS danh sách trắng; validate input (whitelist, forbidNonWhitelisted); rate limit cho đăng nhập/OTP/tạo đơn/tra cứu/webhook; upload kiểm magic-byte ≤ 5MB; OTP lưu hash; không log OTP/bí mật; không commit `.env`.
- `NFR-07 [MUST]` **Thiết bị**: storefront responsive tốt trên điện thoại (320px+), ưu tiên trải nghiệm mobile 4G và trình duyệt trong ứng dụng Facebook/Zalo; admin dùng tốt trên Chrome/Edge desktop.
- `NFR-08 [MUST]` **Không làm SEO/đa ngôn ngữ**: chỉ tiếng Việt, không yêu cầu thẻ meta/sitemap/schema; vẫn cần tiêu đề trang cơ bản và tốc độ tải tốt.
- `NFR-09 [MUST]` **Thời gian**: mọi phép tính "hôm nay/ngày mai/ngày giao/hết hạn" dùng múi giờ `Asia/Ho_Chi_Minh`; lưu UTC trong DB, hiển thị giờ Việt Nam.
- `NFR-10 [MUST]` **Dễ tiếp cận cơ bản**: nút bấm đủ lớn (≥ 44px), tương phản đọc được, form có nhãn, thao tác giỏ/thanh toán dùng được bằng bàn phím trên desktop.
- `NFR-11 [MUST]` **Tương thích trình duyệt**: bản mới nhất Chrome, Safari (iOS), Firefox, Edge và trình duyệt trong ứng dụng Facebook/Zalo.
- `NFR-12 [MUST]` **Khả chuyển**: không phụ thuộc dịch vụ riêng Oracle; đóng gói Docker; chuẩn bị cấu hình để chạy PostgreSQL trên Oracle Cloud sau này.
- `NFR-13 [MUST]` **Kiểm thử**: có test tự động cho backend (unit/e2e) và kiểm thử thủ công theo bộ `AT-xx`; tất cả `AT-xx` mức bắt buộc phải đạt trước go-live; test các ca `EDGE-xx` trọng yếu (thanh toán, hết hàng, OTP, ngày giao).
- `NFR-14 [MUST]` **Quan sát**: log có cấu trúc cho lỗi, webhook, email, job hết hạn đơn; không ghi PII/OTP không cần thiết; có endpoint health.
- `NFR-15 [MUST]` **Riêng tư dữ liệu**: chỉ thu tên, SĐT, địa chỉ cần cho giao hàng; không trả SĐT/địa chỉ khách qua API công khai; trang tra cứu yêu cầu đúng mã đơn + SĐT. Chính sách đầy đủ/xoá dữ liệu theo yêu cầu để giai đoạn sau.
- `NFR-16 [SHOULD]` **Chất lượng email**: cấu hình SPF/DKIM/DMARC; email OTP tới trong vài giây; có retry khi lỗi tạm thời.

---

## 9. Cấu hình, triển khai & vận hành

### 9.1 Biến môi trường bắt buộc (tối thiểu)

| Biến | Ý nghĩa | Ví dụ |
| :--- | :--- | :--- |
| `DATABASE_URL` hoặc `DB_TYPE=postgres` + `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` | Kết nối PostgreSQL 16 | — |
| `ADMIN_USERS` | Danh sách `SĐT:Tên`, cách nhau dấu phẩy | `0912345678:Nguyễn Văn A,0987654321:Trần Thị B` |
| `TRUSTED_EMAILS` | Email tin cậy nhận OTP + cảnh báo, cách nhau dấu phẩy | `chủ@tiem.vn,ketoan@tiem.vn` |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` | Gửi email giao dịch | — |
| `PAYMENT_PROVIDER` | Cổng QR/webhook (mặc định `sepay`) | `sepay` |
| `SEPAY_API_KEY` (hoặc tên tương ứng), `PAYMENT_BANK_CODE`, `PAYMENT_BANK_NAME`, `PAYMENT_ACCOUNT_NUMBER`, `PAYMENT_ACCOUNT_NAME` | Xác thực webhook + thông tin nhận tiền hiển thị trên trang thanh toán | — |
| `APP_BASE_URL` | Địa chỉ web để tạo link trong email | `https://omnishop.vn` |
| `CORS_ORIGIN`, `COOKIE_SECURE` | Bảo mật cookie/CORS | `https://omnishop.vn`, `true` |
| `UPLOAD_DIR`, `PORT` | Thư mục ảnh, cổng backend | — |

- `CFG-06 [MUST]` Khi thiếu biến bắt buộc (DB, `ADMIN_USERS`, `TRUSTED_EMAILS`, SMTP, cổng thanh toán), ứng dụng phải báo lỗi rõ ràng khi khởi động (hoặc ở health check) và không âm thầm chạy chế độ giả lập ở production.
- `CFG-07 [MUST]` Cập nhật `backend/.env.example`, `frontend/.env.example`, `docker-compose.yml`, README phần deploy để người vận hành biết điền gì; không đưa giá trị bí mật thật vào repo.

### 9.2 Triển khai

- `DEP-01 [MUST]` Docker Compose chạy được toàn bộ: frontend, backend, PostgreSQL (hoặc dùng PostgreSQL managed), volume ảnh upload, volume dữ liệu DB.
- `DEP-02 [MUST]` Có seed dữ liệu mẫu thật (danh mục, món, giá, chú thích gói, ảnh) để `/menu` hoạt động ngay; admin sửa tiếp trong `/admin`. Không dùng mock frontend.
- `DEP-03 [MUST]` Không mất dữ liệu đơn/ảnh khi build/deploy lại; có script backup/restore.
- `DEP-04 [SHOULD]` Hướng dẫn chuyển sang Oracle Cloud: dùng cùng PostgreSQL, chỉ đổi biến môi trường và volume; không sửa code nghiệp vụ.
- `DEP-05 [MUST]` Tài liệu vận hành ngắn: cách thêm admin/email tin cậy (sửa env + restart), cách xem log, cách cấu hình ngày nghỉ, phí ship, xử lý giao dịch chưa khớp, quy trình hoàn tiền.

---

## 10. Ca lỗi & ngoại biên (Unhappy paths)

> Mọi ca dưới đây là **bắt buộc xử lý đúng**. Cột "Hành vi" là kết quả mong đợi; test tự động/thủ công phải bao phủ các ca đánh dấu ⭐.

### 10.1 Thanh toán & webhook

| Mã | Tình huống | Hành vi bắt buộc |
| :--- | :--- | :--- |
| EDGE-01 ⭐ | Webhook gửi trùng cùng `gatewayTransactionId` | Chỉ xử lý 1 lần; lần sau trả 200, không đổi trạng thái, không phát lại âm thanh (PAY-05) |
| EDGE-02 ⭐ | Webhook sai chữ ký/API key | Từ chối 401/403, không ghi nhận giao dịch, ghi log cảnh báo (PAY-04) |
| EDGE-03 ⭐ | Số tiền chuyển khác `total` | Lưu `UNMATCHED` lý do "sai số tiền"; đơn không đổi; hiện ở "Giao dịch chưa khớp" (PAY-08) |
| EDGE-04 ⭐ | Nội dung không chứa mã thanh toán hoặc mã lạ | Lưu `UNMATCHED` lý do "không khớp mã thanh toán"; không tự đoán đơn (PAY-08) |
| EDGE-05 | Chuyển tiền sau khi đơn hết hạn/đã huỷ | Lưu `UNMATCHED` lý do "đơn hết hạn/đã huỷ"; admin xử lý tay (PAY-16) |
| EDGE-06 ⭐ | Khách mở trang thanh toán quá 15 phút mới quét QR | Trang báo "Đơn đã hết hạn", vô hiệu QR cũ, hiện nút **"Lấy mã QR mới"**. Bấm nút (nếu còn ≤ 24 giờ, ≤ 5 lần reload, món còn hàng) → đơn trở lại `PENDING_PAYMENT`, sinh **mã QR + hạn mới**, mã cũ vô hiệu vĩnh viễn; hết điều kiện → báo lý do, phải đặt đơn mới. Không dùng QR cũ để nhận tiền (PAY-17..PAY-22) |
| EDGE-07 ⭐ | Tiền về đúng đơn còn hạn nhưng một món vừa bị tắt còn hàng | Ghi nhận đã thanh toán, đơn sang `OUT_OF_STOCK`, vào luồng gọi khách + hoàn 100% (PAY-07, OOS) |
| EDGE-08 | Webhook đến trước khi trang khách kịp chuyển hướng | Đơn vẫn `PAID` bình thường; tra cứu bằng mã đơn + SĐT thấy trạng thái |
| EDGE-09 | Webhook đến chậm (sau vài phút, trong hạn) | Vẫn khớp nếu còn hạn; quá hạn thì `UNMATCHED` (PAY-06, PAY-16) |
| EDGE-10 | Khách chuyển khoản 2 lần cho cùng đơn | Lần 1 khớp đơn; lần 2 thành `UNMATCHED` (đơn đã `PAID`) để admin hoàn tay (PAY-08) |
| EDGE-11 | Khách đặt 2 đơn riêng và trả tiền cả 2 | Hai đơn độc lập; hệ thống không tự gộp/huỷ |
| EDGE-12 | Cổng thanh toán/ngân hàng không gửi được webhook | Đơn vẫn `PENDING_PAYMENT` đến hết hạn → `CANCELLED_UNPAID`; khi webhook tới muộn vào `UNMATCHED`; admin đối chiếu ngân hàng xử lý tay |
| EDGE-13 | Giao dịch đúng tiền nhưng mã thanh toán của đơn khác | Ghi `UNMATCHED`; không tự chuyển tiền/không khớp sang đơn khác |
| EDGE-14 | Giao dịch âm/0 đồng hoặc dữ liệu webhook thiếu trường bắt buộc | Từ chối/bỏ qua có log; không đổi đơn (PAY-04, PAY-08) |
| EDGE-15 | Khách tự sửa nội dung/số tiền khi chuyển khoản | `UNMATCHED`, không khớp tự động (PAY-15) |
| EDGE-16 | Admin bấm "Giao dịch chưa khớp → Đã xử lý" khi chưa ghi chú | Bị chặn, yêu cầu nhập ghi chú (PAY-14) |

### 10.2 Đơn hàng, giá, tồn & giỏ

| Mã | Tình huống | Hành vi bắt buộc |
| :--- | :--- | :--- |
| EDGE-17 ⭐ | Tạo đơn khi có món đã hết hàng hoặc bị xoá | Từ chối tạo đơn, liệt kê món lỗi, không tạo đơn/dòng nào (ORD-06) |
| EDGE-18 ⭐ | Giá hiển thị ở client khác giá DB lúc tạo đơn | Backend tính lại; trả giá mới để khách xác nhận, không dùng giá client (ORD-06) |
| EDGE-19 ⭐ | Admin đổi giá sau khi đơn đã tạo (đang chờ thanh toán) | Đơn giữ giá snapshot cũ; đơn mới dùng giá mới; có email đổi giá (SHIP-02, MAIL-03) |
| EDGE-20 | Admin đổi phí ship khi đang có đơn chờ thanh toán | Đơn cũ giữ phí cũ; đơn mới dùng phí mới (SHIP-02, CFG-01) |
| EDGE-21 | Món trong giỏ bị tắt còn hàng khi khách đang xem | Khi mở giỏ/thanh toán, món bị đánh dấu "Tạm hết", có nút gỡ; không thể đặt (CART-05) |
| EDGE-22 | Món bị xoá khỏi DB khi đang trong giỏ localStorage | Coi như hết hàng, lọc bỏ an toàn, hiển thị thông báo (CART-08, CART-09) |
| EDGE-23 | Số lượng 0, âm, lẻ, > 99 hoặc > 50 dòng | Báo lỗi rõ; 0 = xoá dòng; không gửi đơn (CART-02) |
| EDGE-24 | Ghi chú món dài > 200 ký tự | Chặn ở client và backend trả lỗi 400 (CART-03) |
| EDGE-25 ⭐ | Khách bấm "Đặt hàng" 2 lần / mở 2 tab cùng lúc | Chống trùng trong 60 giây: trả lại đơn chờ sẵn có, chỉ tạo 1 đơn (ORD-10) |
| EDGE-26 | Khách gửi 2 đơn giống nhau sau hơn 60 giây | Là 2 đơn hợp lệ (theo quy tắc chống trùng); khách không tự huỷ được |
| EDGE-27 | Khách chưa chọn ngày giao / chọn hôm nay / quá 14 ngày / ngày bị chặn | Báo lỗi tại trường ngày giao; backend từ chối 400 (ORD-04) |
| EDGE-28 | Ngày giao bị chặn thêm sau khi đơn đã đặt | Đơn cũ giữ nguyên ngày; admin xử lý thủ công theo tình huống (không tự sửa đơn) |
| EDGE-29 | Địa chỉ thiếu quận/huyện/phường hoặc ngoài Hà Nội | Từ chối 400; UI chỉ cho chọn Hà Nội (ORD-01, ORD-03) |
| EDGE-30 | SĐT sai định dạng, có `+84`, khoảng trắng | Chuẩn hoá nếu hợp lệ; sai → báo lỗi (ORD-02) |
| EDGE-31 | Tên/địa chỉ rỗng hoặc quá dài | Báo lỗi theo ORD-01 |
| EDGE-32 ⭐ | Khách vào thanh toán, món bị tắt còn hàng trước khi trả tiền | Chặn thanh toán, báo tên món, gợi ý quay lại giỏ; đơn chuyển `CANCELLED_UNPAID` (ORD-09) |
| EDGE-33 | Admin xoá danh mục còn món | Bị chặn kèm thông báo (MENU-09) |
| EDGE-34 | Ảnh upload hỏng/giả mạo/ quá 5MB | Từ chối theo magic-byte, không lưu sản phẩm (MENU-08) |
| EDGE-35 | Giá ≤ 0, > 100.000.000, không phải số nguyên | Bị chặn khi lưu, báo lỗi (MENU-05) |
| EDGE-36 | Khách đóng tab sau khi chuyển tiền, chưa kịp thấy trang thành công | Webhook vẫn đánh dấu `PAID`; khách tra cứu bằng mã đơn + SĐT (PAY-10, LOOK) |
| EDGE-37 | Lỗi DB khi đang tạo đơn | Rollback toàn bộ, trả 5xx, không có đơn/dòng mồ côi; giỏ khách giữ nguyên (ORD-24, ORD-12) |

### 10.3 Hết hàng, hoàn tiền, giao hàng

| Mã | Tình huống | Hành vi bắt buộc |
| :--- | :--- | :--- |
| EDGE-38 ⭐ | Admin bấm "Hết hàng" trên đơn `PAID` | Hộp thoại hiện SĐT bấm gọi; xác nhận → `OUT_OF_STOCK`, timeline + audit (OOS-01, OOS-02) |
| EDGE-39 ⭐ | Admin bấm "Hết hàng" trên đơn `SHIPPED`/`COMPLETED`/`PENDING_PAYMENT` | Nút không hiển thị; nếu gọi API → 409, không đổi trạng thái (OOS-01) |
| EDGE-40 | Admin bấm "Đã hoàn tiền" khi chưa nhập đủ ngân hàng/STK/tên chủ TK | Chặn lại, báo thiếu trường; đơn vẫn `OUT_OF_STOCK` (OOS-05) |
| EDGE-41 ⭐ | Gọi khách 2 lần cách ≥ 5 phút không được | Đơn vẫn `OUT_OF_STOCK` ("chờ khách phản hồi"); ghi chú timeline; không tự huỷ/không tự hoàn (OOS-08) |
| EDGE-42 | Khách gọi lại cung cấp STK sau khi đã bị treo | Admin cập nhật STK → hoàn tiền → bấm "Đã hoàn tiền" bình thường (OOS-06, OOS-08) |
| EDGE-43 | Quá 24 giờ kể từ khi `OUT_OF_STOCK` chưa hoàn | Hiển thị cảnh báo quá hạn trên admin (OOS-07) |
| EDGE-44 ⭐ | Đến ngày giao, khách không nghe máy 2 lần/sai địa chỉ/từ chối nhận | Admin bấm "Khách không nhận hàng" → `NO_SHOW`, không hoàn tiền (SHIP-05, SHIP-07) |
| EDGE-45 | Admin bấm "Khách không nhận hàng" trước ngày giao | Bị chặn (409/không cho bấm) (SHIP-06) |
| EDGE-46 | Khách yêu cầu huỷ/đổi đơn qua web | Không có chức năng/API; trả 404/405; hướng dẫn liên hệ hotline |
| EDGE-47 | Đơn đã `SHIPPED` mới phát hiện hết hàng | Không dùng nút "Hết hàng"; xử lý theo thực tế giao nhận/khách không nhận (SHIP-05) |
| EDGE-48 | Khách muốn đổi ngày giao sau khi đặt | Không hỗ trợ (cả admin cũng không sửa); khách liên hệ quán để được hướng dẫn (SHIP-03) |

### 10.4 Đăng nhập, OTP, email, phân quyền

| Mã | Tình huống | Hành vi bắt buộc |
| :--- | :--- | :--- |
| EDGE-49 ⭐ | Nhập SĐT không có trong `ADMIN_USERS` | Thông báo chung, **không gửi email/OTP** (AUTH-03) |
| EDGE-50 ⭐ | Gửi OTP thất bại (SMTP lỗi) | Báo "Không gửi được mã, thử lại sau"; không tạo phiên; log lỗi (MAIL-06) |
| EDGE-51 ⭐ | Nhập sai OTP | Báo lỗi chung; **không gửi email**; sai 5 lần → vô hiệu OTP, phải yêu cầu mã mới (AUTH-06, AUTH-07) |
| EDGE-52 | Nhập OTP đã hết hạn | Từ chối, yêu cầu gửi mã mới (AUTH-04) |
| EDGE-53 | Bấm gửi lại OTP trước 60 giây | Trả 429 kèm số giây còn lại; không gửi thêm email (AUTH-07) |
| EDGE-54 | Spam gửi OTP | Vượt 5 lần/giờ/SĐT hoặc 20 lần/giờ/IP → 429, ghi audit/log (AUTH-07) |
| EDGE-55 | Spam nhập OTP sai nhiều SĐT | Vượt 10 lần sai/15 phút/SĐT → tạm khoá 15 phút (AUTH-07) |
| EDGE-56 | `TRUSTED_EMAILS` rỗng hoặc sai định dạng | Không gửi được OTP; lỗi rõ khi khởi động; không có đăng nhập dự phòng (AUTH-11) |
| EDGE-57 | Admin bị xoá khỏi `ADMIN_USERS` khi đang có phiên | Sau restart/kiểm tra lại danh sách, phiên bị từ chối 401 (AUTH-12) |
| EDGE-58 | OTP gửi cho nhiều email, một email không nhận được | Người nhận được vẫn dùng mã chung; hiển thị trạng thái gửi lỗi trong log để admin xử lý |
| EDGE-59 | Phiên admin hết 30 phút không thao tác | Request sau trả 401 → về trang đăng nhập, cảnh báo mất dữ liệu chưa lưu; cần OTP mới (AUTH-08, AUTH-09) |
| EDGE-60 | Đăng nhập đồng thời nhiều máy | Mỗi máy đăng nhập riêng bằng OTP; phiên độc lập; tất cả ghi audit |
| EDGE-61 | Email đổi giá gửi lỗi | Giá vẫn được lưu; audit ghi nhận; thử lại tối đa 3 lần và log lỗi (MAIL-03) |
| EDGE-62 | Admin bấm lưu giá nhưng giá không đổi | Không gửi email đổi giá (MAIL-04) |
| EDGE-63 | Thay đổi còn/hết, mô tả, ảnh, thêm/xoá món | Không gửi email đổi giá; chỉ ghi audit (MAIL-04, AUD-01) |
| EDGE-64 | SĐT admin trùng hoặc sai định dạng trong env | Bỏ qua mục lỗi, log cảnh báo khi khởi động (AUTH-02) |
| EDGE-65 | Thiếu biến môi trường bắt buộc | Ứng dụng báo lỗi rõ khi khởi động/health check, không chạy giả lập âm thầm (CFG-06) |

### 10.5 Vận hành, âm thanh, tra cứu, hiệu năng

| Mã | Tình huống | Hành vi bắt buộc |
| :--- | :--- | :--- |
| EDGE-66 ⭐ | Có đơn mới `PAID` khi admin đang mở trang đơn | Phát âm thanh 1 lần, badge đơn mới; không cần F5 (ADM-07) |
| EDGE-67 | Trình duyệt chặn autoplay âm thanh | Hiện nút/nhắc "Nhấn để bật âm thanh"; badge vẫn cập nhật (ADM-08) |
| EDGE-68 | Admin F5 trang đơn khi đã có đơn cũ | Không phát lại âm thanh cho đơn cũ (ADM-07) |
| EDGE-69 | Mất kết nối mạng tạm thời ở admin | Tự thử lại kết nối/realtime; khi có lại cập nhật đơn mới; không phát âm thanh trùng |
| EDGE-70 ⭐ | Tra cứu đơn sai mã hoặc sai SĐT | Thông báo chung "Không tìm thấy đơn hàng", không lộ dữ liệu (LOOK-01) |
| EDGE-71 | Dò mã đơn liên tục | Rate limit 429 (LOOK-04) |
| EDGE-72 | Quá tải 200 khách đồng thời/giờ cao điểm | Không lỗi 5xx; phản hồi trong ngưỡng NFR-01; nếu nghẽn hiển thị thông báo thử lại, không làm mất đơn/tiền |
| EDGE-73 | Job hết hạn đơn không chạy đúng giờ | Trước khi hiển thị QR/thanh toán và khi webhook về phải tự kiểm tra `paymentExpiresAt`; đơn quá hạn bị từ chối/`UNMATCHED` |
| EDGE-74 | Ngày giao rơi đúng nửa đêm/đổi ngày | Mọi kiểm tra dùng `Asia/Ho_Chi_Minh`, không dùng giờ máy chủ UTC (NFR-09) |
| EDGE-75 | Hai admin cùng mở một đơn và thao tác trùng | Cập nhật trạng thái có điều kiện (optimistic lock/where status cũ); request sau nhận 409, không ghi đè |
| EDGE-76 | Backend restart giữa lúc khách đang xem thanh toán | Đơn/QR vẫn tra cứu được theo DB; webhook vẫn xử lý sau restart |

### 10.6 Tranh chấp đồng thời (Race conditions — xem CONC mục 7.13)

| Mã | Tình huống | Hành vi bắt buộc |
| :--- | :--- | :--- |
| EDGE-77 ⭐ | Webhook thanh toán đúng hạn và job hết hạn đơn chạy đồng thời | Tuần tự hoá bằng khoá dòng đơn. Nếu webhook thắng → `PAID`. Nếu job kịp ghi `CANCELLED_UNPAID` trước nhưng `receivedAt ≤ expiresAt`, mã còn hiện hành (không bị thay thế) → webhook vẫn thắng, đơn sang `PAID`/`OUT_OF_STOCK`, không mất tiền (CONC-07) |
| EDGE-78 ⭐ | Webhook của mã QR hiện hành về đúng lúc khách bấm "Lấy mã QR mới" | Khoá dòng đơn quyết định: nếu webhook thắng → đơn `PAID`, yêu cầu lấy QR mới trả 409 "Đơn đã thanh toán"; nếu lấy QR mới thắng → mã cũ thành `SUPERSEDED`, webhook cũ vào `UNMATCHED` (CONC-09, CONC-10) |
| EDGE-79 ⭐ | Hai webhook khác `gatewayTransactionId` (2 khoản tiền) cho cùng một đơn về cùng lúc | Chỉ một giao dịch khớp đơn (`MATCHED`), đơn chuyển `PAID` một lần; giao dịch còn lại `UNMATCHED` lý do "đơn đã thanh toán"; chỉ phát âm thanh 1 lần (CONC-05) |
| EDGE-80 ⭐ | Hai webhook giống hệt nhau (cùng `gatewayTransactionId`) gửi đồng thời | Unique constraint + transaction: chỉ một bản ghi giao dịch; cả hai trả 200; chỉ một lần đổi trạng thái/phát âm thanh (CONC-05) |
| EDGE-81 ⭐ | Khách bấm "Lấy mã QR mới" 2 lần liên tiếp hoặc mở 2 tab cùng bấm | Chỉ một mã QR mới được tạo; request còn lại trả về đúng QR hiện hành (200), không tăng `qrReloadCount` thêm (CONC-09) |
| EDGE-82 | Khách chuyển khoản bằng ảnh QR cũ (đã bị thay thế) sau khi đã lấy QR mới | Giao dịch `UNMATCHED` lý do "Mã QR cũ đã bị thay thế"; không đổi trạng thái đơn; admin xử lý tay (PAY-20, CONC-10) |
| EDGE-83 ⭐ | Hai admin bấm "Đã hoàn tiền" cùng lúc trên một đơn `OUT_OF_STOCK` | Chỉ một request thành công (`CANCELLED_REFUNDED`, ghi `refundedAt`/audit 1 lần); request kia nhận 409, không đổi dữ liệu (CONC-12) |
| EDGE-84 ⭐ | Hai request tạo đơn trùng (double click/2 tab) gửi đồng thời | Unique `idempotencyKey` + khoá theo SĐT/giỏ: chỉ 1 đơn `PENDING_PAYMENT` được tạo; request kia nhận cùng mã đơn, không tạo QR/khoản tiền thứ hai (CONC-11) |
| EDGE-85 | Hai yêu cầu gửi OTP đồng thời cho cùng SĐT | Chỉ một email/OTP được phát hành; yêu cầu còn lại bị chặn bởi cooldown 60 giây (429); không có 2 mã cùng hiệu lực (CONC-13) |
| EDGE-86 | Hai yêu cầu xác thực cùng một OTP đồng thời | Chỉ một request tiêu thụ OTP thành công và tạo phiên; request kia bị từ chối "Mã OTP không đúng/đã sử dụng" (CONC-13) |
| EDGE-87 | Hai admin đổi giá cùng một món đồng thời | Tuần tự hoá theo dòng sản phẩm; người sau đọc giá người trước vừa lưu làm giá cũ; audit/email ghi đúng từng bước `cũ → mới`, không mất cập nhật (CONC-14) |
| EDGE-88 | Nhiều worker job hết hạn đơn chạy đồng thời | Mỗi đơn chỉ chuyển `CANCELLED_UNPAID` một lần, một timeline/audit, mã QR `ACTIVE` → `EXPIRED` một lần; worker khác bỏ qua an toàn (CONC-08) |
| EDGE-89 | Webhook thanh toán và admin tắt còn hàng một món chạy đồng thời | Một trong hai kết quả nhất quán: đơn `PAID` (nếu webhook kiểm tra tồn trước) rồi admin dùng "Hết hàng" nếu cần, hoặc đơn vào thẳng `OUT_OF_STOCK` (nếu tắt món trước); tiền luôn được ghi nhận, không kẹt `PENDING_PAYMENT` (CONC-16) |
| EDGE-90 | DB trả lỗi deadlock/serialization khi hai giao dịch tranh chấp | Rollback toàn bộ + thử lại tối đa 3 lần; nếu vẫn lỗi trả 5xx (webhook sẽ được gửi lại), không có dữ liệu nửa vời hay hiệu ứng phụ trùng lặp (CONC-15) |

---

## 11. Bộ tiêu chí nghiệm thu (Acceptance tests)

> Điều kiện chung: môi trường test dùng PostgreSQL + email sandbox + webhook giả lập (hoặc sandbox SePay). Mỗi `AT` phải có bằng chứng (ảnh/log/test tự động) khi nghiệm thu.

| Mã | Kịch bản kiểm thử | Kết quả mong đợi | Quy tắc |
| :--- | :--- | :--- | :--- |
| AT-01 ⭐ | Khách vãng lai thêm 2 món (1 món có ghi chú), nhập đủ tên/SĐT/địa chỉ Hà Nội, chọn ngày giao hợp lệ, xác nhận đặt | Tạo đơn `PENDING_PAYMENT`; tổng = tạm tính + 45.000đ; trang thanh toán có QR đúng số tiền + nội dung = mã thanh toán; đồng hồ 15 phút; mã đơn hiển thị rõ | ORD-01..08, PAY-02, PAY-03 |
| AT-02 ⭐ | Mở `/menu` khi backend có dữ liệu thật; kiểm tra không còn mock/biến thể | Món lấy từ DB; tên hiển thị kèm `unitNote` trong ngoặc; không có bộ chọn biến thể; lọc/tìm/sắp xếp/phân trang hoạt động | MENU-01..11 |
| AT-03 | Thêm cùng một món 2 lần với 2 ghi chú khác nhau; sửa số lượng; xoá dòng | 2 dòng riêng; số lượng cập nhật đúng; số lượng 0 xoá dòng; tổng tính đúng; tải lại trang giỏ còn nguyên | CART-01..06 |
| AT-04 ⭐ | Khách đang mở giỏ thì admin tắt còn hàng 1 món và đổi giá món khác | Mở giỏ/thanh toán: món hết bị đánh dấu + nút gỡ; món đổi giá hiển thị giá mới; không thể đặt món hết | CART-05, MENU-13 |
| AT-05 ⭐ | Gửi đơn thiếu ngày giao / ngày hôm nay / quá 14 ngày / ngày bị chặn / địa chỉ ngoài Hà Nội / SĐT sai | Tất cả bị từ chối 400 với thông báo tiếng Việt đúng trường; không tạo đơn | ORD-01..04 |
| AT-06 ⭐ | Admin đổi phí ship từ 45.000 → 60.000 khi đang có đơn A chờ thanh toán; khách B tạo đơn mới | Đơn A giữ phí 45.000; đơn B phí 60.000; audit ghi 45.000 → 60.000 | SHIP-01, SHIP-02, CFG-01 |
| AT-07 ⭐ | Tạo đơn rồi không thanh toán, chờ quá thời hạn (test rút ngắn còn 1 phút) | Đơn tự chuyển `CANCELLED_UNPAID` lý do `PAYMENT_TIMEOUT`, mã QR `EXPIRED`; trang thanh toán báo hết hạn, vô hiệu QR cũ và hiện nút "Lấy mã QR mới"; webhook dùng mã cũ gửi sau hạn → `UNMATCHED` | ORD-08, PAY-16, PAY-17, PAY-22 |
| AT-08 ⭐ | Gửi webhook hợp lệ đúng tiền + đúng mã cho đơn còn hạn | Đơn → `PAID`; lưu giao dịch `MATCHED`; timeline + audit; admin nghe âm thanh đơn mới; trang thanh toán cập nhật ≤ 3 giây; tra cứu thấy "Đã thanh toán – Chờ giao" | PAY-05, PAY-06, PAY-10, ADM-07 |
| AT-09 | Gửi lặp webhook của AT-08 thêm 2 lần | Trả 200; không tạo giao dịch/trạng thái/âm thanh mới | PAY-05, EDGE-01 |
| AT-10 | Gửi webhook sai chữ ký/API key | Trả 401/403; không đổi đơn; có log cảnh báo | PAY-04, EDGE-02 |
| AT-11 ⭐ | Gửi webhook sai số tiền, sai nội dung, hoặc cho đơn đã hết hạn | Đơn không đổi; mục "Giao dịch chưa khớp" có giao dịch kèm lý do; đánh dấu đã xử lý bắt buộc ghi chú + audit | PAY-08, PAY-14, EDGE-03..05 |
| AT-12 ⭐ | Đơn `PAID` 2 món; admin bấm "Hết hàng"; nhập đủ ngân hàng/STK/tên; bấm "Đã hoàn tiền" | Đơn `OUT_OF_STOCK` → `CANCELLED_REFUNDED`; số tiền hoàn = tổng đã trả gồm ship; có timeline/audit; tra cứu hiển thị "Đã hoàn tiền" | OOS-01..07, OOS-10 |
| AT-13 | Đơn `OUT_OF_STOCK`; gọi khách 2 lần không được | Đơn vẫn `OUT_OF_STOCK`; timeline/ghi chú ghi nhận; không tự huỷ/không tự hoàn; sau đó nhập STK và hoàn bình thường | OOS-08, EDGE-41..42 |
| AT-14 ⭐ | Trước ngày giao: nút "Khách không nhận hàng" không dùng được. Đến ngày giao: admin bấm với lý do không nghe máy 2 lần | Trước ngày: chặn 409; đến ngày: đơn → `NO_SHOW`, không hoàn tiền, tra cứu nêu rõ lý do | SHIP-05..07, EDGE-44..45 |
| AT-15 | Kiểm tra storefront khách: không có nút huỷ đơn; gọi API huỷ/sửa đơn công khai | Không có UI; API không tồn tại hoặc từ chối 404/405; đơn không đổi | ROLE-03, ORD-14, EDGE-46 |
| AT-16 ⭐ | Đăng nhập với SĐT hợp lệ; SĐT không có trong danh sách; nhập sai OTP; gửi lại trước 60 giây | SĐT hợp lệ: mọi email trong `TRUSTED_EMAILS` nhận mã 6 số, hết hạn 5 phút. SĐT lạ: báo lỗi chung, không gửi mail. Sai OTP: không gửi mail, sai 5 lần vô hiệu mã. Gửi lại < 60s: 429 | AUTH-01..07, MAIL-02 |
| AT-17 ⭐ | Admin đổi giá món X từ 100.000 → 120.000; sau đó chỉ tắt còn hàng món Y | Tất cả email tin cậy nhận mail "X: 100.000đ → 120.000đ" kèm thời gian + tên/SĐT admin; đổi còn/hết không gửi mail, chỉ audit; đổi giá trùng giá cũ không gửi mail | MAIL-03, MAIL-04, AUD-01 |
| AT-18 ⭐ | Đăng nhập admin, không thao tác quá 30 phút (test rút ngắn), rồi gọi API admin | Trả 401; giao diện về trang đăng nhập; không lộ dữ liệu; đăng nhập lại cần OTP mới | AUTH-08..10 |
| AT-19 ⭐ | Thực hiện chuỗi: đăng nhập, sửa giá, sửa phí ship, đổi trạng thái đơn, hoàn tiền, xử lý giao dịch chưa khớp | Audit log có đủ bản ghi đúng tên + SĐT admin, thời gian, IP, giá trị cũ/mới; không có API/UI sửa/xoá audit | AUD-01..06 |
| AT-20 | Mở `/admin` ở tab đơn hàng, giả lập webhook thanh toán thành công | Âm thanh phát 1 lần, badge đơn mới xuất hiện không cần F5; F5 lại không phát lại âm thanh đơn cũ; khi autoplay bị chặn có nhắc bật âm thanh | ADM-07, ADM-08, EDGE-66..68 |
| AT-21 ⭐ | Tra cứu đúng mã đơn + SĐT; sai mã; sai SĐT; spam tra cứu | Đúng: hiện trạng thái, món, tiền, ngày giao, hoàn tiền (nếu có). Sai: thông báo chung, không lộ dữ liệu. Spam: 429 | LOOK-01..05 |
| AT-22 ⭐ | Bấm "Đặt hàng" 2 lần liên tiếp và mở 2 tab cùng đặt một giỏ trong 60 giây | Chỉ 1 đơn `PENDING_PAYMENT` được tạo; các lần sau nhận lại cùng mã đơn; không có 2 QR/2 khoản tiền | ORD-10, EDGE-25 |
| AT-23 | Giả lập lỗi DB giữa lúc tạo đơn và lúc ghi nhận webhook | Không có đơn/dòng/giao dịch mồ côi; API trả lỗi; webhook nhận 5xx để cổng gửi lại; giỏ khách còn nguyên | ORD-24, PAY-09, EDGE-37 |
| AT-24 ⭐ | Chạy kiểm thử tải: 200 phiên đồng thời xem menu/thêm giỏ/tạo đơn + bơm webhook liên tục trong giờ cao điểm mô phỏng | Không lỗi 5xx; p95 API đọc < 500ms; tạo đơn < 1s; webhook < 2s; DB không lỗi kết nối; kết quả được lưu | NFR-01, NFR-02 |
| AT-25 ⭐ | Triển khai bằng Docker với PostgreSQL, cấu hình env đầy đủ; sau đó restart/build lại | Web + admin + `/menu` hoạt động; đơn, ảnh, audit còn nguyên; health check báo OK; thiếu env bắt buộc → báo lỗi rõ | SYS-05, DEP-01..04, CFG-06 |
| AT-26 | Admin thêm/sửa/xoá món, danh mục, upload ảnh hợp lệ/không hợp lệ; thử xoá danh mục còn món | CRUD đúng; ảnh magic-byte hợp lệ lưu UUID; file giả mạo bị chặn; xoá danh mục còn món bị chặn; mọi thao tác có audit | MENU-07..09, AUD-01 |
| AT-27 | Admin xem đơn: timeline, SĐT bấm gọi, trạng thái, thao tác; thử chuyển trạng thái sai (ví dụ Hoàn tất từ PAID) | Giao diện đúng bố cục, SĐT gọi được; thao tác đúng trạng thái thành công; thao tác sai bị chặn 409 và không đổi dữ liệu | ADM-01..06, 4.3 |
| AT-28 | Khôi phục bản sao lưu DB + volume ảnh sang môi trường mới | Khôi phục thành công; đơn cũ tra cứu được; ảnh hiển thị; ghi lại thời gian khôi phục | NFR-05, DEP-03 |
| AT-29 ⭐ | Đơn hết hạn (`PAYMENT_TIMEOUT`); khách bấm "Lấy mã QR mới"; sau đó thanh toán bằng QR mới | Cùng mã đơn và nội dung đơn (món, tiền, địa chỉ, ngày giao) không đổi; `PaymentCode` cũ → `SUPERSEDED`; có mã mới + hạn mới (`attemptNo=2`, `qrReloadCount=1`), đơn `PENDING_PAYMENT`; trang hiển thị QR mới không cần F5; webhook mã mới hợp lệ → `PAID`; timeline/audit ghi cả lần lấy QR mới và thanh toán | PAY-17..PAY-19, PAY-22, EDGE-06 |
| AT-30 ⭐ | Sau khi lấy QR mới, gửi webhook tiền bằng **mã QR cũ**. Thử lấy QR mới khi quá 24 giờ, khi đã đủ 5 lần, và khi có món đã hết hàng | Thanh toán mã cũ → `UNMATCHED` lý do "Mã QR cũ đã bị thay thế" (không đổi đơn). Các trường hợp không đủ điều kiện đều bị từ chối kèm lý do tiếng Việt, không sinh mã mới; đơn giữ trạng thái cũ | PAY-18, PAY-20, PAY-21, CONC-10, EDGE-82 |
| AT-31 ⭐ | Chạy song song (barrier) webhook thanh toán đúng hạn và job hết hạn cho cùng đơn, lặp lại nhiều lần với các độ trễ khác nhau | Không có trường hợp mất tiền: đơn luôn `PAID` (hoặc `OUT_OF_STOCK` nếu hết món) và có đúng 1 giao dịch `MATCHED`, hoặc `CANCELLED_UNPAID` kèm giao dịch `UNMATCHED`; không có 2 lần chuyển trạng thái, không âm thanh trùng; `receivedAt ≤ expiresAt` luôn thắng theo CONC-07 | CONC-07, CONC-08, EDGE-77, EDGE-88 |
| AT-32 ⭐ | Chạy song song webhook QR hiện hành với 2 request "Lấy mã QR mới" cho cùng đơn | Kết quả nhất quán: hoặc đơn `PAID` + yêu cầu lấy QR mới bị 409; hoặc đúng 1 mã mới `ACTIVE`, mã cũ `SUPERSEDED` + webhook cũ `UNMATCHED`, `qrReloadCount` chỉ tăng 1; không bao giờ có 2 mã `ACTIVE` | CONC-09, CONC-10, EDGE-78, EDGE-81 |
| AT-33 ⭐ | Gửi đồng thời: 2 webhook giống hệt nhau, 2 webhook khác mã giao dịch cho cùng đơn, 2 webhook cho 2 đơn khác nhau | Webhook trùng → 1 giao dịch, cả hai 200; 2 khoản cho cùng đơn → 1 `MATCHED` + 1 `UNMATCHED`; 2 đơn khác nhau → mỗi đơn `PAID` độc lập; số âm thanh = số đơn chuyển `PAID` | CONC-05, PAY-05, PAY-06, EDGE-79, EDGE-80 |
| AT-34 ⭐ | Chạy đồng thời: 2 admin bấm "Đã hoàn tiền" cùng đơn; 2 request đặt hàng trùng; 2 request gửi OTP + 2 request xác thực cùng OTP; 2 admin đổi giá cùng món; bật/tắt món cùng lúc webhook thanh toán | Mỗi cặp chỉ một bên thắng đúng quy tắc: 1 hoàn tiền, 1 đơn, 1 OTP hiệu lực/1 phiên, chuỗi giá cũ→mới đúng tuần tự, không mất giao dịch tiền; request thua nhận 409/429 hoặc bản ghi hiện có; chạy lại toàn bộ vẫn giữ bất biến CONC-18 | CONC-11..CONC-16, EDGE-83..EDGE-89 |

---

## 12. Giả định, câu hỏi mở & lộ trình

### 12.1 Nguyên tắc xử lý khi chưa có phản hồi

Các quyết định trong tài liệu này đã được chủ quán chốt trong quá trình phỏng vấn ngày 26–27/12/2026. Các mục ở 12.2 là **mặc định do BA đề xuất**, chủ quán ủy quyền xử lý; nếu chủ quán muốn khác thì cập nhật lại tài liệu trước khi đổi code. Khi có xung đột giữa tài liệu và trí nhớ/ý kiến miệng, **tài liệu này là chuẩn cho đến khi được cập nhật phiên bản mới**.

### 12.2 Giả định (ASM)

| Mã | Giả định |
| :--- | :--- |
| ASM-01 | Deadline phát hành chính thức là **06/01/2027** (trước Tết 2027 một tháng); được phép chia đợt MUST/Phase sau. |
| ASM-02 | Ngày giao chọn từ **ngày mai đến hết 14 ngày** kể từ hôm nay, không giao trong ngày, không chọn khung giờ. |
| ASM-03 | Thời hạn thanh toán mặc định **15 phút**, admin chỉnh được 5–30 phút. |
| ASM-04 | Khách tra cứu đơn tại `/tra-cuu` bằng **mã đơn + SĐT**; không cần đăng nhập. |
| ASM-05 | Audit log lưu **12 tháng**; sao lưu DB hằng ngày, giữ **30 ngày**. |
| ASM-06 | CSDL production là **PostgreSQL 16**, chuyển trước khi chạy chính thức; SQLite/local JSON chỉ cho dev/test. |
| ASM-07 | Nút "Hết hàng" chỉ có trên đơn `PAID` (chưa ship); không áp dụng cho đơn đã ship/hoàn tất/chờ thanh toán. |
| ASM-08 | Không có xác nhận thanh toán thủ công cho bất kỳ ai; giao dịch chưa khớp chỉ được đánh dấu đã xử lý tay. |
| ASM-09 | Hết hàng sau thanh toán: **hoàn 100% cả đơn gồm phí ship**, không hoàn một phần/thay món trong hệ thống. |
| ASM-10 | Quy trình gọi khách: 2 lần cách ≥ 5 phút; không liên hệ được thì đơn treo ở `OUT_OF_STOCK`, không tự huỷ/không tự hoàn. |
| ASM-11 | Ghi chú món tối đa 200 ký tự; mỗi dòng tối đa 99; giỏ tối đa 50 dòng. |
| ASM-12 | Phiên admin: hết hạn sau 30 phút không thao tác, tối đa 12 giờ; OTP hiệu lực 5 phút, gửi lại sau 60 giây; giới hạn như AUTH-07. |
| ASM-13 | Thay đổi giá món/phí ship chỉ áp dụng đơn tạo mới; đơn đã tạo giữ snapshot. |
| ASM-14 | Ngày bị chặn thêm sau khi đã có đơn không tự thay đổi đơn cũ; admin xử lý thủ công. |
| ASM-15 | Nút "Hết hàng" là cửa duy nhất để huỷ đơn đã thanh toán trước khi ship (lý do ghi rõ: hết hàng hoặc lý do khác do quán quyết định) và luôn hoàn 100%. Khách vẫn không có nút tự huỷ. |
| ASM-16 | `ADMIN_USERS` và `TRUSTED_EMAILS` khai báo bằng biến môi trường khi deploy; sửa danh sách cần restart/redeploy; không có giao diện quản lý. |
| ASM-17 | Email đăng nhập chính là email chứa OTP (có tên + SĐT người yêu cầu); không gửi thêm email "đăng nhập thành công" riêng. |
| ASM-18 | Menu/giá/ảnh thật do chủ quán tự nhập/cập nhật trong `/admin`; seed ban đầu dùng dữ liệu món hiện có. |
| ASM-19 | Hết hạn thanh toán được xử lý bằng job định kỳ **và** kiểm tra lại khi hiển thị QR/webhook (phòng job trễ). |
| ASM-20 | Giao dịch chưa khớp không được tự động gán vào đơn; admin xử lý ngoài hệ thống và chỉ đánh dấu đã xử lý kèm ghi chú. |
| ASM-21 | Không gửi email cảnh báo khi đổi phí ship hoặc đổi cấu hình khác; chỉ gửi khi đăng nhập và khi đổi giá món (theo yêu cầu chủ quán). |
| ASM-22 | Không hỗ trợ khách giao trong ngày; nếu chủ quán muốn sẽ bổ sung sau. |
| ASM-23 | Nút "Lấy mã QR mới" tạo **mã QR mới + hạn mới** trên cùng đơn, vô hiệu mã cũ; giới hạn mặc định **24 giờ kể từ lúc tạo đơn** và **tối đa 5 lần/đơn** (chưa cấu hình trên admin; có thể chỉnh hằng số khi chủ quán yêu cầu). |
| ASM-24 | `idempotencyKey` do frontend sinh mỗi lượt vào trang thanh toán/đặt hàng; chống trùng đơn còn dựa trên SĐT + giỏ trong 60 giây theo ORD-10. |
| ASM-25 | Khi webhook đúng hạn bị job hết hạn xử lý trước, hệ thống tự chuyển sang `PAID`/`OUT_OF_STOCK` theo CONC-07 thay vì đẩy sang `UNMATCHED`. |

### 12.3 Câu hỏi mở (không chặn phát triển — cần cung cấp khi deploy/vận hành)

| Mã | Câu hỏi | Bên cung cấp |
| :--- | :--- | :--- |
| OQ-01 | Thông tin đối tác thanh toán thật: `SEPAY_API_KEY`, mã ngân hàng, số tài khoản, tên chủ tài khoản, cách ký webhook | Chủ quán khi deploy |
| OQ-02 | Tài khoản SMTP/email giao dịch, địa chỉ `MAIL_FROM`, tên miền gửi | Chủ quán khi deploy |
| OQ-03 | Danh sách `ADMIN_USERS` (SĐT:Tên) và `TRUSTED_EMAILS` thật | Chủ quán khi deploy |
| OQ-04 | Danh sách ngày nghỉ/ngừng giao dịp Tết | Chủ quán nhập trong `/admin` |
| OQ-05 | Thực đơn, giá, chú thích gói, ảnh, nội dung chuyện bếp/banner chính thức | Chủ quán nhập trong `/admin` |
| OQ-06 | Có muốn cho giao trong ngày (trước giờ cắt) thay vì chỉ từ ngày mai? | Chủ quán (mặc định: không, ASM-02) |
| OQ-07 | Khoảng cách 14 ngày có đủ cho khách đặt trước Tết? | Chủ quán (mặc định: 14 ngày) |
| OQ-08 | Có cần gửi email cảnh báo khi đổi phí ship / cấu hình khác? | Chủ quán (mặc định: không, ASM-21) |
| OQ-09 | Thông tin thương hiệu chính thức: tên quán, hotline, Zalo, Facebook, địa chỉ | Chủ quán |

### 12.4 Lộ trình đề xuất (chờ chủ quán duyệt)

| Thời gian | Công việc chính | Mốc kiểm tra |
| :--- | :--- | :--- |
| 27/12/2026 | Hoàn thiện `requirements.md`, chốt phạm vi | File này được duyệt |
| 28–30/12/2026 | Backend: PostgreSQL + migration/seed; đăng nhập SĐT + OTP email; SMTP; đơn hàng, trạng thái, timeline; QR + webhook SePay; giao dịch chưa khớp; hoàn tiền; email đổi giá; audit log. Admin: đăng nhập, danh sách/chi tiết đơn, âm thanh, thao tác Hết hàng/Đã ship/Hoàn tất/Không nhận hàng/Đã hoàn tiền, cấu hình phí ship/ngày nghỉ/thời hạn, giao dịch chưa khớp, audit log | API + admin chạy trên PostgreSQL |
| 31/12/2026–02/01/2027 | Frontend: hoàn thiện giao diện Tết; `/menu` đọc backend, bỏ mock/biến thể, hiển thị `unitNote`; giỏ ghi chú; checkout Hà Nội + ngày giao; trang QR + trạng thái; `/tra-cuu`; dọn form đăng nhập admin | Luồng khách + admin chạy end-to-end trên sandbox |
| 03–04/01/2027 | Kiểm thử `AT-xx`, `EDGE-xx`; thử thanh toán sandbox; thử email; load test 200 đồng thời; sửa lỗi | Báo cáo test + bằng chứng tải |
| 05/01/2027 | Deploy Docker + PostgreSQL; cấu hình env, backup; UAT với chủ quán; hướng dẫn dùng; checklist go-live | Chủ quán nghiệm thu UAT |
| 06/01/2027 | Go-live chính thức | Theo dõi lỗi, âm thanh, webhook, email |
| Sau go-live → trước Tết | Ổn định vận hành, sao lưu, theo dõi tải; cân nhắc chuyển Oracle Cloud nếu cần | Không sự cố nghiêm trọng |

**Ưu tiên bắt buộc trước go-live (P0):** giao diện Tết + `/menu` backend không biến thể → giỏ + checkout Hà Nội/ngày giao → QR + webhook → quản lý đơn + âm thanh → đăng nhập SĐT + OTP email → hết hàng/hoàn tiền → email đổi giá → audit log → PostgreSQL + Docker. Không đạt đủ P0 thì **không go-live**.

### 12.5 Definition of Done (cho mỗi hạng mục)

1. Code + test đáp ứng các mã quy tắc liên quan và không vi phạm `[MUST NOT]`.
2. Không còn mock/biến thể/biến thể mật khẩu/COD trong luồng production.
3. Có bằng chứng các `AT-xx` liên quan đạt và các `EDGE-xx` trọng yếu đã thử.
4. Không lộ bí mật/PII/OTP trong log; audit log ghi đủ.
5. Cập nhật tài liệu env/deploy (`.env.example`, `docker-compose.yml`, README) nếu có biến mới.
6. Đã thử trên giao diện mobile (storefront) và desktop (admin).
7. Với luồng có tranh chấp đồng thời: đã có test chạy song song theo CONC-18/AT-31..AT-34 và giữ được các bất biến (không mất tiền, không trùng trạng thái/âm thanh/hoàn tiền, ≤ 1 mã QR `ACTIVE`/đơn).

### 12.6 Checklist sửa code hiện tại cho AI

| Việc | Ghi chú |
| :--- | :--- |
| Bỏ dữ liệu mock `frontend/src/data/tetMenuMockData.ts` khỏi `/menu` | `/menu` gọi API thật; chuyển nội dung mẫu vào seed backend |
| Bỏ biến thể trong `TetMenuItemModal`/types giỏ hàng | Mỗi món 1 giá, thêm `unitNote`; giữ `lineNote` |
| Bỏ đăng nhập mật khẩu admin, tab đổi mật khẩu, tài khoản mặc định | Thay bằng SĐT + OTP email; form chỉ ô SĐT |
| Bỏ COD, giao trực tiếp, chọn khung giờ, chọn hình thức nhận hàng cũ | Thay bằng địa chỉ Hà Nội + ngày giao + QR trả trước |
| Sửa `Order`/`OrderItem` theo mục 6 | Thêm `deliveryDate`, `shippingFee`, `paymentCode`, `paymentExpiresAt`, `refund*`, `OrderStatusHistory`, snapshot `unitNote`, `lineNote` |
| Thêm bảng/API `PaymentTransaction` (MATCHED/UNMATCHED), `AuditLog`, `OtpCode` | Webhook công khai có xác thực; không có API xác nhận thanh toán thủ công |
| Thay SQLite production bằng PostgreSQL | Giữ adapter/local tối thiểu cho dev/test nếu cần; cập nhật Docker Compose |
| Thêm cấu hình phí ship, ngày nghỉ giao, thời hạn thanh toán | Ghi audit khi đổi |
| Thêm âm thanh đơn mới | Realtime hoặc polling ≤ 5 giây; một lần mỗi đơn |
| Thêm các mục admin: Giao dịch chưa khớp, Audit log; giữ tab thực đơn/thương hiệu/banner | Làm mới bố cục trang đơn theo bố cục tham khảo mục ADM-09 |
| Thêm bảng `PaymentCode` + nút "Lấy mã QR mới" trên trang thanh toán hết hạn | `Order` thêm `statusReason`, `qrReloadCount`, `idempotencyKey`; mã cũ → `SUPERSEDED`, mã mới `ACTIVE`; giới hạn 24h/5 lần (PAY-17..PAY-22) |
| Áp dụng cơ chế chống race conditions theo mục 7.13 (CONC) | Khoá dòng đơn `FOR UPDATE`, cập nhật điều kiện, unique/partial unique index, retry deadlock, tác dụng phụ sau commit; viết test đồng thời EDGE-77..EDGE-90/AT-31..AT-34 |

### 12.7 Nhật ký thay đổi (Changelog)

> Mọi thay đổi đã được chủ quán duyệt trong quá trình triển khai phải ghi thêm một dòng vào bảng này, đồng thời sửa quy tắc tương ứng ở các mục trên và tăng số phiên bản ở đầu tài liệu.

| Ngày | Phiên bản | Nội dung thay đổi | Người duyệt |
| :--- | :--- | :--- | :--- |
| 27/12/2026 | 1.0 | Tạo tài liệu từ kết quả phỏng vấn chủ quán ngày 26–27/12/2026 | Chủ quán |
| 27/12/2026 | 1.1 | Đổi tên sản phẩm "giò lụa lá chuối Ước Lễ" → **giò lụa LENA LE** (mục 1.1); bổ sung quy tắc cập nhật tài liệu khi có thay đổi được duyệt (mục Quy ước đọc tài liệu, 12.7) | Chủ quán |
| 27/12/2026 | 1.2 | EDGE-06: thêm nút **"Lấy mã QR mới"** (reload QR) cho đơn hết hạn thanh toán — `PaymentCode` mới + hạn mới, mã cũ vô hiệu, giới hạn 24h/5 lần (PAY-17..PAY-22, ASM-23). Bổ sung **mục 7.13 — Chống tranh chấp đồng thời (CONC-01..CONC-18)**, ca `EDGE-77..EDGE-90`, nghiệm thu `AT-29..AT-34`, cập nhật trạng thái/mô hình dữ liệu/luồng F4/AT-07 | Chủ quán (yêu cầu qua chat) |

---

*Hết tài liệu. Mọi thay đổi yêu cầu phải được cập nhật vào file này kèm ngày và lý do (xem mục 12.7).*








