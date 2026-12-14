// ==========================================================================
// Laporan Kegiatan Akreditasi Puskesmas Builder Pro v1.1 by Anwar Hidayat
// Modul 2/4: Navigator 2-Arah CSV Standar Akreditasi, Sinkronisasi Form,
//            Checklist Bukti D, Builder Bab/Sub-Bab/Tabel, Kalkulator
//            Capaian & Biaya, Matriks RTL, Kompresor Foto Canvas & UDNF
// ==========================================================================

var MODULE_LABELS = {
    capaian: 'Capaian Target vs Realisasi',
    biaya: 'Realisasi Anggaran & SPJ',
    rtl: 'Analisis Masalah & RTL/TL',
    foto: 'Dokumentasi Foto',
    udnf: 'Bukti UDNF / Lampiran'
};

// ==========================================================================
// BAGIAN 1: NAVIGATOR 2-ARAH CSV STANDAR AKREDITASI (KMK 165/2023 x ILP)
// ==========================================================================

function setGuidanceDirection(dir) {
    currentGuidanceDir = (dir === 'by_ep') ? 'by_ep' : 'by_klaster';

    var tabK = document.getElementById('tabDirByKlaster');
    var tabE = document.getElementById('tabDirByEP');
    var wrapK = document.getElementById('filterByKlasterWrap');
    var wrapE = document.getElementById('filterByBabWrap');

    if (tabK) tabK.classList.toggle('active', currentGuidanceDir === 'by_klaster');
    if (tabE) tabE.classList.toggle('active', currentGuidanceDir === 'by_ep');
    if (wrapK) wrapK.style.display = (currentGuidanceDir === 'by_klaster') ? 'block' : 'none';
    if (wrapE) wrapE.style.display = (currentGuidanceDir === 'by_ep') ? 'block' : 'none';

    onCatalogFilterChange();
}

function clearCatalogSearch() {
    var inp = document.getElementById('catalogSearchInput');
    if (inp) inp.value = '';
    onCatalogFilterChange();
    if (inp) inp.focus();
}

function getFilteredCatalogItems() {
    var source = accreditationCatalog.length ? accreditationCatalog : FALLBACK_CATALOG_ENTRIES;
    var q = (document.getElementById('catalogSearchInput') ? document.getElementById('catalogSearchInput').value : '').trim().toLowerCase();
    var klasterVal = document.getElementById('lapBidangFilter') ? document.getElementById('lapBidangFilter').value : 'all';
    var babVal = document.getElementById('lapBabFilter') ? document.getElementById('lapBabFilter').value : 'all';

    var clearBtn = document.getElementById('btnClearCatalogSearch');
    if (clearBtn) clearBtn.style.display = q ? 'inline-flex' : 'none';

    var tokens = q ? q.split(/\s+/).filter(Boolean) : [];

    return source.filter(function (item) {
        if (currentGuidanceDir === 'by_klaster' && klasterVal !== 'all') {
            if (item.klaster_ilp !== klasterVal) return false;
        }
        if (currentGuidanceDir === 'by_ep' && babVal !== 'all') {
            if (String(item.bab || '').indexOf(babVal) === -1) return false;
        }
        if (tokens.length > 0) {
            var haystack = [
                item.id_katalog, item.bab, item.standar, item.kriteria, item.ep_kode,
                item.label_klaster, item.nama_laporan, item.ringkasan_standar,
                item.kata_kunci_cari, item.template_tabel_judul
            ].join(' ').toLowerCase();
            for (var t = 0; t < tokens.length; t++) {
                if (haystack.indexOf(tokens[t]) === -1) return false;
            }
        }
        return true;
    });
}

function onCatalogFilterChange() {
    var sel = document.getElementById('lapTopikPanduan');
    var countEl = document.getElementById('catalogMatchCount');
    if (!sel) return;

    var prevSelectedId = sel.value || (getActiveLap().catalogId || '');
    var items = getFilteredCatalogItems();

    if (countEl) countEl.textContent = String(items.length);

    if (items.length === 0) {
        sel.innerHTML = '<option value="">-- Tidak ada standar yang cocok dengan kata kunci --</option>';
        renderGuidanceDetails();
        return;
    }

    var html = '';
    var hasPrev = false;
    for (var i = 0; i < items.length; i++) {
        var it = items[i];
        if (it.id_katalog === prevSelectedId) hasPrev = true;
        var optLabel = (currentGuidanceDir === 'by_ep')
            ? ('[' + it.bab + ' • ' + it.ep_kode + '] ' + it.nama_laporan)
            : ('[' + it.label_klaster.split('—')[0].trim() + '] ' + it.nama_laporan + ' (' + it.kriteria + ')');
        html += '<option value="' + escapeHtml(it.id_katalog) + '">' + escapeHtml(optLabel) + '</option>';
    }
    sel.innerHTML = html;

    if (hasPrev) sel.value = prevSelectedId;
    else sel.selectedIndex = 0;

    renderGuidanceDetails();
}

function getSelectedCatalogItem() {
    var sel = document.getElementById('lapTopikPanduan');
    if (!sel || !sel.value) return null;
    return findCatalogById(sel.value);
}

function renderGuidanceDetails() {
    var box = document.getElementById('lapGuidanceBox');
    if (!box) return;
    var item = getSelectedCatalogItem();

    if (!item) {
        box.innerHTML = '<div class="help-text" style="text-align:center; padding:12px 6px;">Tidak ada standar akreditasi yang cocok. Hapus kata kunci pencarian atau pilih "Semua Klaster / Semua Bab".</div>';
        return;
    }

    var modeMeta = DOC_MODE_META[item.mode_laporan] || DOC_MODE_META.kegiatan;

    var modHtml = (item.modul_aktif || []).map(function (m) {
        return '<span class="bp-mod-chip"><i class="fa-solid fa-check"></i> ' + escapeHtml(MODULE_LABELS[m] || m) + '</span>';
    }).join('');

    var colHtml = (item.template_tabel_kolom || []).map(function (c) {
        return '<span class="bp-col-chip">' + escapeHtml(c) + '</span>';
    }).join('');

    var buktiHtml = (item.bukti_d_wajib || []).map(function (b) {
        return '<li>' + escapeHtml(b) + '</li>';
    }).join('');

    box.innerHTML =
        '<div class="bp-badges">' +
            '<span class="bp-badge bp-badge-ep"><i class="fa-solid fa-bookmark"></i> ' + escapeHtml(item.bab + ' • ' + item.ep_kode) + '</span>' +
            '<span class="bp-badge bp-badge-rdows">RDOWS: ' + escapeHtml(item.kode_rdows) + '</span>' +
            '<span class="bp-badge bp-badge-mode">Mode: ' + escapeHtml(modeMeta.label) + '</span>' +
            '<span class="bp-badge bp-badge-klaster">' + escapeHtml(item.label_klaster) + '</span>' +
        '</div>' +
        '<div class="bp-title">' + escapeHtml(item.nama_laporan) + '</div>' +
        '<div class="bp-summary">' + escapeHtml(item.ringkasan_standar) + '</div>' +

        '<div class="bp-section">' +
            '<div class="bp-section-title"><i class="fa-solid fa-cubes"></i> 1. Modul Otomatis &amp; Bentuk Tabel Spesifik</div>' +
            '<div class="bp-mod-chips">' + modHtml + '</div>' +
            '<div style="margin-top:4px; font-size:0.69rem; font-weight:600; color:#334155;">' + escapeHtml(item.template_tabel_judul || 'Tabel Data Utama') + ':</div>' +
            '<div class="bp-col-chips">' + colHtml + '</div>' +
        '</div>' +

        '<div class="bp-section">' +
            '<div class="bp-section-title"><i class="fa-solid fa-list-check"></i> 2. Bukti Dokumen Wajib (Kode D) Agar Lolos Survei</div>' +
            '<ul class="bp-list">' + buktiHtml + '</ul>' +
        '</div>' +

        '<div class="bp-section">' +
            '<div class="bp-section-title"><i class="fa-solid fa-calculator"></i> 3. Cara Mengisi &amp; Rumus Perhitungan</div>' +
            '<div class="bp-calc-box">' + escapeHtml(item.cara_isi_dan_hitung) + '</div>' +
        '</div>' +

        '<div class="bp-section">' +
            '<div class="bp-section-title"><i class="fa-solid fa-route"></i> 4. Alur Pelaporan &amp; Pertanggungjawaban</div>' +
            '<div class="bp-flow-box">' +
                '<div><strong>Alur:</strong> ' + escapeHtml(item.alur_pelaporan) + '</div>' +
                '<div style="margin-top:3px;"><strong>Pertanggungjawaban:</strong> ' + escapeHtml(item.pertanggungjawaban) + '</div>' +
            '</div>' +
        '</div>';
}

function buildSkeletonSectionsFromCatalog(item) {
    var yr = getDefaultYear();
    var mods = item.modul_aktif || [];
    var hasCapaian = mods.indexOf('capaian') >= 0;
    var hasBiaya = mods.indexOf('biaya') >= 0;
    var hasRtl = mods.indexOf('rtl') >= 0;

    var cols = (item.template_tabel_kolom && item.template_tabel_kolom.length)
        ? item.template_tabel_kolom.slice()
        : ['No', 'Uraian', 'Target', 'Realisasi', 'Keterangan'];
    var sampleRow = cols.map(function (c, idx) {
        if (idx === 0) return '1';
        return '[Isi ' + c + ']';
    });

    var sections = [
        {
            judul: 'PENDAHULUAN',
            intro: 'Laporan ini disusun sebagai bukti pelaksanaan dan pertanggungjawaban (Kode D) dalam rangka pemenuhan Standar Akreditasi Puskesmas KMK HK.01.07/MENKES/165/2023 pada ' + item.bab + ' Standar ' + item.standar + ' Kriteria ' + item.kriteria + ' (' + item.ep_kode + ') yang terintegrasi dengan penyelenggaraan Integrasi Layanan Primer (ILP) Tahun ' + yr + '.\n\nRuang lingkup standar: ' + item.ringkasan_standar,
            orientation: 'portrait',
            role: 'normal',
            tables: [],
            subs: [
                {
                    judul: 'Dasar Hukum dan Acuan',
                    isi: '1. Undang-Undang Nomor 17 Tahun 2023 tentang Kesehatan dan PP Nomor 28 Tahun 2024.\n2. Peraturan Menteri Kesehatan Nomor 34 Tahun 2022 tentang Akreditasi Puskesmas dan KMK Nomor HK.01.07/MENKES/165/2023 (' + item.bab + ' — ' + item.ep_kode + ').\n3. Peraturan Menteri Kesehatan Nomor 19 Tahun 2024 tentang Penyelenggaraan Puskesmas (ILP) serta kebijakan Program Cek Kesehatan Gratis (CKG).\n4. RPK dan KAK/KAP terkait pada ' + item.label_klaster + ' Tahun ' + yr + '.',
                    orientation: 'inherit',
                    tables: []
                },
                {
                    judul: 'Tujuan Pelaporan',
                    isi: '1. Mendokumentasikan realisasi pelaksanaan kegiatan/program sesuai jadwal, sasaran, dan standar prosedur operasional.\n2. Menyajikan hasil pengukuran capaian indikator, analisis data, dan evaluasi hambatan.\n3. Merumuskan Rencana Tindak Lanjut (RTL) dan bukti perbaikan berkelanjutan (siklus PDCA/PDSA).',
                    orientation: 'inherit',
                    tables: []
                }
            ]
        },
        {
            judul: 'PELAKSANAAN DAN REKAPITULASI DATA UTAMA',
            intro: 'Pelaksanaan kegiatan/program pada ' + item.label_klaster + ' didokumentasikan menggunakan matriks standar berikut (Panduan pengisian & rumus: ' + item.cara_isi_dan_hitung + '):',
            orientation: cols.length >= 6 ? 'landscape' : 'portrait',
            role: 'normal',
            tables: [
                {
                    judul: item.template_tabel_judul || ('Tabel 1. Rekapitulasi Data ' + item.nama_laporan),
                    cols: cols,
                    rows: [sampleRow]
                }
            ],
            subs: []
        }
    ];

    if (hasCapaian) {
        sections.push({
            judul: 'HASIL DAN CAPAIAN INDIKATOR (TARGET VS REALISASI)',
            intro: 'Perbandingan target yang ditetapkan terhadap realisasi capaian disajikan secara terukur pada tabel berikut:',
            orientation: 'landscape',
            role: 'capaian',
            tables: [],
            subs: []
        });
    }

    if (hasBiaya) {
        sections.push({
            judul: 'REALISASI ANGGARAN DAN PERTANGGUNGJAWABAN BIAYA',
            intro: 'Realisasi penggunaan anggaran dibandingkan terhadap pagu DPA/RBA/KAK disajikan sebagai berikut:',
            orientation: 'landscape',
            role: 'biaya',
            tables: [],
            subs: []
        });
    }

    if (hasRtl) {
        sections.push({
            judul: 'EVALUASI, ANALISIS MASALAH DAN RENCANA TINDAK LANJUT (PDCA/PDSA)',
            intro: 'Berdasarkan hasil evaluasi capaian, temuan lapangan, dan umpan balik sasaran, disusun analisis akar masalah serta Rencana Tindak Lanjut (RTL) berikut:',
            orientation: 'landscape',
            role: 'rtl',
            tables: [],
            subs: []
        });
    }

    sections.push({
        judul: 'PENUTUP',
        intro: 'Demikian ' + item.nama_laporan + ' ini disusun dengan sebenar-benarnya sebagai bukti pemenuhan standar akreditasi (' + item.ep_kode + '). Alur tindak lanjut dan pelaporan: ' + item.alur_pelaporan,
        orientation: 'portrait',
        role: 'normal',
        tables: [],
        subs: []
    });

    return sections;
}

