/**
 * Service Pengumpulan Metrik Performa Backend
 * PPAW Week 15 - Performance Monitoring (p50, p95, p99, Total Request, Error 5xx, Memory)
 */

const MAX_LATENCY_SAMPLES = 5000;

class MetricsService {
  static startedAt = Date.now();
  static totalRequests = 0;
  static error5xx = 0;
  static error4xx = 0;
  static statusCounts = {};
  static durationsMs = [];

  /**
   * Mencatat hasil eksekusi satu HTTP request ke buffer metrik.
   * @param {number} statusCode - Kode status HTTP respons.
   * @param {number} durationMs - Durasi pemrosesan request dalam milidetik.
   * @returns {void}
   */
  static recordRequest(statusCode, durationMs) {
    this.totalRequests += 1;

    const codeKey = String(statusCode);
    this.statusCounts[codeKey] = (this.statusCounts[codeKey] || 0) + 1;

    if (statusCode >= 500) {
      this.error5xx += 1;
    } else if (statusCode >= 400) {
      this.error4xx += 1;
    }

    const numericDuration = Number.isFinite(durationMs) && durationMs >= 0 ? durationMs : 0;
    this.durationsMs.push(numericDuration);
    if (this.durationsMs.length > MAX_LATENCY_SAMPLES) {
      this.durationsMs.shift();
    }
  }

  /**
   * Menghitung nilai persentil latensi (p50, p95, p99) dari sampel durasi.
   * @param {number[]} sortedValues - Array angka yang sudah diurutkan menaik.
   * @param {number} percentile - Persentil target (0 - 100).
   * @returns {number} Nilai persentil dibulatkan 2 angka desimal.
   */
  static computePercentile(sortedValues, percentile) {
    if (!sortedValues || sortedValues.length === 0) {
      return 0;
    }
    const index = Math.ceil((percentile / 100) * sortedValues.length) - 1;
    const bounded = Math.max(0, Math.min(index, sortedValues.length - 1));
    return Math.round(sortedValues[bounded] * 100) / 100;
  }

  /**
   * Menghasilkan ringkasan metrik performa server saat ini.
   * @returns {object} Ringkasan metrik latensi, jumlah request, status HTTP, error 5xx, dan memori.
   */
  static getSummary() {
    const sorted = [...this.durationsMs].sort((a, b) => a - b);
    const avgMs = sorted.length > 0
      ? Math.round((sorted.reduce((sum, val) => sum + val, 0) / sorted.length) * 100) / 100
      : 0;
    const mem = process.memoryUsage();

    return {
      uptimeSeconds: Math.floor((Date.now() - this.startedAt) / 1000),
      totalRequests: this.totalRequests,
      error4xx: this.error4xx,
      error5xx: this.error5xx,
      statusCounts: { ...this.statusCounts },
      latencyMs: {
        p50: this.computePercentile(sorted, 50),
        p95: this.computePercentile(sorted, 95),
        p99: this.computePercentile(sorted, 99),
        avg: avgMs,
        sampleSize: sorted.length
      },
      memoryUsage: {
        rssMb: Math.round((mem.rss / 1024 / 1024) * 100) / 100,
        heapUsedMb: Math.round((mem.heapUsed / 1024 / 1024) * 100) / 100,
        heapTotalMb: Math.round((mem.heapTotal / 1024 / 1024) * 100) / 100
      },
      timestamp: new Date().toISOString()
    };
  }

  /**
   * Mereset seluruh data metrik (berguna untuk pengujian otomatis).
   * @returns {void}
   */
  static reset() {
    this.startedAt = Date.now();
    this.totalRequests = 0;
    this.error5xx = 0;
    this.error4xx = 0;
    this.statusCounts = {};
    this.durationsMs = [];
  }
}

module.exports = MetricsService;
