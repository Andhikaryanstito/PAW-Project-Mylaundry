# Tugas Praktikum 15 — Pengujian Menyeluruh, Monitoring Performa, dan Refactoring Aplikasi

- **Nama**: Andhika Ryan Stito
- **NIM**: 20240140263
- **Kelas**: PAW TI503P — Kelas D (Individu)
- **Tautan Repository**: https://github.com/Andhikaryanstito/PAW-Project-Mylaundry
- **Project**: MyLaundry POS (`PAW-Project-MyLaundry`)
- **Tanggal Pengujian**: 30 Desember 2026

---

## 1. Identitas Project dan Deskripsi Aplikasi

- **Nama Aplikasi**: **MyLaundry POS** (`Website Kasir MyLaundry untuk UMKM Laundry`)
- **Deskripsi Singkat**: Aplikasi web Point of Sale (POS) untuk manajemen operasional kasir UMKM laundry dengan arsitektur MVC. Aplikasi ini memfasilitasi pencatatan pesanan cucian, manajemen paket layanan dan pelanggan (CRM) berbasis PostgreSQL, asisten virtual **Sarah AI** (Google Gemini LLM) dengan backend guardrails, notifikasi & bot admin **Telegram** (Long Polling), serta pemantauan performa backend.
- **Fungsi Utama Aplikasi**:
  1. Manajemen kasir POS: input transaksi baru (`POST /api/pesanan`), kalkulasi biaya & estimasi selesai (dengan buffer cuaca), pembaruan status cucian (`PATCH /api/pesanan/:id/status`), dan pelunasan pembayaran (`PATCH /api/pesanan/:id/pembayaran`).
  2. Manajemen katalog layanan laundry (CRUD lengkap ke PostgreSQL tabel `products` serta pencarian parameterized query `?q=`).
  3. Manajemen pelanggan CRM (`customers`) dan pratinjau nota digital WhatsApp (`wa.me`).
  4. Asisten AI **Sarah AI** (`POST /api/chat`) untuk menjawab pertanyaan layanan, antrean, dan draf pesan WhatsApp dengan validasi guardrails.
  5. Integrasi Telegram Bot admin untuk notifikasi transaksi baru otomatis dan command monitoring (`/start`, `/antrean`, `/layanan`, `/cek`).
  6. Monitoring kesehatan server & performa (`GET /health`, `GET /ready`, `GET /api/metrics`, header `X-Request-Id`, dan log JSON terstruktur).
- **Teknologi yang Digunakan**:
  - Backend & Template: Node.js, Express `^5.3.0`, EJS `^7.0.2`
  - Database: PostgreSQL (`pg ^8.23.1`)
  - AI & Bot: `@google/genai`, `@google/generative-ai`, `node-telegram-bot-api ^2.5.0`
  - Keamanan & Config: `helmet ^8.3.0`, `express-rate-limit ^8.7.5`, `dotenv ^18.0.10`
  - Pengujian: `vitest ^5.1.2`, `supertest ^7.3.2`, `@vitest/coverage-v8 ^5.1.2`

### Screenshot Tampilan Aplikasi
![Tampilan Aplikasi MyLaundry POS](./screenshots/week13-01-input-normal.png)

---

## 2. Hasil Review Kode Bersama Asisten

Review dilakukan terhadap struktur folder MVC, file konfigurasi, controller API, validator, dan middleware logging pada repository `PAW-Project-MyLaundry`:

