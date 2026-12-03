# Tugas Praktikum 12 — Implementasi dan Pengujian Keamanan Aplikasi

- **Nama**: Andhika Ryan Stito
- **NIM**: 20240140263
- **Kelas**: PAW TI503P — Kelas D (Individu)
- **Project**: MyLaundry POS (`PAW-Project-MyLaundry`)
- **Stack**: Node.js, Express.js, EJS, PostgreSQL (`pg`), Helmet (CSP), `express-rate-limit`, Vitest + Supertest

---

## Ringkasan Audit & Perbaikan Keamanan

Sebelum melakukan pengujian akhir, dilakukan audit keamanan terhadap seluruh alur data pada aplikasi **MyLaundry POS** (mulai dari form frontend, routing Express, middleware, controller, model PostgreSQL, hingga rendering EJS/DOM):

| Aspek Keamanan | Temuan Sebelum Perbaikan | Perbaikan yang Diimplementasikan | Status Akhir |
| :--- | :--- | :--- | :--- |
| **Validasi Input Server-Side** | Validasi harga belum memiliki batas maksimum (`9999999999999` memicu error 500 PostgreSQL), `parseInt` meloloskan string campur (`"8000abc"`), dan `:id` belum divalidasi. | Membuat middleware khusus `middlewares/validator.js` (`parseStrictInteger`, batas `Rp 100 - Rp 10.000.000`, validasi `:id`, kategori, dan panjang teks) lalu memasangnya di `routes/apiRoutes.js` & `routes/webRoutes.js`. | **AMAN** |
| **Sanitasi Input** | Spasi berlebih dan tag HTML (`<b>tes</b>`) masih diteruskan mentah ke database. | Membuat middleware `middlewares/sanitizer.js` (`sanitizeText`, `sanitizeEmail`, `sanitizeBody`) untuk trim, normalisasi spasi ganda, dan menghapus tag HTML/script sebelum validasi dan penyimpanan DB. | **AMAN** |
| **HTML Escaping** | Perlu pembuktian langsung perbedaan `<%= %>` vs `<%- %>` secara lokal. | Menambahkan halaman uji lokal `/security-lab` (`views/securityLab.ejs`) dengan demo raw HTML khusus non-production, sementara seluruh halaman produksi memakai `<%= %>` dan `safeJson()`. | **AMAN** |
| **SQL Injection** | Endpoint pencarian produk (`/api/produk?q=`) belum terhubung ke query SQL, dan pencarian pelanggan masih memakai filter array in-memory. | Menambahkan `ProductModel.search()` & `CustomerModel.searchFromDb()` menggunakan PostgreSQL **Parameterized Query (`ILIKE $1`)**, validasi `:id`, dan kolom pencarian langsung di tabel Katalog Layanan. | **AMAN** |
| **XSS & CSP** | Beberapa `innerHTML` di `views/index.ejs` (CRM, autocomplete, toast, error drawer AI) belum di-escape, JSON inline belum aman dari `</script>`, cookie sesi belum `HttpOnly`, dan belum ada header CSP. | Memasang helper `escapeHtml()` di seluruh DOM rendering, `safeJson()` untuk inline JSON, XSS guardrail di `middlewares/validateChatInput.js`, header **CSP** via `helmet` di `app.js`, dan flag `HttpOnly` pada cookie sesi. | **AMAN** |
| **Rate Limiting (Bonus)** | Belum ada pembatasan request DoS & brute-force login; saat uji pertama ditemukan bug `skipSuccessfulRequests` menganggap respons error login HTTP 200 sebagai sukses. | Memasang `express-rate-limit` di `middlewares/rateLimiter.js` (`globalLimiter`, `loginLimiter` dengan `requestWasSuccessful: (req, res) => res.statusCode === 302`, dan `chatLimiter`). | **AMAN** |

---

## 1. Pengujian Validasi Input Server-Side

