// ==========================================================================
// Laporan Kegiatan Akreditasi Puskesmas Builder Pro v1.1 by Anwar Hidayat
// Modul 1/4: Konfigurasi Inti, Pemuat CSV Standar Akreditasi 2-Arah (KMK
//            165/2023 x ILP x CKG), 6 Preset Lengkap, State & Auto-Save Lokal
// ==========================================================================

// KONFIGURASI PATEN CLOUDFLARE WORKERS (API KEY TERENKRIPSI DI SERVER WORKER)
// Sesuaikan URL & token ini tepat sesuai Worker Cloudflare yang Anda deploy di Tahap 6
var AI_WORKER_CONFIG = {
    url: 'https://puskesmas-laporan-ai.sip-puskesmas-jambesari.workers.dev',
    token: 'Jambesari2027',
    maxTotalBytes: 4 * 1024 * 1024 // Batas total file acuan 4 MB
};

var CATALOG_CSV_PATH = 'assets/standar-akreditasi-laporan-ilp.csv';
var LOCAL_STORAGE_KEY = 'puskesmas_laporan_builder_pro_v11';

var PAPER_SIZES = {
    a4: { w: '210mm', h: '297mm', label: 'A4' },
    f4: { w: '215mm', h: '330mm', label: 'F4' }
};

var FONT_FAMILIES = {
    arial:   { css: 'Arial, Helvetica, sans-serif', label: 'Arial' },
    calibri: { css: 'Calibri, "Segoe UI", "Helvetica Neue", Arial, sans-serif', label: 'Calibri' },
    times:   { css: '"Times New Roman", Times, serif', label: 'Times' }
};

var LINE_SPACINGS = {
    '1':    { css: '1.15', label: '1' },
    '1.15': { css: '1.32', label: '1,15' },
    '1.5':  { css: '1.55', label: '1,5' }
};

var ZOOM_MODES = {
    'fit': { label: 'Fit Lebar' },
    '75':  { label: '75%', scale: 0.75 },
    '85':  { label: '85%', scale: 0.85 },
    '100': { label: '100%', scale: 1.0 }
};

var DOC_MODE_META = {
    kegiatan: {
        docKind: 'LAPORAN PELAKSANAAN KEGIATAN',
        shortKind: 'LAP-KEG',
        label: 'Kegiatan (Turunan KAK)'
    },
    program: {
        docKind: 'LAPORAN PELAKSANAAN PROGRAM / PERIODIK',
        shortKind: 'LAP-PROG',
        label: 'Program / Periodik (Turunan KAP)'
    },
    khusus: {
        docKind: 'LAPORAN KHUSUS / INSIDENTAL',
        shortKind: 'LAP-KHS',
        label: 'Khusus / Insidental'
    }
};

var ROMAN_NUMERALS = [
    'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X',
    'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX'
];

var currentDocMode = 'kegiatan';   // 'kegiatan' | 'program' | 'khusus'
var currentPaperSize = 'a4';       // 'a4' | 'f4'
var currentFontFamily = 'arial';   // 'arial' | 'calibri' | 'times'
var currentFontSize = 11;          // 10 | 11 | 12
var currentLineSpacing = '1.15';   // '1' | '1.15' | '1.5'
var currentPreviewZoom = '100';    // 'fit' | '75' | '85' | '100'
var currentGuidanceDir = 'by_klaster'; // 'by_klaster' | 'by_ep'

var customLogoDataUrl = '';
var totalRenderedPages = 1;
var lastFocusedTarget = null;
var previewResizeTimer = null;
var autoSaveTimer = null;

// Data katalog standar akreditasi aktif (dimuat dari assets/standar-akreditasi-laporan-ilp.csv)
var accreditationCatalog = [];
var catalogSourceLabel = 'Memuat...';

// ==========================================================================
// UTILITAS UMUM (CSV RFC-4180, TANGGAL, ROMAWI, RUPIAH, TERBILANG, HTML)
// ==========================================================================

function getTodayISO() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

function getDefaultYear() {
    return String(new Date().getFullYear());
}

function getRoman(idx) {
    return ROMAN_NUMERALS[idx] || String(idx + 1);
}

function getUpperAlpha(idx) {
    return String.fromCharCode(65 + (idx % 26));
}

function toSmallRoman(num) {
    var val = [1000, 900, 500, 400, 100, 90, 50, 40, 10, 9, 5, 4, 1];
    var sym = ['m', 'cm', 'd', 'cd', 'c', 'xc', 'l', 'xl', 'x', 'ix', 'v', 'iv', 'i'];
    var n = Math.max(1, parseInt(num, 10) || 1);
    var out = '';
    for (var i = 0; i < val.length; i++) {
        while (n >= val[i]) {
            out += sym[i];
            n -= val[i];
        }
    }
    return out;
}

function normalizeOrientation(val, allowInherit) {
    var v = String(val || '').trim().toLowerCase();
    if (v === 'landscape') return 'landscape';
    if (v === 'portrait') return 'portrait';
    return allowInherit ? 'inherit' : 'portrait';
}

function assembleNomor(depan, urut, unit, tahun) {
    var parts = [];
    if ((depan || '').trim()) parts.push(depan.trim());
    if ((urut || '').trim()) parts.push(urut.trim());
    if ((unit || '').trim()) parts.push(unit.trim());
    if ((tahun || '').trim()) parts.push(tahun.trim());
    return parts.join('/');
}

