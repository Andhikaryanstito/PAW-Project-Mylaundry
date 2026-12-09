# Tugas Praktikum 12 — Implementasi dan Pengujian Keamanan Aplikasi

- **Nama**: Andhika Ryan Stito
- **NIM**: 20240140263
- **Kelas**: PAW TI503P — Kelas D (Individu)
- **Project**: MyLaundry POS (`PAW-Project-MyLaundry`)
- **Stack**: Node.js, Express.js, EJS, PostgreSQL (`pg`), Helmet (CSP), `express-rate-limit`, Vitest + Supertest

---

## Ringkasan Audit & Perbaikan Keamanan

Seluruh pengujian dan perbaikan keamanan dilakukan langsung pada fitur dan halaman yang sudah tersedia di project **MyLaundry POS** (`/` Dashboard Kasir, Modal `+ Tambah Layanan Baru`, Tab `Pelanggan (CRM)`, Pencarian Katalog Layanan PostgreSQL, Tab `Sarah AI`, serta halaman `/login`).

| Aspek Keamanan | Temuan Sebelum Perbaikan | Perbaikan yang Diimplementasikan | Status Akhir |
| :--- | :--- | :--- | :--- |
| **Validasi Input Server-Side** | Validasi harga belum memiliki batas maksimum (`10000000000000` memicu error 500 PostgreSQL), `parseInt` meloloskan string campur (`"8000abc"`), dan `:id` belum divalidasi. | Membuat middleware khusus `middlewares/validator.js` (`parseStrictInteger`, batas `Rp 100 - Rp 10.000.000`, validasi `:id`, kategori, dan panjang teks) lalu memasangnya di `routes/apiRoutes.js` & `routes/webRoutes.js`. | **AMAN** |
| **Sanitasi Input** | Spasi berlebih di awal/akhir dan markup HTML (`<b>tes</b>`) masih tersimpan mentah ke database PostgreSQL. | Membuat middleware `middlewares/sanitizer.js` (`sanitizeText`, `sanitizeEmail`, `sanitizeBody`) untuk trim, normalisasi spasi ganda, dan menghapus tag HTML/script sebelum validasi dan penyimpanan DB. | **AMAN** |
| **HTML Escaping** | Perlu pembuktian langsung perbedaan `<%= %>` vs `<%- %>` pada template EJS halaman aplikasi (`/login`). | Memastikan seluruh output EJS di `views/login.ejs` dan `views/index.ejs` menggunakan auto-escape `<%= %>` serta `safeJson()` untuk inline JSON. | **AMAN** |
| **SQL Injection** | Endpoint pencarian produk (`/api/produk?q=`) belum terhubung ke query SQL, dan pencarian pelanggan masih memakai filter array in-memory. | Menambahkan `ProductModel.search()` & `CustomerModel.searchFromDb()` menggunakan PostgreSQL **Parameterized Query (`ILIKE $1`)**, validasi `:id`, dan kolom pencarian langsung di tabel Katalog Layanan. | **AMAN** |
| **XSS & CSP** | Beberapa `innerHTML` di `views/index.ejs` (CRM, autocomplete, toast, error drawer AI) belum di-escape, JSON inline belum aman dari `</script>`, cookie sesi belum `HttpOnly`, dan belum ada header CSP. | Memasang helper `escapeHtml()` di seluruh DOM rendering, `safeJson()` untuk inline JSON, XSS guardrail di `middlewares/validateChatInput.js`, header **CSP** via `helmet` di `app.js`, dan flag `HttpOnly` pada cookie sesi. | **AMAN** |
| **Rate Limiting (Bonus)** | Belum ada pembatasan request DoS & brute-force login; saat uji pertama ditemukan bug `skipSuccessfulRequests` menganggap respons error login HTTP 200 sebagai sukses. | Memasang `express-rate-limit` di `middlewares/rateLimiter.js` (`globalLimiter`, `loginLimiter` dengan `requestWasSuccessful: (req, res) => res.statusCode === 302`, dan `chatLimiter`). | **AMAN** |

---

## 1. Pengujian Validasi Input Server-Side