function applySelectedGuidanceToReport(skipConfirm) {
    var item = getSelectedCatalogItem();
    if (!item) {
        alert('Pilih terlebih dahulu salah satu laporan / EP pada Navigator 2-Arah.');
        return false;
    }

    if (!skipConfirm) {
        var msg = 'Terapkan cetak biru standar "' + item.nama_laporan + '" (' + item.bab + ' — ' + item.ep_kode + ') ke laporan aktif?\n\n' +
            'Aplikasi akan otomatis menyesuaikan:\n' +
            '• Mode Laporan (' + (DOC_MODE_META[item.mode_laporan] ? DOC_MODE_META[item.mode_laporan].label : item.mode_laporan) + ')\n' +
            '• Pemetaan EP, Checklist Bukti Kode D & Alur Pertanggungjawaban\n' +
            '• Modul Aktif (Capaian/Biaya/RTL/Foto) & Bentuk Tabel Spesifik Standar';
        if (!confirm(msg)) return false;
    }

    // Pindah otomatis ke mode laporan yang paling sesuai dengan standar CSV
    if (DOC_MODE_META[item.mode_laporan] && currentDocMode !== item.mode_laporan) {
        currentDocMode = item.mode_laporan;
        syncDocModeButtonsUI();
    }

    var lap = getActiveLap();
    var meta = DOC_MODE_META[currentDocMode] || DOC_MODE_META.kegiatan;
    var mods = item.modul_aktif || [];

    lap.docKind = meta.docKind;
    lap.shortKind = meta.shortKind;
    lap.catalogId = item.id_katalog;
    lap.judul = item.nama_laporan.toUpperCase();
    lap.subjudul = item.label_klaster + ' • Pemenuhan ' + item.bab + ' Standar ' + item.standar;
    lap.kodeEP = item.bab + ' — Standar ' + item.standar + ', Kriteria ' + item.kriteria + ' • ' + item.ep_kode;
    lap.kodeRDOWS = item.kode_rdows || 'D, W';
    lap.klaster = item.label_klaster;
    lap.penyusun = item.label_klaster;
    lap.alurTanggungJawab = 'Alur: ' + item.alur_pelaporan + ' | ' + item.pertanggungjawaban;
    lap.caraIsiHitung = item.cara_isi_dan_hitung || '';

    lap.buktiD = (item.bukti_d_wajib || []).map(function (txt) {
        return { text: txt, checked: true };
    });

    lap.ringkasan = {
        dasar: 'Disusun untuk memenuhi ' + lap.kodeEP + ' (' + item.kode_rdows + ') serta RPK/KAK Tahun ' + (lap.tahunAnggaran || getDefaultYear()) + '.',
        pelaksanaan: 'Dilaksanakan pada ' + (lap.periodePelaksanaan || 'periode berjalan') + ' di ' + (lap.lokasi || 'wilayah kerja Puskesmas') + ' oleh ' + item.label_klaster + '.',
        sasaran: '[Isi target sasaran vs realisasi kehadiran/cakupan sesuai data lapangan]',
        hasil: '[Isi ringkasan capaian utama & output sesuai rumus: ' + (item.cara_isi_dan_hitung || '').slice(0, 140) + '...]',
        kendala: '[Isi kendala lapangan dan analisis akar masalah]',
        rtl: '[Isi rencana tindak lanjut perbaikan siklus PDCA/PDSA berikutnya]',
        biaya: (mods.indexOf('biaya') >= 0) ? '[Gunakan tombol Sinkron Otomatis setelah mengisi Tabel Realisasi Biaya]' : 'Kegiatan terintegrasi operasional rutin / non-anggaran khusus.'
    };

    lap.sections = buildSkeletonSectionsFromCatalog(item);

    lap.capaianModule.enabled = (mods.indexOf('capaian') >= 0);
    lap.capaianModule.judul = 'Tabel 2. Capaian Indikator Kinerja / Output — ' + item.nama_laporan;
    if (!lap.capaianModule.rows || lap.capaianModule.rows.length === 0) {
        lap.capaianModule.rows = [
            { indikator: 'Kesesuaian Pelaksanaan terhadap Jadwal & Standar ' + item.kriteria, satuan: '%', target: 100, realisasi: 100, modeBanding: 'gte', keterangan: 'Terlaksana sesuai jadwal & SOP' },
            { indikator: 'Capaian Indikator Utama ' + item.nama_laporan, satuan: '%', target: 85, realisasi: 85, modeBanding: 'gte', keterangan: 'Sesuaikan dengan hasil perhitungan rumus standar' }
        ];
    }

    lap.biayaModule.enabled = (mods.indexOf('biaya') >= 0);
    if (lap.biayaModule.enabled && (!lap.biayaModule.rows || lap.biayaModule.rows.length === 0)) {
        lap.biayaModule.rows = [
            { uraian: 'Komponen Belanja / Operasional Kegiatan', sumberDana: 'BOK', pagu: 0, realisasi: 0, keterangan: 'Sesuai SPJ & DPA' }
        ];
    }

    lap.rtlModule.enabled = (mods.indexOf('rtl') >= 0);
    lap.rtlModule.judul = 'Tabel Analisis Masalah, RTL & Tindak Lanjut (' + item.ep_kode + ')';
    if (!lap.rtlModule.rows || lap.rtlModule.rows.length === 0) {
        lap.rtlModule.rows = [
            { masalah: '[Uraikan temuan / gap capaian]', akarMasalah: '[Analisis penyebab / 5 Whys]', rtl: '[Langkah perbaikan terukur]', pj: item.label_klaster, targetWaktu: 'Bulan berikutnya', statusTL: 'Direncanakan' }
        ];
    }

    lap.fotoModule.enabled = (mods.indexOf('foto') >= 0);
    lap.fotoModule.judul = 'DOKUMENTASI FOTO — ' + item.nama_laporan.toUpperCase();

    scheduleAutoSave();
    loadLapFormFromState();
    updatePreview('pemetaan-ep');
    return true;
}

function openAiModalWithSelectedCatalog() {
    var item = getSelectedCatalogItem();
    var lap = getActiveLap();

    if (item && lap.catalogId !== item.id_katalog) {
        var applied = applySelectedGuidanceToReport(false);
        if (!applied) return;
    }

    if (typeof openAiModal === 'function') {
        openAiModal(item || findCatalogById(getActiveLap().catalogId));
    }
}

// ==========================================================================
// BAGIAN 2: SINKRONISASI FORM SIDEBAR & PRESET LENGKAP
// ==========================================================================

