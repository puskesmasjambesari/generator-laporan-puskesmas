// ==========================================================================
// Laporan Kegiatan Akreditasi Puskesmas Builder Pro v2.0 by Anwar Hidayat
// Modul 1/5: Mesin Relasional 12 CSV (10+2), Pengendali Sidebar Collapsible
//            & Resizable Splitter, 6 Preset Kaya 8 Bab (Evaluasi 4+1D, LP/LS,
//            CKG Pengganti PIS-PK, Default Semua Lampiran), & Auto-Save Lokal
// ==========================================================================

var AI_WORKER_CONFIG = {
    url: 'https://puskesmas-laporan-ai.sip-puskesmas-jambesari.workers.dev',
    token: 'Jambesari2027',
    maxTotalBytes: 4 * 1024 * 1024 // Maksimal total file acuan 4 MB
};

var LOCAL_STORAGE_KEY = 'puskesmas_laporan_builder_pro_v20';
var LAYOUT_STORAGE_KEY = 'puskesmas_laporan_layout_v20';

var CATALOG_ASSETS = {
    master: 'assets/00-master-relasional.csv',
    mapping: 'assets/01-mapping-ilp-akreditasi.csv',
    klasters: [
        'k1-klaster1-manajemen.csv',
        'k2-klaster2-ibu-anak-remaja.csv',
        'k3-klaster3-dewasa-lansia.csv',
        'k4-klaster4-p2m-kesling.csv',
        'k5-lintas-klaster-ukp.csv'
    ],
    babs: [
        'b1-bab1-kmp.csv',
        'b2-bab2-ukm-ckg.csv',
        'b3-bab3-ukp-lab-farmasi.csv',
        'b4-bab4-ppn.csv',
        'b5-bab5-pmp-mutu.csv'
    ]
};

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

var currentDocMode = 'kegiatan';
var currentPaperSize = 'a4';
var currentFontFamily = 'arial';
var currentFontSize = 11;
var currentLineSpacing = '1.15';
var currentPreviewZoom = '100';
var currentGuidanceDir = 'by_klaster'; // 'by_klaster' | 'by_ep' | 'by_map'

var customLogoDataUrl = '';
var totalRenderedPages = 1;
var lastFocusedTarget = null;
var previewResizeTimer = null;
var autoSaveTimer = null;

// Status Tata Letak Sidebar (Collapsible + Resizable)
var sidebarState = {
    collapsed: false,
    widthPx: 520
};

// Penyimpanan Memori Relasional 12 CSV (10 + 2)
var relationalDB = {
    loadedFilesCount: 0,
    sourceMode: 'loading', // 'assets' | 'custom' | 'fallback'
    masterRows: [],
    mappingById: {},
    klasterByKey: {},
    babByKey: {},
    unifiedList: [],
    unifiedById: {}
};

// ==========================================================================
// UTILITAS UMUM (RFC-4180 CSV, TANGGAL, ROMAWI, RUPIAH, TERBILANG, HTML)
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
    if (Math.floor(n) === n) return n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return (Math.round(n * 100) / 100).toString().replace('.', ',');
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
    var parts = String(dateStr).split('-');
    if (parts.length !== 3) return escapeHtml(dateStr);
    var bulan = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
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

function csvToObjectList(csvText) {
    var rows = parseRFC4180CSV(csvText);
    if (!rows || rows.length < 2) return [];
    var headers = rows[0].map(function (h) { return String(h || '').trim().toLowerCase(); });
    var out = [];
    for (var i = 1; i < rows.length; i++) {
        var r = rows[i];
        if (!r || r.every(function (v) { return !String(v || '').trim(); })) continue;
        var obj = {};
        for (var c = 0; c < headers.length; c++) {
            obj[headers[c]] = r[c] !== undefined ? String(r[c]).trim() : '';
        }
        out.push(obj);
    }
    return out;
}

function splitPipe(str) {
    if (!str) return [];
    return String(str).split('|').map(function (s) { return s.trim(); }).filter(Boolean);
}

function parseTemplateIndicators(rawStr) {
    var items = splitPipe(rawStr);
    var out = [];
    for (var i = 0; i < items.length; i++) {
        var p = items[i].split('::');
        if (p.length >= 2) {
            out.push({
                indikator: (p[0] || '').trim(),
                target: parseFloat(p[1]) || 100,
                satuan: (p[2] || '%').trim(),
                modeBanding: (p[3] || '').trim().toLowerCase() === 'lte' ? 'lte' : 'gte',
                realisasi: 0,
                keterangan: 'Lengkapi angka realisasi aktual'
            });
        }
    }
    return out;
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
// MESIN PEMUAT & INDEKS RELASIONAL 12 FILE CSV (10 + 2)
// ==========================================================================

var FALLBACK_UNIFIED_CATALOG = [
    {
        id_katalog: 'LAP-034', bab: 'Bab II', standar: '2.6', kriteria: '2.6.3',
        ep_kode: '2.6.3 (EP a-e) — Ibu & Balita', kode_rdows: 'R, D, W',
        klaster_ilp: 'klaster2', label_klaster: 'Klaster 2 — Ibu, Anak & Remaja',
        unit_tim: 'Bidan Koordinator & Bidan Desa', mode_laporan: 'kegiatan',
        nama_laporan: 'Laporan Kegiatan Kesehatan Ibu & Balita (Kelas Ibu Hamil/Balita, ANC Terpadu, P4K & Penyeliaan)',
        id_tool_utama: 'T20_UKM_ESENSIAL_PENG', id_tool_pendukung: ['T24_PPN_EPIDEMIOLOGI'],
        regulasi_inti: 'PMK 21/2021; PMK 6/2024 (SPM); PMK 19/2024; KMK 165/2023',
        regulasi_lengkap: 'PMK No. 21/2021 tentang Pelayanan Kesehatan Masa Sebelum Hamil, Hamil, Persalinan & Sesudah Melahirkan; PMK No. 6/2024 (SPM); PMK No. 19/2024 (ILP); KMK HK.01.07/MENKES/165/2023.',
        kata_kunci_cari: 'kelas ibu hamil balita anc terpadu p4k buku kia kesga 2.6.3',
        bab_ep_pendukung: 'Bab IV: 4.1.1 (Stunting), 4.2.1 (AKI/AKB); Bab V: 5.1.2 (INM ANC)',
        jenis_relasi: 'Konvergensi Maternal-Anak',
        klaster_pendukung_lp: ['Klaster 2 (Bidan/Gizi/Promkes)', 'Lintas Klaster (Lab/Dokter/Farmasi)'],
        mitra_lintas_sektor_ls: ['Kepala Desa', 'TP PKK', 'Kader Posyandu', 'Suami/Keluarga'],
        dampak_silang_akreditasi: 'Kelas Ibu Hamil/Balita, ANC K6/10T dan P4K langsung mendongkrak INM ANC, penurunan stunting & AKI/AKB.',
        standar_ideal_operasional: 'Pelayanan Kesehatan Keluarga (Ibu & Balita) menjamin ANC terpadu K6 & 10T, Kelas Ibu Hamil/Balita min di 50% desa (4 pertemuan/angkatan + Pre/Post-Test), orientasi P4K, penyeliaan fasilitatif min 2x/tahun, serta tindak lanjut bumil Risti.',
        tahapan_pelaksanaan_ideal: '1. Pemutakhiran kohort ibu/balita. 2. Pelaksanaan 4 pertemuan Kelas Ibu Hamil/Balita + Pre/Post-Test & P4K. 3. Analisis PWS KIA & temuan risiko. 4. Kunjungan rumah & rujukan Risti.',
        pokok_pikiran_kunci: 'Mengukur cakupan ANC terpadu dan pelayanan balita standar minimal, dilengkapi Kelas Ibu Hamil/Balita, orientasi P4K, penyeliaan fasilitatif, analisis & RTL.',
        modul_otomatis: ['capaian', 'evaluasi4d', 'lpls', 'smarttool', 'biaya', 'rtl', 'foto', 'notulensi', 'hadir', 'umpanbalik'],
        tabel_utama_judul: 'Tabel 1. Rekapitulasi Pelaksanaan Kelas Ibu Hamil/Balita, Pre-Post Test & Skrining Risiko',
        tabel_utama_kolom: ['No', 'Desa / Pertemuan & Tanggal', 'Hadir / Target', 'Skor Pre-Test -> Post-Test', 'Stiker P4K & Buku KIA (%)', 'Temuan Risiko (KEK/Anemia/TD)', 'Tindak Lanjut & Rujukan'],
        tabel_sekunder_judul: 'Tabel 2. Capaian Indikator PWS KIA (ANC K6 & Balita Standar) per Desa',
        tabel_sekunder_kolom: ['No', 'Nama Desa', 'Sasaran Bumil', 'ANC Terpadu K6 (%)', 'Sasaran Balita', 'Balita Standar Minimal (%)', 'RTL'],
        panduan_evaluasi_4dimensi: 'Metode: demo gizi & senam hamil lebih efektif dari ceramah. Sasaran: libatkan suami pada sesi P4K. Waktu: hindari jam kerja/pasar. Tempat: Balai Desa nyaman.',
        panduan_evaluasi_lpls: 'LP: Dokter (USG), Gizi (demo menu), Lab (Hb/Triple Eliminasi). LS: Kades, TP PKK, Kader Posyandu.',
        cara_isi_dan_hitung: '1. % Kehadiran = (Hadir / Target) x 100%. 2. Kenaikan Pengetahuan = Rata2 Post-Test - Pre-Test. 3. 100% temuan KEK/Anemia wajib ditindaklanjuti.',
        alur_pelaporan_dan_tanggungjawab: 'Bidan Desa/Bidkor -> Verifikasi PJ Klaster 2 -> Lokmin Bulanan -> Pengesahan Kepala Puskesmas -> Kohort KIA & Dinkes.',
        bukti_d_wajib: [
            'Capaian & analisis indikator ANC terpadu dan pelayanan balita standar minimal',
            'Bukti pelaksanaan Kelas Ibu Hamil/Balita (4 pertemuan, Pre/Post-Test, P4K, foto)',
            'Bukti penyeliaan fasilitatif min 2x/tahun, RTL terintegrasi RPK & pelaporan ke Kapus/Dinkes'
        ],
        telusur_w_o_s: 'W: Berapa % desa punya Kelas Bumil? Kapan penyeliaan fasilitatif terakhir dilakukan?',
        jebakan_surveior: 'Tidak ada bukti penyeliaan fasilitatif (min 2x/thn); Kelas Bumil hanya 1 kali pertemuan tanpa Pre/Post-Test.',
        template_indikator_capaian: 'Cakupan Pelayanan Antenatal Terpadu (K6 & 10T)::100::%::gte|Tingkat Kehadiran Peserta Kelas Ibu Hamil::90::%::gte|Persentase Peserta Post-Test >= 80::85::%::gte',
        template_rtl_fokus: 'Pelacakan bumil mangkir bersama kader, pelibatan suami pada sesi P4K, & PMT lokal bagi bumil KEK.'
    },
    {
        id_katalog: 'LAP-030', bab: 'Bab II', standar: '2.5 (CKG)', kriteria: '2.5.1-2.5.2 (Pengganti PIS-PK)',
        ep_kode: '2.5.1 (EP b-f); 2.5.2 (EP a-f) — Transformasi CKG', kode_rdows: 'D, W',
        klaster_ilp: 'klaster3', label_klaster: 'Klaster 3 — Usia Dewasa & Lansia',
        unit_tim: 'Koordinator Program CKG & Lintas Klaster', mode_laporan: 'program',
        nama_laporan: 'Laporan Program Cek Kesehatan Gratis (CKG — Pengganti PIS-PK), Pemetaan Risiko & Intervensi Lanjut',
        id_tool_utama: 'T19_CKG_WILAYAH', id_tool_pendukung: ['T24_PPN_EPIDEMIOLOGI', 'T06_SIP_AUDIT'],
        regulasi_inti: 'UU 17/2023; PMK 19/2024 (ILP); Juknis CKG Kemenkes; KMK 165/2023',
        regulasi_lengkap: 'UU No. 17/2023 tentang Kesehatan; PP No. 28/2024; PMK No. 19/2024 tentang Penyelenggaraan Puskesmas (ILP); KMK Petunjuk Teknis Pemeriksaan Kesehatan Gratis (CKG); KMK HK.01.07/MENKES/165/2023.',
        kata_kunci_cari: 'ckg cek kesehatan gratis pengganti pis-pk pispk skrining siklus hidup asik 2.5.1 2.5.2',
        bab_ep_pendukung: 'Bab I: 1.1.1, 1.2.4, 1.3.6; Bab II: 2.1.1, 2.5.3; Bab IV: 4.1-4.5',
        jenis_relasi: 'Transformasi Nasional CKG (Pengganti PIS-PK)',
        klaster_pendukung_lp: ['Klaster 2', 'Klaster 4', 'Lintas Klaster (UKP/Lab/Farmasi)', 'Pustu'],
        mitra_lintas_sektor_ls: ['Camat', 'Kepala Desa', 'Kader Posyandu', 'Sekolah', 'Tempat Kerja', 'Dinkes'],
        dampak_silang_akreditasi: 'CKG menggantikan PIS-PK sebagai mesin deteksi dini 5 siklus hidup (ASIK) yang memicu intervensi lanjut UKM & UKP.',
        standar_ideal_operasional: 'Program PIS-PK telah dihapus dan digantikan Program Cek Kesehatan Gratis (CKG) berbasis 5 siklus hidup ILP. Puskesmas melakukan skrining CKG, entri 100% di ASIK/SatuSehat, memetakan risiko per desa, membahas di Lokmin LP/LS, dan menindaklanjuti sasaran berisiko di UKP/UKM.',
        tahapan_pelaksanaan_ideal: '1. Pendataan sasaran 5 siklus hidup. 2. Skrining CKG dalam/luar gedung & entri ASIK. 3. Pemetaan risiko desa & pembahasan Lokmin LP/LS. 4. Intervensi lanjut lintas klaster/UKP & evaluasi.',
        pokok_pikiran_kunci: 'Transformasi Standar 2.5: PIS-PK digantikan CKG berbasis siklus hidup dengan pemetaan risiko wilayah dan intervensi lanjut terintegrasi UKM/UKP.',
        modul_otomatis: ['capaian', 'evaluasi4d', 'lpls', 'smarttool', 'biaya', 'rtl', 'foto', 'notulensi', 'hadir', 'umpanbalik'],
        tabel_utama_judul: 'Tabel 1. Rekapitulasi Capaian Skrining Cek Kesehatan Gratis (CKG) per Siklus Hidup & Intervensi Lanjut',
        tabel_utama_kolom: ['No', 'Kelompok Siklus Hidup / Desa', 'Target Sasaran CKG', 'Realisasi Diperiksa CKG', 'Cakupan (%)', 'Temuan Risiko Dominan', 'Intervensi Lanjut (Klaster/UKP)', 'Status ASIK'],
        tabel_sekunder_judul: 'Tabel 2. Pemetaan Masalah Kesehatan Hasil CKG per Desa & Dukungan Lintas Sektor',
        tabel_sekunder_kolom: ['No', 'Nama Desa', 'Cakupan CKG (%)', 'Risiko HT/DM/Obesitas (%)', 'Risiko Anemia/Stunting/TB (%)', 'Intervensi Lanjut Wilayah', 'Evaluasi'],
        panduan_evaluasi_4dimensi: 'Metode: buka loket bantu daftar manual-ke-ASIK bagi warga tanpa ponsel pintar. Sasaran: akselerasi usia dewasa laki-laki. Waktu: jadwal jemput bola sore/akhir pekan.',
        panduan_evaluasi_lpls: 'LP: Klaster 2-4, Lab (stik), UKP (Pandu PTM). LS: Camat/Kades (mobilisasi warga), Kader Pustu, Sekolah.',
        cara_isi_dan_hitung: 'Gunakan Smart Tool T19_CKG_WILAYAH: Cakupan CKG (%) = (Diperiksa / Target) x 100%; % Intervensi Lanjut = (Ditindaklanjuti / Total Berisiko) x 100%.',
        alur_pelaporan_dan_tanggungjawab: 'Tim CKG -> Koordinator CKG -> Lokmin LP/LS -> Kepala Puskesmas -> Dinkes & ASIK/SatuSehat.',
        bukti_d_wajib: [
            'Rekap capaian skrining CKG per kelompok siklus hidup & desa (ASIK/SatuSehat)',
            'Peta masalah & faktor risiko hasil CKG tingkat desa/wilayah',
            'UDNF pembahasan rencana intervensi lanjut CKG di Lokmin LP/LS',
            'Bukti pelaksanaan intervensi lanjut UKM/UKP/Kunjungan Rumah & update ASIK'
        ],
        telusur_w_o_s: 'W: Bagaimana pemetaan risiko wilayah pasca penggantian PIS-PK menjadi CKG & bagaimana rujukan intervensi lanjutnya ke UKP?',
        jebakan_surveior: 'Masih memakai data IKS PIS-PK lama tanpa transisi CKG; skrining CKG berhenti di angka pemeriksaan tanpa intervensi lanjut.',
        template_indikator_capaian: 'Cakupan Total Skrining CKG Lintas 5 Siklus Hidup::80::%::gte|Entri Data CKG Valid di ASIK/SatuSehat::100::%::gte|Persentase Sasaran Berisiko CKG Mendapat Intervensi Lanjut::90::%::gte',
        template_rtl_fokus: 'CKG jemput bola akhir pekan/tempat kerja, loket bantu pendaftaran ASIK, & daftar by-name kunjungan rumah kader Pustu.'
    },
    {
        id_katalog: 'LAP-057', bab: 'Bab V', standar: '5.1', kriteria: '5.1.1-5.1.4',
        ep_kode: '5.1.1 (EP b-d); 5.1.2 (EP b-c); 5.1.3 (EP a-e); 5.1.4 (EP a-d)', kode_rdows: 'R, D, O, W',
        klaster_ilp: 'klaster1', label_klaster: 'Klaster 1 — Manajemen (Tim Mutu)',
        unit_tim: 'Ketua Tim Mutu & PIC Indikator Unit', mode_laporan: 'program',
        nama_laporan: 'Laporan Pengukuran, Validasi Data, Analisis & PDSA Indikator Mutu (INM, IMPP & IMPEL)',
        id_tool_utama: 'T25_INM_IMPP_IMPEL', id_tool_pendukung: ['T02_SKM_IKM', 'T17_PKP_AUDIT_RTM_TPCB'],
        regulasi_inti: 'PMK 30/2022 (INM); PMK 34/2022; Pedoman TKM Kemenkes; KMK 165/2023',
        regulasi_lengkap: 'PMK No. 30/2022 tentang Indikator Nasional Mutu; PMK No. 34/2022 tentang Akreditasi; Pedoman Tata Kelola Mutu Puskesmas; KMK HK.01.07/MENKES/165/2023.',
        kata_kunci_cari: 'mutu inm impp impel validasi data pdsa 5.1.1 5.1.2 5.1.3 5.1.4',
        bab_ep_pendukung: 'Bab I: 1.1.2, 1.6.3 (RTM); Bab IV: 4.2.1, 4.4.1; Bab V: 5.3.1, 5.3.5, 5.5.3',
        jenis_relasi: 'Kendali Mutu Menyeluruh',
        klaster_pendukung_lp: ['Tim Mutu', 'PIC Data Seluruh Klaster 1-5'],
        mitra_lintas_sektor_ls: ['Dinas Kesehatan', 'Kemenkes (Portal Mutu Fasyankes)', 'LP & LS'],
        dampak_silang_akreditasi: 'Pengukuran, validasi (>=90%) & PDSA pada INM, IMPP & IMPEL membuktikan perbaikan mutu berkesinambungan.',
        standar_ideal_operasional: 'Pengukuran bulanan 6 INM, IMPP & IMPEL sesuai profil, validasi data pada 5 kondisi wajib (sahih >=90%), analisis 4 perbandingan, uji coba PDSA, sosialisasi LP/LS & laporan berkala.',
        tahapan_pelaksanaan_ideal: '1. Pengumpulan data PIC unit (tgl 1-3). 2. Validasi data (tgl 4-5) & unggah Portal INM (maks tgl 10). 3. Analisis tren & target. 4. Uji coba PDSA & replikasi. 5. Sosialisasi LP/LS & laporan Dinkes.',
        pokok_pikiran_kunci: 'Siklus utuh INM, IMPP, IMPEL, validasi data >=90%, analisis statistik, uji coba PDSA dan komunikasi keberhasilan ke LP/LS.',
        modul_otomatis: ['capaian', 'evaluasi4d', 'lpls', 'smarttool', 'rtl', 'notulensi', 'hadir', 'umpanbalik'],
        tabel_utama_judul: 'Tabel 1. Rekapitulasi Capaian, Validasi Data & Status PDSA Indikator Mutu (INM, IMPP & IMPEL)',
        tabel_utama_kolom: ['No', 'Kategori & Nama Indikator', 'Target (%)', 'Numerator / Denominator', 'Capaian (%)', 'Hasil Validasi (%)', 'Analisis & Status PDSA'],
        tabel_sekunder_judul: 'Tabel 2. Dokumentasi Siklus Uji Coba Perbaikan (PDSA) dan Replikasi Keberhasilan',
        tabel_sekunder_kolom: ['No', 'Indikator Fokus PDSA', 'Plan', 'Do', 'Study (Sebelum vs Sesudah)', 'Act & Sosialisasi LP/LS'],
        panduan_evaluasi_4dimensi: 'Metode: gunakan run chart tren bulanan. Sasaran: seluruh 6 INM + IMPP + unit IMPEL. Waktu: unggah maks tgl 10 tiap bulan.',
        panduan_evaluasi_lpls: 'LP: Seluruh PIC Data Klaster 1-5. LS: Dinkes (verifikasi INM) & Publik (informasi kinerja).',
        cara_isi_dan_hitung: 'Gunakan Smart Tool T25_INM_IMPP_IMPEL: Capaian (%) = (Num/Den) x 100%; Validasi (%) = (Cocok/Sampel) x 100% (>=90% Sahih).',
        alur_pelaporan_dan_tanggungjawab: 'PIC Unit -> Validasi Tim Mutu -> Portal Mutu Kemenkes (<= Tgl 10) -> RTM -> Kepala Puskesmas -> Dinkes.',
        bukti_d_wajib: [
            'Rekap pengukuran bulanan 6 INM, IMPP & IMPEL sesuai profil indikator',
            'Formulir & hasil validasi data indikator mutu (kesesuaian >= 90%)',
            'Analisis data 4 perbandingan & bukti uji coba PDSA + sosialisasi LP/LS',
            'Bukti unggah Portal Mutu Fasyankes & pelaporan ke Kapus serta Dinkes'
        ],
        telusur_w_o_s: 'O: Portal Mutu Fasyankes & papan publikasi mutu. W: Kapan validasi wajib dilakukan & bagaimana bukti PDSA?',
        jebakan_surveior: 'Data INM diunggah tanpa formulir validasi; indikator belum target tidak ada uji coba PDSA dan sosialisasi LP/LS.',
        template_indikator_capaian: 'Ketepatan Unggah 6 INM ke Portal Kemenkes (<= Tgl 10)::100::%::gte|Kesahihan Validasi Data Indikator Mutu (>= 90%)::90::%::gte|Persentase Indikator Mutu Mencapai Target::90::%::gte',
        template_rtl_fokus: 'Validasi definisi operasional, uji coba PDSA terfokus 1 bulan pada indikator di bawah target, & standardisasi SOP.'
    },
    {
        id_katalog: 'LAP-016', bab: 'Bab I', standar: '1.4', kriteria: '1.4.4-1.4.5',
        ep_kode: '1.4.4 (EP a-d); 1.4.5 (EP a-c)', kode_rdows: 'D, O, W, S',
        klaster_ilp: 'klaster1', label_klaster: 'Klaster 1 — Manajemen (Tim Mutu/MFK)',
        unit_tim: 'Koordinator MFK & Tim Tanggap Darurat', mode_laporan: 'khusus',
        nama_laporan: 'Laporan Kajian HVA Bencana, Inspeksi APAR, Simulasi Kedaruratan/Kebakaran & Debriefing',
        id_tool_utama: 'T15_HVA_APAR', id_tool_pendukung: ['T13_MFK_INSPEKSI'],
        regulasi_inti: 'UU 24/2007; PMK 75/2019; Permenaker 04/1980 (APAR); KMK 165/2023',
        regulasi_lengkap: 'UU No. 24/2007 tentang Penanggulangan Bencana; PMK No. 75/2019 tentang Krisis Kesehatan; Permenakertrans No. 04/1980 (APAR); PP No. 28/2024 (KTR); KMK HK.01.07/MENKES/165/2023.',
        kata_kunci_cari: 'hva bencana simulasi debriefing kebakaran apar jalur evakuasi 1.4.4 1.4.5',
        bab_ep_pendukung: 'Bab IV: 4.5.1 (KTR); Bab V: 5.2.1 (Risiko Kedaruratan)',
        jenis_relasi: 'Kesiapsiagaan Bencana & KTR',
        klaster_pendukung_lp: ['Seluruh Pegawai', 'Tim Kedaruratan', 'Tim Mutu'],
        mitra_lintas_sektor_ls: ['BPBD', 'Damkar', 'Kecamatan', 'Polsek/Koramil'],
        dampak_silang_akreditasi: 'Kajian HVA, inspeksi APAR, simulasi + debriefing & larangan merokok melindungi seluruh penghuni faskes.',
        standar_ideal_operasional: 'Strategi bencana berdasar HVA, pemeliharaan proteksi kebakaran aktif/pasif, kepatuhan larangan merokok, simulasi tahunan bencana & kebakaran, debriefing terdokumentasi bersama observer, & perbaikan sistem.',
        tahapan_pelaksanaan_ideal: '1. Update HVA. 2. Inspeksi APAR/alarm/jalur evakuasi. 3. Simulasi tahunan helm darurat. 4. Debriefing peserta & observer. 5. Perbaikan pasca debriefing.',
        pokok_pikiran_kunci: 'Kajian HVA sesuai geografis, inspeksi proteksi kebakaran, simulasi tahunan wajib debriefing, & larangan merokok.',
        modul_otomatis: ['capaian', 'evaluasi4d', 'lpls', 'smarttool', 'biaya', 'rtl', 'foto', 'notulensi', 'hadir', 'umpanbalik'],
        tabel_utama_judul: 'Tabel 1. Evaluasi Tahapan Simulasi Bencana/Kebakaran & Hasil Debriefing',
        tabel_utama_kolom: ['No', 'Tahapan Simulasi / Peran', 'Target Standar', 'Hasil Aktual', 'Kesesuaian', 'Catatan Debriefing', 'Rencana Perbaikan'],
        tabel_sekunder_judul: 'Tabel 2. Hasil Inspeksi Proteksi Kebakaran (APAR, Alarm, Jalur Evakuasi) & KTR',
        tabel_sekunder_kolom: ['No', 'Kode / Lokasi APAR', 'Jenis & Kapasitas', 'Masa Berlaku & Tekanan', 'Jalur Evakuasi', 'Kepatuhan KTR', 'Tindak Lanjut'],
        panduan_evaluasi_4dimensi: 'Metode: simulasi skenario nyata + observer independen. Sasaran: >=90% pegawai ikut. Waktu: tahunan & inspeksi APAR bulanan.',
        panduan_evaluasi_lpls: 'LP: Tim helm darurat lintas klaster. LS: Damkar, BPBD, Kecamatan sebagai instruktur/observer.',
        cara_isi_dan_hitung: 'Gunakan Smart Tool T15_HVA_APAR: Skor HVA (%) otomatis terurut + % Kelaikan APAR + waktu evakuasi <= 5 menit.',
        alur_pelaporan_dan_tanggungjawab: 'Tim Tanggap Darurat & PJ MFK -> Ketua Tim Mutu -> Kepala Puskesmas -> Revisi SOP & RTM.',
        bukti_d_wajib: [
            'Dokumen identifikasi risiko bencana internal & eksternal (HVA)',
            'Hasil inspeksi & pemeliharaan APAR, alarm, detektor & jalur evakuasi',
            'Laporan simulasi tahunan (UDNF, foto) + dokumentasi hasil Debriefing',
            'Bukti perbaikan manajemen kedaruratan/kebakaran & pantauan larangan merokok'
        ],
        telusur_w_o_s: 'O: Kartu APAR, jalur evakuasi & bebas rokok. S: Peragaan APAR (PASS). W: Hasil debriefing terakhir?',
        jebakan_surveior: 'Ada foto simulasi tanpa dokumen HVA dan tanpa notulensi Debriefing; kartu inspeksi APAR bolong.',
        template_indikator_capaian: 'Partisipasi Pegawai dalam Simulasi & Debriefing::90::%::gte|Persentase Kelaikan APAR & Jalur Evakuasi::100::%::gte|Waktu Evakuasi Total ke Titik Kumpul (<= 5 Menit)::5::Menit::lte',
        template_rtl_fokus: 'Refill APAR kedaluwarsa, penambahan speaker alarm koridor belakang, sterilisasi jalur evakuasi, & revisi SOP.'
    }
];

function updateCatalogStatusPill(text, isReady) {
    var el = document.getElementById('catalogStatusPill');
    if (!el) return;
    el.innerHTML = (isReady
        ? '<i class="fa-solid fa-circle-check"></i> '
        : '<i class="fa-solid fa-triangle-exclamation"></i> ') + escapeHtml(text);
}

function rebuildUnifiedCatalog() {
    var list = [];
    var byId = {};

    for (var i = 0; i < relationalDB.masterRows.length; i++) {
        var m = relationalDB.masterRows[i];
        var id = m.id_katalog;
        if (!id) continue;

        var mp = relationalDB.mappingById[id] || {};
        var kl = relationalDB.klasterByKey[m.file_klaster_csv + '::' + m.id_klaster_ref] || {};
        var bb = relationalDB.babByKey[m.file_bab_csv + '::' + m.id_bab_ref] || {};

        var modeRaw = String(m.mode_laporan || 'kegiatan').toLowerCase();
        var modeClean = (modeRaw === 'program' || modeRaw === 'khusus') ? modeRaw : 'kegiatan';

        var rec = {
            id_katalog: id,
            file_klaster_csv: m.file_klaster_csv || '',
            id_klaster_ref: m.id_klaster_ref || '',
            file_bab_csv: m.file_bab_csv || '',
            id_bab_ref: m.id_bab_ref || '',
            bab: m.bab || bb.bab || 'Bab I',
            standar: m.standar || bb.standar || '',
            kriteria: m.kriteria || bb.kriteria || '',
            ep_kode: m.ep_kode || bb.ep_kode || '',
            kode_rdows: m.kode_rdows || bb.kode_rdows || 'D, W',
            klaster_ilp: m.klaster_ilp || kl.klaster_ilp || 'klaster1',
            label_klaster: m.label_klaster || 'Klaster 1 — Manajemen',
            unit_tim: m.unit_tim || kl.sub_unit_pelaksana || '',
            mode_laporan: modeClean,
            nama_laporan: m.nama_laporan || '',
            id_tool_utama: m.id_tool_utama || 'T01_USG_PKP',
            id_tool_pendukung: splitPipe(m.id_tool_pendukung),
            regulasi_inti: m.regulasi_inti || '',
            kata_kunci_cari: (m.kata_kunci_cari || '').toLowerCase(),

            // Dari 01-mapping-ilp-akreditasi.csv
            bab_ep_pendukung: mp.bab_ep_pendukung || '',
            jenis_relasi: mp.jenis_relasi || '',
            klaster_pendukung_lp: splitPipe(mp.klaster_pendukung_lp),
            mitra_lintas_sektor_ls: splitPipe(mp.mitra_lintas_sektor_ls),
            dampak_silang_akreditasi: mp.dampak_silang_akreditasi || '',

            // Dari k1..k5 (Operasional Klaster ILP)
            sub_unit_pelaksana: kl.sub_unit_pelaksana || m.unit_tim || '',
            siklus_hidup_sasaran: kl.siklus_hidup_sasaran || '',
            standar_ideal_operasional: kl.standar_ideal_operasional || bb.pokok_pikiran_kunci || '',
            tahapan_pelaksanaan_ideal: kl.tahapan_pelaksanaan_ideal || '',
            modul_otomatis: splitPipe(kl.modul_otomatis || 'capaian|evaluasi4d|lpls|smarttool|rtl|foto|notulensi|hadir|umpanbalik'),
            tabel_utama_judul: kl.tabel_utama_judul || ('Tabel 1. Data Utama ' + (m.nama_laporan || '')),
            tabel_utama_kolom: splitPipe(kl.tabel_utama_kolom || 'No|Uraian|Target|Realisasi|Keterangan'),
            tabel_sekunder_judul: kl.tabel_sekunder_judul || '',
            tabel_sekunder_kolom: splitPipe(kl.tabel_sekunder_kolom),
            panduan_evaluasi_4dimensi: kl.panduan_evaluasi_4dimensi || '',
            panduan_evaluasi_lpls: kl.panduan_evaluasi_lpls || '',
            cara_isi_dan_hitung: kl.cara_isi_dan_hitung || '',
            alur_pelaporan_dan_tanggungjawab: kl.alur_pelaporan_dan_tanggungjawab || '',

            // Dari b1..b5 (Substansi Bab Akreditasi & Regulasi Luas)
            pokok_pikiran_kunci: bb.pokok_pikiran_kunci || '',
            regulasi_lengkap: bb.regulasi_lengkap || m.regulasi_inti || '',
            bukti_d_wajib: splitPipe(bb.bukti_d_wajib),
            telusur_w_o_s: bb.telusur_w_o_s || '',
            jebakan_surveior: bb.jebakan_surveior || '',
            template_indikator_capaian: bb.template_indikator_capaian || '',
            template_rtl_fokus: bb.template_rtl_fokus || ''
        };

        list.push(rec);
        byId[id] = rec;
    }

    if (list.length === 0) {
        for (var j = 0; j < FALLBACK_UNIFIED_CATALOG.length; j++) {
            var fb = FALLBACK_UNIFIED_CATALOG[j];
            list.push(fb);
            byId[fb.id_katalog] = fb;
        }
    }

    relationalDB.unifiedList = list;
    relationalDB.unifiedById = byId;
}

function getAllUnifiedCatalogRecords() {
    return relationalDB.unifiedList.length ? relationalDB.unifiedList : FALLBACK_UNIFIED_CATALOG;
}

function findCatalogById(id) {
    if (!id) return null;
    if (relationalDB.unifiedById[id]) return relationalDB.unifiedById[id];
    for (var i = 0; i < FALLBACK_UNIFIED_CATALOG.length; i++) {
        if (FALLBACK_UNIFIED_CATALOG[i].id_katalog === id) return FALLBACK_UNIFIED_CATALOG[i];
    }
    return null;
}

function fetchCsvTextSafe(path) {
    return fetch(path + '?v=' + Date.now()).then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status + ' (' + path + ')');
        return res.text();
    });
}

