/**
 * Service Integrasi Telegram & Reuse Logic Bisnis (DRY)
 * PPAW Week 14 - MyLaundry POS
 *
 * Menyediakan fungsi pengiriman notifikasi otomatis yang aman (tidak
 * menggagalkan proses bisnis web saat Telegram bermasalah) serta layer
 * query & formatting bersama untuk REST API dan Telegram Bot commands.
 */

const ProductModel = require('../models/productModel');
const OrderModel = require('../models/orderModel');
const appConfig = require('../config/appConfig');
const telegramConfig = require('../config/telegram');
const { formatCurrency } = require('../utils/formatter');

class TelegramService {
  /**
   * Mengambil seluruh daftar layanan/produk dari database (DRY).
   * @returns {Promise<Array>}
   */
  static async getProductsCatalog() {
    return ProductModel.getAll();
  }

  /**
   * Mengambil data antrean pesanan & ringkasan statistik toko (DRY).
   * @returns {Promise<{ orders: Array, stats: object }>}
   */
  static async getOrderQueueData() {
    const orders = await OrderModel.getAllFromDb();
    const list = Array.isArray(orders) ? orders : [];

    const diproses = list.filter((o) => o.status === 'Diproses');
    const siap = list.filter((o) => o.status === 'Siap Diambil');
    const menumpuk = list.filter((o) => o.status === 'Menumpuk');
    const selesai = list.filter((o) => o.status === 'Selesai' || o.status === 'Diambil');

    const roundOneDecimal = (val) => Math.round(val * 10) / 10;
    const sumWeight = (items) =>
      roundOneDecimal(items.reduce((acc, cur) => acc + (parseFloat(cur.weight) || 0), 0));

    const totalRevenue = list.reduce((acc, cur) => acc + (parseInt(cur.price, 10) || 0), 0);

    return {
      orders: list,
      stats: {
        totalOrder: list.length,
        diprosesCount: diproses.length,
        siapCount: siap.length,
        menumpukCount: menumpuk.length,
        selesaiCount: selesai.length,
        diprosesKg: sumWeight(diproses),
        totalKg: sumWeight(list),
        totalRevenue
      }
    };
  }

  /**
   * Mencari detail pesanan berdasarkan ID (mendukung '#ORD-102', 'ORD-102', atau '102').
   * @param {string} rawId
   * @returns {Promise<object|null>}
   */
  static async findOrderById(rawId) {
    const cleaned = String(rawId || '').trim();
    if (!cleaned) return null;

    const { orders } = await this.getOrderQueueData();
    const candidates = [cleaned];

    if (/^\d+$/.test(cleaned)) {
      candidates.push(`#ORD-${cleaned}`);
    } else if (/^ORD-\d+$/i.test(cleaned)) {
      candidates.push(`#${cleaned.toUpperCase()}`);
    }

    const lowerCandidates = candidates.map((c) => c.toLowerCase());
    return orders.find((o) => o.id && lowerCandidates.includes(o.id.toLowerCase())) || null;
  }

  /**
   * Menyusun teks notifikasi pesanan baru untuk Telegram Admin.
   * @param {object} order
   * @returns {string}
   */
  static formatOrderNotification(order) {
    return [
      `🧺 PESANAN BARU - ${appConfig.store.name}`,
      '',
      `No. Order   : ${order.id || '-'}`,
      `Pelanggan   : ${order.name || '-'} (${order.phone || '-'})`,
      `Layanan     : ${order.packageName || '-'} (${order.weight || 0} kg)`,
      `Total       : ${formatCurrency(order.price || 0)}`,
      `Pembayaran  : ${order.paymentStatus || 'Lunas'} (${order.paymentMethod || 'Tunai'})`,
      `Estimasi    : ${order.readyTime || '-'}`,
      `Status      : ${order.status || 'Diproses'}`,
      `Catatan     : ${order.notes || '-'}`
    ].join('\n');
  }

  /**
   * Menyusun teks notifikasi perubahan status cucian untuk Telegram Admin.
   * @param {object} order
   * @returns {string}
   */
  static formatStatusUpdateNotification(order) {
    return [
      `🔄 UPDATE STATUS PESANAN - ${appConfig.store.name}`,
      '',
      `No. Order   : ${order.id || '-'}`,
      `Pelanggan   : ${order.name || '-'}`,
      `Layanan     : ${order.packageName || '-'} (${order.weight || 0} kg)`,
      `Status Baru : ${order.status || '-'}`,
      `Pembayaran  : ${order.paymentStatus || '-'}`
    ].join('\n');
  }

