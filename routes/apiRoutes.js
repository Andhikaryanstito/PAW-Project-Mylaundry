/**
 * Router Endpoint REST API
 * Tugas Praktikum PAW Week 8 & Week 12 (Security Hardening):
 * Integrasi Database PostgreSQL, CRUD, Validasi Server-Side, & Sanitasi Input:
 * - GET    /api/status      -> Cek status aplikasi & database
 * - GET    /api/produk      -> Read / Search produk dari DB (Parameterized Query)
 * - GET    /api/produk/:id  -> Read detail satu produk dari DB
 * - POST   /api/produk      -> Create produk baru ke DB (Sanitized & Validated)
 * - PUT    /api/produk/:id  -> Update produk di DB (Sanitized & Validated)
 * - DELETE /api/produk/:id  -> Delete produk dari DB
 */

const express = require('express');
const router = express.Router();
const ApiController = require('../controllers/apiController');
const { sanitizeBody, sanitizeSearchQuery } = require('../middlewares/sanitizer');
const {
  validateProductIdParam,
  validateCreateProduct,
  validateUpdateProduct,
  validateCreateOrder,
  validateOrderStatus,
  validateCustomer,
  validateSearchQuery
} = require('../middlewares/validator');

// ========================================================
// 1. ENDPOINT WAJIB TUGAS WEEK 8, WEEK 12, & MONITORING WEEK 15
// ========================================================
router.get('/status', ApiController.getStatus);
router.get('/metrics', ApiController.getMetrics);
router.get('/produk', sanitizeSearchQuery, validateSearchQuery, ApiController.getProduk);
router.get('/produk/:id', validateProductIdParam, ApiController.getProdukById);
router.post('/produk', sanitizeBody, validateCreateProduct, ApiController.createProduk);
router.put('/produk/:id', validateProductIdParam, sanitizeBody, validateUpdateProduct, ApiController.updateProduk);
router.delete('/produk/:id', validateProductIdParam, ApiController.deleteProduk);

// ========================================================
// 2. ENDPOINT PENDUKUNG TRANSAKSI POS KASIR MYLAUNDRY
// ========================================================
router.get('/antrean', ApiController.getAntrean);
router.post('/pesanan', sanitizeBody, validateCreateOrder, ApiController.createOrder);
router.patch('/pesanan/:id/status', sanitizeBody, validateOrderStatus, ApiController.updateStatus);
router.patch('/pesanan/:id/pembayaran', sanitizeBody, ApiController.updatePaymentStatus);
router.get('/pelanggan', sanitizeSearchQuery, validateSearchQuery, ApiController.getPelanggan);
router.post('/pelanggan', sanitizeBody, validateCustomer, ApiController.createPelanggan);
router.put('/pelanggan/:id', sanitizeBody, validateCustomer, ApiController.updatePelanggan);
router.delete('/pelanggan/:id', ApiController.deletePelanggan);

// ========================================================
// 3. ENDPOINT PENGATURAN TOKO & PROFIL KASIR
// ========================================================
router.put('/pengaturan/profil', sanitizeBody, ApiController.updateProfilKasir);
router.put('/pengaturan/toko', sanitizeBody, ApiController.updateProfilToko);

module.exports = router;
