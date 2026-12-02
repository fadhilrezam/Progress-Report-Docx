# Progress Report Docx

Aplikasi web lokal (offline, tanpa perlu install) untuk menyusun laporan dokumentasi visual progres pekerjaan lapangan secara cepat dan otomatis ke format **Microsoft Word (`.docx`)** yang rapi, seragam, dan siap cetak 220 ppi.

![Tampilan Aplikasi Progress Report Docx](docs/app-preview.png)

---

## Cara Menggunakan (Langsung Pakai)

1. Buka file **`Dokumentasi-Visual-App.html`** dengan klik dua kali (otomatis terbuka di browser seperti Chrome, Edge, atau Brave).
2. Aplikasi berjalan **100% offline** di komputer Anda — tidak perlu koneksi internet, tidak perlu menjalankan server, dan foto tidak pernah diunggah ke internet.

---

## Fitur Utama

### 1. Header Instansi & Logo Otomatis di Setiap Halaman
- Tabel header 2 kolom dengan garis border penuh: sisi kiri untuk **Nama Instansi** (multi-baris) + **Alamat**, sisi kanan untuk judul (bawaan: `DOKUMENTASI VISUAL`).
- **Logo / Ikon Instansi**: bisa diunggah dari file (`Pilih File`) atau langsung ditempel dari clipboard (**`Tempel` / `Ctrl+V`**), mendukung PNG transparan, posisi fleksibel (tengah atas, kiri atas, kanan atas, kiri/kanan teks, tengah bawah), serta pengatur ukuran (`8–24 mm`).
- **Preset Instansi**: simpan, muat, dan hapus konfigurasi instansi agar tidak perlu mengetik ulang di laporan berikutnya.
- Seluruh menu pengaturan berada di **sidebar kiri yang bisa disembunyikan** agar navigasi daftar pekerjaan lebih lega.

### 2. Pengaturan Tata Letak Foto & Halaman Word
- **Maksimal 2 baris per halaman** (default 2 kolom × 2 baris = **4 foto/halaman**).
- **Opsi `½ Baris` / `1 Baris` per foto**: ubah foto horizontal/lebar menjadi **1 baris penuh** (merge 2 kolom), sehingga satu halaman fleksibel berisi 4, 3, atau 2 foto.
- **Keterangan Otomatis di Foto Pertama**: cukup tulis keterangan pekerjaan sekali (misal `Pembersihan ACP`) lalu unggah banyak foto sekaligus — teks keterangan otomatis hanya tampil di bawah foto pertama.
- **Spasi Bawah Seragam**: foto tanpa keterangan otomatis diberi 1 baris spasi bawah agar tidak menempel ke garis border dan tinggi baris antar halaman tetap proporsional.
- **Judul Bagian / Lokasi Opsional** (misal `Gedung Mako Utama`): otomatis memulai halaman baru agar judul lokasi tampil rapi di atas tabel.
- **Tambah Pekerjaan di Tengah**: tombol **`Tambah pekerjaan di bawah`** di setiap kartu pekerjaan untuk menyisipkan pekerjaan baru di posisi mana saja.

### 3. Ukuran, Kualitas Cetak, Margin & Format Teks
- **Tanpa Crop (Default: Fit Proporsional)**: seluruh bagian foto tampil utuh dalam ukuran kotak seragam, dilengkapi pilihan mode *Samakan Penuh*, *Auto-Crop*, rotasi `90°`, dan atur urutan foto.
- **Resolusi Cetak Seragam 220 ppi (Standar Word)**: setiap foto otomatis diseragamkan ke 220 ppi (tersedia juga pilihan **150 ppi** dan **300 ppi**) sehingga ukuran file `.docx` tetap ringan dan tajam saat dicetak.
- **Ukuran Kertas & Margin Word**: mendukung **A4 Portrait** dan **F4 / Folio Portrait** dengan preset margin **Narrow (12,7 mm)**, **Moderate**, **Normal**, dan **Custom (mm)**.
- **Format Teks Custom**: atur **Font**, **Ukuran (pt)**, dan **Bold** secara terpisah untuk *Judul Bagian/Lokasi* dan *Keterangan Pekerjaan*.

### 4. Pratinjau Langsung, Draft & Auto-Save
- **Pratinjau Halaman Word Real-Time** di sisi kanan dengan **pembatas geser (`↔`)** untuk memperbesar/memperkecil panel editor dan pratinjau.
- **Simpan & Buka Draft (`.dokvis.json`)**: simpan pekerjaan yang belum selesai ke file agar bisa dilanjutkan kapan saja atau dipindahkan ke komputer lain.
- **Auto-Save Otomatis (IndexedDB)**: perubahan terakhir otomatis tersimpan di browser sehingga tidak hilang jika tab tidak sengaja tertutup.

---

## Alur Kerja Singkat

1. Isi **Header Instansi**, logo (opsional), ukuran kertas, dan margin di sidebar kiri (lalu klik **Simpan** preset bila sering digunakan).
2. Sembunyikan sidebar kiri jika ingin fokus penuh ke daftar pekerjaan.
3. Pada setiap **Pekerjaan**, tulis *Judul bagian/lokasi* (jika perlu), tulis *Keterangan pekerjaan*, lalu tarik atau pilih beberapa foto sekaligus.
4. Gunakan tombol pada masing-masing foto untuk memutar (`↻`), mengatur urutan (`<` `>`), mengganti lebar (`½ Baris` / `1 Baris`), atau mode (`Fit` / `Penuh` / `Crop`).
5. Periksa hasil pada **Pratinjau Halaman Word**, lalu klik **`Unduh .docx`**.
6. Jika ingin dilanjutkan nanti, klik **`Simpan Draft`** untuk menyimpan file `.dokvis.json`.

---

## Pengembangan (Build Ulang dari Source Code)

Dibutuhkan **Node.js** (v18+) jika Anda ingin mengubah kode sumber dan membangun ulang file standalone `Dokumentasi-Visual-App.html`.

### Struktur Proyek
```text
Progress-Report-Docx/
├── Dokumentasi-Visual-App.html   # File standalone siap pakai (offline)
├── index.html                    # Entry HTML source
├── package.json                  # Konfigurasi & dependency (docx, vite)
├── vite.config.js                # Konfigurasi bundle single-file
├── src/
│   ├── main.js                   # Logika UI, pratinjau, preset & draft
│   ├── layout.js                 # Aturan paginasi, ukuran kertas & margin
│   ├── imageProcessor.js         # Normalisasi 220 ppi, thumbnail & kompresi
│   ├── docxGenerator.js          # Generator file Microsoft Word (.docx)
│   ├── projectStorage.js         # Simpan/buka .dokvis.json & IndexedDB auto-save
│   └── styles.css                # Tampilan aplikasi
└── dist/                         # Hasil build single-file (diabaikan di git)
```

### Perintah Pengembangan
```bash
# 1. Install dependencies
npm install

# 2. Jalankan mode development (live reload)
npm run dev

# 3. Build ulang file standalone offline
npm run build
```

Setelah `npm run build`, salin `dist/index.html` menjadi `Dokumentasi-Visual-App.html`:
```powershell
Copy-Item "dist\index.html" "Dokumentasi-Visual-App.html" -Force
```