function loadLapFormFromState() {
    var lap = getActiveLap();
    var meta = DOC_MODE_META[currentDocMode] || DOC_MODE_META.kegiatan;

    syncSlotSectionOrientationsFromModules(lap);

    var headerIcon = currentDocMode === 'program' ? 'fa-chart-line'
        : (currentDocMode === 'khusus' ? 'fa-triangle-exclamation' : 'fa-clipboard-check');
    document.getElementById('panelLapHeader').innerHTML =
        '<i class="fa-solid ' + headerIcon + '"></i> Konten ' + escapeHtml(meta.docKind);

    document.getElementById('lblLapJudul').textContent = 'Judul ' + meta.docKind;
    document.getElementById('lblLapNomor').textContent =
        'Pengaturan Nomor Laporan (Default: 400.7/{no}/430.9.3.15/' + getDefaultYear() + ')';

    // Banner standar EP aktif
    var banner = document.getElementById('activeCatalogBanner');
    if (banner) {
        if (lap.kodeEP) {
            banner.style.display = 'block';
            banner.innerHTML =
                '<div><strong><i class="fa-solid fa-shield-halved"></i> Standar Akreditasi Aktif:</strong> ' + escapeHtml(lap.kodeEP) +
                (lap.kodeRDOWS ? (' <span class="bp-badge bp-badge-rdows" style="margin-left:4px;">RDOWS: ' + escapeHtml(lap.kodeRDOWS) + '</span>') : '') + '</div>' +
                (lap.caraIsiHitung ? ('<div style="margin-top:4px; font-size:0.69rem;"><strong><i class="fa-solid fa-calculator"></i> Panduan Hitung:</strong> ' + escapeHtml(lap.caraIsiHitung) + '</div>') : '');
        } else {
            banner.style.display = 'none';
        }
    }

    // Preset cepat sesuai 3 mode
    var presetHtml = '';
    if (currentDocMode === 'kegiatan') {
        presetHtml =
            '<button type="button" class="btn btn-sm btn-outline" style="width:auto;" onclick="applyLapPreset(\'keg-kelas-bumil\')"><i class="fa-solid fa-person-pregnant"></i> Preset ILP: Kelas Ibu Hamil (2.6.3)</button>' +
            '<button type="button" class="btn btn-sm btn-outline" style="width:auto;" onclick="applyLapPreset(\'keg-lokmin-ls\')"><i class="fa-solid fa-handshake"></i> Preset KMP: Lokmin Lintas Sektor (1.6.2)</button>';
    } else if (currentDocMode === 'program') {
        presetHtml =
            '<button type="button" class="btn btn-sm btn-outline" style="width:auto;" onclick="applyLapPreset(\'prog-ckg\')"><i class="fa-solid fa-heart-pulse"></i> Preset CKG Pengganti PIS-PK (2.5)</button>' +
            '<button type="button" class="btn btn-sm btn-outline" style="width:auto;" onclick="applyLapPreset(\'prog-mutu\')"><i class="fa-solid fa-award"></i> Preset Mutu: INM &amp; PDSA (5.1)</button>';
    } else {
        presetHtml =
            '<button type="button" class="btn btn-sm btn-outline" style="width:auto;" onclick="applyLapPreset(\'khusus-simulasi\')"><i class="fa-solid fa-fire-extinguisher"></i> Preset MFK: Simulasi Kebakaran/HVA (1.4.4-5)</button>' +
            '<button type="button" class="btn btn-sm btn-outline" style="width:auto;" onclick="applyLapPreset(\'khusus-tpcb\')"><i class="fa-solid fa-building-shield"></i> Preset TPCB: Tindak Lanjut Dinkes (1.7.1)</button>';
    }
    document.getElementById('lapPresetBar').innerHTML = presetHtml;

    // Identitas dokumen
    document.getElementById('lapJudul').value = lap.judul || '';
    document.getElementById('lapSubjudul').value = lap.subjudul || '';
    document.getElementById('lapKodeDepan').value = lap.kodeDepan || '';
    document.getElementById('lapNoUrut').value = lap.noUrut || '';
    document.getElementById('lapKodeUnit').value = lap.kodeUnit || '';
    document.getElementById('lapTahun').value = lap.tahun || '';
    document.getElementById('lapNomorLengkap').value = lap.nomorLengkap || assembleNomor(lap.kodeDepan, lap.noUrut, lap.kodeUnit, lap.tahun);
    document.getElementById('lapNoAcuan').value = lap.noAcuan || '';
    document.getElementById('lapKodeEP').value = lap.kodeEP || '';
    document.getElementById('lapTahunAnggaran').value = lap.tahunAnggaran || getDefaultYear();
    document.getElementById('lapTanggal').value = lap.tanggal || getTodayISO();
    document.getElementById('lapPeriodePelaksanaan').value = lap.periodePelaksanaan || '';
    document.getElementById('lapLokasi').value = lap.lokasi || '';
    document.getElementById('lapKlaster').value = lap.klaster || '';
    document.getElementById('lapSumberDana').value = lap.sumberDana || '';
    document.getElementById('lapPenyusun').value = lap.penyusun || '';
    document.getElementById('lapJabatanPenyusun').value = lap.jabatanPenyusun || '';
    document.getElementById('lapNamaPenyusun').value = lap.namaPenyusun || '';
    document.getElementById('lapNipPenyusun').value = lap.nipPenyusun || '';
    document.getElementById('lapAlurTanggungJawab').value = lap.alurTanggungJawab || '';

    // Tata letak & flags
    document.getElementById('lapHeadingStyle').value = lap.headingStyle || 'bab';
    document.getElementById('lapShowCover').checked = !!lap.showCover;
    document.getElementById('lapShowKop').checked = !!lap.showKop;
    document.getElementById('lapShowPengesahan').checked = !!lap.showPengesahan;
    document.getElementById('lapShowDaftarIsi').checked = !!lap.showDaftarIsi;
    document.getElementById('lapShowChecklistEP').checked = !!lap.showChecklistEP;
    document.getElementById('lapShowRingkasan').checked = !!lap.showRingkasan;
    document.getElementById('lapShowTtdAkhir').checked = !!lap.showTtdAkhir;
    document.getElementById('lapBabNewPage').checked = !!lap.babNewPage;
    document.getElementById('lapShowFooter').checked = !!lap.showFooter;

    // Ringkasan Eksekutif PDCA/PDSA
    var rk = lap.ringkasan || {};
    document.getElementById('lapSumDasar').value = rk.dasar || '';
    document.getElementById('lapSumPelaksanaan').value = rk.pelaksanaan || '';
    document.getElementById('lapSumSasaran').value = rk.sasaran || '';
    document.getElementById('lapSumHasil').value = rk.hasil || '';
    document.getElementById('lapSumKendala').value = rk.kendala || '';
    document.getElementById('lapSumRtl').value = rk.rtl || '';
    document.getElementById('lapSumBiaya').value = rk.biaya || '';

    // 4 Modul terstruktur
    document.getElementById('lapUseCapaianModule').checked = !!(lap.capaianModule && lap.capaianModule.enabled);
    document.getElementById('lapCapaianOrient').value = normalizeOrientation(lap.capaianModule && lap.capaianModule.orientation, false);
    document.getElementById('lapCapaianJudul').value = (lap.capaianModule && lap.capaianModule.judul) || '';

    document.getElementById('lapUseBiayaModule').checked = !!(lap.biayaModule && lap.biayaModule.enabled);
    document.getElementById('lapBiayaOrient').value = normalizeOrientation(lap.biayaModule && lap.biayaModule.orientation, false);
    document.getElementById('lapBiayaJudul').value = (lap.biayaModule && lap.biayaModule.judul) || '';
    document.getElementById('lapBiayaCatatan').value = (lap.biayaModule && lap.biayaModule.catatan) || '';

    document.getElementById('lapUseRtlModule').checked = !!(lap.rtlModule && lap.rtlModule.enabled);
    document.getElementById('lapRtlOrient').value = normalizeOrientation(lap.rtlModule && lap.rtlModule.orientation, false);
    document.getElementById('lapRtlJudul').value = (lap.rtlModule && lap.rtlModule.judul) || '';

    document.getElementById('lapUseFotoModule').checked = !!(lap.fotoModule && lap.fotoModule.enabled);
    document.getElementById('lapFotoOrient').value = normalizeOrientation(lap.fotoModule && lap.fotoModule.orientation, false);
    document.getElementById('lapFotoCols').value = (lap.fotoModule && lap.fotoModule.cols === '1') ? '1' : '2';
    document.getElementById('lapFotoJudul').value = (lap.fotoModule && lap.fotoModule.judul) || '';

    toggleLapExtraSections();
    renderBuktiDBuilder();
    renderLapSectionsBuilder();
    renderCapaianRowsBuilder();
    renderBiayaRowsBuilder();
    renderRtlRowsBuilder();
    renderFotoItemsBuilder();
    renderLapLampiransBuilder();
    updateCapaianSummaryDisplay();
    updateBiayaTotalDisplay();
}

function toggleLapExtraSections() {
    var lap = getActiveLap();
    document.getElementById('lapChecklistEpWrap').style.display = lap.showChecklistEP ? 'block' : 'none';
    document.getElementById('lapRingkasanWrap').style.display = lap.showRingkasan ? 'block' : 'none';
    document.getElementById('lapCapaianModuleWrap').style.display = (lap.capaianModule && lap.capaianModule.enabled) ? 'block' : 'none';
    document.getElementById('lapBiayaModuleWrap').style.display = (lap.biayaModule && lap.biayaModule.enabled) ? 'block' : 'none';
    document.getElementById('lapRtlModuleWrap').style.display = (lap.rtlModule && lap.rtlModule.enabled) ? 'block' : 'none';
    document.getElementById('lapFotoModuleWrap').style.display = (lap.fotoModule && lap.fotoModule.enabled) ? 'block' : 'none';
}

function updateActiveField(field, val, focusTarget) {
    getActiveLap()[field] = val;
    scheduleAutoSave();
    updatePreview(focusTarget);
}

function toggleLapFlag(flag, checked, focusTarget) {
    getActiveLap()[flag] = !!checked;
    scheduleAutoSave();
    updatePreview(focusTarget);
}

function updateRingkasanField(key, val) {
    var lap = getActiveLap();
    if (!lap.ringkasan) lap.ringkasan = {};
    lap.ringkasan[key] = val;
    scheduleAutoSave();
    updatePreview('ringkasan-pdca');
}

function syncNomorLapFromParts() {
    var lap = getActiveLap();
    lap.kodeDepan = document.getElementById('lapKodeDepan').value;
    lap.noUrut = document.getElementById('lapNoUrut').value;
    lap.kodeUnit = document.getElementById('lapKodeUnit').value;
    lap.tahun = document.getElementById('lapTahun').value;
    lap.isManualNomor = false;
    lap.nomorLengkap = assembleNomor(lap.kodeDepan, lap.noUrut, lap.kodeUnit, lap.tahun);
    document.getElementById('lapNomorLengkap').value = lap.nomorLengkap;
    scheduleAutoSave();
    updatePreview('kop-cover');
}

function onManualNomorLapInput() {
    var lap = getActiveLap();
    lap.isManualNomor = true;
    lap.nomorLengkap = document.getElementById('lapNomorLengkap').value;
    scheduleAutoSave();
    updatePreview('kop-cover');
}

function resetNomorLapAuto() {
    var lap = getActiveLap();
    if (!(lap.tahun || '').trim()) lap.tahun = getDefaultYear();
    document.getElementById('lapTahun').value = lap.tahun;
    syncNomorLapFromParts();
}

function applyLapPreset(presetName) {
    if (!confirm('Muat preset laporan lengkap ini? Seluruh isian pada mode aktif akan diganti sesuai preset.')) return;
    var data = null;
    if (presetName === 'keg-kelas-bumil') data = buildPresetLapKegKelasBumil();
    else if (presetName === 'keg-lokmin-ls') data = buildPresetLapKegLokminLS();
    else if (presetName === 'prog-ckg') data = buildPresetLapProgCKG();
    else if (presetName === 'prog-mutu') data = buildPresetLapProgMutu();
    else if (presetName === 'khusus-simulasi') data = buildPresetLapKhususSimulasi();
    else if (presetName === 'khusus-tpcb') data = buildPresetLapKhususTPCB();
    if (!data) return;

    var lap = getActiveLap();
    Object.keys(data).forEach(function (k) {
        lap[k] = data[k];
    });

    scheduleAutoSave();
    loadLapFormFromState();
    updatePreview('kop-cover');
}

// ==========================================================================
// BAGIAN 3: BUILDER CHECKLIST BUKTI DOKUMEN AKREDITASI (KODE D)
// ==========================================================================

function addBuktiDItem() {
    var lap = getActiveLap();
    if (!lap.buktiD) lap.buktiD = [];
    lap.buktiD.push({ text: '', checked: true });
    scheduleAutoSave();
    renderBuktiDBuilder();
    updatePreview('pemetaan-ep');
}

function removeBuktiDItem(idx) {
    var lap = getActiveLap();
    if (!lap.buktiD) return;
    lap.buktiD.splice(idx, 1);
    scheduleAutoSave();
    renderBuktiDBuilder();
    updatePreview('pemetaan-ep');
}

function toggleBuktiDItem(idx, checked) {
    var lap = getActiveLap();
    if (!lap.buktiD || !lap.buktiD[idx]) return;
    lap.buktiD[idx].checked = !!checked;
    scheduleAutoSave();
    updatePreview('pemetaan-ep');
}

function updateBuktiDText(idx, val) {
    var lap = getActiveLap();
    if (!lap.buktiD || !lap.buktiD[idx]) return;
    lap.buktiD[idx].text = val;
    scheduleAutoSave();
    updatePreview('pemetaan-ep');
}

function renderBuktiDBuilder() {
    var el = document.getElementById('lapBuktiDContainer');
    if (!el) return;
    var items = getActiveLap().buktiD || [];
    if (items.length === 0) {
        el.innerHTML = '<div class="help-text" style="font-style:italic;">Belum ada daftar bukti Kode D. Pilih standar di Navigator 2-Arah atau klik "+ Bukti".</div>';
        return;
    }

    var html = '';
    for (var i = 0; i < items.length; i++) {
        var it = items[i];
        html += '<div class="bukti-d-row" data-focus-target="pemetaan-ep">' +
            '<input type="checkbox" data-focus-target="pemetaan-ep"' + (it.checked ? ' checked' : '') + ' onchange="toggleBuktiDItem(' + i + ',this.checked)" title="Tandai bukti tersedia/terlampir">' +
            '<input type="text" data-focus-target="pemetaan-ep" value="' + escapeHtml(it.text || '') + '" placeholder="Nama dokumen bukti (mis. UDNF / Rekap ASIK / Daftar Tilik)..." oninput="updateBuktiDText(' + i + ',this.value)">' +
            '<button type="button" class="btn btn-xs btn-danger" onclick="removeBuktiDItem(' + i + ')" title="Hapus"><i class="fa-solid fa-xmark"></i></button>' +
        '</div>';
    }
    el.innerHTML = html;
}

// ==========================================================================
// BAGIAN 4: BUILDER UNIVERSAL TABEL DINAMIS (BAB, SUB-BAB, & LAMPIRAN)
// ==========================================================================

function resolveTableArray(scope, a, b) {
    var lap = getActiveLap();
    if (scope === 'lapsect') {
        var sec = lap.sections[a];
        if (!sec) return null;
        if (!sec.tables) sec.tables = [];
        return sec.tables;
    }
    if (scope === 'lapsub') {
        var sec2 = lap.sections[a];
        if (!sec2 || !sec2.subs || !sec2.subs[b]) return null;
        if (!sec2.subs[b].tables) sec2.subs[b].tables = [];
        return sec2.subs[b].tables;
    }
    if (scope === 'laplamp') {
        var lp = lap.lampirans[a];
        if (!lp) return null;
        if (!lp.tables) lp.tables = [];
        return lp.tables;
    }
    return null;
}

function getDynamicTableFocusTarget(scope, a, b, tIdx) {
    if (scope === 'lapsect') return 'sec-tbl-' + a + '-' + tIdx;
    if (scope === 'lapsub') return 'sub-tbl-' + a + '-' + b + '-' + tIdx;
    if (scope === 'laplamp') return 'lamp-tbl-' + a + '-' + tIdx;
    return null;
}

function getDynamicParentFocusTarget(scope, a, b) {
    if (scope === 'lapsect') return 'sec-' + a;
    if (scope === 'lapsub') return 'sub-' + a + '-' + b;
    if (scope === 'laplamp') return 'lamp-' + a;
    return null;
}