### Skenario & Payload Pengujian
Pengujian dilakukan langsung pada modal **`+ Tambah Layanan Baru`** (`POST /api/produk`) dan melalui automated integration test `tests/integration/security.test.js` untuk memastikan validasi tetap berjalan di sisi server meskipun validasi HTML frontend (`required`, `min`, `step`) dilewati:
1. **Angka sangat besar (lolos `step="500"` frontend)**: `nama: "Cuci Sultan Express"`, `harga: 10000000000000`, `estimasi_jam: 24`
2. **Field kurang satu (harga dikosongkan)**: `{ "nama": "Cuci Karpet Masjid", "kategori": "Satuan" }`
3. **Tipe data tidak sesuai**: `{ "nama": "Cuci Sepatu", "harga": "seribu rupiah", "estimasi_jam": "dua jam" }`
4. **Input kosong langsung**: `{}`

### Screenshot Pengujian
![Pengujian Validasi Input Server-Side pada Modal Tambah Layanan](./screenshots/week12-01-validasi-server-side.png)

### Hasil Pengamatan & Analisis
- **Hasil yang diperoleh**:
  - Ketika memasukkan `10000000000000` (kelipatan 500 sehingga melewati validasi browser HTML5) dan menekan **Simpan ke Database**, backend menolak request dengan **`HTTP 400 Bad Request`** dan menampilkan pesan:  
    `Validasi Server (HTTP 400): Harga layanan melebihi batas maksimum (maksimal Rp 10.000.000).`
  - Pada uji field kurang satu, tipe data salah, dan body kosong (`{}`), seluruhnya juga ditolak backend dengan **`HTTP 400`** dan **tidak tersimpan** ke tabel `products` PostgreSQL.
- **Status Keamanan**: **AMAN** (setelah perbaikan).
- **Alasan**: Sebelum perbaikan, angka yang sangat besar lolos dari `parseInt()` dan menyebabkan crash `HTTP 500` PostgreSQL (*integer out of range*). Dengan middleware `middlewares/validator.js` yang dipasang pada `routes/apiRoutes.js`, backend memvalidasi tipe data murni dan rentang nilai sebelum controller maupun query database dieksekusi.

---

## 2. Pengujian Sanitasi Input (Input Sanitization)

### Skenario & Payload Pengujian
Pengujian dilakukan langsung melalui form **`Tambah Pelanggan Baru ke Database`** (`POST /api/pelanggan`) pada Tab **Pelanggan (CRM)** dengan memasukkan data mentah:
- **Nama Lengkap** (spasi di awal & akhir): `"   Andhika Ryan Stito   "` (24 karakter)
- **Nomor WhatsApp**: `081228988764`
- **Catatan Khusus Cucian** (markup HTML): `"<b>tes</b>"` (10 karakter)

### Screenshot Perbandingan Sebelum dan Sesudah Sanitasi

**Sebelum Sanitasi (Input Mentah pada Form CRM):**
![Input Mentah Sebelum Sanitasi di Form Pelanggan](./screenshots/week12-02a-sanitasi-sebelum.png)

**Sesudah Sanitasi (Data Tersimpan dan Tampil di Tabel CRM PostgreSQL):**
![Hasil Sesudah Sanitasi pada Tabel Pelanggan](./screenshots/week12-02b-sanitasi-sesudah.png)

### Hasil Pengamatan & Analisis
- **Hasil yang diperoleh**:
  - Input `"   Andhika Ryan Stito   "` otomatis dipangkas spasi awal/akhirnya menjadi **`"Andhika Ryan Stito"`** (18 karakter) tanpa mengubah makna maupun spasi valid di tengah nama.
  - Input `"<b>tes</b>"` pada kolom catatan dibersihkan tag HTML-nya sehingga tersimpan dan tampil rapi sebagai **`"tes"`** (3 karakter).
- **Status Keamanan**: **AMAN**.
- **Alasan**: Middleware `sanitizeBody` pada `middlewares/sanitizer.js` dijalankan sebelum validator dan controller untuk menormalisasi whitespace (`trim()` + collapse spasi ganda) serta menghapus tag HTML/script berbahaya sehingga data di database PostgreSQL tetap bersih, konsisten, dan aman.

---

