// ==========================================================================
// Laporan Kegiatan Akreditasi Puskesmas Builder Pro v1.1 by Anwar Hidayat
// Modul 4/4: Simpan & Upload CSV Laporan v1.1, Bridge Impor CSV KAP/KAK,
//            & AI Assistant Multimodal (Gemini + Groq Fallback via Worker)
//            Terintegrasi Penuh dengan Katalog CSV Standar KMK 165/2023 x ILP
// ==========================================================================

// ==========================================================================
// BAGIAN A: SIMPAN & UPLOAD CSV TERSTRUKTUR LAPORAN v1.1
// ==========================================================================

function csvEscape(val) {
    var s = String(val === undefined || val === null ? '' : val);
    if (/[",\r\n]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
    return s;
}

function csvRow(cols) {
    return cols.map(csvEscape).join(',');
}

function sanitizeFilename(name) {
    return String(name || 'Laporan')
        .replace(/[\\/:*?"<>|]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 120);
}

function trimTrailingEmpty(arr, minLen) {
    var out = arr.slice();
    while (out.length > minLen && out[out.length - 1] === '') out.pop();
    return out;
}

function saveToCSV() {
    var lap = getActiveLap();
    var lines = [];
    lines.push(csvRow(['TIPE', 'F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F7', 'F8', 'F9']));

    var metaPairs = [
        ['app', 'Laporan_Kegiatan_BuilderPro_v1.1'],
        ['docMode', currentDocMode],
        ['paperSize', currentPaperSize],
        ['fontFamily', currentFontFamily],
        ['fontSize', String(currentFontSize)],
        ['lineSpacing', currentLineSpacing],
        ['previewZoom', currentPreviewZoom],
        ['cfgPemda', document.getElementById('cfgPemda').value],
        ['cfgDinas', document.getElementById('cfgDinas').value],
        ['cfgPuskesmas', document.getElementById('cfgPuskesmas').value],
        ['cfgAlamat1', document.getElementById('cfgAlamat1').value],
        ['cfgAlamat2', document.getElementById('cfgAlamat2').value],
        ['cfgKota', document.getElementById('cfgKota').value],
        ['cfgKaPuskesmas', document.getElementById('cfgKaPuskesmas').value],
        ['cfgNipKa', document.getElementById('cfgNipKa').value]
    ];
    for (var m = 0; m < metaPairs.length; m++) {
        lines.push(csvRow(['META', metaPairs[m][0], metaPairs[m][1]]));
    }

    var lapMeta = [
        ['catalogId', lap.catalogId || ''],
        ['judul', lap.judul || ''],
        ['subjudul', lap.subjudul || ''],
        ['kodeDepan', lap.kodeDepan || ''],
        ['noUrut', lap.noUrut || ''],
        ['kodeUnit', lap.kodeUnit || ''],
        ['tahun', lap.tahun || ''],
        ['nomorLengkap', lap.nomorLengkap || ''],
        ['isManualNomor', lap.isManualNomor ? '1' : '0'],
        ['noAcuan', lap.noAcuan || ''],
        ['kodeEP', lap.kodeEP || ''],
        ['kodeRDOWS', lap.kodeRDOWS || ''],
        ['tahunAnggaran', lap.tahunAnggaran || ''],
        ['tanggal', lap.tanggal || ''],
        ['periodePelaksanaan', lap.periodePelaksanaan || ''],
        ['lokasi', lap.lokasi || ''],
        ['klaster', lap.klaster || ''],
        ['sumberDana', lap.sumberDana || ''],
        ['penyusun', lap.penyusun || ''],
        ['jabatanPenyusun', lap.jabatanPenyusun || ''],
        ['namaPenyusun', lap.namaPenyusun || ''],
        ['nipPenyusun', lap.nipPenyusun || ''],
        ['alurTanggungJawab', lap.alurTanggungJawab || ''],
        ['caraIsiHitung', lap.caraIsiHitung || ''],
        ['headingStyle', lap.headingStyle || 'bab'],
        ['showCover', lap.showCover ? '1' : '0'],
        ['showKop', lap.showKop ? '1' : '0'],
        ['showPengesahan', lap.showPengesahan ? '1' : '0'],
        ['showDaftarIsi', lap.showDaftarIsi ? '1' : '0'],
        ['showChecklistEP', lap.showChecklistEP ? '1' : '0'],
        ['showRingkasan', lap.showRingkasan ? '1' : '0'],
        ['showTtdAkhir', lap.showTtdAkhir ? '1' : '0'],
        ['babNewPage', lap.babNewPage ? '1' : '0'],
        ['showFooter', lap.showFooter ? '1' : '0']
    ];
    for (var lm = 0; lm < lapMeta.length; lm++) {
        lines.push(csvRow(['LAP_META', lapMeta[lm][0], lapMeta[lm][1]]));
    }

    var buktiD = lap.buktiD || [];
    for (var bd = 0; bd < buktiD.length; bd++) {
        lines.push(csvRow(['LAP_BUKTI_D', buktiD[bd].checked ? '1' : '0', buktiD[bd].text || '']));
    }

    var rk = lap.ringkasan || {};
    var rkFields = ['dasar', 'pelaksanaan', 'sasaran', 'hasil', 'kendala', 'rtl', 'biaya'];
    for (var rkIdx = 0; rkIdx < rkFields.length; rkIdx++) {
        lines.push(csvRow(['LAP_RINGKASAN', rkFields[rkIdx], rk[rkFields[rkIdx]] || '']));
    }

    var sections = lap.sections || [];
    for (var i = 0; i < sections.length; i++) {
        var sec = sections[i];
        lines.push(csvRow(['LAP_SEC', String(i), sec.judul || '', sec.intro || '', normalizeOrientation(sec.orientation, false), sec.role || 'normal']));

        var secTbls = sec.tables || [];
        for (var st0 = 0; st0 < secTbls.length; st0++) {
            var tb0 = secTbls[st0];
            lines.push(csvRow(['LAP_SEC_TBL_HEAD', String(i), String(st0), tb0.judul || ''].concat(tb0.cols || [])));
            var rows0 = tb0.rows || [];
            for (var sr0 = 0; sr0 < rows0.length; sr0++) {
                lines.push(csvRow(['LAP_SEC_TBL_ROW', String(i), String(st0), ''].concat(rows0[sr0] || [])));
            }
        }

        var subs = sec.subs || [];
        for (var s = 0; s < subs.length; s++) {
            var sub = subs[s];
            lines.push(csvRow(['LAP_SUB', String(i), String(s), sub.judul || '', sub.isi || '', normalizeOrientation(sub.orientation, true)]));
            var subTbls = sub.tables || [];
            for (var st = 0; st < subTbls.length; st++) {
                var stb = subTbls[st];
                lines.push(csvRow(['LAP_SUB_TBL_HEAD', String(i), String(s), String(st), stb.judul || ''].concat(stb.cols || [])));
                var sRows = stb.rows || [];
                for (var sr = 0; sr < sRows.length; sr++) {
                    lines.push(csvRow(['LAP_SUB_TBL_ROW', String(i), String(s), String(st), ''].concat(sRows[sr] || [])));
                }
            }
        }
    }

    // Modul 1: Capaian Indikator
    var cm = lap.capaianModule || { enabled: false, orientation: 'landscape', judul: '', rows: [] };
    lines.push(csvRow(['LAP_CAPAIAN_META', cm.enabled ? '1' : '0', normalizeOrientation(cm.orientation, false), cm.judul || '']));
    for (var ci = 0; ci < (cm.rows || []).length; ci++) {
        var cr = cm.rows[ci];
        lines.push(csvRow(['LAP_CAPAIAN_ROW', cr.indikator || '', cr.satuan || '%', String(cr.target || 0), String(cr.realisasi || 0), cr.modeBanding || 'gte', cr.keterangan || '']));
    }

    // Modul 2: Realisasi Biaya
    var bm = lap.biayaModule || { enabled: false, orientation: 'landscape', judul: '', catatan: '', rows: [] };
    lines.push(csvRow(['LAP_BIAYA_META', bm.enabled ? '1' : '0', normalizeOrientation(bm.orientation, false), bm.judul || '', bm.catatan || '']));
    for (var bi = 0; bi < (bm.rows || []).length; bi++) {
        var br = bm.rows[bi];
        lines.push(csvRow(['LAP_BIAYA_ROW', br.uraian || '', br.sumberDana || '', String(br.pagu || 0), String(br.realisasi || 0), br.keterangan || '']));
    }

    // Modul 3: RTL / TL
    var rm = lap.rtlModule || { enabled: false, orientation: 'landscape', judul: '', rows: [] };
    lines.push(csvRow(['LAP_RTL_META', rm.enabled ? '1' : '0', normalizeOrientation(rm.orientation, false), rm.judul || '']));
    for (var ri = 0; ri < (rm.rows || []).length; ri++) {
        var rr = rm.rows[ri];
        lines.push(csvRow(['LAP_RTL_ROW', rr.masalah || '', rr.akarMasalah || '', rr.rtl || '', rr.pj || '', rr.targetWaktu || '', rr.statusTL || '']));
    }

    // Modul 4: Foto Kegiatan (terkompresi DataURL)
    var fm = lap.fotoModule || { enabled: false, orientation: 'portrait', cols: '2', judul: '', items: [] };
    lines.push(csvRow(['LAP_FOTO_META', fm.enabled ? '1' : '0', normalizeOrientation(fm.orientation, false), fm.cols || '2', fm.judul || '']));
    for (var fi = 0; fi < (fm.items || []).length; fi++) {
        var fit = fm.items[fi];
        lines.push(csvRow(['LAP_FOTO_ITEM', fit.caption || '', fit.tanggal || '', fit.lokasi || '', fit.dataUrl || '']));
    }

    // Multi-Lampiran Tambahan
    var lamps = lap.lampirans || [];
    for (var li = 0; li < lamps.length; li++) {
        var lp = lamps[li];
        lines.push(csvRow(['LAP_LAMP', String(li), lp.judul || '', lp.intro || '', lp.outro || '', normalizeOrientation(lp.orientation, false)]));
        var lTbls = lp.tables || [];
        for (var lt = 0; lt < lTbls.length; lt++) {
            var ltb = lTbls[lt];
            lines.push(csvRow(['LAP_LAMP_TBL_HEAD', String(li), String(lt), ltb.judul || ''].concat(ltb.cols || [])));
            var lRows = ltb.rows || [];
            for (var lr = 0; lr < lRows.length; lr++) {
                lines.push(csvRow(['LAP_LAMP_TBL_ROW', String(li), String(lt), ''].concat(lRows[lr] || [])));
            }
        }
    }

    var filenameBase = lap.shortKind + ' - ' + (lap.judul || getTodayISO());
    var blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = sanitizeFilename(filenameBase) + '.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
}

function uploadFromCSV(event) {
    var file = event.target.files && event.target.files[0];
    if (!file) return;

    var reader = new FileReader();
    reader.onload = function (e) {
        try {
            var rows = parseRFC4180CSV(e.target.result);
            if (!rows || rows.length < 2) {
                alert('Berkas CSV kosong atau format tidak dikenali.');
                return;
            }

            // Deteksi otomatis bila user ternyata mengunggah CSV dari KAP & KAK Builder Pro
            var isKapKakCsv = rows.some(function (r) {
                var t = (r[0] || '').trim().toUpperCase();
                return t === 'KA_META' || t === 'KA_SEC';
            });
            if (isKapKakCsv) {
                if (confirm('Berkas ini adalah ekspor dari KAP & KAK Builder Pro. Impor otomatis rencana, indikator & pagu RAB ke Laporan aktif?')) {
                    applyParsedKAKCsvRows(rows);
                }
                return;
            }

            var meta = {}, lapMeta = {}, rk = {}, buktiD = [];
            var secMap = {}, secOrder = [];
            var lampMap = {}, lampOrder = [];
            var capMeta = null, capRows = [];
            var biayaMeta = null, biayaRows = [];
            var rtlMeta = null, rtlRows = [];
            var fotoMeta = null, fotoItems = [];
            var valid = false;

            function ensureTable(holder, tKey) {
                if (!holder.tablesMap[tKey]) {
                    holder.tablesMap[tKey] = { judul: '', cols: [], rows: [] };
                    holder.tablesOrder.push(tKey);
                }
                return holder.tablesMap[tKey];
            }

            function ensureLamp(key) {
                if (!lampMap[key]) {
                    lampMap[key] = { judul: '', intro: '', outro: '', orientation: 'portrait', tablesMap: {}, tablesOrder: [] };
                    lampOrder.push(key);
                }
                return lampMap[key];
            }

            for (var r = 0; r < rows.length; r++) {
                var c = rows[r];
                var tipe = (c[0] || '').trim().toUpperCase();

                if (tipe === 'META' && c[1]) { meta[c[1]] = c[2] !== undefined ? c[2] : ''; valid = true; }
                else if (tipe === 'LAP_META' && c[1]) { lapMeta[c[1]] = c[2] !== undefined ? c[2] : ''; valid = true; }
                else if (tipe === 'LAP_BUKTI_D') { buktiD.push({ checked: c[1] === '1', text: c[2] || '' }); valid = true; }
                else if (tipe === 'LAP_RINGKASAN' && c[1]) { rk[c[1]] = c[2] !== undefined ? c[2] : ''; valid = true; }
                else if (tipe === 'LAP_SEC') {
                    var sKey = c[1] || String(secOrder.length);
                    secMap[sKey] = {
                        judul: c[2] || '',
                        intro: c[3] || '',
                        orientation: normalizeOrientation(c[4], false),
                        role: c[5] || 'normal',
                        tablesMap: {},
                        tablesOrder: [],
                        subsMap: {},
                        subsOrder: []
                    };
                    secOrder.push(sKey);
                    valid = true;
                }
                else if (tipe === 'LAP_SEC_TBL_HEAD') {
                    var pSecH = secMap[c[1]];
                    if (pSecH) {
                        var tbH0 = ensureTable(pSecH, c[2] || '0');
                        tbH0.judul = c[3] || '';
                        tbH0.cols = trimTrailingEmpty(c.slice(4), 1);
                    }
                    valid = true;
                }
                else if (tipe === 'LAP_SEC_TBL_ROW') {
                    var pSecR = secMap[c[1]];
                    if (pSecR) {
                        var tbR0 = ensureTable(pSecR, c[2] || '0');
                        var colLen0 = Math.max(1, tbR0.cols.length);
                        tbR0.rows.push(c.slice(4, 4 + colLen0));
                    }
                    valid = true;
                }
                else if (tipe === 'LAP_SUB') {
                    var pSec = secMap[c[1]];
                    if (pSec) {
                        var subKey = c[2] || String(pSec.subsOrder.length);
                        pSec.subsMap[subKey] = {
                            judul: c[3] || '',
                            isi: c[4] || '',
                            orientation: normalizeOrientation(c[5], true),
                            tablesMap: {},
                            tablesOrder: []
                        };
                        pSec.subsOrder.push(subKey);
                    }
                    valid = true;
                }
                else if (tipe === 'LAP_SUB_TBL_HEAD') {
                    var pSecSH = secMap[c[1]];
                    var pSubSH = pSecSH && pSecSH.subsMap[c[2]];
                    if (pSubSH) {
                        var stbH = ensureTable(pSubSH, c[3] || '0');
                        stbH.judul = c[4] || '';
                        stbH.cols = trimTrailingEmpty(c.slice(5), 1);
                    }
                    valid = true;
                }
                else if (tipe === 'LAP_SUB_TBL_ROW') {
                    var pSecSR = secMap[c[1]];
                    var pSubSR = pSecSR && pSecSR.subsMap[c[2]];
                    if (pSubSR) {
                        var stbR = ensureTable(pSubSR, c[3] || '0');
                        var sColLen = Math.max(1, stbR.cols.length);
                        stbR.rows.push(c.slice(5, 5 + sColLen));
                    }
                    valid = true;
                }
                else if (tipe === 'LAP_CAPAIAN_META') {
                    capMeta = { enabled: c[1] === '1', orientation: normalizeOrientation(c[2], false), judul: c[3] || '' };
                    valid = true;
                }
                else if (tipe === 'LAP_CAPAIAN_ROW') {
                    capRows.push({
                        indikator: c[1] || '',
                        satuan: c[2] || '%',
                        target: parseFloat(c[3]) || 0,
                        realisasi: parseFloat(c[4]) || 0,
                        modeBanding: c[5] === 'lte' ? 'lte' : 'gte',
                        keterangan: c[6] || ''
                    });
                    valid = true;
                }
                else if (tipe === 'LAP_BIAYA_META') {
                    biayaMeta = { enabled: c[1] === '1', orientation: normalizeOrientation(c[2], false), judul: c[3] || '', catatan: c[4] || '' };
                    valid = true;
                }
                else if (tipe === 'LAP_BIAYA_ROW') {
                    biayaRows.push({
                        uraian: c[1] || '',
                        sumberDana: c[2] || '',
                        pagu: Math.round(parseFloat(c[3]) || 0),
                        realisasi: Math.round(parseFloat(c[4]) || 0),
                        keterangan: c[5] || ''
                    });
                    valid = true;
                }
                else if (tipe === 'LAP_RTL_META') {
                    rtlMeta = { enabled: c[1] === '1', orientation: normalizeOrientation(c[2], false), judul: c[3] || '' };
                    valid = true;
                }
                else if (tipe === 'LAP_RTL_ROW') {
                    rtlRows.push({
                        masalah: c[1] || '',
                        akarMasalah: c[2] || '',
                        rtl: c[3] || '',
                        pj: c[4] || '',
                        targetWaktu: c[5] || '',
                        statusTL: c[6] || ''
                    });
                    valid = true;
                }
                else if (tipe === 'LAP_FOTO_META') {
                    fotoMeta = { enabled: c[1] === '1', orientation: normalizeOrientation(c[2], false), cols: c[3] === '1' ? '1' : '2', judul: c[4] || '' };
                    valid = true;
                }
                else if (tipe === 'LAP_FOTO_ITEM') {
                    fotoItems.push({ caption: c[1] || '', tanggal: c[2] || '', lokasi: c[3] || '', dataUrl: c[4] || '' });
                    valid = true;
                }
                else if (tipe === 'LAP_LAMP') {
                    var lpObj = ensureLamp(c[1] || String(lampOrder.length));
                    lpObj.judul = c[2] || '';
                    lpObj.intro = c[3] || '';
                    lpObj.outro = c[4] || '';
                    lpObj.orientation = normalizeOrientation(c[5], false);
                    valid = true;
                }
                else if (tipe === 'LAP_LAMP_TBL_HEAD') {
                    var lpH = ensureLamp(c[1] || '0');
                    var ltbH = ensureTable(lpH, c[2] || '0');
                    ltbH.judul = c[3] || '';
                    ltbH.cols = trimTrailingEmpty(c.slice(4), 1);
                    valid = true;
                }
                else if (tipe === 'LAP_LAMP_TBL_ROW') {
                    var lpR = ensureLamp(c[1] || '0');
                    var ltbR = ensureTable(lpR, c[2] || '0');
                    var lColLen = Math.max(1, ltbR.cols.length);
                    ltbR.rows.push(c.slice(4, 4 + lColLen));
                    valid = true;
                }
            }

            if (!valid) {
                alert('Berkas CSV bukan format ekspor Laporan Kegiatan Builder Pro.');
                return;
            }

            var idFields = ['cfgPemda', 'cfgDinas', 'cfgPuskesmas', 'cfgAlamat1', 'cfgAlamat2', 'cfgKota', 'cfgKaPuskesmas', 'cfgNipKa'];
            for (var idf = 0; idf < idFields.length; idf++) {
                if (meta[idFields[idf]] !== undefined) {
                    var elId = document.getElementById(idFields[idf]);
                    if (elId) elId.value = meta[idFields[idf]];
                }
            }

            if (meta.docMode && DOC_MODE_META[meta.docMode]) {
                currentDocMode = meta.docMode;
                syncDocModeButtonsUI();
            }
            if (meta.paperSize && PAPER_SIZES[meta.paperSize]) {
                currentPaperSize = meta.paperSize;
                applyPaperSizeStyles(currentPaperSize);
                var pBtns = document.querySelectorAll('.paper-btn');
                for (var pb = 0; pb < pBtns.length; pb++) {
                    pBtns[pb].classList.toggle('active', pBtns[pb].getAttribute('data-size') === currentPaperSize);
                }
            }
            if (meta.fontFamily && FONT_FAMILIES[meta.fontFamily]) currentFontFamily = meta.fontFamily;
            if (meta.fontSize) currentFontSize = parseInt(meta.fontSize, 10) || 11;
            applyFontStyles();

            if (meta.lineSpacing && LINE_SPACINGS[meta.lineSpacing]) currentLineSpacing = meta.lineSpacing;
            applyLineSpacingStyles(currentLineSpacing);

            if (meta.previewZoom && ZOOM_MODES[meta.previewZoom]) {
                currentPreviewZoom = meta.previewZoom;
                syncZoomButtonsUI();
            }

            var lap = getActiveLap();
            var modeMeta = DOC_MODE_META[currentDocMode] || DOC_MODE_META.kegiatan;
            lap.docKind = modeMeta.docKind;
            lap.shortKind = modeMeta.shortKind;
            lap.catalogId = lapMeta.catalogId || '';
            lap.judul = lapMeta.judul || '';
            lap.subjudul = lapMeta.subjudul || '';
            lap.kodeDepan = lapMeta.kodeDepan || '400.7';
            lap.noUrut = lapMeta.noUrut || '001';
            lap.kodeUnit = lapMeta.kodeUnit || '430.9.3.15';
            lap.tahun = lapMeta.tahun || getDefaultYear();
            lap.isManualNomor = (lapMeta.isManualNomor === '1');
            lap.nomorLengkap = lapMeta.nomorLengkap || assembleNomor(lap.kodeDepan, lap.noUrut, lap.kodeUnit, lap.tahun);
            lap.noAcuan = lapMeta.noAcuan || '';
            lap.kodeEP = lapMeta.kodeEP || '';
            lap.kodeRDOWS = lapMeta.kodeRDOWS || 'D, W';
            lap.tahunAnggaran = lapMeta.tahunAnggaran || getDefaultYear();
            lap.tanggal = lapMeta.tanggal || getTodayISO();
            lap.periodePelaksanaan = lapMeta.periodePelaksanaan || '';
            lap.lokasi = lapMeta.lokasi || '';
            lap.klaster = lapMeta.klaster || '';
            lap.sumberDana = lapMeta.sumberDana || '';
            lap.penyusun = lapMeta.penyusun || '';
            lap.jabatanPenyusun = lapMeta.jabatanPenyusun || '';
            lap.namaPenyusun = lapMeta.namaPenyusun || '';
            lap.nipPenyusun = lapMeta.nipPenyusun || '';
            lap.alurTanggungJawab = lapMeta.alurTanggungJawab || '';
            lap.caraIsiHitung = lapMeta.caraIsiHitung || '';
            lap.headingStyle = lapMeta.headingStyle || 'bab';
            lap.showCover = (lapMeta.showCover !== '0');
            lap.showKop = (lapMeta.showKop !== '0');
            lap.showPengesahan = (lapMeta.showPengesahan !== '0');
            lap.showDaftarIsi = (lapMeta.showDaftarIsi !== '0');
            lap.showChecklistEP = (lapMeta.showChecklistEP !== '0');
            lap.showRingkasan = (lapMeta.showRingkasan !== '0');
            lap.showTtdAkhir = (lapMeta.showTtdAkhir !== '0');
            lap.babNewPage = (lapMeta.babNewPage === '1');
            lap.showFooter = (lapMeta.showFooter !== '0');

            lap.buktiD = buktiD;
            lap.ringkasan = {
                dasar: rk.dasar || '',
                pelaksanaan: rk.pelaksanaan || '',
                sasaran: rk.sasaran || '',
                hasil: rk.hasil || '',
                kendala: rk.kendala || '',
                rtl: rk.rtl || '',
                biaya: rk.biaya || ''
            };

            lap.sections = secOrder.map(function (sk) {
                var sObj = secMap[sk];
                return {
                    judul: sObj.judul,
                    intro: sObj.intro,
                    orientation: sObj.orientation || 'portrait',
                    role: sObj.role || 'normal',
                    tables: sObj.tablesOrder.map(function (tk) { return sObj.tablesMap[tk]; }),
                    subs: sObj.subsOrder.map(function (sbk) {
                        var sbObj = sObj.subsMap[sbk];
                        return {
                            judul: sbObj.judul,
                            isi: sbObj.isi,
                            orientation: sbObj.orientation || 'inherit',
                            tables: sbObj.tablesOrder.map(function (tk2) { return sbObj.tablesMap[tk2]; })
                        };
                    })
                };
            });

            if (capMeta) lap.capaianModule = { enabled: capMeta.enabled, orientation: capMeta.orientation, judul: capMeta.judul, rows: capRows };
            if (biayaMeta) lap.biayaModule = { enabled: biayaMeta.enabled, orientation: biayaMeta.orientation, judul: biayaMeta.judul, catatan: biayaMeta.catatan, rows: biayaRows };
            if (rtlMeta) lap.rtlModule = { enabled: rtlMeta.enabled, orientation: rtlMeta.orientation, judul: rtlMeta.judul, rows: rtlRows };
            if (fotoMeta) lap.fotoModule = { enabled: fotoMeta.enabled, orientation: fotoMeta.orientation, cols: fotoMeta.cols, judul: fotoMeta.judul, items: fotoItems };

            lap.lampirans = lampOrder.map(function (lk) {
                var lObj = lampMap[lk];
                return {
                    judul: lObj.judul,
                    intro: lObj.intro,
                    outro: lObj.outro,
                    orientation: lObj.orientation || 'portrait',
                    tables: lObj.tablesOrder.map(function (tk) { return lObj.tablesMap[tk]; })
                };
            });

            saveDraftToLocalStorage();
            loadLapFormFromState();
            updatePreview('kop-cover');
        } catch (err) {
            alert('Gagal membaca berkas CSV: ' + err.message);
        }
    };
    reader.readAsText(file, 'UTF-8');
    event.target.value = '';
}

// ==========================================================================
// BAGIAN B: BRIDGE IMPOR OTOMATIS DARI CSV KAP & KAK BUILDER PRO
// ==========================================================================

function importFromKAKCSV(event) {
    var file = event.target.files && event.target.files[0];
    if (!file) return;

    var reader = new FileReader();
    reader.onload = function (e) {
        try {
            var rows = parseRFC4180CSV(e.target.result);
            applyParsedKAKCsvRows(rows);
        } catch (err) {
            alert('Gagal mengimpor CSV KAP/KAK: ' + err.message);
        }
    };
    reader.readAsText(file, 'UTF-8');
    event.target.value = '';
}

function applyParsedKAKCsvRows(rows) {
    var meta = {}, kaMeta = {}, rk = {};
    var rabRows = [], indikatorRows = [];
    var isValidKa = false;

    for (var i = 0; i < rows.length; i++) {
        var c = rows[i];
        var tipe = (c[0] || '').trim().toUpperCase();
        if (tipe === 'META' && c[1]) meta[c[1]] = c[2] || '';
        else if (tipe === 'KA_META' && c[1]) { kaMeta[c[1]] = c[2] || ''; isValidKa = true; }
        else if (tipe === 'KA_RINGKASAN' && c[1]) { rk[c[1]] = c[2] || ''; isValidKa = true; }
        else if (tipe === 'KA_RAB_ROW') {
            var vol = parseFloat(c[2]) || 0;
            var frek = parseFloat(c[4]) || 0;
            var hrg = parseFloat(c[6]) || 0;
            var pagu = Math.round(vol * frek * hrg);
            rabRows.push({
                uraian: c[1] || '',
                sumberDana: c[7] || kaMeta.sumberDana || 'BOK',
                pagu: pagu,
                realisasi: pagu,
                keterangan: 'Pagu dari RAB ' + (meta.docMode === 'kap' ? 'KAP' : 'KAK') + ' (sesuaikan angka realisasi aktual)'
            });
            isValidKa = true;
        }
        else if (tipe === 'KA_LAMP_TBL_ROW') {
            // Struktur standar Lampiran 1 KAP/KAK: [No, Indikator, Target, Instrumen, Frekuensi, PJ]
            var indName = (c[5] || '').trim();
            var rawTarget = (c[6] || '').trim();
            if (indName) {
                var numMatch = rawTarget.replace(',', '.').match(/(\d+(?:\.\d+)?)/);
                var tgtNum = numMatch ? parseFloat(numMatch[1]) : 100;
                var sat = rawTarget.indexOf('%') >= 0 ? '%' : (rawTarget.toLowerCase().indexOf('hari') >= 0 ? 'Hari' : '');
                var isLte = rawTarget.indexOf('<=') >= 0 || rawTarget.indexOf('<') >= 0;
                indikatorRows.push({
                    indikator: indName,
                    satuan: sat || '%',
                    target: tgtNum,
                    realisasi: 0,
                    modeBanding: isLte ? 'lte' : 'gte',
                    keterangan: 'Target acuan: ' + rawTarget + ' (Isi realisasi aktual)'
                });
            }
        }
    }

    if (!isValidKa) {
        alert('Berkas ini bukan ekspor CSV dari aplikasi KAP & KAK Builder Pro.');
        return;
    }

    // Sesuaikan mode otomatis: KAP -> Program/Periodik, KAK -> Kegiatan
    var targetMode = (meta.docMode === 'kap') ? 'program' : 'kegiatan';
    if (currentDocMode !== targetMode) {
        currentDocMode = targetMode;
        syncDocModeButtonsUI();
    }

    var lap = getActiveLap();
    var mMeta = DOC_MODE_META[currentDocMode];
    lap.docKind = mMeta.docKind;
    lap.shortKind = mMeta.shortKind;

    var srcKind = (meta.docMode === 'kap') ? 'KAP' : 'KAK';
    var cleanTitle = (kaMeta.judul || '').replace(/^KERANGKA ACUAN (PROGRAM|KEGIATAN)\s*/i, '').trim();
    lap.judul = cleanTitle || lap.judul;
    lap.subjudul = (kaMeta.subjudul ? (kaMeta.subjudul + ' • ') : '') + 'Realisasi Turunan ' + srcKind;
    lap.noAcuan = kaMeta.nomorLengkap || assembleNomor(kaMeta.kodeDepan, kaMeta.noUrut, kaMeta.kodeUnit, kaMeta.tahun);
    lap.tahunAnggaran = kaMeta.tahunAnggaran || getDefaultYear();
    lap.klaster = kaMeta.klaster || lap.klaster;
    lap.sumberDana = kaMeta.sumberDana || lap.sumberDana;
    lap.penyusun = kaMeta.penyusun || lap.penyusun;
    lap.jabatanPenyusun = kaMeta.jabatanPenyusun || lap.jabatanPenyusun;
    if (kaMeta.namaPenyusun) lap.namaPenyusun = kaMeta.namaPenyusun;
    if (kaMeta.nipPenyusun) lap.nipPenyusun = kaMeta.nipPenyusun;
    if (rk.when) lap.periodePelaksanaan = rk.when;
    if (rk.where) lap.lokasi = rk.where;

    lap.ringkasan.dasar = 'Dilaksanakan mengacu pada ' + srcKind + ' Nomor ' + (lap.noAcuan || '-') + '. ' + (rk.why || '');
    lap.ringkasan.pelaksanaan = (rk.when ? ('Waktu: ' + rk.when + '. ') : '') + (rk.where ? ('Lokasi: ' + rk.where + '. ') : '') + (rk.who || '');
    lap.ringkasan.sasaran = rk.whom || lap.ringkasan.sasaran;
    if (rk.whatOutput) lap.ringkasan.hasil = 'Target Output ' + srcKind + ': ' + rk.whatOutput + ' [Lengkapi dengan realisasi aktual].';

    if (indikatorRows.length > 0) {
        lap.capaianModule.enabled = true;
        lap.capaianModule.rows = indikatorRows;
    }
    if (rabRows.length > 0) {
        lap.biayaModule.enabled = true;
        lap.biayaModule.rows = rabRows;
    }

    syncAllMetricsToRingkasan(true);
    saveDraftToLocalStorage();
    loadLapFormFromState();
    updatePreview('ringkasan-pdca');
    alert('Berhasil mengimpor rencana dari ' + srcKind + ' (' + indikatorRows.length + ' indikator & ' + rabRows.length + ' komponen pagu RAB).\n\nSilakan lengkapi angka realisasi aktual atau gunakan AI Assistant untuk menyusun narasi evaluasinya.');
}

// ==========================================================================
// BAGIAN C: AI ASSISTANT (GEMINI + GROQ FALLBACK • KONTEKS CSV STANDAR)
// ==========================================================================

var aiActionMode = 'generate'; // 'generate' | 'revise'
var aiReferenceFiles = [];
var aiUndoSnapshot = null;
var aiIsBusy = false;
var aiActiveCatalogObj = null;

function initAiAssistantUI() {
    var dropzone = document.getElementById('aiDropzone');
    if (dropzone) {
        dropzone.addEventListener('dragover', function (e) {
            e.preventDefault();
            dropzone.classList.add('is-dragover');
        });
        dropzone.addEventListener('dragleave', function () {
            dropzone.classList.remove('is-dragover');
        });
        dropzone.addEventListener('drop', function (e) {
            e.preventDefault();
            dropzone.classList.remove('is-dragover');
            if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) {
                addAiReferenceFiles(e.dataTransfer.files);
            }
        });
    }

    var backdrop = document.getElementById('aiAssistantModal');
    if (backdrop) {
        backdrop.addEventListener('click', function (e) {
            if (e.target === backdrop && !aiIsBusy) closeAiModal();
        });
    }

    document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && !aiIsBusy) {
            var modal = document.getElementById('aiAssistantModal');
            if (modal && modal.style.display !== 'none') closeAiModal();
        }
    });
}

