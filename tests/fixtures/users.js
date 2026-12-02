module.exports = {
  validUser: {
    id: 'USR-001',
    username: 'sarah',
    email: 'sarah@mylaundry.com',
    name: 'Sarah Anggraini',
    role: 'Kasir & Pemilik Toko',
    avatar: 'SA',
    branch: 'Bantul, Yogyakarta',
  },
  loginPayload: {
    username: 'sarah',
    password: 'password',
  },
  sampleProducts: [
    {
      id: 1,
      kode: 'SVC-001',
      nama: 'Cuci Reguler',
      harga: 7000,
      kategori: 'Kiloan',
      satuan: 'kg',
      estimasi_jam: 48,
      durasi_label: '2 - 3 Hari',
      deskripsi: 'Cuci bersih, wangi, dan setrika rapi.',
    },
    {
      id: 2,
      kode: 'SVC-002',
      nama: 'Cuci Kilat',
      harga: 10000,
      kategori: 'Kiloan',
      satuan: 'kg',
      estimasi_jam: 24,
      durasi_label: '1 Hari (24 Jam)',
      deskripsi: 'Pilihan cepat selesai dalam 24 jam.',
    },
  ],
};