  /**
   * Menyusun ringkasan antrean cucian untuk balasan command /antrean.
   * @param {Array} orders
   * @param {object} stats
   * @returns {string}
   */
  static formatQueueReportText(orders, stats) {
    const header = [
      `📋 RINGKASAN ANTREAN ${appConfig.store.name.toUpperCase()}`,
      `• Total Order   : ${stats.totalOrder} (${stats.totalKg} kg)`,
      `• Diproses      : ${stats.diprosesCount} (${stats.diprosesKg} kg)`,
      `• Siap Diambil  : ${stats.siapCount}`,
      `• Menumpuk      : ${stats.menumpukCount}`,
      `• Total Omzet   : ${formatCurrency(stats.totalRevenue || 0)}`
    ].join('\n');

    if (!orders || orders.length === 0) {
      return `${header}\n\nBelum ada pesanan tercatat saat ini.`;
    }

    const recentOrders = orders.slice(0, 8).map((o, idx) => {
      return `${idx + 1}. ${o.id} — ${o.name}\n   ${o.packageName} (${o.weight} kg) | ${formatCurrency(o.price)} | ${o.status} (${o.paymentStatus})`;
    });

    const footer = orders.length > 8
      ? `\n\nMenampilkan 8 dari ${orders.length} pesanan terbaru. Gunakan /cek <id> untuk detail.`
      : '\n\nGunakan /cek <id> (contoh: /cek #ORD-102) untuk detail pesanan.';

    return `${header}\n\n📦 Pesanan Terbaru:\n${recentOrders.join('\n')}${footer}`;
  }

  /**
   * Menyusun teks detail satu pesanan untuk command /cek.
   * @param {object} order
   * @returns {string}
   */
  static formatOrderDetailText(order) {
    return [
      `🔍 DETAIL PESANAN ${order.id}`,
      '',
      `Pelanggan   : ${order.name}`,
      `No. WA      : ${order.phone}`,
      `Layanan     : ${order.packageName} (${order.weight} kg)`,
      `Total       : ${formatCurrency(order.price)}`,
      `Pembayaran  : ${order.paymentStatus} (${order.paymentMethod})`,
      `Estimasi    : ${order.readyTime}`,
      `Status      : ${order.status}`,
      `Catatan     : ${order.notes || '-'}`
    ].join('\n');
  }

  /**
   * Menyusun daftar layanan laundry untuk command /layanan.
   * @param {Array} products
   * @returns {string}
   */
  static formatServicesCatalogText(products) {
    if (!products || products.length === 0) {
      return 'Belum ada paket layanan laundry yang terdaftar.';
    }

    const lines = products.map((p, idx) => {
      const durasi = p.durasi_label || `${p.estimasi_jam || 24} Jam`;
      return `${idx + 1}. ${p.icon || '🧺'} ${p.nama} [${p.kode}]\n   ${formatCurrency(p.harga)} / ${p.satuan || 'kg'} | Estimasi: ${durasi}`;
    });

    return `🧼 DAFTAR LAYANAN ${appConfig.store.name.toUpperCase()}\n\n${lines.join('\n\n')}`;
  }

  /**
   * Mengirim pesan ke Telegram dengan error handling aman.
   * @param {string|number} chatId
   * @param {string} text
   * @param {object} [options]
   * @returns {Promise<{ ok: boolean, reason?: string }>}
   */
  static async sendMessage(chatId, text, options = {}) {
    const bot = telegramConfig.getBot();
    if (!bot) {
      return { ok: false, reason: 'BOT_NOT_CONFIGURED' };
    }
    if (!chatId) {
      return { ok: false, reason: 'CHAT_ID_MISSING' };
    }

    try {
      await bot.api.sendMessage({
        chat_id: chatId,
        text,
        ...options
      });
      return { ok: true };
    } catch (err) {
      console.error('[TelegramService] Gagal mengirim pesan Telegram:', err.message);
      return { ok: false, reason: err.message };
    }
  }

  /**
   * Mengirim pesan notifikasi ke Chat ID admin yang terdaftar di .env.
   * @param {string} text
   * @param {object} [options]
   * @returns {Promise<{ ok: boolean, reason?: string }>}
   */
  static async notifyAdmin(text, options = {}) {
    const adminChatId = telegramConfig.getAdminChatId();
    if (!adminChatId) {
      console.warn('⚠️  [TelegramService] Notifikasi dilewati (TELEGRAM_CHAT_ID belum diset).');
      return { ok: false, reason: 'ADMIN_CHAT_ID_MISSING' };
    }
    return this.sendMessage(adminChatId, text, options);
  }

  /**
   * Mengirim notifikasi pesanan baru ke Telegram admin secara aman.
   * @param {object} order
   * @returns {Promise<{ ok: boolean, reason?: string }>}
   */
  static async notifyAdminNewOrder(order) {
    if (!order) return { ok: false, reason: 'ORDER_MISSING' };
    const message = this.formatOrderNotification(order);
    return this.notifyAdmin(message);
  }

  /**
   * Mengirim notifikasi perubahan status pesanan ke Telegram admin secara aman.
   * @param {object} order
   * @returns {Promise<{ ok: boolean, reason?: string }>}
   */
  static async notifyAdminOrderStatus(order) {
    if (!order) return { ok: false, reason: 'ORDER_MISSING' };
    const message = this.formatStatusUpdateNotification(order);
    return this.notifyAdmin(message);
  }
}

module.exports = TelegramService;
