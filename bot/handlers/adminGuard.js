/**
 * Guard Akses Admin Bot Telegram
 * Membatasi perintah administratif agar hanya dapat diakses oleh
 * Chat ID admin yang terdaftar di environment (.env).
 */

const telegramConfig = require('../../config/telegram');

/**
 * Mengecek izin admin untuk update Telegram masuk. Jika bukan admin, kirim penolakan.
 * @param {object} ctx
 * @returns {Promise<boolean>}
 */
async function ensureAdmin(ctx) {
  const chatId = ctx && ctx.chatId !== undefined ? ctx.chatId : ctx?.chat?.id;
  if (telegramConfig.isAdminChat(chatId)) {
    return true;
  }

  if (chatId && typeof ctx.reply === 'function') {
    try {
      await ctx.reply(
        '⛔ Akses ditolak. Perintah administratif ini hanya dapat digunakan oleh Admin MyLaundry.'
      );
    } catch (err) {
      console.error('[TelegramGuard] Gagal kirim pesan penolakan:', err.message);
    }
  }
  return false;
}

module.exports = { ensureAdmin };
