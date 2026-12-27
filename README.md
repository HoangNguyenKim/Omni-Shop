# OmniShop — Website Bán Hàng & Quản Trị Đặc Sản Truyền Thống Việt Nam

**OmniShop** là hệ thống Web Full-stack giới thiệu, đặt đồ ăn trực tuyến và quản trị nội dung cho cửa hàng đặc sản truyền thống Việt Nam (*Giò lụa lá chuối Ước Lễ, Chả bò Đà Nẵng, Chả quế nướng ống tre, Nem tôm đất chưa rán, Chả ram tôm đất Bình Định, Nem chua lá ổi, Giò thủ xào mộc nhĩ, Chả cốm làng Vòng*).

Hệ thống được thiết kế theo mô hình **gọn nhẹ cho tiệm ăn thực tế**:
- **Khách hàng** chọn món trực tiếp trên web, chọn hình thức nhận hàng / khung giờ mẻ ra lò / phương thức thanh toán, sau đó đặt trực tiếp hoặc sao chép sẵn thông tin đơn hàng để dán gửi ngay vào **Zalo / Facebook Messenger** của quán *(không ép sinh mã đơn hàng hiển thị để chủ quán chủ động quản lý mã bằng phần mềm riêng)*.
- **Chủ cửa hàng (kể cả người không rành công nghệ)** có trang quản trị riêng tại `/admin` để tự sửa ảnh, đổi giá, báo **Còn hàng / Tạm hết**, đổi Logo, tên quán, SĐT Zalo/Facebook, Banner và Câu chuyện bếp ngay trên điện thoại hoặc máy tính.

---

## 1. Công nghệ & Kiến trúc

| Thành phần | Công nghệ sử dụng | Vai trò |
| :--- | :--- | :--- |
| **Frontend** (`./frontend`) | React 19, TypeScript, Vite 6, Tailwind CSS v4, Framer Motion, Lucide React | Trang bán hàng (`http://localhost:9999/`) & Trang Quản trị (`http://localhost:9999/admin`) |
| **Typography & UI** | Cặp font tiếng Việt chuẩn **Lora** (tiêu đề) + **Be Vietnam Pro** (nội dung, `tabular-nums`), bảng màu giấy dó `#F7F5F0`, xanh lá chuối `#283E30`, đỏ son `#B83B2B` | Giao diện chuẩn Editorial ẩm thực, hiển thị khít không vỡ từ `320px` (điện thoại nhỏ) tới `1440px+` |
| **Backend** (`./backend`) | NestJS 12 (ESM), TypeORM, `pg` (PostgreSQL), `helmet`, `cookie-parser`, `@nestjs/throttler`, `bcryptjs`, `class-validator` | REST API trên `http://localhost:9998/api`, xác thực bảo mật, upload ảnh & lưu trữ dữ liệu |
| **Cơ sở dữ liệu** | **PostgreSQL 17** (`postgres:17-alpine`, Connection Pool 20 kết nối + khóa nguyên tử `pg_advisory_xact_lock`) + hỗ trợ tùy chọn SQLite / SQL Server / JSON Fallback | Tự khởi tạo 6 bảng, tự động di chuyển dữ liệu cũ từ SQLite (nếu có) & chịu tải cao điểm hàng trăm đơn đặt đồng thời |

---

## 2. Tính năng chi tiết

