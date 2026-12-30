/**
 * Handler Command /start dan /help pada Bot Telegram MyLaundry
 */

const appConfig = require('../../config/appConfig');
const telegramConfig = require('../../config/telegram');

/**
 * Mendaftarkan handler /start dan /help ke instance bot Telegram.
 * @param {object} bot
 */
function registerStartHandler(bot) {
  bot.command(['start', 'help'], async (ctx) => {
    const chatId = ctx.chatId ?? ctx.chat?.id;
    const storeName = appConfig.store.name;

    try {
      if (!telegramConfig.isAdminChat(chatId)) {
        await ctx.reply(
          `Halo! Bot ini khusus untuk notifikasi dan pemantauan internal Admin ${storeName}. Silakan gunakan layanan web kasir toko untuk pemesanan.`
        );
        return;
      }

      const text = [
        `👋 Halo Admin ${storeName}!`,
        '',
        'Bot Telegram terhubung dengan backend MyLaundry POS.',
        '',
        'Perintah Admin yang tersedia:',
        '• /antrean — Ringkasan antrean cucian & total omzet',
        '• /layanan — Daftar paket layanan & tarif laundry',
        '• /cek <id> — Detail pesanan (contoh: /cek #ORD-102)',
        '• /help — Tampilkan panduan perintah ini',
        '',
        'Notifikasi otomatis akan masuk ke chat ini setiap ada pesanan baru atau perubahan status dari web.'
      ].join('\n');

      await ctx.reply(text, {
        reply_markup: {
          keyboard: [
            [{ text: '/antrean' }, { text: '/layanan' }],
            [{ text: '/help' }]
          ],
          resize_keyboard: true
        }
      });
    } catch (err) {
      console.error('[TelegramBot] Error /start:', err.message);
    }
  });
}

module.exports = registerStartHandler;
