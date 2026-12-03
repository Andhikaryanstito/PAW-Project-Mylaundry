/**
 * Routing Endpoint AI Assistant (Google Gemini)
 * PPAW Week 9 & Week 12 - Guardrails, XSS Protection & Rate Limiting
 * Penulis: Andhika Ryan Stito (20240140263) - Kelas D
 *
 * Endpoints:
 * - POST /api/chat        -> Mengirim pesan pengguna ke AI dan menerima respons
 * - GET  /api/chat/status -> Mengecek status layanan AI
 */

const express = require('express');
const router = express.Router();
const ChatController = require('../controllers/chat.controller');
const validateChatInput = require('../middlewares/validateChatInput');
const { chatLimiter } = require('../middlewares/rateLimiter');

// Endpoint utama AI Assistant (Wajib Tugas Week 9 + Rate Limit & XSS Guardrail Week 12)
router.post('/chat', chatLimiter, validateChatInput, ChatController.handleChat);

// Endpoint status layanan AI
router.get('/chat/status', ChatController.getStatus);

module.exports = router;
