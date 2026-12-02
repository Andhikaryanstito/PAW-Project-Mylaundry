import { describe, it, expect, vi, beforeEach } from 'vitest';
const request = require('supertest');
const ProductModel = require('../../models/productModel');
const db = require('../../config/database');
const { sampleProducts } = require('../fixtures/users');
const app = require('../../app');

describe('Integration: API Produk & Status (/api/status, /api/produk)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('GET /api/status mengembalikan status 200 dan info database', async () => {
    vi.spyOn(db, 'query').mockResolvedValue({ rows: [{ '?column?': 1 }] });

    const response = await request(app).get('/api/status');

    expect(response.status).toBe(200);
    expect(response.body.status).toBe('success');
    expect(response.body.database.status).toBe('connected');
  });

  it('GET /api/produk mengembalikan daftar produk (200)', async () => {
    vi.spyOn(ProductModel, 'getAll').mockResolvedValue(sampleProducts);

    const response = await request(app).get('/api/produk');

    expect(response.status).toBe(200);
    expect(Array.isArray(response.body)).toBe(true);
    expect(response.body).toHaveLength(2);
    expect(response.body[0].nama).toBe('Cuci Reguler');
  });

  it('GET /api/produk/:id mengembalikan 404 jika produk tidak ditemukan', async () => {
    vi.spyOn(ProductModel, 'getById').mockResolvedValue(null);

    const response = await request(app).get('/api/produk/999');

    expect(response.status).toBe(404);
    expect(response.body.status).toBe('error');
  });

  it('POST /api/produk menambahkan produk baru (201)', async () => {
    const newProduct = { id: 3, nama: 'Cuci Jas', harga: 30000, satuan: 'pcs' };
    vi.spyOn(ProductModel, 'create').mockResolvedValue(newProduct);

    const response = await request(app)
      .post('/api/produk')
      .send({ nama: 'Cuci Jas', harga: 30000, satuan: 'pcs', estimasi_jam: 48 });

    expect(response.status).toBe(201);
    expect(response.body.status).toBe('success');
    expect(response.body.data.nama).toBe('Cuci Jas');
  });

  it('POST /api/produk mengembalikan 400 jika data tidak valid', async () => {
    const response = await request(app)
      .post('/api/produk')
      .send({ nama: 'A', harga: 0 });

    expect(response.status).toBe(400);
    expect(response.body.status).toBe('error');
  });

  it('PUT /api/produk/:id memperbarui produk yang ada (200)', async () => {
    const updated = { ...sampleProducts[0], nama: 'Cuci Reguler Wangi' };
    vi.spyOn(ProductModel, 'getById').mockResolvedValue(sampleProducts[0]);
    vi.spyOn(ProductModel, 'update').mockResolvedValue(updated);

    const response = await request(app)
      .put('/api/produk/1')
      .send({ nama: 'Cuci Reguler Wangi' });

    expect(response.status).toBe(200);
    expect(response.body.data.nama).toBe('Cuci Reguler Wangi');
  });

  it('DELETE /api/produk/:id menghapus produk (200)', async () => {
    vi.spyOn(ProductModel, 'delete').mockResolvedValue(sampleProducts[0]);

    const response = await request(app).delete('/api/produk/1');

    expect(response.status).toBe(200);
    expect(response.body.status).toBe('success');
  });
});
