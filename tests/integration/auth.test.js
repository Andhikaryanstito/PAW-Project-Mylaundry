import { describe, it, expect, vi, beforeEach } from 'vitest';
const request = require('supertest');
const UserModel = require('../../models/userModel');
const { validUser, loginPayload } = require('../fixtures/users');
const app = require('../../app');

describe('Integration: Auth Routes (/login, /logout, /)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('GET /login menampilkan halaman login (200)', async () => {
    const response = await request(app).get('/login');
    expect(response.status).toBe(200);
    expect(response.text).toContain('MyLaundry');
  });

  it('POST /login berhasil dengan credential yang benar dan redirect ke /', async () => {
    vi.spyOn(UserModel, 'authenticate').mockReturnValue({
      success: true,
      user: validUser,
    });

    const response = await request(app).post('/login').send(loginPayload);

    expect(response.status).toBe(302);
    expect(response.headers.location).toBe('/');
    expect(response.headers['set-cookie'][0]).toContain('mylaundry_session=');
  });

  it('POST /login gagal jika password salah', async () => {
    vi.spyOn(UserModel, 'authenticate').mockReturnValue({
      success: false,
      message: 'Kata sandi (password) yang Anda masukkan salah.',
    });

    const response = await request(app)
      .post('/login')
      .send({ username: 'sarah', password: 'salah' });

    expect(response.status).toBe(200);
    expect(response.text).toContain('Kata sandi (password) yang Anda masukkan salah.');
  });

  it('GET / tanpa cookie diarahkan ke /login (302)', async () => {
    const response = await request(app).get('/');
    expect(response.status).toBe(302);
    expect(response.headers.location).toBe('/login');
  });

  it('GET /logout menghapus sesi dan redirect ke /login', async () => {
    const response = await request(app).get('/logout');
    expect(response.status).toBe(302);
    expect(response.headers.location).toBe('/login?message=logout_success');
  });
});