function loadAllRelationalCSVsFromAssets() {
    if (typeof fetch !== 'function') {
        relationalDB.sourceMode = 'fallback';
        rebuildUnifiedCatalog();
        updateCatalogStatusPill(relationalDB.unifiedList.length + ' Bawaan (Offline)', false);
        notifyCatalogReady();
        return;
    }

    var tasks = [];
    tasks.push(fetchCsvTextSafe(CATALOG_ASSETS.master).then(function (txt) { return { kind: 'master', file: '00-master-relasional.csv', text: txt }; }).catch(function () { return null; }));
    tasks.push(fetchCsvTextSafe(CATALOG_ASSETS.mapping).then(function (txt) { return { kind: 'mapping', file: '01-mapping-ilp-akreditasi.csv', text: txt }; }).catch(function () { return null; }));

    CATALOG_ASSETS.klasters.forEach(function (fn) {
        tasks.push(fetchCsvTextSafe('assets/' + fn).then(function (txt) { return { kind: 'klaster', file: fn, text: txt }; }).catch(function () { return null; }));
    });
    CATALOG_ASSETS.babs.forEach(function (fn) {
        tasks.push(fetchCsvTextSafe('assets/' + fn).then(function (txt) { return { kind: 'bab', file: fn, text: txt }; }).catch(function () { return null; }));
    });

    Promise.all(tasks).then(function (results) {
        var loadedCount = 0;
        relationalDB.masterRows = [];
        relationalDB.mappingById = {};
        relationalDB.klasterByKey = {};
        relationalDB.babByKey = {};

        for (var i = 0; i < results.length; i++) {
            var res = results[i];
            if (!res || !res.text) continue;
            var objs = csvToObjectList(res.text);
            if (!objs.length) continue;
            loadedCount++;

            if (res.kind === 'master') {
                relationalDB.masterRows = objs;
            } else if (res.kind === 'mapping') {
                objs.forEach(function (o) { if (o.id_katalog) relationalDB.mappingById[o.id_katalog] = o; });
            } else if (res.kind === 'klaster') {
                objs.forEach(function (o) { if (o.id_klaster_ref) relationalDB.klasterByKey[res.file + '::' + o.id_klaster_ref] = o; });
            } else if (res.kind === 'bab') {
                objs.forEach(function (o) { if (o.id_bab_ref) relationalDB.babByKey[res.file + '::' + o.id_bab_ref] = o; });
            }
        }

        relationalDB.loadedFilesCount = loadedCount;
        rebuildUnifiedCatalog();

        if (relationalDB.masterRows.length > 0) {
            relationalDB.sourceMode = 'assets';
            updateCatalogStatusPill(loadedCount + '/12 CSV • ' + relationalDB.unifiedList.length + ' EP', true);
        } else {
            relationalDB.sourceMode = 'fallback';
            updateCatalogStatusPill('Offline (' + relationalDB.unifiedList.length + ' Bawaan — Muat CSV)', false);
        }

        notifyCatalogReady();
    });
}

function loadCustomCatalogCSVFiles(event) {
    var files = event.target.files;
    if (!files || !files.length) return;

    var readers = [];
    for (var i = 0; i < files.length; i++) {
        (function (f) {
            readers.push(new Promise(function (resolve) {
                var r = new FileReader();
                r.onload = function (e) { resolve({ name: f.name, text: String(e.target.result || '') }); };
                r.onerror = function () { resolve(null); };
                r.readAsText(f, 'UTF-8');
            }));
        })(files[i]);
    }

    Promise.all(readers).then(function (items) {
        var applied = 0;
        for (var i = 0; i < items.length; i++) {
            var it = items[i];
            if (!it || !it.text) continue;
            var objs = csvToObjectList(it.text);
            if (!objs.length) continue;
            var sample = objs[0];

            if (sample.file_klaster_csv !== undefined && sample.file_bab_csv !== undefined) {
                relationalDB.masterRows = objs;
                applied++;
            } else if (sample.bab_ep_pendukung !== undefined && sample.id_mapping !== undefined) {
                objs.forEach(function (o) { if (o.id_katalog) relationalDB.mappingById[o.id_katalog] = o; });
                applied++;
            } else if (sample.id_klaster_ref !== undefined) {
                objs.forEach(function (o) { if (o.id_klaster_ref) relationalDB.klasterByKey[it.name + '::' + o.id_klaster_ref] = o; });
                applied++;
            } else if (sample.id_bab_ref !== undefined) {
                objs.forEach(function (o) { if (o.id_bab_ref) relationalDB.babByKey[it.name + '::' + o.id_bab_ref] = o; });
                applied++;
            }
        }

        if (applied === 0) {
            alert('Tidak ada berkas CSV yang dikenali sebagai bagian dari paket 12 CSV relasional.');
            return;
        }

        relationalDB.sourceMode = 'custom';
        rebuildUnifiedCatalog();
        updateCatalogStatusPill('Kustom (' + applied + ' CSV • ' + relationalDB.unifiedList.length + ' EP)', true);
        notifyCatalogReady();
        alert('Berhasil memuat ' + applied + ' berkas CSV referensi (' + relationalDB.unifiedList.length + ' katalog aktif).');
    });

    event.target.value = '';
}