### A. Trang bán hàng (Khách hàng — `http://localhost:9999/`)
1. **Ảnh bìa Slide đầu trang (Hero Section)**: Chuyển cảnh mượt giữa nhiều slide, lớp phủ tối bảo vệ độ tương phản chữ trắng và con dấu mộc tròn xoay chậm.
2. **Dải 4 chỉ số & Chuyện Bếp (`#about`)**: Hiệu ứng đếm số tăng dần cùng câu chuyện làm nghề và danh sách cam kết chất lượng (đều sửa được trong `/admin`).
3. **Sáu món nổi bật (`#signature`)**: Lưới thẻ món tỷ lệ `16:10`, nhãn băng rôn nghiêng, hiệu ứng bay vào giỏ (**Fly-to-Cart**), đồng bộ tức thì trạng thái **Tạm hết mẻ**.
4. **Lịch 4 mẻ ra lò trực tiếp (`#bake-time`)**: Tự động tính toán theo giờ thực tế Việt Nam (`05:30`, `09:30`, `14:30`, `16:30`) để báo mẻ nào *Ra lò rồi*, mẻ nào *Sắp ra lò* và đếm ngược phút còn lại.
5. **Thực đơn tra giá (`#thuc-don`)**: Lọc nhanh theo nhóm danh mục, bảng giá kẻ chấm bi nhà hàng, bấm vào tên món để mở cửa sổ **Chi tiết món ăn** (thành phần, cách chiên/hấp, gợi ý nước chấm, hướng dẫn bảo quản).
6. **Luồng giỏ hàng & đặt đồ ăn hoàn chỉnh (`CartDrawer` & `OrderSuccessModal`)**:
   - Tự động kiểm tra lại tình trạng **Còn hàng / Tạm hết** mỗi khi mở giỏ hàng; có nút **Gỡ nhanh món tạm hết** 1 chạm.
   - Chọn **Hình thức nhận hàng** (*Giao tận nơi* hoặc *Ghé bếp lấy trực tiếp*), **Khung giờ nhận món** (*Giao ngay 1–2 giờ*, *Mẻ sáng nóng*, *Mẻ trưa*, *Mẻ chiều*) và **Thanh toán dự kiến** (*Tiền mặt COD* hoặc *Chuyển khoản*).
   - 3 tùy chọn chốt đơn: **Xác nhận đặt đồ ăn ngay**, **Đặt & mở Zalo**, **Đặt & mở Facebook**.
   - Tự động lưu thông tin người nhận (tên, SĐT, địa chỉ) cho lần đặt sau và giữ danh sách **5 đơn gần đây** trong giỏ để khách xem lại phiếu đặt món bất cứ lúc nào.
   - Chỉ tổng hợp & sao chép **thông tin đặt món sạch gọn** (không kèm mã đơn tự sinh) để chủ quán dễ dàng nhập vào phần mềm quản lý riêng.
7. **Đánh giá khách hàng, Cẩm nang chế biến & FAQ, Đặt mâm cỗ số lượng lớn & Chân trang chỉ đường**: Đầy đủ thanh truy cập nhanh cuối màn hình di động (Gọi điện / Zalo / Giỏ hàng).

### B. Trang Quản trị Chủ cửa hàng (`http://localhost:9999/admin` hoặc `/quan-tri`)
Thiết kế tinh gọn, loại bỏ hoàn toàn chữ kỹ thuật khó hiểu (`Slug`, `Alt SEO`, đường dẫn URL thô) để chủ cửa hàng không rành máy tính thao tác dễ dàng trên điện thoại:

1. **Tab Thực đơn & Mẻ hàng**:
   - 4 thẻ thống kê nhanh: *Tổng thực đơn*, *Đang mở bán*, *Tạm hết mẻ*, *Món nổi bật*.
   - Chuyển đổi linh hoạt giữa **Lưới thẻ ảnh** và **Bảng tra cứu nhanh**.
   - Công tắc gạt **Còn hàng / Tạm hết** 1 chạm cho từng món + 2 nút thao tác hàng loạt **Mở bán tất cả** / **Báo tạm hết tất cả món** (đầu sáng / cuối ngày).
   - **Sửa giá chống gõ nhầm số 0**: Tự động tách dấu chấm hàng nghìn (`135.000`) và hiện dòng chữ đọc số tiếng Việt ngay bên dưới (*"Một trăm ba mươi lăm nghìn đồng"*).
   - Thêm / sửa / xóa món ăn & quản lý nhóm danh mục thực đơn.