function rerenderScopeBuilder(scope) {
    if (scope === 'lapsect' || scope === 'lapsub') renderLapSectionsBuilder();
    else if (scope === 'laplamp') renderLapLampiransBuilder();
}

function addDynamicTable(scope, a, b) {
    var arr = resolveTableArray(scope, a, b);
    if (!arr) return;
    var defaultCols = ['No', 'Uraian', 'Target', 'Realisasi', 'Keterangan'];
    var emptyRow = defaultCols.map(function (_, idx) { return idx === 0 ? '1' : ''; });
    arr.push({ judul: '', cols: defaultCols, rows: [emptyRow] });
    scheduleAutoSave();
    rerenderScopeBuilder(scope);
    updatePreview(getDynamicTableFocusTarget(scope, a, b, arr.length - 1));
}

function removeDynamicTable(scope, a, b, tIdx) {
    var arr = resolveTableArray(scope, a, b);
    if (!arr) return;
    arr.splice(tIdx, 1);
    scheduleAutoSave();
    rerenderScopeBuilder(scope);
    updatePreview(getDynamicParentFocusTarget(scope, a, b));
}

function updateDynamicTableTitle(scope, a, b, tIdx, val) {
    var arr = resolveTableArray(scope, a, b);
    if (!arr || !arr[tIdx]) return;
    arr[tIdx].judul = val;
    scheduleAutoSave();
    updatePreview(getDynamicTableFocusTarget(scope, a, b, tIdx));
}

function addDynamicTableCol(scope, a, b, tIdx) {
    var arr = resolveTableArray(scope, a, b);
    if (!arr || !arr[tIdx]) return;
    var tbl = arr[tIdx];
    tbl.cols.push('Kolom ' + (tbl.cols.length + 1));
    for (var r = 0; r < tbl.rows.length; r++) tbl.rows[r].push('');
    scheduleAutoSave();
    rerenderScopeBuilder(scope);
    updatePreview(getDynamicTableFocusTarget(scope, a, b, tIdx));
}

function removeDynamicTableCol(scope, a, b, tIdx, cIdx) {
    var arr = resolveTableArray(scope, a, b);
    if (!arr || !arr[tIdx]) return;
    var tbl = arr[tIdx];
    if (tbl.cols.length <= 1) {
        alert('Minimal harus ada 1 kolom dalam tabel.');
        return;
    }
    tbl.cols.splice(cIdx, 1);
    for (var r = 0; r < tbl.rows.length; r++) tbl.rows[r].splice(cIdx, 1);
    scheduleAutoSave();
    rerenderScopeBuilder(scope);
    updatePreview(getDynamicTableFocusTarget(scope, a, b, tIdx));
}

function updateDynamicTableColName(scope, a, b, tIdx, cIdx, val) {
    var arr = resolveTableArray(scope, a, b);
    if (!arr || !arr[tIdx]) return;
    arr[tIdx].cols[cIdx] = val;
    scheduleAutoSave();
    updatePreview(getDynamicTableFocusTarget(scope, a, b, tIdx));
}

function addDynamicTableRow(scope, a, b, tIdx) {
    var arr = resolveTableArray(scope, a, b);
    if (!arr || !arr[tIdx]) return;
    var tbl = arr[tIdx];
    var newRow = tbl.cols.map(function (_, idx) { return idx === 0 ? String(tbl.rows.length + 1) : ''; });
    tbl.rows.push(newRow);
    scheduleAutoSave();
    rerenderScopeBuilder(scope);
    updatePreview(getDynamicTableFocusTarget(scope, a, b, tIdx));
}

function removeDynamicTableRow(scope, a, b, tIdx, rIdx) {
    var arr = resolveTableArray(scope, a, b);
    if (!arr || !arr[tIdx]) return;
    arr[tIdx].rows.splice(rIdx, 1);
    scheduleAutoSave();
    rerenderScopeBuilder(scope);
    updatePreview(getDynamicTableFocusTarget(scope, a, b, tIdx));
}

function updateDynamicTableCell(scope, a, b, tIdx, rIdx, cIdx, val) {
    var arr = resolveTableArray(scope, a, b);
    if (!arr || !arr[tIdx] || !arr[tIdx].rows[rIdx]) return;
    arr[tIdx].rows[rIdx][cIdx] = val;
    scheduleAutoSave();
    updatePreview(getDynamicTableFocusTarget(scope, a, b, tIdx));
}

function renderDynamicTablesHtml(scope, a, b, tables) {
    if (!tables || tables.length === 0) return '';
    var html = '';
    for (var t = 0; t < tables.length; t++) {
        var tbl = tables[t];
        var cols = tbl.cols || [];
        var rows = tbl.rows || [];
        var tblTarget = getDynamicTableFocusTarget(scope, a, b, t);

        html += '<div class="tbl-builder-card" data-focus-target="' + escapeHtml(tblTarget) + '">';
        html += '<div class="builder-item-header" style="margin-bottom:5px;">';
        html += '<span style="color:#0369a1;"><i class="fa-solid fa-table"></i> Tabel #' + (t + 1) + ' (' + cols.length + ' Kolom &times; ' + rows.length + ' Baris)</span>';
        html += '<div class="builder-actions">';
        html += '<button type="button" class="btn btn-xs btn-primary" style="width:auto;" onclick="addDynamicTableCol(\'' + scope + '\',' + a + ',' + b + ',' + t + ')"><i class="fa-solid fa-plus"></i> Kolom</button>';
        html += '<button type="button" class="btn btn-xs btn-primary" style="width:auto;" onclick="addDynamicTableRow(\'' + scope + '\',' + a + ',' + b + ',' + t + ')"><i class="fa-solid fa-plus"></i> Baris</button>';
        html += '<button type="button" class="btn btn-xs btn-danger" onclick="removeDynamicTable(\'' + scope + '\',' + a + ',' + b + ',' + t + ')" title="Hapus Tabel"><i class="fa-solid fa-trash"></i></button>';
        html += '</div></div>';

        html += '<input type="text" data-focus-target="' + escapeHtml(tblTarget) + '" value="' + escapeHtml(tbl.judul || '') + '" placeholder="Judul Tabel..." oninput="updateDynamicTableTitle(\'' + scope + '\',' + a + ',' + b + ',' + t + ',this.value)">';

        html += '<div class="tbl-builder-scroll"><table class="tbl-editor-grid"><thead><tr>';
        for (var c = 0; c < cols.length; c++) {
            html += '<th><div class="tbl-col-head-wrap">' +
                '<input type="text" data-focus-target="' + escapeHtml(tblTarget) + '" value="' + escapeHtml(cols[c]) + '" placeholder="Kolom" oninput="updateDynamicTableColName(\'' + scope + '\',' + a + ',' + b + ',' + t + ',' + c + ',this.value)">' +
                '<button type="button" class="btn btn-xs btn-danger" title="Hapus Kolom" onclick="removeDynamicTableCol(\'' + scope + '\',' + a + ',' + b + ',' + t + ',' + c + ')"><i class="fa-solid fa-xmark"></i></button>' +
                '</div></th>';
        }
        html += '<th style="width:28px; text-align:center;">Aksi</th></tr></thead><tbody>';

        for (var r = 0; r < rows.length; r++) {
            html += '<tr>';
            for (var c2 = 0; c2 < cols.length; c2++) {
                var cellVal = (rows[r] && rows[r][c2] !== undefined) ? rows[r][c2] : '';
                html += '<td><textarea rows="2" data-focus-target="' + escapeHtml(tblTarget) + '" style="padding:3px 5px; font-size:0.73rem; border:1px solid #cbd5e1; border-radius:4px; min-width:85px; resize:vertical;" oninput="updateDynamicTableCell(\'' + scope + '\',' + a + ',' + b + ',' + t + ',' + r + ',' + c2 + ',this.value)">' + escapeHtml(cellVal) + '</textarea></td>';
            }
            html += '<td style="text-align:center;"><button type="button" class="btn btn-xs btn-danger" title="Hapus Baris" onclick="removeDynamicTableRow(\'' + scope + '\',' + a + ',' + b + ',' + t + ',' + r + ')"><i class="fa-solid fa-trash"></i></button></td>';
            html += '</tr>';
        }
        html += '</tbody></table></div></div>';
    }
    return html;
}

// ==========================================================================
// BAGIAN 5: BUILDER BAB & SUB-BAB (SINKRON ORIENTASI + SLOT MODUL OTOMATIS)
// ==========================================================================

function formatSectionPrefix(idx, style) {
    if (style === 'romawi') return getRoman(idx) + '.';
    if (style === 'huruf') return getUpperAlpha(idx) + '.';
    return 'BAB ' + getRoman(idx);
}

function formatSubPrefix(subIdx, style) {
    if (style === 'huruf') return (subIdx + 1) + '.';
    return getUpperAlpha(subIdx) + '.';
}

function syncSlotSectionOrientationsFromModules(lap) {
    var secs = lap.sections || [];
    for (var i = 0; i < secs.length; i++) {
        if (secs[i].role === 'capaian' && lap.capaianModule && lap.capaianModule.enabled) {
            secs[i].orientation = normalizeOrientation(lap.capaianModule.orientation, false);
        } else if (secs[i].role === 'biaya' && lap.biayaModule && lap.biayaModule.enabled) {
            secs[i].orientation = normalizeOrientation(lap.biayaModule.orientation, false);
        } else if (secs[i].role === 'rtl' && lap.rtlModule && lap.rtlModule.enabled) {
            secs[i].orientation = normalizeOrientation(lap.rtlModule.orientation, false);
        }
    }
}

function setLapSectionOrientation(secIdx, val) {
    var lap = getActiveLap();
    var sec = lap.sections[secIdx];
    if (!sec) return;
    var orient = normalizeOrientation(val, false);
    sec.orientation = orient;

    if (sec.role === 'capaian' && lap.capaianModule) {
        lap.capaianModule.orientation = orient;
        var elC = document.getElementById('lapCapaianOrient');
        if (elC) elC.value = orient;
    } else if (sec.role === 'biaya' && lap.biayaModule) {
        lap.biayaModule.orientation = orient;
        var elB = document.getElementById('lapBiayaOrient');
        if (elB) elB.value = orient;
    } else if (sec.role === 'rtl' && lap.rtlModule) {
        lap.rtlModule.orientation = orient;
        var elR = document.getElementById('lapRtlOrient');
        if (elR) elR.value = orient;
    }

    scheduleAutoSave();
    renderLapSectionsBuilder();
    updatePreview('sec-' + secIdx);
}

function setLapSectionRole(secIdx, val) {
    var lap = getActiveLap();
    if (!lap.sections[secIdx]) return;
    if (val === 'capaian' || val === 'biaya' || val === 'rtl') {
        for (var i = 0; i < lap.sections.length; i++) {
            if (i !== secIdx && lap.sections[i].role === val) lap.sections[i].role = 'normal';
        }
    }
    lap.sections[secIdx].role = val;
    syncSlotSectionOrientationsFromModules(lap);
    scheduleAutoSave();
    renderLapSectionsBuilder();
    updatePreview('sec-' + secIdx);
}

function setLapSubOrientation(secIdx, subIdx, val) {
    var sec = getActiveLap().sections[secIdx];
    if (!sec || !sec.subs || !sec.subs[subIdx]) return;
    sec.subs[subIdx].orientation = normalizeOrientation(val, true);
    scheduleAutoSave();
    renderLapSectionsBuilder();
    updatePreview('sub-' + secIdx + '-' + subIdx);
}

function addLapSection() {
    var secs = getActiveLap().sections;
    secs.push({ judul: 'BAB BARU', intro: '', orientation: 'portrait', role: 'normal', tables: [], subs: [] });
    scheduleAutoSave();
    renderLapSectionsBuilder();
    updatePreview('sec-' + (secs.length - 1));
}

function removeLapSection(idx) {
    if (!confirm('Hapus bab ini beserta seluruh sub-bab dan tabel di dalamnya?')) return;
    var secs = getActiveLap().sections;
    secs.splice(idx, 1);
    scheduleAutoSave();
    renderLapSectionsBuilder();
    updatePreview(secs.length > 0 ? ('sec-' + Math.min(idx, secs.length - 1)) : 'kop-naskah');
}