function formatRupiah(num) {
    var n = Math.round(Number(num) || 0);
    var sign = n < 0 ? '-' : '';
    return sign + 'Rp ' + Math.abs(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

function formatNumberID(num) {
    var n = Number(num);
    if (isNaN(n)) return '0';
    if (Math.floor(n) === n) {
        return n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    }
    return n.toFixed(1).replace('.', ',');
}

function formatPercentID(num) {
    var n = Number(num);
    if (isNaN(n) || !isFinite(n)) return '0%';
    return (Math.round(n * 10) / 10).toString().replace('.', ',') + '%';
}

function terbilangAngka(n) {
    n = Math.floor(Math.abs(Number(n) || 0));
    var huruf = ['', 'Satu', 'Dua', 'Tiga', 'Empat', 'Lima', 'Enam', 'Tujuh', 'Delapan', 'Sembilan', 'Sepuluh', 'Sebelas'];
    if (n === 0) return 'Nol';
    function rec(x) {
        if (x < 12) return huruf[x];
        if (x < 20) return rec(x - 10) + ' Belas';
        if (x < 100) return rec(Math.floor(x / 10)) + ' Puluh' + (x % 10 ? ' ' + rec(x % 10) : '');
        if (x < 200) return 'Seratus' + (x - 100 ? ' ' + rec(x - 100) : '');
        if (x < 1000) return rec(Math.floor(x / 100)) + ' Ratus' + (x % 100 ? ' ' + rec(x % 100) : '');
        if (x < 2000) return 'Seribu' + (x - 1000 ? ' ' + rec(x - 1000) : '');
        if (x < 1000000) return rec(Math.floor(x / 1000)) + ' Ribu' + (x % 1000 ? ' ' + rec(x % 1000) : '');
        if (x < 1000000000) return rec(Math.floor(x / 1000000)) + ' Juta' + (x % 1000000 ? ' ' + rec(x % 1000000) : '');
        if (x < 1000000000000) return rec(Math.floor(x / 1000000000)) + ' Miliar' + (x % 1000000000 ? ' ' + rec(x % 1000000000) : '');
        return rec(Math.floor(x / 1000000000000)) + ' Triliun' + (x % 1000000000000 ? ' ' + rec(x % 1000000000000) : '');
    }
    return rec(n).replace(/\s+/g, ' ').trim();
}

function escapeHtml(str) {
    return String(str === undefined || str === null ? '' : str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function escapeHtmlWithBr(str) {
    return escapeHtml(str).replace(/\r?\n/g, '<br>');
}

function formatTanggalIndo(dateStr) {
    if (!dateStr) return '-';
    var parts = dateStr.split('-');
    if (parts.length !== 3) return escapeHtml(dateStr);
    var bulan = [
        'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
        'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
    ];
    var mIdx = parseInt(parts[1], 10) - 1;
    var dNum = parseInt(parts[2], 10);
    if (isNaN(mIdx) || mIdx < 0 || mIdx > 11 || isNaN(dNum)) return escapeHtml(dateStr);
    return dNum + ' ' + bulan[mIdx] + ' ' + parts[0];
}

function parseRFC4180CSV(text) {
    if (!text) return [];
    if (text.charCodeAt(0) === 0xFEFF) text = text.slice(1);
    var rows = [], row = [], cur = '', inQuotes = false;

    for (var i = 0; i < text.length; i++) {
        var ch = text[i], next = text[i + 1];
        if (inQuotes) {
            if (ch === '"' && next === '"') { cur += '"'; i++; }
            else if (ch === '"') { inQuotes = false; }
            else { cur += ch; }
        } else {
            if (ch === '"') { inQuotes = true; }
            else if (ch === ',') { row.push(cur); cur = ''; }
            else if (ch === '\r' && next === '\n') { row.push(cur); rows.push(row); row = []; cur = ''; i++; }
            else if (ch === '\n' || ch === '\r') { row.push(cur); rows.push(row); row = []; cur = ''; }
            else { cur += ch; }
        }
    }
    if (cur.length > 0 || row.length > 0) {
        row.push(cur);
        rows.push(row);
    }
    return rows;
}

function getIdentityData() {
    var logoSrc = customLogoDataUrl || 'Lambang_Bondowoso.jpg';
    return {
        logoSrc: logoSrc,
        pemda: (document.getElementById('cfgPemda').value || '').trim(),
        dinas: (document.getElementById('cfgDinas').value || '').trim(),
        puskesmas: (document.getElementById('cfgPuskesmas').value || '').trim(),
        alamat1: (document.getElementById('cfgAlamat1').value || '').trim(),
        alamat2: (document.getElementById('cfgAlamat2').value || '').trim(),
        kota: (document.getElementById('cfgKota').value || '').trim() || 'Bondowoso',
        kaPuskesmas: (document.getElementById('cfgKaPuskesmas').value || '').trim(),
        nipKa: (document.getElementById('cfgNipKa').value || '').trim()
    };
}

function logoImgHtml(cssClass, logoSrc) {
    return '<img src="' + logoSrc + '" alt="Logo Daerah" class="' + cssClass + '" onerror="if(!this.dataset.tried){this.dataset.tried=1;this.src=\'Lambang_Bondowoso (1).jpg\';}else{this.style.visibility=\'hidden\';}" />';
}

// ==========================================================================
// KATALOG STANDAR AKREDITASI 2-ARAH (MUAT OTOMATIS DARI CSV ASSETS + FALLBACK)
// ==========================================================================

var FALLBACK_CATALOG_ENTRIES = [
    {
        id_katalog: 'LAP-K1-19', bab: 'Bab I', standar: '1.6', kriteria: '1.6.2',
        ep_kode: '1.6.2 (EP a, b, c)', kode_rdows: 'D, W',
        klaster_ilp: 'klaster1', label_klaster: 'Klaster 1 — Manajemen', mode_laporan: 'kegiatan',
        nama_laporan: 'Laporan Pelaksanaan Lokakarya Mini (Lokmin) Bulanan LP / Triwulanan LS',
        ringkasan_standar: 'Komunikasi, koordinasi, dan integrasi upaya Puskesmas melalui Lokmin Bulanan (LP) dan Triwulanan (LS) untuk membahas capaian, hambatan, sinkronisasi RPK/dukungan sektor, rekomendasi, dan tindak lanjut perbaikan.',
        modul_aktif: ['capaian', 'biaya', 'rtl', 'foto', 'udnf'],
        bukti_d_wajib: [
            'Undangan, Daftar Hadir, Notulensi & Foto kegiatan (UDNF lengkap)',
            'Materi paparan capaian kinerja, masalah & hambatan pelaksanaan',
            'Matriks rekomendasi kesepakatan RPK/dukungan LS & evaluasi TL Lokmin sebelumnya'
        ],
        template_tabel_judul: 'Tabel Pembahasan Permasalahan, Kesepakatan Dukungan LP/LS & Tindak Lanjut Lokmin',
        template_tabel_kolom: ['No', 'Klaster / Sektor Terkait', 'Permasalahan & Hambatan Dibahas', 'Rekomendasi / Dukungan Disepakati', 'Penanggung Jawab', 'Target Waktu', 'Status TL Lokmin Lalu'],
        cara_isi_dan_hitung: '1. Evaluasi status TL Lokmin lalu (% Terlaksana = Selesai / Total Kesepakatan x 100%). 2. Rumuskan jadwal RPK bulan berikutnya (LP) atau dukungan sektor 3 bulan ke depan (LS). 3. Wajib lampirkan UDNF lengkap.',
        alur_pelaporan: 'Sekretariat Lokmin -> Verifikasi Kasubbag TU -> Pengesahan Kepala Puskesmas -> Distribusi Notulensi ke LP/LS & Tembusan Camat/Dinkes.',
        pertanggungjawaban: 'Penyusun: Sekretaris Lokmin / Klaster 1; Verifikator: Kasubbag TU; Pengesah: Kepala Puskesmas; Arsip: Bundel Lokmin.',
        kata_kunci_cari: 'lokmin lokakarya mini bulanan triwulanan lintas program sektor 1.6.2'
    },
    {
        id_katalog: 'LAP-K2-07', bab: 'Bab II', standar: '2.6', kriteria: '2.6.3',
        ep_kode: '2.6.3 (EP a, b, c, d, e)', kode_rdows: 'R, D, W',
        klaster_ilp: 'klaster2', label_klaster: 'Klaster 2 — Ibu, Anak & Remaja', mode_laporan: 'kegiatan',
        nama_laporan: 'Laporan Pelaksanaan Kegiatan Kesehatan Keluarga (Kelas Ibu Hamil/Balita, PKPR, Catin, KB)',
        ringkasan_standar: 'Pelaksanaan & capaian 6 indikator utama Kesga (ANC terpadu, Balita standar minimal, Penjaringan anak sekolah/remaja PKPR, Skrining Catin, KB/PUS, Lansia) beserta kegiatan promotif-preventif (Kelas Bumil/Balita, P4K).',
        modul_aktif: ['capaian', 'biaya', 'rtl', 'foto', 'udnf'],
        bukti_d_wajib: [
            'Rekap capaian indikator utama Kesga beserta analisisnya',
            'Bukti kegiatan promotif-preventif (UDNF Kelas Bumil/Balita, pre/post-test, foto)',
            'Rekap pemantauan periodik, RTL/TL terintegrasi RPK & bukti pelaporan ke Kapus/Dinkes'
        ],
        template_tabel_judul: 'Tabel Rekapitulasi Pelaksanaan & Capaian Indikator Kesehatan Keluarga (Klaster 2)',
        template_tabel_kolom: ['No', 'Komponen / Desa / Sekolah', 'Target Sasaran', 'Realisasi Layanan', 'Capaian (%)', 'Temuan Risiko / Pre-Post', 'Tindak Lanjut & Rujukan'],
        cara_isi_dan_hitung: '1. Hitung % Capaian = (Realisasi Sesuai Standar / Total Sasaran) x 100%. 2. Untuk Kelas Bumil: hitung % kehadiran peserta & kenaikan skor Pre-Test ke Post-Test. 3. Pastikan sasaran Risti tercatat rencana kunjungan rumah/rujukannya.',
        alur_pelaporan: 'Bidan Desa / Koordinator KIA -> Verifikasi PJ Klaster 2 -> Paparan Lokmin Bulanan -> Pengesahan Kepala Puskesmas -> Laporan Dinkes & Kohort.',
        pertanggungjawaban: 'Penyusun: Bidan Koordinator / Bidan Desa; Verifikator: PJ Klaster 2; Pengesah: Kepala Puskesmas; Arsip: Map KIA/Kesga Klaster 2.',
        kata_kunci_cari: 'kesga kelas ibu hamil balita anc k6 pkpr remaja catin kb 2.6.3'
    },
    {
        id_katalog: 'LAP-CKG-01', bab: 'Bab II', standar: '2.5 (CKG)', kriteria: '2.5.1-2.5.2 (Pengganti PIS-PK)',
        ep_kode: '2.5.1 (EP b-f); 2.5.2 (EP a-f) — Transformasi CKG', kode_rdows: 'D, W',
        klaster_ilp: 'klaster3', label_klaster: 'Klaster 3 — Usia Dewasa & Lansia', mode_laporan: 'program',
        nama_laporan: 'Laporan Pelaksanaan Program Cek Kesehatan Gratis (CKG) & Intervensi Lanjut Terintegrasi Wilayah',
        ringkasan_standar: 'TRANSFORMASI KEBIJAKAN: Program PIS-PK telah dihapus dan digantikan Program Cek Kesehatan Gratis (CKG) berbasis siklus hidup ILP (Bayi Baru Lahir, Balita/Prasekolah, Usia Sekolah/Remaja, Dewasa, Lansia). Melaporkan cakupan skrining CKG (ASIK/SatuSehat), pemetaan faktor risiko desa, intervensi lanjut lintas klaster/UKP, dan evaluasi perbaikan.',
        modul_aktif: ['capaian', 'biaya', 'rtl', 'foto', 'udnf'],
        bukti_d_wajib: [
            'Rekap capaian skrining CKG per kelompok siklus hidup & desa (ekspor ASIK/SatuSehat)',
            'Pemetaan masalah & faktor risiko hasil CKG tingkat wilayah/desa',
            'Rencana & bukti intervensi lanjut terintegrasi lintas klaster/UKP/LS (UDNF Lokmin)',
            'Evaluasi tindak lanjut sasaran berisiko & foto dokumentasi layanan CKG'
        ],
        template_tabel_judul: 'Tabel Capaian Skrining Cek Kesehatan Gratis (CKG) per Siklus Hidup/Desa & Intervensi Lanjut',
        template_tabel_kolom: ['No', 'Desa / Kelompok Siklus Hidup', 'Target Sasaran CKG', 'Realisasi Diperiksa CKG', 'Cakupan (%)', 'Temuan Risiko Utama', 'Intervensi Lanjut (Klaster/UKP)', 'Status ASIK'],
        cara_isi_dan_hitung: '1. PIS-PK tidak digunakan lagi; gunakan rekap ASIK/SatuSehat CKG. 2. Cakupan CKG (%) = (Jumlah Diperiksa CKG / Sasaran Siklus Hidup) x 100%. 3. % Intervensi Lanjut = (Sasaran Berisiko Ditindaklanjuti / Total Temuan Berisiko) x 100%.',
        alur_pelaporan: 'Tim Pelaksana CKG (Klaster 2, 3, 4 & Lab) -> Kompilasi PJ CKG -> Koordinasi UKP/Jaringan -> Paparan Lokmin -> Laporan Kepala Puskesmas & Dinkes/ASIK.',
        pertanggungjawaban: 'Penyusun: Koordinator CKG & PJ Klaster; Verifikator: Ketua Tim Mutu; Pengesah: Kepala Puskesmas; Arsip: Bundel Program CKG & ILP.',
        kata_kunci_cari: 'ckg cek kesehatan gratis pengganti pis-pk pispk skrining siklus hidup asik satusehat 2.5.1 2.5.2'
    },
    {
        id_katalog: 'LAP-PPN-04', bab: 'Bab IV', standar: '4.4', kriteria: '4.4.1',
        ep_kode: '4.4.1 (EP a, d, e, f, g, h)', kode_rdows: 'R, D, O, W',
        klaster_ilp: 'klaster4', label_klaster: 'Klaster 4 — P2M & Kesling', mode_laporan: 'program',
        nama_laporan: 'Laporan Program Prioritas Nasional: Penanggulangan Tuberkulosis (TBC SO/RO, IK & TPT)',
        ringkasan_standar: 'Penemuan kasus aktif/pasif & Investigasi Kontak (IK), diagnosis TCM/mikroskopis, tata laksana pengobatan TBC SO/RO, pemberian TPT, PMO, logistik OAT/non-OAT, pelibatan PPM/jejaring, analisis & pelaporan SITB.',
        modul_aktif: ['capaian', 'biaya', 'rtl', 'foto', 'udnf'],
        bukti_d_wajib: [
            'Capaian & analisis indikator TBC (Terduga, TC, SR, IK, TPT)',
            'Rekap ketersediaan & pengelolaan logistik OAT dan non-OAT',
            'Bukti tata laksana SO/RO, edukasi/PMO & kegiatan IK/TPT (UDNF & Foto)',
            'Bukti monev/RTL serta pelaporan ke Kepala Puskesmas, Dinkes & SITB'
        ],
        template_tabel_judul: 'Tabel Capaian Indikator Penanggulangan TBC (SPM Terduga, Treatment Coverage, SR, IK & TPT)',
        template_tabel_kolom: ['No', 'Indikator Kinerja TBC', 'Target', 'Realisasi', 'Capaian (%)', 'Status Logistik OAT/TCM & PMO', 'Analisis Kesenjangan & RTL'],
        cara_isi_dan_hitung: '1. SPM Terduga = (Diperiksa Standar / Target Terduga) x 100%. 2. Treatment Coverage (TC) = (Kasus Diobati / Estimasi) x 100%. 3. Success Rate (SR) = ((Sembuh + Lengkap) / Total Kohort) x 100% (Target >= 90%).',
        alur_pelaporan: 'Koordinator TB & Tim DOTS -> Verifikasi PJ Klaster 4 -> Lokmin LP/LS -> Pengesahan Kepala Puskesmas -> Dinkes & SITB.',
        pertanggungjawaban: 'Penyusun: Koordinator Program TB (Tim DOTS); Verifikator: PJ Klaster 4; Pengesah: Kepala Puskesmas; Arsip: Bundel PPN TBC.',
        kata_kunci_cari: 'tb tbc tuberkulosis dots sitb tcm oat tpt investigasi kontak pmo 4.4.1'
    },
    {
        id_katalog: 'LAP-LK-06', bab: 'Bab III', standar: '3.9', kriteria: '3.9.1',
        ep_kode: '3.9.1 (EP b, c, d, e)', kode_rdows: 'R, D, O, W',
        klaster_ilp: 'lintas', label_klaster: 'Lintas Klaster — UKP, Lab, Farmasi & RME', mode_laporan: 'program',
        nama_laporan: 'Laporan Penyelenggaraan Laboratorium, Pemantapan Mutu (PMI/PME) & Waktu Lapor Hasil',
        ringkasan_standar: 'Evaluasi 9 aspek pelayanan laboratorium, ketersediaan/pelabelan reagensia esensial, pelaksanaan Pemantapan Mutu Internal (PMI) & Eksternal (PME) beserta perbaikan penyimpangan, serta evaluasi ketepatan waktu lapor hasil (TAT) & nilai kritis.',
        modul_aktif: ['capaian', 'biaya', 'rtl', 'foto', 'udnf'],
        bukti_d_wajib: [
            'Kartu stok & evaluasi ketersediaan/pelabelan/suhu reagensia esensial',
            'Rekaman PMI harian & Sertifikat/Hasil PME eksternal',
            'Bukti perbaikan penyimpangan PMI/PME & rekap TAT/nilai kritis'
        ],
        template_tabel_judul: 'Tabel Evaluasi PMI/PME Laboratorium, Ketersediaan Reagen & Ketepatan Waktu Lapor (TAT)',
        template_tabel_kolom: ['No', 'Jenis Pemeriksaan / Parameter', 'Volume', 'Status Reagen', 'Hasil PMI / PME', 'Waktu Tunggu vs Target', 'Pelaporan Nilai Kritis & TL'],
        cara_isi_dan_hitung: '1. % Ketepatan TAT = (Hasil Selesai <= Standar Waktu / Total Pemeriksaan) x 100%. 2. Evaluasi grafik Levey-Jennings/Westgard pada PMI dan Z-Score PME. 3. 100% nilai kritis wajib dilaporkan dengan TBAK.',
        alur_pelaporan: 'Koordinator Laboratorium (ATLM) -> Verifikasi PJ Lintas Klaster & Tim Mutu -> Pengesahan Kepala Puskesmas -> BBLK/Dinkes.',
        pertanggungjawaban: 'Penyusun: Koordinator Laboratorium; Verifikator: PJ Lintas Klaster; Pengesah: Kepala Puskesmas; Arsip: Unit Laboratorium.',
        kata_kunci_cari: 'laboratorium lab reagen pmi pme nilai kritis tat 3.9.1'
    },
    {
        id_katalog: 'LAP-MT-01', bab: 'Bab V', standar: '5.1', kriteria: '5.1.1-5.1.4',
        ep_kode: '5.1.1 (EP b-d); 5.1.2 (EP b-c); 5.1.3 (EP a-e); 5.1.4 (EP a-d)', kode_rdows: 'R, D, O, W',
        klaster_ilp: 'mutu', label_klaster: 'Tim Mutu — PMP, PPI, K3, MFK, KP, MR', mode_laporan: 'program',
        nama_laporan: 'Laporan Pengukuran, Validasi, Analisis & PDSA Indikator Mutu (INM, IMPP, IMPEL)',
        ringkasan_standar: 'Implementasi program peningkatan mutu, pengukuran & validasi data INM/IMPP/IMPEL, analisis statistik (tren, target, perbandingan), uji coba siklus PDSA, sosialisasi LP/LS, serta pelaporan berkala ke Kapus & Dinkes.',
        modul_aktif: ['capaian', 'rtl', 'udnf'],
        bukti_d_wajib: [
            'Rekap pengukuran bulanan INM, IMPP & IMPEL sesuai profil indikator',
            'Formulir & hasil validasi data indikator mutu',
            'Analisis data & bukti siklus uji coba PDSA beserta evaluasinya',
            'Bukti sosialisasi ke LP/LS & pelaporan ke Kapus, Dinkes & Portal Mutu'
        ],
        template_tabel_judul: 'Tabel Capaian, Validasi Data, Analisis Tren & Siklus PDSA Indikator Mutu (INM/IMPP/IMPEL)',
        template_tabel_kolom: ['No', 'Nama Indikator (INM/IMPP/IMPEL)', 'Target (%)', 'Numerator / Denominator', 'Capaian (%)', 'Hasil Validasi (%)', 'Analisis & Siklus PDSA'],
        cara_isi_dan_hitung: '1. Capaian (%) = (Numerator / Denominator) x 100%. 2. Kesesuaian Validasi (%) = (Data Cocok / Total Sampel Validasi) x 100% (Sahih >= 90%). 3. Setiap indikator < target wajib diuraikan uji coba PDSA-nya.',
        alur_pelaporan: 'PIC Data Unit (tgl 3) -> Validasi Tim Mutu (tgl 5) -> Portal Mutu Fasyankes (maks tgl 10) -> Laporan Kapus, RTM & Dinkes.',
        pertanggungjawaban: 'Penyusun: Koordinator Mutu; Verifikator: Ketua Tim Mutu; Pengesah: Kepala Puskesmas; Arsip: Sekretariat Tim Mutu.',
        kata_kunci_cari: 'mutu inm impp impel validasi data pdsa 5.1.1 5.1.2 5.1.3 5.1.4'
    },
    {
        id_katalog: 'LAP-K1-15', bab: 'Bab I', standar: '1.4', kriteria: '1.4.4-1.4.5',
        ep_kode: '1.4.4 (EP a, b, c, d); 1.4.5 (EP a, b, c)', kode_rdows: 'D, O, W, S',
        klaster_ilp: 'mutu', label_klaster: 'Tim Mutu — PMP, PPI, K3, MFK, KP, MR', mode_laporan: 'khusus',
        nama_laporan: 'Laporan Simulasi & Debriefing Manajemen Bencana (HVA) serta Pengamanan Kebakaran (APAR)',
        ringkasan_standar: 'Identifikasi risiko bencana (HVA), inspeksi & uji berkala APAR/alarm/jalur evakuasi, simulasi tahunan kedaruratan bencana & kebakaran, dokumentasi debriefing, serta rencana perbaikan sistem kesiapsiagaan.',
        modul_aktif: ['capaian', 'biaya', 'rtl', 'foto', 'udnf'],
        bukti_d_wajib: [
            'Dokumen identifikasi risiko bencana (HVA) sesuai geografis',
            'Hasil inspeksi & pengujian APAR, alarm, detektor & jalur evakuasi',
            'Laporan simulasi tahunan bencana & kebakaran lengkap (UDNF & Foto)',
            'Dokumentasi hasil debriefing & bukti perbaikan rencana kedaruratan'
        ],
        template_tabel_judul: 'Tabel Evaluasi Simulasi Bencana/Kebakaran, Inspeksi APAR & Catatan Debriefing',
        template_tabel_kolom: ['No', 'Tahapan Simulasi / Komponen Proteksi', 'Target Standar', 'Hasil Aktual', 'Kesesuaian', 'Masukan Debriefing', 'Rencana Perbaikan'],
        cara_isi_dan_hitung: '1. Skor HVA (%) = (Probabilitas/3) x ((Dampak+Kesiapsiagaan)/18) x 100%. 2. % Kelaikan APAR = (APAR Normal / Total APAR) x 100%. 3. Catat waktu evakuasi total ke titik kumpul dan seluruh evaluasi debriefing.',
        alur_pelaporan: 'Tim Tanggap Darurat / Koordinator MFK -> Verifikasi Ketua Tim Mutu -> Pengesahan Kepala Puskesmas -> Revisi SOP Kedaruratan.',
        pertanggungjawaban: 'Penyusun: Koordinator MFK & Tim Kedaruratan; Verifikator: Ketua Tim Mutu; Pengesah: Kepala Puskesmas; Arsip: Map MFK.',
        kata_kunci_cari: 'bencana hva simulasi debriefing kebakaran apar jalur evakuasi 1.4.4 1.4.5'
    },
    {
        id_katalog: 'LAP-K1-20', bab: 'Bab I', standar: '1.7', kriteria: '1.7.1',
        ep_kode: '1.7.1 (EP c, d, e, f, g, h)', kode_rdows: 'D, W',
        klaster_ilp: 'klaster1', label_klaster: 'Klaster 1 — Manajemen', mode_laporan: 'khusus',
        nama_laporan: 'Laporan Penerimaan Pembinaan & Tindak Lanjut Umpan Balik TPCB Dinas Kesehatan',
        ringkasan_standar: 'Dokumentasi penerimaan pembinaan terpadu/teknis oleh Tim Pembina Cluster Binaan (TPCB) Dinkes Kab/Kota (RUK/RPK, SPM, PPN, CKG, PPS, INM, IKP) beserta pelaksanaan tindak lanjut atas rekomendasi umpan balik TPCB.',
        modul_aktif: ['capaian', 'rtl', 'foto', 'udnf'],
        bukti_d_wajib: [
            'Surat tugas/undangan, daftar hadir, notulensi & foto kunjungan pembinaan TPCB',
            'Salinan catatan umpan balik tertulis dari TPCB Dinkes',
            'Matriks tindak lanjut & bukti perbaikan Puskesmas atas umpan balik TPCB'
        ],
        template_tabel_judul: 'Tabel Matriks Umpan Balik Pembinaan TPCB Dinkes & Realisasi Tindak Lanjut Puskesmas',
        template_tabel_kolom: ['No', 'Tanggal & Fokus Pembinaan TPCB', 'Temuan / Umpan Balik TPCB', 'Rekomendasi Perbaikan', 'Tindak Lanjut Puskesmas', 'Bukti Penyelesaian', 'Status'],
        cara_isi_dan_hitung: '1. Catat seluruh poin umpan balik tertulis TPCB. 2. % Penyelesaian Rekomendasi = (Poin Selesai / Total Poin Rekomendasi) x 100%. 3. Lampirkan bukti perbaikan untuk verifikasi kunjungan TPCB berikutnya.',
        alur_pelaporan: 'Tim Manajemen & Mutu -> Koordinasi PJ Klaster -> Pengesahan Kepala Puskesmas -> Kirim Laporan TL ke TPCB Dinkes Kab/Kota.',
        pertanggungjawaban: 'Penyusun: Ketua Tim Mutu & Kasubbag TU; Verifikator: PJ Klaster; Pengesah: Kepala Puskesmas; Arsip: Map Pembinaan TPCB.',
        kata_kunci_cari: 'tpcb pembinaan dinas kesehatan umpan balik pps pendampingan 1.7.1'
    }
];

function parseCatalogCsvText(csvText) {
    var rows = parseRFC4180CSV(csvText);
    if (!rows || rows.length < 2) return [];
    var header = rows[0].map(function (h) { return String(h || '').trim().toLowerCase(); });
    var colMap = {};
    for (var h = 0; h < header.length; h++) colMap[header[h]] = h;

    function getCol(r, key) {
        var idx = colMap[key];
        return (idx !== undefined && r[idx] !== undefined) ? String(r[idx]).trim() : '';
    }

    var parsed = [];
    for (var i = 1; i < rows.length; i++) {
        var r = rows[i];
        var id = getCol(r, 'id_katalog');
        var nama = getCol(r, 'nama_laporan');
        if (!id && !nama) continue;

        var rawMod = getCol(r, 'modul_aktif');
        var modArr = rawMod ? rawMod.split('|').map(function (s) { return s.trim().toLowerCase(); }).filter(Boolean) : ['capaian', 'rtl', 'foto', 'udnf'];

        var rawBukti = getCol(r, 'bukti_d_wajib');
        var buktiArr = rawBukti ? rawBukti.split('|').map(function (s) { return s.trim(); }).filter(Boolean) : [];

        var rawCols = getCol(r, 'template_tabel_kolom');
        var colsArr = rawCols ? rawCols.split('|').map(function (s) { return s.trim(); }).filter(Boolean) : ['No', 'Uraian', 'Target', 'Realisasi', 'Keterangan'];

        var modeRaw = getCol(r, 'mode_laporan').toLowerCase();
        var modeClean = (modeRaw === 'program' || modeRaw === 'khusus') ? modeRaw : 'kegiatan';

        parsed.push({
            id_katalog: id || ('LAP-' + i),
            bab: getCol(r, 'bab') || 'Bab I',
            standar: getCol(r, 'standar') || '',
            kriteria: getCol(r, 'kriteria') || '',
            ep_kode: getCol(r, 'ep_kode') || '',
            kode_rdows: getCol(r, 'kode_rdows') || 'D, W',
            klaster_ilp: getCol(r, 'klaster_ilp') || 'klaster1',
            label_klaster: getCol(r, 'label_klaster') || 'Klaster 1 — Manajemen',
            mode_laporan: modeClean,
            nama_laporan: nama,
            ringkasan_standar: getCol(r, 'ringkasan_standar'),
            modul_aktif: modArr,
            bukti_d_wajib: buktiArr,
            template_tabel_judul: getCol(r, 'template_tabel_judul'),
            template_tabel_kolom: colsArr,
            cara_isi_dan_hitung: getCol(r, 'cara_isi_dan_hitung'),
            alur_pelaporan: getCol(r, 'alur_pelaporan'),
            pertanggungjawaban: getCol(r, 'pertanggungjawaban'),
            kata_kunci_cari: getCol(r, 'kata_kunci_cari').toLowerCase()
        });
    }
    return parsed;
}

function updateCatalogStatusPill(text, isReady) {
    var el = document.getElementById('catalogStatusPill');
    if (!el) return;
    el.innerHTML = (isReady
        ? '<i class="fa-solid fa-circle-check"></i> '
        : '<i class="fa-solid fa-triangle-exclamation"></i> ') + escapeHtml(text);
}

function loadStandardCatalogFromAssets() {
    var cacheBustUrl = CATALOG_CSV_PATH + '?v=' + Date.now();
    if (typeof fetch !== 'function') {
        accreditationCatalog = FALLBACK_CATALOG_ENTRIES.slice();
        catalogSourceLabel = accreditationCatalog.length + ' Standar (Offline)';
        updateCatalogStatusPill(catalogSourceLabel, false);
        if (typeof onCatalogFilterChange === 'function') onCatalogFilterChange();
        return;
    }

    fetch(cacheBustUrl)
        .then(function (res) {
            if (!res.ok) throw new Error('HTTP ' + res.status);
            return res.text();
        })
        .then(function (txt) {
            var parsed = parseCatalogCsvText(txt);
            if (!parsed || parsed.length === 0) throw new Error('Isi CSV kosong');
            accreditationCatalog = parsed;
            catalogSourceLabel = parsed.length + ' Standar CSV';
            updateCatalogStatusPill(catalogSourceLabel, true);
            if (typeof onCatalogFilterChange === 'function') onCatalogFilterChange();
        })
        .catch(function () {
            accreditationCatalog = FALLBACK_CATALOG_ENTRIES.slice();
            catalogSourceLabel = accreditationCatalog.length + ' Bawaan (Klik Muat CSV)';
            updateCatalogStatusPill(catalogSourceLabel, false);
            if (typeof onCatalogFilterChange === 'function') onCatalogFilterChange();
        });
}

function loadCustomCatalogCSV(event) {
    var file = event.target.files && event.target.files[0];
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function (e) {
        var parsed = parseCatalogCsvText(e.target.result);
        if (!parsed || parsed.length === 0) {
            alert('Berkas CSV tidak dikenali sebagai Katalog Standar Akreditasi. Pastikan header kolom sesuai standar-akreditasi-laporan-ilp.csv.');
            return;
        }
        accreditationCatalog = parsed;
        catalogSourceLabel = parsed.length + ' Standar (Kustom)';
        updateCatalogStatusPill(catalogSourceLabel, true);
        if (typeof onCatalogFilterChange === 'function') onCatalogFilterChange();
        alert('Berhasil memuat ' + parsed.length + ' katalog standar akreditasi dari berkas ' + file.name + '.');
    };
    reader.readAsText(file, 'UTF-8');
    event.target.value = '';
}

function findCatalogById(id) {
    if (!id) return null;
    for (var i = 0; i < accreditationCatalog.length; i++) {
        if (accreditationCatalog[i].id_katalog === id) return accreditationCatalog[i];
    }
    for (var j = 0; j < FALLBACK_CATALOG_ENTRIES.length; j++) {
        if (FALLBACK_CATALOG_ENTRIES[j].id_katalog === id) return FALLBACK_CATALOG_ENTRIES[j];
    }
    return null;
}

// ==========================================================================
// 6 PRESET LAPORAN LENGKAP (2 PER MODE: KEGIATAN, PROGRAM/CKG/MUTU, KHUSUS)
// ==========================================================================

function buildPresetLapKegKelasBumil() {
    var yr = getDefaultYear();
    return {
        catalogId: 'LAP-K2-07',
        judul: 'PELAKSANAAN KELAS IBU HAMIL TERPADU DESA JAMBESARI TAHUN ' + yr,
        subjudul: 'Klaster 2 (Ibu, Anak dan Remaja — ILP) • Turunan KAK Kelas Ibu Hamil',
        noAcuan: '400.7/012/430.9.3.15/' + yr,
        kodeEP: 'Bab II — Standar 2.6, Kriteria 2.6.3 (EP a, b, c, d, e)',
        kodeRDOWS: 'R, D, W',
        periodePelaksanaan: '4 s.d. 25 Juni ' + yr + ' (4 Pertemuan)',
        lokasi: 'Balai Desa Jambesari, Kec. Jambesari Darussholah',
        klaster: 'Klaster 2 (Ibu, Anak dan Remaja)',
        sumberDana: 'BOK UPTD Puskesmas Jambesari',
        penyusun: 'Tim Pelaksana Kelas Ibu Hamil Klaster 2',
        jabatanPenyusun: 'Penanggung Jawab Klaster 2',
        alurTanggungJawab: 'Bidan Desa & Tim Pelaksana -> Verifikasi PJ Klaster 2 -> Paparan Lokmin Bulanan -> Pengesahan Kepala Puskesmas -> Arsip Kohort KIA & Pelaporan Dinkes Kab. Bondowoso.',
        caraIsiHitung: '1. Capaian (%) = (Realisasi / Target) x 100%. 2. Kenaikan skor pengetahuan = Rata-rata Post-Test - Rata-rata Pre-Test. 3. Pastikan seluruh ibu hamil risiko tinggi (KEK/anemia) memiliki rencana tindak lanjut kunjungan rumah.',
        buktiD: [
            { text: 'Undangan & jadwal sosialisasi pelaksanaan kegiatan (sesuai KAK)', checked: true },
            { text: 'Daftar hadir peserta ibu hamil, kader & fasilitator (Pertemuan I–IV)', checked: true },
            { text: 'Notulensi kegiatan, rekap hasil Pre-Test & Post-Test pengetahuan', checked: true },
            { text: 'Rekap hasil pemeriksaan TD, LiLA, pemasangan stiker P4K & buku KIA', checked: true },
            { text: 'Dokumentasi foto geotagging kegiatan & bukti SPJ realisasi dana BOK', checked: true }
        ],
        ringkasan: {
            dasar: 'Dilaksanakan berdasarkan RPK Bulanan Juni ' + yr + ' dan KAK Nomor 400.7/012/430.9.3.15/' + yr + ' sebagai pemenuhan standar akreditasi Bab II Kriteria 2.6.3 dan percepatan penurunan AKI/AKB serta stunting.',
            pelaksanaan: 'Terlaksana 4 kali pertemuan berturut-turut (4, 11, 18, dan 25 Juni ' + yr + ') pukul 08.30–11.30 WIB di Balai Desa Jambesari oleh Bidan Desa, Nutrisionis, dan Promkes bersama 2 Kader Posyandu serta dukungan Pemerintah Desa.',
            sasaran: 'Target 15 orang ibu hamil; realisasi rata-rata kehadiran 14 orang per pertemuan (93,3%) didampingi 2 kader dan 3 petugas (total 19 orang/pertemuan).',
            hasil: 'Seluruh 4 pertemuan terlaksana (100%); 13 dari 14 peserta (92,9%) memperoleh skor Post-Test >= 80 (rata-rata naik dari 62,5 menjadi 86,4); 100% peserta terpasang stiker P4K; teridentifikasi 2 ibu hamil anemia ringan dan 1 ibu hamil KEK yang langsung ditangani.',
            kendala: '1 orang ibu hamil tidak hadir pada Pertemuan III–IV karena bekerja musiman di luar desa; 3 peserta belum didampingi suami karena jam pelaksanaan bertepatan jam kerja petani.',
            rtl: 'Kunjungan rumah edukasi oleh Bidan Desa & Kader bagi 1 peserta mangkir (H+3); pemberian PMT lokal & TTD terpantau bagi 3 bumil anemia/KEK; penjadwalan 1 sesi khusus melibatkan suami pada angkatan desa berikutnya.',
            biaya: 'Total realisasi Rp 2.090.000 dari pagu Rp 2.150.000 (serapan 97,2%) bersumber dari Dana BOK Tahun Anggaran ' + yr + ' dengan sisa efisiensi Rp 60.000.'
        },
        sections: [
            {
                judul: 'PENDAHULUAN',
                intro: 'Pelayanan kesehatan ibu hamil merupakan pilar utama Klaster 2 dalam Integrasi Layanan Primer (ILP) sesuai Permenkes Nomor 19 Tahun 2024 dan Standar Akreditasi Puskesmas KMK HK.01.07/MENKES/165/2023 Bab II Kriteria 2.6.3. Kelas Ibu Hamil diselenggarakan untuk meningkatkan pengetahuan, kesiapan persalinan aman (P4K), pemenuhan gizi 1.000 Hari Pertama Kehidupan, serta deteksi dini tanda bahaya kehamilan.\n\nLaporan pelaksanaan kegiatan ini disusun sebagai bentuk pertanggungjawaban teknis dan administratif (bukti dokumen Kode D) atas realisasi RPK Bulanan dan KAK Kelas Ibu Hamil Desa Jambesari Tahun ' + yr + '.',
                orientation: 'portrait',
                role: 'normal',
                tables: [],
                subs: [
                    {
                        judul: 'Dasar Pelaksanaan',
                        isi: '1. Keputusan Menteri Kesehatan RI Nomor HK.01.07/MENKES/165/2023 tentang Standar Akreditasi Puskesmas (Bab II Kriteria 2.6.3 & Bab IV Kriteria 4.2.1).\n2. Peraturan Menteri Kesehatan RI Nomor 19 Tahun 2024 tentang Penyelenggaraan Puskesmas (Integrasi Layanan Primer).\n3. Rencana Pelaksanaan Kegiatan (RPK) Bulanan Klaster 2 dan KAK Nomor 400.7/012/430.9.3.15/' + yr + '.',
                        orientation: 'inherit',
                        tables: []
                    },
                    {
                        judul: 'Tujuan Pelaporan',
                        isi: '1. Menyajikan realisasi pelaksanaan 4 pertemuan Kelas Ibu Hamil dibandingkan terhadap jadwal dan indikator KAK.\n2. Mendokumentasikan capaian peningkatan pengetahuan (Pre/Post-Test), hasil skrining risiko ibu hamil, serta realisasi serapan dana BOK.\n3. Merumuskan analisis hambatan dan Rencana Tindak Lanjut (RTL) perbaikan berkelanjutan (PDCA/PDSA).',
                        orientation: 'inherit',
                        tables: []
                    }
                ]
            },
            {
                judul: 'PELAKSANAAN KEGIATAN',
                intro: 'Kegiatan dilaksanakan secara tatap muka interaktif di Balai Desa Jambesari menggunakan Lembar Balik Kelas Ibu Hamil Kemenkes, Buku KIA, alat pemeriksaan TD/LiLA, bahan demo menu isi piringku, serta matras senam hamil. Seluruh 4 pertemuan berjalan sesuai jadwal tanpa pergeseran waktu.',
                orientation: 'landscape',
                role: 'normal',
                tables: [
                    {
                        judul: 'Tabel 1. Rekapitulasi Pelaksanaan, Kehadiran & Hasil Skrining Kelas Ibu Hamil Desa Jambesari',
                        cols: ['No', 'Pertemuan & Tanggal', 'Materi & Praktik', 'Hadir / Target', 'Skor Pre/Post-Test', 'Temuan Risiko (KEK/Anemia/TD)', 'Tindak Lanjut Langsung'],
                        rows: [
                            ['1', 'Pertemuan I (4 Juni ' + yr + ')', 'Pre-Test, Perubahan Kehamilan, Tanda Bahaya & Gizi Bumil', '15 / 15 (100%)', 'Rata-rata Pre: 62,5', '2 Bumil Hb < 11 g/dL, 1 Bumil LiLA 22,5 cm (KEK)', 'Konseling gizi & pemberian TTD + jadwal PMT lokal'],
                            ['2', 'Pertemuan II (11 Juni ' + yr + ')', 'Persiapan Persalinan Aman, Stiker P4K & Demo Menu Gizi', '14 / 15 (93,3%)', 'Stiker P4K: 14/14', 'Semua TD normal (<130/80 mmHg)', 'Pengisian amanat persalinan & calon donor darah'],
                            ['3', 'Pertemuan III (18 Juni ' + yr + ')', 'Perawatan Nifas, IMD/ASI Eksklusif, KB & Tanda Bahaya BBL', '13 / 15 (86,7%)', 'Diskusi aktif', '1 Bumil izin kerja luar desa, 1 izin kontrol RS', 'Koordinasi kader desa untuk jadwal kunjungan rumah'],
                            ['4', 'Pertemuan IV (25 Juni ' + yr + ')', 'Pencegahan Penyakit Menular, Senam Hamil & Post-Test', '14 / 15 (93,3%)', 'Rata-rata Post: 86,4 (+23,9)', '13/14 (92,9%) lulus skor >= 80', 'Penyerahan buku KIA lengkap & jadwal ANC K6']
                        ]
                    }
                ],
                subs: []
            },
            {
                judul: 'HASIL DAN CAPAIAN INDIKATOR KEGIATAN',
                intro: 'Evaluasi keberhasilan kegiatan dibandingkan secara objektif terhadap 6 indikator target yang ditetapkan dalam KAK Kelas Ibu Hamil sebagaimana tercantum pada tabel capaian berikut:',
                orientation: 'landscape',
                role: 'capaian',
                tables: [],
                subs: []
            },
            {
                judul: 'REALISASI ANGGARAN DAN PERTANGGUNGJAWABAN BIAYA',
                intro: 'Pelaksanaan kegiatan menggunakan alokasi dana BOK Tahun Anggaran ' + yr + ' secara akuntabel dengan seluruh kuitansi, daftar hadir, dan bukti pembelian bahan terlampir pada SPJ Bendahara BOK:',
                orientation: 'landscape',
                role: 'biaya',
                tables: [],
                subs: []
            },
            {
                judul: 'EVALUASI, ANALISIS MASALAH DAN RENCANA TINDAK LANJUT (PDCA/PDSA)',
                intro: 'Berdasarkan hasil pemantauan pelaksanaan, umpan balik peserta (masukan agar jadwal melibatkan suami pada akhir pekan/sore), dan temuan risiko kehamilan, disusun matriks analisis masalah, RTL, serta tindak lanjut perbaikan berikut:',
                orientation: 'landscape',
                role: 'rtl',
                tables: [],
                subs: []
            },
            {
                judul: 'PENUTUP',
                intro: 'Kegiatan Kelas Ibu Hamil Terpadu Desa Jambesari Tahun ' + yr + ' telah terlaksana dengan baik dan memenuhi seluruh target indikator utama KAK serta elemen penilaian akreditasi Bab II Kriteria 2.6.3. Hasil laporan ini akan disampaikan pada Lokakarya Mini Bulanan Puskesmas sebagai bahan koordinasi lintas program dan tindak lanjut kunjungan rumah sasaran risiko tinggi.',
                orientation: 'portrait',
                role: 'normal',
                tables: [],
                subs: []
            }
        ],
        capaianModule: {
            enabled: true,
            orientation: 'landscape',
            judul: 'Tabel 2. Capaian Indikator Keberhasilan Kegiatan (Target KAK vs Realisasi)',
            rows: [
                { indikator: 'Pelaksanaan 4 Sesi Pertemuan Sesuai Jadwal KAK', satuan: 'Sesi', target: 4, realisasi: 4, keterangan: 'Seluruh 4 sesi terlaksana tepat waktu di Balai Desa' },
                { indikator: 'Rata-Rata Tingkat Kehadiran Peserta Ibu Hamil', satuan: '%', target: 90, realisasi: 93.3, keterangan: 'Rata-rata 14 dari 15 sasaran hadir per pertemuan' },
                { indikator: 'Peserta Mengalami Peningkatan Pengetahuan (Post-Test >= 80)', satuan: '%', target: 85, realisasi: 92.9, keterangan: '13 dari 14 peserta mencapai skor >= 80 (naik +23,9 poin)' },
                { indikator: 'Kepemilikan Stiker P4K & Rencana Persalinan di Fasyankes', satuan: '%', target: 100, realisasi: 100, keterangan: '15 ibu hamil telah terisi lengkap amanat persalinan di Buku KIA' },
                { indikator: 'Tindak Lanjut Ibu Hamil Risiko Tinggi (Anemia/KEK)', satuan: '%', target: 100, realisasi: 100, keterangan: '3 bumil Risti telah mendapat TTD, konseling gizi & PMT lokal' }
            ]
        },
        biayaModule: {
            enabled: true,
            orientation: 'landscape',
            judul: 'Tabel 3. Realisasi Penggunaan Anggaran Kegiatan Kelas Ibu Hamil (Dana BOK)',
            catatan: 'Bukti pengeluaran asli (kuitansi, nota belanja, daftar penerimaan transport, & daftar hadir konsumsi) telah diverifikasi Bendahara BOK UPTD Puskesmas Jambesari.',
            rows: [
                { uraian: 'Konsumsi Snack Peserta Ibu Hamil, Kader & Petugas (4 Pertemuan)', sumberDana: 'BOK', pagu: 1200000, realisasi: 1140000, keterangan: 'Realisasi 76 kotak x Rp 15.000 (sesuai daftar hadir)' },
                { uraian: 'Transport Petugas Fasilitator (3 Petugas x 4 Pertemuan)', sumberDana: 'BOK', pagu: 600000, realisasi: 600000, keterangan: '12 OH x Rp 50.000 sesuai surat tugas & SPPD' },
                { uraian: 'Penggandaan Lembar Pre/Post-Test, Materi & Stiker P4K', sumberDana: 'BOK', pagu: 150000, realisasi: 150000, keterangan: '15 paket lengkap (nota fotokopi terlampir)' },
                { uraian: 'Bahan Demonstrasi Menu Gizi Seimbang Ibu Hamil (4 Sesi)', sumberDana: 'BOK', pagu: 200000, realisasi: 200000, keterangan: '4 paket bahan pangan lokal bergizi' }
            ]
        },
        rtlModule: {
            enabled: true,
            orientation: 'landscape',
            judul: 'Tabel 4. Matriks Analisis Masalah, Rencana Tindak Lanjut (RTL) & Tindak Lanjut (PDCA/PDSA)',
            rows: [
                { masalah: '1 orang ibu hamil tidak hadir pada Pertemuan III–IV', akarMasalah: 'Sasaran bekerja musiman di luar desa saat hari pelaksanaan', rtl: 'Melakukan kunjungan rumah edukasi personal (materi nifas/BBL) & pemeriksaan ANC', pj: 'Bidan Desa Jambesari & Kader', targetWaktu: '28 Juni ' + yr, statusTL: 'Terlaksana (Kunjungan rumah 27 Juni)' },
                { masalah: 'Ditemukan 2 bumil anemia ringan & 1 bumil KEK (LiLA 22,5 cm)', akarMasalah: 'Asupan protein hewani kurang & kepatuhan minum TTD belum teratur', rtl: 'Pemberian PMT pangan lokal 90 hari, pantauan minum TTD mingguan & cek Hb ulang 1 bulan', pj: 'Nutrisionis & Bidan Desa', targetWaktu: 'Juli – Sep ' + yr, statusTL: 'Berjalan (PMT & kartu pantau aktif)' },
                { masalah: 'Keterlibatan suami dalam diskusi P4K masih rendah (20%)', akarMasalah: 'Jam pelaksanaan pagi (08.30) berbenturan dengan jam kerja pertanian suami', rtl: 'Menjadwalkan 1 sesi khusus edukasi P4K/Suami Siaga pada sore/akhir pekan di angkatan desa berikutnya', pj: 'PJ Klaster 2 & Promkes', targetWaktu: 'Juli ' + yr, statusTL: 'Masuk revisi RPK Bulan Juli' }
            ]
        },
        fotoModule: {
            enabled: true,
            orientation: 'portrait',
            cols: '2',
            judul: 'DOKUMENTASI FOTO PELAKSANAAN KELAS IBU HAMIL DESA JAMBESARI',
            items: []
        },
        lampirans: [
            {
                judul: 'NOTULENSI SINGKAT & REKAP UMPAN BALIK PESERTA KELAS IBU HAMIL',
                intro: 'Ringkasan jalannya diskusi dan umpan balik sasaran pada Pertemuan I s.d. IV Kelas Ibu Hamil Desa Jambesari Tahun ' + yr + '.',
                orientation: 'portrait',
                tables: [
                    {
                        judul: 'Tabel Lampiran 1. Ringkasan Notulensi & Umpan Balik Peserta',
                        cols: ['No', 'Hari / Tanggal', 'Pokok Bahasan & Diskusi', 'Umpan Balik / Masukan Peserta', 'Tindak Lanjut Fasilitator'],
                        rows: [
                            ['1', 'Kamis, 4 Juni ' + yr, 'Pembukaan, Pre-Test, tanda bahaya kehamilan & anemia', 'Peserta menanyakan cara mengatasi mual saat minum TTD', 'Edukasi konsumsi TTD malam hari dengan air putih/jeruk, hindari teh/kopi'],
                            ['2', 'Kamis, 11 Juni ' + yr, 'Persiapan P4K, tabulin, calon donor darah & demo gizi', 'Peserta menyukai demo olahan telur-ikan lokal murah', 'Dibagikan lembar resep menu ibu hamil dari Nutrisionis'],
                            ['3', 'Kamis, 18 Juni ' + yr, 'Perawatan nifas, IMD, ASI Eksklusif & tanda bahaya BBL', 'Peserta meminta sesi singkat khusus untuk suami/keluarga', 'Dijadwalkan sesi Suami Siaga pada angkatan berikutnya'],
                            ['4', 'Kamis, 25 Juni ' + yr, 'Senam ibu hamil terpandu, Post-Test & penutupan', 'Peserta merasa lebih tenang & paham jadwal kontrol K6', 'Disepakati grup WA pemantauan kehamilan bersama Bidan Desa']
                        ]
                    }
                ],
                outro: 'Daftar hadir asli bermaterai/tanda tangan basah peserta serta lembar jawaban Pre/Post-Test disimpan pada bundel arsip Klaster 2.'
            }
        ]
    };
}

function buildPresetLapKegLokminLS() {
    var yr = getDefaultYear();
    return {
        catalogId: 'LAP-K1-19',
        judul: 'PELAKSANAAN LOKAKARYA MINI (LOKMIN) TRIWULANAN LINTAS SEKTOR TRIWULAN II TAHUN ' + yr,
        subjudul: 'Klaster 1 Manajemen — Penguatan Koordinasi Lintas Sektor & Dukungan SPM/ILP/CKG',
        noAcuan: '400.7/018/430.9.3.15/' + yr,
        kodeEP: 'Bab I — Standar 1.6, Kriteria 1.6.2 (EP a, b, c)',
        kodeRDOWS: 'D, W',
        periodePelaksanaan: 'Rabu, 17 Juni ' + yr + ' (Pukul 09.00 – 12.30 WIB)',
        lokasi: 'Pendopo Kecamatan Jambesari Darussholah',
        klaster: 'Klaster 1 Manajemen',
        sumberDana: 'BOK UPTD Puskesmas Jambesari',
        penyusun: 'Tim Manajemen & Sekretariat Lokmin Puskesmas',
        jabatanPenyusun: 'Kepala Sub Bagian Tata Usaha / PJ Klaster 1',
        alurTanggungJawab: 'Sekretariat Lokmin -> Verifikasi Kasubbag TU -> Pengesahan Kepala Puskesmas -> Distribusi Notulensi & Kesepakatan ke Camat, 9 Kepala Desa, KUA, Korwil Pendidikan & Dinkes.',
        caraIsiHitung: '1. Evaluasi terlebih dahulu % Realisasi Kesepakatan Lokmin Triwulan I = (Selesai / Total Kesepakatan) x 100%. 2. Dokumentasikan komitmen dukungan konkret lintas sektor untuk 3 bulan mendatang (Triwulan III). 3. Lampirkan UDNF lengkap.',
        buktiD: [
            { text: 'Undangan resmi Lokmin Lintas Sektor (ditandatangani Camat/Kapus)', checked: true },
            { text: 'Daftar hadir peserta lintas sektor & lintas program (42 dari 45 undangan)', checked: true },
            { text: 'Notulensi pembahasan capaian PKP, CKG, Stunting, TB & hambatan lapangan', checked: true },
            { text: 'Matriks kesepakatan dukungan lintas sektor Triwulan III bertandatangan', checked: true },
            { text: 'Dokumentasi foto pelaksanaan & bukti pertanggungjawaban dana BOK', checked: true }
        ],
        ringkasan: {
            dasar: 'Dilaksanakan sesuai jadwal RPK Triwulan II Tahun ' + yr + ' dan pemenuhan Standar Akreditasi Bab I Kriteria 1.6.2 untuk harmonisasi dukungan lintas sektor terhadap pencapaian SPM, CKG, dan Program Prioritas Nasional.',
            pelaksanaan: 'Terlaksana pada Rabu, 17 Juni ' + yr + ' pukul 09.00–12.30 WIB di Pendopo Kecamatan Jambesari Darussholah dipimpin Camat bersama Kepala Puskesmas serta dihadiri 9 Kepala Desa, TP PKK, Korwil Pendidikan, KUA, Danramil, Kapolsek, dan seluruh PJ Klaster.',
            sasaran: 'Target 45 peserta undangan; hadir 42 peserta (93,3%) mewakili seluruh unsur lintas sektor tingkat kecamatan dan desa.',
            hasil: '85,7% (6 dari 7) kesepakatan Lokmin Triwulan I terlaksana; disepakati 5 rencana kerja dukungan lintas sektor Triwulan III meliputi mobilisasi sasaran CKG desa, percepatan ODF/STBM, pendanaan PMT lokal Dana Desa, skrining anemia remaja putri sekolah, dan pelacakan terduga TBC.',
            kendala: 'Cakupan kehadiran usia produktif dan lansia pada skrining Cek Kesehatan Gratis (CKG) di 3 desa masih di bawah 55%; pelaporan data catin dari sebagian modin/desa belum terintegrasi H-14 sebelum akad.',
            rtl: 'Penerbitan surat edaran Camat untuk gerakan hari CKG desa terintegrasi Posyandu Siklus Hidup; penandatanganan alur rujukan skrining catin bersama KUA Kecamatan; evaluasi progres setiap bulan melalui grup koordinasi desa.',
            biaya: 'Total realisasi Rp 2.250.000 dari pagu Rp 2.400.000 (serapan 93,8%) bersumber dari Dana BOK Tahun Anggaran ' + yr + '.'
        },
        sections: [
            {
                judul: 'PENDAHULUAN',
                intro: 'Lokakarya Mini (Lokmin) Triwulanan Lintas Sektor merupakan forum strategis komunikasi, koordinasi, dan penggalangan komitmen pembangunan berwawasan kesehatan di tingkat Kecamatan Jambesari Darussholah. Sesuai KMK HK.01.07/MENKES/165/2023 Bab I Kriteria 1.6.2, forum ini memantau peran lintas sektor dalam pelaksanaan pelayanan kesehatan serta menyepakati dukungan konkret untuk 3 bulan mendatang.',
                orientation: 'portrait',
                role: 'normal',
                tables: [],
                subs: []
            },
            {
                judul: 'PELAKSANAAN & POKOK PEMBAHASAN LOKMIN LINTAS SEKTOR',
                intro: 'Pertemuan membahas 4 agenda utama: (1) Evaluasi tindak lanjut kesepakatan Lokmin Triwulan I, (2) Paparan capaian PKP, SPM, PPN (Stunting, AKI/AKB, Imunisasi, TB, PTM) & Program CKG Semester I, (3) Diskusi hambatan lapangan per desa, dan (4) Penetapan kesepakatan dukungan lintas sektor Triwulan III.',
                orientation: 'landscape',
                role: 'normal',
                tables: [
                    {
                        judul: 'Tabel 1. Pembahasan Permasalahan, Kesepakatan Dukungan Lintas Sektor & Tindak Lanjut',
                        cols: ['No', 'Klaster / Sektor Terkait', 'Permasalahan & Hambatan Dibahas', 'Rekomendasi / Dukungan Disepakati', 'Penanggung Jawab', 'Target Waktu', 'Status TL Triwulan I'],
                        rows: [
                            ['1', 'Camat & 9 Kepala Desa (Klaster 3/CKG)', 'Cakupan CKG usia produktif & lansia di 3 desa masih < 55%', 'Surat edaran Camat & mobilisasi warga via RT/RW saat Posyandu Siklus Hidup', 'Camat, Kades & PJ CKG', 'Jul – Sep ' + yr, 'Baru (Skala Prioritas)'],
                            ['2', 'Kepala Desa & TP PKK (Klaster 2/Stunting)', 'Masih ada 18 balita weight faltering & 6 bumil KEK', 'Sinergi anggaran PMT lokal Dana Desa & pemantauan kader pendamping', '9 Kades, TP PKK & Gizi', 'Jul – Sep ' + yr, 'Berjalan (85% Desa)'],
                            ['3', 'Korwil Pendidikan & 12 Sekolah (Klaster 2)', 'Kepatuhan konsumsi TTD remaja putri di 4 sekolah < 75%', 'Penetapan hari minum TTD serentak tiap Jumat & pengawasan Guru UKS', 'Korwil Dikbud & PJ UKS', 'Agt – Sep ' + yr, 'Tercapai (8/12 Sekolah)'],
                            ['4', 'KUA Kecamatan (Klaster 2/Catin)', 'Sebagian calon pengantin datang skrining < H-3 akad', 'KUA mensyaratkan surat keterangan skrining CKG/Kespro H-14 sebelum berkas lengkap', 'Kepala KUA & Bidkor', 'Mulai Juli ' + yr, 'Dalam Perbaikan'],
                            ['5', 'Kader Desa & Babinsa/Bhabinkamtibmas (Klaster 4)', 'Penemuan terduga TBC aktif masih 68% dari target semester', 'Dukungan investigasi kontak serumah & edukasi etika batuk/bebas stigma di desa', 'PJ Klaster 4 & Desa', 'Jul – Sep ' + yr, 'Berjalan (70%)']
                        ]
                    }
                ],
                subs: []
            },
            {
                judul: 'CAPAIAN INDIKATOR PELAKSANAAN KEGIATAN',
                intro: 'Rekapitulasi ketercapaian indikator pelaksanaan Lokakarya Mini Triwulan II disajikan sebagai berikut:',
                orientation: 'landscape',
                role: 'capaian',
                tables: [],
                subs: []
            },
            {
                judul: 'REALISASI ANGGARAN KEGIATAN',
                intro: 'Rincian realisasi pembiayaan Lokakarya Mini Lintas Sektor Triwulan II bersumber dari Dana BOK:',
                orientation: 'landscape',
                role: 'biaya',
                tables: [],
                subs: []
            },
            {
                judul: 'ANALISIS HAMBATAN DAN RENCANA TINDAK LANJUT (RTL)',
                intro: 'Tindak lanjut atas kesepakatan lintas sektor dipantau secara berkala melalui matriks PDCA berikut:',
                orientation: 'landscape',
                role: 'rtl',
                tables: [],
                subs: []
            },
            {
                judul: 'PENUTUP',
                intro: 'Seluruh rekomendasi dan komitmen lintas sektor yang disepakati pada Lokakarya Mini Triwulan II ini menjadi bahan acuan penyelarasan RPK Triwulan III Tahun ' + yr + ' dan akan dievaluasi kembali pada Lokakarya Mini Triwulan III mendatang.',
                orientation: 'portrait',
                role: 'normal',
                tables: [],
                subs: []
            }
        ],
        capaianModule: {
            enabled: true,
            orientation: 'landscape',
            judul: 'Tabel 2. Capaian Indikator Pelaksanaan Lokakarya Mini Lintas Sektor Triwulan II',
            rows: [
                { indikator: 'Tingkat Kehadiran Undangan Lintas Sektor & Lintas Program', satuan: '%', target: 90, realisasi: 93.3, keterangan: '42 dari 45 undangan hadir penuh' },
                { indikator: 'Realisasi Tindak Lanjut Kesepakatan Lokmin Triwulan I', satuan: '%', target: 85, realisasi: 85.7, keterangan: '6 dari 7 poin kesepakatan TW I telah tuntas' },
                { indikator: 'Keterwakilan Desa Wilayah Kerja (9 Desa)', satuan: 'Desa', target: 9, realisasi: 9, keterangan: '100% desa hadir (Kepala Desa / Sekretaris Desa)' },
                { indikator: 'Terumuskannya Komitmen Tertulis Dukungan Lintas Sektor TW III', satuan: 'Poin', target: 5, realisasi: 5, keterangan: '5 kesepakatan konkret ditandatangani bersama' }
            ]
        },
        biayaModule: {
            enabled: true,
            orientation: 'landscape',
            judul: 'Tabel 3. Realisasi Anggaran Lokakarya Mini Lintas Sektor Triwulan II',
            catatan: 'SPJ lengkap beserta tanda terima konsumsi, penggandaan materi, dan daftar hadir telah diserahkan ke Bendahara BOK.',
            rows: [
                { uraian: 'Konsumsi Snack & Makan Siang Peserta Lokmin LS (45 Org)', sumberDana: 'BOK', pagu: 2250000, realisasi: 2100000, keterangan: 'Realisasi 42 peserta x Rp 50.000' },
                { uraian: 'Penggandaan Bahan Paparan PKP/CKG & Lembar Kesepakatan', sumberDana: 'BOK', pagu: 150000, realisasi: 150000, keterangan: '1 paket penggandaan & ATK rapat' }
            ]
        },
        rtlModule: {
            enabled: true,
            orientation: 'landscape',
            judul: 'Tabel 4. Matriks Analisis Hambatan & Rencana Tindak Lanjut Kesepakatan Lintas Sektor',
            rows: [
                { masalah: 'Partisipasi warga usia produktif pada CKG di 3 desa masih < 55%', akarMasalah: 'Sosialisasi jadwal CKG belum masif hingga tingkat RT/RW dan warga bekerja pagi hari', rtl: 'Distribusi Surat Edaran Camat & pembukaan jadwal CKG jemput bola di balai desa/Posyandu', pj: 'PJ CKG & 3 Kepala Desa', targetWaktu: 'Juli ' + yr, statusTL: 'Surat edaran diterbitkan 22 Juni' },
                { masalah: 'Alur skrining Catin ke Puskesmas belum seragam H-14', akarMasalah: 'Belum ada kesepakatan tertulis teknis verifikasi berkas antara KUA dan desa', rtl: 'Rapat teknis tindak lanjut bersama Kepala KUA & sosialisasi ke seluruh modin desa', pj: 'PJ Klaster 2 & KUA', targetWaktu: '10 Juli ' + yr, statusTL: 'Dijadwalkan dalam RPK Juli' }
            ]
        },
        fotoModule: { enabled: true, orientation: 'portrait', cols: '2', judul: 'DOKUMENTASI FOTO LOKAKARYA MINI LINTAS SEKTOR TRIWULAN II', items: [] },
        lampirans: []
    };
}

function buildPresetLapProgCKG() {
    var yr = getDefaultYear();
    return {
        catalogId: 'LAP-CKG-01',
        judul: 'PROGRAM CEK KESEHATAN GRATIS (CKG) & INTERVENSI LANJUT TERINTEGRASI WILAYAH SEMESTER I TAHUN ' + yr,
        subjudul: 'Integrasi Layanan Primer (ILP) — Transformasi Standar 2.5 (Pengganti PIS-PK)',
        noAcuan: '400.7/005/430.9.3.15/' + yr,
        kodeEP: 'Bab II — Standar 2.5, Kriteria 2.5.1–2.5.2 (Transformasi CKG Pengganti PIS-PK)',
        kodeRDOWS: 'D, W',
        periodePelaksanaan: 'Januari s.d. Juni ' + yr + ' (Semester I)',
        lokasi: 'UPTD Puskesmas Jambesari, 9 Pustu & 45 Posyandu Siklus Hidup (9 Desa)',
        klaster: 'Lintas Klaster ILP (Klaster 2, 3, 4 & Laboratorium)',
        sumberDana: 'BOK & BLUD UPTD Puskesmas Jambesari',
        penyusun: 'Tim Pelaksana Program Cek Kesehatan Gratis (CKG)',
        jabatanPenyusun: 'Koordinator Program CKG / PJ Klaster 3',
        alurTanggungJawab: 'Tim CKG Klaster 2-3-4 & Lab -> Kompilasi Koordinator CKG -> Pembahasan Lokmin Bulanan/Triwulanan -> Pengesahan Kepala Puskesmas -> Pelaporan Dinkes Kab. Bondowoso & Portal ASIK/SatuSehat.',
        caraIsiHitung: '1. Program PIS-PK telah dihapus dan digantikan CKG berbasis siklus hidup. 2. Cakupan CKG (%) = (Jumlah Penduduk Diperiksa CKG / Target Sasaran Siklus Hidup) x 100%. 3. % Intervensi Lanjut = (Sasaran Berisiko Ditindaklanjuti / Total Temuan Berisiko) x 100%.',
        buktiD: [
            { text: 'Rekap capaian skrining CKG per kelompok siklus hidup & desa (ekspor ASIK/SatuSehat)', checked: true },
            { text: 'Pemetaan masalah & faktor risiko hasil CKG tingkat wilayah/9 desa', checked: true },
            { text: 'Notulensi pembahasan pemetaan CKG & rencana intervensi lanjut pada Lokmin LP/LS', checked: true },
            { text: 'Rekap pelaksanaan intervensi lanjut (rujukan UKP/Pandu PTM/kunjungan rumah) & update data', checked: true },
            { text: 'Dokumentasi foto layanan CKG dalam gedung & jemput bola desa', checked: true }
        ],
        ringkasan: {
            dasar: 'Menindaklanjuti transformasi kebijakan Kemenkes RI bahwa Program PIS-PK telah dihapus dan digantikan oleh Program Cek Kesehatan Gratis (CKG) berbasis siklus hidup (ILP), laporan ini memenuhi kebutuhan bukti pemetaan wilayah dan intervensi lanjut pada Standar 2.5 KMK 165/2023.',
            pelaksanaan: 'Dilaksanakan harian di ruang layanan Klaster 2, 3, 4 dan Laboratorium UPTD Puskesmas Jambesari serta pelayanan luar gedung pada 9 Pustu, 12 sekolah, dan 45 Posyandu Siklus Hidup sepanjang Januari–Juni ' + yr + '.',
            sasaran: 'Total target sasaran Semester I sebanyak 7.500 penduduk lintas siklus hidup; realisasi terperiksa CKG sebanyak 5.790 penduduk (77,2%) dan seluruhnya terinput pada aplikasi ASIK/SatuSehat.',
            hasil: 'Ditemukan faktor risiko dominan berupa Hipertensi/Pra-Hipertensi (18,4% pada dewasa/lansia), Obesitas Sentral (21,6%), Gula Darah tinggi/DM (8,9%), Anemia remaja putri (14,2%), serta risiko gangguan pertumbuhan balita (6,8%). Sebanyak 91,5% sasaran berisiko telah menerima intervensi lanjut terintegrasi UKP & UKM.',
            kendala: 'Cakupan CKG kelompok usia dewasa laki-laki (18–59 tahun) baru mencapai 64,2% karena keterbatasan waktu datang pada jam kerja; sebagian warga belum mengaktifkan aplikasi SatuSehat Mobile saat pendaftaran.',
            rtl: 'Pembukaan loket bantu pendaftaran CKG manual-ke-ASIK oleh kader desa; penyelenggaraan CKG jemput bola di tempat kerja/balai desa akhir pekan pada 3 desa berkinerja rendah; penguatan tindak lanjut Pandu PTM & kunjungan rumah kader Pustu.',
            biaya: 'Total realisasi Rp 8.450.000 dari pagu Rp 9.200.000 (serapan 91,8%) bersumber dari BOK & BLUD untuk BMHP/reagen skrining (stik gula darah, kolesterol, Hb) dan operasional tim jemput bola.'
        },
        sections: [
            {
                judul: 'PENDAHULUAN',
                intro: 'Sejalan dengan agenda Transformasi Layanan Primer dan Integrasi Layanan Primer (ILP), Kementerian Kesehatan telah menghapus skema pendataan PIS-PK dan menggantikannya dengan Program Cek Kesehatan Gratis (CKG) yang menjangkau seluruh kelompok siklus hidup secara proaktif. Melalui CKG, Puskesmas memetakan status kesehatan dan faktor risiko masyarakat di wilayah kerja secara real-time melalui aplikasi ASIK/SatuSehat untuk segera ditindaklanjuti secara terintegrasi antara UKM dan UKP.\n\nLaporan Semester I Tahun ' + yr + ' ini menyajikan capaian skrining CKG pada 5 kelompok siklus hidup, pemetaan masalah kesehatan wilayah Kecamatan Jambesari Darussholah, realisasi intervensi lanjut lintas klaster, serta rencana perbaikan Semester II.',
                orientation: 'portrait',
                role: 'normal',
                tables: [],
                subs: []
            },
            {
                judul: 'PEMETAAN CAPAIAN CKG PER SIKLUS HIDUP DAN INTERVENSI LANJUT',
                intro: 'Data hasil pemeriksaan CKG yang terekam pada portal ASIK/SatuSehat selama Januari–Juni ' + yr + ' dipetakan menurut kelompok siklus hidup untuk menentukan prioritas intervensi lanjut tingkat wilayah:',
                orientation: 'landscape',
                role: 'normal',
                tables: [
                    {
                        judul: 'Tabel 1. Rekapitulasi Capaian Skrining Cek Kesehatan Gratis (CKG) per Siklus Hidup & Intervensi Lanjut',
                        cols: ['No', 'Kelompok Siklus Hidup', 'Target Semester I', 'Realisasi CKG', 'Cakupan (%)', 'Temuan Risiko / Penyakit Utama', 'Intervensi Lanjut (Klaster/UKP/Kunjungan Rumah)', 'Status ASIK'],
                        rows: [
                            ['1', 'Bayi Baru Lahir (SHK & BBL)', '205', '198', '96,6%', '3 BBLR, 0 dugaan hipotiroid kongenital', 'Perawatan metode kanguru, kunjungan neonatal (KN3) & konseling ASI', '100% Terentri'],
                            ['2', 'Balita & Anak Prasekolah', '920', '782', '85,0%', '53 balita BB tidak naik (T)/gizi kurang, 14 karies gigi', 'PMT pangan lokal, konseling PMBA, rujuk poli gizi/gigi & pantau e-PPGBM', '100% Terentri'],
                            ['3', 'Anak Usia Sekolah & Remaja', '1.450', '1.218', '84,0%', '96 rematri anemia (Hb <12), 48 kelainan refraksi', 'Pemberian TTD mingguan, KIE gizi, rujukan pemeriksaan mata/UKP', '100% Terentri'],
                            ['4', 'Usia Dewasa (18–59 Tahun)', '3.650', '2.344', '64,2%', '412 HT/Pra-HT, 204 DM/GDS tinggi, 506 obesitas sentral, 19 terduga TB', 'Tata laksana Pandu PTM, cek TCM dahak, konseling UBM/diet, senam GERMAS', '100% Terentri'],
                            ['5', 'Lanjut Usia (>= 60 Tahun)', '1.275', '1.248', '97,9%', '348 Hipertensi, 162 DM, 84 gangguan penglihatan/geriatri', 'Pelayanan santun lansia, PRB/obat rutin bulanan & kunjungan rumah lansia Risti', '100% Terentri']
                        ]
                    }
                ],
                subs: []
            },
            {
                judul: 'CAPAIAN INDIKATOR PROGRAM CKG SEMESTER I',
                intro: 'Evaluasi kinerja penyelenggaraan Program CKG dibandingkan dengan target Semester I Tahun ' + yr + ':',
                orientation: 'landscape',
                role: 'capaian',
                tables: [],
                subs: []
            },
            {
                judul: 'REALISASI ANGGARAN PROGRAM CKG',
                intro: 'Rincian realisasi dukungan anggaran BMHP laboratorium skrining dan operasional lapangan CKG:',
                orientation: 'landscape',
                role: 'biaya',
                tables: [],
                subs: []
            },
            {
                judul: 'ANALISIS MASALAH, EVALUASI DAN RENCANA TINDAK LANJUT (PDCA/PDSA)',
                intro: 'Berdasarkan evaluasi pemetaan CKG antar-desa dan lintas kelompok umur, disusun matriks perbaikan Semester II:',
                orientation: 'landscape',
                role: 'rtl',
                tables: [],
                subs: []
            },
            {
                judul: 'PENUTUP',
                intro: 'Hasil pemetaan faktor risiko dari Program Cek Kesehatan Gratis (CKG) Semester I Tahun ' + yr + ' telah dikoordinasikan bersama seluruh Penanggung Jawab Klaster, unit UKP, dan lintas sektor melalui Lokakarya Mini untuk mempercepat intervensi lanjut dan meningkatkan derajat kesehatan masyarakat wilayah kerja UPTD Puskesmas Jambesari.',
                orientation: 'portrait',
                role: 'normal',
                tables: [],
                subs: []
            }
        ],
        capaianModule: {
            enabled: true,
            orientation: 'landscape',
            judul: 'Tabel 2. Capaian Indikator Kinerja Utama Program CKG Semester I Tahun ' + yr,
            rows: [
                { indikator: 'Cakupan Total Skrining CKG Lintas Siklus Hidup', satuan: '%', target: 80, realisasi: 77.2, keterangan: '5.790 dari 7.500 sasaran Semester I (perlu akselerasi kelompok dewasa)' },
                { indikator: 'Ketepatan & Kelengkapan Entri Data CKG di Aplikasi ASIK', satuan: '%', target: 100, realisasi: 100, keterangan: 'Seluruh pemeriksaan tervalidasi di dashboard ASIK/SatuSehat' },
                { indikator: 'Persentase Sasaran Berisiko CKG Mendapat Intervensi Lanjut', satuan: '%', target: 90, realisasi: 91.5, keterangan: 'Terintegrasi dengan Pandu PTM, KIA/Gizi, TB & rujukan FKTL' },
                { indikator: 'Desa dengan Peta Masalah CKG Dibahas di Lokmin LP/LS', satuan: 'Desa', target: 9, realisasi: 9, keterangan: 'Seluruh 9 desa telah dipetakan & diumpanbalikkan ke Kades' }
            ]
        },
        biayaModule: {
            enabled: true,
            orientation: 'landscape',
            judul: 'Tabel 3. Realisasi Anggaran Operasional & BMHP Program CKG Semester I',
            catatan: 'Pengadaan BMHP stik skrining menggunakan dana BLUD; transport tim luar gedung menggunakan dana BOK sesuai DPA.',
            rows: [
                { uraian: 'BMHP Stik Gula Darah, Kolesterol, Hb & Lancet Steril CKG', sumberDana: 'BLUD', pagu: 6500000, realisasi: 6050000, keterangan: 'Pengadaan triwulan I & II melalui e-Katalog' },
                { uraian: 'Transport Tim Jemput Bola CKG di 9 Desa (18 Kegiatan x 3 Org)', sumberDana: 'BOK', pagu: 2700000, realisasi: 2400000, keterangan: 'Realisasi 16 kali kegiatan jemput bola (48 OH)' }
            ]
        },
        rtlModule: {
            enabled: true,
            orientation: 'landscape',
            judul: 'Tabel 4. Matriks Analisis Masalah & RTL Percepatan CKG dan Intervensi Lanjut Semester II',
            rows: [
                { masalah: 'Cakupan CKG usia dewasa (18–59 thn) baru 64,2% (di bawah target 80%)', akarMasalah: 'Sasaran laki-laki pekerja tidak dapat datang ke Puskesmas pada jam kerja pagi', rtl: 'Menggelar CKG jemput bola akhir pekan/sore di balai desa & kantor kecamatan/instansi', pj: 'Koordinator CKG & PJ Klaster 3', targetWaktu: 'Juli – Sep ' + yr, statusTL: 'Disepakati di Lokmin LS Juni' },
                { masalah: '8,5% sasaran terdeteksi Hipertensi/DM belum kontrol rutin ke UKP', akarMasalah: 'Pasien merasa tidak ada keluhan sehingga menunda kunjungan kontrol obat', rtl: 'Kunjungan rumah pengingat oleh kader Pustu & edukasi kontrol rutin Pandu PTM/PRB', pj: 'PJ Klaster 3 & Bidan/Perawat Desa', targetWaktu: 'Juli – Des ' + yr, statusTL: 'Daftar by-name diserahkan ke 9 Pustu' }
            ]
        },
        fotoModule: { enabled: true, orientation: 'portrait', cols: '2', judul: 'DOKUMENTASI FOTO LAYANAN CEK KESEHATAN GRATIS (CKG)', items: [] },
        lampirans: []
    };
}

function buildPresetLapProgMutu() {
    var yr = getDefaultYear();
    return {
        catalogId: 'LAP-MT-01',
        judul: 'PENGUKURAN, VALIDASI, ANALISIS DAN PDSA INDIKATOR MUTU (INM, IMPP & IMPEL) TRIWULAN II TAHUN ' + yr,
        subjudul: 'Tim Peningkatan Mutu Puskesmas (PMP) — Bab V Standar 5.1 KMK 165/2023',
        noAcuan: '400.7/001/430.9.3.15/' + yr,
        kodeEP: 'Bab V — Standar 5.1, Kriteria 5.1.1–5.1.4 (EP b–e)',
        kodeRDOWS: 'R, D, O, W',
        periodePelaksanaan: 'April s.d. Juni ' + yr + ' (Triwulan II)',
        lokasi: 'Seluruh Unit & Klaster Pelayanan UPTD Puskesmas Jambesari',
        klaster: 'Tim Mutu Puskesmas (Klaster 1 Manajemen)',
        sumberDana: 'BLUD UPTD Puskesmas Jambesari',
        penyusun: 'Tim Peningkatan Mutu dan Keselamatan Pasien',
        jabatanPenyusun: 'Ketua Tim Mutu',
        alurTanggungJawab: 'PIC Data Unit (tgl 3) -> Validasi & Analisis Tim Mutu (tgl 5) -> Unggah Portal Mutu Fasyankes Kemenkes (maks tgl 10) -> Paparan Lokmin/RTM -> Pengesahan Kepala Puskesmas -> Pelaporan Dinkes Kab. Bondowoso.',
        caraIsiHitung: '1. Capaian (%) = (Numerator / Denominator) x 100%. 2. Kesesuaian Validasi Data (%) = (Jumlah Data Sama Validator vs Pengumpul / Total Sampel Validasi) x 100% (Sahih bila >= 90%). 3. Setiap indikator yang belum mencapai target wajib dilakukan uji coba siklus PDSA.',
        buktiD: [
            { text: 'Rekapitulasi hasil pengukuran bulanan 6 INM, IMPP & IMPEL sesuai profil indikator', checked: true },
            { text: 'Formulir & hasil validasi data indikator mutu (kesesuaian >= 90%)', checked: true },
            { text: 'Analisis data (perbandingan target, tren bulanan & standar best practice)', checked: true },
            { text: 'Dokumentasi siklus uji coba perbaikan PDSA dan evaluasinya', checked: true },
            { text: 'Bukti unggah Portal Mutu Fasyankes Kemenkes & sosialisasi ke LP/LS', checked: true }
        ],
        ringkasan: {
            dasar: 'Disusun sesuai Permenkes No. 30/2022 (INM) dan KMK 165/2023 Bab V Standar 5.1 sebagai bahan evaluasi mutu pelayanan Triwulan II dan agenda Rapat Tinjauan Manajemen (RTM) Semester I Tahun ' + yr + '.',
            pelaksanaan: 'Pengumpulan data dilakukan rutin setiap bulan oleh PIC Data Unit (Klaster 1–4 & Lintas Klaster), divalidasi oleh Validator Tim Mutu, dianalisis trennya, dan diunggah tepat waktu ke Portal Mutu Fasyankes Kemenkes.',
            sasaran: 'Seluruh 6 Indikator Nasional Mutu (INM), 2 Indikator Mutu Prioritas Puskesmas (IMPP — fokus TBC & Stunting), serta 5 Indikator Mutu Prioritas Pelayanan (IMPEL).',
            hasil: '5 dari 6 INM telah mencapai target nasional (APD 100%, Identifikasi Pasien 100%, Keberhasilan Pengobatan TB SO 92,3%, ANC sesuai standar 100%, Kepuasan Pasien IKM 87,4). Kepatuhan Kebersihan Tangan mencapai 82,5% (masih di bawah target >= 85%) dan telah dilakukan siklus PDSA. Validasi data sahih (96,4%).',
            kendala: 'Kepatuhan kebersihan tangan pada Momen 1 (sebelum kontak pasien) dan Momen 5 (setelah kontak lingkungan pasien) di jam padat poli umum/IGD masih sering terlewat; sebagian dispenser handrub dinding di ruang tunggu perlu isi ulang lebih cepat.',
            rtl: 'Uji coba PDSA penempatan handrub saku/meja periksa ergonomis, pemasangan stiker pengingat 5 Momen di layar komputer RME, serta penguatan supervisi champion PPI tiap klaster.',
            biaya: 'Pelaksanaan pengukuran dan validasi tidak memerlukan anggaran khusus (terintegrasi kegiatan rutin operasional & pengadaan handrub/poster melalui BLUD).'
        },
        sections: [
            {
                judul: 'PENDAHULUAN',
                intro: 'Peningkatan mutu berkesinambungan merupakan komitmen utama UPTD Puskesmas Jambesari untuk menjamin pelayanan yang efektif, aman, tepat waktu, efisien, adil, dan terintegrasi. Laporan Triwulan II Tahun ' + yr + ' ini menyajikan capaian 6 Indikator Nasional Mutu (INM) dan Indikator Mutu Prioritas Puskesmas (IMPP), hasil validasi kesahihan data, analisis tren, serta implementasi siklus perbaikan PDSA.',
                orientation: 'portrait',
                role: 'normal',
                tables: [],
                subs: []
            },
            {
                judul: 'HASIL PENGUKURAN, VALIDASI DATA DAN SIKLUS PDSA',
                intro: 'Validasi data dilaksanakan terhadap indikator dengan hasil di bawah target dan data yang akan dipublikasikan ke masyarakat. Seluruh hasil validasi memperoleh tingkat kesesuaian >= 90% (sahih):',
                orientation: 'landscape',
                role: 'normal',
                tables: [
                    {
                        judul: 'Tabel 1. Rincian Pengukuran, Validasi Data & Siklus PDSA Indikator Mutu Triwulan II',
                        cols: ['No', 'Nama Indikator (INM / IMPP)', 'Target (%)', 'Num / Den (TW II)', 'Capaian (%)', 'Validasi (%)', 'Analisis & Siklus PDSA (Plan–Do–Study–Act)'],
                        rows: [
                            ['1', 'Kepatuhan Kebersihan Tangan (INM)', '>= 85%', '495 / 600 peluang', '82,5%', '95,0% (Sahih)', 'Belum capai target (Momen 1 & 5 rendah). PDSA: handrub meja + reminder RME, uji coba 1 bln -> naik dr 79% (Apr) ke 85,5% (Jun)'],
                            ['2', 'Kepatuhan Penggunaan APD (INM)', '100%', '240 / 240 tindakan', '100,0%', '100% (Sahih)', 'Target tercapai & dipertahankan melalui stok APD harian & audit PPI'],
                            ['3', 'Kepatuhan Identifikasi Pasien (INM)', '100%', '300 / 300 pasien', '100,0%', '96,7% (Sahih)', 'Target tercapai (verifikasi 2 identitas: Nama & Tgl Lahir di semua unit)'],
                            ['4', 'Keberhasilan Pengobatan Pasien TB SO (INM)', '>= 90%', '24 / 26 pasien', '92,3%', '100% (Sahih)', 'Target tercapai; pertahankan pengawasan PMO & kunjungan rumah TB'],
                            ['5', 'Ibu Hamil Mendapat ANC Sesuai Standar (INM)', '100%', '98 / 98 bumil', '100,0%', '95,0% (Sahih)', 'Target tercapai (10T & USG dokter terpenuhi)'],
                            ['6', 'Kepuasan Pasien / Nilai IKM (INM)', '>= 76,61', '165 responden', '87,40', '96,0% (Sahih)', 'Kategori Baik (B); masukan utama pada kecepatan antrean farmasi']
                        ]
                    }
                ],
                subs: []
            },
            {
                judul: 'REKAPITULASI CAPAIAN INDIKATOR MUTU',
                intro: 'Ringkasan ketercapaian kuantitatif indikator mutu Triwulan II Tahun ' + yr + ':',
                orientation: 'landscape',
                role: 'capaian',
                tables: [],
                subs: []
            },
            {
                judul: 'ANALISIS MASALAH DAN RENCANA TINDAK LANJUT PERBAIKAN (PDSA)',
                intro: 'Tindak lanjut perbaikan untuk indikator di bawah target maupun area prioritas pelayanan dirumuskan pada matriks berikut:',
                orientation: 'landscape',
                role: 'rtl',
                tables: [],
                subs: []
            },
            {
                judul: 'PENUTUP',
                intro: 'Laporan indikator mutu Triwulan II ini telah diunggah ke Portal Mutu Fasyankes Kemenkes dan disosialisasikan kepada seluruh klaster. Evaluasi efektivitas siklus PDSA kebersihan tangan dan waktu tunggu farmasi akan dibahas pada Rapat Tinjauan Manajemen (RTM) Semester I.',
                orientation: 'portrait',
                role: 'normal',
                tables: [],
                subs: []
            }
        ],
        capaianModule: {
            enabled: true,
            orientation: 'landscape',
            judul: 'Tabel 2. Ringkasan Ketercapaian Indikator Mutu Triwulan II Tahun ' + yr,
            rows: [
                { indikator: 'Kepatuhan Kebersihan Tangan (INM)', satuan: '%', target: 85, realisasi: 82.5, keterangan: 'Tren membaik (Apr 79%, Mei 83%, Jun 85,5%) pasca PDSA' },
                { indikator: 'Kepatuhan Penggunaan APD (INM)', satuan: '%', target: 100, realisasi: 100, keterangan: 'Memenuhi target 100% di seluruh unit risiko' },
                { indikator: 'Kepatuhan Identifikasi Pasien (INM)', satuan: '%', target: 100, realisasi: 100, keterangan: 'Verifikasi minimal 2 identitas patuh 100%' },
                { indikator: 'Keberhasilan Pengobatan Pasien TB SO (INM)', satuan: '%', target: 90, realisasi: 92.3, keterangan: 'Melampaui target nasional' },
                { indikator: 'Indeks Kepuasan Masyarakat / IKM (INM)', satuan: 'Nilai', target: 85, realisasi: 87.4, keterangan: 'Mutu Pelayanan Kategori B (Baik)' },
                { indikator: 'Ketepatan Waktu Pelaporan INM ke Portal Kemenkes', satuan: '%', target: 100, realisasi: 100, keterangan: 'Diunggah sebelum tanggal 10 setiap bulan' }
            ]
        },
        biayaModule: { enabled: false, orientation: 'landscape', judul: 'Tabel Realisasi Anggaran', catatan: '', rows: [] },
        rtlModule: {
            enabled: true,
            orientation: 'landscape',
            judul: 'Tabel 3. Rencana Tindak Lanjut & Evaluasi Siklus PDSA Peningkatan Mutu',
            rows: [
                { masalah: 'Rata-rata Kepatuhan Kebersihan Tangan TW II 82,5% (< 85%)', akarMasalah: 'Momen 1 & 5 sering terlewat saat antrean padat & posisi handrub kurang dekat meja', rtl: 'Uji coba PDSA penempatan handrub di setiap meja periksa + stiker pengingat di monitor RME + audit mingguan champion PPI', pj: 'Koordinator PPI & PJ Ruang', targetWaktu: 'Mei – Juli ' + yr, statusTL: 'Efektif (Juni mencapai 85,5%); distandardisasi ke semua klaster' },
                { masalah: 'Unsur SKM terendah pada kecepatan waktu tunggu pelayanan obat racikan', akarMasalah: 'Penumpukan resep pada jam puncak pukul 09.30–11.00 WIB', rtl: 'Penataan alur resep non-racikan & racikan terpisah serta edukasi estimasi waktu tunggu di loket farmasi', pj: 'Apoteker / PJ Farmasi', targetWaktu: 'Juli ' + yr, statusTL: 'Dalam implementasi PDSA siklus I' }
            ]
        },
        fotoModule: { enabled: false, orientation: 'portrait', cols: '2', judul: 'DOKUMENTASI FOTO', items: [] },
        lampirans: []
    };
}

function buildPresetLapKhususSimulasi() {
    var yr = getDefaultYear();
    return {
        catalogId: 'LAP-K1-15',
        judul: 'SIMULASI DAN DEBRIEFING MANAJEMEN KEDARURATAN BENCANA (HVA) & PENGAMANAN KEBAKARAN (APAR) TAHUN ' + yr,
        subjudul: 'Tim Mutu (Koordinator MFK & Tim Tanggap Darurat) — Bab I Standar 1.4',
        noAcuan: '400.7/009/430.9.3.15/' + yr,
        kodeEP: 'Bab I — Standar 1.4, Kriteria 1.4.4 (EP a–d) & 1.4.5 (EP a–c)',
        kodeRDOWS: 'D, O, W, S',
        periodePelaksanaan: 'Jumat, 12 Juni ' + yr + ' (Pukul 13.00 – 15.30 WIB)',
        lokasi: 'Area Pelayanan, Jalur Evakuasi & Titik Kumpul Halaman UPTD Puskesmas Jambesari',
        klaster: 'Tim Mutu — Manajemen Fasilitas & Keselamatan (MFK)',
        sumberDana: 'BLUD UPTD Puskesmas Jambesari',
        penyusun: 'Koordinator MFK & Tim Tanggap Darurat Puskesmas',
        jabatanPenyusun: 'Koordinator MFK / Tim Mutu',
        alurTanggungJawab: 'Tim Tanggap Darurat & Koordinator MFK -> Verifikasi Ketua Tim Mutu -> Pengesahan Kepala Puskesmas -> Tindak Lanjut Revisi SOP Kedaruratan & Paparan RTM.',
        caraIsiHitung: '1. Kelaikan APAR (%) = (Jumlah APAR Tekanan Hijau & Belum ED / Total APAR) x 100%. 2. Bandingkan waktu respon aktivasi Code Red & waktu evakuasi total ke titik kumpul terhadap target standar (<= 5 menit). 3. Wajib mendokumentasikan catatan debriefing.',
        buktiD: [
            { text: 'Dokumen identifikasi risiko bencana (Hazard Vulnerability Assessment / HVA)', checked: true },
            { text: 'Lembar inspeksi & uji berkala 10 tabung APAR, alarm, rambu & jalur evakuasi', checked: true },
            { text: 'Undangan, Daftar Hadir, Skenario Simulasi & Foto peragaan (UDNF)', checked: true },
            { text: 'Berita Acara & catatan hasil Debriefing bersama peserta dan observer', checked: true },
            { text: 'Rencana perbaikan sistem kesiapsiagaan bencana & pengamanan kebakaran', checked: true }
        ],
        ringkasan: {
            dasar: 'Memenuhi kewajiban simulasi tahunan manajemen kedaruratan bencana dan pengamanan kebakaran beserta debriefing sesuai KMK 165/2023 Bab I Kriteria 1.4.4 & 1.4.5 serta hasil pemetaan HVA Puskesmas.',
            pelaksanaan: 'Dilaksanakan pada Jumat, 12 Juni ' + yr + ' pukul 13.00–15.30 WIB di lingkungan UPTD Puskesmas Jambesari dengan skenario kebakaran arus pendek di ruang arsip/gudang disertai evakuasi pasien rawat jalan/inap, dipandu instruktur Damkar Kab. Bondowoso.',
            sasaran: 'Target 55 pegawai Puskesmas; hadir dan aktif berpartisipasi 52 pegawai (94,5%) terbagi dalam Tim Helm Merah (Pemadam), Helm Kuning (Evakuasi Pasien), Helm Putih (Dokumen), dan Helm Biru (Alat Medis).',
            hasil: 'Aktivasi Code Red berjalan dalam 45 detik (target <= 60 detik); evakuasi seluruh pasien simulasi & staf ke Titik Kumpul selesai dalam 4 menit 15 detik (target <= 5 menit); 9 dari 10 APAR laik pakai (90%) dan 1 APAR bertekanan rendah segera dijadwalkan isi ulang; seluruh peserta mempraktikkan teknik PASS pemadaman api.',
            kendala: 'Suara sirene/pengeras suara darurat kurang terdengar jelas di ruang belakang (laundry/TPS); 1 titik koridor samping sempat tersumbat kursi tunggu cadangan sehingga memperlambat jalur kursi roda.',
            rtl: 'Penambahan 1 unit speaker/bel alarm di koridor belakang; pembersihan permanen jalur evakuasi dari barang cadangan & pemasangan garis pembatas; isi ulang 1 tabung APAR di ruang farmasi; revisi pembagian peran helm darurat pada SOP Code Red.',
            biaya: 'Total realisasi Rp 1.350.000 dari pagu Rp 1.500.000 (serapan 90,0%) bersumber dari BLUD untuk isi ulang APAR latihan, bahan simulasi api aman, dan konsumsi peserta.'
        },
        sections: [
            {
                judul: 'PENDAHULUAN',
                intro: 'Setiap fasilitas pelayanan kesehatan memiliki potensi risiko kedaruratan bencana alam maupun kebakaran yang mengancam keselamatan pasien, pengunjung, dan petugas. Berdasarkan kajian Hazard Vulnerability Assessment (HVA) UPTD Puskesmas Jambesari Tahun ' + yr + ', risiko prioritas mencakup kebakaran arus pendek listrik, gempa bumi, dan angin kencang. Laporan ini mendokumentasikan hasil inspeksi proteksi kebakaran, pelaksanaan simulasi tahunan, serta hasil debriefing sebagai bukti pemenuhan Standar 1.4.4 dan 1.4.5 KMK 165/2023.',
                orientation: 'portrait',
                role: 'normal',
                tables: [],
                subs: []
            },
            {
                judul: 'HASIL INSPEKSI PROTEKSI, SIMULASI DAN DEBRIEFING',
                intro: 'Pengamatan observer selama simulasi dan sesi debriefing bersama seluruh peserta menghasilkan evaluasi objektif sebagai berikut:',
                orientation: 'landscape',
                role: 'normal',
                tables: [
                    {
                        judul: 'Tabel 1. Evaluasi Tahapan Simulasi Kebakaran/Bencana, Inspeksi APAR & Catatan Debriefing',
                        cols: ['No', 'Tahapan Simulasi / Komponen Proteksi', 'Target Standar', 'Hasil Observasi Aktual', 'Kesesuaian', 'Masukan Debriefing (Peserta & Observer)', 'Rencana Perbaikan'],
                        rows: [
                            ['1', 'Inspeksi 10 Tabung APAR & Jalur Evakuasi', '100% Laik & Bebas Hambatan', '9/10 APAR laik (90%); 1 koridor ada kursi cadangan', 'Sebagian Sesuai', 'APAR #07 jarum di zona kuning; kursi mengganggu kursi roda', 'Isi ulang APAR #07 & sterilkan jalur evakuasi permanen'],
                            ['2', 'Deteksi Awal & Aktivasi Kode Merah (Code Red)', '<= 60 detik', '45 detik via pengeras suara', 'Sesuai', 'Suara alarm kurang terdengar di area belakang/TPS', 'Tambah 1 speaker darurat di sayap belakang'],
                            ['3', 'Pemadaman Awal dengan APAR (Teknik PASS)', 'Padam < 2 menit, aman', '1 menit 35 detik, 100% teknik PASS benar', 'Sesuai', 'Petugas baru sempat ragu arah angin saat menyemprot', 'Tekankan prinsip searah angin pada OJT pegawai baru'],
                            ['4', 'Evakuasi Pasien, Dokumen & Alkes ke Titik Kumpul', '<= 5 menit', '4 menit 15 detik, semua pasien & staf terabsen', 'Sesuai', 'Koordinator helm merah & kuning sudah sigap', 'Buat daftar absensi cepat permanen di papan titik kumpul']
                        ]
                    }
                ],
                subs: []
            },
            {
                judul: 'CAPAIAN INDIKATOR SIMULASI & KESIAPSIAGAAN',
                intro: 'Ringkasan pencapaian target pelaksanaan simulasi dan kelaikan proteksi kebakaran:',
                orientation: 'landscape',
                role: 'capaian',
                tables: [],
                subs: []
            },
            {
                judul: 'REALISASI ANGGARAN SIMULASI',
                intro: 'Rincian penggunaan anggaran BLUD untuk kegiatan simulasi dan pemeliharaan APAR:',
                orientation: 'landscape',
                role: 'biaya',
                tables: [],
                subs: []
            },
            {
                judul: 'TINDAK LANJUT PERBAIKAN HASIL DEBRIEFING (PDCA)',
                intro: 'Seluruh rekomendasi hasil debriefing dituangkan ke dalam rencana perbaikan sistem kedaruratan berikut:',
                orientation: 'landscape',
                role: 'rtl',
                tables: [],
                subs: []
            },
            {
                judul: 'PENUTUP',
                intro: 'Pelaksanaan simulasi dan debriefing Tahun ' + yr + ' membuktikan kesiapan dasar seluruh staf UPTD Puskesmas Jambesari dalam merespons kedaruratan kebakaran dan bencana. Perbaikan minor hasil debriefing diselesaikan dalam 14 hari kerja dan dilaporkan pada Rapat Tinjauan Manajemen.',
                orientation: 'portrait',
                role: 'normal',
                tables: [],
                subs: []
            }
        ],
        capaianModule: {
            enabled: true,
            orientation: 'landscape',
            judul: 'Tabel 2. Capaian Indikator Kesiapsiagaan & Simulasi Kedaruratan Tahun ' + yr,
            rows: [
                { indikator: 'Partisipasi Pegawai dalam Simulasi & Debriefing', satuan: '%', target: 90, realisasi: 94.5, keterangan: '52 dari 55 pegawai mengikuti penuh (3 orang piket jaga IGD)' },
                { indikator: 'Kelaikan Fungsi APAR Hasil Inspeksi', satuan: '%', target: 100, realisasi: 90, keterangan: '9 dari 10 APAR tekanan normal; 1 APAR segera isi ulang' },
                { indikator: 'Kecepatan Waktu Evakuasi Total ke Titik Kumpul (Target <= 5 Menit)', satuan: 'Menit', target: 5, realisasi: 4.25, keterangan: '4 menit 15 detik — Memenuhi standar keselamatan' },
                { indikator: 'Kepatuhan Larangan Merokok di Area Puskesmas (Pemantauan)', satuan: '%', target: 100, realisasi: 100, keterangan: 'Nihil puntung/pelanggaran pada inspeksi area' }
            ]
        },
        biayaModule: {
            enabled: true,
            orientation: 'landscape',
            judul: 'Tabel 3. Realisasi Anggaran Simulasi Kedaruratan & Pengamanan Kebakaran',
            catatan: 'SPJ lengkap terarsip pada Bendahara BLUD UPTD Puskesmas Jambesari.',
            rows: [
                { uraian: 'Isi Ulang APAR Latihan & Bahan Simulasi Api Aman', sumberDana: 'BLUD', pagu: 600000, realisasi: 550000, keterangan: '2 tabung latihan + bahan bakar aman' },
                { uraian: 'Konsumsi Snack Peserta Simulasi & Instruktur (55 Org)', sumberDana: 'BLUD', pagu: 900000, realisasi: 800000, keterangan: 'Realisasi 52 peserta + 2 instruktur' }
            ]
        },
        rtlModule: {
            enabled: true,
            orientation: 'landscape',
            judul: 'Tabel 4. Matriks Perbaikan Manajemen Kedaruratan & Kebakaran Pasca Debriefing',
            rows: [
                { masalah: '1 tabung APAR (#07 Farmasi) jarum tekanan menurun di zona kuning', akarMasalah: 'Usia isi media powder mendekati 12 bulan', rtl: 'Melakukan isi ulang (refill) & uji tekan APAR #07 serta perbarui kartu gantung cek bulanan', pj: 'Koordinator MFK', targetWaktu: '20 Juni ' + yr, statusTL: 'Selesai direfill 18 Juni ' + yr },
                { masalah: 'Suara alarm Code Red kurang terdengar di area belakang (laundry/TPS)', akarMasalah: 'Hanya tersedia speaker utama di ruang pendaftaran depan', rtl: 'Pemasangan 1 unit speaker tambahan & pengujian jangkauan suara di seluruh ruangan', pj: 'Koordinator MFK & Teknisi', targetWaktu: '26 Juni ' + yr, statusTL: 'Dalam proses pemasangan' },
                { masalah: 'Kursi tunggu cadangan diletakkan di sudut koridor jalur evakuasi', akarMasalah: 'Belum ada penandaan larangan menaruh barang di koridor samping', rtl: 'Pemindahan kursi ke gudang & pemasangan stiker "Jalur Evakuasi — Bebas Hambatan"', pj: 'Kasubbag TU & PJ MFK', targetWaktu: '15 Juni ' + yr, statusTL: 'Terlaksana 13 Juni ' + yr }
            ]
        },
        fotoModule: { enabled: true, orientation: 'portrait', cols: '2', judul: 'DOKUMENTASI FOTO SIMULASI KEBAKARAN, EVAKUASI & DEBRIEFING', items: [] },
        lampirans: []
    };
}

function buildPresetLapKhususTPCB() {
    var yr = getDefaultYear();
    return {
        catalogId: 'LAP-K1-20',
        judul: 'PENERIMAAN PEMBINAAN DAN TINDAK LANJUT UMPAN BALIK TPCB DINAS KESEHATAN SEMESTER I TAHUN ' + yr,
        subjudul: 'Klaster 1 Manajemen & Tim Mutu — Pembinaan Terpadu Dinas Kesehatan Kab. Bondowoso',
        noAcuan: '400.7/022/430.9.3.15/' + yr,
        kodeEP: 'Bab I — Standar 1.7, Kriteria 1.7.1 (EP c, d, e, f, g, h)',
        kodeRDOWS: 'D, W',
        periodePelaksanaan: 'Pembinaan: 20 Mei ' + yr + ' | Verifikasi TL: 15 Juni ' + yr,
        lokasi: 'Aula & Ruang Pelayanan UPTD Puskesmas Jambesari',
        klaster: 'Klaster 1 Manajemen & Tim Mutu',
        sumberDana: 'Non-Anggaran / Operasional Rutin Puskesmas',
        penyusun: 'Tim Manajemen & Tim Mutu UPTD Puskesmas Jambesari',
        jabatanPenyusun: 'Ketua Tim Mutu',
        alurTanggungJawab: 'Tim Manajemen & Mutu -> Koordinasi PJ Klaster 1–4 & Lintas Klaster -> Pengesahan Kepala Puskesmas -> Pengiriman Laporan Tindak Lanjut ke TPCB Dinas Kesehatan Kab. Bondowoso.',
        caraIsiHitung: '1. Catat seluruh butir umpan balik tertulis dari surat/berita acara pembinaan TPCB. 2. Hitung % Penyelesaian Rekomendasi TPCB = (Poin Tuntas / Total Poin Rekomendasi) x 100%. 3. Sertakan bukti dokumen hasil perbaikan untuk verifikasi kunjungan berikutnya.',
        buktiD: [
            { text: 'Surat pemberitahuan jadwal pembinaan & Surat Tugas TPCB Dinkes Kab. Bondowoso', checked: true },
            { text: 'Undangan internal, Daftar Hadir, Notulensi & Foto pembinaan terpadu TPCB (UDNF)', checked: true },
            { text: 'Salinan catatan/berita acara umpan balik tertulis dari TPCB Dinkes', checked: true },
            { text: 'Matriks realisasi tindak lanjut perbaikan Puskesmas beserta bukti pendukungnya', checked: true }
        ],
        ringkasan: {
            dasar: 'Menindaklanjuti kunjungan pembinaan terpadu Tim Pembina Cluster Binaan (TPCB) Dinas Kesehatan Kabupaten Bondowoso tanggal 20 Mei ' + yr + ' sebagai bukti pemenuhan Bab I Standar 1.7 Kriteria 1.7.1 KMK 165/2023.',
            pelaksanaan: 'Pembinaan meliputi pendampingan sinkronisasi RUK/RPK berbasis ILP, verifikasi pencapaian SPM/PPN/CKG, evaluasi pelaporan INM/IKP, serta pemantauan Perencanaan Perbaikan Strategis (PPS) pasca-akreditasi.',
            sasaran: 'Seluruh 5 klaster layanan (Klaster 1–4 & Lintas Klaster) serta Tim Mutu UPTD Puskesmas Jambesari.',
            hasil: 'Diterima 5 rekomendasi umpan balik tertulis dari TPCB. Hingga 15 Juni ' + yr + ', sebanyak 5 dari 5 rekomendasi (100%) telah ditindaklanjuti secara terverifikasi dan siap dilaporkan kembali kepada Kepala Dinas Kesehatan melalui TPCB.',
            kendala: 'Pemutakhiran data ASPAK membutuhkan validasi ulang dari bidang Yankes Dinkes; sinkronisasi kohort CKG dengan data sasaran desa memerlukan konsolidasi lintas klaster.',
            rtl: 'Pengiriman surat permohonan validasi ASPAK terupdate ke Dinkes; pelaksanaan rapat evaluasi bulanan klaster secara konsisten sebelum jadwal pembinaan TPCB Semester II.',
            biaya: 'Kegiatan pembinaan dan tindak lanjut dilaksanakan secara terintegrasi dengan operasional rutin tanpa pembiayaan khusus tambahan.'
        },
        sections: [
            {
                judul: 'PENDAHULUAN',
                intro: 'Pembinaan dan pengawasan terpadu dari Dinas Kesehatan Kabupaten Bondowoso melalui Tim Pembina Cluster Binaan (TPCB) berperan penting dalam menjaga mutu pelayanan, ketercapaian SPM, Program Prioritas Nasional (PPN), Program CKG, serta keberlanjutan PPS di UPTD Puskesmas Jambesari. Laporan ini mendokumentasikan penerimaan pembinaan Semester I Tahun ' + yr + ' beserta bukti penyelesaian seluruh umpan balik TPCB.',
                orientation: 'portrait',
                role: 'normal',
                tables: [],
                subs: []
            },
            {
                judul: 'MATRIKS UMPAN BALIK TPCB DAN REALISASI TINDAK LANJUT',
                intro: 'Seluruh catatan umpan balik tertulis dari TPCB Dinas Kesehatan Kabupaten Bondowoso telah dibahas pada Lokakarya Mini Bulanan dan ditindaklanjuti sebagai berikut:',
                orientation: 'landscape',
                role: 'normal',
                tables: [
                    {
                        judul: 'Tabel 1. Matriks Umpan Balik Pembinaan TPCB Dinkes & Realisasi Tindak Lanjut Puskesmas',
                        cols: ['No', 'Fokus Pembinaan TPCB', 'Temuan / Catatan Umpan Balik TPCB', 'Rekomendasi Perbaikan', 'Tindak Lanjut Puskesmas', 'Bukti Penyelesaian', 'Status'],
                        rows: [
                            ['1', 'Perencanaan (RUK/RPK & ILP)', 'Beberapa KAK kegiatan luar gedung belum mencantumkan integrasi rujukan CKG', 'Mutakhirkan template KAK/Laporan dengan pemetaan CKG & EP akreditasi', 'Revisi seluruh KAK & penerapan aplikasi Laporan Builder terintegrasi CKG', 'Dokumen KAK & Laporan mutakhir', 'Selesai (100%)'],
                            ['2', 'Mutu (INM, IKP & PPS)', 'Capaian INM Kebersihan Tangan bulan April 79% (< 85%)', 'Lakukan uji coba PDSA terfokus pada Momen 1 & 5', 'Implementasi PDSA handrub meja & audit mingguan PPI -> Juni naik 85,5%', 'Laporan PDSA & grafik tren INM', 'Selesai (100%)'],
                            ['3', 'Program Prioritas (TBC & Stunting)', 'Cakupan Investigasi Kontak TBC baru 72%', 'Libatkan kader desa & lintas sektor dalam pelacakan kontak serumah', 'Dibahas di Lokmin LS Juni & dijadwalkan IK serentak 9 desa', 'Notulensi Lokmin LS & rekap SITB', 'Selesai (100%)'],
                            ['4', 'Sarpras & ASPAK (MFK)', 'Update data kalibrasi 4 alkes baru belum diunggah di ASPAK', 'Input sertifikat kalibrasi terbaru & ajukan validasi Dinkes', 'Input ASPAK selesai 28 Mei & surat pengajuan validasi dikirim 2 Juni', 'Tangkapan layar ASPAK & surat', 'Selesai (100%)'],
                            ['5', 'Pelaporan IKP & Budaya Keselamatan', 'Lakukan sosialisasi ulang alur pelaporan IKP non-punitive ke staf baru', 'Integrasikan materi IKP & SKP pada orientasi/Lokmin Bulanan', 'Sosialisasi SP2KPP dilaksanakan pada Lokmin Bulanan Juni ' + yr, 'UDNF Sosialisasi SP2KPP', 'Selesai (100%)']
                        ]
                    }
                ],
                subs: []
            },
            {
                judul: 'CAPAIAN PENYELESAIAN REKOMENDASI TPCB',
                intro: 'Rekapitulasi kuantitatif tindak lanjut umpan balik pembinaan TPCB Semester I:',
                orientation: 'landscape',
                role: 'capaian',
                tables: [],
                subs: []
            },
            {
                judul: 'RENCANA PEMANTAUAN BERKELANJUTAN (PDCA)',
                intro: 'Langkah pemeliharaan perbaikan pasca-tindak lanjut TPCB:',
                orientation: 'landscape',
                role: 'rtl',
                tables: [],
                subs: []
            },
            {
                judul: 'PENUTUP',
                intro: 'Laporan tindak lanjut umpan balik pembinaan TPCB Semester I Tahun ' + yr + ' ini disampaikan kepada Kepala Dinas Kesehatan Kabupaten Bondowoso c.q. Ketua TPCB sebagai wujud komitmen perbaikan kinerja dan mutu berkelanjutan UPTD Puskesmas Jambesari.',
                orientation: 'portrait',
                role: 'normal',
                tables: [],
                subs: []
            }
        ],
        capaianModule: {
            enabled: true,
            orientation: 'landscape',
            judul: 'Tabel 2. Capaian Tindak Lanjut Umpan Balik TPCB Semester I Tahun ' + yr,
            rows: [
                { indikator: 'Penyelesaian Rekomendasi Umpan Balik TPCB', satuan: 'Poin', target: 5, realisasi: 5, keterangan: '100% (5 dari 5 rekomendasi) selesai ditindaklanjuti' },
                { indikator: 'Ketepatan Waktu Pelaporan TL ke Dinkes (Target <= 30 Hari)', satuan: 'Hari', target: 30, realisasi: 26, keterangan: 'Selesai diverifikasi internal dalam 26 hari kalender' },
                { indikator: 'Keterlibatan PJ Klaster dalam Pembahasan Umpan Balik TPCB', satuan: 'Klaster', target: 5, realisasi: 5, keterangan: 'Seluruh PJ Klaster 1–4 & Lintas Klaster terlibat aktif' }
            ]
        },
        biayaModule: { enabled: false, orientation: 'landscape', judul: 'Tabel Realisasi Anggaran', catatan: '', rows: [] },
        rtlModule: {
            enabled: true,
            orientation: 'landscape',
            judul: 'Tabel 3. Rencana Pemantauan Berkelanjutan Pasca-Pembinaan TPCB',
            rows: [
                { masalah: 'Menunggu persetujuan validasi ASPAK dari admin Dinkes Kab. Bondowoso', akarMasalah: 'Antrean verifikasi berkas kalibrasi Puskesmas se-kabupaten', rtl: 'Koordinasi proaktif ke Seksi Yankes Primer Dinkes setiap 2 minggu hingga status tervalidasi 100%', pj: 'Pengurus Barang / PJ MFK', targetWaktu: '30 Juni ' + yr, statusTL: 'Surat & berkas sudah diterima Dinkes' }
            ]
        },
        fotoModule: { enabled: true, orientation: 'portrait', cols: '2', judul: 'DOKUMENTASI FOTO PEMBINAAN TPCB & RAPAT TINDAK LANJUT', items: [] },
        lampirans: []
    };
}

// ==========================================================================
// STATE UTAMA 3 MODE LAPORAN + AUTO-SAVE LOKAL (LOCALSTORAGE)
// ==========================================================================

function createInitialLapState(mode) {
    var meta = DOC_MODE_META[mode] || DOC_MODE_META.kegiatan;
    var preset = null;
    if (mode === 'program') preset = buildPresetLapProgCKG();
    else if (mode === 'khusus') preset = buildPresetLapKhususSimulasi();
    else preset = buildPresetLapKegKelasBumil();

    var yr = getDefaultYear();
    var defaultNoUrut = mode === 'program' ? '005' : (mode === 'khusus' ? '009' : '012');

    return {
        docKind: meta.docKind,
        shortKind: meta.shortKind,
        catalogId: preset.catalogId || '',
        judul: preset.judul,
        subjudul: preset.subjudul,
        kodeDepan: '400.7',
        noUrut: defaultNoUrut,
        kodeUnit: '430.9.3.15',
        tahun: yr,
        nomorLengkap: assembleNomor('400.7', defaultNoUrut, '430.9.3.15', yr),
        isManualNomor: false,
        noAcuan: preset.noAcuan || '',
        kodeEP: preset.kodeEP || '',
        kodeRDOWS: preset.kodeRDOWS || 'D, W',
        tahunAnggaran: yr,
        tanggal: getTodayISO(),
        periodePelaksanaan: preset.periodePelaksanaan || '',
        lokasi: preset.lokasi || '',
        klaster: preset.klaster || '',
        sumberDana: preset.sumberDana || '',
        penyusun: preset.penyusun || '',
        jabatanPenyusun: preset.jabatanPenyusun || '',
        namaPenyusun: 'Anwar Hidayat, Amd.Kep',
        nipPenyusun: '19811230 200312 1 002',
        alurTanggungJawab: preset.alurTanggungJawab || '',
        caraIsiHitung: preset.caraIsiHitung || '',
        headingStyle: 'bab',
        // Default: semua elemen aktif kecuali pindah halaman otomatis antar bab
        showCover: true,
        showKop: true,
        showPengesahan: true,
        showDaftarIsi: true,
        showChecklistEP: true,
        showRingkasan: true,
        showTtdAkhir: true,
        babNewPage: false,
        showFooter: true,
        buktiD: preset.buktiD || [],
        ringkasan: preset.ringkasan || { dasar: '', pelaksanaan: '', sasaran: '', hasil: '', kendala: '', rtl: '', biaya: '' },
        sections: preset.sections || [],
        capaianModule: preset.capaianModule || { enabled: true, orientation: 'landscape', judul: '', rows: [] },
        biayaModule: preset.biayaModule || { enabled: true, orientation: 'landscape', judul: '', catatan: '', rows: [] },
        rtlModule: preset.rtlModule || { enabled: true, orientation: 'landscape', judul: '', rows: [] },
        fotoModule: preset.fotoModule || { enabled: true, orientation: 'portrait', cols: '2', judul: 'DOKUMENTASI FOTO KEGIATAN', items: [] },
        lampirans: preset.lampirans || []
    };
}

var laporanStates = {
    kegiatan: createInitialLapState('kegiatan'),
    program: createInitialLapState('program'),
    khusus: createInitialLapState('khusus')
};

function getActiveLap() {
    return laporanStates[currentDocMode] || laporanStates.kegiatan;
}

function scheduleAutoSave() {
    clearTimeout(autoSaveTimer);
    autoSaveTimer = setTimeout(saveDraftToLocalStorage, 500);
}

function saveDraftToLocalStorage() {
    try {
        var payload = {
            version: '1.1',
            savedAt: new Date().toISOString(),
            currentDocMode: currentDocMode,
            currentPaperSize: currentPaperSize,
            currentFontFamily: currentFontFamily,
            currentFontSize: currentFontSize,
            currentLineSpacing: currentLineSpacing,
            currentPreviewZoom: currentPreviewZoom,
            identity: {
                pemda: document.getElementById('cfgPemda') ? document.getElementById('cfgPemda').value : '',
                dinas: document.getElementById('cfgDinas') ? document.getElementById('cfgDinas').value : '',
                puskesmas: document.getElementById('cfgPuskesmas') ? document.getElementById('cfgPuskesmas').value : '',
                alamat1: document.getElementById('cfgAlamat1') ? document.getElementById('cfgAlamat1').value : '',
                alamat2: document.getElementById('cfgAlamat2') ? document.getElementById('cfgAlamat2').value : '',
                kota: document.getElementById('cfgKota') ? document.getElementById('cfgKota').value : '',
                kaPuskesmas: document.getElementById('cfgKaPuskesmas') ? document.getElementById('cfgKaPuskesmas').value : '',
                nipKa: document.getElementById('cfgNipKa') ? document.getElementById('cfgNipKa').value : ''
            },
            states: laporanStates
        };

        var jsonStr = JSON.stringify(payload);
        try {
            localStorage.setItem(LOCAL_STORAGE_KEY, jsonStr);
        } catch (quotaErr) {
            // Jika penuh karena banyak foto, simpan tanpa dataURL foto agar teks tetap aman
            var slimStates = JSON.parse(JSON.stringify(laporanStates));
            ['kegiatan', 'program', 'khusus'].forEach(function (m) {
                if (slimStates[m] && slimStates[m].fotoModule && Array.isArray(slimStates[m].fotoModule.items)) {
                    slimStates[m].fotoModule.items = slimStates[m].fotoModule.items.map(function (it) {
                        return { caption: it.caption, tanggal: it.tanggal, lokasi: it.lokasi, dataUrl: '' };
                    });
                }
            });
            payload.states = slimStates;
            localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(payload));
        }

        var stEl = document.getElementById('autosaveStatusText');
        if (stEl) {
            var now = new Date();
            var hhmm = String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
            stEl.innerHTML = '<i class="fa-solid fa-circle-check"></i> Draf tersimpan otomatis (' + hhmm + ')';
        }
    } catch (e) {
        // Abaikan jika browser memblokir localStorage (mode privat ketat)
    }
}

function restoreLocalDraftIfAny() {
    try {
        var raw = localStorage.getItem(LOCAL_STORAGE_KEY);
        if (!raw) return false;
        var parsed = JSON.parse(raw);
        if (!parsed || !parsed.states) return false;

        if (parsed.currentDocMode && DOC_MODE_META[parsed.currentDocMode]) currentDocMode = parsed.currentDocMode;
        if (parsed.currentPaperSize && PAPER_SIZES[parsed.currentPaperSize]) currentPaperSize = parsed.currentPaperSize;
        if (parsed.currentFontFamily && FONT_FAMILIES[parsed.currentFontFamily]) currentFontFamily = parsed.currentFontFamily;
        if (parsed.currentFontSize) currentFontSize = parseInt(parsed.currentFontSize, 10) || 11;
        if (parsed.currentLineSpacing && LINE_SPACINGS[parsed.currentLineSpacing]) currentLineSpacing = parsed.currentLineSpacing;
        if (parsed.currentPreviewZoom && ZOOM_MODES[parsed.currentPreviewZoom]) currentPreviewZoom = parsed.currentPreviewZoom;

        if (parsed.identity) {
            var idMap = {
                cfgPemda: parsed.identity.pemda,
                cfgDinas: parsed.identity.dinas,
                cfgPuskesmas: parsed.identity.puskesmas,
                cfgAlamat1: parsed.identity.alamat1,
                cfgAlamat2: parsed.identity.alamat2,
                cfgKota: parsed.identity.kota,
                cfgKaPuskesmas: parsed.identity.kaPuskesmas,
                cfgNipKa: parsed.identity.nipKa
            };
            Object.keys(idMap).forEach(function (k) {
                var el = document.getElementById(k);
                if (el && typeof idMap[k] === 'string' && idMap[k].trim()) el.value = idMap[k];
            });
        }

        ['kegiatan', 'program', 'khusus'].forEach(function (m) {
            if (parsed.states[m]) {
                laporanStates[m] = Object.assign(createInitialLapState(m), parsed.states[m]);
            }
        });
        return true;
    } catch (e) {
        return false;
    }
}

function resetLocalDraft() {
    if (!confirm('Kembalikan draf pada mode "' + DOC_MODE_META[currentDocMode].label + '" ke preset bawaan awal?')) return;
    laporanStates[currentDocMode] = createInitialLapState(currentDocMode);
    saveDraftToLocalStorage();
    if (typeof loadLapFormFromState === 'function') loadLapFormFromState();
    if (typeof updatePreview === 'function') updatePreview('kop-cover');
}

// ==========================================================================
// INISIALISASI & SWITCHER NAVBAR (MODE, KERTAS, FONT, SPASI, ZOOM, LOGO)
// ==========================================================================

window.addEventListener('DOMContentLoaded', function () {
    restoreLocalDraftIfAny();

    applyPaperSizeStyles(currentPaperSize);
    applyFontStyles();
    applyLineSpacingStyles(currentLineSpacing);
    syncZoomButtonsUI();
    syncDocModeButtonsUI();

    if (typeof loadLapFormFromState === 'function') loadLapFormFromState();
    if (typeof updatePreview === 'function') updatePreview();
    if (typeof initSidebarFocusTracking === 'function') initSidebarFocusTracking();
    if (typeof initAiAssistantUI === 'function') initAiAssistantUI();

    // Muat Katalog Standar Akreditasi 2-Arah dari assets/standar-akreditasi-laporan-ilp.csv
    loadStandardCatalogFromAssets();

    if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(function () {
            if (typeof updatePreview === 'function') updatePreview();
        });
    }

    window.addEventListener('resize', function () {
        if (currentPreviewZoom !== 'fit') return;
        clearTimeout(previewResizeTimer);
        previewResizeTimer = setTimeout(function () {
            if (typeof applyPreviewZoom === 'function') applyPreviewZoom();
        }, 120);
    });
});

function syncDocModeButtonsUI() {
    var btns = document.querySelectorAll('.doc-btn');
    for (var i = 0; i < btns.length; i++) {
        btns[i].classList.toggle('active', btns[i].getAttribute('data-doc') === currentDocMode);
    }
}

function setDocMode(mode, skipPreviewFocus) {
    if (!DOC_MODE_META[mode]) return;
    currentDocMode = mode;
    syncDocModeButtonsUI();
    scheduleAutoSave();

    if (typeof loadLapFormFromState === 'function') loadLapFormFromState();
    if (typeof updatePreview === 'function') updatePreview(skipPreviewFocus ? null : 'kop-cover');
}

function setPaperSize(sizeKey) {
    if (!PAPER_SIZES[sizeKey]) return;
    currentPaperSize = sizeKey;
    applyPaperSizeStyles(sizeKey);

    var buttons = document.querySelectorAll('.paper-btn');
    for (var i = 0; i < buttons.length; i++) {
        buttons[i].classList.toggle('active', buttons[i].getAttribute('data-size') === sizeKey);
    }
    scheduleAutoSave();
    if (typeof updatePreview === 'function') updatePreview(lastFocusedTarget);
}

function applyPaperSizeStyles(sizeKey) {
    var cfg = PAPER_SIZES[sizeKey] || PAPER_SIZES.a4;
    document.documentElement.style.setProperty('--page-w', cfg.w);
    document.documentElement.style.setProperty('--page-h', cfg.h);

    var printStyleEl = document.getElementById('dynamicPagePrintStyle');
    if (printStyleEl) {
        printStyleEl.textContent =
            '@page { size: ' + cfg.w + ' ' + cfg.h + '; margin: 0; }\n' +
            '@page portrait-page { size: ' + cfg.w + ' ' + cfg.h + '; margin: 0; }\n' +
            '@page landscape-page { size: ' + cfg.h + ' ' + cfg.w + '; margin: 0; }';
    }
}

function setFontFamily(famKey) {
    if (!FONT_FAMILIES[famKey]) return;
    currentFontFamily = famKey;
    applyFontStyles();
    scheduleAutoSave();
    if (typeof updatePreview === 'function') updatePreview(lastFocusedTarget);
}

function setFontSize(ptVal) {
    if (ptVal !== 10 && ptVal !== 11 && ptVal !== 12) return;
    currentFontSize = ptVal;
    applyFontStyles();
    scheduleAutoSave();
    if (typeof updatePreview === 'function') updatePreview(lastFocusedTarget);
}

function applyFontStyles() {
    var fam = FONT_FAMILIES[currentFontFamily] || FONT_FAMILIES.arial;
    document.documentElement.style.setProperty('--doc-font-family', fam.css);
    document.documentElement.style.setProperty('--doc-font-size', currentFontSize + 'pt');

    var sel = document.getElementById('selFontFamily');
    if (sel) sel.value = currentFontFamily;

    var fBtns = document.querySelectorAll('.font-btn:not(.spacing-btn):not(.zoom-btn)');
    for (var i = 0; i < fBtns.length; i++) {
        fBtns[i].classList.toggle('active', parseInt(fBtns[i].getAttribute('data-font'), 10) === currentFontSize);
    }
}

function setLineSpacing(val) {
    if (!LINE_SPACINGS[val]) return;
    currentLineSpacing = val;
    applyLineSpacingStyles(val);
    scheduleAutoSave();
    if (typeof updatePreview === 'function') updatePreview(lastFocusedTarget);
}

function applyLineSpacingStyles(val) {
    var sp = LINE_SPACINGS[val] || LINE_SPACINGS['1.15'];
    document.documentElement.style.setProperty('--doc-line-height', sp.css);

    var sBtns = document.querySelectorAll('.spacing-btn');
    for (var i = 0; i < sBtns.length; i++) {
        sBtns[i].classList.toggle('active', sBtns[i].getAttribute('data-spacing') === val);
    }
}

function syncZoomButtonsUI() {
    var zBtns = document.querySelectorAll('.zoom-btn');
    for (var i = 0; i < zBtns.length; i++) {
        zBtns[i].classList.toggle('active', zBtns[i].getAttribute('data-zoom') === currentPreviewZoom);
    }
}

function setPreviewZoom(zoomKey) {
    if (!ZOOM_MODES[zoomKey]) return;
    currentPreviewZoom = zoomKey;
    syncZoomButtonsUI();
    scheduleAutoSave();
    if (typeof applyPreviewZoom === 'function') applyPreviewZoom();
    if (typeof updateSummaryBadge === 'function') updateSummaryBadge();
}

function handleLogoUpload(event) {
    var file = event.target.files && event.target.files[0];
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function (e) {
        customLogoDataUrl = e.target.result;
        if (typeof updatePreview === 'function') updatePreview('kop-cover');
    };
    reader.readAsDataURL(file);
}

function onIdentityChange(focusTarget) {
    scheduleAutoSave();
    if (typeof updatePreview === 'function') updatePreview(focusTarget);
}

function printDocument() {
    if (typeof updatePreview === 'function') updatePreview();
    requestAnimationFrame(function () {
        window.print();
    });
}
