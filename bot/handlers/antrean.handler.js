/**
 * Handler Command /antrean, /pesanan, /omzet, dan /cek pada Bot Telegram MyLaundry
 * Mengambil data langsung melalui TelegramService (prinsip DRY).
 */

const TelegramService = require('../../services/telegram.service');
const { ensureAdmin } = require('./adminGuard');

/**
 * Mendaftarkan handler pemeriksaan antrean & detail pesanan ke bot Telegram.
 * @param {object} bot
 */
function registerAntreanHandler(bot) {
  bot.command(['antrean', 'pesanan', 'omzet'], async (ctx) => {
    if (!(await ensureAdmin(ctx))) return;

    try {
      const { orders, stats } = await TelegramService.getOrderQueueData();
      const report = TelegramService.formatQueueReportText(orders, stats);
      await ctx.reply(report);
    } catch (err) {
      console.error('[TelegramBot] Error /antrean:', err.message);
      await ctx.reply('❌ Gagal mengambil data antrean dari backend. Coba lagi nanti.');
    }
  });

  bot.command('cek', async (ctx) => {
    if (!(await ensureAdmin(ctx))) return;

    const rawId = typeof ctx.match === 'string' ? ctx.match.trim() : '';
    if (!rawId) {
      await ctx.reply('ℹ️ Sertakan ID pesanan. Contoh: /cek #ORD-102 atau /cek 102');
      return;
    }

    try {
      const order = await TelegramService.findOrderById(rawId);
      if (!order) {
        await ctx.reply(`Pesanan dengan ID "${rawId}" tidak ditemukan.`);
        return;
      }
      await ctx.reply(TelegramService.formatOrderDetailText(order));
    } catch (err) {
      console.error('[TelegramBot] Error /cek:', err.message);
      await ctx.reply('❌ Gagal mengambil detail pesanan. Coba lagi nanti.');
    }
  });
}

module.exports = registerAntreanHandler;