function moveLapSection(idx, delta) {
    var arr = getActiveLap().sections;
    var target = idx + delta;
    if (target < 0 || target >= arr.length) return;
    var tmp = arr[idx]; arr[idx] = arr[target]; arr[target] = tmp;
    scheduleAutoSave();
    renderLapSectionsBuilder();
    updatePreview('sec-' + target);
}

function addLapSub(secIdx) {
    var sec = getActiveLap().sections[secIdx];
    if (!sec.subs) sec.subs = [];
    sec.subs.push({ judul: 'Sub-Bab Baru', isi: '', orientation: 'inherit', tables: [] });
    scheduleAutoSave();
    renderLapSectionsBuilder();
    updatePreview('sub-' + secIdx + '-' + (sec.subs.length - 1));
}

function removeLapSub(secIdx, subIdx) {
    var sec = getActiveLap().sections[secIdx];
    if (!sec || !sec.subs) return;
    sec.subs.splice(subIdx, 1);
    scheduleAutoSave();
    renderLapSectionsBuilder();
    updatePreview(sec.subs.length > 0 ? ('sub-' + secIdx + '-' + Math.min(subIdx, sec.subs.length - 1)) : ('sec-' + secIdx));
}

function updateLapSectionField(secIdx, field, val) {
    var sec = getActiveLap().sections[secIdx];
    if (!sec) return;
    sec[field] = val;
    scheduleAutoSave();
    updatePreview('sec-' + secIdx);
}

function updateLapSubField(secIdx, subIdx, field, val) {
    var sec = getActiveLap().sections[secIdx];
    if (!sec || !sec.subs || !sec.subs[subIdx]) return;
    sec.subs[subIdx][field] = val;
    scheduleAutoSave();
    updatePreview('sub-' + secIdx + '-' + subIdx);
}

function renderLapSectionsBuilder() {
    var el = document.getElementById('lapSectionsContainer');
    if (!el) return;
    var lap = getActiveLap();
    var sections = lap.sections || [];
    var hStyle = lap.headingStyle || 'bab';
    var html = '';

    for (var i = 0; i < sections.length; i++) {
        var sec = sections[i];
        if (!sec.tables) sec.tables = [];
        if (!sec.subs) sec.subs = [];
        var secOrient = normalizeOrientation(sec.orientation, false);
        var role = sec.role || 'normal';
        var secTarget = 'sec-' + i;

        var badgeHtml = '';
        if (role === 'capaian') badgeHtml = ' <span class="section-auto-badge"><i class="fa-solid fa-bullseye"></i> Slot Capaian</span>';
        else if (role === 'biaya') badgeHtml = ' <span class="section-auto-badge"><i class="fa-solid fa-coins"></i> Slot Realisasi Biaya</span>';
        else if (role === 'rtl') badgeHtml = ' <span class="section-auto-badge"><i class="fa-solid fa-arrows-spin"></i> Slot RTL/TL</span>';

        html += '<div class="builder-item" data-focus-target="' + secTarget + '">';
        html += '<div class="builder-item-header">';
        html += '<span>' + escapeHtml(formatSectionPrefix(i, hStyle)) + badgeHtml + '</span>';
        html += '<div class="builder-actions">';
        html += '<select class="orient-select' + (secOrient === 'landscape' ? ' is-land' : '') + '" data-focus-target="' + secTarget + '" onchange="setLapSectionOrientation(' + i + ',this.value)">' +
            '<option value="portrait"' + (secOrient === 'portrait' ? ' selected' : '') + '>Portrait</option>' +
            '<option value="landscape"' + (secOrient === 'landscape' ? ' selected' : '') + '>Landscape</option>' +
            '</select>';
        if (i > 0) html += '<button type="button" class="btn btn-xs btn-ghost" onclick="moveLapSection(' + i + ',-1)"><i class="fa-solid fa-arrow-up"></i></button>';
        if (i < sections.length - 1) html += '<button type="button" class="btn btn-xs btn-ghost" onclick="moveLapSection(' + i + ',1)"><i class="fa-solid fa-arrow-down"></i></button>';
        html += '<button type="button" class="btn btn-xs btn-danger" onclick="removeLapSection(' + i + ')"><i class="fa-solid fa-trash"></i></button>';
        html += '</div></div>';

        html += '<div class="form-row" style="margin-bottom:6px;">' +
            '<div class="form-group" style="margin-bottom:0;"><label>Judul Bab / Bagian</label>' +
            '<input type="text" data-focus-target="' + secTarget + '" value="' + escapeHtml(sec.judul || '') + '" oninput="updateLapSectionField(' + i + ',\'judul\',this.value)"></div>' +
            '<div class="form-group" style="margin-bottom:0;"><label>Sisipan Modul Otomatis</label>' +
            '<select data-focus-target="' + secTarget + '" onchange="setLapSectionRole(' + i + ',this.value)">' +
                '<option value="normal"' + (role === 'normal' ? ' selected' : '') + '>Bab Normal</option>' +
                '<option value="capaian"' + (role === 'capaian' ? ' selected' : '') + '>Sisipkan Tabel Capaian</option>' +
                '<option value="biaya"' + (role === 'biaya' ? ' selected' : '') + '>Sisipkan Realisasi Biaya</option>' +
                '<option value="rtl"' + (role === 'rtl' ? ' selected' : '') + '>Sisipkan Matriks RTL/TL</option>' +
            '</select></div>' +
        '</div>';

        html += '<div class="form-group" style="margin-bottom:5px;"><label>Isi / Narasi Bab</label>' +
            '<textarea rows="3" data-focus-target="' + secTarget + '" placeholder="Tulis paragraf atau daftar bernomor (1. , a. , - )..." oninput="updateLapSectionField(' + i + ',\'intro\',this.value)">' + escapeHtml(sec.intro || '') + '</textarea></div>';

        html += renderDynamicTablesHtml('lapsect', i, 0, sec.tables);

        html += '<button type="button" class="btn btn-xs btn-outline" style="width:100%; margin-top:4px; margin-bottom:5px;" onclick="addDynamicTable(\'lapsect\',' + i + ',0)">' +
            '<i class="fa-solid fa-table"></i> + Tambah Tabel di ' + escapeHtml(formatSectionPrefix(i, hStyle)) + '</button>';

        for (var s = 0; s < sec.subs.length; s++) {
            var sub = sec.subs[s];
            if (!sub.tables) sub.tables = [];
            var subOrient = normalizeOrientation(sub.orientation, true);
            var effOrient = (subOrient === 'inherit') ? secOrient : subOrient;
            var subLbl = formatSubPrefix(s, hStyle);
            var subTarget = 'sub-' + i + '-' + s;

            html += '<div class="subchapter-box" data-focus-target="' + subTarget + '">';
            html += '<div class="builder-item-header" style="margin-bottom:5px;">';
            html += '<span style="color:#1d4ed8;">Sub-Bab ' + escapeHtml(subLbl) + '</span>';
            html += '<div class="builder-actions">';
            html += '<select class="orient-select' + (effOrient === 'landscape' ? ' is-land' : '') + '" data-focus-target="' + subTarget + '" onchange="setLapSubOrientation(' + i + ',' + s + ',this.value)">' +
                '<option value="inherit"' + (subOrient === 'inherit' ? ' selected' : '') + '>Ikuti Bab (' + (secOrient === 'landscape' ? 'L' : 'P') + ')</option>' +
                '<option value="portrait"' + (subOrient === 'portrait' ? ' selected' : '') + '>Portrait</option>' +
                '<option value="landscape"' + (subOrient === 'landscape' ? ' selected' : '') + '>Landscape</option>' +
                '</select>';
            html += '<button type="button" class="btn btn-xs btn-danger" onclick="removeLapSub(' + i + ',' + s + ')"><i class="fa-solid fa-xmark"></i></button>';
            html += '</div></div>';

            html += '<div class="form-group" style="margin-bottom:5px;"><label>Judul Sub-Bab</label>' +
                '<input type="text" data-focus-target="' + subTarget + '" value="' + escapeHtml(sub.judul || '') + '" oninput="updateLapSubField(' + i + ',' + s + ',\'judul\',this.value)"></div>';
            html += '<div class="form-group" style="margin-bottom:4px;"><label>Isi Sub-Bab</label>' +
                '<textarea rows="3" data-focus-target="' + subTarget + '" oninput="updateLapSubField(' + i + ',' + s + ',\'isi\',this.value)">' + escapeHtml(sub.isi || '') + '</textarea></div>';

            html += renderDynamicTablesHtml('lapsub', i, s, sub.tables);

            html += '<button type="button" class="btn btn-xs btn-outline" style="width:100%; margin-top:5px;" onclick="addDynamicTable(\'lapsub\',' + i + ',' + s + ')">' +
                '<i class="fa-solid fa-table"></i> + Tambah Tabel di Sub-Bab ' + escapeHtml(subLbl) + '</button>';
            html += '</div>';
        }

        html += '<button type="button" class="btn btn-xs btn-ghost" style="width:100%; margin-top:7px;" onclick="addLapSub(' + i + ')">' +
            '<i class="fa-solid fa-plus"></i> Tambah Sub-Bab</button>';
        html += '</div>';
    }

    el.innerHTML = html;
}

// ==========================================================================
// BAGIAN 6: PENGENDALI UMUM 4 MODUL TERSTRUKTUR
// ==========================================================================

function toggleModuleFlag(modKey, checked, focusTarget) {
    var lap = getActiveLap();
    if (!lap[modKey]) return;
    lap[modKey].enabled = !!checked;
    toggleLapExtraSections();
    scheduleAutoSave();
    updatePreview(focusTarget);
}

function updateModuleField(modKey, field, val, focusTarget) {
    var lap = getActiveLap();
    if (!lap[modKey]) return;
    lap[modKey][field] = val;
    scheduleAutoSave();
    updatePreview(focusTarget);
}

function setModuleOrientation(modShort, val) {
    var lap = getActiveLap();
    var orient = normalizeOrientation(val, false);
    var map = { capaian: 'capaianModule', biaya: 'biayaModule', rtl: 'rtlModule', foto: 'fotoModule' };
    var modKey = map[modShort];
    if (!modKey || !lap[modKey]) return;
    lap[modKey].orientation = orient;

    if (modShort !== 'foto') {
        for (var i = 0; i < lap.sections.length; i++) {
            if (lap.sections[i].role === modShort) lap.sections[i].orientation = orient;
        }
        renderLapSectionsBuilder();
    }
    scheduleAutoSave();
    updatePreview('modul-' + modShort);
}

// ==========================================================================
// BAGIAN 7: MODUL 1 — CAPAIAN INDIKATOR (TARGET VS REALISASI OTOMATIS)
// ==========================================================================

function isLowerBetterRow(row) {
    if (row.modeBanding === 'lte') return true;
    if (row.modeBanding === 'gte') return false;
    var txt = String(row.indikator || '').toLowerCase();
    return txt.indexOf('<=') >= 0 || txt.indexOf('< ') >= 0 || txt.indexOf('drop out') >= 0 || txt.indexOf('waktu') >= 0 && txt.indexOf('menit') >= 0;
}

function evaluateCapaianRow(row) {
    var tgt = parseFloat(row.target);
    var real = parseFloat(row.realisasi);
    if (isNaN(tgt)) tgt = 0;
    if (isNaN(real)) real = 0;

    var lowerBetter = isLowerBetterRow(row);
    var pct = 0;
    var achieved = false;

    if (lowerBetter) {
        achieved = (tgt > 0) ? (real <= tgt) : (real === 0);
        pct = (real > 0 && tgt > 0) ? Math.min(100, (tgt / real) * 100) : (achieved ? 100 : 0);
    } else {
        pct = (tgt > 0) ? (real / tgt) * 100 : 0;
        achieved = (tgt > 0) ? (real >= tgt) : (real > 0);
    }

    var statusLabel = achieved ? 'Tercapai' : (pct >= 80 ? 'Mendekati' : 'Belum Tercapai');
    var barClass = achieved ? 'is-ok' : (pct >= 80 ? 'is-warn' : 'is-low');
    var pillClass = achieved ? 'is-tercapai' : (pct >= 80 ? 'is-proses' : 'is-belum');

    return {
        pct: pct,
        pctText: formatPercentID(pct),
        achieved: achieved,
        lowerBetter: lowerBetter,
        statusLabel: statusLabel,
        barClass: barClass,
        pillClass: pillClass
    };
}