| Area Review | Lokasi File | Temuan Masalah | Rekomendasi Perbaikan |
| :--- | :--- | :--- | :--- |
| **Konfigurasi & Environment Variable** | `config/database.js`, `controllers/apiController.js` | Password database memiliki fallback hardcoded `'admin123'` di kode sumber dan `ApiController.getStatus()` membaca `process.env.DB_NAME` langsung di luar layer `config/`. | Pusatkan `dbConfig` di `config/database.js`, hapus hardcoded password `'admin123'` di source code, dan baca nama database melalui `db.dbConfig.database`. |
| **Duplikasi Kode & Validasi Error Handling** | `controllers/apiController.js`, `middlewares/validator.js`, `routes/apiRoutes.js` | Logika validasi & normalisasi nomor WA pelanggan ditulis ulang di `createPelanggan` dan `updatePelanggan`; selain itu `updateStatus` (`PATCH /api/pesanan/:id/status`) belum memiliki `try/catch` serta belum menolak status kosong/spasi atau status di luar daftar valid. | Ekstrak helper `normalizeCustomerPayload()`, tambahkan middleware `validateOrderStatus` di `validator.js`, pasang pada route, dan bungkus `updateStatus`/`updatePelanggan`/`deletePelanggan` dengan `try/catch`. |
| **Logging & Monitoring Performa** | `middlewares/logger.js`, `app.js`, `routes/apiRoutes.js` | Logger sebelumnya hanya mencetak teks console biasa tanpa `X-Request-Id`, tanpa log JSON terstruktur, serta belum ada endpoint `/health`, `/ready`, dan `/api/metrics` untuk memantau `p50`/`p95`/`p99`. | Tambahkan `MetricsService` (`services/metrics.service.js`), upgrade `logger.js` untuk menyematkan header `X-Request-Id` & log JSON aman (tanpa data sensitif), dan sediakan endpoint `/health`, `/ready`, serta `/api/metrics`. |

---

## 3. Minimal Dua Sesi Refactoring

### Refactoring Pertama — Pemusatan Konfigurasi DB, Penghapusan Duplikasi Pelanggan, & Perbaikan Validasi/Error Handling

**Masalah & Alasan Perubahan:**
1. `config/database.js` masih menyimpan fallback password hardcoded `'admin123'` sehingga berisiko saat repository dipublikasikan, dan `apiController.js` membaca `process.env.DB_NAME` secara langsung.
2. `createPelanggan` dan `updatePelanggan` menduplikasi logika validasi nama serta normalisasi nomor telepon `62 -> 0`, sementara `updateStatus` belum memvalidasi nilai status yang diizinkan (termasuk input spasi saja) dan tidak memiliki `try/catch`.

**Sebelum (`config/database.js` & `controllers/apiController.js`):**
```js
// config/database.js (sebelum)
const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT, 10) || 5432,
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'admin123',
  database: process.env.DB_NAME || 'mylaundry',
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
});

// controllers/apiController.js -> updateStatus (sebelum)
static async updateStatus(req, res) {
  const { id } = req.params;
  const { status } = req.body;
  if (!status) {
    return res.status(400).json({ status: 'error', message: 'Status baru wajib disertakan.' });
  }
  const updated = await OrderModel.updateStatus(id, status);
  ...
}
```

**Sesudah (`config/database.js`, `middlewares/validator.js`, & `controllers/apiController.js`):**
```js
// config/database.js (sesudah)
const dbConfig = {
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT, 10) || 5432,
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'mylaundry'
};
const pool = new Pool({ ...dbConfig, max: 10, idleTimeoutMillis: 30000, connectionTimeoutMillis: 5000 });

// controllers/apiController.js (sesudah — DRY normalizeCustomerPayload + try/catch + validasi status)
function normalizeCustomerPayload(body = {}) {
  const { note, address } = body;
  const rawName = String(body.name || body.nama || '').trim();
  const rawPhone = String(body.phone || body.telepon || body.no_hp || body.wa || '').trim();
  if (!rawName || rawName.length < 2) {
    return { error: 'Nama pelanggan wajib diisi (minimal 2 karakter).' };
  }
  const cleanPhone = rawPhone.replace(/[^0-9]/g, '');
  if (!cleanPhone || cleanPhone.length < 10 || cleanPhone.length > 15) {
    return { error: 'Nomor WhatsApp tidak valid. Masukkan 10-15 digit angka (contoh: 081234567890).' };
  }
  const formattedPhone = cleanPhone.startsWith('62')
    ? '0' + cleanPhone.slice(2)
    : (cleanPhone.startsWith('0') ? cleanPhone : '0' + cleanPhone);
  return { error: null, data: { name: rawName, phone: formattedPhone, note: String(note || address || '-').trim() } };
}
```
Selain itu ditambahkan `validateOrderStatus` pada `middlewares/validator.js` (dipasang pada `PATCH /api/pesanan/:id/status` di `routes/apiRoutes.js`) dan `try/catch` pada `updateStatus`, `updatePelanggan`, dan `deletePelanggan`.