## 3. Pengujian HTML Escaping (`<%= %>` vs `<%- %>`)

### Payload Pengujian
```html
<b>apa gitu</b> <img src=x onerror=alert(1)>
```

### Skenario Pengujian
Pengujian dilakukan secara lokal pada halaman **`/login`** (`views/login.ejs` baris 225) yang menampilkan pesan `error` dari query string (`/login?error=<b>apa gitu</b> <img src=x onerror=alert(1)>`), dengan membandingkan output **Auto-Escape (`<%= error %>`)** dan pengujian lokal sementara **Raw HTML (`<%- error %>`)**. Setelah pengujian selesai, `views/login.ejs` langsung dikembalikan ke `<%= error %>`.

### Screenshot Perbandingan Output EJS

**1. Auto-Escape — `<%= error %>` (AMAN — Default Aplikasi):**
![Output EJS Auto-Escape pada Halaman Login](./screenshots/week12-03a-escaping-auto.png)

**2. Raw HTML — `<%- error %>` (RENTAN — Uji Lokal Sementara):**
![Output EJS Raw HTML pada Halaman Login](./screenshots/week12-03b-escaping-raw.png)

### Hasil Pengamatan & Analisis
- **Perbandingan hasil**:
  1. **Auto-Escape (`<%= error %>`)**: Tag `<b>` tidak menebalkan teks, elemen `<img>` tidak diproses oleh browser, dan **tidak ada popup JavaScript `alert(1)` yang berjalan**. Browser menampilkan seluruh payload sebagai teks mentah: `<b>apa gitu</b> <img src=x onerror=alert(1)>`.
  2. **Raw HTML (`<%- error %>`)**: Tag `<b>apa gitu</b>` diproses sehingga tulisan **`apa gitu` menjadi tebal**, elemen `<img src=x>` diproses oleh browser (tampil ikon gambar rusak dengan `404 Not Found`), dan event handler `onerror=alert(1)` **langsung mengeksekusi JavaScript `alert("1")`**.
- **Status Keamanan**: **AMAN** (kode final `views/login.ejs` dan seluruh view produksi menggunakan auto-escape `<%= %>`).
- **Alasan**: Output dari input pengguna harus selalu menggunakan auto-escape (`<%= %>`) secara default agar karakter `<`, `>`, `"`, `'` diubah menjadi HTML entity (`&lt;`, `&gt;`, dst.) sehingga browser menampilkannya sebagai teks biasa, bukan mengeksekusinya sebagai markup HTML/JavaScript.

---

## 4. Pengujian SQL Injection

### Payload Pengujian
```sql
' OR '1'='1
```

### Skenario Pengujian
Payload dimasukkan ke kolom pencarian **Katalog Layanan Laundry** (`#product-search-input`) pada halaman utama dashboard (`/`) yang memanggil `GET /api/produk?q=' OR '1'='1` dan menjalankan query pencarian langsung ke tabel `products` di PostgreSQL (`ProductModel.search`). Selain itu, diuji juga payload SQL injection pada parameter ID (`GET /api/produk/' OR '1'='1`).

### Screenshot Pengujian
![Pengujian SQL Injection pada Pencarian Produk PostgreSQL](./screenshots/week12-04-sql-injection.png)

### Hasil Pengamatan & Analisis
- **Hasil yang diperoleh**:
  - Pencarian `' OR '1'='1` menampilkan:  
    `Hasil pencarian PostgreSQL (Parameterized Query) untuk "' OR '1'='1": ditemukan 0 layanan.`  
    dan tabel menampilkan pesan kosong: `Tidak ada layanan yang cocok dengan kata kunci "' OR '1'='1"`.
  - Input tidak mengubah kondisi `WHERE` untuk membocorkan seluruh data produk.
  - Uji tambahan pada `GET /api/produk/' OR '1'='1` ditolak langsung oleh `validateProductIdParam` dengan `HTTP 400 Bad Request`.
- **Status Keamanan**: **AMAN**.
- **Alasan**: Seluruh query database di `models/productModel.js`, `models/customerModel.js`, dan `models/orderModel.js` menggunakan **Parameterized Query / Prepared Statement** driver `pg` (`WHERE nama ILIKE $1 OR ...` dengan array parameter `[pattern]`). PostgreSQL memisahkan perintah SQL dari nilai input sehingga payload `' OR '1'='1` diperlakukan murni sebagai teks pencarian biasa.

