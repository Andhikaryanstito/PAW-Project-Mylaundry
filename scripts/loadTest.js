/**
 * Script Uji Beban (Load Testing) Server HTTP MyLaundry
 * PPAW Week 15 - Pengukuran p50, p95, p99, RPS, dan Rekap HTTP Status
 *
 * Penggunaan:
 *   node scripts/loadTest.js
 *   node scripts/loadTest.js --url=http://localhost:3000 --requests=200 --concurrency=20 --endpoints=/health,/
 */

const DEFAULT_BASE_URL = 'http://localhost:3000';
const DEFAULT_REQUESTS = 200;
const DEFAULT_CONCURRENCY = 20;
const DEFAULT_ENDPOINTS = ['/health', '/'];

/**
 * Mem-parsing argumen CLI (--key=value).
 * @param {string[]} argv - Daftar argumen proses Node.js.
 * @returns {{ baseUrl: string, totalRequests: number, concurrency: number, endpoints: string[] }}
 */
function parseCliArgs(argv) {
  const args = {};
  for (const item of argv) {
    if (!item.startsWith('--')) continue;
    const [key, val] = item.slice(2).split('=');
    args[key] = val;
  }

  const baseUrl = (args.url || DEFAULT_BASE_URL).replace(/\/+$/, '');
  const totalRequests = Math.max(1, parseInt(args.requests || DEFAULT_REQUESTS, 10) || DEFAULT_REQUESTS);
  const concurrency = Math.max(1, parseInt(args.concurrency || DEFAULT_CONCURRENCY, 10) || DEFAULT_CONCURRENCY);
  const endpoints = args.endpoints
    ? args.endpoints.split(',').map((e) => e.trim()).filter(Boolean)
    : DEFAULT_ENDPOINTS;

  return { baseUrl, totalRequests, concurrency, endpoints };
}

/**
 * Menghitung persentil latensi dari array durasi terurut.
 * @param {number[]} sortedDurations - Array durasi (ms) terurut menaik.
 * @param {number} percentile - Persentil target (50, 95, 99).
 * @returns {number}
 */
function calcPercentile(sortedDurations, percentile) {
  if (sortedDurations.length === 0) return 0;
  const idx = Math.ceil((percentile / 100) * sortedDurations.length) - 1;
  const safeIdx = Math.max(0, Math.min(idx, sortedDurations.length - 1));
  return Math.round(sortedDurations[safeIdx] * 100) / 100;
}

/**
 * Menjalankan uji beban HTTP paralel terhadap satu endpoint target.
 * @param {string} baseUrl - Base URL server target.
 * @param {string} endpoint - Path endpoint yang diuji.
 * @param {number} totalRequests - Total request yang dikirim.
 * @param {number} concurrency - Jumlah worker paralel.
 * @returns {Promise<object>} Ringkasan hasil uji beban endpoint.
 */
async function runEndpointLoadTest(baseUrl, endpoint, totalRequests, concurrency) {
  const targetUrl = `${baseUrl}${endpoint.startsWith('/') ? endpoint : '/' + endpoint}`;
  const durations = [];
  const statusMap = {};
  let timeouts = 0;
  let networkErrors = 0;
  let cursor = 0;

  const startedAtNs = process.hrtime.bigint();

  async function worker() {
    while (true) {
      const current = cursor;
      cursor += 1;
      if (current >= totalRequests) break;

      const reqStartNs = process.hrtime.bigint();
      try {
        const response = await fetch(targetUrl, {
          redirect: 'manual',
          signal: AbortSignal.timeout(10000)
        });
        const elapsedMs = Number(process.hrtime.bigint() - reqStartNs) / 1e6;
        durations.push(elapsedMs);
        const code = String(response.status);
        statusMap[code] = (statusMap[code] || 0) + 1;
      } catch (err) {
        const elapsedMs = Number(process.hrtime.bigint() - reqStartNs) / 1e6;
        durations.push(elapsedMs);
        if (err && err.name === 'TimeoutError') {
          timeouts += 1;
        } else {
          networkErrors += 1;
        }
      }
    }
  }

  const workerCount = Math.min(concurrency, totalRequests);
  await Promise.all(Array.from({ length: workerCount }, () => worker()));

  const totalTimeSec = Math.max(0.001, Number(process.hrtime.bigint() - startedAtNs) / 1e9);
  const sorted = [...durations].sort((a, b) => a - b);

  return {
    endpoint,
    totalRequests,
    concurrency: workerCount,
    p50: calcPercentile(sorted, 50),
    p95: calcPercentile(sorted, 95),
    p99: calcPercentile(sorted, 99),
    rps: Math.round((totalRequests / totalTimeSec) * 100) / 100,
    totalTimeSec: Math.round(totalTimeSec * 100) / 100,
    statusMap,
    timeouts,
    networkErrors
  };
}

