/**
 * Konfigurasi Telegram Bot (Long Polling - node-telegram-bot-api v2)
 * PPAW Week 14 - Integrasi Telegram Bot pada Aplikasi Web MyLaundry
 *
 * Menggunakan mekanisme Long Polling agar bot dapat berjalan di localhost
 * tanpa memerlukan domain publik HTTPS / webhook.
 */

const { Bot } = require('node-telegram-bot-api');

let botInstance = null;
let pollingStarted = false;

const PLACEHOLDER_VALUES = new Set([
  '',
  'your_telegram_bot_token_here',
  'your_bot_token',
  'isi-token-dari-botfather',
  'your_telegram_chat_id_here',
  'your_chat_id',
  'isi-chat-id-admin'
]);

/**
 * Mengambil token bot Telegram dari environment variable.
 * @returns {string}
 */
function getBotToken() {
  const token = (process.env.TELEGRAM_BOT_TOKEN || '').trim();
  return PLACEHOLDER_VALUES.has(token) ? '' : token;
}

/**
 * Mengambil Chat ID admin dari environment variable.
 * Mendukung TELEGRAM_CHAT_ID maupun ADMIN_TELEGRAM_CHAT_ID.
 * @returns {string}
 */
function getAdminChatId() {
  const chatId = (process.env.TELEGRAM_CHAT_ID || process.env.ADMIN_TELEGRAM_CHAT_ID || '').trim();
  return PLACEHOLDER_VALUES.has(chatId) ? '' : chatId;
}

/**
 * Mengecek apakah kredensial bot sudah terkonfigurasi.
 * @returns {boolean}
 */
function isConfigured() {
  return Boolean(getBotToken());
}

/**
 * Memvalidasi apakah pengirim pesan adalah admin yang terdaftar.
 * @param {string|number} chatId
 * @returns {boolean}
 */
function isAdminChat(chatId) {
  const adminChatId = getAdminChatId();
  if (!adminChatId || chatId === undefined || chatId === null) {
    return false;
  }
  return String(chatId).trim() === adminChatId;
}

/**
 * Inisialisasi instance Bot singleton.
 * Polling hanya dijalankan secara eksplisit oleh startPolling().
 * @returns {Bot|null}
 */
function initBot() {
  if (process.env.NODE_ENV === 'test') {
    return botInstance;
  }

  if (botInstance) {
    return botInstance;
  }

  const token = getBotToken();
  if (!token) {
    return null;
  }

  botInstance = new Bot(token);
  return botInstance;
}

/**
 * Memulai Long Polling bot (hanya satu proses polling aktif per token).
 * @returns {Bot|null}
 */
function startPolling() {
  const bot = initBot();
  if (!bot) {
    console.warn('⚠️  [Telegram] TELEGRAM_BOT_TOKEN belum diset di .env, bot polling tidak dijalankan.');
    return null;
  }

  if (!pollingStarted && typeof bot.startPolling === 'function') {
    pollingStarted = true;
    bot.startPolling().catch((err) => {
      pollingStarted = false;
      console.error('[TelegramBot] Polling terhenti:', err.message);
    });
  }

  return bot;
}

/**
 * Mengambil instance bot aktif (tanpa menyalakan polling otomatis).
 * @returns {Bot|null}
 */
function getBot() {
  return initBot();
}

/**
 * Mengganti instance bot (digunakan untuk unit testing/mocking).
 * @param {object|null} customBot
 */
function setBotInstance(customBot) {
  botInstance = customBot;
  pollingStarted = false;
}

module.exports = {
  getBotToken,
  getAdminChatId,
  isConfigured,
  isAdminChat,
  initBot,
  startPolling,
  getBot,
  setBotInstance
};