function computeCapaianSummary(lap) {
    var rows = (lap.capaianModule && lap.capaianModule.rows) ? lap.capaianModule.rows : [];
    var total = rows.length;
    var okCount = 0;
    var pctSum = 0;
    for (var i = 0; i < total; i++) {
        var ev = evaluateCapaianRow(rows[i]);
        if (ev.achieved) okCount++;
        pctSum += Math.min(100, ev.pct);
    }
    var avgPct = total > 0 ? (pctSum / total) : 0;
    return { total: total, okCount: okCount, avgPct: avgPct };
}

function updateCapaianSummaryDisplay() {
    var el = document.getElementById('lapCapaianSummaryDisplay');
    if (!el) return;
    var s = computeCapaianSummary(getActiveLap());
    el.value = s.okCount + '/' + s.total + ' Tercapai (Rata2 ' + formatPercentID(s.avgPct) + ')';
}

function addCapaianRow() {
    var cm = getActiveLap().capaianModule;
    cm.rows.push({ indikator: '', satuan: '%', target: 100, realisasi: 0, modeBanding: 'gte', keterangan: '' });
    scheduleAutoSave();
    renderCapaianRowsBuilder();
    updateCapaianSummaryDisplay();
    updatePreview('modul-capaian-row-' + (cm.rows.length - 1));
}

function removeCapaianRow(idx) {
    var arr = getActiveLap().capaianModule.rows;
    arr.splice(idx, 1);
    scheduleAutoSave();
    renderCapaianRowsBuilder();
    updateCapaianSummaryDisplay();
    updatePreview(arr.length > 0 ? ('modul-capaian-row-' + Math.min(idx, arr.length - 1)) : 'modul-capaian');
}

function moveCapaianRow(idx, delta) {
    var arr = getActiveLap().capaianModule.rows;
    var target = idx + delta;
    if (target < 0 || target >= arr.length) return;
    var tmp = arr[idx]; arr[idx] = arr[target]; arr[target] = tmp;
    scheduleAutoSave();
    renderCapaianRowsBuilder();
    updatePreview('modul-capaian-row-' + target);
}

function updateCapaianRowField(idx, field, val) {
    var row = getActiveLap().capaianModule.rows[idx];
    if (!row) return;
    if (field === 'target' || field === 'realisasi') row[field] = parseFloat(val) || 0;
    else row[field] = val;

    var ev = evaluateCapaianRow(row);
    var bar = document.getElementById('capRowStatus_' + idx);
    if (bar) {
        bar.className = 'metric-subtotal-bar ' + ev.barClass;
        bar.innerHTML = '<span>Capaian: ' + ev.pctText + '</span><span>Status: ' + ev.statusLabel + '</span>';
    }
    updateCapaianSummaryDisplay();
    scheduleAutoSave();
    updatePreview('modul-capaian-row-' + idx);
}

function renderCapaianRowsBuilder() {
    var el = document.getElementById('lapCapaianRowsContainer');
    if (!el) return;
    var rows = (getActiveLap().capaianModule && getActiveLap().capaianModule.rows) ? getActiveLap().capaianModule.rows : [];
    if (rows.length === 0) {
        el.innerHTML = '<div class="help-text" style="font-style:italic; margin-bottom:6px;">Belum ada indikator capaian. Klik "+ Tambah Baris Indikator / Output".</div>';
        return;
    }

    var html = '';
    for (var i = 0; i < rows.length; i++) {
        var r = rows[i];
        var ev = evaluateCapaianRow(r);
        var modeVal = ev.lowerBetter ? 'lte' : 'gte';
        var rowTarget = 'modul-capaian-row-' + i;

        html += '<div class="capaian-row-card" data-focus-target="' + rowTarget + '">';
        html += '<div class="builder-item-header" style="margin-bottom:5px;"><span>Indikator #' + (i + 1) + '</span><div class="builder-actions">';
        if (i > 0) html += '<button type="button" class="btn btn-xs btn-ghost" onclick="moveCapaianRow(' + i + ',-1)"><i class="fa-solid fa-arrow-up"></i></button>';
        if (i < rows.length - 1) html += '<button type="button" class="btn btn-xs btn-ghost" onclick="moveCapaianRow(' + i + ',1)"><i class="fa-solid fa-arrow-down"></i></button>';
        html += '<button type="button" class="btn btn-xs btn-danger" onclick="removeCapaianRow(' + i + ')"><i class="fa-solid fa-trash"></i></button>';
        html += '</div></div>';

        html += '<div class="form-group" style="margin-bottom:5px;"><label>Indikator / Output yang Diukur</label>' +
            '<input type="text" data-focus-target="' + rowTarget + '" value="' + escapeHtml(r.indikator || '') + '" placeholder="Mis. Cakupan Skrining CKG / Kehadiran Peserta" oninput="updateCapaianRowField(' + i + ',\'indikator\',this.value)"></div>';

        html += '<div class="capaian-calc-grid">' +
            '<div><label style="font-size:0.68rem;font-weight:600;">Target</label><input type="number" step="any" data-focus-target="' + rowTarget + '" value="' + (r.target !== undefined ? r.target : 0) + '" oninput="updateCapaianRowField(' + i + ',\'target\',this.value)"></div>' +
            '<div><label style="font-size:0.68rem;font-weight:600;">Realisasi</label><input type="number" step="any" data-focus-target="' + rowTarget + '" value="' + (r.realisasi !== undefined ? r.realisasi : 0) + '" oninput="updateCapaianRowField(' + i + ',\'realisasi\',this.value)"></div>' +
            '<div><label style="font-size:0.68rem;font-weight:600;">Satuan</label><input type="text" data-focus-target="' + rowTarget + '" value="' + escapeHtml(r.satuan || '%') + '" placeholder="%/Org/Desa" oninput="updateCapaianRowField(' + i + ',\'satuan\',this.value)"></div>' +
        '</div>';

        html += '<div class="form-row" style="margin-top:5px;">' +
            '<div class="form-group" style="margin-bottom:0;"><label>Arah Target</label>' +
            '<select data-focus-target="' + rowTarget + '" onchange="updateCapaianRowField(' + i + ',\'modeBanding\',this.value)">' +
                '<option value="gte"' + (modeVal === 'gte' ? ' selected' : '') + '>Minimal &ge; Target (Makin tinggi baik)</option>' +
                '<option value="lte"' + (modeVal === 'lte' ? ' selected' : '') + '>Maksimal &le; Target (Waktu/DO/Error)</option>' +
            '</select></div>' +
            '<div class="form-group" style="margin-bottom:0;"><label>Keterangan / Analisis Singkat</label>' +
            '<input type="text" data-focus-target="' + rowTarget + '" value="' + escapeHtml(r.keterangan || '') + '" placeholder="Catatan bukti/analisis..." oninput="updateCapaianRowField(' + i + ',\'keterangan\',this.value)"></div>' +
        '</div>';

        html += '<div id="capRowStatus_' + i + '" class="metric-subtotal-bar ' + ev.barClass + '"><span>Capaian: ' + ev.pctText + '</span><span>Status: ' + ev.statusLabel + '</span></div>';
        html += '</div>';
    }
    el.innerHTML = html;
}

// ==========================================================================
// BAGIAN 8: MODUL 2 — REALISASI ANGGARAN & SERAPAN BIAYA OTOMATIS
// ==========================================================================

function computeBiayaRowMetrics(row) {
    var pagu = Math.round(parseFloat(row.pagu) || 0);
    var real = Math.round(parseFloat(row.realisasi) || 0);
    var sisa = pagu - real;
    var serapanPct = pagu > 0 ? (real / pagu) * 100 : (real > 0 ? 100 : 0);
    return { pagu: pagu, realisasi: real, sisa: sisa, serapanPct: serapanPct };
}

function computeBiayaTotals(lap) {
    var rows = (lap.biayaModule && lap.biayaModule.rows) ? lap.biayaModule.rows : [];
    var totalPagu = 0, totalReal = 0;
    for (var i = 0; i < rows.length; i++) {
        var m = computeBiayaRowMetrics(rows[i]);
        totalPagu += m.pagu;
        totalReal += m.realisasi;
    }
    var totalSisa = totalPagu - totalReal;
    var totalSerapan = totalPagu > 0 ? (totalReal / totalPagu) * 100 : 0;
    return { totalPagu: totalPagu, totalRealisasi: totalReal, totalSisa: totalSisa, totalSerapanPct: totalSerapan };
}

function updateBiayaTotalDisplay() {
    var el = document.getElementById('lapBiayaTotalDisplay');
    if (!el) return;
    var t = computeBiayaTotals(getActiveLap());
    el.value = formatRupiah(t.totalRealisasi) + ' (' + formatPercentID(t.totalSerapanPct) + ')';
}

function syncAllMetricsToRingkasan(silentFocus) {
    var lap = getActiveLap();
    if (!lap.ringkasan) lap.ringkasan = {};

    if (lap.capaianModule && lap.capaianModule.enabled && lap.capaianModule.rows.length > 0) {
        var cs = computeCapaianSummary(lap);
        var parts = [];
        for (var i = 0; i < lap.capaianModule.rows.length; i++) {
            var r = lap.capaianModule.rows[i];
            var ev = evaluateCapaianRow(r);
            parts.push(r.indikator + ': ' + formatNumberID(r.realisasi) + ' ' + (r.satuan || '') + ' (' + ev.statusLabel + ')');
        }
        lap.ringkasan.hasil = cs.okCount + ' dari ' + cs.total + ' indikator mencapai target (rata-rata ' + formatPercentID(cs.avgPct) + '): ' + parts.join('; ') + '.';
        var elH = document.getElementById('lapSumHasil');
        if (elH) elH.value = lap.ringkasan.hasil;
    }

    if (lap.biayaModule && lap.biayaModule.enabled && lap.biayaModule.rows.length > 0) {
        var bt = computeBiayaTotals(lap);
        var sumber = (lap.sumberDana || 'BOK / BLUD').trim();
        lap.ringkasan.biaya = 'Total realisasi ' + formatRupiah(bt.totalRealisasi) + ' (' + terbilangAngka(bt.totalRealisasi) + ' Rupiah) dari pagu ' + formatRupiah(bt.totalPagu) + ' (serapan ' + formatPercentID(bt.totalSerapanPct) + ', sisa ' + formatRupiah(bt.totalSisa) + ') bersumber dari ' + sumber + '.';
        var elB = document.getElementById('lapSumBiaya');
        if (elB) elB.value = lap.ringkasan.biaya;
    }

    scheduleAutoSave();
    if (!silentFocus) updatePreview('ringkasan-pdca');
}

function addBiayaRow() {
    var lap = getActiveLap();
    lap.biayaModule.rows.push({
        uraian: '',
        sumberDana: (lap.sumberDana || 'BOK').split(' ')[0] || 'BOK',
        pagu: 0,
        realisasi: 0,
        keterangan: ''
    });
    scheduleAutoSave();
    renderBiayaRowsBuilder();
    updateBiayaTotalDisplay();
    updatePreview('modul-biaya-row-' + (lap.biayaModule.rows.length - 1));
}

function removeBiayaRow(idx) {
    var arr = getActiveLap().biayaModule.rows;
    arr.splice(idx, 1);
    scheduleAutoSave();
    renderBiayaRowsBuilder();
    updateBiayaTotalDisplay();
    updatePreview(arr.length > 0 ? ('modul-biaya-row-' + Math.min(idx, arr.length - 1)) : 'modul-biaya');
}

function moveBiayaRow(idx, delta) {
    var arr = getActiveLap().biayaModule.rows;
    var target = idx + delta;
    if (target < 0 || target >= arr.length) return;
    var tmp = arr[idx]; arr[idx] = arr[target]; arr[target] = tmp;
    scheduleAutoSave();
    renderBiayaRowsBuilder();
    updatePreview('modul-biaya-row-' + target);
}