function renderAiCatalogContextBox() {
    var box = document.getElementById('aiCatalogContextBox');
    if (!box) return;
    var lap = getActiveLap();
    var cat = aiActiveCatalogObj || findCatalogById(lap.catalogId) || (typeof getSelectedCatalogItem === 'function' ? getSelectedCatalogItem() : null);

    if (cat) {
        box.innerHTML =
            '<div><strong><i class="fa-solid fa-book-medical"></i> Konteks Standar Akreditasi Aktif yang Disuntikkan ke AI:</strong></div>' +
            '<div style="margin-top:3px;"><strong>' + escapeHtml(cat.bab + ' — ' + cat.ep_kode) + '</strong> (' + escapeHtml(cat.kode_rdows) + ') • ' + escapeHtml(cat.nama_laporan) + '</div>' +
            '<div style="margin-top:2px; font-size:0.69rem; color:#0f766e;"><strong>Tabel Wajib:</strong> ' + escapeHtml(cat.template_tabel_judul) + ' (' + escapeHtml((cat.template_tabel_kolom || []).join(', ')) + ')</div>' +
            '<div style="margin-top:2px; font-size:0.69rem;"><strong>Rumus &amp; Aturan:</strong> ' + escapeHtml(cat.cara_isi_dan_hitung) + '</div>';
    } else {
        box.innerHTML =
            '<div><strong><i class="fa-solid fa-book-medical"></i> Konteks Standar Akreditasi:</strong> ' + escapeHtml(lap.kodeEP || 'Umum KMK 165/2023 x ILP x CKG') + '</div>' +
            '<div style="margin-top:2px; font-size:0.69rem;">Tip: Pilih standar EP di <em>Navigator 2-Arah</em> agar AI otomatis mengunci kolom tabel, rumus perhitungan, dan checklist bukti Kode D sesuai standar.</div>';
    }
}