2. **Tab Thương hiệu & Liên hệ**:
   - Đổi Logo, Tên tiệm, Phụ đề, Địa chỉ, Giờ mở bếp, Ngày nghỉ, Hotline, Số Zalo (có nút 1 chạm **Giống số Hotline**) và Link Facebook (dán nguyên đường link bất kỳ, hệ thống tự tách lấy tên trang).
   - Có nút **Bấm thử mở Zalo** và **Bấm thử mở Messenger** để kiểm tra ngay; cột bên phải **Xem trước trực tiếp** thanh đầu trang & thẻ liên hệ.
3. **Tab Banner & Chuyện bếp**:
   - Thêm / xóa / sắp xếp các Slide ảnh bìa đầu trang, đổi chữ con dấu xoay, 4 con số thống kê, ảnh và nội dung câu chuyện bếp kèm **khung xem trước trực tiếp 16:9**.
   - Thanh **Lưu thay đổi ghim cố định ở đáy màn hình** tự nổi lên ngay khi có chỉnh sửa để chủ quán không bao giờ quên bấm lưu.
4. **Tab Tài khoản & Mật khẩu**:
   - Đổi mật khẩu quản trị (có kiểm tra độ dài tối thiểu 8 ký tự và khớp xác nhận) và Đăng xuất.

---

## 3. Tự động căn chuẩn & Kích thước ảnh lên web

Khi chủ cửa hàng chọn ảnh chụp gốc từ điện thoại (kể cả ảnh nặng tới `25MB`), trang quản trị sẽ **tự động cắt căn giữa đúng tỷ lệ chuẩn và nén nhẹ (`< 500KB`)** trước khi tải lên.

| Vị trí ảnh trên web | Kích thước chuẩn (px) | Tỷ lệ | Định dạng khuyên dùng | Mẹo chụp / căn khung |
| :--- | :---: | :---: | :---: | :--- |
| **Ảnh Món Ăn** *(Món nổi bật, Thực đơn, Chi tiết)* | `1200 × 750 px` | Ngang `16:10` | `JPG`, `PNG`, `WebP` | Chụp ngang, đặt đĩa món ở giữa, chừa lề ~15% xung quanh |
| **Ảnh Logo Quán** *(Góc trái thanh menu)* | `256 × 256 px` | Vuông `1:1` | `PNG` nền trong suốt | Biểu tượng rõ nét, cắt sát 4 cạnh vuông |
| **Ảnh Banner Đầu Trang** *(Hero Slide)* | `1920 × 1080 px` | Ngang `16:9` | `JPG`, `WebP` | Đặt mâm món ăn ở nửa bên phải / chính giữa (nửa trái đặt chữ tiêu đề) |
| **Ảnh Chuyện Bếp** *(Mục `#about`)* | `1200 × 900 px` | Ngang `4:3` | `JPG`, `WebP` | Chụp ngang cảnh gói lá chuối, mẻ giò mới ra lò hoặc bếp |

---

## 4. Kiến trúc Bảo mật Đa lớp

1. **Phiên đăng nhập Admin an toàn (`HttpOnly Cookie` + `HMAC-SHA256`)**:
   - Token phiên được ký số HS256 (`node:crypto`, kiểm tra bằng `timingSafeEqual`), lưu trong cookie `omnishop_admin_token` với cờ `HttpOnly; SameSite=Strict` (tự động bật `Secure` trên production), hết hạn sau `2 giờ` — không lưu token ở `localStorage`.
2. **Băm mật khẩu & Chống dò mật khẩu**:
   - Mật khẩu quản trị băm bằng `bcryptjs` (`cost = 12`).
   - Nhập sai mật khẩu `5 lần` liên tiếp sẽ khóa tài khoản trong `15 phút` (`HTTP 429`).