### Skenario & Payload Pengujian
Pengujian dilakukan dengan mengirim request `POST /api/produk` secara langsung ke backend (melewati atribut `required`, `min`, dan `max` pada form HTML frontend) melalui 4 skenario:
1. **Angka sangat besar**: `{ "nama": "Cuci Sultan Express", "kategori": "Kiloan", "harga": 9999999999999, "estimasi_jam": 24 }`
2. **Field kurang satu (harga kosong)**: `{ "nama": "Cuci Karpet Masjid", "kategori": "Satuan", "estimasi_jam": 48 }`
3. **Tipe data tidak sesuai**: `{ "nama": "Cuci Sepatu Kanvas", "kategori": "Treatment", "harga": "seribu rupiah", "estimasi_jam": "dua puluh jam" }`
4. **Input kosong langsung**: `{}`

### Screenshot Pengujian
![Pengujian Validasi Input Server-Side](./screenshots/week12-01-validasi-server-side.png)

### Hasil Pengamatan & Analisis
- **Hasil yang diperoleh**:
  - Skenario 1 (`harga: 9999999999999`): Ditolak backend dengan **`HTTP 400 Bad Request`** — `"Harga layanan melebihi batas maksimum (maksimal Rp 10.000.000)."`.
  - Skenario 2 (field `harga` tidak dikirim): Ditolak **`HTTP 400 Bad Request`** — `"Harga layanan wajib diisi."`.
  - Skenario 3 (`harga: "seribu rupiah"`, `estimasi_jam: "dua puluh jam"`): Ditolak **`HTTP 400 Bad Request`** dengan daftar 2 error validasi tipe angka bulat murni.
  - Skenario 4 (body kosong `{}`): Ditolak **`HTTP 400 Bad Request`** — `"Nama layanan wajib diisi minimal 2 karakter."` & `"Harga layanan wajib diisi."`.
  - Tidak ada satu pun data tidak valid yang tersimpan ke tabel `products` di PostgreSQL.
- **Status Keamanan**: **AMAN** (setelah perbaikan).
- **Alasan**: Sebelum perbaikan, nilai `9999999999999` lolos validasi `parseInt` dan menyebabkan crash `HTTP 500` PostgreSQL (*integer out of range*). Dengan middleware `middlewares/validator.js` yang dipasang di `routes/apiRoutes.js`, backend menolak seluruh data tidak valid sebelum mencapai controller maupun database, meskipun validasi HTML di frontend dilewati.

---

## 2. Pengujian Sanitasi Input (Input Sanitization)

### Skenario & Payload Pengujian
Pengujian dilakukan terhadap middleware `middlewares/sanitizer.js` (`sanitizeText` & `sanitizeBody`) dengan dua payload:
1. **Spasi di awal dan akhir**: `"   Rizki Ramadan   "` (panjang awal: 19 karakter)
2. **Simbol / markup HTML**: `"<b>tes</b>"` (panjang awal: 10 karakter)

### Screenshot Pengujian
![Pengujian Sanitasi Input Sebelum dan Sesudah](./screenshots/week12-02-sanitasi-input.png)

### Hasil Pengamatan & Analisis
- **Hasil yang diperoleh**:
  - Input `"   Rizki Ramadan   "` (19 karakter) berhasil dinormalisasi menjadi `"Rizki Ramadan"` (13 karakter) — seluruh spasi berlebih di awal dan akhir dihapus tanpa mengubah spasi valid di tengah nama.
  - Input `"<b>tes</b>"` (10 karakter) dibersihkan menjadi `"tes"` (3 karakter) — tag markup HTML `<b>` dan `</b>` dihapus, sementara konten teks valid `"tes"` tetap dipertahankan.
  - Pada endpoint `POST /api/produk` dan `POST /api/pelanggan`, `sanitizeBody` berjalan otomatis sebelum validator sehingga data yang tersimpan di PostgreSQL selalu bersih dan konsisten.
- **Status Keamanan**: **AMAN**.
- **Alasan**: Proses sanitasi menormalisasi whitespace (`trim()` + collapse spasi ganda) dan menghapus tag HTML/script berbahaya sehingga data tetap bermakna, seragam di database, dan tidak membawa markup liar ke lapisan penyimpanan maupun tampilan.

---

## 3. Pengujian HTML Escaping (`<%= %>` vs `<%- %>`)

### Payload Pengujian
```html
<b>apa gitu</b> <img src=x onerror=alert(1)>
```