**Hasil Perubahan:** Konfigurasi DB terpusat tanpa password hardcoded, duplikasi validasi pelanggan hilang, dan input status kosong/spasi (`"   "`) atau status tidak dikenal kini ditolak konsisten dengan status HTTP `400`.

---

### Refactoring Kedua — Implementasi Structured Request Logging (`X-Request-Id`), `MetricsService`, dan Endpoint Monitoring

**Masalah & Alasan Perubahan:**
`middlewares/logger.js` sebelumnya hanya mencetak log string console biasa tanpa `X-Request-Id`, tidak mencatat metrik latensi (`p50`, `p95`, `p99`), dan belum tersedia endpoint `/health`, `/ready`, serta `/api/metrics` untuk memantau kesiapan aplikasi dan database.

**Sebelum (`middlewares/logger.js`):**
```js
function requestLogger(req, res, next) {
  const startTime = Date.now();
  ...
  res.on('finish', () => {
    const duration = Date.now() - startTime;
    console.log(`[${timestamp}] ${method} ${url} Status: ${statusCode} (${duration}ms)`);
  });
  next();
}
```

**Sesudah (`middlewares/logger.js` + `services/metrics.service.js` + `app.js`):**
```js
function requestLogger(req, res, next) {
  const startNs = process.hrtime.bigint();
  const requestId = resolveRequestId(req);

  req.requestId = requestId;
  res.setHeader('X-Request-Id', requestId);

  res.on('finish', () => {
    const durationMs = Math.round(Number(process.hrtime.bigint() - startNs) / 1e6 * 100) / 100;
    const statusCode = res.statusCode;

    MetricsService.recordRequest(statusCode, durationMs);

    const logEntry = {
      timestamp: new Date().toISOString(),
      request_id: requestId,
      method: req.method,
      path: getSafeLogPath(req),
      status: statusCode,
      response_time_ms: durationMs
    };

    console.log(JSON.stringify(logEntry));
  });

  next();
}
```

**Hasil Perubahan:** Setiap HTTP response kini membawa header `X-Request-Id`, log terminal tercetak dalam format JSON terstruktur tanpa query/body sensitif, serta tersedia endpoint `GET /health`, `GET /ready` (uji koneksi PostgreSQL), dan `GET /api/metrics`.

---

## 4. Hasil Pengujian Ulang Setelah Refactoring

Setelah kedua sesi refactoring dan penambahan fitur monitoring selesai, seluruh pengujian otomatis dijalankan ulang menggunakan Vitest (`npm test`):
- **Cakupan Fitur yang Diuji Kembali**:
  - Autentikasi & sesi login kasir (`tests/integration/auth.test.js`, `tests/unit/controllers/authController.test.js`)
  - CRUD produk PostgreSQL & endpoint `/api/status` (`tests/integration/products.test.js`, `tests/unit/controllers/apiController.test.js`)
  - AI Assistant Sarah AI & guardrails (`tests/integration/chat.test.js`, `tests/unit/services/gemini.service.test.js`, `tests/unit/controllers/chat.controller.test.js`)
  - Keamanan input validasi, sanitasi XSS, SQL Injection, CSP, & HttpOnly cookie (`tests/integration/security.test.js`)
  - Telegram Bot service & pembatasan akses admin (`tests/unit/services/telegram.service.test.js`)
  - Monitoring `/health`, `/ready`, `/api/metrics`, `X-Request-Id`, serta validasi status kosong (`tests/integration/monitoring.test.js`)
- **Status Pengujian**: **Berhasil 100% tanpa error** — **13 file test lulus (`13 passed`) dengan total 79 skenario test lulus (`79 passed`)**.

---

## 5. Hasil End-to-End Testing (E2E)

Pengujian End-to-End dilakukan langsung terhadap server Express (`app.js`) dan database PostgreSQL (`mylaundry`) yang berjalan nyata melalui HTTP request (tanpa perekaman video terpisah sesuai arahan asisten praktikum):