3. **Giới hạn tần suất (Rate Limiting) & Chống bot**:
   - `@nestjs/throttler`: Toàn cục `60 req/phút/IP`, đăng nhập Admin `5 lần/15 phút`, gửi đơn hàng `5 đơn/10 phút`.
   - Biểu mẫu đặt hàng có trường bẫy ẩn `website` (Honeypot) chặn bot spam.
4. **Kiểm định tệp ảnh theo chữ ký byte gốc (Magic-Byte Validation)**:
   - `POST /api/admin/upload` kiểm tra trực tiếp byte đầu của tệp (`JPEG`, `PNG`, `WebP` $\le 5\text{MB}$), đổi tên sang UUID ngẫu nhiên và gắn header `X-Content-Type-Options: nosniff` — chặn đứng tệp `.svg`/`.html`/script giả mạo ảnh.
5. **Bảo vệ dữ liệu & Đầu vào**:
   - `helmet`, giới hạn kích thước JSON body `100kb`, CORS tường minh kèm `credentials: true`, `ValidationPipe` (`whitelist: true`, `forbidNonWhitelisted: true`), tính lại tổng tiền 100% ở Backend từ giá CSDL và khóa endpoint `GET /api/orders/:orderCode` bằng `AdminAuthGuard`.

---

## 5. Danh sách API Endpoints (`http://localhost:9998/api`)

### Công khai (Storefront)
- `GET /api` — Thông tin dịch vụ API.
- `GET /api/health` — Kiểm tra tình trạng hoạt động của Backend & CSDL.
- `GET /api/settings` — Lấy cấu hình giao diện, thương hiệu, banner & chuyện bếp.
- `GET /api/categories` — Danh sách danh mục món ăn.
- `GET /api/products?categoryId=` — Danh sách món ăn (kèm trạng thái còn/hết).
- `POST /api/orders` — Ghi nhận thông tin đặt món từ giỏ hàng.

### Quản trị (Yêu cầu Cookie đăng nhập `AdminAuthGuard`)
- `POST /api/admin/auth/login` — Đăng nhập quản trị (cấp `HttpOnly` Cookie).
- `GET /api/admin/auth/me` — Kiểm tra phiên đăng nhập hiện tại.
- `POST /api/admin/auth/logout` — Đăng xuất & xóa Cookie.
- `PATCH /api/admin/auth/password` — Đổi mật khẩu quản trị.
- `GET /api/admin/products` | `POST /api/admin/products` | `PATCH /api/admin/products/:id` | `DELETE /api/admin/products/:id` — CRUD món ăn, giá bán & trạng thái kho.
- `POST /api/admin/categories` | `PATCH /api/admin/categories/:id` | `DELETE /api/admin/categories/:id` — CRUD danh mục thực đơn.
- `PUT /api/admin/settings` — Lưu cấu hình Thương hiệu, Logo, Liên hệ, Banner & Chuyện bếp.
- `POST /api/admin/upload` — Tải ảnh lên (`multipart/form-data`, kiểm tra Magic-Byte).
- `GET /api/orders/:orderCode` — Tra cứu đơn hàng (chỉ dành cho Admin).

---

## 6. Cấu trúc thư mục

