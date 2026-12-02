import { describe, it, expect, vi, beforeEach } from 'vitest';

const ProductModel = require('../../../models/productModel');
const ApiController = require('../../../controllers/apiController');
const { sampleProducts } = require('../../fixtures/users');

function createRes() {
  return {
    status: vi.fn().mockReturnThis(),
    json: vi.fn(),
  };
}

describe('apiController (Produk CRUD)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('mengambil daftar produk dan mengembalikan status 200', async () => {
    const getAll = vi.spyOn(ProductModel, 'getAll').mockResolvedValue(sampleProducts);
    const res = createRes();

    await ApiController.getProduk({}, res);

    expect(getAll).toHaveBeenCalledTimes(1);
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(sampleProducts);
  });

  it('mengembalikan 500 jika gagal mengambil daftar produk dari database', async () => {
    vi.spyOn(ProductModel, 'getAll').mockRejectedValue(new Error('DB connection lost'));
    const res = createRes();

    await ApiController.getProduk({}, res);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'error' }),
    );
  });

  it('mengembalikan 200 saat detail produk ditemukan berdasarkan ID', async () => {
    vi.spyOn(ProductModel, 'getById').mockResolvedValue(sampleProducts[0]);
    const res = createRes();

    await ApiController.getProdukById({ params: { id: '1' } }, res);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({
      status: 'success',
      data: sampleProducts[0],
    });
  });

  it('mengembalikan 404 saat detail produk tidak ditemukan', async () => {
    vi.spyOn(ProductModel, 'getById').mockResolvedValue(null);
    const res = createRes();

    await ApiController.getProdukById({ params: { id: '999' } }, res);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'error' }),
    );
  });

  it('menolak pembuatan produk baru jika nama tidak valid (400)', async () => {
    const res = createRes();

    await ApiController.createProduk({ body: { nama: 'A', harga: 7000 } }, res);

    expect(res.status).toHaveBeenCalledWith(400);
  });

  it('menolak pembuatan produk baru jika harga tidak valid (400)', async () => {
    const res = createRes();

    await ApiController.createProduk({ body: { nama: 'Cuci Kering', harga: -100 } }, res);

    expect(res.status).toHaveBeenCalledWith(400);
  });

  it('menambahkan produk baru dengan status 201', async () => {
    const created = { id: 3, nama: 'Cuci Sepatu', harga: 20000, satuan: 'pcs' };
    const createSpy = vi.spyOn(ProductModel, 'create').mockResolvedValue(created);
    const res = createRes();

    await ApiController.createProduk(
      { body: { nama: 'Cuci Sepatu', harga: 20000, satuan: 'pcs', estimasi_jam: 24 } },
      res,
    );

    expect(createSpy).toHaveBeenCalledTimes(1);
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'success', data: created }),
    );
  });

  it('mengembalikan 404 saat update produk tidak ditemukan', async () => {
    vi.spyOn(ProductModel, 'getById').mockResolvedValue(null);
    const res = createRes();

    await ApiController.updateProduk(
      { params: { id: '99' }, body: { nama: 'Cuci Baru' } },
      res,
    );

    expect(res.status).toHaveBeenCalledWith(404);
  });

  it('memperbarui produk yang ditemukan dengan status 200', async () => {
    const updated = { ...sampleProducts[0], nama: 'Cuci Reguler Plus' };
    vi.spyOn(ProductModel, 'getById').mockResolvedValue(sampleProducts[0]);
    vi.spyOn(ProductModel, 'update').mockResolvedValue(updated);
    const res = createRes();

    await ApiController.updateProduk(
      { params: { id: '1' }, body: { nama: 'Cuci Reguler Plus' } },
      res,
    );

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'success', data: updated }),
    );
  });

  it('mengembalikan 404 saat menghapus produk yang tidak ada', async () => {
    vi.spyOn(ProductModel, 'delete').mockResolvedValue(null);
    const res = createRes();

    await ApiController.deleteProduk({ params: { id: '99' } }, res);

    expect(res.status).toHaveBeenCalledWith(404);
  });

  it('menghapus produk yang ditemukan dengan status 200', async () => {
    vi.spyOn(ProductModel, 'delete').mockResolvedValue(sampleProducts[0]);
    const res = createRes();

    await ApiController.deleteProduk({ params: { id: '1' } }, res);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'success', data: sampleProducts[0] }),
    );
  });
});
