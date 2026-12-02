import { describe, it, expect, vi, beforeEach } from 'vitest';

const GeminiService = require('../../../services/gemini.service');
const ChatController = require('../../../controllers/chat.controller');

function createRes() {
  return {
    status: vi.fn().mockReturnThis(),
    json: vi.fn(),
  };
}

describe('chat.controller', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('mengembalikan balasan AI dengan status 200', async () => {
    const generateSpy = vi
      .spyOn(GeminiService, 'generateReply')
      .mockResolvedValue('Harga Cuci Reguler Rp 7.000/kg.');
    const res = createRes();

    await ChatController.handleChat(
      { cleanMessage: 'Berapa harga cuci reguler?', body: {} },
      res,
    );

    expect(generateSpy).toHaveBeenCalledWith('Berapa harga cuci reguler?');
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        success: true,
        data: expect.objectContaining({
          reply: 'Harga Cuci Reguler Rp 7.000/kg.',
        }),
      }),
    );
  });

  it('mengembalikan status 500 jika GeminiService melempar error', async () => {
    vi.spyOn(GeminiService, 'generateReply').mockRejectedValue(
      new Error('API timeout'),
    );
    const res = createRes();

    await ChatController.handleChat({ body: { message: 'Halo' } }, res);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      message: 'API timeout',
    });
  });

  it('mengembalikan status layanan AI pada endpoint getStatus', async () => {
    const res = createRes();

    await ChatController.getStatus({}, res);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        success: true,
        data: expect.objectContaining({
          service: 'Google Gemini AI Assistant',
          status: 'Online & Ready',
        }),
      }),
    );
  });
});
