import { describe, it, expect, vi, beforeEach } from 'vitest';

const UserModel = require('../../../models/userModel');
const AuthController = require('../../../controllers/authController');
const { validUser, loginPayload } = require('../../fixtures/users');

function createRes() {
  return {
    render: vi.fn(),
    redirect: vi.fn(),
    setHeader: vi.fn(),
  };
}

describe('authController', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('merender halaman login dengan pesan error jika username/password kosong', () => {
    const res = createRes();

    AuthController.postLogin({ body: { username: '', password: '' } }, res);

    expect(res.render).toHaveBeenCalledWith(
      'login',
      expect.objectContaining({
        error: 'Harap isi username/email dan kata sandi.',
      }),
    );
  });

  it('merender halaman login dengan error jika autentikasi gagal', () => {
    vi.spyOn(UserModel, 'authenticate').mockReturnValue({
      success: false,
      message: 'Kata sandi (password) yang Anda masukkan salah.',
    });
    const res = createRes();

    AuthController.postLogin({ body: { username: 'sarah', password: 'salah' } }, res);

    expect(res.render).toHaveBeenCalledWith(
      'login',
      expect.objectContaining({
        error: 'Kata sandi (password) yang Anda masukkan salah.',
      }),
    );
  });

  it('mengatur cookie session dan redirect ke "/" saat login berhasil', () => {
    vi.spyOn(UserModel, 'authenticate').mockReturnValue({
      success: true,
      user: validUser,
    });
    const res = createRes();

    AuthController.postLogin({ body: loginPayload }, res);

    expect(res.setHeader).toHaveBeenCalledWith(
      'Set-Cookie',
      expect.stringContaining('mylaundry_session='),
    );
    expect(res.redirect).toHaveBeenCalledWith('/');
  });

  it('menghapus cookie dan redirect ke /login saat logout', () => {
    const res = createRes();

    AuthController.logout({}, res);

    expect(res.setHeader).toHaveBeenCalledWith(
      'Set-Cookie',
      expect.stringContaining('Max-Age=0'),
    );
    expect(res.redirect).toHaveBeenCalledWith('/login?message=logout_success');
  });
});
