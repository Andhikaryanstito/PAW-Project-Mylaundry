import { describe, it, expect, vi } from 'vitest';

const { parseCookies, requireAuth, guestOnly } = require('../../../middlewares/auth');
const { validUser } = require('../../fixtures/users');

describe('middlewares/auth', () => {
  it('memparsing header cookie menjadi objek', () => {
    const req = {
      headers: { cookie: 'theme=dark; user=sarah' },
    };
    expect(parseCookies(req)).toEqual({ theme: 'dark', user: 'sarah' });
  });

  it('meneruskan request pada requireAuth jika cookie sesi valid', () => {
    const encoded = encodeURIComponent(JSON.stringify(validUser));
    const req = { headers: { cookie: `mylaundry_session=${encoded}` } };
    const res = { locals: {}, redirect: vi.fn() };
    const next = vi.fn();

    requireAuth(req, res, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(req.user.username).toBe('sarah');
    expect(res.redirect).not.toHaveBeenCalled();
  });

  it('mengarahkan ke /login pada requireAuth jika cookie tidak ada', () => {
    const req = { headers: {} };
    const res = { locals: {}, redirect: vi.fn() };
    const next = vi.fn();

    requireAuth(req, res, next);

    expect(res.redirect).toHaveBeenCalledWith('/login');
    expect(next).not.toHaveBeenCalled();
  });

  it('mengarahkan ke / pada guestOnly jika sudah login', () => {
    const req = { headers: { cookie: 'mylaundry_session=abc' } };
    const res = { redirect: vi.fn() };
    const next = vi.fn();

    guestOnly(req, res, next);

    expect(res.redirect).toHaveBeenCalledWith('/');
    expect(next).not.toHaveBeenCalled();
  });
});