function notifyCatalogReady() {
    if (typeof onCatalogFilterChange === 'function') onCatalogFilterChange();
    if (typeof syncSmartToolsForActiveCatalog === 'function') syncSmartToolsForActiveCatalog();
    if (typeof loadLapFormFromState === 'function') loadLapFormFromState();
}

// ==========================================================================
// PENGENDALI COLLAPSIBLE SIDEBAR & RESIZABLE SPLITTER (POINTER EVENTS)
// ==========================================================================

function loadLayoutPreferences() {
    try {
        var raw = localStorage.getItem(LAYOUT_STORAGE_KEY);
        if (!raw) return;
        var parsed = JSON.parse(raw);
        if (parsed && typeof parsed.collapsed === 'boolean') sidebarState.collapsed = parsed.collapsed;
        if (parsed && typeof parsed.widthPx === 'number') {
            sidebarState.widthPx = Math.max(360, Math.min(780, parsed.widthPx));
        }
    } catch (e) {}
}

function saveLayoutPreferences() {
    try {
        localStorage.setItem(LAYOUT_STORAGE_KEY, JSON.stringify(sidebarState));
    } catch (e) {}
}

function applySidebarLayoutState() {
    document.documentElement.style.setProperty('--sidebar-w', sidebarState.widthPx + 'px');
    var ws = document.getElementById('mainWorkspace');
    var btn = document.getElementById('btnToggleSidebar');
    if (ws) ws.classList.toggle('sidebar-collapsed', !!sidebarState.collapsed);
    if (btn) {
        btn.classList.toggle('is-collapsed', !!sidebarState.collapsed);
        btn.title = sidebarState.collapsed ? 'Tampilkan Panel Editor Sidebar' : 'Sembunyikan Panel Editor (Perluas Preview 100%)';
    }
    if (typeof applyPreviewZoom === 'function') {
        requestAnimationFrame(function () { applyPreviewZoom(); });
    }
}

function toggleSidebarCollapse() {
    sidebarState.collapsed = !sidebarState.collapsed;
    applySidebarLayoutState();
    saveLayoutPreferences();
}

function initWorkspaceSplitter() {
    var splitter = document.getElementById('sidebarSplitter');
    var ws = document.getElementById('mainWorkspace');
    if (!splitter || !ws) return;

    var dragging = false;

    splitter.addEventListener('pointerdown', function (e) {
        if (sidebarState.collapsed || window.innerWidth <= 1120) return;
        dragging = true;
        splitter.classList.add('is-dragging');
        document.body.classList.add('is-resizing-sidebar');
        if (splitter.setPointerCapture) {
            try { splitter.setPointerCapture(e.pointerId); } catch (err) {}
        }
        e.preventDefault();
    });

    window.addEventListener('pointermove', function (e) {
        if (!dragging) return;
        var wsRect = ws.getBoundingClientRect();
        var padLeft = parseFloat(window.getComputedStyle(ws).paddingLeft) || 0;
        var rawW = e.clientX - wsRect.left - padLeft;
        var maxW = Math.min(780, Math.max(420, wsRect.width - 360));
        var clamped = Math.round(Math.max(360, Math.min(maxW, rawW)));
        sidebarState.widthPx = clamped;
        document.documentElement.style.setProperty('--sidebar-w', clamped + 'px');
    });

    function finishDrag() {
        if (!dragging) return;
        dragging = false;
        splitter.classList.remove('is-dragging');
        document.body.classList.remove('is-resizing-sidebar');
        saveLayoutPreferences();
        if (typeof applyPreviewZoom === 'function') applyPreviewZoom();
    }

    window.addEventListener('pointerup', finishDrag);
    window.addEventListener('pointercancel', finishDrag);

    // Klik ganda pada pembatas untuk mengembalikan ke lebar default 520px
    splitter.addEventListener('dblclick', function () {
        sidebarState.widthPx = 520;
        applySidebarLayoutState();
        saveLayoutPreferences();
    });
}

// ==========================================================================
// PEMBANGUN DEFAULT 4 LAMPIRAN WAJIB (NOTULENSI, HADIR, UMPAN BALIK, TOOL)
// ==========================================================================

function createTaggedLampiran(tag, lapMeta) {
    var judulKeg = (lapMeta && lapMeta.judul) ? lapMeta.judul : 'KEGIATAN / PROGRAM PUSKESMAS';
    var periode = (lapMeta && lapMeta.periodePelaksanaan) ? lapMeta.periodePelaksanaan : formatTanggalIndo(getTodayISO());
    var lokasi = (lapMeta && lapMeta.lokasi) ? lapMeta.lokasi : 'UPTD Puskesmas Jambesari';
    var pj = (lapMeta && lapMeta.namaPenyusun) ? lapMeta.namaPenyusun : 'Anwar Hidayat, Amd.Kep';

    if (tag === 'notulensi') {
        return {
            tag: 'notulensi',
            judul: 'NOTULENSI / KRONOLOGI PELAKSANAAN KEGIATAN',
            intro: 'Kegiatan : ' + judulKeg + '\nWaktu : ' + periode + '\nTempat : ' + lokasi + '\nPenanggung Jawab : ' + pj,
            orientation: 'portrait',
            tables: [{
                judul: 'Tabel Lampiran Notulensi Jalannya Kegiatan, Diskusi & Kesepakatan',
                cols: ['No', 'Tahap / Pokok Bahasan', 'Uraian Pembahasan & Dinamika Lapangan', 'Kesepakatan / Tindak Lanjut'],
                rows: [
                    ['1', 'Pembukaan & Penjelasan Tujuan', 'Penyampaian tujuan, alur kegiatan & informasi hak/peran sasaran sesuai KAK.', 'Peserta memahami alur pelaksanaan'],
                    ['2', 'Pelaksanaan Inti & Diskusi', 'Penyampaian materi/layanan utama, pemeriksaan/audit & tanya jawab interaktif.', 'Tercatat temuan utama & kebutuhan tindak lanjut'],
                    ['3', 'Evaluasi & Penutup', 'Penyimpulan capaian, pencatatan umpan balik & kesepakatan jadwal tindak lanjut.', 'Seluruh pihak menyepakati RTL']
                ]
            }],
            outro: 'Notulensi disusun sesuai fakta lapangan sebagai bukti rekaman akreditasi (Kode D).'
        };
    }

    if (tag === 'daftar_hadir') {
        return {
            tag: 'daftar_hadir',
            judul: 'REKAPITULASI DAFTAR HADIR PESERTA, PELAKSANA & LINTAS PROGRAM/SEKTOR',
            intro: 'Kegiatan : ' + judulKeg + '\nWaktu / Tempat : ' + periode + ' / ' + lokasi,
            orientation: 'portrait',
            tables: [{
                judul: 'Tabel Lampiran Rekapitulasi Kehadiran Peserta & Unsur Terlibat',
                cols: ['No', 'Nama Lengkap / Unsur', 'Jabatan / Desa / Instansi (LP/LS)', 'Status Kehadiran', 'Tanda Tangan / Paraf'],
                rows: [
                    ['1', '', 'Penanggung Jawab / Pelaksana Puskesmas', 'Hadir', ''],
                    ['2', '', 'Perwakilan Lintas Program', 'Hadir', ''],
                    ['3', '', 'Perwakilan Lintas Sektor / Kader / Sasaran', 'Hadir', ''],
                    ['4', '', '', '', ''],
                    ['5', '', '', '', '']
                ]
            }],
            outro: 'Daftar hadir asli bertandatangan basah tersimpan dalam bundel arsip fisik unit/klaster.'
        };
    }

    if (tag === 'umpan_balik') {
        return {
            tag: 'umpan_balik',
            judul: 'REKAPITULASI UMPAN BALIK / KELUHAN SASARAN & TINDAK LANJUT',
            intro: 'Dokumentasi masukan, saran, dan keluhan dari sasaran, masyarakat, lintas program, maupun lintas sektor beserta analisis dan tindak lanjutnya (EP 1.1.2 / 2.2.2).',
            orientation: 'landscape',
            tables: [{
                judul: 'Tabel Lampiran Identifikasi, Analisis & Tindak Lanjut Umpan Balik',
                cols: ['No', 'Sumber Umpan Balik', 'Uraian Masukan / Keluhan', 'Analisis Penyebab', 'Tindak Lanjut Perbaikan', 'Status Evaluasi'],
                rows: [
                    ['1', 'Peserta / Sasaran Kegiatan', 'Masukan terkait penyesuaian jam pelaksanaan & penyediaan media edukasi ringkas', 'Sebagian sasaran bekerja di jam pagi', 'Diusulkan penyesuaian jadwal & distribusi lembar edukasi bergambar pada siklus berikutnya', 'Masuk Bab IV & RTL Bab VII']
                ]
            }],
            outro: ''
        };
    }

    if (tag === 'smart_tool') {
        return {
            tag: 'smart_tool',
            judul: 'LEMBAR KERJA & HASIL PERHITUNGAN INSTRUMEN TEKNIS (SMART TOOL)',
            intro: 'Lampiran ini menyajikan rekapitulasi perhitungan instrumen teknis bidang terkait (HVA/HRA/ICRA/FMEA/INM/File Kepegawaian/JDIH/SKM/Budaya KP/CKG/PPN) yang dihasilkan otomatis melalui panel Smart Tools.',
            orientation: 'landscape',
            tables: [{
                judul: 'Tabel Lampiran Hasil Instrumen Teknis',
                cols: ['No', 'Parameter / Aspek Dinilai', 'Skor / Hasil', 'Kategori / Status', 'Rekomendasi'],
                rows: [
                    ['1', 'Gunakan panel "Smart Tools Teknis Akreditasi" di sidebar lalu klik "Jadikan Lampiran Instrumen"', '-', 'Siap Diisi', 'Otomatis menggantikan baris contoh ini']
                ]
            }],
            outro: ''
        };
    }

    return {
        tag: '',
        judul: 'LAMPIRAN PENDUKUNG TAMBAHAN',
        intro: '',
        orientation: 'portrait',
        tables: [],
        outro: ''
    };
}

// ==========================================================================
// 6 PRESET LAPORAN KAYA 8 BAB (2 PER MODE: KEGIATAN, PROGRAM/CKG, KHUSUS)
// ==========================================================================

function buildDefaultEval4DRows(contextHint) {
    return [
        {
            dimensi: 'Metode & Media/Teknologi',
            rencana: (contextHint && contextHint.metodeRencana) || 'Tatap muka interaktif menggunakan lembar balik, demonstrasi & daftar tilik standar',
            realisasi: (contextHint && contextHint.metodeRealisasi) || 'Terlaksana sesuai metode interaktif & praktik langsung',
            ketepatan: 'Tepat',
            kendala: (contextHint && contextHint.metodeKendala) || 'Sebagian sasaran memerlukan media visual sederhana berbahasa lokal',
            usulanPerubahan: (contextHint && contextHint.metodeUbah) || 'Pertahankan metode praktik; tambahkan media ringkas/video pendek WA grup kader'
        },
        {
            dimensi: 'Sasaran & Volume',
            rencana: (contextHint && contextHint.sasaranRencana) || 'Sesuai target jumlah sasaran dalam KAK/RPK',
            realisasi: (contextHint && contextHint.sasaranRealisasi) || 'Realisasi kehadiran/cakupan >= 90% dari target sasaran',
            ketepatan: 'Tepat',
            kendala: (contextHint && contextHint.sasaranKendala) || 'Sebagian sasaran berhalangan hadir karena bekerja di jam pagi',
            usulanPerubahan: (contextHint && contextHint.sasaranUbah) || 'Lakukan kunjungan rumah bagi sasaran mangkir & perluas pelibatan pendamping keluarga'
        },
        {
            dimensi: 'Waktu & Frekuensi/Jadwal',
            rencana: (contextHint && contextHint.waktuRencana) || 'Sesuai jadwal RPK & kesepakatan bersama LP/LS',
            realisasi: (contextHint && contextHint.waktuRealisasi) || 'Terlaksana tepat waktu tanpa pergeseran jadwal',
            ketepatan: 'Tepat',
            kendala: (contextHint && contextHint.waktuKendala) || 'Jam pagi berbenturan dengan jam kerja sebagian kepala keluarga/pekerja',
            usulanPerubahan: (contextHint && contextHint.waktuUbah) || 'Pertimbangkan 1 sesi fleksibel sore/akhir pekan pada siklus berikutnya'
        },
        {
            dimensi: 'Tempat / Lokasi & Aksesibilitas',
            rencana: (contextHint && contextHint.tempatRencana) || 'Lokasi strategis, aman & mudah diakses sasaran',
            realisasi: (contextHint && contextHint.tempatRealisasi) || 'Ruang bersih, ventilasi baik & dapat diakses lansia/ibu hamil',
            ketepatan: 'Tepat',
            kendala: (contextHint && contextHint.tempatKendala) || 'Kapasitas parkir/kursi tunggu padat pada jam puncak',
            usulanPerubahan: (contextHint && contextHint.tempatUbah) || 'Penataan alur registrasi bertahap/sesi agar tidak terjadi kerumunan'
        },
        {
            dimensi: 'Pelaksana, SDM & Logistik',
            rencana: (contextHint && contextHint.sdmRencana) || 'Tim pelaksana kompeten lengkap dengan alat/BMHP terkalibrasi',
            realisasi: (contextHint && contextHint.sdmRealisasi) || 'Seluruh petugas hadir sesuai surat tugas & logistik tercukupi',
            ketepatan: 'Tepat',
            kendala: (contextHint && contextHint.sdmKendala) || 'Beban pencatatan ganda manual dan aplikasi di lokasi luar gedung',
            usulanPerubahan: (contextHint && contextHint.sdmUbah) || 'Pembagian tugas khusus 1 petugas/kader entri data digital di lokasi'
        }
    ];
}

