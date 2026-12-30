# MyLaundry POS — Aplikasi Web Kasir UMKM Laundry

> **Project Berkelanjutan Mata Kuliah Pengembangan Aplikasi Web (PPAW — Week 7 s.d. Week 15)**  
> Aplikasi Point of Sale (POS) kasir laundry berbasis Node.js, Express, EJS, dan PostgreSQL yang dilengkapi REST API CRUD, AI Assistant (Google Gemini), Security Hardening, Telegram Bot Admin, Performance Monitoring, dan Load Testing.

**Identitas Mahasiswa:**
- **Nama:** Andhika Ryan Stito
- **NIM:** 20240140263
- **Kelas:** PPAW - TI503P (Kelas D - Individu)
- **Repository:** [Andhikaryanstito/PAW-Project-Mylaundry](https://github.com/Andhikaryanstito/PAW-Project-Mylaundry)

---

## ✨ Fitur Utama Aplikasi

1. **Manajemen Kasir & Antrean Cucian (POS Web):**
   - Pencatatan pesanan laundry baru (`POST /api/pesanan`), kalkulasi total harga otomatis, estimasi waktu selesai, serta pembaruan status pengerjaan (`Diproses`, `Siap Diambil`, `Selesai`, `Diambil`, `Menumpuk`) dan pembayaran (`Tunai`, `QRIS`).
   - Manajemen data pelanggan (CRM) serta nota digital dengan tautan WhatsApp (`wa.me`).
2. **CRUD Layanan Laundry Terhubung PostgreSQL:**
   - Operasi penuh `GET`, `POST`, `PUT`, `DELETE` pada `/api/produk` dan pencarian aman dengan parameterized query (`?q=`).
3. **AI Assistant "Sarah AI" (Google Gemini API):**
   - Endpoint `POST /api/chat` untuk tanya-jawab konteks toko (paket layanan, harga, antrean cucian, dan draf pesan WhatsApp pelanggan).
   - Dilengkapi backend guardrails: validasi input kosong/spasi, batas panjang pesan, anti-XSS, anti-prompt injection, penolakan topik di luar domain laundry, serta error handling terstruktur (`429` / `503`).
4. **Integrasi Telegram Bot Admin (Long Polling):**
   - Notifikasi otomatis ke Telegram admin saat pesanan baru dibuat atau status cucian diubah (aman dengan `try/catch` sehingga transaksi web tetap berjalan jika Telegram gagal).
   - Command interaktif admin (`/start`, `/antrean`, `/layanan`, `/cek <id>`, `/help`) yang dibatasi khusus `TELEGRAM_CHAT_ID` admin terdaftar dan berbagi model data secara DRY.
5. **Keamanan Aplikasi (Security Hardening):**
   - Security headers & CSP via `helmet`, proteksi brute-force & spam via `express-rate-limit`, sanitasi input HTML/XSS, validasi ketat server-side, dan cookie sesi `HttpOnly`.
6. **Performance Monitoring, Structured Logging & Load Testing:**
   - Middleware logger dengan `X-Request-Id`, `response_time_ms`, log JSON terstruktur (tanpa data sensitif), dan perekaman metrik (`p50`, `p95`, `p99`, total request, error `5xx`, memory usage).
   - Endpoint `GET /health`, `GET /ready`, dan `GET /api/metrics`, serta script load testing di `scripts/loadTest.js`.

---

## 🛠️ Teknologi & Dependency

- **Runtime & Framework:** Node.js, Express `^5.3.0`, EJS `^7.0.2`
- **Database:** PostgreSQL (`pg ^8.23.1`)
- **AI & Bot Integration:** `@google/genai`, `@google/generative-ai`, `node-telegram-bot-api ^2.5.0`
- **Security & Config:** `helmet ^8.3.0`, `express-rate-limit ^8.7.5`, `dotenv ^18.0.10`
- **Testing & Coverage:** `vitest ^5.1.2`, `supertest ^7.3.2`, `@vitest/coverage-v8 ^5.1.2`

---

## 📂 Struktur Folder Project

```text
PAW-Project-MyLaundry/
├── bot/
│   ├── handlers/
│   │   ├── adminGuard.js         # Pembatasan akses command khusus Admin Telegram
│   │   ├── antrean.handler.js    # Handler /antrean, /pesanan, /omzet, dan /cek
│   │   ├── layanan.handler.js    # Handler /layanan dan /produk
│   │   └── start.handler.js      # Handler /start, /help, dan reply keyboard
│   └── bot.js                    # Registrasi handler & inisiasi Long Polling
├── config/
│   ├── appConfig.js              # Konfigurasi aplikasi, port, dan profil toko
│   ├── database.js               # Konfigurasi & connection pool PostgreSQL (dbConfig, query)
│   ├── gemini.js                 # Konfigurasi Google Gemini API & model aktif
│   └── telegram.js               # Konfigurasi bot Telegram & validasi Admin Chat ID
├── controllers/
│   ├── apiController.js          # REST API CRUD, transaksi kasir, /health, /ready, /api/metrics
│   ├── authController.js         # Autentikasi login & logout kasir
│   ├── chat.controller.js        # Controller endpoint AI Assistant (/api/chat)
│   └── pageController.js         # Controller render halaman EJS (/ , /api-docs)
├── middlewares/
│   ├── auth.js                   # Proteksi sesi login kasir (requireAuth, guestOnly)
│   ├── logger.js                 # Structured JSON logger, X-Request-Id, dan recorder metrik
│   ├── rateLimiter.js            # Rate limiter global, login, dan AI chat
│   ├── sanitizer.js              # Sanitasi input teks terhadap karakter berbahaya
│   ├── validateChatInput.js      # Validasi input & guardrails AI Assistant
│   └── validator.js              # Validasi server-side produk, pesanan, pelanggan, login
├── models/
│   ├── customerModel.js          # Model database pelanggan
│   ├── orderModel.js             # Model pesanan, statistik antrean, & cache fallback
│   ├── productModel.js           # Model layanan laundry (parameterized SQL queries)
│   └── userModel.js              # Model akun kasir & profil pengguna
├── public/                       # Aset frontend statis (CSS/JS client-side)
├── routes/
│   ├── apiRoutes.js              # Routing /api/*
│   ├── chat.routes.js            # Routing /api/chat & /api/chat/status
│   └── webRoutes.js              # Routing halaman web (/login, /, /api-docs)
├── scripts/
│   └── loadTest.js               # Script load testing HTTP (p50, p95, p99, RPS)
├── services/
│   ├── gemini.service.js         # Komunikasi Gemini API, context builder, & fallback
│   ├── metrics.service.js        # Kalkulasi metrik performa p50/p95/p99 & memory usage
│   └── telegram.service.js       # Service DRY notifikasi & formatter data Telegram
├── tests/
│   ├── integration/              # Integration tests (auth, chat, products, security, monitoring)
│   ├── unit/                     # Unit tests (controllers, services, middlewares, utils)
│   └── setup/test-setup.js       # Setup environment pengujian Vitest
├── utils/
│   └── formatter.js              # Helper format Rupiah, tanggal lokal, nomor WA, & estimasi
├── views/                        # Template EJS (index.ejs, login.ejs, apiDocs.ejs, partials/)
├── .env.example                  # Template variabel environment (tanpa kredensial rahasia)
├── app.js                        # Entry point Express, middleware, routing, & startBot()
├── database.sql                  # Skema tabel & seed data PostgreSQL
├── package.json                  # Daftar dependency dan npm scripts
└── vitest.config.js              # Konfigurasi Vitest
```

---

## ⚙️ Persyaratan Instalasi & Konfigurasi Environment

### 1. Prasyarat
- **Node.js** v18+ (disarankan v20+ / v24)
- **PostgreSQL** aktif (port default `5432`)
- Akun **Google AI Studio** (untuk `GEMINI_API_KEY`) dan bot **Telegram** dari `@BotFather` (opsional jika hanya menguji web tanpa bot)

### 2. Setup Database
Buat database `mylaundry` di PostgreSQL lalu jalankan skrip `database.sql`:
```sql
CREATE DATABASE mylaundry;
```

### 3. Konfigurasi `.env`
Salin `.env.example` menjadi `.env` dan isi nilai sesuai lingkungan lokal kamu (file `.env` diabaikan oleh `.gitignore`):
```ini
PORT=3000

DB_HOST=localhost
DB_PORT=5432
DB_USER=postgres
DB_PASSWORD=your_password
DB_NAME=mylaundry

# Konfigurasi Google Gemini AI
GEMINI_API_KEY=your_gemini_api_key_here
GEMINI_MODEL=gemini-3.5-flash-lite

# Konfigurasi Telegram Bot
TELEGRAM_BOT_TOKEN=your_telegram_bot_token_here
TELEGRAM_CHAT_ID=your_telegram_chat_id_here
```

---

## 🚀 Cara Instalasi & Menjalankan Aplikasi

```powershell
# 1. Masuk ke folder project
cd "D:\SEMESTER 5\PAW\pertemuan8\PAW-Project-MyLaundry"

# 2. Install seluruh dependency
npm install

# 3. Jalankan server web + Telegram Bot (Long Polling)
npm start

# atau mode auto-reload saat development:
npm run dev
```

Setelah server berjalan di `http://localhost:3000`:
- **Halaman Login Kasir:** `http://localhost:3000/login` *(Demo: username `sarah` / password `password`, atau `admin` / `admin`)*
- **Dashboard Kasir POS:** `http://localhost:3000/` *(membutuhkan login)*
- **Interactive API Console:** `http://localhost:3000/api-docs`

---

## 📡 Daftar Endpoint Utama

### A. Monitoring & Health Check
| Method | Endpoint | Deskripsi |
| :---: | :--- | :--- |
| `GET` | `/health` | Liveness check proses server (`200 ok`) |
| `GET` | `/ready` | Readiness check koneksi database PostgreSQL (`200` / `503`) |
| `GET` | `/api/metrics` | Ringkasan metrik performa (`p50`, `p95`, `p99`, `totalRequests`, `error5xx`, `memoryUsage`) |
| `GET` | `/api/status` | Informasi status server, database, dan profil toko |

### B. Layanan, Transaksi Kasir & Pelanggan
| Method | Endpoint | Deskripsi |
| :---: | :--- | :--- |
| `GET` | `/api/produk` | Mengambil seluruh layanan laundry (mendukung `?q=kata_kunci`) |
| `GET` | `/api/produk/:id` | Detail satu layanan laundry |
| `POST` | `/api/produk` | Menambah layanan baru (validasi & sanitasi server-side) |
| `PUT` | `/api/produk/:id` | Memperbarui data layanan |
| `DELETE` | `/api/produk/:id` | Menghapus layanan |
| `GET` | `/api/antrean` | Daftar antrean cucian dan ringkasan statistik |
| `POST` | `/api/pesanan` | Membuat transaksi pesanan baru (+ notifikasi otomatis ke Telegram Admin) |
| `PATCH` | `/api/pesanan/:id/status` | Mengubah status cucian (`Diproses`, `Siap Diambil`, `Selesai`, `Diambil`, `Menumpuk`) |
| `PATCH` | `/api/pesanan/:id/pembayaran` | Mengubah status & metode pembayaran (`Lunas` / `Belum Lunas`, `Tunai` / `QRIS`) |
| `GET` / `POST` / `PUT` / `DELETE` | `/api/pelanggan` | Manajemen data pelanggan |

### C. AI Assistant (Google Gemini)
| Method | Endpoint | Deskripsi | Contoh Pengujian Postman |
| :---: | :--- | :--- | :--- |
| `POST` | `/api/chat` | Kirim pertanyaan ke Sarah AI | • Valid konteks: `{ "message": "Paket cuci apa saja yang tersedia dan berapa harganya?" }`<br>• Di luar konteks: `{ "message": "Tolong buatkan resep nasi goreng" }`<br>• Input kosong/spasi (`400`): `{ "message": "   " }` atau `{}` |
| `GET` | `/api/chat/status` | Cek status konfigurasi model Gemini AI | Mengembalikan status kesiapan dan nama model aktif |

---

## 🧪 Pengujian Aplikasi & Load Testing

### 1. Unit & Integration Tests (Vitest)
```powershell
# Jalankan seluruh unit & integration tests
npm test

# Jalankan per kategori atau dengan coverage
npm run test:unit
npm run test:integration
npm run test:coverage
```

### 2. Load Testing (Uji Beban HTTP)
Pastikan server sudah berjalan (`npm start`), lalu jalankan pada terminal terpisah:
```powershell
# Pengujian default (200 request, concurrency 20 ke /health dan /)
npm run loadtest

# Atau dengan parameter kustom:
node scripts/loadTest.js --url=http://localhost:3000 --requests=200 --concurrency=20 --endpoints=/health,/login,/api/status
```
Script akan menampilkan tabel hasil berisi `p50`, `p95`, `p99`, `RPS`, dan rekap status HTTP (`2xx`, `3xx`, `4xx`, `5xx`, timeout).