function openAiModal(explicitCatalogItem) {
    var modal = document.getElementById('aiAssistantModal');
    if (!modal) return;

    var lap = getActiveLap();
    aiActiveCatalogObj = explicitCatalogItem || findCatalogById(lap.catalogId) || null;

    var subEl = document.getElementById('aiActiveModeSubtitle');
    if (subEl) {
        subEl.textContent = 'Cloudflare Workers Aman (Gemini Utama + Groq Fallback) • Mode Aktif: ' + lap.docKind;
    }

    renderAiCatalogContextBox();
    setAiActionMode(aiActionMode);
    renderAiFileList();
    updateAiUndoButton();

    modal.style.display = 'flex';
    setTimeout(function () {
        var ta = document.getElementById('aiPromptInput');
        if (ta) ta.focus();
    }, 60);
}

function closeAiModal() {
    if (aiIsBusy) return;
    var modal = document.getElementById('aiAssistantModal');
    if (modal) modal.style.display = 'none';
}

function setAiActionMode(mode) {
    aiActionMode = (mode === 'revise') ? 'revise' : 'generate';

    var tabGen = document.getElementById('tabAiGenerate');
    var tabRev = document.getElementById('tabAiRevise');
    var scopeWrap = document.getElementById('aiReviseScopeWrap');
    var lblPrompt = document.getElementById('lblAiPrompt');
    var promptEl = document.getElementById('aiPromptInput');

    if (tabGen) tabGen.classList.toggle('active', aiActionMode === 'generate');
    if (tabRev) tabRev.classList.toggle('active', aiActionMode === 'revise');
    if (scopeWrap) scopeWrap.style.display = (aiActionMode === 'revise') ? 'block' : 'none';

    var lap = getActiveLap();
    if (lblPrompt) {
        lblPrompt.textContent = (aiActionMode === 'revise')
            ? ('Instruksi Revisi / Audit Bukti Kode D pada ' + lap.docKind + ' Aktif')
            : ('Kronologi / Data Hasil Kegiatan & Instruksi Penyusunan ' + lap.docKind);
    }

    if (promptEl) {
        promptEl.placeholder = (aiActionMode === 'revise')
            ? 'Contoh: "Audit apakah laporan aktif sudah memenuhi seluruh EP dan bukti Kode D. Pertajam analisis akar masalah (5 Whys), hitung ulang persentase capaian sesuai rumus standar, dan lengkapi RTL/TL."'
            : 'Contoh: "Tanggal 14 Juli 2026 di Balai Desa Jambesari, target 40 lansia, hadir 36 lansia, diperiksa CKG ditemukan 14 hipertensi dan 5 DM, 100% diedukasi dan 9 dirujuk Pandu PTM. Dana BOK pagu Rp 1.200.000 realisasi Rp 1.120.000. Susun laporan lengkap sesuai EP!"';
    }

    renderAiQuickPrompts();
}