function buildPresetLapKegKelasBumil() {
    var yr = getDefaultYear();
    var metaInfo = {
        judul: 'PELAKSANAAN KELAS IBU HAMIL TERPADU DESA JAMBESARI TAHUN ' + yr,
        periodePelaksanaan: '4 s.d. 25 Juni ' + yr + ' (4 Pertemuan)',
        lokasi: 'Balai Desa Jambesari, Kec. Jambesari Darussholah',
        namaPenyusun: 'Anwar Hidayat, Amd.Kep'
    };
    return {
        catalogId: 'LAP-034',
        judul: metaInfo.judul,
        subjudul: 'Klaster 2 (Ibu, Anak dan Remaja — ILP) • Turunan KAK Kelas Ibu Hamil',
        noAcuan: '400.7/012/430.9.3.15/' + yr,
        kodeEP: 'Bab II — Standar 2.6, Kriteria 2.6.3 (EP a-e) • Pendukung Bab IV (4.1.1 & 4.2.1)',
        kodeRDOWS: 'R, D, W',
        periodePelaksanaan: metaInfo.periodePelaksanaan,
        lokasi: metaInfo.lokasi,
        klaster: 'Klaster 2 (Ibu, Anak dan Remaja)',
        sumberDana: 'BOK UPTD Puskesmas Jambesari',
        penyusun: 'Tim Pelaksana Kelas Ibu Hamil Klaster 2',
        jabatanPenyusun: 'Penanggung Jawab Klaster 2',
        alurTanggungJawab: 'Bidan Desa/Koordinator KIA -> Verifikasi PJ Klaster 2 -> Paparan Lokmin Bulanan -> Pengesahan Kepala Puskesmas -> Arsip Kohort KIA & Pelaporan Dinkes Kab. Bondowoso.',
        caraIsiHitung: '1. % Kehadiran = (Hadir / Target) x 100%. 2. Kenaikan Pengetahuan = Rata2 Post-Test - Pre-Test. 3. 100% ibu hamil terdeteksi risiko (anemia/KEK/preeklampsia) wajib tercatat tindak lanjut kunjungan rumah/rujukannya.',
        buktiD: [
            { text: 'Undangan, jadwal kesepakatan & bukti sosialisasi Kelas Ibu Hamil (sesuai KAK)', checked: true },
            { text: 'Daftar hadir peserta ibu hamil, kader & fasilitator Pertemuan I–IV', checked: true },
            { text: 'Notulensi kegiatan, rekap hasil Pre-Test & Post-Test pengetahuan', checked: true },
            { text: 'Rekap hasil pemeriksaan TD/LiLA, pemasangan stiker P4K & pemanfaatan Buku KIA', checked: true },
            { text: 'Evaluasi ketepatan 4+1 Dimensi, Keterlibatan LP/LS, dokumentasi foto & SPJ BOK', checked: true }
        ],
        ringkasan: {
            dasar: 'Dilaksanakan berdasar RPK Juni ' + yr + ', KAK No. 400.7/012/430.9.3.15/' + yr + ', PMK 21/2021, PMK 19/2024 (ILP) & KMK 165/2023 Kriteria 2.6.3 (mendukung PPN Stunting 4.1.1 & AKI/AKB 4.2.1).',
            pelaksanaan: 'Terlaksana 4 pertemuan (4, 11, 18 & 25 Juni ' + yr + ') di Balai Desa Jambesari oleh Bidan Desa, Nutrisionis & Promkes bersama 2 Kader Posyandu, TP PKK & Pemerintah Desa.',
            sasaran: 'Target 15 ibu hamil; rata-rata hadir 14 orang/sesi (93,3%). Evaluasi 4+1 dimensi menunjukkan metode, tempat & SDM tepat, namun jam pagi membatasi kehadiran suami (diusulkan sesi khusus Suami Siaga sore/akhir pekan).',
            hasil: '4/4 pertemuan terlaksana (100%); 13/14 peserta (92,9%) lulus Post-Test >= 80 (rata-rata naik +23,9 poin dari 62,5 ke 86,4); 100% terpasang stiker P4K; 3 bumil Risti (2 anemia ringan, 1 KEK) langsung ditangani.',
            kendala: '1 bumil absen Pertemuan III–IV karena kerja musiman luar desa; partisipasi suami hanya 20% karena jam kerja pertanian pagi; 1 bumil KEK butuh dukungan PMT pangan lokal berkelanjutan.',
            rtl: 'Kunjungan rumah edukasi personal telah terlaksana 27 Juni bagi 1 bumil absen; PMT lokal 90 hari & kartu pantau TTD aktif bagi 3 bumil Risti; revisi jadwal sesi P4K/Suami Siaga pada angkatan desa berikutnya.',
            biaya: 'Total realisasi Rp 2.090.000 dari pagu Rp 2.150.000 (serapan 97,2%, sisa Rp 60.000) bersumber dari Dana BOK Tahun Anggaran ' + yr + '.'
        },
        sections: [
            {
                judul: 'PENDAHULUAN',
                intro: 'Kelas Ibu Hamil merupakan sarana belajar tatap muka berkelompok untuk meningkatkan pemahaman ibu dan keluarga tentang kehamilan sehat, gizi 1.000 HPK, persiapan persalinan aman (P4K), perawatan nifas/BBL, serta deteksi dini komplikasi. Laporan ini menyajikan pertanggungjawaban utuh pelaksanaan kegiatan sebagai bukti dokumen (Kode D) pemenuhan Standar Akreditasi Puskesmas KMK HK.01.07/MENKES/165/2023 Bab II Kriteria 2.6.3 sekaligus mendukung Bab IV (Stunting & AKI/AKB).',
                orientation: 'portrait', role: 'normal', tables: [],
                subs: [
                    { judul: 'Landasan Regulasi dan Dasar Pelaksanaan', isi: '1. Undang-Undang Nomor 17 Tahun 2023 tentang Kesehatan dan PP Nomor 28 Tahun 2024.\n2. Peraturan Menteri Kesehatan Nomor 21 Tahun 2021 tentang Pelayanan Kesehatan Masa Sebelum Hamil, Hamil, Persalinan dan Sesudah Melahirkan.\n3. Peraturan Menteri Kesehatan Nomor 6 Tahun 2024 (SPM) dan Nomor 19 Tahun 2024 tentang Penyelenggaraan Puskesmas (ILP).\n4. Keputusan Menteri Kesehatan Nomor HK.01.07/MENKES/165/2023 tentang Standar Akreditasi Puskesmas (Bab II Kriteria 2.6.3).\n5. RPK Bulanan Juni ' + yr + ' dan KAK Nomor 400.7/012/430.9.3.15/' + yr + '.', orientation: 'inherit', tables: [] },
                    { judul: 'Gambaran Standar Ideal Pelaksanaan', isi: 'Sesuai Pedoman Pelaksanaan Kelas Ibu Hamil Kemenkes dan Pokok Pikiran KMK 165/2023, satu angkatan wajib dilaksanakan 4 kali pertemuan berurutan dengan maksimal 10–15 peserta per kelas, menggunakan Buku KIA dan Lembar Balik, didahului pemeriksaan TTV/LiLA serta Pre-Test, menyertakan praktik demo menu gizi & senam hamil aman, pengisian stiker P4K melibatkan keluarga, diakhiri Post-Test, serta tindak lanjut langsung bagi ibu hamil risiko tinggi.', orientation: 'inherit', tables: [] },
                    { judul: 'Tujuan Pelaporan', isi: '1. Membandingkan realisasi pelaksanaan 4 pertemuan terhadap standar ideal & indikator KAK.\n2. Mengevaluasi ketepatan metode, sasaran, waktu, tempat, SDM serta keterlibatan lintas program & lintas sektor.\n3. Mendokumentasikan realisasi anggaran BOK, akar masalah, RTL & realisasi tindak lanjut (PDCA/PDSA).', orientation: 'inherit', tables: [] }
                ]
            },
            {
                judul: 'PELAKSANAAN KEGIATAN DAN REKAPITULASI DATA UTAMA',
                intro: 'Keempat pertemuan dilaksanakan berurutan di Balai Desa Jambesari dengan pendekatan diskusi dua arah, studi kasus Buku KIA, demonstrasi menu protein hewani lokal, dan praktik senam ibu hamil terpandu. Rekapitulasi data operasional tersaji pada dua tabel berikut:',
                orientation: 'landscape', role: 'normal',
                tables: [
                    {
                        judul: 'Tabel 1. Rekapitulasi Pelaksanaan, Kehadiran, Pre-Post Test & Skrining Risiko Kelas Ibu Hamil',
                        cols: ['No', 'Pertemuan & Tanggal', 'Materi & Praktik', 'Hadir / Target', 'Skor Pre -> Post', 'Temuan Risiko (KEK/Anemia/TD)', 'Tindak Lanjut Langsung'],
                        rows: [
                            ['1', 'Pertemuan I (4 Juni ' + yr + ')', 'Pre-Test, Perubahan Kehamilan, Tanda Bahaya & Gizi', '15 / 15 (100%)', 'Pre: 62,5', '2 Bumil Hb <11 g/dL, 1 Bumil KEK (LiLA 22,5 cm)', 'Konseling gizi, TTD terpantau & jadwal PMT lokal'],
                            ['2', 'Pertemuan II (11 Juni ' + yr + ')', 'Persalinan Aman, Stiker P4K & Demo Menu Gizi', '14 / 15 (93,3%)', 'P4K: 14/14', 'Seluruh TD normal (<130/80 mmHg)', 'Pengisian amanat persalinan & calon donor darah'],
                            ['3', 'Pertemuan III (18 Juni ' + yr + ')', 'Nifas, IMD/ASI Eksklusif, KB & Tanda Bahaya BBL', '13 / 15 (86,7%)', 'Diskusi aktif', '1 Bumil kerja luar desa, 1 izin kontrol RS', 'Penjadwalan kunjungan rumah bersama Kader'],
                            ['4', 'Pertemuan IV (25 Juni ' + yr + ')', 'Pencegahan PM, Senam Hamil & Post-Test', '14 / 15 (93,3%)', 'Post: 86,4 (+23,9)', '13/14 (92,9%) mencapai skor >= 80', 'Penyerahan Buku KIA & jadwal kontrol ANC K6']
                        ]
                    },
                    {
                        judul: 'Tabel 2. Pemantauan Tindak Lanjut Ibu Hamil Risiko Tinggi Teridentifikasi pada Kelas Ibu Hamil',
                        cols: ['No', 'Kode Bumil (Anonim)', 'Usia Kehamilan', 'Faktor Risiko Ditemukan', 'Intervensi Medis/Gizi', 'Rencana Persalinan (P4K)', 'Status Pemantauan'],
                        rows: [
                            ['1', 'Ny. S (24 Thn)', '24 Minggu', 'Anemia Ringan (Hb 10,4 g/dL)', 'TTD 2x1, edukasi diet zat besi, cek Hb ulang 1 bln', 'Puskesmas PONED (BPJS aktif)', 'Terkontrol & patuh TTD'],
                            ['2', 'Ny. R (29 Thn)', '28 Minggu', 'Anemia Ringan (Hb 10,6 g/dL)', 'TTD 2x1 + konseling gizi & ANC dokter USG', 'Puskesmas PONED (BPJS aktif)', 'Terkontrol & patuh TTD'],
                            ['3', 'Ny. M (22 Thn)', '20 Minggu', 'KEK (LiLA 22,5 cm)', 'PMT pangan lokal 90 hari + konseling protein hewani', 'Puskesmas PONED (calon donor siap)', 'PMT berjalan (BB naik +0,8 kg)']
                        ]
                    }
                ],
                subs: []
            },
            {
                judul: 'HASIL DAN CAPAIAN INDIKATOR KEGIATAN (TARGET VS REALISASI)',
                intro: 'Seluruh 5 indikator keberhasilan kegiatan dibandingkan secara kuantitatif terhadap target KAK sebagai berikut:',
                orientation: 'landscape', role: 'capaian', tables: [], subs: []
            },
            {
                judul: 'EVALUASI KETEPATAN PELAKSANAAN (4+1 DIMENSI) DAN KETERLIBATAN LP/LS',
                intro: 'Evaluasi dilakukan terhadap ketepatan metode, sasaran, waktu, tempat, dan pelaksana (4+1 dimensi) untuk mengidentifikasi kebutuhan penyesuaian pada siklus berikutnya, serta evaluasi dukungan dan hambatan keterlibatan Lintas Program (LP) dan Lintas Sektor (LS):',
                orientation: 'landscape', role: 'eval4d', tables: [], subs: []
            },
            {
                judul: 'HASIL PERHITUNGAN INSTRUMEN TEKNIS BIDANG (SMART TOOL)',
                intro: 'Ringkasan analisis indikator UKM Esensial Kesehatan Keluarga (Smart Tool T20_UKM_ESENSIAL_PENG) sebagai penguatan bukti ketercapaian program:',
                orientation: 'landscape', role: 'smarttool', tables: [], subs: []
            },
            {
                judul: 'REALISASI ANGGARAN DAN PERTANGGUNGJAWABAN BIAYA',
                intro: 'Penggunaan dana BOK Tahun Anggaran ' + yr + ' dibandingkan terhadap pagu RAB KAK dengan seluruh bukti SPJ terverifikasi Bendahara BOK:',
                orientation: 'landscape', role: 'biaya', tables: [], subs: []
            },
            {
                judul: 'ANALISIS KENDALA, AKAR MASALAH, RTL DAN TINDAK LANJUT (PDCA/PDSA)',
                intro: 'Seluruh kendala lapangan dari Bab II–IV dianalisis akar penyebabnya menggunakan pendekatan 5 Whys dan dirumuskan rencana serta realisasi tindak lanjutnya secara tertutup (closed-loop):',
                orientation: 'landscape', role: 'rtl', tables: [], subs: []
            },
            {
                judul: 'PENUTUP',
                intro: 'Kegiatan Kelas Ibu Hamil Terpadu Desa Jambesari Tahun ' + yr + ' telah terlaksana sesuai standar KMK 165/2023 Kriteria 2.6.3 dan Juknis ILP dengan capaian indikator rata-rata melampaui target serta serapan anggaran akuntabel (97,2%). Rekomendasi modifikasi jadwal sesi Suami Siaga dan pendampingan 3 ibu hamil risiko tinggi diusulkan masuk pembahasan Lokakarya Mini Bulanan Puskesmas dan koordinasi bersama Pemerintah Desa Jambesari.',
                orientation: 'portrait', role: 'normal', tables: [], subs: []
            }
        ],
        capaianModule: {
            enabled: true, orientation: 'landscape',
            judul: 'Tabel 3. Capaian Indikator Keberhasilan Kegiatan (Target KAK vs Realisasi)',
            rows: [
                { indikator: 'Pelaksanaan 4 Sesi Pertemuan Berurutan Sesuai KAK', satuan: 'Sesi', target: 4, realisasi: 4, modeBanding: 'gte', keterangan: '100% terlaksana tepat jadwal di Balai Desa' },
                { indikator: 'Rata-Rata Tingkat Kehadiran Ibu Hamil (Target >= 90%)', satuan: '%', target: 90, realisasi: 93.3, modeBanding: 'gte', keterangan: 'Rata-rata 14 dari 15 sasaran hadir per sesi' },
                { indikator: 'Peserta Mengalami Peningkatan Pengetahuan (Post-Test >= 80)', satuan: '%', target: 85, realisasi: 92.9, modeBanding: 'gte', keterangan: '13 dari 14 peserta lulus (rata-rata naik +23,9 poin)' },
                { indikator: 'Kepemilikan Stiker P4K & Rencana Persalinan Fasyankes', satuan: '%', target: 100, realisasi: 100, modeBanding: 'gte', keterangan: 'Seluruh 15 bumil memiliki amanat persalinan lengkap' },
                { indikator: 'Tindak Lanjut Ibu Hamil Risiko Tinggi (Anemia/KEK)', satuan: '%', target: 100, realisasi: 100, modeBanding: 'gte', keterangan: '3 bumil Risti telah menerima TTD, PMT lokal & pantauan' }
            ]
        },
        eval4DModule: {
            enabled: true, orientation: 'landscape',
            judul: 'Tabel 4.1 Evaluasi Ketepatan Metode, Sasaran, Waktu, Tempat & Pelaksana serta Usulan Perubahan',
            rows: buildDefaultEval4DRows({
                metodeRencana: 'Tatap muka kelompok, Lembar Balik, demo menu gizi, senam hamil & Pre/Post-Test',
                metodeRealisasi: 'Seluruh 4 metode terlaksana penuh; sesi demo menu & senam sangat diminati',
                metodeKendala: '2 peserta kesulitan membaca tulisan kecil pada leaflet materi',
                metodeUbah: 'Pertahankan praktik; lengkapi infografis gambar besar & ringkasan audio/video di grup WA',
                sasaranRencana: '15 ibu hamil Desa Jambesari + pendamping keluarga (suami)',
                sasaranRealisasi: 'Rata-rata 14 bumil hadir (93,3%), namun kehadiran suami hanya 3 orang (20%)',
                sasaranKendala: 'Suami bekerja di sawah/ladang pada pagi hari',
                sasaranUbah: 'Jadwalkan 1 sesi khusus P4K/Suami Siaga pada sore hari atau akhir pekan',
                waktuRencana: 'Setiap Kamis minggu I–IV Juni pukul 08.30–11.30 WIB',
                waktuRealisasi: '4 pertemuan tepat tanggal & jam tanpa pergeseran',
                waktuKendala: 'Jam 08.30–11.30 bentrok dengan jam kerja suami/keluarga',
                waktuUbah: 'Pertahankan pagi untuk sesi I–III; geser sesi II (P4K) ke sore/Sabtu pada angkatan berikutnya',
                tempatRencana: 'Balai Desa Jambesari (teduh, luas & mudah dijangkau)',
                tempatRealisasi: 'Balai Desa bersih, matras senam tersedia, ventilasi baik',
                tempatKendala: '2 bumil dusun terpencil menempuh jarak 2,5 km',
                tempatUbah: 'Koordinasikan transportasi kader/ambulan desa bila hujan atau dusun jauh',
                sdmRencana: '3 petugas Puskesmas (Bidan, Gizi, Promkes) + 2 Kader',
                sdmRealisasi: '100% tim hadir lengkap bersama alat TD, LiLA & bahan demo',
                sdmKendala: 'Pengisian kohort & laporan manual memakan waktu pasca sesi',
                sdmUbah: 'Gunakan formulir rekap digital langsung saat kegiatan berlangsung'
            })
        },
        evalLpLsModule: {
            enabled: true, orientation: 'landscape',
            judul: 'Tabel 4.2 Evaluasi Keterlibatan, Dukungan, Hambatan, Masukan & RTL Lintas Program dan Lintas Sektor',
            rows: [
                { unsur: 'Lintas Program: Nutrisionis & Promkes', jenis: 'LP', peranRencana: 'Fasilitasi demo gizi seimbang, skrining LiLA & media KIE', dukunganNyata: 'Hadir penuh 4 sesi, menyediakan resep pangan lokal & PMT KEK', hambatan: 'Jadwal bersamaan dengan Posyandu desa lain di minggu ke-2', masukan: 'Sinkronkan kalender desa pada Lokmin Bulanan H-14', rtlTl: 'Telah disinkronkan pada jadwal RPK Bulan Juli' },
                { unsur: 'Lintas Program: Laboratorium & Dokter Klaster 2', jenis: 'LP', peranRencana: 'Pemeriksaan Hb/Triple Eliminasi & USG ANC rujukan bumil Risti', dukunganNyata: 'Melayani rujukan cepat 3 bumil anemia/KEK tanpa antre panjang', hambatan: 'Sebagian bumil belum membawa sampel urin saat kunjungan', masukan: 'Berikan edukasi persiapan pemeriksaan lab sebelum rujukan', rtlTl: 'Sudah dibuat pengingat ceklis persiapan ANC di grup WA' },
                { unsur: 'Lintas Sektor: Pemerintah Desa & TP PKK Jambesari', jenis: 'LS', peranRencana: 'Penyediaan Balai Desa, mobilisasi sasaran & dukungan PMT desa', dukunganNyata: 'Memfasilitasi tempat, sound system & alokasi PMT lokal bumil KEK', hambatan: 'Koordinasi undangan ke suami belum tersampaikan resmi dari RT/RW', masukan: 'Libatkan Ketua RT/RW & Kepala Dusun dalam undangan sesi P4K', rtlTl: 'Disepakati surat undangan resmi desa untuk sesi Suami Siaga' },
                { unsur: 'Lintas Sektor: Kader Posyandu Desa Jambesari (2 Org)', jenis: 'LS', peranRencana: 'Pendataan, pengingat kehadiran & pendampingan kunjungan rumah', dukunganNyata: 'Aktif menjemput sasaran & mendampingi kunjungan rumah 1 bumil absen', hambatan: '1 peserta bekerja di luar desa saat hari pelaksanaan', masukan: 'Minta jadwal kelas diumumkan di pengajian ibu-ibu desa', rtlTl: 'Kunjungan rumah terlaksana 27 Juni; sosialisasi via majelis taklim dijadwalkan' }
            ]
        },
        smartToolModule: {
            enabled: true, orientation: 'landscape',
            toolId: 'T20_UKM_ESENSIAL_PENG',
            title: 'Tabel 5. Hasil Kalkulasi Instrumen Indikator UKM Esensial Kesehatan Keluarga (T20)',
            summary: 'Rata-rata capaian indikator kesehatan ibu & balita Desa Jambesari mencapai 95,4% (Memenuhi Target); 100% ibu hamil berisiko teridentifikasi telah masuk kohort pemantauan aktif.',
            cols: ['No', 'Indikator Kesehatan Keluarga', 'Numerator', 'Denominator', 'Capaian (%)', 'Target (%)', 'Status'],
            rows: [
                ['1', 'Kehadiran Rata-Rata Peserta Kelas Ibu Hamil', '14', '15', '93,3%', '>= 90%', 'Tercapai'],
                ['2', 'Peserta Lulus Post-Test Pengetahuan (>= 80)', '13', '14', '92,9%', '>= 85%', 'Tercapai'],
                ['3', 'Kepemilikan Stiker P4K & Amanat Persalinan', '15', '15', '100,0%', '100%', 'Tercapai'],
                ['4', 'Tindak Lanjut Ibu Hamil Risiko Tinggi (Anemia/KEK)', '3', '3', '100,0%', '100%', 'Tercapai']
            ]
        },
        biayaModule: {
            enabled: true, orientation: 'landscape',
            judul: 'Tabel 6. Realisasi Anggaran & Serapan Biaya Kegiatan Kelas Ibu Hamil (Dana BOK)',
            catatan: 'Seluruh bukti pengeluaran asli (kuitansi, daftar penerimaan transport, daftar hadir konsumsi & foto) telah diverifikasi Bendahara BOK.',
            rows: [
                { uraian: 'Konsumsi Snack Peserta Ibu Hamil, Kader & Petugas (4 Pertemuan)', sumberDana: 'BOK', pagu: 1200000, realisasi: 1140000, keterangan: 'Realisasi 76 kotak x Rp 15.000 (sesuai daftar hadir)' },
                { uraian: 'Transport Petugas Fasilitator (3 Petugas x 4 Pertemuan)', sumberDana: 'BOK', pagu: 600000, realisasi: 600000, keterangan: '12 OH x Rp 50.000 sesuai SPPD & surat tugas' },
                { uraian: 'Penggandaan Materi, Pre/Post-Test & Stiker P4K', sumberDana: 'BOK', pagu: 150000, realisasi: 150000, keterangan: '15 paket lengkap (nota fotokopi terlampir)' },
                { uraian: 'Bahan Demonstrasi Menu Gizi Seimbang Ibu Hamil (4 Sesi)', sumberDana: 'BOK', pagu: 200000, realisasi: 200000, keterangan: '4 paket bahan protein hewani lokal' }
            ]
        },
        rtlModule: {
            enabled: true, orientation: 'landscape',
            judul: 'Tabel 7. Matriks Closed-Loop: Analisis Kendala, Akar Masalah (5 Whys), RTL & Realisasi Tindak Lanjut',
            rows: [
                { masalah: '1 ibu hamil tidak hadir pada Pertemuan III & IV', akarMasalah: 'Sasaran bekerja musiman luar desa saat hari Kamis pagi', rtl: 'Kunjungan rumah edukasi personal materi nifas/BBL & pemeriksaan ANC', realisasiTL: 'Kunjungan rumah telah dilaksanakan pada 27 Juni ' + yr + ' bersama Kader', pj: 'Bidan Desa Jambesari', targetWaktu: '28 Juni ' + yr, evaluasiTL: 'Tuntas — Ibu memahami tanda bahaya nifas & BBL' },
                { masalah: 'Ditemukan 2 bumil anemia ringan & 1 bumil KEK (LiLA 22,5 cm)', akarMasalah: 'Asupan protein hewani kurang & kepatuhan minum TTD belum teratur', rtl: 'Pemberian PMT pangan lokal 90 hari, kartu kontrol TTD & cek Hb ulang 1 bln', realisasiTL: 'PMT lokal Dana Desa & pemantauan TTD aktif berjalan sejak 12 Juni ' + yr, pj: 'Nutrisionis & Bidan Desa', targetWaktu: 'Jul – Sep ' + yr, evaluasiTL: 'Berjalan efektif — BB bumil KEK naik +0,8 kg' },
                { masalah: 'Kehadiran suami pada diskusi P4K rendah (20%)', akarMasalah: 'Jam pelaksanaan 08.30 WIB bentrok dengan jam kerja pertanian', rtl: 'Modifikasi jadwal Sesi II (P4K/Suami Siaga) ke sore/akhir pekan pada angkatan berikutnya + undangan resmi RT/RW', realisasiTL: 'Usulan perubahan metode/jadwal diajukan pada Lokmin Bulanan Juli ' + yr, pj: 'PJ Klaster 2 & Kades', targetWaktu: 'Juli ' + yr, evaluasiTL: 'Masuk revisi RPK Juli ' + yr }
            ]
        },
        fotoModule: { enabled: true, orientation: 'portrait', cols: '2', judul: 'DOKUMENTASI FOTO PELAKSANAAN KELAS IBU HAMIL DESA JAMBESARI', items: [] },
        lampiranOptions: { notulensi: true, daftar_hadir: true, umpan_balik: true, smart_tool: true },
        lampirans: [
            createTaggedLampiran('notulensi', metaInfo),
            createTaggedLampiran('daftar_hadir', metaInfo),
            createTaggedLampiran('umpan_balik', metaInfo),
            createTaggedLampiran('smart_tool', metaInfo)
        ]
    };
}

