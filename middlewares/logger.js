/**
 * Middleware Logger HTTP Request & Performance Monitoring
 * Tugas Praktikum PAW - Week 7 & Week 15
 *
 * Mencatat setiap HTTP request secara terstruktur (JSON) dengan:
 * - X-Request-Id unik pada header respons dan log
 * - response_time_ms (durasi pemrosesan request)
 * - HTTP status, method, dan path (tanpa query string sensitif)
 * - Perekaman metrik p50/p95/p99 & error 5xx ke MetricsService
 */

const crypto = require('crypto');
const MetricsService = require('../services/metrics.service');

/**
 * Menghasilkan Request ID unik untuk pelacakan request.
 * @param {import('express').Request} req
 * @returns {string}
 */
function resolveRequestId(req) {
  const incoming = req.headers && req.headers['x-request-id'];
  if (typeof incoming === 'string' && incoming.trim()) {
    return incoming.trim().slice(0, 64);
  }
  return `req-${crypto.randomUUID().slice(0, 8)}`;
}

/**
 * Mengambil path request yang aman untuk dicatat di log (menghapus query sensitif).
 * @param {import('express').Request} req
 * @returns {string}
 */
function getSafeLogPath(req) {
  const rawUrl = req.originalUrl || req.url || '/';
  const [pathname] = rawUrl.split('?');
  return pathname || '/';
}

/**
 * Middleware logging terstruktur dan pengukuran performa request.
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 * @returns {void}
 */
function requestLogger(req, res, next) {
  const startNs = process.hrtime.bigint();
  const requestId = resolveRequestId(req);

  req.requestId = requestId;
  res.setHeader('X-Request-Id', requestId);

  res.on('finish', () => {
    const durationMs = Math.round(Number(process.hrtime.bigint() - startNs) / 1e6 * 100) / 100;
    const statusCode = res.statusCode;

    MetricsService.recordRequest(statusCode, durationMs);

    const logEntry = {
      timestamp: new Date().toISOString(),
      request_id: requestId,
      method: req.method,
      path: getSafeLogPath(req),
      status: statusCode,
      response_time_ms: durationMs
    };

    console.log(JSON.stringify(logEntry));
  });

  next();
}

module.exports = requestLogger;
