/**
 * ====================================================================
 * ENTRY POINT APLIKASI WEB KASIR MYLAUNDRY (PPAW - WEEK 8)
 * ====================================================================
 * Integrasi Database PostgreSQL, REST API CRUD (/api/produk), 
 * dan Middleware Logger HTTP Request dengan Arsitektur MVC.
 * 
 * Penulis: Andhika Ryan Stito
 * NIM: 20240140263
 * Kelas: PAW TI503P - Kelas D (Individu)
 * ====================================================================
 */

require('dotenv').config();
const express = require('express');
const path = require('path');
const helmet = require('helmet');

// 1. Import Konfigurasi, Database, Middleware, dan Routes
const appConfig = require('./config/appConfig');
const db = require('./config/database');
const requestLogger = require('./middlewares/logger');
const { globalLimiter } = require('./middlewares/rateLimiter');
const ApiController = require('./controllers/apiController');
const apiRoutes = require('./routes/apiRoutes');
const chatRoutes = require('./routes/chat.routes');
const webRoutes = require('./routes/webRoutes');
const { startBot } = require('./bot/bot');

// 2. Inisialisasi Express App
const app = express();
const PORT = appConfig.port;

// 2b. Security Headers & Content Security Policy (CSP) - PPAW Week 12
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", "'unsafe-inline'", 'https://cdn.tailwindcss.com'],
        scriptSrcAttr: ["'unsafe-inline'"],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
        imgSrc: ["'self'", 'data:', 'https:'],
        connectSrc: ["'self'"],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
        frameAncestors: ["'self'"]
      }
    }
  })
);

// 3. Konfigurasi View Engine (EJS)
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// 4. Pasang Built-in Middleware Express (JSON & URL-Encoded body parser dengan batas ukuran)
app.use(express.json({ limit: '100kb' }));
app.use(express.urlencoded({ extended: true, limit: '100kb' }));

// 5. Pasang Static Files
app.use(express.static(path.join(__dirname, 'public')));

// 6. Pasang Custom Middleware Logger (Wajib Tugas Week 7 & 8)
app.use(requestLogger);

// 6b. Pasang Rate Limiter Global untuk endpoint /api (PPAW Week 12)
app.use('/api', globalLimiter);

// 7. Mendaftarkan Routing Aplikasi
// Endpoint Monitoring Kesehatan & Kesiapan Server (Week 15)
app.get('/health', ApiController.getHealth);
app.get('/ready', ApiController.getReady);

// Endpoint REST API CRUD (/api/status, /api/metrics, /api/produk, dll.)
app.use('/api', apiRoutes);

// Endpoint AI Assistant Google Gemini (/api/chat) - Tugas Week 9
app.use('/api', chatRoutes);

// Endpoint Halaman Web Frontend EJS (/, /api-docs)
app.use('/', webRoutes);

// 8. Error Handler 404 Not Found
app.use((req, res, next) => {
  if (req.originalUrl.startsWith('/api')) {
    return res.status(404).json({
      status: 'error',
      message: `Endpoint API '${req.originalUrl}' tidak ditemukan.`
    });
  }
  res.status(404).send(`
    <div style="font-family:sans-serif; text-align:center; padding: 50px;">
      <h1 style="color:#e11d48;">404 - Halaman Tidak Ditemukan</h1>
      <p>Halaman yang Anda tuju tidak tersedia di server MyLaundry.</p>
      <a href="/" style="color:#2563eb; font-weight:bold;">← Kembali ke Halaman Utama</a>
    </div>
  `);
});

// 9. Global Error Handler
app.use((err, req, res, next) => {
  console.error('[Error Server]:', err.stack);
  res.status(500).json({
    status: 'error',
    message: 'Terjadi kesalahan internal pada server.',
    error: appConfig.env === 'development' ? err.message : undefined
  });
});

// 10. Menjalankan Server Express & Inisialisasi Koneksi Database
if (require.main === module) {
  app.listen(PORT, '0.0.0.0', async () => {
    console.log('==================================================================');
    console.log(`🧺  SERVER MYLAUNDRY POS (WEEK 9 - GEMINI AI INTEGRATION) BERJALAN`);
    console.log('==================================================================');
    console.log(`🌐  Alamat Frontend  : http://localhost:${PORT}`);
    console.log(`📡  Endpoint Status  : http://localhost:${PORT}/api/status`);
    console.log(`🤖  Endpoint AI Chat : http://localhost:${PORT}/api/chat (POST)`);
    console.log(`📦  CRUD Produk API  : http://localhost:${PORT}/api/produk`);
    console.log(`🧪  Interactive Docs : http://localhost:${PORT}/api-docs`);
    console.log(`📝  Middleware Logger: AKTIF (GET, POST, PUT, DELETE, Path, Status)`);
    console.log('------------------------------------------------------------------');
    await db.testConnection();
    startBot();
    console.log('==================================================================\n');
  });
}

module.exports = app;