function buildPresetLapKegLokminLS() {
    var yr = getDefaultYear();
    var metaInfo = {
        judul: 'PELAKSANAAN LOKAKARYA MINI (LOKMIN) TRIWULANAN LINTAS SEKTOR TRIWULAN II TAHUN ' + yr,
        periodePelaksanaan: 'Rabu, 17 Juni ' + yr + ' (09.00 – 12.30 WIB)',
        lokasi: 'Pendopo Kecamatan Jambesari Darussholah',
        namaPenyusun: 'Anwar Hidayat, Amd.Kep'
    };
    return {
        catalogId: 'LAP-021',
        judul: metaInfo.judul,
        subjudul: 'Klaster 1 Manajemen — Harmonisasi Dukungan Lintas Sektor (SPM, PPN, ILP & CKG)',
        noAcuan: '400.7/018/430.9.3.15/' + yr,
        kodeEP: 'Bab I — Standar 1.6, Kriteria 1.6.2 (EP a, b, c) • Pendukung Bab II (2.3.1, 2.5.2) & Bab IV',
        kodeRDOWS: 'D, W',
        periodePelaksanaan: metaInfo.periodePelaksanaan,
        lokasi: metaInfo.lokasi,
        klaster: 'Klaster 1 Manajemen',
        sumberDana: 'BOK UPTD Puskesmas Jambesari',
        penyusun: 'Tim Manajemen & Sekretariat Lokmin Puskesmas',
        jabatanPenyusun: 'Kasubbag TU / PJ Klaster 1',
        alurTanggungJawab: 'Sekretariat Lokmin -> Verifikasi Kasubbag TU -> Pengesahan Kepala Puskesmas & Mengetahui Camat -> Distribusi ke 9 Kepala Desa, KUA, Dikbud & Tembusan Dinkes.',
        caraIsiHitung: '1. % Kehadiran LS = (Undangan LS Hadir / Total Undangan) x 100%. 2. % Realisasi Komitmen TW Lalu = (Komitmen Tuntas / Total Komitmen Lalu) x 100%.',
        buktiD: [
            { text: 'Undangan resmi Lokmin Triwulanan Lintas Sektor', checked: true },
            { text: 'Daftar hadir 42 peserta lintas sektor & lintas program', checked: true },
            { text: 'Notulensi pembahasan masalah wilayah (CKG, Stunting, TB, STBM) & evaluasi TW I', checked: true },
            { text: 'Lembar kesepakatan dukungan konkret lintas sektor TW III bertandatangan', checked: true },
            { text: 'Dokumentasi foto pelaksanaan & SPJ dana BOK', checked: true }
        ],
        ringkasan: {
            dasar: 'Dilaksanakan berdasar PMK 44/2016, PMK 19/2024 (ILP), RPK Triwulan II ' + yr + ' & KMK 165/2023 Kriteria 1.6.2.',
            pelaksanaan: 'Terlaksana 17 Juni ' + yr + ' di Pendopo Kecamatan dipimpin Camat bersama Kepala Puskesmas dihadiri 9 Kades, TP PKK, Korwil Dikbud, KUA, Danramil, Kapolsek & PJ Klaster.',
            sasaran: 'Hadir 42 dari 45 undangan (93,3%) mewakili 100% desa & sektor kunci kecamatan.',
            hasil: '85,7% (6/7) komitmen TW I terlaksana; disepakati 5 dukungan konkret TW III (mobilisasi CKG desa, PMT Dana Desa, TTD sekolah, skrining Catin H-14 KUA, & IK TBC).',
            kendala: 'Cakupan CKG usia dewasa di 3 desa masih <55%; 2 desa mewakilkan kehadiran kepada staf non-pengambil keputusan.',
            rtl: 'Surat Edaran Camat tentang gerakan CKG desa diterbitkan 22 Juni; advokasi langsung ke 2 Kades & rapat teknis alur Catin bersama KUA.',
            biaya: 'Realisasi Rp 2.250.000 dari pagu Rp 2.400.000 (serapan 93,8%) Dana BOK.'
        },
        sections: [
            { judul: 'PENDAHULUAN', intro: 'Lokakarya Mini (Lokmin) Triwulanan Lintas Sektor merupakan forum koordinasi strategis tingkat kecamatan untuk menyelaraskan dukungan pembangunan berwawasan kesehatan sesuai PMK 44/2016 dan KMK 165/2023 Kriteria 1.6.2.', orientation: 'portrait', role: 'normal', tables: [], subs: [] },
            {
                judul: 'PELAKSANAAN DAN KESEPAKATAN DUKUNGAN LINTAS SEKTOR',
                intro: 'Rapat mengevaluasi komitmen Triwulan I dan menyepakati 5 dukungan konkret Triwulan III berbasis peta capaian per desa:',
                orientation: 'landscape', role: 'normal',
                tables: [{
                    judul: 'Tabel 1. Evaluasi Komitmen Lalu, Masalah Wilayah & Kesepakatan Dukungan Lintas Sektor TW III',
                    cols: ['No', 'Unsur Lintas Sektor', 'Permasalahan Wilayah', 'Dukungan Konkret Disepakati (3 Bln)', 'PJ Sektor', 'Target Waktu', 'Status TW I'],
                    rows: [
                        ['1', 'Camat & 9 Kepala Desa', 'Cakupan CKG dewasa di 3 desa < 55%', 'SE Camat & mobilisasi warga via RT/RW saat Posyandu Siklus Hidup', 'Camat & 9 Kades', 'Jul–Sep ' + yr, 'Prioritas Baru'],
                        ['2', 'Kepala Desa & TP PKK', '18 balita weight faltering & 6 bumil KEK', 'Sinergi anggaran PMT lokal Dana Desa & kader pendamping', 'Kades & PKK', 'Jul–Sep ' + yr, 'Tercapai (85%)'],
                        ['3', 'Korwil Dikbud & 12 Sekolah', 'Kepatuhan TTD rematri di 4 sekolah < 75%', 'Hari minum TTD serentak tiap Jumat diawasi Guru UKS', 'Korwil & Kepsek', 'Agt–Sep ' + yr, 'Tercapai (8/12)'],
                        ['4', 'KUA Kecamatan', 'Catin datang skrining mendadak < H-3 akad', 'Syarat surat keterangan skrining Catin H-14 sebelum berkas lengkap', 'Kepala KUA', 'Mulai Juli ' + yr, 'Dalam Perbaikan'],
                        ['5', 'Kader & Babinsa/Bhabinkamtibmas', 'Penemuan terduga TB baru 68%', 'Dukungan investigasi kontak serumah & edukasi bebas stigma', 'PJ Klaster 4 & Desa', 'Jul–Sep ' + yr, 'Berjalan (70%)']
                    ]
                }],
                subs: []
            },
            { judul: 'CAPAIAN INDIKATOR PELAKSANAAN LOKMIN', intro: 'Rekapitulasi target vs realisasi pelaksanaan Lokmin Triwulan II:', orientation: 'landscape', role: 'capaian', tables: [], subs: [] },
            { judul: 'EVALUASI KETEPATAN (4+1 DIMENSI) DAN KETERLIBATAN LP/LS', intro: 'Evaluasi efektivitas forum Lokmin serta dukungan dan hambatan unsur LP/LS:', orientation: 'landscape', role: 'eval4d', tables: [], subs: [] },
            { judul: 'HASIL ANALISIS INSTRUMEN TEKNIS (SMART TOOL T17)', intro: 'Rekap evaluasi realisasi kesepakatan Lokmin (T17_PKP_AUDIT_RTM_TPCB):', orientation: 'landscape', role: 'smarttool', tables: [], subs: [] },
            { judul: 'REALISASI ANGGARAN KEGIATAN', intro: 'Pertanggungjawaban biaya Lokmin Lintas Sektor Triwulan II (Dana BOK):', orientation: 'landscape', role: 'biaya', tables: [], subs: [] },
            { judul: 'ANALISIS HAMBATAN, RTL DAN TINDAK LANJUT (PDCA)', intro: 'Tindak lanjut atas hambatan koordinasi lintas sektor:', orientation: 'landscape', role: 'rtl', tables: [], subs: [] },
            { judul: 'PENUTUP', intro: 'Seluruh 5 komitmen lintas sektor yang disepakati menjadi acuan pelaksanaan Triwulan III dan akan dievaluasi kembali pada Lokmin Triwulan III Tahun ' + yr + '.', orientation: 'portrait', role: 'normal', tables: [], subs: [] }
        ],
        capaianModule: {
            enabled: true, orientation: 'landscape',
            judul: 'Tabel 2. Capaian Indikator Pelaksanaan Lokmin Lintas Sektor Triwulan II',
            rows: [
                { indikator: 'Tingkat Kehadiran Undangan LP & LS', satuan: '%', target: 90, realisasi: 93.3, modeBanding: 'gte', keterangan: '42 dari 45 undangan hadir' },
                { indikator: 'Realisasi Tindak Lanjut Kesepakatan Lokmin TW I', satuan: '%', target: 85, realisasi: 85.7, modeBanding: 'gte', keterangan: '6 dari 7 poin tuntas' },
                { indikator: 'Keterwakilan Desa Wilayah Kerja (9 Desa)', satuan: 'Desa', target: 9, realisasi: 9, modeBanding: 'gte', keterangan: '100% desa hadir' }
            ]
        },
        eval4DModule: { enabled: true, orientation: 'landscape', judul: 'Tabel 4.1 Evaluasi Ketepatan 4+1 Dimensi Pelaksanaan Lokmin LS', rows: buildDefaultEval4DRows({ metodeRencana: 'Paparan peta kinerja per desa & penandatanganan kesepakatan', metodeRealisasi: 'Diskusi hidup karena data disajikan per desa', sasaranKendala: '2 Kades diwakili staf kasi kesra', sasaranUbah: 'Konfirmasi kehadiran Kades langsung oleh Camat H-5' }) },
        evalLpLsModule: {
            enabled: true, orientation: 'landscape',
            judul: 'Tabel 4.2 Evaluasi Dukungan, Hambatan & Masukan Lintas Program dan Lintas Sektor',
            rows: [
                { unsur: 'Kecamatan Jambesari Darussholah (Camat)', jenis: 'LS', peranRencana: 'Memimpin forum & menerbitkan surat penguatan ke desa', dukunganNyata: 'Memimpin penuh rapat & menerbitkan SE Gerakan CKG Desa', hambatan: 'Jadwal kecamatan padat menjelang Musrenbang', masukan: 'Jadwal Lokmin TW III ditetapkan sejak akhir rapat', rtlTl: 'Tanggal Lokmin TW III disepakati 16 September ' + yr },
                { unsur: '9 Pemerintah Desa & KUA Kecamatan', jenis: 'LS', peranRencana: 'Komitmen PMT Dana Desa, mobilisasi CKG & skrining Catin', dukunganNyata: '7 Kades hadir langsung & KUA sepakat alur H-14 Catin', hambatan: '2 Kades berhalangan hadir', masukan: 'Minta laporan ringkas by-desa dikirim H-3 sebelum rapat', rtlTl: 'Advokasi langsung ke 2 Kades selesai 24 Juni ' + yr }
            ]
        },
        smartToolModule: { enabled: true, orientation: 'landscape', toolId: 'T17_PKP_AUDIT_RTM_TPCB', title: 'Tabel 5. Evaluasi Realisasi Kesepakatan Lokmin & Progres Lintas Sektor (T17)', summary: 'Realisasi komitmen lintas sektor TW I mencapai 85,7% (6 dari 7 kesepakatan tuntas).', cols: ['No', 'Aspek Evaluasi', 'Target', 'Realisasi', 'Capaian (%)', 'Status'], rows: [['1', 'Kesepakatan Lokmin TW I Tuntas', '7', '6', '85,7%', 'Tercapai'], ['2', 'Keterwakilan Sektor Kunci Kecamatan', '9', '9', '100,0%', 'Tercapai']] },
        biayaModule: { enabled: true, orientation: 'landscape', judul: 'Tabel 6. Realisasi Anggaran Lokmin Lintas Sektor TW II', catatan: 'SPJ lengkap terverifikasi Bendahara BOK.', rows: [{ uraian: 'Konsumsi Snack & Makan Siang Peserta (45 Org)', sumberDana: 'BOK', pagu: 2250000, realisasi: 2100000, keterangan: '42 peserta hadir x Rp 50.000' }, { uraian: 'Penggandaan Bahan Paparan & Lembar Kesepakatan', sumberDana: 'BOK', pagu: 150000, realisasi: 150000, keterangan: 'Nota fotokopi & ATK terlampir' }] },
        rtlModule: { enabled: true, orientation: 'landscape', judul: 'Tabel 7. Matriks Analisis Masalah, RTL & Realisasi Tindak Lanjut Lokmin LS', rows: [{ masalah: 'Partisipasi CKG usia dewasa di 3 desa masih < 55%', akarMasalah: 'Belum ada surat penggerak desa & warga bekerja pagi', rtl: 'Terbitkan SE Camat & jadwal CKG jemput bola akhir pekan', realisasiTL: 'SE Camat diterbitkan 22 Juni & jadwal jemput bola disusun', pj: 'PJ CKG & 3 Kades', targetWaktu: 'Juli ' + yr, evaluasiTL: 'Siap eksekusi Juli ' + yr }] },
        fotoModule: { enabled: true, orientation: 'portrait', cols: '2', judul: 'DOKUMENTASI FOTO LOKAKARYA MINI LINTAS SEKTOR TRIWULAN II', items: [] },
        lampiranOptions: { notulensi: true, daftar_hadir: true, umpan_balik: true, smart_tool: true },
        lampirans: [createTaggedLampiran('notulensi', metaInfo), createTaggedLampiran('daftar_hadir', metaInfo), createTaggedLampiran('umpan_balik', metaInfo), createTaggedLampiran('smart_tool', metaInfo)]
    };
}

