import { describe, expect, it } from 'vitest';
import {
  detikKeJam,
  jamKeDetik,
  persediaanAman,
  portionErrorPct,
  portionToServoMs,
  scheduleDeltaS,
  stockPercent,
} from './formulas';

describe('stockPercent — Persamaan (1)', () => {
  it('wadah penuh (d = 0) menghasilkan 100%', () => {
    expect(stockPercent(60, 0)).toBe(100);
  });

  it('wadah kosong (d = H) menghasilkan 0%', () => {
    expect(stockPercent(60, 60)).toBe(0);
  });

  it('setengah terisi (d = H/2) menghasilkan 50%', () => {
    expect(stockPercent(60, 30)).toBe(50);
  });

  it('menghitung kasus desimal sesuai rumus', () => {
    // ((60 - 12.5) / 60) * 100 = 79.1666... -> 79.17
    expect(stockPercent(60, 12.5)).toBe(79.17);
  });

  it('menjepit hasil negatif menjadi 0 (d > H)', () => {
    expect(stockPercent(60, 75)).toBe(0);
  });

  it('menjepit hasil di atas 100 menjadi 100 (d negatif)', () => {
    expect(stockPercent(60, -5)).toBe(100);
  });

  it('menolak H = 0 karena pembagian tidak terdefinisi', () => {
    expect(() => stockPercent(0, 10)).toThrow(RangeError);
  });

  it('menolak H negatif', () => {
    expect(() => stockPercent(-60, 10)).toThrow(RangeError);
  });

  it('menolak jarak yang bukan bilangan berhingga', () => {
    expect(() => stockPercent(60, Number.NaN)).toThrow(RangeError);
    expect(() => stockPercent(60, Number.POSITIVE_INFINITY)).toThrow(RangeError);
  });
});

describe('portionErrorPct — Persamaan (2)', () => {
  it('berat tepat sama target menghasilkan galat 0', () => {
    expect(portionErrorPct(250, 250)).toBe(0);
  });

  it('kelebihan 10 g dari target 250 g menghasilkan 4%', () => {
    expect(portionErrorPct(260, 250)).toBe(4);
  });

  it('kekurangan 10 g dari target 250 g tetap 4% (nilai mutlak)', () => {
    expect(portionErrorPct(240, 250)).toBe(4);
  });

  it('membulatkan dua desimal', () => {
    // |248 - 250| / 250 * 100 = 0.8
    expect(portionErrorPct(248, 250)).toBe(0.8);
    // |247 - 250| / 250 * 100 = 1.2
    expect(portionErrorPct(247, 250)).toBe(1.2);
  });

  it('menolak target 0 atau negatif', () => {
    expect(() => portionErrorPct(10, 0)).toThrow(RangeError);
    expect(() => portionErrorPct(10, -5)).toThrow(RangeError);
  });

  it('menolak berat terukur yang bukan bilangan berhingga', () => {
    expect(() => portionErrorPct(Number.NaN, 250)).toThrow(RangeError);
  });
});

describe('utilitas waktu dan servo', () => {
  it('mengubah jam menjadi detik sejak tengah malam', () => {
    expect(jamKeDetik('00:00')).toBe(0);
    expect(jamKeDetik('06:30')).toBe(23400);
    expect(jamKeDetik('17:15')).toBe(62100);
  });

  it('bolak-balik jam <-> detik tetap konsisten', () => {
    expect(detikKeJam(jamKeDetik('05:45'))).toBe('05:45:00');
  });

  it('menghitung selisih jadwal tanpa tanda', () => {
    expect(scheduleDeltaS(21600, 21604)).toBe(4);
    expect(scheduleDeltaS(21604, 21600)).toBe(4);
  });

  it('memperkirakan durasi servo dari takaran', () => {
    // 250 g pada 24.04 g/detik ~ 10.4 detik
    expect(portionToServoMs(250)).toBe(10399);
    expect(portionToServoMs(0)).toBe(0);
  });
});


describe('persediaanAman untuk formulir', () => {
  it('mengembalikan null bila tinggi wadah dikosongkan', () => {
    expect(persediaanAman(0, 12)).toBeNull();
    expect(persediaanAman(Number(''), 12)).toBeNull();
    expect(persediaanAman(-5, 12)).toBeNull();
  });

  it('mengembalikan null hanya untuk jarak yang bukan angka', () => {
    // Kolom kosong terbaca sebagai 0 = wadah penuh, sehingga sah.
    expect(persediaanAman(60, Number(''))).toBe(100);
    expect(persediaanAman(60, Number('abc'))).toBeNull();
    expect(persediaanAman(60, Number.NaN)).toBeNull();
  });

  it('tetap menghitung seperti stockPercent bila input valid', () => {
    expect(persediaanAman(60, 12)).toBe(stockPercent(60, 12));
  });
});
