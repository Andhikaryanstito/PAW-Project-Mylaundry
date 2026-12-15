/**
 * Controller Chat AI Assistant (Google Gemini)
 * PPAW Week 9 - Project Berkelanjutan
 * Penulis: Andhika Ryan Stito (20240140263) - Kelas D
 */

const GeminiService = require('../services/gemini.service');

class ChatController {
  /**
   * Menangani request pesan pengguna dan mengembalikan respons AI
   * Endpoint: POST /api/chat
   * Body: { "message": "Pertanyaan pengguna..." }
   */
  static async handleChat(req, res) {
    try {
      // Ambil pesan yang sudah dibersihkan dan divalidasi oleh middleware
      const message = req.cleanMessage || req.body.message;

      // Panggil Gemini Service untuk memproses context dan generate response
      const startedAt = Date.now();
      const result = await GeminiService.generateReply(message);
      const elapsedMs = Date.now() - startedAt;

      const isStructured = result && typeof result === 'object';
      const reply = isStructured ? result.reply : result;
      const meta = isStructured
        ? {
            source: result.source,
            model: result.model,
            latencyMs: result.latencyMs ?? elapsedMs,
            usage: result.usage || null
          }
        : undefined;

      // Kembalikan format respons terstruktur beserta metadata performa jika tersedia
      return res.status(200).json({
        success: true,
        data: {
          reply,
          timestamp: new Date().toISOString(),
          ...(meta ? { meta } : {})
        }
      });
    } catch (error) {
      const safeMessage = (error.message || 'Gagal memproses permintaan chat ke Gemini AI.')
        .replace(/AIza[0-9A-Za-z_-]{20,}/g, '[REDACTED]');
      console.error('[ChatController Error]:', safeMessage);

      const statusCode = error.statusCode || 500;
      const errorPayload = {
        success: false,
        message: safeMessage
      };
      if (error.code) {
        errorPayload.code = error.code;
      }
      return res.status(statusCode).json(errorPayload);
    }
  }

  /**
   * Endpoint opsional untuk mengecek status konfigurasi AI
   * GET /api/chat/status
   */
  static async getStatus(req, res) {
    const { getModel, isConfigured } = require('../config/gemini');
    const configured = isConfigured();
    return res.status(200).json({
      success: true,
      data: {
        service: 'Google Gemini AI Assistant',
        model: getModel(),
        configured,
        status: configured ? 'Online & Ready' : 'Not Configured (API Key Missing)'
      }
    });
  }
}

module.exports = ChatController;
