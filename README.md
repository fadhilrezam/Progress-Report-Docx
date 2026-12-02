# Progress Report Docx

Aplikasi praktis untuk menyusun **laporan dokumentasi foto progres pekerjaan lapangan** ke format **Microsoft Word (`.docx`)** secara otomatis—rapi, seragam, dan siap cetak tanpa perlu resize atau merapikan foto satu per satu di Word.

![Tampilan Aplikasi Progress Report Docx](docs/app-preview.png)

---

## Cara Mulai Menggunakan (Tanpa Install!)

Anda **tidak perlu menginstall aplikasi apa pun** dan **tidak butuh koneksi internet**:

1. Unduh file **[`Dokumentasi-Visual-App.html`](Dokumentasi-Visual-App.html)** dari halaman ini (klik file tersebut → klik tombol **Download raw file** di pojok kanan atas).
2. Simpan file tersebut di komputer Anda (misalnya di Desktop atau folder dokumen kerja).
3. **Klik dua kali** file `Dokumentasi-Visual-App.html` — aplikasi akan langsung terbuka di browser (Chrome, Microsoft Edge, atau Brave) dan siap dipakai.

> **Aman & Privat:** Semua foto dan data diproses langsung di komputer Anda sendiri, tidak pernah dikirim ke internet.

---

## Panduan Penggunaan Langkah demi Langkah

### 1. Atur Header Instansi & Dokumen (Sidebar Kiri)
Header yang Anda isi di sidebar kiri akan **muncul otomatis di setiap halaman Word**:
- **Logo / Ikon Instansi (Opsional):** Klik **`Pilih File`** untuk ambil dari folder, atau cukup salin gambar dari mana saja lalu klik **`Tempel`** / tekan **`Ctrl+V`**. Anda juga bisa mengatur posisi logo (tengah atas, kiri, kanan, dll.) dan ukurannya.
- **Nama Instansi & Alamat:** Ketik nama instansi (bisa beberapa baris) dan alamatnya.
- **Preset Instansi:** Jika sering membuat laporan untuk instansi yang sama, klik **`Simpan`** pada bagian Preset agar lain kali tinggal pilih tanpa mengetik ulang.
- **Kertas, Margin & Format Teks:** Pilih ukuran kertas (**A4** atau **F4/Folio**), pilih **Margin** seperti di Word (*Narrow*, *Moderate*, *Normal*, atau *Custom*), serta atur **Font**, **Ukuran (pt)**, dan **Bold** untuk judul bagian dan keterangan pekerjaan.
- **Sembunyikan Sidebar:** Setelah selesai mengatur header, klik tombol **`<`** di sidebar (atau ikon sidebar di pojok kiri atas) supaya layar lebih lega saat menyusun foto.

### 2. Isi Daftar Pekerjaan & Unggah Foto
- **Judul Bagian / Lokasi (Opsional):** Isi jika ingin memberi judul area/gedung di atas tabel (misalnya `Gedung Utama`). Bagian baru akan otomatis dimulai di halaman baru.
- **Keterangan Pekerjaan:** Cukup tulis **satu kali** per pekerjaan (misalnya `Pembersihan Fasad ACP`). Meski Anda mengunggah 8 foto sekaligus, keterangan otomatis **hanya ditulis di bawah foto pertama**.
- **Unggah Foto Sekaligus:** Klik area unggah atau tarik (*drag & drop*) banyak foto sekaligus dari folder komputer Anda.
- **Tambah Pekerjaan di Tengah / Bawah:** Klik tombol hijau **`+ Tambah pekerjaan di bawah`** di bagian bawah kartu pekerjaan mana saja untuk menyisipkan pekerjaan baru tepat di bawahnya.

