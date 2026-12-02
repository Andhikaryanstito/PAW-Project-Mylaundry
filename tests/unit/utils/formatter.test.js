import { describe, it, expect } from 'vitest';

const {
  formatCurrency,
  formatPhoneWA,
  calculateReadyTime,
} = require('../../../utils/formatter');

describe('utils/formatter', () => {
  it('memformat angka ke format mata uang Rupiah', () => {
    expect(formatCurrency(7000)).toBe('Rp 7.000');
    expect(formatCurrency('15000')).toBe('Rp 15.000');
    expect(formatCurrency('invalid')).toBe('Rp 0');
  });

  it('menormalisasi nomor HP ke format WhatsApp 62', () => {
    expect(formatPhoneWA('0812-3456-7890')).toBe('6281234567890');
    expect(formatPhoneWA('8123456789')).toBe('628123456789');
    expect(formatPhoneWA('')).toBe('');
  });

  it('menghitung estimasi waktu selesai dengan buffer antrean dan cuaca hujan', () => {
    const normal = calculateReadyTime(24, 25, false);
    expect(normal.queueBufferHours).toBe(2);
    expect(normal.weatherBufferHours).toBe(0);
    expect(normal.totalHours).toBe(26);

    const rainy = calculateReadyTime(24, 25, true);
    expect(rainy.weatherBufferHours).toBe(4);
    expect(rainy.totalHours).toBe(30);
  });
});
