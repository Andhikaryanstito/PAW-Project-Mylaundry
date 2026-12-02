import { describe, it, expect, vi, beforeEach } from 'vitest';

const ProductModel = require('../../../models/productModel');
const OrderModel = require('../../../models/orderModel');
const GeminiService = require('../../../services/gemini.service');
const { sampleProducts } = require('../../fixtures/users');

describe('gemini.service', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('menolak pertanyaan coding di checkOffTopicRule', () => {
    const refusal = GeminiService.checkOffTopicRule('Tolong buatkan kode HTML CSS JS');
    expect(refusal).toContain('Maaf');
  });

  it('mengizinkan pertanyaan seputar layanan laundry (mengembalikan null)', () => {
    const result = GeminiService.checkOffTopicRule('Berapa harga cuci kiloan?');
    expect(result).toBeNull();
  });

  it('menghasilkan context aplikasi dari mock ProductModel dan OrderModel', async () => {
    vi.spyOn(ProductModel, 'getAll').mockResolvedValue(sampleProducts);
    vi.spyOn(OrderModel, 'getAll').mockReturnValue([]);

    const context = await GeminiService.getApplicationContext();

    expect(context).toContain('MyLaundry POS');
    expect(context).toContain('Cuci Reguler');
    expect(context).toContain('Cuci Kilat');
  });

  it('menghasilkan fallback reply untuk pertanyaan paket layanan', () => {
    const reply = GeminiService.generateSmartFallbackReply('paket apa saja?', '');
    expect(reply).toContain('Cuci Reguler');
    expect(reply).toContain('Cuci Kilat');
  });

  it('menghasilkan fallback reply untuk pertanyaan jam operasional', () => {
    const reply = GeminiService.generateSmartFallbackReply('jam buka toko?', '');
    expect(reply).toContain('07.00');
    expect(reply).toContain('Tamantirto');
  });
});