/**
 * Menampilkan tabel hasil load test dan rekapitulasi HTTP status ke console.
 * @returns {Promise<void>}
 */
async function main() {
  const { baseUrl, totalRequests, concurrency, endpoints } = parseCliArgs(process.argv.slice(2));

  console.log('==================================================================');
  console.log('🚀  LOAD TESTING MYLAUNDRY POS (PPAW WEEK 15)');
  console.log('==================================================================');
  console.log(`Target URL  : ${baseUrl}`);
  console.log(`Requests    : ${totalRequests} per endpoint`);
  console.log(`Concurrency : ${concurrency}`);
  console.log(`Endpoints   : ${endpoints.join(', ')}`);
  console.log('------------------------------------------------------------------\n');

  const results = [];
  for (const endpoint of endpoints) {
    const res = await runEndpointLoadTest(baseUrl, endpoint, totalRequests, concurrency);
    results.push(res);
  }

  console.log('| Endpoint | p50 (ms) | p95 (ms) | p99 (ms) | RPS | HTTP Status |');
  console.log('| :--- | ---: | ---: | ---: | ---: | :--- |');
  for (const r of results) {
    const statusText = Object.entries(r.statusMap)
      .map(([code, count]) => `${code}: ${count}`)
      .concat(r.timeouts > 0 ? [`timeout: ${r.timeouts}`] : [])
      .concat(r.networkErrors > 0 ? [`net_err: ${r.networkErrors}`] : [])
      .join(', ');
    console.log(`| ${r.endpoint} | ${r.p50} ms | ${r.p95} ms | ${r.p99} ms | ${r.rps} | ${statusText} |`);
  }

  let count2xx = 0;
  let count3xx = 0;
  let count4xx = 0;
  let count5xx = 0;
  let countTimeout = 0;
  let countNetErr = 0;

  for (const r of results) {
    countTimeout += r.timeouts;
    countNetErr += r.networkErrors;
    for (const [codeStr, count] of Object.entries(r.statusMap)) {
      const code = parseInt(codeStr, 10);
      if (code >= 200 && code < 300) count2xx += count;
      else if (code >= 300 && code < 400) count3xx += count;
      else if (code >= 400 && code < 500) count4xx += count;
      else if (code >= 500) count5xx += count;
    }
  }

  console.log('\nRekapitulasi Status:');
  console.log(`- 2xx Success  : ${count2xx}`);
  console.log(`- 3xx Redirect : ${count3xx}`);
  console.log(`- 4xx Client   : ${count4xx}`);
  console.log(`- 5xx Server   : ${count5xx}`);
  console.log(`- Timeout      : ${countTimeout}`);
  console.log(`- Net Error    : ${countNetErr}`);
  console.log('==================================================================');
}

if (require.main === module) {
  main().catch((err) => {
    console.error('[LoadTest Error]:', err.message);
    process.exit(1);
  });
}

module.exports = { parseCliArgs, calcPercentile, runEndpointLoadTest };