### Screenshot Pengujian
![Perbandingan Output EJS Auto-Escape vs Raw HTML](./screenshots/week12-03-html-escaping.png)

### Hasil Pengamatan & Analisis
- **Perbandingan dua jenis output EJS**:
  1. **Auto-Escape — `<%= escapeInput %>` (Panel Kiri)**:
     - Tag `<b>` dan `<img>` **tidak diproses** oleh browser; seluruh payload ditampilkan apa adanya sebagai teks literal: `<b>apa gitu</b> <img src=x onerror=alert(1)>`.
     - Tidak ada elemen gambar yang dimuat dan tidak ada JavaScript yang dijalankan.
  2. **Raw HTML — `<%- escapeInput %>` (Panel Kanan — Mode Demo Lokal)**:
     - Tag `<b>apa gitu</b>` diproses oleh browser sehingga tampil **tebal (bold)**.
     - Elemen `<img src=x onerror=alert(1)>` diproses oleh browser (browser mencoba memuat `/x` yang menghasilkan `404 Not Found` dan menampilkan ikon gambar rusak), lalu event handler `onerror=alert(1)` **tereksekusi** memunculkan dialog alert `"1"`.
- **Status Keamanan**:
  - `<%= %>`: **AMAN** (digunakan sebagai standar pada seluruh tampilan produksi MyLaundry POS).
  - `<%- %>`: **RENTAN XSS** (hanya digunakan secara terbatas untuk demo lokal di `/security-lab` ketika `NODE_ENV !== 'production'` dan dicentang secara eksplisit).
- **Alasan**: Auto-escape (`<%= %>`) mengubah karakter khusus HTML (`<`, `>`, `&`, `"`, `'`) menjadi HTML entities (`&lt;`, `&gt;`, dst.) sehingga input pengguna selalu diperlakukan sebagai data teks, bukan instruksi DOM/HTML.

---

## 4. Pengujian SQL Injection

### Payload Pengujian
```sql
' OR '1'='1
```

### Skenario Pengujian
Payload dimasukkan ke kolom pencarian **Katalog Layanan Laundry** (`#product-search-input`) pada halaman utama dashboard yang memanggil `GET /api/produk?q=' OR '1'='1` dan mengeksekusi query pencarian langsung ke tabel `products` di PostgreSQL (`ProductModel.search`). Selain itu, diuji juga payload SQL injection pada parameter ID (`GET /api/produk/' OR '1'='1`).

### Screenshot Pengujian
![Pengujian SQL Injection pada Pencarian Produk PostgreSQL](./screenshots/week12-04-sql-injection.png)

### Hasil Pengamatan & Analisis
- **Hasil yang diperoleh**:
  - Pencarian `' OR '1'='1` pada tabel Katalog Layanan menampilkan:  
    `Hasil pencarian PostgreSQL (Parameterized Query) untuk "' OR '1'='1": ditemukan 0 layanan.`  
    dan tabel menampilkan pesan kosong: `Tidak ada layanan yang cocok dengan kata kunci "' OR '1'='1"`.
  - Input tidak mengubah kondisi `WHERE` untuk membocorkan seluruh isi tabel `products`.
  - Pengujian tambahan pada `GET /api/produk/' OR '1'='1` ditolak langsung oleh `validateProductIdParam` dengan `HTTP 400 Bad Request`.
- **Status Keamanan**: **AMAN**.
- **Alasan**: Seluruh query database di `models/productModel.js`, `models/customerModel.js`, dan `models/orderModel.js` menggunakan **Parameterized Query / Prepared Statement** milik driver `pg` (`WHERE nama ILIKE $1 OR ...` dengan array parameter `[pattern]`). PostgreSQL memisahkan struktur perintah SQL dari data parameter sehingga tanda kutip `'` dan klausa `OR '1'='1` diperlakukan murni sebagai teks pencarian biasa.

---

## 5. Pengujian XSS (Cross-Site Scripting) & Perlindungan CSP

### Payload Pengujian
```html
<script>alert('XSS dari ' + document.cookie)</script>
```