function buildPresetLapProgCKG() {
    var yr = getDefaultYear();
    var metaInfo = {
        judul: 'PROGRAM CEK KESEHATAN GRATIS (CKG — PENGGANTI PIS-PK) & INTERVENSI LANJUT WILAYAH SEMESTER I TAHUN ' + yr,
        periodePelaksanaan: 'Januari s.d. Juni ' + yr + ' (Semester I)',
        lokasi: 'UPTD Puskesmas Jambesari, 9 Pustu, 12 Sekolah & 45 Posyandu Siklus Hidup',
        namaPenyusun: 'Anwar Hidayat, Amd.Kep'
    };
    return {
        catalogId: 'LAP-030',
        judul: metaInfo.judul,
        subjudul: 'Klaster 3 & Lintas Klaster ILP — Transformasi Standar 2.5 (PIS-PK Dihapus, Digantikan CKG)',
        noAcuan: '400.7/005/430.9.3.15/' + yr,
        kodeEP: 'Bab II — Standar 2.5, Kriteria 2.5.1–2.5.2 (Transformasi CKG Pengganti PIS-PK)',
        kodeRDOWS: 'D, W',
        periodePelaksanaan: metaInfo.periodePelaksanaan,
        lokasi: metaInfo.lokasi,
        klaster: 'Klaster 3 & Lintas Klaster ILP (Klaster 2, 3, 4 & Lab)',
        sumberDana: 'BOK & BLUD UPTD Puskesmas Jambesari',
        penyusun: 'Tim Pelaksana Program Cek Kesehatan Gratis (CKG)',
        jabatanPenyusun: 'Koordinator Program CKG / PJ Klaster 3',
        alurTanggungJawab: 'Tim CKG Klaster 2-4 & Lab -> Koordinator CKG -> Lokmin Bulanan/Triwulanan -> Pengesahan Kepala Puskesmas -> Pelaporan Dinkes & ASIK/SatuSehat.',
        caraIsiHitung: 'PIS-PK tidak digunakan lagi; gunakan Smart Tool T19_CKG_WILAYAH: Cakupan CKG (%) = (Diperiksa CKG / Sasaran) x 100%; % Intervensi Lanjut = (Sasaran Berisiko Ditindaklanjuti / Total Temuan Berisiko) x 100%.',
        buktiD: [
            { text: 'Rekap capaian skrining CKG 5 siklus hidup & 9 desa (ekspor ASIK/SatuSehat)', checked: true },
            { text: 'Peta masalah & faktor risiko hasil CKG tingkat desa/wilayah', checked: true },
            { text: 'UDNF pembahasan pemetaan CKG & rencana intervensi lanjut di Lokmin LP/LS', checked: true },
            { text: 'Rekap pelaksanaan intervensi lanjut UKM/UKP/Kunjungan Rumah & update ASIK', checked: true },
            { text: 'Dokumentasi foto layanan CKG dalam gedung & jemput bola desa', checked: true }
        ],
        ringkasan: {
            dasar: 'Menindaklanjuti penghapusan PIS-PK yang digantikan Program Cek Kesehatan Gratis (CKG) berbasis siklus hidup ILP (UU 17/2023, PMK 19/2024 & Transformasi Standar 2.5 KMK 165/2023).',
            pelaksanaan: 'Dilaksanakan harian di Puskesmas/Pustu serta luar gedung pada 12 sekolah & 45 Posyandu Siklus Hidup sepanjang Januari–Juni ' + yr + '.',
            sasaran: 'Target 7.500 penduduk lintas 5 siklus hidup; realisasi terperiksa CKG 5.790 penduduk (77,2%), 100% terentri ASIK/SatuSehat.',
            hasil: 'Faktor risiko dominan: Obesitas Sentral (21,6%), Hipertensi/Pra-HT (18,4%), Anemia rematri (14,2%), Gula Darah/DM (8,9%), & risiko pertumbuhan balita (6,8%). Sebanyak 91,5% sasaran berisiko telah menerima intervensi lanjut.',
            kendala: 'Cakupan CKG usia dewasa laki-laki (18–59 thn) baru 64,2% karena bentrok jam kerja; kendala pendaftaran SatuSehat Mobile pada warga lansia.',
            rtl: 'Loket bantu pendaftaran manual-ke-ASIK telah aktif; CKG jemput bola akhir pekan/tempat kerja di 3 desa terendah dijadwalkan mulai Juli; daftar by-name kontrol PTM diserahkan ke 9 Pustu.',
            biaya: 'Realisasi Rp 8.450.000 dari pagu Rp 9.200.000 (serapan 91,8%) bersumber dari BLUD (BMHP stik) & BOK (transport tim jemput bola).'
        },
        sections: [
            {
                judul: 'PENDAHULUAN',
                intro: 'Sejalan dengan Transformasi Layanan Primer, skema pendataan PIS-PK telah dihapus dan digantikan oleh Program Cek Kesehatan Gratis (CKG) berbasis 5 siklus hidup Integrasi Layanan Primer (ILP). Laporan Semester I Tahun ' + yr + ' ini mendokumentasikan capaian skrining CKG, pemetaan risiko wilayah, dan intervensi lanjut terintegrasi UKM-UKP sebagai pemenuhan Bab II Standar 2.5 KMK 165/2023.',
                orientation: 'portrait', role: 'normal', tables: [],
                subs: [
                    { judul: 'Landasan Regulasi dan Transformasi Kebijakan CKG', isi: '1. UU No. 17 Tahun 2023 tentang Kesehatan & PP No. 28 Tahun 2024.\n2. PMK No. 19 Tahun 2024 tentang Penyelenggaraan Puskesmas (Integrasi Layanan Primer).\n3. Petunjuk Teknis Program Pemeriksaan Kesehatan Gratis (CKG) Kemenkes RI sebagai pengganti PIS-PK.\n4. KMK No. HK.01.07/MENKES/165/2023 (Transformasi Standar 2.5).', orientation: 'inherit', tables: [] },
                    { judul: 'Standar Ideal Penyelenggaraan CKG', isi: 'Skrining CKG menjangkau seluruh 5 kelompok siklus hidup (Bayi Baru Lahir, Balita/Prasekolah, Anak Sekolah/Remaja, Usia Dewasa, Lanjut Usia), dicatat 100% di ASIK/SatuSehat, dianalisis petanya per desa untuk dibahas di Lokmin LP/LS, dan setiap temuan berisiko wajib ditindaklanjuti secara klinis (UKP) maupun promotif-preventif (UKM/Kunjungan Rumah).', orientation: 'inherit', tables: [] }
                ]
            },
            {
                judul: 'PELAKSANAAN SKRINING CKG LINTAS 5 SIKLUS HIDUP & INTERVENSI LANJUT',
                intro: 'Rekapitulasi hasil pemeriksaan CKG yang terekam pada portal ASIK/SatuSehat selama Semester I Tahun ' + yr + ':',
                orientation: 'landscape', role: 'normal',
                tables: [{
                    judul: 'Tabel 1. Capaian Skrining Cek Kesehatan Gratis (CKG) per Siklus Hidup & Intervensi Lanjut',
                    cols: ['No', 'Kelompok Siklus Hidup', 'Target Sem I', 'Realisasi CKG', 'Cakupan (%)', 'Temuan Risiko Dominan', 'Intervensi Lanjut (Klaster/UKP)', 'Status ASIK'],
                    rows: [
                        ['1', 'Bayi Baru Lahir (SHK & BBL)', '205', '198', '96,6%', '3 BBLR, 0 hipotiroid', 'PMK BBLR, KN3 & konseling ASI', '100% Valid'],
                        ['2', 'Balita & Prasekolah', '920', '782', '85,0%', '53 BB tidak naik (T)/gizi kurang', 'PMT pangan lokal, PMBA & e-PPGBM', '100% Valid'],
                        ['3', 'Anak Sekolah & Remaja', '1.450', '1.218', '84,0%', '96 rematri anemia, 48 refraksi', 'TTD mingguan, KIE gizi & rujuk mata', '100% Valid'],
                        ['4', 'Usia Dewasa (18–59 Thn)', '3.650', '2.344', '64,2%', '412 HT, 204 DM, 506 obesitas, 19 terduga TB', 'Pandu PTM, cek TCM, UBM & GERMAS', '100% Valid'],
                        ['5', 'Lanjut Usia (>= 60 Thn)', '1.275', '1.248', '97,9%', '348 HT, 162 DM, 84 geriatri', 'Santun lansia, PRB & home care', '100% Valid']
                    ]
                }],
                subs: []
            },
            { judul: 'CAPAIAN INDIKATOR PROGRAM CKG SEMESTER I', intro: 'Perbandingan target vs realisasi indikator utama Program CKG:', orientation: 'landscape', role: 'capaian', tables: [], subs: [] },
            { judul: 'EVALUASI KETEPATAN (4+1 DIMENSI) DAN KETERLIBATAN LP/LS', intro: 'Analisis efektivitas pelaksanaan CKG serta peran lintas klaster dan lintas sektor:', orientation: 'landscape', role: 'eval4d', tables: [], subs: [] },
            { judul: 'HASIL PEMETAAN RISIKO CKG WILAYAH (SMART TOOL T19)', intro: 'Ringkasan kalkulasi cakupan, prevalensi risiko & rasio intervensi lanjut dari Smart Tool T19_CKG_WILAYAH:', orientation: 'landscape', role: 'smarttool', tables: [], subs: [] },
            { judul: 'REALISASI ANGGARAN PROGRAM CKG', intro: 'Realisasi dukungan BMHP laboratorium skrining & operasional tim jemput bola CKG:', orientation: 'landscape', role: 'biaya', tables: [], subs: [] },
            { judul: 'ANALISIS KENDALA, AKAR MASALAH, RTL DAN TINDAK LANJUT (PDCA)', intro: 'Langkah percepatan cakupan usia dewasa & pemantauan kontrol sasaran berisiko:', orientation: 'landscape', role: 'rtl', tables: [], subs: [] },
            { judul: 'PENUTUP', intro: 'Pemetaan risiko dari Program Cek Kesehatan Gratis (CKG) Semester I ini telah diintegrasikan ke dalam RPK Semester II dan menjadi dasar intervensi konvergensi lintas klaster serta lintas sektor Kecamatan Jambesari Darussholah.', orientation: 'portrait', role: 'normal', tables: [], subs: [] }
        ],
        capaianModule: {
            enabled: true, orientation: 'landscape',
            judul: 'Tabel 2. Capaian Indikator Kinerja Utama Program CKG Semester I',
            rows: [
                { indikator: 'Cakupan Total Skrining CKG Lintas 5 Siklus Hidup', satuan: '%', target: 80, realisasi: 77.2, modeBanding: 'gte', keterangan: '5.790 / 7.500 sasaran (perlu akselerasi kelompok dewasa 64,2%)' },
                { indikator: 'Kelengkapan & Validitas Entri Data CKG pada ASIK/SatuSehat', satuan: '%', target: 100, realisasi: 100, modeBanding: 'gte', keterangan: 'Seluruh pemeriksaan tervalidasi di dashboard ASIK' },
                { indikator: 'Persentase Sasaran Berisiko CKG Mendapat Intervensi Lanjut', satuan: '%', target: 90, realisasi: 91.5, modeBanding: 'gte', keterangan: 'Tersambung ke Pandu PTM, KIA/Gizi, TB & rujukan FKTL' },
                { indikator: 'Desa dengan Peta Risiko CKG Dibahas di Lokmin LP/LS', satuan: 'Desa', target: 9, realisasi: 9, modeBanding: 'gte', keterangan: '100% desa telah dipetakan & diumpanbalikkan' }
            ]
        },
        eval4DModule: { enabled: true, orientation: 'landscape', judul: 'Tabel 4.1 Evaluasi Ketepatan 4+1 Dimensi Pelaksanaan Program CKG', rows: buildDefaultEval4DRows({ metodeRencana: 'Pendaftaran via SatuSehat Mobile & pemeriksaan paket siklus hidup', metodeRealisasi: 'Lansia banyak kesulitan daftar mandiri -> dibantu loket manual-ke-ASIK', metodeKendala: 'Kepemilikan ponsel pintar & literasi digital lansia terbatas', metodeUbah: 'Resmikan meja bantu pendaftaran CKG di loket & tiap Posyandu', sasaranRencana: '7.500 penduduk lintas 5 siklus hidup', sasaranRealisasi: '5.790 terperiksa (77,2%); kelompok dewasa laki-laki baru 64,2%', sasaranKendala: 'Pekerja laki-laki tidak dapat hadir pada jam kerja pagi', sasaranUbah: 'Buka CKG jemput bola akhir pekan/sore di desa & tempat kerja' }) },
        evalLpLsModule: {
            enabled: true, orientation: 'landscape',
            judul: 'Tabel 4.2 Evaluasi Keterlibatan LP & LS pada Program CKG',
            rows: [
                { unsur: 'Lintas Program: Klaster 2, Klaster 4, Laboratorium & UKP', jenis: 'LP', peranRencana: 'Skrining sesuai siklus hidup, pemeriksaan lab & tindak lanjut pengobatan', dukunganNyata: 'Integrasi alur 1 pintu CKG-Lab-Pandu PTM berjalan lancar', hambatan: 'Lonjakan kebutuhan stik gula darah/kolesterol saat jemput bola massal', masukan: 'Hitung buffer stock stik lab min 2 bulan di RBA BLUD', rtlTl: 'Pengadaan buffer stock BMHP BLUD telah diproses Juni' },
                { unsur: 'Lintas Sektor: Camat, 9 Kepala Desa & Kader Pustu', jenis: 'LS', peranRencana: 'Sosialisasi & mobilisasi warga sasaran CKG', dukunganNyata: 'SE Camat & mobilisasi kader di 45 Posyandu Siklus Hidup', hambatan: 'Warga merasa sehat sehingga menunda datang skrining', masukan: 'Kaitkan jadwal CKG dengan pertemuan RT/RW atau pembagian bansos desa', rtlTl: 'Disepakati integrasi jadwal CKG pada 3 desa terendah mulai Juli' }
            ]
        },
        smartToolModule: { enabled: true, orientation: 'landscape', toolId: 'T19_CKG_WILAYAH', title: 'Tabel 5. Rekap Pemetaan Cakupan, Risiko & Intervensi Lanjut CKG (T19)', summary: 'Cakupan CKG gabungan 77,2% (5.790/7.500), rasio intervensi lanjut 91,5%. Prioritas akselerasi: Usia Dewasa (64,2%).', cols: ['No', 'Siklus Hidup', 'Sasaran', 'Diperiksa', 'Cakupan (%)', 'Berisiko', 'Intervensi (%)'], rows: [['1', 'BBL & Balita', '1.125', '980', '87,1%', '56', '96,4%'], ['2', 'Sekolah & Remaja', '1.450', '1.218', '84,0%', '144', '93,1%'], ['3', 'Usia Dewasa (18-59)', '3.650', '2.344', '64,2%', '635', '89,4%'], ['4', 'Lansia (>=60)', '1.275', '1.248', '97,9%', '510', '92,9%']] },
        biayaModule: { enabled: true, orientation: 'landscape', judul: 'Tabel 6. Realisasi Anggaran Operasional & BMHP Program CKG', catatan: 'BMHP stik bersumber BLUD; transport jemput bola bersumber BOK.', rows: [{ uraian: 'BMHP Stik Gula Darah, Kolesterol, Hb & Lancet Steril', sumberDana: 'BLUD', pagu: 6500000, realisasi: 6050000, keterangan: 'Pengadaan e-Katalog Sem I' }, { uraian: 'Transport Tim Jemput Bola CKG di 9 Desa', sumberDana: 'BOK', pagu: 2700000, realisasi: 2400000, keterangan: 'Realisasi 16 kegiatan (48 OH)' }] },
        rtlModule: { enabled: true, orientation: 'landscape', judul: 'Tabel 7. Matriks Analisis Masalah, RTL & Tindak Lanjut Percepatan CKG Semester II', rows: [{ masalah: 'Cakupan CKG usia dewasa 64,2% (< target 80%)', akarMasalah: 'Jam layanan pagi bentrok dengan jam kerja warga laki-laki', rtl: 'Buka layanan CKG jemput bola akhir pekan/sore di 3 desa & instansi kecamatan', realisasiTL: 'SE Camat terbit 22 Juni & jadwal jemput bola masuk RPK Juli–Sep', pj: 'Koordinator CKG & PJ Klaster 3', targetWaktu: 'Jul – Sep ' + yr, evaluasiTL: 'Target naik ke >= 82% pada Triwulan III' }, { masalah: '8,5% sasaran berisiko HT/DM belum kontrol rutin ke UKP', akarMasalah: 'Pasien tidak merasakan gejala sehingga menunda kontrol', rtl: 'Penyerahan daftar by-name ke 9 Pustu untuk kunjungan rumah pengingat', realisasiTL: 'Daftar by-name telah diserahkan ke Bidan/Perawat Pustu per 25 Juni', pj: 'PJ Klaster 3 & Tim Pustu', targetWaktu: 'Jul – Des ' + yr, evaluasiTL: 'Dipantau bulanan di Lokmin' }] },
        fotoModule: { enabled: true, orientation: 'portrait', cols: '2', judul: 'DOKUMENTASI FOTO LAYANAN CEK KESEHATAN GRATIS (CKG)', items: [] },
        lampiranOptions: { notulensi: true, daftar_hadir: true, umpan_balik: true, smart_tool: true },
        lampirans: [createTaggedLampiran('notulensi', metaInfo), createTaggedLampiran('daftar_hadir', metaInfo), createTaggedLampiran('umpan_balik', metaInfo), createTaggedLampiran('smart_tool', metaInfo)]
    };
}

