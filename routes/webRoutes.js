/**
 * Router Halaman Web (Frontend EJS)
 * Menghubungkan URL browser ke Controller View, Autentikasi, & Security Lab Week 12
 */

const express = require('express');
const router = express.Router();
const PageController = require('../controllers/pageController');
const AuthController = require('../controllers/authController');
const { requireAuth, guestOnly } = require('../middlewares/auth');
const { loginLimiter } = require('../middlewares/rateLimiter');
const { sanitizeBody } = require('../middlewares/sanitizer');
const { validateLogin } = require('../middlewares/validator');

// Halaman Login & Logout Kasir (Dilengkapi Rate Limiter Brute-Force & Validasi Server-Side)
router.get('/login', guestOnly, AuthController.getLoginPage);
router.post('/login', loginLimiter, sanitizeBody, validateLogin, AuthController.postLogin);
router.get('/logout', AuthController.logout);

// Halaman utama kasir MyLaundry (Diproteksi: harus login terlebih dahulu)
router.get('/', requireAuth, PageController.getHomePage);

// Halaman pengujian REST API & Middleware Logger
router.get('/api-docs', PageController.getApiDocsPage);

// Halaman Laboratorium Pengujian Keamanan Week 12 (HTML Escaping & Sanitasi Input)
router.get('/security-lab', PageController.getSecurityLabPage);

module.exports = router;
