/**
 * ====================================================================
 * MIDDLEWARE RATE LIMITER (PPAW - WEEK 12)
 * ====================================================================
 * Melindungi aplikasi dari serangan DoS, spam request, dan Brute-Force
 * password menggunakan express-rate-limit.
 *
 * - globalLimiter : Pembatasan request global untuk semua endpoint API
 * - loginLimiter  : Pembatasan percobaan gagal login (Brute-Force protection)
 * - chatLimiter   : Pembatasan spam request ke endpoint Gemini AI (/api/chat)
 *
 * Penulis: Andhika Ryan Stito (20240140263) - Kelas D
 * ====================================================================
 */

const rateLimit = require('express-rate-limit');
const appConfig = require('../config/appConfig');

const isTestEnv = () => process.env.NODE_ENV === 'test' || process.env.VITEST === 'true';

/**
 * Rate Limiter Global untuk seluruh endpoint /api
 * Maksimal 200 request per 15 menit per IP
 */
const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 menit
  max: 200,
  standardHeaders: true,
  legacyHeaders: false,
  skip: isTestEnv,
  message: {
    status: 'error',
    message: 'Terlalu banyak permintaan dari IP ini. Silakan coba lagi setelah beberapa menit.'
  }
});

/**
 * Rate Limiter Khusus Endpoint Login (POST /login)
 * Mencegah Brute-Force password: maks 5 percobaan gagal per 5 menit
 */
const loginLimiter = rateLimit({
  windowMs: 5 * 60 * 1000, // 5 menit
  max: 5,
  skipSuccessfulRequests: true,
  requestWasSuccessful: (req, res) => res.statusCode === 302,
  standardHeaders: true,
  legacyHeaders: false,
  skip: isTestEnv,
  handler: (req, res) => {
    if (req.accepts('html')) {
      return res.status(429).render('login', {
        title: 'Masuk Kasir - MyLaundry POS',
        appConfig,
        error: 'Terlalu banyak percobaan login gagal (maks. 5 kali). Silakan tunggu 5 menit sebelum mencoba lagi.',
        message: null
      });
    }
    return res.status(429).json({
      status: 'error',
      message: 'Terlalu banyak percobaan login gagal. Silakan tunggu 5 menit.'
    });
  }
});

/**
 * Rate Limiter Khusus Endpoint AI Chat (POST /api/chat)
 * Maksimal 20 pesan per menit per IP
 */
const chatLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 menit
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  skip: isTestEnv,
  message: {
    success: false,
    message: 'Terlalu banyak pesan ke Sarah AI dalam 1 menit. Silakan tunggu sebentar sebelum mengirim pesan lagi.'
  }
});

module.exports = {
  globalLimiter,
  loginLimiter,
  chatLimiter
};