function buildPresetLapProgMutu() {
    var yr = getDefaultYear();
    var metaInfo = {
        judul: 'PENGUKURAN, VALIDASI DATA, ANALISIS DAN PDSA INDIKATOR MUTU (INM, IMPP & IMPEL) TRIWULAN II TAHUN ' + yr,
        periodePelaksanaan: 'April s.d. Juni ' + yr + ' (Triwulan II)',
        lokasi: 'Seluruh Unit & Klaster Pelayanan UPTD Puskesmas Jambesari',
        namaPenyusun: 'Anwar Hidayat, Amd.Kep'
    };
    return {
        catalogId: 'LAP-057',
        judul: metaInfo.judul,
        subjudul: 'Klaster 1 Manajemen (Tim Mutu) — Bab V Standar 5.1 KMK 165/2023 & PMK 30/2022',
        noAcuan: '400.7/001/430.9.3.15/' + yr,
        kodeEP: 'Bab V — Standar 5.1, Kriteria 5.1.1–5.1.4 (EP b–e)',
        kodeRDOWS: 'R, D, O, W',
        periodePelaksanaan: metaInfo.periodePelaksanaan,
        lokasi: metaInfo.lokasi,
        klaster: 'Klaster 1 Manajemen (Tim Mutu)',
        sumberDana: 'BLUD UPTD Puskesmas Jambesari',
        penyusun: 'Tim Peningkatan Mutu dan Keselamatan Pasien',
        jabatanPenyusun: 'Ketua Tim Mutu',
        alurTanggungJawab: 'PIC Unit (tgl 3) -> Validasi Tim Mutu (tgl 5) -> Portal Mutu Kemenkes (maks tgl 10) -> Lokmin & RTM -> Pengesahan Kepala Puskesmas -> Dinkes Kab. Bondowoso.',
        caraIsiHitung: 'Gunakan Smart Tool T25_INM_IMPP_IMPEL: Capaian (%) = (Num/Den) x 100%; Kesesuaian Validasi (%) = (Data Sama / Sampel) x 100% (Sahih >= 90%).',
        buktiD: [
            { text: 'Rekap pengukuran bulanan 6 INM, IMPP & IMPEL sesuai profil indikator', checked: true },
            { text: 'Formulir & berita acara validasi data indikator mutu (kesesuaian 96,4% >= 90%)', checked: true },
            { text: 'Analisis 4 perbandingan (tren waktu, target, kaji banding, best practice)', checked: true },
            { text: 'Dokumentasi siklus uji coba perbaikan PDSA Kebersihan Tangan & evaluasi hasil', checked: true },
            { text: 'Bukti unggah Portal Mutu Fasyankes Kemenkes & sosialisasi ke LP/LS', checked: true }
        ],
        ringkasan: {
            dasar: 'Mengacu PMK 30/2022 (INM), PMK 34/2022 & KMK 165/2023 Bab V Standar 5.1 sebagai bahan RTM Semester I ' + yr + '.',
            pelaksanaan: 'Pengumpulan data harian/bulanan oleh PIC seluruh klaster, validasi oleh Validator Tim Mutu, analisis statistik & unggah Portal Mutu Kemenkes 100% tepat waktu sebelum tgl 10.',
            sasaran: 'Seluruh 6 INM Nasional, 2 IMPP (fokus TBC & Stunting), serta 5 IMPEL unit pelayanan.',
            hasil: '5 dari 6 INM mencapai target (APD 100%, Identifikasi 100%, TB SO 92,3%, ANC 100%, IKM 87,4). Kebersihan Tangan rata-rata TW II 82,5% (<85%) namun pasca PDSA naik menjadi 85,5% pada Juni. Validasi data sahih (96,4%).',
            kendala: 'Momen 1 & 5 kebersihan tangan di jam puncak antrean sering terlewat; waktu tunggu obat racikan masih menjadi keluhan utama SKM.',
            rtl: 'Uji coba PDSA handrub meja periksa & reminder monitor RME berhasil menaikkan capaian Juni ke 85,5% -> direplikasi ke semua klaster; PDSA pemisahan loket resep racikan/non-racikan dimulai Juli.',
            biaya: 'Terintegrasi anggaran operasional rutin & pengadaan handrub/media edukasi BLUD.'
        },
        sections: [
            { judul: 'PENDAHULUAN', intro: 'Pengelolaan indikator mutu (INM, IMPP & IMPEL) disertai validasi kesahihan data dan siklus PDSA merupakan bukti nyata pembudayaan peningkatan mutu berkesinambungan sesuai PMK 30/2022 dan KMK 165/2023 Bab V Standar 5.1.', orientation: 'portrait', role: 'normal', tables: [], subs: [] },
            {
                judul: 'HASIL PENGUKURAN, VALIDASI DATA DAN SIKLUS PDSA',
                intro: 'Rekapitulasi pengukuran 6 INM, IMPP dan IMPEL beserta kesahihan validasi data pada Triwulan II Tahun ' + yr + ':',
                orientation: 'landscape', role: 'normal',
                tables: [{
                    judul: 'Tabel 1. Pengukuran, Validasi Data & Status PDSA Indikator Mutu (INM, IMPP & IMPEL)',
                    cols: ['No', 'Kategori & Nama Indikator', 'Target', 'Num / Den', 'Capaian', 'Validasi (%)', 'Analisis & Siklus PDSA'],
                    rows: [
                        ['1', 'INM: Kepatuhan Kebersihan Tangan', '>= 85%', '495 / 600', '82,5%', '95,0% (Sahih)', 'PDSA handrub meja & reminder RME: Apr 79% -> Mei 83% -> Jun 85,5%'],
                        ['2', 'INM: Kepatuhan Penggunaan APD', '100%', '240 / 240', '100,0%', '100% (Sahih)', 'Target tercapai & dipertahankan'],
                        ['3', 'INM: Kepatuhan Identifikasi Pasien', '100%', '300 / 300', '100,0%', '96,7% (Sahih)', 'Target tercapai di seluruh unit'],
                        ['4', 'INM: Keberhasilan Pengobatan TB SO', '>= 90%', '24 / 26', '92,3%', '100% (Sahih)', 'Melampaui target; pertahankan PMO'],
                        ['5', 'INM: ANC Sesuai Standar', '100%', '98 / 98', '100,0%', '95,0% (Sahih)', 'Target tercapai (10T & USG dokter)'],
                        ['6', 'INM: Kepuasan Pasien (IKM)', '>= 76,61', '165 resp.', '87,40', '96,0% (Sahih)', 'Mutu B (Baik); fokus waktu tunggu farmasi'],
                        ['7', 'IMPP: Cakupan Investigasi Kontak TBC', '>= 90%', '22 / 26', '84,6%', '100% (Sahih)', 'PDSA pelibatan kader TB desa untuk IK'],
                        ['8', 'IMPEL: Kelengkapan Pengisian RME (Unit RM)', '100%', '87 / 90', '96,7%', '96,7% (Sahih)', 'Aktifkan field wajib alergi & nyeri di RME']
                    ]
                }],
                subs: []
            },
            { judul: 'CAPAIAN INDIKATOR MUTU (TARGET VS REALISASI)', intro: 'Ringkasan kuantitatif ketercapaian indikator mutu Triwulan II:', orientation: 'landscape', role: 'capaian', tables: [], subs: [] },
            { judul: 'EVALUASI KETEPATAN (4+1 DIMENSI) DAN KETERLIBATAN LP/LS', intro: 'Evaluasi ketepatan metode pengumpulan/validasi data serta dukungan seluruh PIC Klaster dan Dinkes:', orientation: 'landscape', role: 'eval4d', tables: [], subs: [] },
            { judul: 'HASIL KALKULASI SMART TOOL INM/IMPP/IMPEL & VALIDASI (T25)', intro: 'Output ringkasan Smart Tool T25_INM_IMPP_IMPEL:', orientation: 'landscape', role: 'smarttool', tables: [], subs: [] },
            { judul: 'REALISASI ANGGARAN DUKUNGAN MUTU', intro: 'Kegiatan pengukuran rutin bersifat non-anggaran khusus (dukungan sarana handrub/cetak terintegrasi BLUD):', orientation: 'landscape', role: 'biaya', tables: [], subs: [] },
            { judul: 'ANALISIS KENDALA, AKAR MASALAH, RTL DAN REALISASI PDSA', intro: 'Tindak lanjut perbaikan untuk indikator di bawah target:', orientation: 'landscape', role: 'rtl', tables: [], subs: [] },
            { judul: 'PENUTUP', intro: 'Laporan Triwulan II telah diunggah ke Portal Mutu Kemenkes dan disosialisasikan ke LP/LS sebagai bahan utama Rapat Tinjauan Manajemen Semester I Tahun ' + yr + '.', orientation: 'portrait', role: 'normal', tables: [], subs: [] }
        ],
        capaianModule: {
            enabled: true, orientation: 'landscape',
            judul: 'Tabel 2. Ringkasan Capaian Indikator Mutu Triwulan II',
            rows: [
                { indikator: 'Kepatuhan Kebersihan Tangan (INM)', satuan: '%', target: 85, realisasi: 82.5, modeBanding: 'gte', keterangan: 'Tren meningkat ke 85,5% di bulan Juni pasca PDSA' },
                { indikator: 'Kepatuhan Penggunaan APD & Identifikasi Pasien (INM)', satuan: '%', target: 100, realisasi: 100, modeBanding: 'gte', keterangan: 'Memenuhi target nasional' },
                { indikator: 'Tingkat Kesahihan Validasi Data Mutu (>= 90%)', satuan: '%', target: 90, realisasi: 96.4, modeBanding: 'gte', keterangan: 'Seluruh data divalidasi sahih' },
                { indikator: 'Ketepatan Unggah Portal Mutu Kemenkes (<= Tgl 10)', satuan: '%', target: 100, realisasi: 100, modeBanding: 'gte', keterangan: '100% tepat waktu' }
            ]
        },
        eval4DModule: { enabled: true, orientation: 'landscape', judul: 'Tabel 4.1 Evaluasi Ketepatan Metode Pengumpulan & Validasi Data Mutu', rows: buildDefaultEval4DRows({ metodeRencana: 'Observasi langsung 200 peluang/bln & validasi sampel ulang oleh validator independen', metodeRealisasi: 'Berjalan sesuai profil; bias Hawthorne dikurangi dengan champion unit', waktuRencana: 'Cutoff tgl 3, validasi tgl 5, unggah maks tgl 10', waktuRealisasi: '100% tepat waktu' }) },
        evalLpLsModule: { enabled: true, orientation: 'landscape', judul: 'Tabel 4.2 Evaluasi Keterlibatan LP & LS dalam Program Peningkatan Mutu', rows: [{ unsur: 'Lintas Program: PIC Data Klaster 1–5 & Koordinator PPI/KP', jenis: 'LP', peranRencana: 'Input data bulanan, audit lapangan & eksekusi PDSA unit', dukunganNyata: 'Seluruh 5 klaster menyetor data tepat waktu tgl 3', hambatan: '2 PIC baru butuh pendampingan definisi operasional IMPEL', masukan: 'Adakan penyegaran singkat profil indikator di awal semester', rtlTl: 'Pendampingan 2 PIC baru selesai 15 Juni' }, { unsur: 'Lintas Sektor: Dinkes Kab/Kota & Masyarakat', jenis: 'LS', peranRencana: 'Verifikasi dashboard INM & penerima publikasi mutu', dukunganNyata: 'Umpan balik positif TPCB Dinkes atas ketepatan unggah INM', hambatan: 'Papan publikasi fisik belum menjangkau warga luar gedung', masukan: 'Publikasikan infografis IKM & INM di laman web Puskesmas', rtlTl: 'Dipublikasikan di pkm-jambesari.bondowosokab.go.id' }] },
        smartToolModule: { enabled: true, orientation: 'landscape', toolId: 'T25_INM_IMPP_IMPEL', title: 'Tabel 5. Rekap Validasi Data & Status PDSA Indikator Mutu (T25)', summary: '6/8 indikator mencapai target; rata-rata validasi data 96,4% (Sahih >= 90%); 2 siklus PDSA aktif berjalan.', cols: ['No', 'Indikator Divalidasi', 'Sampel Validasi', 'Cocok', 'Kesahihan (%)', 'Status'], rows: [['1', 'Kepatuhan Kebersihan Tangan', '40', '38', '95,0%', 'Sahih'], ['2', 'Kepatuhan Identifikasi Pasien', '30', '29', '96,7%', 'Sahih'], ['3', 'Kelengkapan RME (IMPEL)', '30', '29', '96,7%', 'Sahih']] },
        biayaModule: { enabled: false, orientation: 'landscape', judul: 'Tabel 6. Realisasi Anggaran', catatan: 'Non-anggaran khusus (terintegrasi operasional rutin BLUD).', rows: [] },
        rtlModule: { enabled: true, orientation: 'landscape', judul: 'Tabel 7. Matriks Analisis Masalah & Tindak Lanjut PDSA Mutu', rows: [{ masalah: 'Rata-rata Kepatuhan Kebersihan Tangan TW II 82,5% (<85%)', akarMasalah: 'Posisi handrub dinding jauh dari meja periksa saat jam sibuk', rtl: 'Uji coba PDSA handrub meja periksa + stiker pengingat 5 Momen di monitor RME', realisasiTL: 'Uji coba Mei–Juni menaikkan capaian dari 79% -> 85,5%', pj: 'Koordinator PPI & Tim Mutu', targetWaktu: 'Mei – Jul ' + yr, evaluasiTL: 'Efektif — direplikasi ke seluruh klaster mulai Juli' }] },
        fotoModule: { enabled: true, orientation: 'portrait', cols: '2', judul: 'DOKUMENTASI FOTO AUDIT MUTU & SOSIALISASI PDSA', items: [] },
        lampiranOptions: { notulensi: true, daftar_hadir: true, umpan_balik: true, smart_tool: true },
        lampirans: [createTaggedLampiran('notulensi', metaInfo), createTaggedLampiran('daftar_hadir', metaInfo), createTaggedLampiran('umpan_balik', metaInfo), createTaggedLampiran('smart_tool', metaInfo)]
    };
}

function buildPresetLapKhususSimulasi() {
    var yr = getDefaultYear();
    var metaInfo = {
        judul: 'KAJIAN HVA BENCANA, INSPEKSI APAR, SIMULASI KEBAKARAN & DEBRIEFING TAHUN ' + yr,
        periodePelaksanaan: 'Jumat, 12 Juni ' + yr + ' (13.00 – 15.30 WIB)',
        lokasi: 'Area Pelayanan, Jalur Evakuasi & Titik Kumpul UPTD Puskesmas Jambesari',
        namaPenyusun: 'Anwar Hidayat, Amd.Kep'
    };
    return {
        catalogId: 'LAP-016',
        judul: metaInfo.judul,
        subjudul: 'Klaster 1 Manajemen (Tim Mutu/MFK) — Bab I Standar 1.4 (Kriteria 1.4.4 & 1.4.5)',
        noAcuan: '400.7/009/430.9.3.15/' + yr,
        kodeEP: 'Bab I — Standar 1.4, Kriteria 1.4.4 (EP a–d) & 1.4.5 (EP a–c)',
        kodeRDOWS: 'D, O, W, S',
        periodePelaksanaan: metaInfo.periodePelaksanaan,
        lokasi: metaInfo.lokasi,
        klaster: 'Klaster 1 Manajemen (Tim Mutu — MFK)',
        sumberDana: 'BLUD UPTD Puskesmas Jambesari',
        penyusun: 'Koordinator MFK & Tim Tanggap Darurat Puskesmas',
        jabatanPenyusun: 'Koordinator MFK / Tim Mutu',
        alurTanggungJawab: 'Tim Tanggap Darurat & PJ MFK -> Ketua Tim Mutu -> Pengesahan Kepala Puskesmas -> Revisi SOP Kedaruratan & Paparan RTM.',
        caraIsiHitung: 'Gunakan Smart Tool T15_HVA_APAR: Skor HVA (%) otomatis terurut prioritas + % Kelaikan APAR + evaluasi waktu evakuasi <= 5 menit & catatan debriefing.',
        buktiD: [
            { text: 'Dokumen identifikasi risiko bencana internal & eksternal (HVA)', checked: true },
            { text: 'Lembar inspeksi & uji 10 tabung APAR, alarm, rambu & jalur evakuasi', checked: true },
            { text: 'UDNF pelaksanaan simulasi tahunan kebakaran/bencana + foto peragaan PASS', checked: true },
            { text: 'Berita Acara & catatan lengkap Debriefing bersama peserta & observer Damkar', checked: true },
            { text: 'Bukti perbaikan manajemen kedaruratan/kebakaran & pantauan larangan merokok', checked: true }
        ],
        ringkasan: {
            dasar: 'Memenuhi UU 24/2007, PMK 75/2019, Permenaker 04/1980 & KMK 165/2023 Kriteria 1.4.4–1.4.5.',
            pelaksanaan: 'Terlaksana 12 Juni ' + yr + ' dengan skenario kebakaran arus pendek ruang arsip & evakuasi pasien dipandu instruktur Damkar Kab. Bondowoso.',
            sasaran: '52 dari 55 pegawai (94,5%) hadir dalam Tim Helm Merah, Kuning, Putih & Biru (3 pegawai jaga piket IGD).',
            hasil: 'Skor HVA tertinggi: Kebakaran Arus Pendek (58%) & Gempa Bumi (47%); aktivasi Code Red 45 detik; evakuasi total 4 menit 15 detik (<=5 menit); 9/10 APAR laik (90%), 1 APAR #07 segera direfill.',
            kendala: 'Suara speaker alarm kurang terdengar di area laundry/TPS belakang; kursi cadangan sempat diletakkan di koridor samping jalur evakuasi.',
            rtl: 'APAR #07 telah direfill 18 Juni; jalur evakuasi steril permanen 13 Juni; pemasangan 1 speaker darurat koridor belakang dalam proses penyelesaian.',
            biaya: 'Realisasi Rp 1.350.000 dari pagu Rp 1.500.000 (serapan 90,0%) BLUD.'
        },
        sections: [
            { judul: 'PENDAHULUAN', intro: 'Kesiapsiagaan menghadapi bencana dan kebakaran wajib disusun berbasis Hazard Vulnerability Assessment (HVA), disimulasikan minimal 1x/tahun, dan ditindaklanjuti melalui debriefing sesuai KMK 165/2023 Kriteria 1.4.4 & 1.4.5.', orientation: 'portrait', role: 'normal', tables: [], subs: [] },
            {
                judul: 'HASIL INSPEKSI APAR, PELAKSANAAN SIMULASI DAN DEBRIEFING',
                intro: 'Rekapitulasi observasi simulasi dan masukan debriefing bersama instruktur Damkar:',
                orientation: 'landscape', role: 'normal',
                tables: [{
                    judul: 'Tabel 1. Evaluasi Tahapan Simulasi Kebakaran/Bencana & Catatan Debriefing',
                    cols: ['No', 'Tahapan Simulasi / Proteksi', 'Standar Target', 'Hasil Aktual', 'Kesesuaian', 'Catatan Debriefing', 'Rencana Perbaikan'],
                    rows: [
                        ['1', 'Inspeksi 10 APAR & Jalur Evakuasi', '100% Laik & Bebas Hambatan', '9/10 APAR laik; ada kursi di koridor', 'Sebagian Sesuai', 'APAR #07 tekanan kuning; kursi halangi kursi roda', 'Refill APAR #07 & sterilkan koridor'],
                        ['2', 'Aktivasi Kode Merah (Code Red)', '<= 60 detik', '45 detik via pengeras suara', 'Sesuai', 'Alarm kurang jelas di area TPS/laundry', 'Tambah 1 speaker darurat area belakang'],
                        ['3', 'Pemadaman Awal APAR (PASS)', 'Padam < 2 mnt aman', '1 mnt 35 dtk (100% tepat)', 'Sesuai', 'Staf baru sempat ragu arah angin', 'Tekankan prinsip searah angin di OJT'],
                        ['4', 'Evakuasi Pasien & Staf ke Titik Kumpul', '<= 5 menit', '4 mnt 15 dtk, lengkap', 'Sesuai', 'Tim helm darurat sigap', 'Pasang papan daftar absen cepat di titik kumpul']
                    ]
                }],
                subs: []
            },
            { judul: 'CAPAIAN INDIKATOR KESIAPSIAGAAN & SIMULASI', intro: 'Evaluasi capaian target kegiatan simulasi:', orientation: 'landscape', role: 'capaian', tables: [], subs: [] },
            { judul: 'EVALUASI KETEPATAN (4+1 DIMENSI) DAN KETERLIBATAN LP/LS', intro: 'Evaluasi metode simulasi & sinergi dengan Damkar/BPBD:', orientation: 'landscape', role: 'eval4d', tables: [], subs: [] },
            { judul: 'HASIL KALKULASI HVA BENCANA & INSPEKSI APAR (SMART TOOL T15)', intro: 'Peringkat risiko bencana hasil Smart Tool T15_HVA_APAR:', orientation: 'landscape', role: 'smarttool', tables: [], subs: [] },
            { judul: 'REALISASI ANGGARAN SIMULASI', intro: 'Pertanggungjawaban biaya kegiatan simulasi (Dana BLUD):', orientation: 'landscape', role: 'biaya', tables: [], subs: [] },
            { judul: 'ANALISIS KENDALA, AKAR MASALAH, RTL DAN REALISASI PERBAIKAN', intro: 'Tindak lanjut menyeluruh atas catatan debriefing:', orientation: 'landscape', role: 'rtl', tables: [], subs: [] },
            { judul: 'PENUTUP', intro: 'Simulasi dan debriefing Tahun ' + yr + ' membuktikan kesiapan tim tanggap darurat UPTD Puskesmas Jambesari, dengan seluruh temuan minor ditindaklanjuti dalam 14 hari kerja.', orientation: 'portrait', role: 'normal', tables: [], subs: [] }
        ],
        capaianModule: { enabled: true, orientation: 'landscape', judul: 'Tabel 2. Capaian Indikator Simulasi & Kesiapsiagaan', rows: [{ indikator: 'Partisipasi Pegawai dalam Simulasi & Debriefing', satuan: '%', target: 90, realisasi: 94.5, modeBanding: 'gte', keterangan: '52/55 pegawai hadir (3 piket IGD)' }, { indikator: 'Kelaikan Fungsi APAR Hasil Inspeksi', satuan: '%', target: 100, realisasi: 90, modeBanding: 'gte', keterangan: '9/10 laik; 1 direfill 18 Juni' }, { indikator: 'Waktu Evakuasi Total ke Titik Kumpul (<= 5 Menit)', satuan: 'Menit', target: 5, realisasi: 4.25, modeBanding: 'lte', keterangan: '4 menit 15 detik — Memenuhi standar' }] },
        eval4DModule: { enabled: true, orientation: 'landscape', judul: 'Tabel 4.1 Evaluasi Ketepatan 4+1 Dimensi Simulasi Kedaruratan', rows: buildDefaultEval4DRows({ waktuRencana: 'Jumat siang pukul 13.00–15.30 pasca pelayanan poliklinik', waktuRealisasi: 'Tepat waktu tanpa mengganggu pelayanan pasien IGD' }) },
        evalLpLsModule: { enabled: true, orientation: 'landscape', judul: 'Tabel 4.2 Evaluasi Keterlibatan LP & LS pada Simulasi Kebakaran/Bencana', rows: [{ unsur: 'Lintas Program: Seluruh Klaster (Tim Helm Merah/Kuning/Putih/Biru)', jenis: 'LP', peranRencana: 'Melaksanakan peran pemadaman, evakuasi, dokumen & alkes', dukunganNyata: '94,5% pegawai berpartisipasi aktif dan disiplin peran', hambatan: '3 pegawai piket IGD belum ikut praktik langsung APAR', masukan: 'Adakan sesi praktik singkat 15 menit bagi petugas piket IGD', rtlTl: 'Terlaksana sesi susulan bagi 3 petugas IGD tanggal 16 Juni' }, { unsur: 'Lintas Sektor: Dinas Pemadam Kebakaran (Damkar) Kab. Bondowoso', jenis: 'LS', peranRencana: 'Instruktur teknik PASS & observer independen debriefing', dukunganNyata: 'Menugaskan 2 instruktur senior & memberi catatan debriefing tajam', hambatan: 'Jadwal padat Damkar membutuhkan pengajuan surat H-14', masukan: 'Lakukan uji alarm & jalur evakuasi mandiri tiap 6 bulan', rtlTl: 'Masuk jadwal pemeliharaan MFK semester II' }] },
        smartToolModule: { enabled: true, orientation: 'landscape', toolId: 'T15_HVA_APAR', title: 'Tabel 5. Peringkat Risiko Bencana Hazard Vulnerability Assessment / HVA (T15)', summary: 'Prioritas bencana tertinggi: Kebakaran Arus Pendek (58,3% — Risiko Tinggi) diikuti Gempa Bumi (47,2% — Risiko Sedang).', cols: ['No', 'Jenis Ancaman Bencana', 'Prob (0-3)', 'Dampak (0-9)', 'Kesiapan (0-9)', 'Skor HVA (%)', 'Prioritas'], rows: [['1', 'Kebakaran Arus Pendek / Gedung', '2', '7', '5', '44,4%', 'Prioritas 1 (Tinggi)'], ['2', 'Gempa Bumi / Erupsi Gunung Api', '2', '6', '5', '40,7%', 'Prioritas 2 (Sedang)'], ['3', 'Angin Kencang / Pohon Tumbang', '2', '4', '4', '29,6%', 'Prioritas 3 (Sedang)']] },
        biayaModule: { enabled: true, orientation: 'landscape', judul: 'Tabel 6. Realisasi Anggaran Simulasi Kedaruratan', catatan: 'SPJ lengkap terarsip di Bendahara BLUD.', rows: [{ uraian: 'Isi Ulang APAR Latihan & Bahan Simulasi Api', sumberDana: 'BLUD', pagu: 600000, realisasi: 550000, keterangan: '2 tabung latihan + bahan aman' }, { uraian: 'Konsumsi Snack Peserta & Instruktur (55 Org)', sumberDana: 'BLUD', pagu: 900000, realisasi: 800000, keterangan: 'Realisasi 54 orang' }] },
        rtlModule: { enabled: true, orientation: 'landscape', judul: 'Tabel 7. Matriks Perbaikan Kedaruratan Pasca Debriefing', rows: [{ masalah: 'APAR #07 tekanan menurun di zona kuning', akarMasalah: 'Masa isi mendekati 12 bulan', rtl: 'Refill & uji tekan APAR #07', realisasiTL: 'Selesai direfill 18 Juni ' + yr, pj: 'Koordinator MFK', targetWaktu: '20 Juni ' + yr, evaluasiTL: 'Tuntas — Jarum zona hijau' }, { masalah: 'Alarm Code Red kurang jelas di area belakang', akarMasalah: 'Hanya ada 1 speaker di area depan', rtl: 'Pasang 1 speaker tambahan di koridor belakang', realisasiTL: 'Dalam proses pengadaan & instalasi teknisi', pj: 'PJ MFK & Teknisi', targetWaktu: '26 Juni ' + yr, evaluasiTL: 'Target uji suara 27 Juni' }] },
        fotoModule: { enabled: true, orientation: 'portrait', cols: '2', judul: 'DOKUMENTASI FOTO SIMULASI KEBAKARAN & DEBRIEFING', items: [] },
        lampiranOptions: { notulensi: true, daftar_hadir: true, umpan_balik: true, smart_tool: true },
        lampirans: [createTaggedLampiran('notulensi', metaInfo), createTaggedLampiran('daftar_hadir', metaInfo), createTaggedLampiran('umpan_balik', metaInfo), createTaggedLampiran('smart_tool', metaInfo)]
    };
}