| Skenario Pengujian | Request / Aksi | Hasil yang Diterima | Status |
| :--- | :--- | :--- | :---: |
| **Kesehatan Server (`GET /health`)** | `GET /health` | HTTP `200 OK`, menyertakan header `X-Request-Id` dan `status: "ok"`. | Lulus |
| **Kesiapan Database (`GET /ready`)** | `GET /ready` | HTTP `200 OK`, `database.engine: "PostgreSQL"`, `name: "mylaundry"`, `status: "connected"`. | Lulus |
| **Skenario Gagal — Login Salah** | `POST /login` (`username=sarah`, `password=salah`) | HTTP `200 OK` kembali ke `/login` dengan pesan error ter-escape (`Kata sandi (password) yang Anda masukkan salah.`). | Lulus |
| **Skenario Berhasil — Login & Akses Dashboard** | `POST /login` (`username=sarah`, `password=password`) -> `GET /` | HTTP `302 Found` ke `/` disertai cookie sesi `HttpOnly` (`mylaundry_session`), lalu `GET /` mengembalikan `200 OK`. | Lulus |
| **Skenario Berhasil — Data Antrean PostgreSQL** | `GET /api/antrean` | HTTP `200 OK`, mengembalikan `28` data antrean aktif dari database PostgreSQL. | Lulus |
| **Skenario Gagal — Validasi Chat Kosong/Spasi** | `POST /api/chat` (`{"message": "   "}`) | HTTP `400 Bad Request` (`"Pesan pertanyaan tidak boleh kosong atau hanya berupa spasi."`). | Lulus |
| **Skenario Gagal — Validasi Status Kosong/Spasi** | `PATCH /api/pesanan/ORD-999/status` (`{"status": "   "}`) | HTTP `400 Bad Request` (`"Status baru wajib diisi dan tidak boleh kosong atau hanya spasi."`). | Lulus |
| **Monitoring Metrik (`GET /api/metrics`)** | `GET /api/metrics` | HTTP `200 OK`, menampilkan `totalRequests`, `error4xx`, `error5xx`, persentil latensi, dan `memoryUsage`. | Lulus |

---

## 6. Konfigurasi dan Hasil Load Testing

Pengujian beban dijalankan menggunakan script Node.js buatan sendiri (`scripts/loadTest.js` / `npm run loadtest`) terhadap server aplikasi Express yang berjalan nyata di `http://localhost:3000`.

- **Target URL**: `http://localhost:3000`
- **Jumlah Request**: `200` request per endpoint
- **Concurrency**: `20` worker paralel
- **Endpoint yang Diuji**: `GET /health` dan `GET /`

### Tabel Hasil Load Testing (`/health` dan `/`)
| Endpoint | p50 | p95 | p99 | RPS | HTTP Status |
| :--- | ---: | ---: | ---: | ---: | :--- |
| `/health` | 42.35 ms | 140.79 ms | 155.68 ms | 288.86 | 200: 200 |
| `/` | 21.1 ms | 28.23 ms | 29.17 ms | 871.6 | 302: 200 |

*(Catatan: endpoint `/` mengembalikan status `302` karena diproteksi middleware autentikasi `requireAuth` yang mengarahkan request tanpa cookie sesi ke `/login`).*

### Snapshot `GET /api/metrics` Pasca Load Test (`/health` & `/`)
- `totalRequests`: `400`
- `error4xx`: `0`
- `error5xx`: `0`
- `latencyMs` (durasi pemrosesan internal server): `p50: 0.63 ms`, `p95: 1.89 ms`, `p99: 3.02 ms`, `avg: 0.83 ms`
- `memoryUsage`: `rssMb: 79.75 MB`, `heapUsedMb: 14.69 MB`, `heapTotalMb: 30.09 MB`

---

## 7. Analisis Log, Error, dan Kendala

### Rekapitulasi Status HTTP Load Testing (`/health` dan `/`)
| Status | Jumlah | Keterangan |
| :--- | :---: | :--- |
| `200 OK` | 200 | Request ke `/health` berhasil seluruhnya. |
| `302 Found` | 200 | Request ke `/` tanpa cookie login dialihkan ke `/login` oleh `requireAuth`. |
| `4xx` | 0 | Tidak ada client error pada pengujian `/health` dan `/`. |
| `5xx` | 0 | Tidak ada server error (`error5xx: 0`). |
| `Timeout` | 0 | Tidak ada request yang melewati batas waktu (10 detik). |

