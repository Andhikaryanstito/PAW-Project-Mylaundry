/**
 * Entry Point Bot Telegram MyLaundry (Long Polling)
 * PPAW Week 14 - Mendaftarkan seluruh command handler dan listener error polling.
 */

const telegramConfig = require('../config/telegram');
const registerStartHandler = require('./handlers/start.handler');
const registerAntreanHandler = require('./handlers/antrean.handler');
const registerLayananHandler = require('./handlers/layanan.handler');

let registered = false;

const SUPPORTED_COMMANDS = [
  { command: 'start', description: 'Informasi bot admin & menu cepat' },
  { command: 'antrean', description: 'Cek ringkasan antrean cucian & omzet' },
  { command: 'layanan', description: 'Cek daftar paket layanan & tarif' },
  { command: 'cek', description: 'Detail pesanan berdasarkan ID (mis. /cek #ORD-102)' },
  { command: 'help', description: 'Panduan perintah bot admin' }
];

/**
 * Mendaftarkan seluruh handler ke instance bot dan memulai Long Polling.
 * Aman dipanggil berkali-kali (idempotent).
 * @returns {object|null}
 */
function startBot() {
  const bot = telegramConfig.initBot();
  if (!bot) {
    console.warn('⚠️  [Telegram] TELEGRAM_BOT_TOKEN belum diset di .env, bot polling tidak dijalankan.');
    return null;
  }

  if (!registered) {
    registered = true;

    registerStartHandler(bot);
    registerAntreanHandler(bot);
    registerLayananHandler(bot);

    // Pesan yang tidak cocok dengan command di atas diteruskan ke fallback ramah
    bot.on('message', async (ctx) => {
      const chatId = ctx.chatId ?? ctx.chat?.id;
      const text = (ctx.message?.text || '').trim();
      if (!text) return;

      if (telegramConfig.isAdminChat(chatId)) {
        try {
          await ctx.reply(
            'Perintah tidak dikenali. Gunakan /antrean, /layanan, /cek <id>, atau /help.'
          );
        } catch (err) {
          console.error('[TelegramBot] Gagal balas pesan tidak dikenal:', err.message);
        }
      }
    });

    if (typeof bot.catch === 'function') {
      bot.catch((err) => {
        console.error('[TelegramBot] Error middleware:', err?.message || err);
      });
    }

    if (bot.api && typeof bot.api.setMyCommands === 'function') {
      bot.api.setMyCommands({ commands: SUPPORTED_COMMANDS }).catch((err) => {
        console.warn('[TelegramBot] Gagal mendaftarkan daftar command:', err.message);
      });
    }
  }

  telegramConfig.startPolling();
  console.log('🤖  Bot Telegram MyLaundry AKTIF (Long Polling) -> /start, /antrean, /layanan, /cek');
  return bot;
}

module.exports = { startBot, SUPPORTED_COMMANDS };
