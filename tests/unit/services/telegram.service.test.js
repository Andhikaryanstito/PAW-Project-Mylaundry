import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const ProductModel = require('../../../models/productModel');
const OrderModel = require('../../../models/orderModel');
const telegramConfig = require('../../../config/telegram');
const TelegramService = require('../../../services/telegram.service');
const registerStartHandler = require('../../../bot/handlers/start.handler');
const registerAntreanHandler = require('../../../bot/handlers/antrean.handler');
const registerLayananHandler = require('../../../bot/handlers/layanan.handler');
const { sampleProducts } = require('../../fixtures/users');

function createMockBot() {
  const commandHandlers = [];
  const sendMessage = vi.fn().mockResolvedValue({ message_id: 1 });

  return {
    api: { sendMessage },
    command: vi.fn((names, cb) => {
      const list = Array.isArray(names) ? names : [names];
      commandHandlers.push({ names: list, cb });
    }),
    async triggerCommand(rawText, chatId) {
      const match = rawText.trim().match(/^\/([a-zA-Z0-9_]+)(?:\s+(.*))?$/);
      if (!match) return;
      const cmd = match[1].toLowerCase();
      const args = (match[2] || '').trim();

      for (const entry of commandHandlers) {
        if (entry.names.includes(cmd)) {
          const ctx = {
            chatId,
            chat: { id: chatId },
            match: args,
            reply: vi.fn(async (text, extra = {}) => {
              return sendMessage({ chat_id: chatId, text, ...extra });
            })
          };
          await entry.cb(ctx);
        }
      }
    }
  };
}

describe('telegram.service & bot handlers', () => {
  const originalChatId = process.env.TELEGRAM_CHAT_ID;
  const originalToken = process.env.TELEGRAM_BOT_TOKEN;

  beforeEach(() => {
    vi.restoreAllMocks();
    process.env.TELEGRAM_CHAT_ID = '100000001';
    process.env.TELEGRAM_BOT_TOKEN = 'test-token-123';
  });

  afterEach(() => {
    telegramConfig.setBotInstance(null);
    process.env.TELEGRAM_CHAT_ID = originalChatId;
    process.env.TELEGRAM_BOT_TOKEN = originalToken;
  });

  it('memformat notifikasi pesanan baru dengan data order lengkap', () => {
    const text = TelegramService.formatOrderNotification({
      id: '#ORD-105',
      name: 'Dimas',
      phone: '081234567890',
      packageName: 'Cuci Kilat',
      weight: 4,
      price: 40000,
      paymentStatus: 'Lunas',
      paymentMethod: 'QRIS',
      readyTime: 'Besok, 14:00 WIB',
      status: 'Diproses',
      notes: 'Pisahkan baju putih'
    });

    expect(text).toContain('#ORD-105');
    expect(text).toContain('Dimas');
    expect(text).toContain('Cuci Kilat (4 kg)');
    expect(text).toContain('40.000');
    expect(text).toContain('QRIS');
  });

  it('mengirim notifikasi order baru ke Chat ID admin yang terdaftar', async () => {
    const mockBot = createMockBot();
    telegramConfig.setBotInstance(mockBot);

    const res = await TelegramService.notifyAdminNewOrder({
      id: '#ORD-106',
      name: 'Budi',
      phone: '081299998888',
      packageName: 'Cuci Reguler',
      weight: 3,
      price: 21000,
      status: 'Diproses'
    });

    expect(res.ok).toBe(true);
    expect(mockBot.api.sendMessage).toHaveBeenCalledWith(
      expect.objectContaining({
        chat_id: '100000001',
        text: expect.stringContaining('#ORD-106')
      })
    );
  });

  it('tetap aman (tidak melempar error) saat pengiriman Telegram gagal', async () => {
    const mockBot = {
      api: {
        sendMessage: vi.fn().mockRejectedValue(new Error('Network timeout'))
      }
    };
    telegramConfig.setBotInstance(mockBot);
    vi.spyOn(console, 'error').mockImplementation(() => {});

    const res = await TelegramService.notifyAdminNewOrder({
      id: '#ORD-107',
      name: 'Siti',
      packageName: 'Cuci Reguler',
      weight: 2,
      price: 14000
    });

    expect(res.ok).toBe(false);
    expect(res.reason).toBe('Network timeout');
  });

  it('memvalidasi akses admin pada /start, /antrean, /layanan, dan /cek', async () => {
    const mockBot = createMockBot();
    registerStartHandler(mockBot);
    registerAntreanHandler(mockBot);
    registerLayananHandler(mockBot);

    vi.spyOn(OrderModel, 'getAllFromDb').mockResolvedValue([
      {
        id: '#ORD-102',
        name: 'Budi Santoso',
        phone: '081234567890',
        packageName: 'Cuci Reguler',
        weight: 3.5,
        price: 24500,
        status: 'Diproses',
        paymentStatus: 'Lunas',
        paymentMethod: 'Tunai',
        readyTime: 'Hari Ini, 16:00 WIB',
        notes: '-'
      }
    ]);
    vi.spyOn(ProductModel, 'getAll').mockResolvedValue(sampleProducts);

    // 1. Non-admin mencoba /antrean -> ditolak
    await mockBot.triggerCommand('/antrean', 999999);
    expect(mockBot.api.sendMessage).toHaveBeenLastCalledWith(
      expect.objectContaining({
        chat_id: 999999,
        text: expect.stringContaining('Akses ditolak')
      })
    );

    // 2. Admin memanggil /start -> dapat menu & reply keyboard
    await mockBot.triggerCommand('/start', 100000001);
    expect(mockBot.api.sendMessage).toHaveBeenLastCalledWith(
      expect.objectContaining({
        chat_id: 100000001,
        text: expect.stringContaining('/antrean'),
        reply_markup: expect.objectContaining({ resize_keyboard: true })
      })
    );

    // 3. Admin memanggil /antrean -> dapat data order dari OrderModel
    await mockBot.triggerCommand('/antrean', 100000001);
    expect(mockBot.api.sendMessage).toHaveBeenLastCalledWith(
      expect.objectContaining({
        chat_id: 100000001,
        text: expect.stringContaining('Budi Santoso')
      })
    );

    // 4. Admin memanggil /layanan -> dapat data katalog dari ProductModel
    await mockBot.triggerCommand('/layanan', 100000001);
    expect(mockBot.api.sendMessage).toHaveBeenLastCalledWith(
      expect.objectContaining({
        chat_id: 100000001,
        text: expect.stringContaining('Cuci Reguler')
      })
    );

    // 5. Admin memanggil /cek 102 -> dapat detail pesanan #ORD-102
    await mockBot.triggerCommand('/cek 102', 100000001);
    expect(mockBot.api.sendMessage).toHaveBeenLastCalledWith(
      expect.objectContaining({
        chat_id: 100000001,
        text: expect.stringContaining('DETAIL PESANAN #ORD-102')
      })
    );
  });
});