### 3. Rapikan Foto dengan Mudah
- **Geser Urutan / Pindah Antar Pekerjaan:** Klik, tahan, lalu **tarik (*drag & drop*)** foto untuk mengubah urutannya di dalam satu pekerjaan, atau pindahkan langsung ke kartu pekerjaan lain.
- **Foto Horizontal / Lebar (`½ Baris` → `1 Baris`):** Klik tombol **`½ Baris`** pada foto agar berubah menjadi **`1 Baris`** penuh (menggabungkan 2 kolom), sangat cocok untuk foto melebar.
- **Putar & Mode Foto:** Gunakan tombol putar (`↻`) untuk memutar foto `90°`, atau tombol **`Fit / Penuh / Crop`** jika ingin mengubah tampilan foto tertentu. Secara bawaan, foto menggunakan mode **Fit (utuh tanpa terpotong)** dan otomatis diseragamkan ke resolusi cetak **220 ppi (standar Word)**.

### 4. Cek Pratinjau, Simpan Draft & Unduh Word
- **Pratinjau Langsung:** Lihat tampilan halaman Word secara langsung di sisi kanan. Anda bisa menarik **ikon panah kiri-kanan (`↔`)** di tengah untuk memperbesar atau memperkecil area pratinjau.
- **Simpan & Lanjutkan Nanti:** Klik **`Simpan Draft`** di bar atas untuk menyimpan seluruh pekerjaan ke file `.dokvis.json`. Kapan pun ingin melanjutkan (bahkan di komputer lain), cukup klik **`Buka Draft`** dan pilih file tersebut. *(Pekerjaan terakhir Anda juga otomatis tersimpan sementara di browser.)*
- **Unduh File Word:** Jika sudah rapi, klik **`Unduh .docx`** dan file Word siap dibuka, diedit lagi bila perlu, atau langsung dicetak.

---

## Batasan / Limitasi Saat Ini

Agar sesuai ekspektasi sebelum digunakan, berikut beberapa batasan pada versi saat ini:

1. **Format Struktur Dokumen Masih Tetap:**
   - Tata letak header saat ini tetap berbentuk **tabel 2 kolom** (kiri: logo, nama instansi & alamat; kanan: judul dokumentasi). Belum tersedia fitur untuk membuat desain kop surat/header custom di luar format tersebut.
2. **Jumlah Foto per Halaman Maksimal 4 Foto (2 Baris):**
   - Setiap halaman hanya mendukung susunan maksimal **2 baris**: **4 foto** (2×2 standar), **3 foto** (1 foto lebar `1 Baris` + 2 foto standar), atau **2 foto** (2 foto lebar `1 Baris`). Belum mendukung layout 6 foto, 8 foto, atau 1 foto penuh 1 halaman.
3. **Orientasi Kertas Hanya Portrait (Berdiri):**
   - Pilihan kertas saat ini adalah **A4 Portrait** dan **F4/Folio Portrait** (belum mendukung orientasi kertas *Landscape* / mendatar).
4. **Keterangan Pekerjaan Hanya di Foto Pertama:**
   - Dalam satu kartu pekerjaan, keterangan otomatis hanya muncul di bawah foto ke-1. Jika ingin memberi keterangan berbeda pada setiap foto, buatlah sebagai kartu pekerjaan terpisah.
5. **Hasil Akhir Berupa File Word (`.docx`), Belum Langsung PDF:**
   - Aplikasi menghasilkan file `.docx` agar masih mudah disesuaikan di Microsoft Word. Untuk dijadikan PDF, buka file `.docx` di Word lalu pilih *Save As / Export → PDF*.
6. **Penyimpanan Otomatis Bersifat Lokal di Browser:**
   - Pemulihan otomatis hanya berlaku di browser dan komputer yang sama. Jika Anda membersihkan riwayat/data browser (*Clear Site Data*) atau ingin pindah komputer, pastikan sudah menyimpan pekerjaan lewat tombol **`Simpan Draft`**.

---

<details>
<summary><strong>Catatan untuk Pengembang (Opsional — jika ingin memodifikasi kode sumber)</strong></summary>

Proyek ini dibangun dengan Vite dan pustaka `docx`, lalu dikemas menjadi 1 file HTML standalone menggunakan `vite-plugin-singlefile`.

```bash
# Install dependency
npm install

# Jalankan mode pengembangan (live reload)
npm run dev

# Build ulang file standalone offline
npm run build
```

Setelah `npm run build`, salin hasil build ke file standalone utama:
```powershell
Copy-Item "dist\index.html" "Dokumentasi-Visual-App.html" -Force
```

</details>