function buildPresetLapKhususTPCB() {
    var yr = getDefaultYear();
    var metaInfo = {
        judul: 'PENERIMAAN PEMBINAAN TERPADU & TINDAK LANJUT UMPAN BALIK TPCB DINKES SEMESTER I TAHUN ' + yr,
        periodePelaksanaan: 'Pembinaan: 20 Mei ' + yr + ' | Verifikasi TL: 15 Juni ' + yr,
        lokasi: 'Aula & Ruang Pelayanan UPTD Puskesmas Jambesari',
        namaPenyusun: 'Anwar Hidayat, Amd.Kep'
    };
    return {
        catalogId: 'LAP-024',
        judul: metaInfo.judul,
        subjudul: 'Klaster 1 Manajemen & Tim Mutu — Bab I Standar 1.7 (Kriteria 1.7.1)',
        noAcuan: '400.7/022/430.9.3.15/' + yr,
        kodeEP: 'Bab I — Standar 1.7, Kriteria 1.7.1 (EP c–h)',
        kodeRDOWS: 'D, W',
        periodePelaksanaan: metaInfo.periodePelaksanaan,
        lokasi: metaInfo.lokasi,
        klaster: 'Klaster 1 Manajemen & Tim Mutu',
        sumberDana: 'Non-Anggaran / Operasional Rutin',
        penyusun: 'Tim Manajemen & Tim Mutu Puskesmas',
        jabatanPenyusun: 'Ketua Tim Mutu',
        alurTanggungJawab: 'Tim Manajemen & Mutu -> Koordinasi PJ Klaster 1–5 -> Pengesahan Kepala Puskesmas -> Pengiriman Laporan Balasan Tindak Lanjut ke Kepala Dinkes c.q. Ketua TPCB.',
        caraIsiHitung: 'Gunakan Smart Tool T17_PKP_AUDIT_RTM_TPCB (mode TPCB): % Penyelesaian Umpan Balik TPCB = (Poin Tuntas / Total Poin Umpan Balik) x 100%.',
        buktiD: [
            { text: 'Surat pemberitahuan jadwal & Surat Tugas TPCB Dinkes Kab. Bondowoso', checked: true },
            { text: 'UDNF pelaksanaan pembinaan terpadu TPCB + foto kegiatan', checked: true },
            { text: 'Salinan catatan/berita acara umpan balik tertulis TPCB', checked: true },
            { text: 'Matriks realisasi tindak lanjut Puskesmas & progres PPS beserta bukti fisik', checked: true }
        ],
        ringkasan: {
            dasar: 'Menindaklanjuti pembinaan terpadu TPCB Dinkes Kab. Bondowoso tanggal 20 Mei ' + yr + ' sesuai KMK 165/2023 Kriteria 1.7.1.',
            pelaksanaan: 'Pembinaan meliputi pendampingan RUK/RPK ILP, SPM, PPN, Program CKG, INM/IKP & PPS.',
            sasaran: 'Seluruh 5 klaster layanan & Tim Mutu UPTD Puskesmas Jambesari.',
            hasil: '5 dari 5 rekomendasi umpan balik TPCB (100%) tuntas ditindaklanjuti dalam 26 hari kalender.',
            kendala: 'Menunggu validasi akhir 4 sertifikat kalibrasi alkes di portal ASPAK oleh admin Dinkes.',
            rtl: 'Koordinasi berkala ke Seksi Yankes Primer Dinkes setiap 2 minggu hingga status ASPAK tervalidasi 100%.',
            biaya: 'Operasional rutin Puskesmas tanpa pembiayaan tambahan.'
        },
        sections: [
            { judul: 'PENDAHULUAN', intro: 'Pembinaan terpadu dari Tim Pembina Cluster Binaan (TPCB) Dinas Kesehatan Kab. Bondowoso menjadi instrumen penguatan mutu, SPM, PPN, CKG, dan PPS sesuai KMK 165/2023 Kriteria 1.7.1.', orientation: 'portrait', role: 'normal', tables: [], subs: [] },
            {
                judul: 'MATRIKS UMPAN BALIK TPCB DAN REALISASI TINDAK LANJUT',
                intro: 'Seluruh 5 poin umpan balik tertulis TPCB telah ditindaklanjuti dengan bukti objektif:',
                orientation: 'landscape', role: 'normal',
                tables: [{
                    judul: 'Tabel 1. Matriks Umpan Balik TPCB Dinkes & Realisasi Tindak Lanjut Puskesmas',
                    cols: ['No', 'Fokus Pembinaan', 'Catatan Umpan Balik TPCB', 'Rekomendasi', 'Tindak Lanjut Puskesmas', 'Bukti Penyelesaian', 'Status'],
                    rows: [
                        ['1', 'Perencanaan ILP/CKG', 'Integrasikan CKG pada seluruh template laporan', 'Mutakhirkan sistem pelaporan', 'Penerapan Laporan Builder Pro v2.0 berbasis 12 CSV & CKG', 'Dokumen laporan mutakhir', 'Selesai (100%)'],
                        ['2', 'Mutu (INM & PDSA)', 'Cuci tangan Apr 79% (<85%)', 'Lakukan uji coba PDSA', 'PDSA handrub meja -> Juni naik 85,5%', 'Laporan PDSA & grafik INM', 'Selesai (100%)'],
                        ['3', 'PPN TBC', 'Cakupan IK TBC baru 72%', 'Libatkan kader & desa di Lokmin LS', 'Kesepakatan IK serentak 9 desa di Lokmin LS Juni', 'Notulensi Lokmin LS & SITB', 'Selesai (100%)'],
                        ['4', 'ASPAK & Kalibrasi', '4 sertifikat kalibrasi belum diunggah', 'Unggah & ajukan validasi', 'Input ASPAK 28 Mei & surat pengajuan validasi 2 Juni', 'Screenshot ASPAK & surat', 'Selesai (100%)'],
                        ['5', 'IKP & Budaya KP', 'Sosialisasi ulang SP2KPP ke staf baru', 'Integrasikan ke Lokmin/Orientasi', 'Sosialisasi SP2KPP di Lokmin Juni', 'UDNF Sosialisasi SP2KPP', 'Selesai (100%)']
                    ]
                }],
                subs: []
            },
            { judul: 'CAPAIAN PENYELESAIAN UMPAN BALIK TPCB', intro: 'Rekapitulasi target vs realisasi penyelesaian rekomendasi:', orientation: 'landscape', role: 'capaian', tables: [], subs: [] },
            { judul: 'EVALUASI KETEPATAN (4+1 DIMENSI) DAN KETERLIBATAN LP/LS', intro: 'Evaluasi pendampingan TPCB serta koordinasi klaster internal dan Dinkes:', orientation: 'landscape', role: 'eval4d', tables: [], subs: [] },
            { judul: 'HASIL PEMANTAUAN PROGRES PPS (SMART TOOL T17)', intro: 'Output rekap penyelesaian TPCB & PPS:', orientation: 'landscape', role: 'smarttool', tables: [], subs: [] },
            { judul: 'REALISASI ANGGARAN', intro: 'Kegiatan tidak memerlukan anggaran khusus tambahan:', orientation: 'landscape', role: 'biaya', tables: [], subs: [] },
            { judul: 'ANALISIS KENDALA, RTL DAN PEMANTAUAN BERKELANJUTAN', intro: 'Langkah lanjutan pasca pengiriman laporan balasan TPCB:', orientation: 'landscape', role: 'rtl', tables: [], subs: [] },
            { judul: 'PENUTUP', intro: 'Laporan tindak lanjut ini disampaikan resmi kepada Kepala Dinas Kesehatan Kab. Bondowoso c.q. Ketua TPCB sebagai bukti komitmen perbaikan berkelanjutan UPTD Puskesmas Jambesari.', orientation: 'portrait', role: 'normal', tables: [], subs: [] }
        ],
        capaianModule: { enabled: true, orientation: 'landscape', judul: 'Tabel 2. Capaian Tindak Lanjut Umpan Balik TPCB Semester I', rows: [{ indikator: 'Penyelesaian Rekomendasi Umpan Balik TPCB', satuan: 'Poin', target: 5, realisasi: 5, modeBanding: 'gte', keterangan: '100% (5/5) tuntas' }, { indikator: 'Ketepatan Waktu Laporan TL (<= 30 Hari)', satuan: 'Hari', target: 30, realisasi: 26, modeBanding: 'lte', keterangan: 'Selesai dalam 26 hari' }] },
        eval4DModule: { enabled: true, orientation: 'landscape', judul: 'Tabel 4.1 Evaluasi Ketepatan Pelaksanaan Pembinaan & Tindak Lanjut TPCB', rows: buildDefaultEval4DRows({ metodeRencana: 'Desk review dokumen + telusur lapangan oleh TPCB', metodeRealisasi: 'Sangat efektif menemukan celah teknis sebelum re-akreditasi' }) },
        evalLpLsModule: { enabled: true, orientation: 'landscape', judul: 'Tabel 4.2 Evaluasi Keterlibatan Klaster Internal & TPCB Dinkes', rows: [{ unsur: 'Lintas Program: Seluruh PJ Klaster 1–5 & Tim Mutu', jenis: 'LP', peranRencana: 'Menyiapkan bukti & mengeksekusi perbaikan rekomendasi TPCB', dukunganNyata: 'Seluruh 5 klaster menyelesaikan bukti TL sebelum 15 Juni', hambatan: 'Jadwal verifikasi padat', masukan: 'Lakukan pra-verifikasi internal H-7 sebelum kunjungan TPCB', rtlTl: 'Dijadwalkan pra-verifikasi H-7 pada Semester II' }, { unsur: 'Lintas Sektor: Tim Pembina Cluster Binaan (TPCB) Dinkes', jenis: 'LS', peranRencana: 'Pembinaan terpadu, verifikasi kinerja & pendampingan PPS', dukunganNyata: 'Memberikan catatan tertulis terstruktur & bimbingan PDSA', hambatan: 'Validasi portal ASPAK menunggu antrean kabupaten', masukan: 'Kirim surat permohonan validasi ASPAK kolektif', rtlTl: 'Surat dikirim 2 Juni ' + yr }] },
        smartToolModule: { enabled: true, orientation: 'landscape', toolId: 'T17_PKP_AUDIT_RTM_TPCB', title: 'Tabel 5. Rekap Penyelesaian TPCB & Progres PPS Akreditasi (T17)', summary: '100% (5/5) rekomendasi TPCB tuntas dalam 26 hari kalender.', cols: ['No', 'Indikator TPCB/PPS', 'Target', 'Realisasi', 'Capaian (%)', 'Status'], rows: [['1', 'Tindak Lanjut Umpan Balik TPCB', '5', '5', '100,0%', 'Tuntas'], ['2', 'Keterlibatan PJ Klaster', '5', '5', '100,0%', 'Tuntas']] },
        biayaModule: { enabled: false, orientation: 'landscape', judul: 'Tabel 6. Realisasi Anggaran', catatan: 'Non-anggaran khusus.', rows: [] },
        rtlModule: { enabled: true, orientation: 'landscape', judul: 'Tabel 7. Rencana Pemantauan Pasca Pembinaan TPCB', rows: [{ masalah: 'Menunggu persetujuan akhir validasi ASPAK oleh admin Dinkes', akarMasalah: 'Antrean verifikasi seluruh Puskesmas kabupaten', rtl: 'Koordinasi berkala ke Seksi Yankes Primer Dinkes setiap 2 minggu', realisasiTL: 'Surat & bukti kalibrasi telah diterima Dinkes 2 Juni', pj: 'Pengurus Barang / PJ MFK', targetWaktu: '30 Juni ' + yr, evaluasiTL: 'Dipantau hingga status tervalidasi 100%' }] },
        fotoModule: { enabled: true, orientation: 'portrait', cols: '2', judul: 'DOKUMENTASI FOTO PEMBINAAN TPCB & VERIFIKASI TL', items: [] },
        lampiranOptions: { notulensi: true, daftar_hadir: true, umpan_balik: true, smart_tool: true },
        lampirans: [createTaggedLampiran('notulensi', metaInfo), createTaggedLampiran('daftar_hadir', metaInfo), createTaggedLampiran('umpan_balik', metaInfo), createTaggedLampiran('smart_tool', metaInfo)]
    };
}

// ==========================================================================
// STATE UTAMA 3 MODE LAPORAN (DEFAULT: babNewPage = true & SEMUA LAMPIRAN AKTIF)
// ==========================================================================

function createInitialLapState(mode) {
    var meta = DOC_MODE_META[mode] || DOC_MODE_META.kegiatan;
    var preset = (mode === 'program')
        ? buildPresetLapProgCKG()
        : (mode === 'khusus' ? buildPresetLapKhususSimulasi() : buildPresetLapKegKelasBumil());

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

        // DEFAULT v2.0: SEMUA TERPILIH TERMASUK PISAHKAN ANTAR BAB UTAMA
        showCover: true,
        showKop: true,
        showPengesahan: true,
        showDaftarIsi: true,
        showChecklistEP: true,
        showRingkasan: true,
        showTtdAkhir: true,
        babNewPage: true,
        showFooter: true,

        buktiD: preset.buktiD || [],
        ringkasan: preset.ringkasan || { dasar: '', pelaksanaan: '', sasaran: '', hasil: '', kendala: '', rtl: '', biaya: '' },
        sections: preset.sections || [],
        capaianModule: preset.capaianModule || { enabled: true, orientation: 'landscape', judul: '', rows: [] },
        eval4DModule: preset.eval4DModule || { enabled: true, orientation: 'landscape', judul: 'Tabel 4.1 Evaluasi Ketepatan 4+1 Dimensi', rows: buildDefaultEval4DRows() },
        evalLpLsModule: preset.evalLpLsModule || { enabled: true, orientation: 'landscape', judul: 'Tabel 4.2 Evaluasi Keterlibatan LP & LS', rows: [] },
        smartToolModule: preset.smartToolModule || { enabled: true, orientation: 'landscape', toolId: '', title: '', summary: '', cols: [], rows: [] },
        biayaModule: preset.biayaModule || { enabled: true, orientation: 'landscape', judul: '', catatan: '', rows: [] },
        rtlModule: preset.rtlModule || { enabled: true, orientation: 'landscape', judul: '', rows: [] },
        fotoModule: preset.fotoModule || { enabled: true, orientation: 'portrait', cols: '2', judul: 'DOKUMENTASI FOTO KEGIATAN', items: [] },
        lampiranOptions: preset.lampiranOptions || { notulensi: true, daftar_hadir: true, umpan_balik: true, smart_tool: true },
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

// ==========================================================================
// AUTO-SAVE LOKAL (LOCALSTORAGE)
// ==========================================================================

function scheduleAutoSave() {
    clearTimeout(autoSaveTimer);
    autoSaveTimer = setTimeout(saveDraftToLocalStorage, 500);
}

function saveDraftToLocalStorage() {
    try {
        var payload = {
            version: '2.0',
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

        try {
            localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(payload));
        } catch (quotaErr) {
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
            stEl.innerHTML = '<i class="fa-solid fa-circle-check"></i> Draf v2.0 tersimpan otomatis (' + hhmm + ')';
        }
    } catch (e) {}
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
    if (!confirm('Kembalikan draf mode "' + DOC_MODE_META[currentDocMode].label + '" ke preset v2.0 bawaan?')) return;
    laporanStates[currentDocMode] = createInitialLapState(currentDocMode);
    saveDraftToLocalStorage();
    if (typeof loadLapFormFromState === 'function') loadLapFormFromState();
    if (typeof syncSmartToolsForActiveCatalog === 'function') syncSmartToolsForActiveCatalog();
    if (typeof updatePreview === 'function') updatePreview('kop-cover');
}

// ==========================================================================
// INISIALISASI & SWITCHER NAVBAR
// ==========================================================================

window.addEventListener('DOMContentLoaded', function () {
    loadLayoutPreferences();
    restoreLocalDraftIfAny();

    applySidebarLayoutState();
    initWorkspaceSplitter();
    applyPaperSizeStyles(currentPaperSize);
    applyFontStyles();
    applyLineSpacingStyles(currentLineSpacing);
    syncZoomButtonsUI();
    syncDocModeButtonsUI();

    if (typeof initSmartToolsModule === 'function') initSmartToolsModule();
    if (typeof loadLapFormFromState === 'function') loadLapFormFromState();
    if (typeof updatePreview === 'function') updatePreview();
    if (typeof initSidebarFocusTracking === 'function') initSidebarFocusTracking();
    if (typeof initAiAssistantUI === 'function') initAiAssistantUI();

    // Muat paralel seluruh 12 CSV relasional (10 + 2)
    loadAllRelationalCSVsFromAssets();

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
    if (typeof syncSmartToolsForActiveCatalog === 'function') syncSmartToolsForActiveCatalog();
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
    requestAnimationFrame(function () { window.print(); });
}
