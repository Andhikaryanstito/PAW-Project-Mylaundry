/**
 * ====================================================================
 * MIDDLEWARE SANITASI INPUT & HTML ESCAPING (PPAW - WEEK 12)
 * ====================================================================
 * Menormalisasi dan membersihkan input pengguna sebelum divalidasi
 * atau disimpan ke database PostgreSQL:
 * - Menghapus spasi berlebih di awal, akhir, dan tengah teks
 * - Menghapus tag HTML / script berbahaya tanpa merusak makna teks valid
 * - Menormalisasi format email (lowercase & trim)
 * - Menyediakan utilitas escapeHtml & safeJson untuk pencegahan XSS
 *
 * Penulis: Andhika Ryan Stito (20240140263) - Kelas D
 * ====================================================================
 */

/**
 * Mengubah karakter khusus HTML menjadi HTML entity (Output Escaping)
 * @param {string} value
 * @returns {string}
 */
function escapeHtml(value) {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;');
}

/**
 * Serialisasi JSON yang aman untuk disisipkan ke dalam tag <script> EJS
 * Mencegah breakout tag </script> melalui data dari database
 * @param {*} data
 * @returns {string}
 */
function safeJson(data) {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

/**
 * Sanitasi input teks biasa:
 * 1. Menghapus null byte (\0)
 * 2. Menghapus blok <script>...</script> dan <style>...</style> beserta isinya
 * 3. Menghapus markup/tag HTML lainnya (misal: <b>tes</b> -> tes)
 * 4. Menghapus spasi di awal & akhir serta menormalisasi spasi ganda
 * @param {string} value
 * @returns {string}
 */
function sanitizeText(value) {
  if (typeof value !== 'string') return value;
  return value
    .replace(/\0/g, '')
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '')
    .replace(/<\/?[^>]+(>|$)/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Normalisasi alamat email (trim, hapus tag HTML, ubah ke huruf kecil)
 * @param {string} value
 * @returns {string}
 */
function sanitizeEmail(value) {
  if (typeof value !== 'string') return value;
  return sanitizeText(value).toLowerCase();
}

// Field yang tidak boleh diubah isinya oleh sanitizer umum (seperti password)
const EXCLUDED_FIELDS = new Set(['password', 'confirmPassword', 'rawPayload']);
const EMAIL_FIELDS = new Set(['email']);

/**
 * Middleware Express untuk mensanitasi semua field string pada req.body
 * Menyimpan salinan mentah pada req.rawBodySnapshot untuk keperluan audit/perbandingan
 */
function sanitizeBody(req, res, next) {
  if (req.body && typeof req.body === 'object' && !Array.isArray(req.body)) {
    const snapshot = {};

    for (const [key, val] of Object.entries(req.body)) {
      if (EXCLUDED_FIELDS.has(key)) continue;

      if (typeof val === 'string') {
        snapshot[key] = val;
        if (EMAIL_FIELDS.has(key)) {
          req.body[key] = sanitizeEmail(val);
        } else {
          req.body[key] = sanitizeText(val);
        }
      }
    }

    req.rawBodySnapshot = snapshot;
  }

  next();
}

/**
 * Middleware Express untuk mensanitasi parameter query pencarian (trim & hapus null byte)
 * Catatan: tidak menghapus tanda kutip (') agar query pencarian tetap akurat dan
 * pengujian SQL Injection tetap menguji parameterized query secara nyata.
 */
function sanitizeSearchQuery(req, res, next) {
  if (req.query && typeof req.query.q === 'string') {
    req.query.q = req.query.q.replace(/\0/g, '').trim();
  }
  next();
}

module.exports = {
  escapeHtml,
  safeJson,
  sanitizeText,
  sanitizeEmail,
  sanitizeBody,
  sanitizeSearchQuery
};