---

## 5. Pengujian XSS (Cross-Site Scripting) & Perlindungan CSP

### Payload Pengujian
```html
<script>alert('XSS dari ' + document.cookie)</script>
```

### Skenario Pengujian
Payload dimasukkan ke kolom input percakapan **Sarah AI** (`#tab-chat-input`) pada Tab **Sarah AI** di dashboard utama (`/`) lalu dikirim ke endpoint `POST /api/chat`.

### Screenshot Pengujian
![Pengujian XSS pada Fitur Chat Sarah AI](./screenshots/week12-05-xss-chat-ai.png)

### Hasil Pengamatan & Analisis
- **Hasil yang diperoleh**:
  - Di sisi frontend, bubble pesan pengguna menampilkan teks mentah `<script>alert('XSS dari ' + document.cookie)</script>` secara aman melalui helper `escapeHtml()` — **tidak ada JavaScript/popup `alert()` yang tereksekusi**.
  - Di sisi backend, middleware `middlewares/validateChatInput.js` mendeteksi pola `<script>` / `document.cookie` dan menolak permintaan dengan **`HTTP 400`** beserta balasan guardrail yang aman:  
    *"Maaf, pesan Anda mengandung kode script atau markup HTML berbahaya (potensi XSS) sehingga diblokir otomatis oleh sistem keamanan MyLaundry."*
  - Seluruh potensi DOM XSS lain di `views/index.ejs` (`appendCustomerToCrmDom`, `handleCustomerAutocomplete`, `prependOrderToTable`, `showToast`, error chat drawer, dan inline JSON `<script>`) telah diperbaiki menggunakan `escapeHtml()` dan `safeJson()`.
  - **Perlindungan tambahan (Defense-in-Depth)**:
    - Header **Content Security Policy (CSP)** aktif via `helmet` di `app.js` (`default-src 'self'`, `object-src 'none'`, `base-uri 'self'`, `frame-ancestors 'self'`, serta `X-Content-Type-Options: nosniff`).
    - Cookie sesi `mylaundry_session` telah diberi flag **`HttpOnly; SameSite=Lax`** di `controllers/authController.js` dan `controllers/apiController.js` sehingga tidak dapat dibaca melalui `document.cookie`.
- **Status Keamanan**: **AMAN** (setelah perbaikan menyeluruh).
- **Alasan**: Kombinasi escaping di frontend, XSS guardrail di backend, CSP header, dan cookie `HttpOnly` memastikan script tidak pernah dijalankan baik dari input pengguna maupun output respons AI.

---

## 6. Pengujian Tambahan — Rate Limiting Brute-Force Login (`express-rate-limit`)

### Skenario & Temuan Sebelum vs Sesudah Perbaikan
- **Sebelum perbaikan**: Saat mencoba login gagal berkali-kali pada `POST /login` dengan `skipSuccessfulRequests: true`, `ratelimit-remaining` tetap di `4` karena halaman gagal login dikembalikan dengan `HTTP 200` (dianggap sukses oleh `express-rate-limit`).
- **Sesudah perbaikan**: Ditambahkan `requestWasSuccessful: (req, res) => res.statusCode === 302` pada `loginLimiter` di `middlewares/rateLimiter.js`. Setelah 5 kali salah password (`ratelimit-remaining: 4 → 3 → 2 → 1 → 0`), percobaan ke-6 langsung diblokir dengan **`HTTP 429 Too Many Requests`**.

### Screenshot Pengujian
![Pengujian Rate Limiting Brute-Force Login](./screenshots/week12-06-rate-limit-login.png)

---

## 7. Verifikasi Automated Security Testing (Vitest + Supertest)

Seluruh skenario pengujian keamanan Week 12 juga diverifikasi secara otomatis pada `tests/integration/security.test.js` bersama seluruh suite Week 11 (`npm test`):

- **Total Test Files**: `11 passed (11)`
- **Total Tests**: `65 passed (65)` (51 test Week 11 + 14 security integration test Week 12)