function renderAiQuickPrompts() {
    var wrap = document.getElementById('aiQuickPrompts');
    if (!wrap) return;
    var lap = getActiveLap();
    var cat = aiActiveCatalogObj || findCatalogById(lap.catalogId);
    var chips = [];

    if (aiActionMode === 'generate') {
        if (cat) {
            chips.push({
                label: 'Susun Penuh Sesuai EP ' + cat.kriteria,
                text: 'Susun laporan lengkap dan realistis untuk "' + cat.nama_laporan + '" guna memenuhi ' + cat.bab + ' ' + cat.ep_kode + ' di UPTD Puskesmas Jambesari Tahun ' + getDefaultYear() + '. Wajib menggunakan tabel standar "' + cat.template_tabel_judul + '", menerapkan rumus perhitungan yang tepat, melengkapi checklist Bukti Kode D, serta menyusun analisis akar masalah dan RTL/TL.'
            });
        }
        chips.push({
            label: 'Laporan Program CKG (Pengganti PIS-PK)',
            text: 'Susun Laporan Program Cek Kesehatan Gratis (CKG) Semester I Tahun ' + getDefaultYear() + ' sebagai pengganti PIS-PK (Standar 2.5) mencakup 5 kelompok siklus hidup di 9 desa, pemetaan faktor risiko tertinggi, realisasi intervensi lanjut lintas klaster/UKP, analisis kesenjangan & RTL.'
        });
        chips.push({
            label: 'Laporan dari File Acuan (Excel/KAK/Foto)',
            text: 'Ekstrak seluruh angka sasaran, realisasi, tabel data, dan realisasi biaya dari file acuan yang saya unggah, lalu susun menjadi laporan akreditasi lengkap siap cetak sesuai kaidah PDCA/PDSA dan KMK 165/2023.'
        });
    } else {
        chips = [
            {
                label: 'Audit Kelengkapan Bukti Kode D & EP',
                text: 'Audit laporan aktif terhadap standar KMK 165/2023. Lengkapi kekurangan bukti dokumen Kode D, pastikan kesesuaian antara Ringkasan Eksekutif, Tabel Utama, Capaian Indikator, dan Matriks RTL/TL agar siap telusur surveior.'
            },
            {
                label: 'Pertajam Analisis 5 Whys & PDSA',
                text: 'Pertajam bagian evaluasi, analisis akar masalah (5 Whys), dan Rencana Tindak Lanjut (RTL/PDSA) untuk setiap indikator yang belum mencapai target 100%, tanpa merusak data angka yang sudah benar.'
            },
            {
                label: 'Hapus Istilah PIS-PK -> Mutakhirkan ke CKG',
                text: 'Mutakhirkan seluruh narasi dan rujukan regulasi pada laporan aktif sesuai UU 17/2023, PP 28/2024, Permenkes 19/2024 (ILP), dan pastikan setiap rujukan lama PIS-PK diperbarui ke Program Cek Kesehatan Gratis (CKG).'
            }
        ];
    }

    var html = '';
    for (var i = 0; i < chips.length; i++) {
        html += '<button type="button" class="ai-quick-chip" onclick="applyAiQuickPrompt(' + i + ')">' +
            '<i class="fa-solid fa-bolt"></i> ' + escapeHtml(chips[i].label) + '</button>';
    }
    wrap.innerHTML = html;
    wrap._chipsData = chips;
}

