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

  it('melempar AIServiceError 503 jika GEMINI_API_KEY tidak tersedia', async () => {
    const prevKey = process.env.GEMINI_API_KEY;
    process.env.GEMINI_API_KEY = '';
    try {
      await expect(GeminiService.generateReply('Berapa harga Cuci Reguler?')).rejects.toMatchObject({
        statusCode: 503,
        code: 'AI_NOT_CONFIGURED'
      });
    } finally {
      process.env.GEMINI_API_KEY = prevKey;
    }
  });

  it('melempar AIServiceError 429 jika kuota Gemini API habis', async () => {
    const prevKey = process.env.GEMINI_API_KEY;
    const prevSim = process.env.GEMINI_SIMULATE_ERROR;
    process.env.GEMINI_API_KEY = 'AIzaSyTestDummyKeyForUnitTestOnly12345';
    delete process.env.GEMINI_SIMULATE_ERROR;

    vi.spyOn(ProductModel, 'getAll').mockResolvedValue(sampleProducts);
    vi.spyOn(OrderModel, 'getAll').mockReturnValue([]);
    vi.spyOn(global, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({ error: { code: 429, message: 'Quota exceeded', status: 'RESOURCE_EXHAUSTED' } }),
        { status: 429, statusText: 'Too Many Requests' }
      )
    );

    try {
      await expect(GeminiService.generateReply('Apa saja paket layanan?')).rejects.toMatchObject({
        statusCode: 429,
        code: 'AI_QUOTA_EXCEEDED'
      });
    } finally {
      process.env.GEMINI_API_KEY = prevKey;
      if (prevSim !== undefined) process.env.GEMINI_SIMULATE_ERROR = prevSim;
    }
  });

  it('mengembalikan reply beserta metadata latency dan usage token dari respons Gemini API', async () => {
    const prevKey = process.env.GEMINI_API_KEY;
    process.env.GEMINI_API_KEY = 'AIzaSyTestDummyKeyForUnitTestOnly12345';

    vi.spyOn(ProductModel, 'getAll').mockResolvedValue(sampleProducts);
    vi.spyOn(OrderModel, 'getAll').mockReturnValue([]);
    vi.spyOn(global, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          candidates: [{ content: { parts: [{ text: 'Cuci Reguler Rp 7.000/kg.' }] } }],
          usageMetadata: { promptTokenCount: 120, candidatesTokenCount: 15, totalTokenCount: 135 }
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );

    try {
      const result = await GeminiService.generateReply('Berapa harga Cuci Reguler?');
      expect(result.reply).toBe('Cuci Reguler Rp 7.000/kg.');
      expect(result.source).toBe('gemini_api');
      expect(result.usage).toEqual({
        promptTokens: 120,
        candidatesTokens: 15,
        totalTokens: 135
      });
      expect(typeof result.latencyMs).toBe('number');
    } finally {
      process.env.GEMINI_API_KEY = prevKey;
    }
  });
});