function updateBiayaRowField(idx, field, val) {
    var row = getActiveLap().biayaModule.rows[idx];
    if (!row) return;
    if (field === 'pagu' || field === 'realisasi') row[field] = Math.round(parseFloat(val) || 0);
    else row[field] = val;

    var m = computeBiayaRowMetrics(row);
    var bar = document.getElementById('biayaRowBar_' + idx);
    if (bar) {
        bar.className = 'metric-subtotal-bar ' + (m.sisa < 0 ? 'is-low' : 'is-ok');
        bar.innerHTML = '<span>Serapan: ' + formatPercentID(m.serapanPct) + '</span><span>Sisa: ' + formatRupiah(m.sisa) + '</span>';
    }
    updateBiayaTotalDisplay();
    scheduleAutoSave();
    updatePreview('modul-biaya-row-' + idx);
}

function renderBiayaRowsBuilder() {
    var el = document.getElementById('lapBiayaRowsContainer');
    if (!el) return;
    var rows = (getActiveLap().biayaModule && getActiveLap().biayaModule.rows) ? getActiveLap().biayaModule.rows : [];
    if (rows.length === 0) {
        el.innerHTML = '<div class="help-text" style="font-style:italic; margin-bottom:6px;">Belum ada komponen biaya. Klik "+ Tambah Komponen Realisasi Biaya" atau Impor dari CSV KAP/KAK.</div>';
        return;
    }

    var html = '';
    for (var i = 0; i < rows.length; i++) {
        var r = rows[i];
        var m = computeBiayaRowMetrics(r);
        var rowTarget = 'modul-biaya-row-' + i;

        html += '<div class="biaya-row-card" data-focus-target="' + rowTarget + '">';
        html += '<div class="builder-item-header" style="margin-bottom:5px;"><span>Komponen Biaya #' + (i + 1) + '</span><div class="builder-actions">';
        if (i > 0) html += '<button type="button" class="btn btn-xs btn-ghost" onclick="moveBiayaRow(' + i + ',-1)"><i class="fa-solid fa-arrow-up"></i></button>';
        if (i < rows.length - 1) html += '<button type="button" class="btn btn-xs btn-ghost" onclick="moveBiayaRow(' + i + ',1)"><i class="fa-solid fa-arrow-down"></i></button>';
        html += '<button type="button" class="btn btn-xs btn-danger" onclick="removeBiayaRow(' + i + ')"><i class="fa-solid fa-trash"></i></button>';
        html += '</div></div>';

        html += '<div class="form-group" style="margin-bottom:5px;"><label>Uraian Belanja / Komponen</label>' +
            '<input type="text" data-focus-target="' + rowTarget + '" value="' + escapeHtml(r.uraian || '') + '" placeholder="Mis. Konsumsi Snack / Transport Petugas" oninput="updateBiayaRowField(' + i + ',\'uraian\',this.value)"></div>';

        html += '<div class="biaya-calc-grid">' +
            '<div><label style="font-size:0.68rem;font-weight:600;">Pagu (Rp)</label><input type="number" min="0" step="1000" data-focus-target="' + rowTarget + '" value="' + m.pagu + '" oninput="updateBiayaRowField(' + i + ',\'pagu\',this.value)"></div>' +
            '<div><label style="font-size:0.68rem;font-weight:600;">Realisasi (Rp)</label><input type="number" min="0" step="1000" data-focus-target="' + rowTarget + '" value="' + m.realisasi + '" oninput="updateBiayaRowField(' + i + ',\'realisasi\',this.value)"></div>' +
            '<div><label style="font-size:0.68rem;font-weight:600;">Sumber Dana</label><input type="text" data-focus-target="' + rowTarget + '" value="' + escapeHtml(r.sumberDana || '') + '" placeholder="BOK/BLUD" oninput="updateBiayaRowField(' + i + ',\'sumberDana\',this.value)"></div>' +
        '</div>';

        html += '<div class="form-group" style="margin-top:5px; margin-bottom:0;"><label>Keterangan Bukti SPJ</label>' +
            '<input type="text" data-focus-target="' + rowTarget + '" value="' + escapeHtml(r.keterangan || '') + '" placeholder="Mis. Kuitansi & daftar hadir terlampir" oninput="updateBiayaRowField(' + i + ',\'keterangan\',this.value)"></div>';

        html += '<div id="biayaRowBar_' + i + '" class="metric-subtotal-bar ' + (m.sisa < 0 ? 'is-low' : 'is-ok') + '"><span>Serapan: ' + formatPercentID(m.serapanPct) + '</span><span>Sisa: ' + formatRupiah(m.sisa) + '</span></div>';
        html += '</div>';
    }
    el.innerHTML = html;
}

// ==========================================================================
// BAGIAN 9: MODUL 3 — MATRIKS ANALISIS MASALAH, RTL & TINDAK LANJUT (PDCA)
// ==========================================================================

function addRtlRow() {
    var rm = getActiveLap().rtlModule;
    rm.rows.push({ masalah: '', akarMasalah: '', rtl: '', pj: '', targetWaktu: '', statusTL: 'Direncanakan' });
    scheduleAutoSave();
    renderRtlRowsBuilder();
    updatePreview('modul-rtl-row-' + (rm.rows.length - 1));
}

function removeRtlRow(idx) {
    var arr = getActiveLap().rtlModule.rows;
    arr.splice(idx, 1);
    scheduleAutoSave();
    renderRtlRowsBuilder();
    updatePreview(arr.length > 0 ? ('modul-rtl-row-' + Math.min(idx, arr.length - 1)) : 'modul-rtl');
}

function moveRtlRow(idx, delta) {
    var arr = getActiveLap().rtlModule.rows;
    var target = idx + delta;
    if (target < 0 || target >= arr.length) return;
    var tmp = arr[idx]; arr[idx] = arr[target]; arr[target] = tmp;
    scheduleAutoSave();
    renderRtlRowsBuilder();
    updatePreview('modul-rtl-row-' + target);
}

function updateRtlRowField(idx, field, val) {
    var row = getActiveLap().rtlModule.rows[idx];
    if (!row) return;
    row[field] = val;
    scheduleAutoSave();
    updatePreview('modul-rtl-row-' + idx);
}

function renderRtlRowsBuilder() {
    var el = document.getElementById('lapRtlRowsContainer');
    if (!el) return;
    var rows = (getActiveLap().rtlModule && getActiveLap().rtlModule.rows) ? getActiveLap().rtlModule.rows : [];
    if (rows.length === 0) {
        el.innerHTML = '<div class="help-text" style="font-style:italic; margin-bottom:6px;">Belum ada baris masalah &amp; RTL. Klik "+ Tambah Baris Masalah &amp; RTL".</div>';
        return;
    }

    var html = '';
    for (var i = 0; i < rows.length; i++) {
        var r = rows[i];
        var rowTarget = 'modul-rtl-row-' + i;

        html += '<div class="rtl-row-card" data-focus-target="' + rowTarget + '">';
        html += '<div class="builder-item-header" style="margin-bottom:5px;"><span>Masalah &amp; RTL #' + (i + 1) + '</span><div class="builder-actions">';
        if (i > 0) html += '<button type="button" class="btn btn-xs btn-ghost" onclick="moveRtlRow(' + i + ',-1)"><i class="fa-solid fa-arrow-up"></i></button>';
        if (i < rows.length - 1) html += '<button type="button" class="btn btn-xs btn-ghost" onclick="moveRtlRow(' + i + ',1)"><i class="fa-solid fa-arrow-down"></i></button>';
        html += '<button type="button" class="btn btn-xs btn-danger" onclick="removeRtlRow(' + i + ')"><i class="fa-solid fa-trash"></i></button>';
        html += '</div></div>';

        html += '<div class="form-group" style="margin-bottom:5px;"><label>Permasalahan / Temuan / Gap</label>' +
            '<textarea rows="2" data-focus-target="' + rowTarget + '" oninput="updateRtlRowField(' + i + ',\'masalah\',this.value)">' + escapeHtml(r.masalah || '') + '</textarea></div>';
        html += '<div class="form-group" style="margin-bottom:5px;"><label>Analisis Akar Masalah (5 Whys / Fishbone)</label>' +
            '<textarea rows="2" data-focus-target="' + rowTarget + '" oninput="updateRtlRowField(' + i + ',\'akarMasalah\',this.value)">' + escapeHtml(r.akarMasalah || '') + '</textarea></div>';
        html += '<div class="form-group" style="margin-bottom:5px;"><label>Rencana Tindak Lanjut (RTL) / Tindakan Perbaikan</label>' +
            '<textarea rows="2" data-focus-target="' + rowTarget + '" oninput="updateRtlRowField(' + i + ',\'rtl\',this.value)">' + escapeHtml(r.rtl || '') + '</textarea></div>';

        html += '<div class="form-row-3">' +
            '<div><label style="font-size:0.68rem;font-weight:600;">PJ Pelaksana</label><input type="text" data-focus-target="' + rowTarget + '" value="' + escapeHtml(r.pj || '') + '" oninput="updateRtlRowField(' + i + ',\'pj\',this.value)"></div>' +
            '<div><label style="font-size:0.68rem;font-weight:600;">Target Waktu</label><input type="text" data-focus-target="' + rowTarget + '" value="' + escapeHtml(r.targetWaktu || '') + '" oninput="updateRtlRowField(' + i + ',\'targetWaktu\',this.value)"></div>' +
            '<div><label style="font-size:0.68rem;font-weight:600;">Status TL / Evaluasi</label><input type="text" data-focus-target="' + rowTarget + '" value="' + escapeHtml(r.statusTL || '') + '" oninput="updateRtlRowField(' + i + ',\'statusTL\',this.value)"></div>' +
        '</div>';
        html += '</div>';
    }
    el.innerHTML = html;
}

// ==========================================================================
// BAGIAN 10: MODUL 4 — DOKUMENTASI FOTO KEGIATAN (KOMPRESI CANVAS BROWSER)
// ==========================================================================

function compressImageFileToDataUrl(file, maxWidth, quality) {
    return new Promise(function (resolve, reject) {
        var reader = new FileReader();
        reader.onload = function (e) {
            var img = new Image();
            img.onload = function () {
                var w = img.naturalWidth || img.width;
                var h = img.naturalHeight || img.height;
                if (w > maxWidth) {
                    h = Math.round((h * maxWidth) / w);
                    w = maxWidth;
                }
                var canvas = document.createElement('canvas');
                canvas.width = w;
                canvas.height = h;
                var ctx = canvas.getContext('2d');
                ctx.fillStyle = '#ffffff';
                ctx.fillRect(0, 0, w, h);
                ctx.drawImage(img, 0, 0, w, h);
                try {
                    resolve(canvas.toDataURL('image/jpeg', quality || 0.78));
                } catch (err) {
                    resolve(e.target.result);
                }
            };
            img.onerror = function () { reject(new Error('Gagal memproses gambar ' + file.name)); };
            img.src = e.target.result;
        };
        reader.onerror = function () { reject(new Error('Gagal membaca berkas ' + file.name)); };
        reader.readAsDataURL(file);
    });
}

function handleActivityFotosUpload(event) {
    var files = event.target.files;
    if (!files || !files.length) return;
    var lap = getActiveLap();
    if (!lap.fotoModule) lap.fotoModule = { enabled: true, orientation: 'portrait', cols: '2', judul: 'DOKUMENTASI FOTO KEGIATAN', items: [] };
    if (!lap.fotoModule.items) lap.fotoModule.items = [];

    var tasks = [];
    for (var i = 0; i < files.length; i++) {
        (function (f) {
            tasks.push(compressImageFileToDataUrl(f, 960, 0.78).then(function (dataUrl) {
                var cleanName = String(f.name || 'Foto Kegiatan').replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ');
                lap.fotoModule.items.push({
                    caption: cleanName,
                    tanggal: formatTanggalIndo(lap.tanggal || getTodayISO()),
                    lokasi: lap.lokasi || '',
                    dataUrl: dataUrl
                });
            }));
        })(files[i]);
    }

    Promise.all(tasks).then(function () {
        lap.fotoModule.enabled = true;
        var chk = document.getElementById('lapUseFotoModule');
        if (chk) chk.checked = true;
        toggleLapExtraSections();
        scheduleAutoSave();
        renderFotoItemsBuilder();
        updatePreview('modul-foto');
    }).catch(function (err) {
        alert('Sebagian foto gagal dimuat: ' + err.message);
    });

    event.target.value = '';
}