function applyAiQuickPrompt(idx) {
    var wrap = document.getElementById('aiQuickPrompts');
    var promptEl = document.getElementById('aiPromptInput');
    if (!wrap || !wrap._chipsData || !wrap._chipsData[idx] || !promptEl) return;
    promptEl.value = wrap._chipsData[idx].text;
    promptEl.focus();
}

// ==========================================================================
// MANAJEMEN FILE ACUAN MULTIMODAL (PDF, DOCX, XLSX/XLS, CSV, TXT, GAMBAR)
// ==========================================================================

function formatBytesReadable(bytes) {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
}

function getAiTotalFileBytes() {
    var sum = 0;
    for (var i = 0; i < aiReferenceFiles.length; i++) sum += (aiReferenceFiles[i].size || 0);
    return sum;
}

function handleAiFilesSelected(event) {
    var files = event.target.files;
    if (files && files.length) addAiReferenceFiles(files);
    event.target.value = '';
}

function addAiReferenceFiles(fileList) {
    var maxTotal = AI_WORKER_CONFIG.maxTotalBytes || (4 * 1024 * 1024);
    var rejected = [];

    for (var i = 0; i < fileList.length; i++) {
        var f = fileList[i];
        var exists = aiReferenceFiles.some(function (x) { return x.name === f.name && x.size === f.size; });
        if (exists) continue;
        if (getAiTotalFileBytes() + f.size > maxTotal) {
            rejected.push(f.name);
            continue;
        }
        aiReferenceFiles.push(f);
    }

    renderAiFileList();
    if (rejected.length > 0) {
        setAiStatus('is-error', 'Sebagian file dilewati karena total ukuran melebihi batas aman 4 MB: ' + rejected.join(', '));
    }
}

function removeAiReferenceFile(idx) {
    aiReferenceFiles.splice(idx, 1);
    renderAiFileList();
}

function resetAiReferenceFiles() {
    aiReferenceFiles = [];
    var inp = document.getElementById('aiRefFilesInput');
    if (inp) inp.value = '';
    renderAiFileList();
}

function renderAiFileList() {
    var el = document.getElementById('aiFileListContainer');
    var btnReset = document.getElementById('btnResetAiFiles');
    if (!el) return;
    if (btnReset) btnReset.style.display = aiReferenceFiles.length > 0 ? 'inline-flex' : 'none';

    if (aiReferenceFiles.length === 0) {
        el.innerHTML = '';
        return;
    }

    var totalBytes = getAiTotalFileBytes();
    var html = '';
    for (var i = 0; i < aiReferenceFiles.length; i++) {
        var f = aiReferenceFiles[i];
        var ext = (f.name.split('.').pop() || '').toLowerCase();
        var icon = 'fa-file-lines';
        if (ext === 'pdf') icon = 'fa-file-pdf';
        else if (ext === 'xlsx' || ext === 'xls' || ext === 'csv') icon = 'fa-file-excel';
        else if (ext === 'docx' || ext === 'doc') icon = 'fa-file-word';
        else if (ext === 'jpg' || ext === 'jpeg' || ext === 'png' || ext === 'webp') icon = 'fa-file-image';

        html += '<div class="ai-file-chip">' +
            '<div class="ai-file-chip-info">' +
                '<i class="fa-solid ' + icon + '" style="color:#4f46e5;"></i>' +
                '<span class="ai-file-chip-name">' + escapeHtml(f.name) + '</span>' +
                '<span class="ai-file-chip-meta">(' + formatBytesReadable(f.size) + ')</span>' +
            '</div>' +
            '<button type="button" class="btn btn-xs btn-danger" onclick="removeAiReferenceFile(' + i + ')"><i class="fa-solid fa-xmark"></i></button>' +
        '</div>';
    }
    html += '<small class="help-text" style="margin-top:2px;">Total terlampir: <strong>' + formatBytesReadable(totalBytes) + '</strong> / 4,00 MB</small>';
    el.innerHTML = html;
}

function readFileAsArrayBuffer(file) {
    return new Promise(function (resolve, reject) {
        var r = new FileReader();
        r.onload = function () { resolve(r.result); };
        r.onerror = function () { reject(new Error('Gagal membaca ' + file.name)); };
        r.readAsArrayBuffer(file);
    });
}

function readFileAsText(file) {
    return new Promise(function (resolve, reject) {
        var r = new FileReader();
        r.onload = function () { resolve(String(r.result || '')); };
        r.onerror = function () { reject(new Error('Gagal membaca teks ' + file.name)); };
        r.readAsText(file, 'UTF-8');
    });
}