```text
OmniShop/
├── README.md                          # Tài liệu hướng dẫn chi tiết dự án
├── backend/                           # NestJS 12 REST API + TypeORM + SQL Server / JSON Fallback
│   ├── data/
│   │   └── local-store.json           # Kho dữ liệu cục bộ dự phòng khi SQL Server chưa cấu hình
│   ├── uploads/                       # Thư mục lưu ảnh tải lên từ /admin (UUID, đã kiểm định Magic-Byte)
│   ├── src/
│   │   ├── admin/                     # Xác thực Cookie, Lockout, CRUD quản trị & Upload ảnh
│   │   ├── categories/                # API danh mục món ăn
│   │   ├── products/                  # API thực đơn & trạng thái còn/hết
│   │   ├── orders/                    # API lưu đơn đặt món (Transaction + Honeypot + tính giá server)
│   │   ├── settings/                  # API lưu & tải cấu hình thương hiệu, banner, chuyện bếp
│   │   ├── database/                  # Khởi tạo DB SQL Server & LocalJsonDataSource dự phòng
│   │   ├── health/                    # Health check endpoint (/api/health)
│   │   ├── common/                    # Decimal transformer, paths, slug util
│   │   ├── main.ts                    # Điểm khởi động NestJS (cổng 9998)
│   │   └── seed.ts                    # Tự động khởi tạo dữ liệu mẫu & tài khoản Admin
│   ├── test/
│   │   └── app.e2e-spec.ts            # Kiểm thử HTTP bảo mật E2E (Supertest)
│   ├── .env.example                   # Mẫu biến môi trường Backend
│   └── package.json
└── frontend/                          # React 19 + TypeScript + Vite 6 + Tailwind CSS v4
    ├── public/images/products/        # 9 ảnh chụp món ăn & banner gốc chất lượng cao
    ├── src/
    │   ├── admin/                     # Giao diện Quản trị (/admin)
    │   │   ├── AdminApp.tsx           # Khung làm việc Sidebar + 4 tab quản trị
    │   │   ├── AdminLogin.tsx         # Trang đăng nhập gọn cho chủ tiệm
    │   │   ├── ProductsAndStockTab.tsx# Quản lý món, sửa giá đọc số, gạt còn/hết, đóng/mở hàng loạt
    │   │   ├── BrandAndContactTab.tsx # Sửa Logo, tên tiệm, địa chỉ, Zalo/FB + Xem trước trực tiếp
    │   │   ├── BannersAndStoryTab.tsx # Sửa Slide Banner, con dấu xoay, 4 chỉ số & Chuyện bếp
    │   │   ├── SecurityTab.tsx        # Đổi mật khẩu quản trị & Đăng xuất
    │   │   └── adminUtils.ts          # Tự động cắt/nén ảnh Canvas, tách link FB, định dạng & đọc giá VNĐ
    │   ├── components/                # Các phân khu giao diện cửa hàng & giỏ đặt món
    │   ├── context/                   # CartContext & SiteSettingsContext
    │   ├── data/fallbackCatalog.ts    # Dữ liệu tham khảo mặc định
    │   ├── services/api.ts            # Tầng gọi API hỗ trợ Cookie & chống gián đoạn đặt món
    │   ├── types/shop.ts              # Định nghĩa kiểu TypeScript dùng chung
    │   └── utils/format.ts            # Định dạng tiền VNĐ & tạo nội dung tin nhắn gửi Zalo/FB
    ├── vite.config.ts                 # Cổng dev 9999 & Proxy /api, /uploads -> http://localhost:9998
    ├── .env.example                   # Mẫu biến môi trường Frontend
    └── package.json
```

---

## 7. Hướng dẫn cài đặt & chạy dự án

### Yêu cầu môi trường
- **Node.js** `>= 20.x` và **npm** `>= 10.x`.
- **PostgreSQL** `>= 15` chạy tại `localhost:5432` *(hoặc đổi `DB_TYPE=sqlite` khi chạy thử nhanh trên máy cá nhân; nếu chưa bật PostgreSQL và `DB_STRICT=false`, hệ thống tự chuyển sang kho lưu trữ dự phòng `backend/data/local-store.json`)*.

### Bước 1: Cấu hình biến môi trường

1. Tạo file `backend/.env` từ `backend/.env.example`:
   ```env
   PORT=9998
   DB_TYPE=postgres
   DB_HOST=localhost
   DB_PORT=5432
   DB_USERNAME=omnishop
   DB_PASSWORD=omnishop_secret_2026
   DB_NAME=omnishop
   DB_POOL_SIZE=20
   DB_SYNCHRONIZE=true
   CORS_ORIGIN=http://localhost:9999
   COOKIE_SECURE=false

   ADMIN_USERNAME=admin
   ADMIN_PASSWORD=Admin@123456
   JWT_SECRET=thay_doi_chuoi_bi_mat_nay_khi_deploy_production
   ```