### Skenario Pengujian
Payload dimasukkan ke kolom input percakapan **Sarah AI** (`#tab-chat-input`) pada Tab **Sarah AI** lalu dikirim ke endpoint `POST /api/chat`.

### Screenshot Pengujian
![Pengujian XSS pada Fitur Chat Sarah AI](./screenshots/week12-05-xss-chat-ai.png)

### Hasil Pengamatan & Analisis
- **Hasil yang diperoleh**:
  - Pada sisi frontend, bubble pesan pengguna menampilkan teks mentah `<script>alert('XSS dari ' + document.cookie)</script>` secara aman menggunakan helper `escapeHtml()` — **tidak ada popup `alert()` yang tereksekusi** (`dialogs: []`).
  - Pada sisi backend, middleware `middlewares/validateChatInput.js` mendeteksi pola tag `<script>` / `document.cookie` dan memblokir permintaan dengan **`HTTP 400`** beserta balasan guardrail yang juga di-escape dengan aman:  
    *"Maaf, pesan Anda mengandung kode script atau markup HTML berbahaya (potensi XSS) sehingga diblokir otomatis oleh sistem keamanan MyLaundry."*
  - Seluruh sink DOM XSS lain yang ditemukan saat audit (`appendCustomerToCrmDom`, `handleCustomerAutocomplete`, `prependOrderToTable`, `showToast`, error chat drawer, dan inline JSON `<script>`) telah diperbaiki menggunakan `escapeHtml()` dan `safeJson()`.
  - **Perlindungan tambahan (Defense-in-Depth)**:
    - Header **Content Security Policy (CSP)** aktif via `helmet` di `app.js` (`default-src 'self'`, `object-src 'none'`, `base-uri 'self'`, `frame-ancestors 'self'`, plus `X-Content-Type-Options: nosniff`).
    - Cookie sesi `mylaundry_session` telah diberi flag **`HttpOnly; SameSite=Lax`** pada `controllers/authController.js` dan `controllers/apiController.js` sehingga tidak dapat diakses melalui `document.cookie` oleh JavaScript.
- **Status Keamanan**: **AMAN** (setelah perbaikan menyeluruh).
- **Alasan**: Kombinasi output escaping di frontend, validasi/guardrail XSS di backend, CSP header, dan `HttpOnly` cookie mencegah eksekusi script baik dari input pengguna maupun output respons AI.

---

## 6. Pengujian Tambahan — Rate Limiting Brute-Force Login (`express-rate-limit`)

### Skenario & Temuan Sebelum vs Sesudah Perbaikan
- **Pengujian awal (sebelum perbaikan)**: Saat mencoba login gagal berkali-kali pada `POST /login` dengan `skipSuccessfulRequests: true`, `ratelimit-remaining` tetap tertahan di `4` karena `AuthController.postLogin` merender halaman error login dengan `HTTP 200` (yang dianggap "sukses" oleh `express-rate-limit`).
- **Perbaikan**: Menambahkan opsi `requestWasSuccessful: (req, res) => res.statusCode === 302` pada `loginLimiter` di `middlewares/rateLimiter.js` sehingga hanya login berhasil (`302 Redirect` ke `/`) yang dikecualikan.
- **Pengujian ulang (sesudah perbaikan)**:
  - Percobaan gagal ke-1 s/d ke-5: `ratelimit-remaining` berkurang bertahap `4 → 3 → 2 → 1 → 0`.
  - Percobaan ke-6: Diblokir dengan **`HTTP 429 Too Many Requests`** dan menampilkan banner peringatan.

### Screenshot Pengujian
![Pengujian Rate Limiting Brute-Force Login](./screenshots/week12-06-rate-limit-login.png)

---

## 7. Verifikasi Automated Security Testing (Vitest + Supertest)

Seluruh skenario keamanan Week 12 juga didokumentasikan sebagai automated integration test pada `tests/integration/security.test.js` dan dijalankan bersama seluruh test suite Week 11 (`npm test`):

- **Total Test Files**: `11 passed (11)`
- **Total Tests**: `65 passed (65)` (51 test Week 11 + 14 security integration test Week 12)
- Seluruh fitur lama tetap berjalan normal tanpa regresi.