function readFileAsBase64(file) {
    return new Promise(function (resolve, reject) {
        var r = new FileReader();
        r.onload = function () {
            var res = String(r.result || '');
            var idx = res.indexOf(',');
            resolve(idx >= 0 ? res.slice(idx + 1) : res);
        };
        r.onerror = function () { reject(new Error('Gagal mengonversi ' + file.name)); };
        r.readAsDataURL(file);
    });
}

function buildAiPartsFromReferenceFiles() {
    var promises = aiReferenceFiles.map(function (file) {
        var name = file.name || 'lampiran';
        var ext = (name.split('.').pop() || '').toLowerCase();

        if (ext === 'xlsx' || ext === 'xls') {
            return readFileAsArrayBuffer(file).then(function (buf) {
                if (typeof XLSX === 'undefined') throw new Error('Pustaka Excel (SheetJS) belum termuat.');
                var wb = XLSX.read(buf, { type: 'array' });
                var chunks = ['=== FILE EXCEL ACUAN: ' + name + ' ==='];
                for (var s = 0; s < wb.SheetNames.length; s++) {
                    var shName = wb.SheetNames[s];
                    chunks.push('--- Sheet: ' + shName + ' ---\n' + XLSX.utils.sheet_to_csv(wb.Sheets[shName]).slice(0, 18000));
                }
                return { text: chunks.join('\n') };
            });
        }

        if (ext === 'docx') {
            return readFileAsArrayBuffer(file).then(function (buf) {
                if (typeof mammoth === 'undefined') throw new Error('Pustaka Word (Mammoth) belum termuat.');
                return mammoth.extractRawText({ arrayBuffer: buf }).then(function (res) {
                    return { text: '=== FILE WORD ACUAN: ' + name + ' ===\n' + String(res.value || '').slice(0, 32000) };
                });
            });
        }

        if (ext === 'csv' || ext === 'txt' || ext === 'md' || ext === 'json') {
            return readFileAsText(file).then(function (txt) {
                return { text: '=== FILE TEKS/CSV ACUAN: ' + name + ' ===\n' + txt.slice(0, 32000) };
            });
        }

        if (ext === 'pdf' || ext === 'jpg' || ext === 'jpeg' || ext === 'png' || ext === 'webp') {
            var mime = file.type;
            if (!mime) {
                if (ext === 'pdf') mime = 'application/pdf';
                else if (ext === 'png') mime = 'image/png';
                else if (ext === 'webp') mime = 'image/webp';
                else mime = 'image/jpeg';
            }
            return readFileAsBase64(file).then(function (b64) {
                return { inlineData: { mimeType: mime, data: b64 } };
            });
        }

        return readFileAsText(file).then(function (txt) {
            return { text: '=== FILE ACUAN: ' + name + ' ===\n' + txt.slice(0, 20000) };
        });
    });

    return Promise.all(promises);
}

// ==========================================================================
// SYSTEM PROMPT TERINTEGRASI CSV STANDAR, EKSEKUSI WORKER & APPLY JSON
// ==========================================================================

function setAiStatus(cssClass, htmlMsg) {
    var box = document.getElementById('aiStatusBox');
    if (!box) return;
    if (!htmlMsg) {
        box.style.display = 'none';
        box.innerHTML = '';
        return;
    }
    box.className = 'ai-status-box ' + cssClass;
    box.innerHTML = htmlMsg;
    box.style.display = 'block';
}

function updateAiUndoButton() {
    var btn = document.getElementById('btnUndoAi');
    if (!btn) return;
    var hasSnap = !!(aiUndoSnapshot && aiUndoSnapshot.docMode === currentDocMode);
    btn.style.display = hasSnap ? 'inline-flex' : 'none';
}

function undoLastAiChange() {
    if (!aiUndoSnapshot || aiUndoSnapshot.docMode !== currentDocMode) return;
    laporanStates[currentDocMode] = JSON.parse(aiUndoSnapshot.json);
    aiUndoSnapshot = null;
    updateAiUndoButton();
    saveDraftToLocalStorage();
    loadLapFormFromState();
    updatePreview('kop-cover');
    setAiStatus('is-success', '<i class="fa-solid fa-check-circle"></i> Laporan berhasil dikembalikan ke kondisi tepat sebelum proses AI terakhir.');
}

function buildAiSystemInstruction(lap, actionMode, reviseScope, catalogObj) {
    var scopeGuide = '';
    if (actionMode === 'revise') {
        if (reviseScope === 'ringkasan_pelaksanaan') {
            scopeGuide = 'FOKUS REVISI: Hanya perbarui ringkasan, Bab Pendahuluan, dan Bab Pelaksanaan/Tabel Utama. Pertahankan capaianModule, biayaModule, rtlModule, dan lampirans tetap utuh.';
        } else if (reviseScope === 'capaian_biaya') {
            scopeGuide = 'FOKUS REVISI: Hanya perbarui capaianModule, biayaModule, dan tabel angka terkait. Pertahankan bab narasi lain dan lampirans tetap utuh.';
        } else if (reviseScope === 'evaluasi_rtl') {
            scopeGuide = 'FOKUS REVISI: Hanya perbarui buktiD, rtlModule, Bab Evaluasi/RTL, dan lampirans. Pertahankan bab awal & data capaian tetap utuh.';
        } else if (reviseScope === 'all') {
            scopeGuide = 'FOKUS REVISI: Lakukan audit menyeluruh terhadap kelengkapan Kode D, rumus perhitungan, dan keselarasan PDCA/PDSA seluruh dokumen aktif.';
        } else {
            scopeGuide = 'FOKUS REVISI: Ubah HANYA bagian yang diminta atau terdampak instruksi/file acuan; pertahankan bagian lain agar tidak hilang.';
        }
    }

    var catalogPromptBlock = '';
    if (catalogObj) {
        catalogPromptBlock = [
            'ACUAN WAJIB DARI KATALOG STANDAR AKREDITASI (CSV):',
            '- Kode Standar / EP: ' + catalogObj.bab + ' — Standar ' + catalogObj.standar + ', Kriteria ' + catalogObj.kriteria + ', ' + catalogObj.ep_kode + ' (RDOWS: ' + catalogObj.kode_rdows + ')',
            '- Klaster ILP: ' + catalogObj.label_klaster,
            '- Ruang Lingkup Standar: ' + catalogObj.ringkasan_standar,
            '- Daftar Bukti Dokumen Wajib (Kode D): ' + (catalogObj.bukti_d_wajib || []).join(' ; '),
            '- Judul & Kolom Tabel Spesifik Wajib (pasang pada Bab Pelaksanaan/Rekapitulasi Data Utama): "' + catalogObj.template_tabel_judul + '" dengan kolom tepat: ' + JSON.stringify(catalogObj.template_tabel_kolom),
            '- Cara Pengisian & Rumus Hitung Wajib: ' + catalogObj.cara_isi_dan_hitung,
            '- Alur Pelaporan: ' + catalogObj.alur_pelaporan,
            '- Pertanggungjawaban: ' + catalogObj.pertanggungjawaban
        ].join('\n');
    }

    return [
        'Anda adalah Konsultan Ahli Akreditasi Puskesmas, Manajemen Mutu FKTP, dan Integrasi Layanan Primer (ILP) Kementerian Kesehatan RI.',
        'Tugas Anda adalah menyusun atau merevisi ' + lap.docKind + ' dalam bahasa Indonesia formal, objektif, terukur, dan bebas gaya bahasa figuratif/metafora.',
        'KEBIJAKAN & REGULASI MUTAKHIR YANG WAJIB DIPATUHI:',
        '1. Merujuk UU No. 17 Tahun 2023 tentang Kesehatan, PP No. 28 Tahun 2024, Permenkes No. 34 Tahun 2022, KMK No. HK.01.07/MENKES/165/2023 tentang Standar Akreditasi Puskesmas, Permenkes No. 30 Tahun 2022 (INM), Permenkes No. 6 Tahun 2024 (SPM), dan Permenkes No. 19 Tahun 2024 (ILP).',
        '2. ATURAN KHUSUS TRANSFORMASI PROGRAM: Program PIS-PK SUDAH DIHAPUS dan DIGANTIKAN oleh Program CKG (Cek Kesehatan Gratis) berbasis siklus hidup ILP (Bayi Baru Lahir, Balita/Prasekolah, Anak Sekolah/Remaja, Usia Dewasa, Lanjut Usia) dengan pelaporan di ASIK/SatuSehat. Jangan pernah menyusun laporan yang masih memakai pendataan IKS PIS-PK kecuali menyebut secara singkat bahwa PIS-PK telah digantikan CKG.',
        '3. Setiap laporan WAJIB memenuhi siklus PDCA/PDSA dan menjawab bukti Kode D akreditasi: kesesuaian pelaksanaan vs RPK/KAK (Do), data capaian kuantitatif Target vs Realisasi (Check/Study), analisis akar masalah (5 Whys/Fishbone), serta Rencana Tindak Lanjut & status perbaikan (Act).',
        catalogPromptBlock,
        '4. Struktur "sections" wajib menggunakan role yang tepat agar tabel modul otomatis menyatu pada Bab-nya: role "normal" untuk Pendahuluan/Pelaksanaan (dengan tabel spesifik standar di field "tables") & Penutup; role "capaian" untuk Bab Capaian Indikator; role "biaya" untuk Bab Realisasi Biaya (bila ada biaya); role "rtl" untuk Bab Analisis Masalah & RTL/TL.',
        '5. Pada "capaianModule.rows": target & realisasi WAJIB angka murni (number), modeBanding "gte" (>= target) atau "lte" (<= target seperti waktu tunggu/Drop Out/hari).',
        '6. Pada "biayaModule.rows": pagu & realisasi WAJIB angka bulat Rupiah (number tanpa titik/Rp). Jangan masukkan baris Total karena aplikasi menghitung Total & Terbilang otomatis.',
        '7. Bila user melampirkan file acuan (KAK/KAP, Excel rekap, ASIK/CKG, notulensi, foto catatan), ekstrak data riil secara akurat tanpa mengarang ulang angka yang sudah ada di file.',
        scopeGuide,
        'KELUARAN WAJIB: Kembalikan HANYA SATU objek JSON valid (tanpa teks pembuka/penutup, tanpa tag <think>) dengan skema tepat berikut:',
        '{',
        '  "summaryNote": "Ringkasan 2-3 kalimat tentang apa yang disusun/diaudit oleh AI",',
        '  "judul": "STRING HURUF KAPITAL",',
        '  "subjudul": "STRING",',
        '  "noAcuan": "STRING",',
        '  "kodeEP": "STRING",',
        '  "kodeRDOWS": "STRING",',
        '  "periodePelaksanaan": "STRING",',
        '  "lokasi": "STRING",',
        '  "klaster": "STRING",',
        '  "sumberDana": "STRING",',
        '  "penyusun": "STRING",',
        '  "jabatanPenyusun": "STRING",',
        '  "alurTanggungJawab": "STRING",',
        '  "buktiD": [ { "text": "STRING", "checked": true } ],',
        '  "ringkasan": { "dasar":"", "pelaksanaan":"", "sasaran":"", "hasil":"", "kendala":"", "rtl":"", "biaya":"" },',
        '  "sections": [',
        '    {',
        '      "judul": "PENDAHULUAN",',
        '      "intro": "Paragraf atau daftar bernomor (1. ...\\n2. ...)",',
        '      "orientation": "portrait" | "landscape",',
        '      "role": "normal" | "capaian" | "biaya" | "rtl",',
        '      "tables": [ { "judul": "Tabel ...", "cols": ["No","..."], "rows": [["1","..."]] } ],',
        '      "subs": [ { "judul": "...", "isi": "...", "orientation": "inherit", "tables": [] } ]',
        '    }',
        '  ],',
        '  "capaianModule": {',
        '    "enabled": true, "orientation": "landscape", "judul": "Tabel ...",',
        '    "rows": [ { "indikator":"", "satuan":"%", "target":100, "realisasi":95, "modeBanding":"gte", "keterangan":"" } ]',
        '  },',
        '  "biayaModule": {',
        '    "enabled": true, "orientation": "landscape", "judul": "Tabel ...", "catatan": "",',
        '    "rows": [ { "uraian":"", "sumberDana":"BOK", "pagu":1000000, "realisasi":950000, "keterangan":"" } ]',
        '  },',
        '  "rtlModule": {',
        '    "enabled": true, "orientation": "landscape", "judul": "Tabel ...",',
        '    "rows": [ { "masalah":"", "akarMasalah":"", "rtl":"", "pj":"", "targetWaktu":"", "statusTL":"" } ]',
        '  },',
        '  "lampirans": [',
        '    { "judul": "...", "intro": "...", "orientation": "portrait", "tables": [ { "judul": "...", "cols": ["No","..."], "rows": [["1","..."]] } ], "outro": "" }',
        '  ]',
        '}'
    ].filter(Boolean).join('\n');
}