2. Tạo file `frontend/.env` từ `frontend/.env.example`:
   ```env
   VITE_API_URL=/api
   ```

### Bước 2: Cài đặt & chạy Backend (Cổng `9998`)

```bash
cd backend
npm install
npm run start:dev
```

- API sẽ hoạt động tại **`http://localhost:9998/api`**.
- Kiểm tra nhanh: mở **`http://localhost:9998/api/health`**.

### Bước 3: Cài đặt & chạy Frontend (Cổng `9999`)

Mở một cửa sổ terminal mới:

```bash
cd frontend
npm install
npm run dev
```

- **Trang bán hàng (Khách xem)**: **`http://localhost:9999/`**
- **Trang Quản trị (Chủ tiệm)**: **`http://localhost:9999/admin`** *(hoặc `/quan-tri`)*
  - Tài khoản mặc định: **`admin`**
  - Mật khẩu mặc định: **`Admin@123456`** *(khuyến nghị đổi ngay trong tab **Tài khoản & Mật khẩu** khi đưa lên mạng)*.

---

## 8. Đóng gói & Chạy bằng Docker trên VPS (`docker compose`)

Dự án đã được đóng gói chuẩn Production với **3 container** (`omnishop-postgres` dùng `postgres:17-alpine` tinh chỉnh nhẹ RAM ~100MB, `omnishop-backend` NestJS, và `omnishop-frontend` Nginx phục vụ trực tiếp ảnh tĩnh `/uploads/` + Reverse Proxy):

1. Cài Docker & Docker Compose trên VPS, sau đó clone/copy thư mục `OmniShop/` lên VPS.
2. Chạy toàn bộ hệ thống (muốn chạy cổng `80` chuẩn web trên VPS chỉ cần đặt `FRONTEND_PORT=80`):
   ```bash
   FRONTEND_PORT=80 docker compose up -d --build
   ```
   *(Hoặc chạy mặc định ở cổng `9999`)*:
   ```bash
   docker compose up -d --build
   ```
3. Truy cập:
   - **Trang bán hàng**: `http://<IP_VPS>:80/` *(hoặc `:9999/`)*
   - **Trang Quản trị**: `http://<IP_VPS>:80/admin` *(mặc định `admin` / `Admin@123456`)*
   - **Backend API (chỉ mở nội bộ trên VPS)**: `http://127.0.0.1:9998/api`

*(Dữ liệu PostgreSQL và ảnh tải lên được lưu bền vững trong Docker volume `omnishop_postgres_data` và `omnishop_uploads`. Nếu VPS trước đó từng chạy bản SQLite cũ trong volume `omnishop_sqlite_data`, lần khởi động đầu tiên sang PostgreSQL sẽ **tự động di chuyển toàn bộ món ăn, cấu hình, tài khoản admin và lịch sử đơn hàng sang PostgreSQL** mà không mất dữ liệu).*

### Lệnh quản lý nhanh trên VPS
```bash
docker compose ps        # Xem trạng thái các container
docker compose logs -f   # Xem log chạy thực tế
docker compose down      # Dừng và gỡ container (giữ nguyên dữ liệu volume)
```

---

## 9. Kiểm thử & Đóng gói Production

### Backend (`./backend`)
```bash
npm run lint       # Kiểm tra quy tắc mã nguồn bằng oxlint
npm test           # Chạy 15 Unit & Integration tests (Vitest)
npm run test:e2e   # Chạy kiểm thử HTTP bảo mật E2E (Supertest)
npm run build      # Biên dịch TypeScript sang thư mục dist/
npm run start:prod # Chạy bản production từ dist/main.js
```

### Frontend (`./frontend`)
```bash
npm run build      # Kiểm tra kiểu TypeScript (tsc -b) và đóng gói Vite sang dist/
npm run preview    # Xem thử bản đóng gói production
```
