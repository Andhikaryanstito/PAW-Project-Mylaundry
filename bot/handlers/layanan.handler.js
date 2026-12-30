/**
 * Handler Command /layanan dan /produk pada Bot Telegram MyLaundry
 * Mengambil data paket layanan melalui TelegramService -> ProductModel (prinsip DRY).
 */

const TelegramService = require('../../services/telegram.service');
const { ensureAdmin } = require('./adminGuard');

/**
 * Mendaftarkan handler daftar layanan laundry ke bot Telegram.
 * @param {object} bot
 */
function registerLayananHandler(bot) {
  bot.command(['layanan', 'produk'], async (ctx) => {
    if (!(await ensureAdmin(ctx))) return;

    try {
      const products = await TelegramService.getProductsCatalog();
      const text = TelegramService.formatServicesCatalogText(products);
      await ctx.reply(text);
    } catch (err) {
      console.error('[TelegramBot] Error /layanan:', err.message);
      await ctx.reply('❌ Gagal mengambil data layanan laundry dari database.');
    }
  });
}

module.exports = registerLayananHandler;