function extractJsonFromAiText(rawText) {
    var txt = String(rawText || '').trim();
    if (!txt) throw new Error('Respons AI kosong.');

    // Hapus blok reasoning <think>...</think> dari model Groq/Qwen bila muncul
    txt = txt.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
    // Hapus pagar markdown ```json ... ```
    txt = txt.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();

    try {
        return JSON.parse(txt);
    } catch (e1) {
        var firstBrace = txt.indexOf('{');
        var lastBrace = txt.lastIndexOf('}');
        if (firstBrace >= 0 && lastBrace > firstBrace) {
            return JSON.parse(txt.slice(firstBrace, lastBrace + 1));
        }
        throw new Error('Format JSON dari AI tidak lengkap atau terpotong. Silakan klik proses ulang.');
    }
}

function normalizeAiTables(tables) {
    if (!Array.isArray(tables)) return [];
    var out = [];
    for (var i = 0; i < tables.length; i++) {
        var tb = tables[i];
        if (!tb || !Array.isArray(tb.cols) || tb.cols.length === 0) continue;
        var cols = tb.cols.map(function (c) { return String(c === undefined || c === null ? '' : c); });
        var rows = Array.isArray(tb.rows)
            ? tb.rows.map(function (r) {
                var arr = Array.isArray(r) ? r : [];
                var normalized = [];
                for (var c = 0; c < cols.length; c++) {
                    normalized.push(arr[c] !== undefined && arr[c] !== null ? String(arr[c]) : '');
                }
                return normalized;
            })
            : [];
        out.push({ judul: String(tb.judul || ''), cols: cols, rows: rows });
    }
    return out;
}

function parseCleanNumber(val) {
    if (typeof val === 'number' && !isNaN(val)) return val;
    var s = String(val || '0').replace(/[^\d,.-]/g, '').replace(',', '.');
    var n = parseFloat(s);
    return isNaN(n) ? 0 : n;
}

function applyAiJsonToActiveState(aiObj) {
    var lap = getActiveLap();
    var keepIdentity = document.getElementById('aiKeepIdentity') ? document.getElementById('aiKeepIdentity').checked : true;
    var autoSyncSummary = document.getElementById('aiAutoSyncSummary') ? document.getElementById('aiAutoSyncSummary').checked : true;

    aiUndoSnapshot = {
        docMode: currentDocMode,
        json: JSON.stringify(lap)
    };
    updateAiUndoButton();

    if (typeof aiObj.judul === 'string' && aiObj.judul.trim()) lap.judul = aiObj.judul.trim();
    if (typeof aiObj.subjudul === 'string') lap.subjudul = aiObj.subjudul.trim();
    if (typeof aiObj.noAcuan === 'string' && aiObj.noAcuan.trim()) lap.noAcuan = aiObj.noAcuan.trim();
    if (typeof aiObj.kodeEP === 'string' && aiObj.kodeEP.trim()) lap.kodeEP = aiObj.kodeEP.trim();
    if (typeof aiObj.kodeRDOWS === 'string' && aiObj.kodeRDOWS.trim()) lap.kodeRDOWS = aiObj.kodeRDOWS.trim();
    if (typeof aiObj.periodePelaksanaan === 'string' && aiObj.periodePelaksanaan.trim()) lap.periodePelaksanaan = aiObj.periodePelaksanaan.trim();
    if (typeof aiObj.lokasi === 'string' && aiObj.lokasi.trim()) lap.lokasi = aiObj.lokasi.trim();
    if (typeof aiObj.klaster === 'string' && aiObj.klaster.trim()) lap.klaster = aiObj.klaster.trim();
    if (typeof aiObj.sumberDana === 'string' && aiObj.sumberDana.trim()) lap.sumberDana = aiObj.sumberDana.trim();
    if (typeof aiObj.alurTanggungJawab === 'string' && aiObj.alurTanggungJawab.trim()) lap.alurTanggungJawab = aiObj.alurTanggungJawab.trim();

    if (!keepIdentity || aiActionMode === 'generate') {
        if (typeof aiObj.penyusun === 'string' && aiObj.penyusun.trim()) lap.penyusun = aiObj.penyusun.trim();
        if (typeof aiObj.jabatanPenyusun === 'string' && aiObj.jabatanPenyusun.trim()) lap.jabatanPenyusun = aiObj.jabatanPenyusun.trim();
    }

    if (Array.isArray(aiObj.buktiD) && aiObj.buktiD.length > 0) {
        lap.buktiD = aiObj.buktiD.map(function (b) {
            if (typeof b === 'string') return { text: b, checked: true };
            return { text: String((b && b.text) || ''), checked: b && b.checked !== false };
        }).filter(function (x) { return x.text.trim(); });
    }

    if (aiObj.ringkasan && typeof aiObj.ringkasan === 'object') {
        var rFields = ['dasar', 'pelaksanaan', 'sasaran', 'hasil', 'kendala', 'rtl', 'biaya'];
        for (var rf = 0; rf < rFields.length; rf++) {
            var k = rFields[rf];
            if (typeof aiObj.ringkasan[k] === 'string' && aiObj.ringkasan[k].trim()) {
                lap.ringkasan[k] = aiObj.ringkasan[k].trim();
            }
        }
    }

    if (Array.isArray(aiObj.sections) && aiObj.sections.length > 0) {
        var usedRoles = {};
        lap.sections = aiObj.sections.map(function (sec) {
            var role = (sec && (sec.role === 'capaian' || sec.role === 'biaya' || sec.role === 'rtl')) ? sec.role : 'normal';
            if (role !== 'normal') {
                if (usedRoles[role]) role = 'normal';
                else usedRoles[role] = true;
            }
            var subs = Array.isArray(sec && sec.subs)
                ? sec.subs.map(function (sb) {
                    return {
                        judul: String((sb && sb.judul) || ''),
                        isi: String((sb && sb.isi) || ''),
                        orientation: normalizeOrientation(sb && sb.orientation, true),
                        tables: normalizeAiTables(sb && sb.tables)
                    };
                })
                : [];
            return {
                judul: String((sec && sec.judul) || 'BAB'),
                intro: String((sec && sec.intro) || ''),
                orientation: normalizeOrientation(sec && sec.orientation, false),
                role: role,
                tables: normalizeAiTables(sec && sec.tables),
                subs: subs
            };
        });
    }

    if (aiObj.capaianModule && typeof aiObj.capaianModule === 'object') {
        var cm = aiObj.capaianModule;
        lap.capaianModule.enabled = (cm.enabled !== false);
        lap.capaianModule.orientation = normalizeOrientation(cm.orientation || 'landscape', false);
        if (typeof cm.judul === 'string' && cm.judul.trim()) lap.capaianModule.judul = cm.judul.trim();
        if (Array.isArray(cm.rows)) {
            lap.capaianModule.rows = cm.rows.map(function (r) {
                return {
                    indikator: String((r && r.indikator) || ''),
                    satuan: String((r && r.satuan) || '%'),
                    target: parseCleanNumber(r && r.target),
                    realisasi: parseCleanNumber(r && r.realisasi),
                    modeBanding: (r && r.modeBanding === 'lte') ? 'lte' : 'gte',
                    keterangan: String((r && r.keterangan) || '')
                };
            });
        }
    }

    if (aiObj.biayaModule && typeof aiObj.biayaModule === 'object') {
        var bm = aiObj.biayaModule;
        lap.biayaModule.enabled = Boolean(bm.enabled && Array.isArray(bm.rows) && bm.rows.length > 0);
        lap.biayaModule.orientation = normalizeOrientation(bm.orientation || 'landscape', false);
        if (typeof bm.judul === 'string' && bm.judul.trim()) lap.biayaModule.judul = bm.judul.trim();
        if (typeof bm.catatan === 'string') lap.biayaModule.catatan = bm.catatan.trim();
        if (Array.isArray(bm.rows)) {
            lap.biayaModule.rows = bm.rows.map(function (r) {
                return {
                    uraian: String((r && r.uraian) || ''),
                    sumberDana: String((r && r.sumberDana) || 'BOK'),
                    pagu: Math.round(parseCleanNumber(r && r.pagu)),
                    realisasi: Math.round(parseCleanNumber(r && r.realisasi)),
                    keterangan: String((r && r.keterangan) || '')
                };
            });
        }
    }

    if (aiObj.rtlModule && typeof aiObj.rtlModule === 'object') {
        var rm = aiObj.rtlModule;
        lap.rtlModule.enabled = (rm.enabled !== false);
        lap.rtlModule.orientation = normalizeOrientation(rm.orientation || 'landscape', false);
        if (typeof rm.judul === 'string' && rm.judul.trim()) lap.rtlModule.judul = rm.judul.trim();
        if (Array.isArray(rm.rows)) {
            lap.rtlModule.rows = rm.rows.map(function (r) {
                return {
                    masalah: String((r && r.masalah) || ''),
                    akarMasalah: String((r && r.akarMasalah) || ''),
                    rtl: String((r && r.rtl) || ''),
                    pj: String((r && r.pj) || ''),
                    targetWaktu: String((r && r.targetWaktu) || ''),
                    statusTL: String((r && r.statusTL) || '')
                };
            });
        }
    }

    if (Array.isArray(aiObj.lampirans) && aiObj.lampirans.length > 0) {
        lap.lampirans = aiObj.lampirans.map(function (lp) {
            return {
                judul: String((lp && lp.judul) || 'LAMPIRAN'),
                intro: String((lp && lp.intro) || ''),
                orientation: normalizeOrientation((lp && lp.orientation) || 'portrait', false),
                tables: normalizeAiTables(lp && lp.tables),
                outro: String((lp && lp.outro) || '')
            };
        });
    }

    syncSlotSectionOrientationsFromModules(lap);
    if (autoSyncSummary) syncAllMetricsToRingkasan(true);

    saveDraftToLocalStorage();
    loadLapFormFromState();
    updatePreview('pemetaan-ep');
}

