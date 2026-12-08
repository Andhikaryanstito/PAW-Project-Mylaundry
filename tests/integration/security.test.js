import { describe, it, expect, vi, beforeEach } from 'vitest';
const request = require('supertest');
const ProductModel = require('../../models/productModel');
const { sanitizeText, sanitizeEmail, escapeHtml } = require('../../middlewares/sanitizer');
const app = require('../../app');

describe('Integration & Security Testing (PPAW Week 12)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  // ================================================================
  // 1. VALIDASI INPUT SERVER-SIDE
  // ================================================================
  describe('1. Server-Side Input Validation', () => {
    it('menolak angka harga sangat besar (overflow) dengan status 400', async () => {
      const createSpy = vi.spyOn(ProductModel, 'create');
      const res = await request(app)
        .post('/api/produk')
        .send({ nama: 'Cuci Sultan', harga: 9999999999999, estimasi_jam: 24 });

      expect(res.status).toBe(400);
      expect(res.body.status).toBe('error');
      expect(res.body.message).toContain('melebihi batas maksimum');
      expect(createSpy).not.toHaveBeenCalled();
    });

    it('menolak request jika salah satu field wajib (harga) dikosongkan', async () => {
      const res = await request(app)
        .post('/api/produk')
        .send({ nama: 'Cuci Karpet', kategori: 'Satuan' });

      expect(res.status).toBe(400);
      expect(res.body.status).toBe('error');
      expect(res.body.message).toContain('Harga layanan wajib diisi');
    });

    it('menolak tipe data tidak sesuai (string pada field angka harga)', async () => {
      const res = await request(app)
        .post('/api/produk')
        .send({ nama: 'Cuci Sepatu', harga: 'seribu rupiah', estimasi_jam: 'dua jam' });

      expect(res.status).toBe(400);
      expect(res.body.status).toBe('error');
      expect(res.body.errors.length).toBeGreaterThanOrEqual(2);
    });

    it('menolak input kosong langsung ({}) dengan status 400', async () => {
      const res = await request(app).post('/api/produk').send({});

      expect(res.status).toBe(400);
      expect(res.body.status).toBe('error');
    });
  });

  // ================================================================
  // 2. SANITASI INPUT
  // ================================================================
  describe('2. Input Sanitization', () => {
    it('menghapus spasi di awal dan akhir teks ("   Andhika Ryan Stito   " -> "Andhika Ryan Stito")', () => {
      expect(sanitizeText('   Andhika Ryan Stito   ')).toBe('Andhika Ryan Stito');
      expect(sanitizeText('   Andhika    Ryan   Stito  ')).toBe('Andhika Ryan Stito');
    });

    it('membersihkan markup HTML ("<b>tes</b>" -> "tes") dan menormalisasi email', () => {
      expect(sanitizeText('<b>tes</b>')).toBe('tes');
      expect(sanitizeText('<script>alert(1)</script>Cuci Kilat')).toBe('Cuci Kilat');
      expect(sanitizeEmail('  Sarah@MyLaundry.COM  ')).toBe('sarah@mylaundry.com');
    });

    it('mensanitasi payload POST /api/produk sebelum diteruskan ke ProductModel.create', async () => {
      const createSpy = vi.spyOn(ProductModel, 'create').mockImplementation(async (data) => ({
        id: 99,
        ...data
      }));

      const res = await request(app)
        .post('/api/produk')
        .send({
          nama: '   <b>Cuci   Premium</b>   ',
          harga: 15000,
          deskripsi: '  <b>tes</b> pewangi alami  ',
          estimasi_jam: 24
        });

      expect(res.status).toBe(201);
      expect(createSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          nama: 'Cuci Premium',
          deskripsi: 'tes pewangi alami'
        })
      );
    });
  });

  // ================================================================
  // 3. HTML ESCAPING
  // ================================================================
  describe('3. HTML Escaping (<%= %> vs <%- %>)', () => {
    it('escapeHtml mengubah tag berbahaya menjadi HTML entities', () => {
      const payload = '<b>apa gitu</b> <img src=x onerror=alert(1)>';
      const escaped = escapeHtml(payload);
      expect(escaped).toBe('&lt;b&gt;apa gitu&lt;/b&gt; &lt;img src=x onerror=alert(1)&gt;');
      expect(escaped).not.toContain('<b>');
      expect(escaped).not.toContain('<img');
    });

    it('halaman /login merender pesan error dengan auto-escape EJS (<%= %>) tanpa mengeksekusi HTML', async () => {
      const payload = '<b>apa gitu</b> <img src=x onerror=alert(1)>';
      const res = await request(app)
        .get('/login')
        .query({ error: payload });

      expect(res.status).toBe(200);
      expect(res.text).toContain('&lt;b&gt;apa gitu&lt;/b&gt; &lt;img src=x onerror=alert(1)&gt;');
      expect(res.text).not.toContain('<b>apa gitu</b> <img src=x onerror=alert(1)>');
    });
  });

  // ================================================================
  // 4. SQL INJECTION
  // ================================================================
  describe('4. SQL Injection Protection', () => {
    it("memperlakukan payload ' OR '1'='1 sebagai parameter pencarian biasa (Parameterized Query)", async () => {
      const searchSpy = vi.spyOn(ProductModel, 'search').mockResolvedValue([]);
      const payload = "' OR '1'='1";

      const res = await request(app).get('/api/produk').query({ q: payload });

      expect(res.status).toBe(200);
      expect(searchSpy).toHaveBeenCalledWith(payload);
      expect(res.body).toEqual([]);
    });

    it("menolak payload SQL Injection pada parameter :id (/api/produk/' OR '1'='1) dengan 400", async () => {
      const res = await request(app).get("/api/produk/' OR '1'='1");

      expect(res.status).toBe(400);
      expect(res.body.status).toBe('error');
    });
  });

  // ================================================================
  // 5. XSS & SECURITY HEADERS (CSP + HttpOnly)
  // ================================================================
  describe('5. XSS Protection, CSP Header & HttpOnly Cookie', () => {
    it('memblokir payload XSS <script>alert(document.cookie)</script> pada /api/chat', async () => {
      const res = await request(app)
        .post('/api/chat')
        .send({ message: "<script>alert('XSS dari ' + document.cookie)</script>" });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toContain('XSS');
    });

    it('mengirimkan header Content-Security-Policy (CSP) dan X-Content-Type-Options', async () => {
      const res = await request(app).get('/login');

      expect(res.headers['content-security-policy']).toBeDefined();
      expect(res.headers['content-security-policy']).toContain("default-src 'self'");
      expect(res.headers['x-content-type-options']).toBe('nosniff');
    });

    it('menetapkan flag HttpOnly pada cookie sesi saat login berhasil', async () => {
      const res = await request(app)
        .post('/login')
        .send({ username: 'sarah', password: 'password' });

      expect(res.status).toBe(302);
      expect(res.headers['set-cookie'][0]).toContain('HttpOnly');
      expect(res.headers['set-cookie'][0]).toContain('SameSite=Lax');
    });
  });
});
