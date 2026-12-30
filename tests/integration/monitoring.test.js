import { describe, it, expect, vi, beforeEach } from 'vitest';
const request = require('supertest');

const app = require('../../app');
const db = require('../../config/database');
const MetricsService = require('../../services/metrics.service');

describe('Integration: Monitoring, Logging & Validation (PPAW Week 15)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    MetricsService.reset();
  });

  it('GET /health mengembalikan status 200 ok beserta header X-Request-Id', async () => {
    const res = await request(app).get('/health');

    expect(res.status).toBe(200);
    expect(res.headers['x-request-id']).toMatch(/^req-/);
    expect(res.body).toEqual(
      expect.objectContaining({
        status: 'ok',
        requestId: res.headers['x-request-id']
      })
    );
  });

  it('GET /ready mengembalikan 200 ready saat PostgreSQL terhubung', async () => {
    vi.spyOn(db, 'query').mockResolvedValue({ rows: [{ '?column?': 1 }] });

    const res = await request(app).get('/ready');

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ready');
    expect(res.body.database.status).toBe('connected');
  });

  it('GET /ready mengembalikan 503 not_ready saat PostgreSQL bermasalah', async () => {
    vi.spyOn(db, 'query').mockRejectedValue(new Error('Connection refused'));

    const res = await request(app).get('/ready');

    expect(res.status).toBe(503);
    expect(res.body.status).toBe('not_ready');
    expect(res.body.database.status).toBe('disconnected');
  });

  it('GET /api/metrics mengembalikan metrik p50, p95, p99, totalRequests, dan memoryUsage', async () => {
    await request(app).get('/health');
    await request(app).get('/health');

    const res = await request(app).get('/api/metrics');

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('success');
    expect(res.body.data.totalRequests).toBeGreaterThanOrEqual(2);
    expect(res.body.data.latencyMs).toEqual(
      expect.objectContaining({
        p50: expect.any(Number),
        p95: expect.any(Number),
        p99: expect.any(Number)
      })
    );
    expect(res.body.data.memoryUsage).toEqual(
      expect.objectContaining({
        rssMb: expect.any(Number),
        heapUsedMb: expect.any(Number)
      })
    );
  });

  it('PATCH /api/pesanan/:id/status menolak input kosong atau hanya spasi dengan 400', async () => {
    const emptyRes = await request(app)
      .patch('/api/pesanan/%23ORD-102/status')
      .send({ status: '   ' });

    expect(emptyRes.status).toBe(400);
    expect(emptyRes.body.status).toBe('error');

    const invalidRes = await request(app)
      .patch('/api/pesanan/%23ORD-102/status')
      .send({ status: 'StatusNgaco' });

    expect(invalidRes.status).toBe(400);
    expect(invalidRes.body.message).toContain('Status pesanan tidak valid');
  });
});