function runAiAssistant() {
    if (aiIsBusy) return;

    var promptText = (document.getElementById('aiPromptInput').value || '').trim();
    if (!promptText && aiReferenceFiles.length === 0) {
        setAiStatus('is-error', '<i class="fa-solid fa-triangle-exclamation"></i> Mohon isi kronologi/instruksi atau unggah minimal satu file acuan terlebih dahulu.');
        return;
    }

    var workerUrl = (AI_WORKER_CONFIG && AI_WORKER_CONFIG.url || '').trim();
    var workerToken = (AI_WORKER_CONFIG && AI_WORKER_CONFIG.token || '').trim();
    if (!workerUrl || !workerToken) {
        setAiStatus('is-error', '<i class="fa-solid fa-triangle-exclamation"></i> Konfigurasi Cloudflare Worker belum diisi pada <code>js-core-presets.js</code>.');
        return;
    }

    var lap = getActiveLap();
    var idData = getIdentityData();
    var catalogObj = aiActiveCatalogObj || findCatalogById(lap.catalogId) || null;
    var reviseScope = document.getElementById('aiReviseScope') ? document.getElementById('aiReviseScope').value : 'auto';
    var providerPref = document.getElementById('aiProviderPref') ? document.getElementById('aiProviderPref').value : 'auto';
    var btnRun = document.getElementById('btnRunAiAssistant');

    aiIsBusy = true;
    if (btnRun) {
        btnRun.disabled = true;
        btnRun.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> AI Sedang Menganalisis...';
    }
    setAiStatus('is-loading', '<i class="fa-solid fa-circle-notch fa-spin"></i> Memproses file acuan, konteks standar CSV &amp; mengirim ke Worker AI (Gemini / Groq Fallback)...');

    buildAiPartsFromReferenceFiles()
        .then(function (fileParts) {
            var userHeaderText = [
                'JENIS DOKUMEN: ' + lap.docKind + ' (' + lap.shortKind + ')',
                'MODE AKSI: ' + (aiActionMode === 'revise' ? 'REVISI & AUDIT LAPORAN AKTIF' : 'SUSUN LAPORAN BARU'),
                'INSTANSI: ' + idData.puskesmas + ' (' + idData.pemda + ', Tahun Anggaran ' + (lap.tahunAnggaran || getDefaultYear()) + ')',
                'KRONOLOGI / DATA / INSTRUKSI PENGGUNA:\n' + (promptText || 'Susun/revisi laporan akreditasi secara lengkap berdasarkan berkas acuan terlampir.')
            ];

            if (aiActionMode === 'revise') {
                var snapshotForAi = {
                    judul: lap.judul,
                    subjudul: lap.subjudul,
                    noAcuan: lap.noAcuan,
                    kodeEP: lap.kodeEP,
                    kodeRDOWS: lap.kodeRDOWS,
                    periodePelaksanaan: lap.periodePelaksanaan,
                    lokasi: lap.lokasi,
                    klaster: lap.klaster,
                    sumberDana: lap.sumberDana,
                    penyusun: lap.penyusun,
                    jabatanPenyusun: lap.jabatanPenyusun,
                    alurTanggungJawab: lap.alurTanggungJawab,
                    buktiD: lap.buktiD,
                    ringkasan: lap.ringkasan,
                    sections: lap.sections,
                    capaianModule: lap.capaianModule,
                    biayaModule: lap.biayaModule,
                    rtlModule: lap.rtlModule,
                    lampirans: lap.lampirans
                };
                userHeaderText.push('\nDATA LAPORAN AKTIF SAAT INI (JSON):\n' + JSON.stringify(snapshotForAi));
            }

            var parts = [{ text: userHeaderText.join('\n') }].concat(fileParts);

            return fetch(workerUrl, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-App-Token': workerToken
                },
                body: JSON.stringify({
                    providerPreference: providerPref,
                    systemInstruction: buildAiSystemInstruction(lap, aiActionMode, reviseScope, catalogObj),
                    parts: parts,
                    temperature: aiActionMode === 'revise' ? 0.22 : 0.32
                })
            });
        })
        .then(function (res) {
            return res.json().then(function (data) {
                if (!res.ok || !data || data.ok === false) {
                    throw new Error((data && data.error) ? data.error : ('HTTP ' + res.status));
                }
                return data;
            });
        })
        .then(function (data) {
            var parsed = extractJsonFromAiText(data.text);
            applyAiJsonToActiveState(parsed);

            var note = (parsed && parsed.summaryNote)
                ? escapeHtml(parsed.summaryNote)
                : ('Dokumen ' + lap.docKind + ' berhasil disusun dan diterapkan ke preview.');
            var engineBadge = (data.provider || data.model)
                ? (' <span style="opacity:0.8;">[' + escapeHtml((data.provider || 'AI').toUpperCase()) + ': ' + escapeHtml(data.model || '') + ']</span>')
                : '';
            setAiStatus('is-success', '<i class="fa-solid fa-circle-check"></i> <strong>Berhasil diterapkan ke laporan aktif!</strong>' + engineBadge + '<br>' + note);
        })
        .catch(function (err) {
            var msg = (err && err.message) ? err.message : 'Terjadi kesalahan saat menghubungi server AI.';
            setAiStatus('is-error', '<i class="fa-solid fa-circle-xmark"></i> <strong>Gagal memproses AI:</strong> ' + escapeHtml(msg));
        })
        .finally(function () {
            aiIsBusy = false;
            if (btnRun) {
                btnRun.disabled = false;
                btnRun.innerHTML = '<i class="fa-solid fa-sparkles"></i> Proses dengan AI';
            }
        });
}