### Analisis & Kendala yang Ditemukan
1. **Pengujian Berjalan Tanpa Error:** Dari total `400` request (`200` ke `/health` dan `200` ke `/`), tercatat `0` error `4xx`, `0` error `5xx`, dan `0` timeout/network error.
2. **Proteksi Rate Limiter pada Prefix `/api/*`:** Endpoint `/api/*` dilengkapi `globalLimiter` (`middlewares/rateLimiter.js`, batas `200` request per 15 menit per IP), sedangkan endpoint monitoring infrastruktur di root (`/health`, `/ready`) tidak terkena rate limit sehingga aman untuk health-check dan load testing berulang.
3. **Stabilitas Server:** Tidak ditemukan crash proses maupun kebocoran memori selama 400 request konkuren dijalankan (`heapUsed` stabil di `~14.69 MB`).

---

## 8. Implementasi JSDoc

Dokumentasi JSDoc ditambahkan pada fungsi-fungsi inti di layer service, middleware, controller, dan script pengujian, antara lain:
- `services/metrics.service.js`: `recordRequest()`, `computePercentile()`, `getSummary()`, `reset()`
- `middlewares/logger.js`: `resolveRequestId()`, `getSafeLogPath()`, `requestLogger()`
- `middlewares/validator.js`: `validateOrderStatus()`
- `controllers/apiController.js`: `normalizeCustomerPayload()`, `getHealth()`, `getReady()`, `getMetrics()`, `getStatus()`, `updateStatus()`
- `scripts/loadTest.js`: `parseCliArgs()`, `calcPercentile()`, `runEndpointLoadTest()`, `main()`

**Contoh Implementasi JSDoc (`services/metrics.service.js`):**
```js
  /**
   * Menghitung nilai persentil latensi (p50, p95, p99) dari sampel durasi.
   * @param {number[]} sortedValues - Array angka yang sudah diurutkan menaik.
   * @param {number} percentile - Persentil target (0 - 100).
   * @returns {number} Nilai persentil dibulatkan 2 angka desimal.
   */
  static computePercentile(sortedValues, percentile) {
    if (!sortedValues || sortedValues.length === 0) {
      return 0;
    }
    const index = Math.ceil((percentile / 100) * sortedValues.length) - 1;
    const bounded = Math.max(0, Math.min(index, sortedValues.length - 1));
    return Math.round(sortedValues[bounded] * 100) / 100;
  }
```

---

## 9. Ringkasan Perubahan `README.md` dan Dokumentasi Aplikasi

File `README.md` diperbarui secara menyeluruh dari dokumentasi lama versi Week 8 agar mencerminkan kondisi aktual aplikasi hingga Week 15:
1. **Ringkasan Fitur Lengkap**: Menambahkan deskripsi fitur transaksi kasir POS, Sarah AI (Google Gemini + guardrails), Keamanan (`helmet`, `express-rate-limit`, sanitasi/validasi), Telegram Bot Admin (Long Polling), serta Performance Monitoring & Load Testing.
2. **Teknologi & Dependency Aktual**: Menyelaraskan daftar library sesuai `package.json` (`@google/genai`, `node-telegram-bot-api`, `helmet`, `express-rate-limit`, `vitest`, `supertest`, `pg`).
3. **Struktur Folder Terbaru**: Menambahkan dokumentasi folder `bot/`, `scripts/`, `services/`, dan `tests/` yang sebelumnya belum tercantum.
4. **Konfigurasi Environment & Endpoint**: Menambahkan panduan variabel `.env` lengkap (DB, Gemini, Telegram) serta tabel endpoint baru (`/health`, `/ready`, `/api/metrics`, `/api/pesanan`, `/api/chat`).
5. **Panduan Pengujian & Load Testing**: Menambahkan perintah `npm test`, `npm run test:unit`, `npm run test:integration`, `npm run test:coverage`, dan `npm run loadtest` (`node scripts/loadTest.js`).