function removeFotoItem(idx) {
    var items = getActiveLap().fotoModule.items;
    items.splice(idx, 1);
    scheduleAutoSave();
    renderFotoItemsBuilder();
    updatePreview('modul-foto');
}

function moveFotoItem(idx, delta) {
    var arr = getActiveLap().fotoModule.items;
    var target = idx + delta;
    if (target < 0 || target >= arr.length) return;
    var tmp = arr[idx]; arr[idx] = arr[target]; arr[target] = tmp;
    scheduleAutoSave();
    renderFotoItemsBuilder();
    updatePreview('modul-foto');
}

function updateFotoItemField(idx, field, val) {
    var item = getActiveLap().fotoModule.items[idx];
    if (!item) return;
    item[field] = val;
    scheduleAutoSave();
    updatePreview('modul-foto');
}

function renderFotoItemsBuilder() {
    var el = document.getElementById('lapFotoItemsContainer');
    if (!el) return;
    var items = (getActiveLap().fotoModule && getActiveLap().fotoModule.items) ? getActiveLap().fotoModule.items : [];
    if (items.length === 0) {
        el.innerHTML = '<div class="help-text" style="font-style:italic;">Belum ada foto kegiatan diunggah. Klik tombol "Pilih / Tambah Foto Kegiatan" di atas.</div>';
        return;
    }

    var html = '';
    for (var i = 0; i < items.length; i++) {
        var it = items[i];
        html += '<div class="foto-item-card" data-focus-target="modul-foto">';
        html += '<div class="builder-item-header" style="margin-bottom:5px;"><span>Foto #' + (i + 1) + '</span><div class="builder-actions">';
        if (i > 0) html += '<button type="button" class="btn btn-xs btn-ghost" onclick="moveFotoItem(' + i + ',-1)"><i class="fa-solid fa-arrow-up"></i></button>';
        if (i < items.length - 1) html += '<button type="button" class="btn btn-xs btn-ghost" onclick="moveFotoItem(' + i + ',1)"><i class="fa-solid fa-arrow-down"></i></button>';
        html += '<button type="button" class="btn btn-xs btn-danger" onclick="removeFotoItem(' + i + ')"><i class="fa-solid fa-trash"></i></button>';
        html += '</div></div>';

        html += '<div class="foto-item-layout">' +
            '<div class="foto-thumb-wrap">' + (it.dataUrl ? ('<img src="' + it.dataUrl + '" alt="Foto" class="foto-thumb-img">') : '<i class="fa-solid fa-image" style="color:#94a3b8;"></i>') + '</div>' +
            '<div>' +
                '<div class="form-group" style="margin-bottom:4px;"><label>Keterangan Foto</label>' +
                '<input type="text" data-focus-target="modul-foto" value="' + escapeHtml(it.caption || '') + '" placeholder="Mis. Pembukaan kegiatan / Pengukuran TD..." oninput="updateFotoItemField(' + i + ',\'caption\',this.value)"></div>' +
                '<div class="form-row">' +
                    '<input type="text" data-focus-target="modul-foto" value="' + escapeHtml(it.tanggal || '') + '" placeholder="Tanggal & jam" oninput="updateFotoItemField(' + i + ',\'tanggal\',this.value)">' +
                    '<input type="text" data-focus-target="modul-foto" value="' + escapeHtml(it.lokasi || '') + '" placeholder="Lokasi / Geotag" oninput="updateFotoItemField(' + i + ',\'lokasi\',this.value)">' +
                '</div>' +
            '</div>' +
        '</div>';
        html += '</div>';
    }
    el.innerHTML = html;
}

// ==========================================================================
// BAGIAN 11: MULTI-LAMPIRAN & TEMPLATE CEPAT BUKTI UDNF
// ==========================================================================

function setLapLampiranOrientation(idx, val) {
    var lp = getActiveLap().lampirans[idx];
    if (!lp) return;
    lp.orientation = normalizeOrientation(val, false);
    scheduleAutoSave();
    renderLapLampiransBuilder();
    updatePreview('lamp-' + idx);
}

function addLapLampiran(templateType) {
    var lap = getActiveLap();
    if (!lap.lampirans) lap.lampirans = [];

    if (templateType === 'notulensi') {
        lap.lampirans.push({
            judul: 'NOTULENSI KEGIATAN / PERTEMUAN',
            intro: 'Hari / Tanggal : ' + (lap.periodePelaksanaan || formatTanggalIndo(lap.tanggal)) + '\nTempat : ' + (lap.lokasi || '-') + '\nPimpinan / Pemateri : ' + (lap.namaPenyusun || '-') + '\nAgenda : ' + (lap.judul || '-'),
            orientation: 'portrait',
            tables: [
                {
                    judul: 'Catatan Jalannya Kegiatan, Diskusi & Kesepakatan',
                    cols: ['No', 'Tahap / Pokok Bahasan', 'Uraian Pembahasan & Tanya Jawab', 'Keputusan / Tindak Lanjut'],
                    rows: [
                        ['1', 'Pembukaan & Pengarahan', 'Pembukaan oleh pimpinan/penanggung jawab kegiatan dan penyampaian tujuan.', 'Peserta memahami alur kegiatan'],
                        ['2', 'Penyampaian Materi / Evaluasi', 'Paparan hasil/materi pokok sesuai KAK dan diskusi interaktif.', 'Tercatat poin masalah utama'],
                        ['3', 'Kesepakatan & Penutup', 'Perumusan kesepakatan RTL, pembagian PJ, dan penutupan.', 'Seluruh peserta menyepakati RTL']
                    ]
                }
            ],
            outro: 'Notulen dibuat dengan sebenar-benarnya sebagai bukti rekaman pelaksanaan kegiatan.'
        });
    } else if (templateType === 'daftar_hadir') {
        var emptyRows = [];
        for (var n = 1; n <= 10; n++) {
            emptyRows.push([String(n), '', '', '', '']);
        }
        lap.lampirans.push({
            judul: 'DAFTAR HADIR PESERTA KEGIATAN',
            intro: 'Kegiatan : ' + (lap.judul || '-') + '\nWaktu / Tempat : ' + (lap.periodePelaksanaan || '-') + ' / ' + (lap.lokasi || '-'),
            orientation: 'portrait',
            tables: [
                {
                    judul: 'Formulir Daftar Hadir Peserta',
                    cols: ['No', 'Nama Lengkap', 'Jabatan / Unsur / Desa', 'No. HP', 'Tanda Tangan'],
                    rows: emptyRows
                }
            ],
            outro: ''
        });
    } else if (templateType === 'umpan_balik') {
        lap.lampirans.push({
            judul: 'REKAPITULASI UMPAN BALIK & KELUHAN SASARAN KEGIATAN',
            intro: 'Rekap masukan/umpan balik dari sasaran, masyarakat, lintas program, atau lintas sektor sebagai bukti pemenuhan standar akses & evaluasi (EP 1.1.2 / 2.2.2).',
            orientation: 'landscape',
            tables: [
                {
                    judul: 'Tabel Identifikasi, Analisis & Tindak Lanjut Umpan Balik',
                    cols: ['No', 'Sumber Umpan Balik', 'Uraian Masukan / Keluhan', 'Analisis Penyebab', 'Tindak Lanjut Perbaikan', 'Evaluasi Hasil'],
                    rows: [
                        ['1', 'Peserta / Sasaran', '[Uraikan saran atau keluhan sasaran]', '[Penyebab utama]', '[Langkah perbaikan konkret]', '[Terlaksana / Terpantau]']
                    ]
                }
            ],
            outro: ''
        });
    } else {
        lap.lampirans.push({
            judul: 'LAMPIRAN PENDUKUNG KEGIATAN ' + (lap.lampirans.length + 1),
            intro: '',
            orientation: 'portrait',
            tables: [],
            outro: ''
        });
    }

    scheduleAutoSave();
    renderLapLampiransBuilder();
    updatePreview('lamp-' + (lap.lampirans.length - 1));
}

function removeLapLampiran(idx) {
    if (!confirm('Hapus Lampiran ' + getRoman(idx) + '?')) return;
    var lamps = getActiveLap().lampirans;
    lamps.splice(idx, 1);
    scheduleAutoSave();
    renderLapLampiransBuilder();
    updatePreview(lamps.length > 0 ? ('lamp-' + Math.min(idx, lamps.length - 1)) : 'ttd-akhir');
}

function moveLapLampiran(idx, delta) {
    var arr = getActiveLap().lampirans;
    var target = idx + delta;
    if (target < 0 || target >= arr.length) return;
    var tmp = arr[idx]; arr[idx] = arr[target]; arr[target] = tmp;
    scheduleAutoSave();
    renderLapLampiransBuilder();
    updatePreview('lamp-' + target);
}

function updateLapLampiranField(idx, field, val) {
    var lp = getActiveLap().lampirans[idx];
    if (!lp) return;
    lp[field] = val;
    scheduleAutoSave();
    updatePreview('lamp-' + idx);
}

function renderLapLampiransBuilder() {
    var el = document.getElementById('lapLampiransContainer');
    if (!el) return;
    var lamps = getActiveLap().lampirans || [];
    if (lamps.length === 0) {
        el.innerHTML = '<div class="help-text" style="font-style:italic; margin-bottom:6px;">Belum ada lampiran tambahan. Gunakan tombol "+ Template Notulensi / Daftar Hadir / Umpan Balik" di atas bila perlu.</div>';
        return;
    }

    var html = '';
    for (var i = 0; i < lamps.length; i++) {
        var lp = lamps[i];
        var orient = normalizeOrientation(lp.orientation, false);
        var lbl = 'LAMPIRAN ' + getRoman(i);
        var lpTarget = 'lamp-' + i;

        html += '<div class="builder-item" data-focus-target="' + lpTarget + '">';
        html += '<div class="builder-item-header">';
        html += '<span>' + lbl + '</span>';
        html += '<div class="builder-actions">';
        html += '<select class="orient-select' + (orient === 'landscape' ? ' is-land' : '') + '" data-focus-target="' + lpTarget + '" onchange="setLapLampiranOrientation(' + i + ',this.value)">' +
            '<option value="portrait"' + (orient === 'portrait' ? ' selected' : '') + '>Portrait</option>' +
            '<option value="landscape"' + (orient === 'landscape' ? ' selected' : '') + '>Landscape</option>' +
            '</select>';
        if (i > 0) html += '<button type="button" class="btn btn-xs btn-ghost" onclick="moveLapLampiran(' + i + ',-1)"><i class="fa-solid fa-arrow-up"></i></button>';
        if (i < lamps.length - 1) html += '<button type="button" class="btn btn-xs btn-ghost" onclick="moveLapLampiran(' + i + ',1)"><i class="fa-solid fa-arrow-down"></i></button>';
        html += '<button type="button" class="btn btn-xs btn-danger" onclick="removeLapLampiran(' + i + ')"><i class="fa-solid fa-trash"></i></button>';
        html += '</div></div>';

        html += '<div class="form-group" style="margin-bottom:6px;"><label>Judul ' + lbl + ' (Rata Kiri)</label>' +
            '<input type="text" data-focus-target="' + lpTarget + '" value="' + escapeHtml(lp.judul || '') + '" oninput="updateLapLampiranField(' + i + ',\'judul\',this.value)"></div>';

        html += '<div class="form-group" style="margin-bottom:6px;"><label>Isi / Pengantar Lampiran</label>' +
            '<textarea rows="2" data-focus-target="' + lpTarget + '" oninput="updateLapLampiranField(' + i + ',\'intro\',this.value)">' + escapeHtml(lp.intro || '') + '</textarea></div>';

        html += renderDynamicTablesHtml('laplamp', i, 0, lp.tables || []);

        html += '<button type="button" class="btn btn-xs btn-outline" style="width:100%; margin-top:6px;" onclick="addDynamicTable(\'laplamp\',' + i + ',0)">' +
            '<i class="fa-solid fa-table"></i> + Tambah Tabel pada ' + lbl + '</button>';

        html += '<div class="form-group" style="margin-top:6px; margin-bottom:0;"><label>Catatan Penutup Lampiran</label>' +
            '<textarea rows="2" data-focus-target="' + lpTarget + '" oninput="updateLapLampiranField(' + i + ',\'outro\',this.value)">' + escapeHtml(lp.outro || '') + '</textarea></div>';

        html += '</div>';
    }
    el.innerHTML = html;
}
