// ==========================================================================
// Laporan Kegiatan Akreditasi Puskesmas Builder Pro v2.0 by Anwar Hidayat
// Modul 5/5: Simpan & Upload CSV v2.0 (Kompatibel v1.1 + Bridge KAP/KAK),
//            Pre-Flight Semantic Continuity Auditor, & AI Assistant v2.0
//            (Injeksi 12 CSV, Regulasi Luas, Smart Tool & 20 Preset Cepat)
// ==========================================================================

// ==========================================================================
// BAGIAN A: SIMPAN & UPLOAD CSV TERSTRUKTUR LAPORAN v2.0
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
        ['app', 'Laporan_Kegiatan_BuilderPro_v2.0'],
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

    var lOpts = lap.lampiranOptions || { notulensi: true, daftar_hadir: true, umpan_balik: true, smart_tool: true };
    lines.push(csvRow(['LAP_LAMP_OPTS', lOpts.notulensi ? '1' : '0', lOpts.daftar_hadir ? '1' : '0', lOpts.umpan_balik ? '1' : '0', lOpts.smart_tool ? '1' : '0']));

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

    // Bab III: Capaian
    var cm = lap.capaianModule || { enabled: false, orientation: 'landscape', judul: '', rows: [] };
    lines.push(csvRow(['LAP_CAPAIAN_META', cm.enabled ? '1' : '0', normalizeOrientation(cm.orientation, false), cm.judul || '']));
    for (var ci = 0; ci < (cm.rows || []).length; ci++) {
        var cr = cm.rows[ci];
        lines.push(csvRow(['LAP_CAPAIAN_ROW', cr.indikator || '', cr.satuan || '%', String(cr.target || 0), String(cr.realisasi || 0), cr.modeBanding || 'gte', cr.keterangan || '']));
    }

    // Bab IV.1: Evaluasi 4+1 Dimensi
    var e4 = lap.eval4DModule || { enabled: false, orientation: 'landscape', judul: '', rows: [] };
    lines.push(csvRow(['LAP_EVAL4D_META', e4.enabled ? '1' : '0', normalizeOrientation(e4.orientation, false), e4.judul || '']));
    for (var e4i = 0; e4i < (e4.rows || []).length; e4i++) {
        var e4r = e4.rows[e4i];
        lines.push(csvRow(['LAP_EVAL4D_ROW', e4r.dimensi || '', e4r.rencana || '', e4r.realisasi || '', e4r.ketepatan || 'Tepat', e4r.kendala || '', e4r.usulanPerubahan || '']));
    }

    // Bab IV.2: Evaluasi LP/LS
    var lpMod = lap.evalLpLsModule || { enabled: false, orientation: 'landscape', judul: '', rows: [] };
    lines.push(csvRow(['LAP_LPLS_META', lpMod.enabled ? '1' : '0', normalizeOrientation(lpMod.orientation, false), lpMod.judul || '']));
    for (var lpi = 0; lpi < (lpMod.rows || []).length; lpi++) {
        var lpr = lpMod.rows[lpi];
        lines.push(csvRow(['LAP_LPLS_ROW', lpr.unsur || '', lpr.jenis || 'LS', lpr.peranRencana || '', lpr.dukunganNyata || '', lpr.hambatan || '', lpr.masukan || '', lpr.rtlTl || '']));
    }

    // Bab V: Hasil Smart Tool
    var sm = lap.smartToolModule || { enabled: false, orientation: 'landscape', toolId: '', title: '', summary: '', cols: [], rows: [] };
    lines.push(csvRow(['LAP_SMARTTOOL_META', sm.enabled ? '1' : '0', normalizeOrientation(sm.orientation, false), sm.toolId || '', sm.title || '', sm.summary || '']));
    if (sm.cols && sm.cols.length > 0) {
        lines.push(csvRow(['LAP_SMARTTOOL_COLS'].concat(sm.cols)));
        for (var smi = 0; smi < (sm.rows || []).length; smi++) {
            lines.push(csvRow(['LAP_SMARTTOOL_ROW'].concat(sm.rows[smi] || [])));
        }
    }

    // Bab VI: Realisasi Biaya
    var bm = lap.biayaModule || { enabled: false, orientation: 'landscape', judul: '', catatan: '', rows: [] };
    lines.push(csvRow(['LAP_BIAYA_META', bm.enabled ? '1' : '0', normalizeOrientation(bm.orientation, false), bm.judul || '', bm.catatan || '']));
    for (var bi = 0; bi < (bm.rows || []).length; bi++) {
        var br = bm.rows[bi];
        lines.push(csvRow(['LAP_BIAYA_ROW', br.uraian || '', br.sumberDana || '', String(br.pagu || 0), String(br.realisasi || 0), br.keterangan || '']));
    }

    // Bab VII: Closed-Loop RTL/TL
    var rm = lap.rtlModule || { enabled: false, orientation: 'landscape', judul: '', rows: [] };
    lines.push(csvRow(['LAP_RTL_META', rm.enabled ? '1' : '0', normalizeOrientation(rm.orientation, false), rm.judul || '']));
    for (var ri = 0; ri < (rm.rows || []).length; ri++) {
        var rr = rm.rows[ri];
        var evalTxt = (rr.evaluasiTL !== undefined) ? rr.evaluasiTL : (rr.statusTL || '');
        lines.push(csvRow(['LAP_RTL_ROW', rr.masalah || '', rr.akarMasalah || '', rr.rtl || '', rr.realisasiTL || '', rr.pj || '', rr.targetWaktu || '', evalTxt]));
    }

    // Lampiran Foto
    var fm = lap.fotoModule || { enabled: false, orientation: 'portrait', cols: '2', judul: '', items: [] };
    lines.push(csvRow(['LAP_FOTO_META', fm.enabled ? '1' : '0', normalizeOrientation(fm.orientation, false), fm.cols || '2', fm.judul || '']));
    for (var fi = 0; fi < (fm.items || []).length; fi++) {
        var fit = fm.items[fi];
        lines.push(csvRow(['LAP_FOTO_ITEM', fit.caption || '', fit.tanggal || '', fit.lokasi || '', fit.dataUrl || '']));
    }

    // Multi-Lampiran
    var lamps = lap.lampirans || [];
    for (var li = 0; li < lamps.length; li++) {
        var lp = lamps[li];
        lines.push(csvRow(['LAP_LAMP', String(li), lp.judul || '', lp.intro || '', lp.outro || '', normalizeOrientation(lp.orientation, false), lp.tag || '']));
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

            var meta = {}, lapMeta = {}, rk = {}, buktiD = [], lampOpts = null;
            var secMap = {}, secOrder = [], lampMap = {}, lampOrder = [];
            var capMeta = null, capRows = [];
            var e4Meta = null, e4Rows = [];
            var lpMeta = null, lpRows = [];
            var stMeta = null, stCols = [], stRows = [];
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
                    lampMap[key] = { tag: '', judul: '', intro: '', outro: '', orientation: 'portrait', tablesMap: {}, tablesOrder: [] };
                    lampOrder.push(key);
                }
                return lampMap[key];
            }

            for (var r = 0; r < rows.length; r++) {
                var c = rows[r];
                var tipe = (c[0] || '').trim().toUpperCase();

                if (tipe === 'META' && c[1]) { meta[c[1]] = c[2] !== undefined ? c[2] : ''; valid = true; }
                else if (tipe === 'LAP_META' && c[1]) { lapMeta[c[1]] = c[2] !== undefined ? c[2] : ''; valid = true; }
                else if (tipe === 'LAP_LAMP_OPTS') {
                    lampOpts = { notulensi: c[1] === '1', daftar_hadir: c[2] === '1', umpan_balik: c[3] === '1', smart_tool: c[4] === '1' };
                    valid = true;
                }
                else if (tipe === 'LAP_BUKTI_D') { buktiD.push({ checked: c[1] === '1', text: c[2] || '' }); valid = true; }
                else if (tipe === 'LAP_RINGKASAN' && c[1]) { rk[c[1]] = c[2] !== undefined ? c[2] : ''; valid = true; }
                else if (tipe === 'LAP_SEC') {
                    var sKey = c[1] || String(secOrder.length);
                    secMap[sKey] = { judul: c[2] || '', intro: c[3] || '', orientation: normalizeOrientation(c[4], false), role: c[5] || 'normal', tablesMap: {}, tablesOrder: [], subsMap: {}, subsOrder: [] };
                    secOrder.push(sKey);
                    valid = true;
                }
                else if (tipe === 'LAP_SEC_TBL_HEAD') {
                    var pSecH = secMap[c[1]];
                    if (pSecH) { var tbH0 = ensureTable(pSecH, c[2] || '0'); tbH0.judul = c[3] || ''; tbH0.cols = trimTrailingEmpty(c.slice(4), 1); }
                    valid = true;
                }
                else if (tipe === 'LAP_SEC_TBL_ROW') {
                    var pSecR = secMap[c[1]];
                    if (pSecR) { var tbR0 = ensureTable(pSecR, c[2] || '0'); tbR0.rows.push(c.slice(4, 4 + Math.max(1, tbR0.cols.length))); }
                    valid = true;
                }
                else if (tipe === 'LAP_SUB') {
                    var pSec = secMap[c[1]];
                    if (pSec) {
                        var subKey = c[2] || String(pSec.subsOrder.length);
                        pSec.subsMap[subKey] = { judul: c[3] || '', isi: c[4] || '', orientation: normalizeOrientation(c[5], true), tablesMap: {}, tablesOrder: [] };
                        pSec.subsOrder.push(subKey);
                    }
                    valid = true;
                }
                else if (tipe === 'LAP_SUB_TBL_HEAD') {
                    var pSecSH = secMap[c[1]], pSubSH = pSecSH && pSecSH.subsMap[c[2]];
                    if (pSubSH) { var stbH = ensureTable(pSubSH, c[3] || '0'); stbH.judul = c[4] || ''; stbH.cols = trimTrailingEmpty(c.slice(5), 1); }
                    valid = true;
                }
                else if (tipe === 'LAP_SUB_TBL_ROW') {
                    var pSecSR = secMap[c[1]], pSubSR = pSecSR && pSecSR.subsMap[c[2]];
                    if (pSubSR) { var stbR = ensureTable(pSubSR, c[3] || '0'); stbR.rows.push(c.slice(5, 5 + Math.max(1, stbR.cols.length))); }
                    valid = true;
                }
                else if (tipe === 'LAP_CAPAIAN_META') { capMeta = { enabled: c[1] === '1', orientation: normalizeOrientation(c[2], false), judul: c[3] || '' }; valid = true; }
                else if (tipe === 'LAP_CAPAIAN_ROW') {
                    capRows.push({ indikator: c[1] || '', satuan: c[2] || '%', target: parseFloat(c[3]) || 0, realisasi: parseFloat(c[4]) || 0, modeBanding: c[5] === 'lte' ? 'lte' : 'gte', keterangan: c[6] || '' });
                    valid = true;
                }
                else if (tipe === 'LAP_EVAL4D_META') { e4Meta = { enabled: c[1] === '1', orientation: normalizeOrientation(c[2], false), judul: c[3] || '' }; valid = true; }
                else if (tipe === 'LAP_EVAL4D_ROW') {
                    e4Rows.push({ dimensi: c[1] || '', rencana: c[2] || '', realisasi: c[3] || '', ketepatan: c[4] || 'Tepat', kendala: c[5] || '', usulanPerubahan: c[6] || '' });
                    valid = true;
                }
                else if (tipe === 'LAP_LPLS_META') { lpMeta = { enabled: c[1] === '1', orientation: normalizeOrientation(c[2], false), judul: c[3] || '' }; valid = true; }
                else if (tipe === 'LAP_LPLS_ROW') {
                    lpRows.push({ unsur: c[1] || '', jenis: c[2] || 'LS', peranRencana: c[3] || '', dukunganNyata: c[4] || '', hambatan: c[5] || '', masukan: c[6] || '', rtlTl: c[7] || '' });
                    valid = true;
                }
                else if (tipe === 'LAP_SMARTTOOL_META') {
                    stMeta = { enabled: c[1] === '1', orientation: normalizeOrientation(c[2], false), toolId: c[3] || '', title: c[4] || '', summary: c[5] || '' };
                    valid = true;
                }
                else if (tipe === 'LAP_SMARTTOOL_COLS') { stCols = trimTrailingEmpty(c.slice(1), 1); valid = true; }
                else if (tipe === 'LAP_SMARTTOOL_ROW') { stRows.push(c.slice(1, 1 + Math.max(1, stCols.length))); valid = true; }
                else if (tipe === 'LAP_BIAYA_META') { biayaMeta = { enabled: c[1] === '1', orientation: normalizeOrientation(c[2], false), judul: c[3] || '', catatan: c[4] || '' }; valid = true; }
                else if (tipe === 'LAP_BIAYA_ROW') {
                    biayaRows.push({ uraian: c[1] || '', sumberDana: c[2] || '', pagu: Math.round(parseFloat(c[3]) || 0), realisasi: Math.round(parseFloat(c[4]) || 0), keterangan: c[5] || '' });
                    valid = true;
                }
                else if (tipe === 'LAP_RTL_META') { rtlMeta = { enabled: c[1] === '1', orientation: normalizeOrientation(c[2], false), judul: c[3] || '' }; valid = true; }
                else if (tipe === 'LAP_RTL_ROW') {
                    // Kompatibel v2.0 (8 kolom) dan v1.1 (7 kolom)
                    if (c.length >= 8 && c[7] !== undefined && c[7] !== '') {
                        rtlRows.push({ masalah: c[1] || '', akarMasalah: c[2] || '', rtl: c[3] || '', realisasiTL: c[4] || '', pj: c[5] || '', targetWaktu: c[6] || '', evaluasiTL: c[7] || '' });
                    } else {
                        rtlRows.push({ masalah: c[1] || '', akarMasalah: c[2] || '', rtl: c[3] || '', realisasiTL: '', pj: c[4] || '', targetWaktu: c[5] || '', evaluasiTL: c[6] || '' });
                    }
                    valid = true;
                }
                else if (tipe === 'LAP_FOTO_META') { fotoMeta = { enabled: c[1] === '1', orientation: normalizeOrientation(c[2], false), cols: c[3] === '1' ? '1' : '2', judul: c[4] || '' }; valid = true; }
                else if (tipe === 'LAP_FOTO_ITEM') { fotoItems.push({ caption: c[1] || '', tanggal: c[2] || '', lokasi: c[3] || '', dataUrl: c[4] || '' }); valid = true; }
                else if (tipe === 'LAP_LAMP') {
                    var lpObj = ensureLamp(c[1] || String(lampOrder.length));
                    lpObj.judul = c[2] || ''; lpObj.intro = c[3] || ''; lpObj.outro = c[4] || '';
                    lpObj.orientation = normalizeOrientation(c[5], false);
                    lpObj.tag = c[6] || '';
                    valid = true;
                }
                else if (tipe === 'LAP_LAMP_TBL_HEAD') {
                    var lpH = ensureLamp(c[1] || '0'), ltbH = ensureTable(lpH, c[2] || '0');
                    ltbH.judul = c[3] || ''; ltbH.cols = trimTrailingEmpty(c.slice(4), 1); valid = true;
                }
                else if (tipe === 'LAP_LAMP_TBL_ROW') {
                    var lpR = ensureLamp(c[1] || '0'), ltbR = ensureTable(lpR, c[2] || '0');
                    ltbR.rows.push(c.slice(4, 4 + Math.max(1, ltbR.cols.length))); valid = true;
                }
            }

            if (!valid) { alert('Berkas CSV bukan format ekspor Laporan Kegiatan Builder Pro.'); return; }

            var idFields = ['cfgPemda', 'cfgDinas', 'cfgPuskesmas', 'cfgAlamat1', 'cfgAlamat2', 'cfgKota', 'cfgKaPuskesmas', 'cfgNipKa'];
            for (var idf = 0; idf < idFields.length; idf++) {
                if (meta[idFields[idf]] !== undefined) {
                    var elId = document.getElementById(idFields[idf]);
                    if (elId) elId.value = meta[idFields[idf]];
                }
            }

            if (meta.docMode && DOC_MODE_META[meta.docMode]) { currentDocMode = meta.docMode; syncDocModeButtonsUI(); }
            if (meta.paperSize && PAPER_SIZES[meta.paperSize]) {
                currentPaperSize = meta.paperSize;
                applyPaperSizeStyles(currentPaperSize);
                var pBtns = document.querySelectorAll('.paper-btn');
                for (var pb = 0; pb < pBtns.length; pb++) pBtns[pb].classList.toggle('active', pBtns[pb].getAttribute('data-size') === currentPaperSize);
            }
            if (meta.fontFamily && FONT_FAMILIES[meta.fontFamily]) currentFontFamily = meta.fontFamily;
            if (meta.fontSize) currentFontSize = parseInt(meta.fontSize, 10) || 11;
            applyFontStyles();
            if (meta.lineSpacing && LINE_SPACINGS[meta.lineSpacing]) currentLineSpacing = meta.lineSpacing;
            applyLineSpacingStyles(currentLineSpacing);
            if (meta.previewZoom && ZOOM_MODES[meta.previewZoom]) { currentPreviewZoom = meta.previewZoom; syncZoomButtonsUI(); }

            var lap = getActiveLap();
            var mMeta = DOC_MODE_META[currentDocMode] || DOC_MODE_META.kegiatan;
            lap.docKind = mMeta.docKind; lap.shortKind = mMeta.shortKind;
            lap.catalogId = lapMeta.catalogId || '';
            lap.judul = lapMeta.judul || ''; lap.subjudul = lapMeta.subjudul || '';
            lap.kodeDepan = lapMeta.kodeDepan || '400.7'; lap.noUrut = lapMeta.noUrut || '001';
            lap.kodeUnit = lapMeta.kodeUnit || '430.9.3.15'; lap.tahun = lapMeta.tahun || getDefaultYear();
            lap.isManualNomor = (lapMeta.isManualNomor === '1');
            lap.nomorLengkap = lapMeta.nomorLengkap || assembleNomor(lap.kodeDepan, lap.noUrut, lap.kodeUnit, lap.tahun);
            lap.noAcuan = lapMeta.noAcuan || ''; lap.kodeEP = lapMeta.kodeEP || ''; lap.kodeRDOWS = lapMeta.kodeRDOWS || 'D, W';
            lap.tahunAnggaran = lapMeta.tahunAnggaran || getDefaultYear(); lap.tanggal = lapMeta.tanggal || getTodayISO();
            lap.periodePelaksanaan = lapMeta.periodePelaksanaan || ''; lap.lokasi = lapMeta.lokasi || '';
            lap.klaster = lapMeta.klaster || ''; lap.sumberDana = lapMeta.sumberDana || '';
            lap.penyusun = lapMeta.penyusun || ''; lap.jabatanPenyusun = lapMeta.jabatanPenyusun || '';
            lap.namaPenyusun = lapMeta.namaPenyusun || ''; lap.nipPenyusun = lapMeta.nipPenyusun || '';
            lap.alurTanggungJawab = lapMeta.alurTanggungJawab || ''; lap.caraIsiHitung = lapMeta.caraIsiHitung || '';
            lap.headingStyle = lapMeta.headingStyle || 'bab';
            lap.showCover = (lapMeta.showCover !== '0'); lap.showKop = (lapMeta.showKop !== '0');
            lap.showPengesahan = (lapMeta.showPengesahan !== '0'); lap.showDaftarIsi = (lapMeta.showDaftarIsi !== '0');
            lap.showChecklistEP = (lapMeta.showChecklistEP !== '0'); lap.showRingkasan = (lapMeta.showRingkasan !== '0');
            lap.showTtdAkhir = (lapMeta.showTtdAkhir !== '0'); lap.babNewPage = (lapMeta.babNewPage !== '0');
            lap.showFooter = (lapMeta.showFooter !== '0');

            lap.buktiD = buktiD;
            lap.ringkasan = { dasar: rk.dasar || '', pelaksanaan: rk.pelaksanaan || '', sasaran: rk.sasaran || '', hasil: rk.hasil || '', kendala: rk.kendala || '', rtl: rk.rtl || '', biaya: rk.biaya || '' };

            lap.sections = secOrder.map(function (sk) {
                var sObj = secMap[sk];
                return {
                    judul: sObj.judul, intro: sObj.intro, orientation: sObj.orientation || 'portrait', role: sObj.role || 'normal',
                    tables: sObj.tablesOrder.map(function (tk) { return sObj.tablesMap[tk]; }),
                    subs: sObj.subsOrder.map(function (sbk) {
                        var sbObj = sObj.subsMap[sbk];
                        return { judul: sbObj.judul, isi: sbObj.isi, orientation: sbObj.orientation || 'inherit', tables: sbObj.tablesOrder.map(function (tk2) { return sbObj.tablesMap[tk2]; }) };
                    })
                };
            });

            if (capMeta) lap.capaianModule = { enabled: capMeta.enabled, orientation: capMeta.orientation, judul: capMeta.judul, rows: capRows };
            if (e4Meta) lap.eval4DModule = { enabled: e4Meta.enabled, orientation: e4Meta.orientation, judul: e4Meta.judul, rows: e4Rows };
            if (lpMeta) lap.evalLpLsModule = { enabled: lpMeta.enabled, orientation: lpMeta.orientation, judul: lpMeta.judul, rows: lpRows };
            if (stMeta) lap.smartToolModule = { enabled: stMeta.enabled, orientation: stMeta.orientation, toolId: stMeta.toolId, title: stMeta.title, summary: stMeta.summary, cols: stCols, rows: stRows };
            if (biayaMeta) lap.biayaModule = { enabled: biayaMeta.enabled, orientation: biayaMeta.orientation, judul: biayaMeta.judul, catatan: biayaMeta.catatan, rows: biayaRows };
            if (rtlMeta) lap.rtlModule = { enabled: rtlMeta.enabled, orientation: rtlMeta.orientation, judul: rtlMeta.judul, rows: rtlRows };
            if (fotoMeta) lap.fotoModule = { enabled: fotoMeta.enabled, orientation: fotoMeta.orientation, cols: fotoMeta.cols, judul: fotoMeta.judul, items: fotoItems };
            if (lampOpts) lap.lampiranOptions = lampOpts;

            lap.lampirans = lampOrder.map(function (lk) {
                var lObj = lampMap[lk];
                return { tag: lObj.tag || '', judul: lObj.judul, intro: lObj.intro, outro: lObj.outro, orientation: lObj.orientation || 'portrait', tables: lObj.tablesOrder.map(function (tk) { return lObj.tablesMap[tk]; }) };
            });

            saveDraftToLocalStorage();
            loadLapFormFromState();
            if (typeof syncSmartToolsForActiveCatalog === 'function') syncSmartToolsForActiveCatalog();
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
        try { applyParsedKAKCsvRows(parseRFC4180CSV(e.target.result)); }
        catch (err) { alert('Gagal mengimpor CSV KAP/KAK: ' + err.message); }
    };
    reader.readAsText(file, 'UTF-8');
    event.target.value = '';
}

function applyParsedKAKCsvRows(rows) {
    var meta = {}, kaMeta = {}, rk = {}, rabRows = [], indikatorRows = [], isValidKa = false;

    for (var i = 0; i < rows.length; i++) {
        var c = rows[i];
        var tipe = (c[0] || '').trim().toUpperCase();
        if (tipe === 'META' && c[1]) meta[c[1]] = c[2] || '';
        else if (tipe === 'KA_META' && c[1]) { kaMeta[c[1]] = c[2] || ''; isValidKa = true; }
        else if (tipe === 'KA_RINGKASAN' && c[1]) { rk[c[1]] = c[2] || ''; isValidKa = true; }
        else if (tipe === 'KA_RAB_ROW') {
            var pagu = Math.round((parseFloat(c[2]) || 0) * (parseFloat(c[4]) || 0) * (parseFloat(c[6]) || 0));
            rabRows.push({ uraian: c[1] || '', sumberDana: c[7] || kaMeta.sumberDana || 'BOK', pagu: pagu, realisasi: pagu, keterangan: 'Pagu dari RAB ' + (meta.docMode === 'kap' ? 'KAP' : 'KAK') });
            isValidKa = true;
        } else if (tipe === 'KA_LAMP_TBL_ROW') {
            var indName = (c[5] || '').trim(), rawTarget = (c[6] || '').trim();
            if (indName) {
                var numMatch = rawTarget.replace(',', '.').match(/(\d+(?:\.\d+)?)/);
                indikatorRows.push({
                    indikator: indName,
                    satuan: rawTarget.indexOf('%') >= 0 ? '%' : (rawTarget.toLowerCase().indexOf('hari') >= 0 ? 'Hari' : '%'),
                    target: numMatch ? parseFloat(numMatch[1]) : 100,
                    realisasi: 0,
                    modeBanding: (rawTarget.indexOf('<=') >= 0 || rawTarget.indexOf('<') >= 0) ? 'lte' : 'gte',
                    keterangan: 'Target acuan: ' + rawTarget
                });
            }
        }
    }

    if (!isValidKa) { alert('Berkas ini bukan ekspor CSV dari aplikasi KAP & KAK Builder Pro.'); return; }

    var targetMode = (meta.docMode === 'kap') ? 'program' : 'kegiatan';
    if (currentDocMode !== targetMode) { currentDocMode = targetMode; syncDocModeButtonsUI(); }

    var lap = getActiveLap();
    var mMeta = DOC_MODE_META[currentDocMode];
    lap.docKind = mMeta.docKind; lap.shortKind = mMeta.shortKind;

    var srcKind = (meta.docMode === 'kap') ? 'KAP' : 'KAK';
    lap.judul = (kaMeta.judul || '').replace(/^KERANGKA ACUAN (PROGRAM|KEGIATAN)\s*/i, '').trim() || lap.judul;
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
    if (rk.whatOutput) lap.ringkasan.hasil = 'Target Output ' + srcKind + ': ' + rk.whatOutput + ' [Lengkapi realisasi aktual].';

    // Sinkronkan juga rencana ke Bab IV.1 Evaluasi 4+1 Dimensi
    if (lap.eval4DModule && lap.eval4DModule.rows && lap.eval4DModule.rows.length >= 4) {
        if (rk.how) lap.eval4DModule.rows[0].rencana = rk.how;
        if (rk.whom) lap.eval4DModule.rows[1].rencana = rk.whom;
        if (rk.when) lap.eval4DModule.rows[2].rencana = rk.when;
        if (rk.where) lap.eval4DModule.rows[3].rencana = rk.where;
    }

    if (indikatorRows.length > 0) { lap.capaianModule.enabled = true; lap.capaianModule.rows = indikatorRows; }
    if (rabRows.length > 0) { lap.biayaModule.enabled = true; lap.biayaModule.rows = rabRows; }

    syncAllMetricsToRingkasan(true);
    saveDraftToLocalStorage();
    loadLapFormFromState();
    updatePreview('ringkasan-pdca');
    alert('Berhasil mengimpor rencana dari ' + srcKind + ' (' + indikatorRows.length + ' indikator, ' + rabRows.length + ' pos pagu RAB, serta rencana 4+1 Dimensi Bab IV).');
}

// ==========================================================================
// BAGIAN C: PRE-FLIGHT SEMANTIC DIGEST & CONTINUITY AUDITOR (READER CERDAS)
// ==========================================================================

function runLocalContinuityAudit(lap, catalogObj) {
    var findings = [];
    var digest = [];

    // 1. Analisis Indikator Bab III
    var unmetInds = [];
    var capRows = (lap.capaianModule && lap.capaianModule.enabled && lap.capaianModule.rows) ? lap.capaianModule.rows : [];
    for (var i = 0; i < capRows.length; i++) {
        var ev = evaluateCapaianRow(capRows[i]);
        if (!ev.achieved) {
            unmetInds.push(capRows[i].indikator + ' (Realisasi ' + capRows[i].realisasi + ' vs Target ' + capRows[i].target + ' ' + (capRows[i].satuan || '') + ')');
        }
    }
    digest.push('BAB III CAPAIAN: ' + capRows.length + ' indikator; belum mencapai target (' + unmetInds.length + '): ' + (unmetInds.length ? unmetInds.join('; ') : 'Nihil (semua tercapai).'));

    // 2. Analisis Bab IV.1 (4+1 Dimensi)
    var devDims = [];
    var e4Rows = (lap.eval4DModule && lap.eval4DModule.enabled && lap.eval4DModule.rows) ? lap.eval4DModule.rows : [];
    for (var j = 0; j < e4Rows.length; j++) {
        if (e4Rows[j].ketepatan !== 'Tepat' || (e4Rows[j].kendala || '').trim().length > 8) {
            devDims.push(e4Rows[j].dimensi + ' [' + e4Rows[j].ketepatan + ']: ' + (e4Rows[j].kendala || '-') + ' -> Usulan: ' + (e4Rows[j].usulanPerubahan || '-'));
        }
    }
    digest.push('BAB IV.1 EVALUASI 4+1 DIMENSI: ' + devDims.length + ' dimensi memiliki catatan/usulan perubahan -> ' + (devDims.join(' | ') || 'Semua tepat.'));

    // 3. Analisis Bab IV.2 (Keterlibatan LP/LS)
    var lplsBarriers = [];
    var lpRows = (lap.evalLpLsModule && lap.evalLpLsModule.enabled && lap.evalLpLsModule.rows) ? lap.evalLpLsModule.rows : [];
    for (var k = 0; k < lpRows.length; k++) {
        if ((lpRows[k].hambatan || '').trim().length > 5 || (lpRows[k].masukan || '').trim().length > 5) {
            lplsBarriers.push(lpRows[k].unsur + ' (Hambatan: ' + (lpRows[k].hambatan || '-') + '; Masukan: ' + (lpRows[k].masukan || '-') + ')');
        }
    }
    digest.push('BAB IV.2 KETERLIBATAN LP/LS: ' + lpRows.length + ' unsur; hambatan/masukan -> ' + (lplsBarriers.join(' | ') || 'Belum diisi.'));
    if (lpRows.length === 0) findings.push('Bab IV.2 (Evaluasi Keterlibatan LP/LS) masih kosong — lengkapi dukungan, hambatan & masukan LP/LS.');

    // 4. Analisis Bab V (Smart Tool)
    var stMod = lap.smartToolModule;
    if (stMod && stMod.enabled && stMod.summary) {
        digest.push('BAB V SMART TOOL (' + (stMod.toolId || '-') + '): ' + stMod.summary);
    } else {
        findings.push('Bab V (Hasil Smart Tool) belum terisi hasil kalkulasi teknis bidang terkait.');
    }

    // 5. Analisis Bab VII (Closed-Loop RTL/TL) & Deteksi Putus Benang Merah
    var rtlRows = (lap.rtlModule && lap.rtlModule.enabled && lap.rtlModule.rows) ? lap.rtlModule.rows : [];
    var rtlTextBlob = rtlRows.map(function (r) { return [r.masalah, r.akarMasalah, r.rtl, r.realisasiTL].join(' '); }).join(' ').toLowerCase();
    digest.push('BAB VII RTL/TL: ' + rtlRows.length + ' baris tindak lanjut.');

    if (unmetInds.length > 0 && rtlRows.length === 0) {
        findings.push('Putus Kontinuitas: Ada ' + unmetInds.length + ' indikator Bab III belum capai target tetapi Bab VII (RTL/TL) masih kosong.');
    }
    var emptyTL = rtlRows.filter(function (r) { return !(r.realisasiTL || '').trim(); }).length;
    if (emptyTL > 0) {
        findings.push('Bab VII: ' + emptyTL + ' baris RTL belum mencatat "Realisasi Tindak Lanjut (TL)" konkret.');
    }

    // 6. Cek Placeholder [...] yang belum diisi & istilah PIS-PK usang
    var fullBlob = JSON.stringify({ ringkasan: lap.ringkasan, sections: lap.sections, eval4D: e4Rows, lpls: lpRows, rtl: rtlRows });
    var placeholderMatches = fullBlob.match(/\[[^\]]{4,60}\]/g) || [];
    if (placeholderMatches.length > 0) {
        findings.push('Ditemukan ' + placeholderMatches.length + ' teks templat "[...]" yang belum dilengkapi narasi/data aktual.');
    }
    if (/pis[\s-]?pk/i.test(fullBlob) && !/pengganti\s+pis[\s-]?pk|dihapus|digantikan/i.test(fullBlob)) {
        findings.push('Terdeteksi istilah lama "PIS-PK" tanpa keterangan transformasi — wajib mutakhirkan ke Program CKG (Cek Kesehatan Gratis).');
    }

    // 7. Cek Checklist Bukti Kode D
    var uncheckedD = (lap.buktiD || []).filter(function (b) { return !b.checked; }).length;
    if (uncheckedD > 0) {
        findings.push('Terdapat ' + uncheckedD + ' item Bukti Dokumen (Kode D) yang belum terverifikasi/tercentang.');
    }

    if (catalogObj && catalogObj.jebakan_surveior) {
        digest.push('JEBAKAN SURVEIOR WAJIB DIHINDARI: ' + catalogObj.jebakan_surveior);
    }

    return {
        findings: findings,
        digestText: digest.join('\n')
    };
}

// ==========================================================================
// BAGIAN D: AI ASSISTANT v2.0 (20 PRESET CEPAT, FILE MULTIMODAL & WORKER)
// ==========================================================================

var aiActionMode = 'generate';
var aiReferenceFiles = [];
var aiUndoSnapshot = null;
var aiIsBusy = false;
var aiActiveCatalogObj = null;

function initAiAssistantUI() {
    var dropzone = document.getElementById('aiDropzone');
    if (dropzone) {
        dropzone.addEventListener('dragover', function (e) { e.preventDefault(); dropzone.classList.add('is-dragover'); });
        dropzone.addEventListener('dragleave', function () { dropzone.classList.remove('is-dragover'); });
        dropzone.addEventListener('drop', function (e) {
            e.preventDefault();
            dropzone.classList.remove('is-dragover');
            if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) addAiReferenceFiles(e.dataTransfer.files);
        });
    }

    var backdrop = document.getElementById('aiAssistantModal');
    if (backdrop) {
        backdrop.addEventListener('click', function (e) { if (e.target === backdrop && !aiIsBusy) closeAiModal(); });
    }

    document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && !aiIsBusy) {
            var modal = document.getElementById('aiAssistantModal');
            if (modal && modal.style.display !== 'none') closeAiModal();
        }
    });
}

function renderAiCatalogContextAndContinuity() {
    var ctxBox = document.getElementById('aiCatalogContextBox');
    var contBox = document.getElementById('aiContinuityBox');
    var lap = getActiveLap();
    var cat = aiActiveCatalogObj || findCatalogById(lap.catalogId) || (typeof getSelectedCatalogItem === 'function' ? getSelectedCatalogItem() : null);

    if (ctxBox) {
        if (cat) {
            ctxBox.innerHTML =
                '<div><strong><i class="fa-solid fa-book-medical"></i> Konteks 12 CSV Aktif Disuntikkan ke AI:</strong> ' + escapeHtml(cat.bab + ' — ' + cat.ep_kode) + ' (' + escapeHtml(cat.kode_rdows) + ')</div>' +
                '<div style="margin-top:2px; font-size:0.69rem;"><strong>Regulasi Luas:</strong> ' + escapeHtml(cat.regulasi_lengkap || cat.regulasi_inti) + '</div>' +
                '<div style="margin-top:2px; font-size:0.69rem; color:#0f766e;"><strong>Smart Tool &amp; Tabel:</strong> ' + escapeHtml(cat.id_tool_utama) + ' &bull; ' + escapeHtml(cat.tabel_utama_judul) + '</div>';
        } else {
            ctxBox.innerHTML = '<div><strong><i class="fa-solid fa-book-medical"></i> Konteks Standar:</strong> ' + escapeHtml(lap.kodeEP || 'KMK 165/2023 x ILP x CKG + Regulasi Luas') + '</div>';
        }
    }

    if (contBox) {
        var audit = runLocalContinuityAudit(lap, cat);
        contBox.style.display = 'block';
        if (audit.findings.length === 0) {
            contBox.className = 'ai-continuity-box is-clean';
            contBox.innerHTML = '<strong><i class="fa-solid fa-circle-check"></i> Audit Kontinuitas Awal Bersih:</strong> Seluruh 8 Bab, Evaluasi 4+1 Dimensi, LP/LS, Smart Tool &amp; RTL sudah memiliki struktur dasar. Anda tetap dapat meminta AI mempertajam kedalaman analisis &amp; pemecahan masalah.';
        } else {
            contBox.className = 'ai-continuity-box';
            contBox.innerHTML = '<strong><i class="fa-solid fa-magnifying-glass-chart"></i> Deteksi Celah Kontinuitas Otomatis (' + audit.findings.length + ' temuan — otomatis dikirim ke AI):</strong>' +
                '<ul style="margin:3px 0 0 16px;">' + audit.findings.map(function (f) { return '<li>' + escapeHtml(f) + '</li>'; }).join('') + '</ul>';
        }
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

    renderAiCatalogContextAndContinuity();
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
            ? ('Instruksi Edit / Audit Kontinuitas pada ' + lap.docKind + ' Aktif')
            : ('Kronologi / Data Hasil Kegiatan & Instruksi Penyusunan ' + lap.docKind + ' Baru');
    }

    if (promptEl) {
        promptEl.placeholder = (aiActionMode === 'revise')
            ? 'Pilih salah satu dari 10 preset edit cepat di bawah atau ketik arahan spesifik Anda (AI membaca penuh seluruh isi Bab I–VIII laporan aktif beserta deteksi celah kontinuitasnya)...'
            : 'Ceritakan kronologi/angka kegiatan Anda, unggah file acuan (KAK/Excel/ASIK/foto), atau pilih salah satu dari 10 preset penyusunan cepat di bawah...';
    }

    renderAiQuickPrompts();
}

function renderAiQuickPrompts() {
    var wrap = document.getElementById('aiQuickPrompts');
    var lblCount = document.getElementById('aiQuickCountLabel');
    if (!wrap) return;

    var lap = getActiveLap();
    var cat = aiActiveCatalogObj || findCatalogById(lap.catalogId);
    var yr = getDefaultYear();
    var chips = [];

    if (aiActionMode === 'generate') {
        if (lblCount) lblCount.textContent = '10 Pilihan Cepat — Mode Susun Laporan Baru:';
        chips = [
            {
                label: '1. Susun 8 Bab Penuh Sesuai EP & Regulasi Terpilih',
                text: 'Susun laporan lengkap 8 Bab siap cetak untuk "' + (cat ? cat.nama_laporan : lap.judul) + '" sesuai ' + (cat ? (cat.bab + ' ' + cat.ep_kode) : lap.kodeEP) + ' Tahun ' + yr + '. Wajib mencantumkan landasan regulasi lengkap (tanpa singkatan berlebih), gambaran standar ideal pelaksanaan, 2 tabel data operasional spesifik, evaluasi ketepatan 4+1 dimensi beserta usulan perubahan, evaluasi dukungan/hambatan/masukan LP & LS, hasil Smart Tool, realisasi biaya, dan matriks closed-loop RTL/TL.'
            },
            {
                label: '2. Olah Catatan Lapangan Singkat Jadi Laporan Paripurna',
                text: 'Ubah catatan lapangan / kronologi singkat yang saya ketik menjadi laporan akreditasi 8 Bab yang terstruktur formal, dilengkapi perkiraan indikator capaian, analisis kendala 4+1 dimensi, peran LP/LS, dan RTL/TL konkret.'
            },
            {
                label: '3. Ekstrak File Acuan (KAK/Excel/ASIK/Foto) Jadi Laporan',
                text: 'Analisis secara teliti seluruh berkas acuan (KAK/KAP, rekap Excel/CSV, ekspor ASIK/CKG, atau foto catatan) yang saya unggah, lalu tuangkan seluruh angka riilnya secara konsisten ke 8 Bab laporan tanpa mengarang ulang angka yang sudah ada di file.'
            },
            {
                label: '4. Laporan Program CKG (Pengganti PIS-PK) 5 Siklus Hidup',
                text: 'Susun Laporan Program Cek Kesehatan Gratis (CKG) Semester I Tahun ' + yr + ' sebagai pengganti resmi PIS-PK (Transformasi Standar 2.5 KMK 165/2023 & PMK 19/2024 ILP), memuat cakupan 5 siklus hidup (ASIK/SatuSehat), pemetaan faktor risiko 9 desa, evaluasi keterlibatan LP/LS, intervensi lanjut UKP/UKM, dan RTL akselerasi.'
            },
            {
                label: '5. Laporan PPN Konvergensi LP/LS (Stunting/AKI/TB/PTM/Imun)',
                text: 'Susun Laporan Program Prioritas Nasional (Bab IV) lengkap dengan analisis tren epidemiologi, intervensi spesifik lintas program & intervensi sensitif lintas sektor, evaluasi hambatan lapangan per desa, serta RTL konvergensi untuk dibahas di Lokmin LS.'
            },
            {
                label: '6. Laporan Tim Mutu Berbasis Smart Tool (HVA/HRA/ICRA/FMEA/IKP)',
                text: 'Susun Laporan Tim Mutu/K3/MFK/PPI/KP yang mengintegrasikan langsung hasil perhitungan Smart Tool aktif ke dalam narasi Bab V, evaluasi kepatuhan Bab III, serta prioritas mitigasi risiko & siklus PDSA pada Bab VII.'
            },
            {
                label: '7. Laporan Lokmin LP/LS & Pembinaan TPCB Dinkes',
                text: 'Susun Laporan Lokakarya Mini (Bulanan LP / Triwulanan LS) atau Tindak Lanjut Pembinaan TPCB Dinkes yang mengawali dengan evaluasi realisasi kesepakatan periode lalu, pemetaan masalah per klaster/desa, matriks komitmen baru bertandatangan, dan bukti UDNF lengkap.'
            },
            {
                label: '8. Laporan Audit Internal & Rapat Tinjauan Manajemen (RTM)',
                text: 'Susun Laporan Audit Internal (lengkap skor kepatuhan unit, temuan LKS & verifikasi close H+30) atau Laporan RTM lengkap 6 agenda wajib Pokok Pikiran 1.6.3 huruf e dipimpin Ketua Tim Mutu dengan keputusan korektif pimpinan.'
            },
            {
                label: '9. Laporan UKP/Klinis, RME, Laboratorium & Kefarmasian',
                text: 'Susun Laporan Evaluasi Lintas Klaster (UKP/IGD/Rujukan PRB, Audit 10 Tahap RME/KLPCM, PMI/PME/TAT/Nilai Kritis Lab, atau Formularium/POR/Obat Emergensi Farmasi) mengacu KMK 1186/2022, PMK 24/2022, PMK 37/2012 & PMK 74/2016.'
            },
            {
                label: '10. Laporan Kejadian Khusus/Insidental (KLB, B3, Simulasi, Etik)',
                text: 'Susun Laporan Khusus/Insidental (Penanggulangan Outbreak/KLB, Tumpahan B3, Simulasi Kebakaran & Debriefing, atau Penyelesaian Dilema Etik secara anonim) dengan kronologi presisi, tindakan mitigasi cepat, evaluasi debriefing, dan pencegahan berulang.'
            }
        ];
    } else {
        if (lblCount) lblCount.textContent = '10 Pilihan Cepat — Mode Edit / Audit Laporan Aktif:';
        chips = [
            {
                label: '1. Perbaiki Kontinuitas Antar-Bab & Cerdas Pemecahan Masalahnya',
                text: 'Baca seluruh isi Bab I hingga Bab VIII laporan aktif beserta deteksi celah kontinuitas. Perbaiki agar terdapat benang merah yang tajam dan konsisten antar-bab: setiap indikator Bab III yang belum mencapai target, setiap deviasi Metode/Sasaran/Waktu/Tempat di Bab IV.1, setiap hambatan/masukan LP & LS di Bab IV.2, dan setiap risiko utama di Bab V (Smart Tool) WAJIB terjawab dengan analisis akar masalah 5 Whys dan solusi RTL/TL yang cerdas, realistis, dan operasional di Bab VII serta terangkum utuh di Ringkasan Eksekutif & Bab VIII.'
            },
            {
                label: '2. Audit Kelengkapan Bukti Kode D & Hindari Jebakan Surveior',
                text: 'Audit laporan aktif ini sebagai Surveior Akreditasi KMK 165/2023. Identifikasi dan perbaiki seluruh potensi "Jebakan Surveior", lengkapi Checklist Bukti Kode D, pastikan seluruh elemen penilaian EP terjawab, dan hilangkan seluruh teks templat "[...]" dengan uraian faktual yang siap telusur wawancara (Kode W).'
            },
            {
                label: '3. Pertajam Evaluasi 4+1 Dimensi & Usulan Perubahan Metode/Jadwal',
                text: 'Perdalam Bab IV.1 (Evaluasi Ketepatan Metode, Sasaran, Waktu, Tempat & Pelaksana). Jelaskan secara kritis mengapa metode/jadwal/lokasi saat ini efektif atau kurang tepat, serta rumuskan usulan perubahan konkret (modifikasi metode, relokasi tempat, atau penyesuaian jam) untuk siklus berikutnya.'
            },
            {
                label: '4. Perkuat Evaluasi Dukungan, Hambatan, Masukan & RTL LP/LS',
                text: 'Perkaya Bab IV.2 (Evaluasi Keterlibatan Lintas Program & Lintas Sektor) sesuai peta silang ILP. Uraikan secara spesifik bentuk dukungan nyata, hambatan koordinasi lapangan, masukan/umpan balik dari tiap unsur LP & LS, serta RTL dan realisasi tindak lanjut penguatan kemitraannya.'
            },
            {
                label: '5. Perdalam Analisis Akar Masalah (5 Whys) & Closed-Loop RTL/TL',
                text: 'Ubah seluruh RTL di Bab VII yang masih bersifat normatif/umum (seperti "akan lebih ditingkatkan") menjadi analisis akar masalah 5 Whys yang tajam, RTL spesifik-terukur, Realisasi Tindak Lanjut (TL) konkret, PJ jelas, target waktu, dan usulan revisi RPK bila diperlukan.'
            },
            {
                label: '6. Sinkronkan Hasil Smart Tool ke Bab V, Bab VII & Ringkasan',
                text: 'Tarik hasil perhitungan Smart Tool aktif (HVA/HRA/ICRA/FMEA/INM/IKM/File Kepegawaian/JDIH/Budaya KP/CKG/PPN) secara utuh ke Bab V, kaitkan temuan risiko tertinggi atau skor terendahnya ke analisis akar masalah & RTL di Bab VII, serta perbarui Ringkasan Eksekutif.'
            },
            {
                label: '7. Perkaya Landasan Regulasi Luas & Mutakhirkan PIS-PK -> CKG',
                text: 'Perluas dasar hukum pada Bab I agar tidak hanya menyebut KMK 165/2023, melainkan lengkap dengan seluruh UU, PP, Perpres, Permenkes & Juknis pembentuk standar (tulis nama peraturan lengkap tanpa singkatan tidak baku), serta pastikan setiap rujukan lama PIS-PK diperbarui ke Program Cek Kesehatan Gratis (CKG).'
            },
            {
                label: '8. Perjelas Gambaran Standar Ideal vs Realita Pelaksanaan',
                text: 'Pertajam Bab I (Sub-Bab Standar Ideal) dan Bab II agar pembaca/surveior langsung memahami bagaimana kegiatan ini seharusnya dijalankan menurut SOP/Juknis/Pokok Pikiran standar dibandingkan dengan realita pelaksanaan dan temuan lapangan.'
            },
            {
                label: '9. Validasi Konsistensi Angka, Rumus Hitung & Realisasi Biaya',
                text: 'Periksa konsistensi seluruh angka sasaran, kehadiran, persentase capaian, rumus hitung, dan pagu vs realisasi biaya antara Ringkasan Eksekutif, Tabel Bab II, Tabel Capaian Bab III, Bab V Smart Tool, dan Tabel Biaya Bab VI agar 100% sinkron tanpa kontradiksi.'
            },
            {
                label: '10. Rapikan Bahasa Kedinasan Baku & Sinkronkan Isi 4 Lampiran',
                text: 'Sempurnakan seluruh narasi menjadi bahasa Indonesia baku, objektif, padat, dan ilmiah tanpa metafora atau pengulangan bertele-tele, serta sinkronkan isi Lampiran Notulensi, Daftar Hadir, dan Rekap Umpan Balik agar 100% selaras dengan isi Bab I–VIII.'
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
        if (aiReferenceFiles.some(function (x) { return x.name === f.name && x.size === f.size; })) continue;
        if (getAiTotalFileBytes() + f.size > maxTotal) { rejected.push(f.name); continue; }
        aiReferenceFiles.push(f);
    }
    renderAiFileList();
    if (rejected.length > 0) setAiStatus('is-error', 'File dilewati karena total ukuran melebihi 4 MB: ' + rejected.join(', '));
}

function removeAiReferenceFile(idx) { aiReferenceFiles.splice(idx, 1); renderAiFileList(); }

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
    if (aiReferenceFiles.length === 0) { el.innerHTML = ''; return; }

    var html = '';
    for (var i = 0; i < aiReferenceFiles.length; i++) {
        var f = aiReferenceFiles[i];
        var ext = (f.name.split('.').pop() || '').toLowerCase();
        var icon = ext === 'pdf' ? 'fa-file-pdf' : ((ext === 'xlsx' || ext === 'xls' || ext === 'csv') ? 'fa-file-excel' : (ext === 'docx' ? 'fa-file-word' : ((ext === 'jpg' || ext === 'jpeg' || ext === 'png' || ext === 'webp') ? 'fa-file-image' : 'fa-file-lines')));
        html += '<div class="ai-file-chip"><div class="ai-file-chip-info"><i class="fa-solid ' + icon + '" style="color:#4f46e5;"></i><span class="ai-file-chip-name">' + escapeHtml(f.name) + '</span><span class="ai-file-chip-meta">(' + formatBytesReadable(f.size) + ')</span></div>' +
            '<button type="button" class="btn btn-xs btn-danger" onclick="removeAiReferenceFile(' + i + ')"><i class="fa-solid fa-xmark"></i></button></div>';
    }
    html += '<small class="help-text" style="margin-top:2px;">Total terlampir: <strong>' + formatBytesReadable(getAiTotalFileBytes()) + '</strong> / 4,00 MB</small>';
    el.innerHTML = html;
}

function readFileAsArrayBuffer(file) {
    return new Promise(function (res, rej) { var r = new FileReader(); r.onload = function () { res(r.result); }; r.onerror = function () { rej(new Error('Gagal membaca ' + file.name)); }; r.readAsArrayBuffer(file); });
}
function readFileAsText(file) {
    return new Promise(function (res, rej) { var r = new FileReader(); r.onload = function () { res(String(r.result || '')); }; r.onerror = function () { rej(new Error('Gagal membaca ' + file.name)); }; r.readAsText(file, 'UTF-8'); });
}
function readFileAsBase64(file) {
    return new Promise(function (res, rej) {
        var r = new FileReader();
        r.onload = function () { var s = String(r.result || ''); var idx = s.indexOf(','); res(idx >= 0 ? s.slice(idx + 1) : s); };
        r.onerror = function () { rej(new Error('Gagal mengonversi ' + file.name)); };
        r.readAsDataURL(file);
    });
}

function buildAiPartsFromReferenceFiles() {
    return Promise.all(aiReferenceFiles.map(function (file) {
        var name = file.name || 'lampiran';
        var ext = (name.split('.').pop() || '').toLowerCase();

        if (ext === 'xlsx' || ext === 'xls') {
            return readFileAsArrayBuffer(file).then(function (buf) {
                if (typeof XLSX === 'undefined') throw new Error('Pustaka Excel (SheetJS) belum termuat.');
                var wb = XLSX.read(buf, { type: 'array' });
                var chunks = ['=== FILE EXCEL ACUAN: ' + name + ' ==='];
                for (var s = 0; s < wb.SheetNames.length; s++) {
                    chunks.push('--- Sheet: ' + wb.SheetNames[s] + ' ---\n' + XLSX.utils.sheet_to_csv(wb.Sheets[wb.SheetNames[s]]).slice(0, 18000));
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
            return readFileAsText(file).then(function (txt) { return { text: '=== FILE TEKS/CSV ACUAN: ' + name + ' ===\n' + txt.slice(0, 32000) }; });
        }
        if (ext === 'pdf' || ext === 'jpg' || ext === 'jpeg' || ext === 'png' || ext === 'webp') {
            var mime = file.type || (ext === 'pdf' ? 'application/pdf' : (ext === 'png' ? 'image/png' : (ext === 'webp' ? 'image/webp' : 'image/jpeg')));
            return readFileAsBase64(file).then(function (b64) { return { inlineData: { mimeType: mime, data: b64 } }; });
        }
        return readFileAsText(file).then(function (txt) { return { text: '=== FILE ACUAN: ' + name + ' ===\n' + txt.slice(0, 20000) }; });
    }));
}

// ==========================================================================
// SYSTEM PROMPT v2.0 (12 CSV + REGULASI LUAS + CONTINUITY ENGINE) & APPLY JSON
// ==========================================================================

function setAiStatus(cssClass, htmlMsg) {
    var box = document.getElementById('aiStatusBox');
    if (!box) return;
    if (!htmlMsg) { box.style.display = 'none'; box.innerHTML = ''; return; }
    box.className = 'ai-status-box ' + cssClass;
    box.innerHTML = htmlMsg;
    box.style.display = 'block';
}

function updateAiUndoButton() {
    var btn = document.getElementById('btnUndoAi');
    if (!btn) return;
    btn.style.display = (aiUndoSnapshot && aiUndoSnapshot.docMode === currentDocMode) ? 'inline-flex' : 'none';
}

function undoLastAiChange() {
    if (!aiUndoSnapshot || aiUndoSnapshot.docMode !== currentDocMode) return;
    laporanStates[currentDocMode] = JSON.parse(aiUndoSnapshot.json);
    aiUndoSnapshot = null;
    updateAiUndoButton();
    saveDraftToLocalStorage();
    loadLapFormFromState();
    updatePreview('kop-cover');
    setAiStatus('is-success', '<i class="fa-solid fa-check-circle"></i> Laporan dikembalikan ke kondisi tepat sebelum perubahan AI terakhir.');
}

function buildAiSystemInstruction(lap, actionMode, reviseScope, catalogObj, smartToolExp) {
    var scopeGuide = '';
    if (actionMode === 'revise') {
        if (reviseScope === 'kontinuitas_penuh') {
            scopeGuide = 'FOKUS AUDIT PENUH: Periksa dan perbaiki seluruh benang merah Bab I s.d. VIII, tutup semua celah kontinuitas, hindari jebakan surveior, dan hilangkan seluruh placeholder "[...]".';
        } else if (reviseScope === 'pendahuluan_pelaksanaan') {
            scopeGuide = 'FOKUS REVISI: Pertajam Bab I (regulasi lengkap & standar ideal) dan Bab II (kronologi & multi-tabel operasional). Pertahankan modul angka & RTL lain tetap konsisten.';
        } else if (reviseScope === 'capaian_biaya') {
            scopeGuide = 'FOKUS REVISI: Perbarui dan validasi Bab III (capaianModule) & Bab VI (biayaModule) serta sinkronkan angkanya ke Ringkasan Eksekutif.';
        } else if (reviseScope === 'evaluasi_4d_lpls') {
            scopeGuide = 'FOKUS REVISI: Pertajam Bab IV.1 (eval4DModule: Metode, Sasaran, Waktu, Tempat, Pelaksana + usulan perubahan) & Bab IV.2 (evalLpLsModule: dukungan, hambatan, masukan & RTL LP/LS), lalu sinkronkan temuan utamanya ke Bab VII.';
        } else if (reviseScope === 'smart_tool_rtl') {
            scopeGuide = 'FOKUS REVISI: Sinkronkan hasil Smart Tool ke Bab V (smartToolModule) dan perdalam Bab VII (rtlModule: 5 Whys, RTL & Realisasi TL konkret).';
        } else {
            scopeGuide = 'FOKUS REVISI CERDAS: Baca seluruh naskah aktif pengguna; ubah bagian yang diminta/bermasalah secara presisi, jaga kontinuitas antar-bab I–VIII, dan pertahankan data faktual yang sudah benar.';
        }
    }

    var catalogBlock = '';
    if (catalogObj) {
        catalogBlock = [
            'REFERENSI WAJIB DARI 12 FILE CSV RELASIONAL (10+2):',
            '- Standar & EP Utama: ' + catalogObj.bab + ' Standar ' + catalogObj.standar + ' Kriteria ' + catalogObj.kriteria + ' — ' + catalogObj.ep_kode + ' (RDOWS: ' + catalogObj.kode_rdows + ')',
            '- EP Pendukung & Dampak Silang: ' + (catalogObj.bab_ep_pendukung || '-') + ' | ' + (catalogObj.dampak_silang_akreditasi || ''),
            '- Landasan Regulasi Luas (WAJIB dirujuk lengkap, tanpa singkatan rancu): ' + (catalogObj.regulasi_lengkap || catalogObj.regulasi_inti),
            '- Gambaran Standar Ideal Pelaksanaan: ' + (catalogObj.standar_ideal_operasional || catalogObj.pokok_pikiran_kunci),
            '- Tahapan Pelaksanaan Ideal: ' + (catalogObj.tahapan_pelaksanaan_ideal || ''),
            '- Multi-Tabel Spesifik Bab II: Tabel 1 "' + catalogObj.tabel_utama_judul + '" kolom ' + JSON.stringify(catalogObj.tabel_utama_kolom) + (catalogObj.tabel_sekunder_kolom && catalogObj.tabel_sekunder_kolom.length ? ('; Tabel 2 "' + catalogObj.tabel_sekunder_judul + '" kolom ' + JSON.stringify(catalogObj.tabel_sekunder_kolom)) : ''),
            '- Panduan Evaluasi 4+1 Dimensi: ' + (catalogObj.panduan_evaluasi_4dimensi || ''),
            '- Panduan Evaluasi LP/LS: ' + (catalogObj.panduan_evaluasi_lpls || '') + ' (LP: ' + (catalogObj.klaster_pendukung_lp || []).join(', ') + '; LS: ' + (catalogObj.mitra_lintas_sektor_ls || []).join(', ') + ')',
            '- Rumus Hitung & Pengisian: ' + (catalogObj.cara_isi_dan_hitung || ''),
            '- Bukti Wajib Kode D: ' + (catalogObj.bukti_d_wajib || []).join(' ; '),
            '- JEBAKAN SURVEIOR (WAJIB DIHINDARI): ' + (catalogObj.jebakan_surveior || ''),
            '- Alur Pelaporan & Pertanggungjawaban: ' + (catalogObj.alur_pelaporan_dan_tanggungjawab || '')
        ].join('\n');
    }

    var smartToolBlock = '';
    if (smartToolExp) {
        smartToolBlock = '\nDATA HASIL SMART TOOL AKTIF (' + smartToolExp.toolId + ' — ' + smartToolExp.toolName + '):\n' +
            'Ringkasan: ' + smartToolExp.summary + '\n' +
            'Kolom: ' + JSON.stringify(smartToolExp.cols) + '\n' +
            'Baris: ' + JSON.stringify(smartToolExp.rows);
    }

    return [
        'Anda adalah Konsultan Senior Akreditasi Puskesmas, Manajemen Mutu FKTP, dan Integrasi Layanan Primer (ILP) Kementerian Kesehatan RI.',
        'Tugas Anda menyusun atau menyunting ' + lap.docKind + ' berstruktur 8 Bab lengkap dalam bahasa Indonesia baku, ilmiah, objektif, dan bebas metafora/hiperbola.',
        'ATURAN MUTLAK v2.0:',
        '1. REGULASI LUAS & LENGKAP: Jangan hanya merujuk KMK 165/2023. Cantumkan landasan hukum pembentuk standar secara lengkap (Undang-Undang Nomor 17 Tahun 2023 tentang Kesehatan, Peraturan Pemerintah Nomor 28 Tahun 2024, Peraturan Menteri Kesehatan Nomor 19 Tahun 2024 tentang Penyelenggaraan Puskesmas, dan seluruh peraturan teknis spesifik bidang).',
        '2. TRANSFORMASI PROGRAM: Program PIS-PK SUDAH DIHAPUS dan DIGANTIKAN Program Cek Kesehatan Gratis (CKG) berbasis 5 siklus hidup ILP (ASIK/SatuSehat). Dilarang menyusun laporan berbasis pendataan IKS PIS-PK lama.',
        '3. KONTINUITAS ANTAR-BAB (BENANG MERAH 6 TITIK): Pastikan keterkaitan logis mutlak antara: (a) Dasar & Standar Ideal Bab I -> (b) Data Operasional Bab II -> (c) Gap Indikator Bab III -> (d) Deviasi Metode/Sasaran/Waktu/Tempat & Usulan Perubahan Bab IV.1 + Hambatan/Masukan LP/LS Bab IV.2 -> (e) Temuan Smart Tool Bab V -> (f) Analisis Akar Masalah 5 Whys, RTL & Realisasi TL konkret Bab VII -> (g) Ringkasan Eksekutif & Penutup Bab VIII. Dilarang meninggalkan teks placeholder "[...]".',
        '4. STRUKTUR 8 BAB pada array "sections" wajib menggunakan role tepat: 0: PENDAHULUAN (role:"normal", wajib 3 subs: Landasan Regulasi, Gambaran Standar Ideal, Tujuan), 1: PELAKSANAAN KEGIATAN DAN REKAPITULASI DATA UTAMA (role:"normal", tables memuat 1-2 tabel spesifik standar), 2: HASIL DAN CAPAIAN INDIKATOR (role:"capaian"), 3: EVALUASI KETEPATAN (4+1 DIMENSI) DAN KETERLIBATAN LP/LS (role:"eval4d"), 4: HASIL PERHITUNGAN INSTRUMEN TEKNIS BIDANG (role:"smarttool"), 5: REALISASI ANGGARAN DAN PERTANGGUNGJAWABAN BIAYA (role:"biaya"), 6: ANALISIS KENDALA, AKAR MASALAH, RTL DAN TINDAK LANJUT (role:"rtl"), 7: PENUTUP (role:"normal").',
        '5. Pada "capaianModule.rows": target & realisasi WAJIB angka murni (number), modeBanding "gte" atau "lte". Pada "biayaModule.rows": pagu & realisasi WAJIB angka bulat Rupiah (tanpa baris Total).',
        '6. Pada "eval4DModule.rows": wajib memuat minimal 5 baris (Metode & Media, Sasaran & Volume, Waktu & Jadwal, Tempat/Lokasi & Aksesibilitas, Pelaksana/SDM & Logistik) lengkap dengan "ketepatan" ("Tepat"|"Sebagian Tepat"|"Perlu Penyesuaian"|"Tidak Tepat") dan "usulanPerubahan" konkret.',
        '7. Pada "evalLpLsModule.rows": wajib menguraikan minimal 2-4 unsur Lintas Program (LP) dan Lintas Sektor (LS) lengkap dengan dukunganNyata, hambatan, masukan, dan rtlTl.',
        '8. Pada "rtlModule.rows": wajib membedakan secara tegas antara "rtl" (Rencana Tindak Lanjut) dan "realisasiTL" (Tindak Lanjut nyata yang telah/sedang dilakukan) serta "evaluasiTL".',
        catalogBlock,
        smartToolBlock,
        scopeGuide,
        'KELUARAN WAJIB: Kembalikan HANYA SATU objek JSON valid (tanpa teks pembuka/penutup, tanpa tag <think>) dengan skema tepat berikut:',
        '{',
        '  "summaryNote": "Ringkasan 2-3 kalimat tentang penyusunan/perbaikan kontinuitas yang dilakukan AI",',
        '  "judul": "STRING HURUF KAPITAL", "subjudul": "STRING", "noAcuan": "STRING", "kodeEP": "STRING", "kodeRDOWS": "STRING",',
        '  "periodePelaksanaan": "STRING", "lokasi": "STRING", "klaster": "STRING", "sumberDana": "STRING", "penyusun": "STRING", "jabatanPenyusun": "STRING", "alurTanggungJawab": "STRING",',
        '  "buktiD": [ { "text": "STRING", "checked": true } ],',
        '  "ringkasan": { "dasar":"", "pelaksanaan":"", "sasaran":"", "hasil":"", "kendala":"", "rtl":"", "biaya":"" },',
        '  "sections": [ { "judul":"", "intro":"", "orientation":"portrait|landscape", "role":"normal|capaian|eval4d|smarttool|biaya|rtl", "tables":[{ "judul":"", "cols":[], "rows":[] }], "subs":[{ "judul":"", "isi":"", "orientation":"inherit", "tables":[] }] } ],',
        '  "capaianModule": { "enabled":true, "orientation":"landscape", "judul":"", "rows":[{ "indikator":"", "satuan":"%", "target":100, "realisasi":95, "modeBanding":"gte", "keterangan":"" }] },',
        '  "eval4DModule": { "enabled":true, "orientation":"landscape", "judul":"", "rows":[{ "dimensi":"", "rencana":"", "realisasi":"", "ketepatan":"Tepat", "kendala":"", "usulanPerubahan":"" }] },',
        '  "evalLpLsModule": { "enabled":true, "orientation":"landscape", "judul":"", "rows":[{ "unsur":"", "jenis":"LP|LS", "peranRencana":"", "dukunganNyata":"", "hambatan":"", "masukan":"", "rtlTl":"" }] },',
        '  "smartToolModule": { "enabled":true, "orientation":"landscape", "toolId":"", "title":"", "summary":"", "cols":[], "rows":[] },',
        '  "biayaModule": { "enabled":true, "orientation":"landscape", "judul":"", "catatan":"", "rows":[{ "uraian":"", "sumberDana":"BOK", "pagu":1000000, "realisasi":950000, "keterangan":"" }] },',
        '  "rtlModule": { "enabled":true, "orientation":"landscape", "judul":"", "rows":[{ "masalah":"", "akarMasalah":"", "rtl":"", "realisasiTL":"", "pj":"", "targetWaktu":"", "evaluasiTL":"" }] },',
        '  "lampirans": [ { "tag":"notulensi|daftar_hadir|umpan_balik|smart_tool|", "judul":"", "intro":"", "orientation":"portrait|landscape", "tables":[{ "judul":"", "cols":[], "rows":[] }], "outro":"" } ]',
        '}'
    ].filter(Boolean).join('\n');
}

function extractJsonFromAiText(rawText) {
    var txt = String(rawText || '').trim();
    if (!txt) throw new Error('Respons AI kosong.');
    txt = txt.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
    txt = txt.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
    try { return JSON.parse(txt); }
    catch (e1) {
        var first = txt.indexOf('{'), last = txt.lastIndexOf('}');
        if (first >= 0 && last > first) return JSON.parse(txt.slice(first, last + 1));
        throw new Error('Format JSON dari AI tidak lengkap/terpotong. Coba ulangi atau pilih cakupan revisi lebih spesifik.');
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
                var norm = [];
                for (var c = 0; c < cols.length; c++) norm.push(arr[c] !== undefined && arr[c] !== null ? String(arr[c]) : '');
                return norm;
            })
            : [];
        out.push({ judul: String(tb.judul || ''), cols: cols, rows: rows });
    }
    return out;
}

function parseCleanNumber(val) {
    if (typeof val === 'number' && !isNaN(val)) return val;
    var n = parseFloat(String(val || '0').replace(/[^\d,.-]/g, '').replace(',', '.'));
    return isNaN(n) ? 0 : n;
}

function applyAiJsonToActiveState(aiObj) {
    var lap = getActiveLap();
    var keepIdentity = document.getElementById('aiKeepIdentity') ? document.getElementById('aiKeepIdentity').checked : true;
    var autoSyncSummary = document.getElementById('aiAutoSyncSummary') ? document.getElementById('aiAutoSyncSummary').checked : true;

    aiUndoSnapshot = { docMode: currentDocMode, json: JSON.stringify(lap) };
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
        ['dasar', 'pelaksanaan', 'sasaran', 'hasil', 'kendala', 'rtl', 'biaya'].forEach(function (k) {
            if (typeof aiObj.ringkasan[k] === 'string' && aiObj.ringkasan[k].trim()) lap.ringkasan[k] = aiObj.ringkasan[k].trim();
        });
    }

    if (Array.isArray(aiObj.sections) && aiObj.sections.length > 0) {
        var usedRoles = {};
        var validRoles = ['capaian', 'eval4d', 'smarttool', 'biaya', 'rtl'];
        lap.sections = aiObj.sections.map(function (sec) {
            var role = (sec && validRoles.indexOf(sec.role) >= 0) ? sec.role : 'normal';
            if (role !== 'normal') { if (usedRoles[role]) role = 'normal'; else usedRoles[role] = true; }
            var subs = Array.isArray(sec && sec.subs)
                ? sec.subs.map(function (sb) { return { judul: String((sb && sb.judul) || ''), isi: String((sb && sb.isi) || ''), orientation: normalizeOrientation(sb && sb.orientation, true), tables: normalizeAiTables(sb && sb.tables) }; })
                : [];
            return { judul: String((sec && sec.judul) || 'BAB'), intro: String((sec && sec.intro) || ''), orientation: normalizeOrientation(sec && sec.orientation, false), role: role, tables: normalizeAiTables(sec && sec.tables), subs: subs };
        });
    }

    if (aiObj.capaianModule && typeof aiObj.capaianModule === 'object') {
        var cm = aiObj.capaianModule;
        lap.capaianModule.enabled = (cm.enabled !== false);
        lap.capaianModule.orientation = normalizeOrientation(cm.orientation || 'landscape', false);
        if (typeof cm.judul === 'string' && cm.judul.trim()) lap.capaianModule.judul = cm.judul.trim();
        if (Array.isArray(cm.rows)) {
            lap.capaianModule.rows = cm.rows.map(function (r) {
                return { indikator: String((r && r.indikator) || ''), satuan: String((r && r.satuan) || '%'), target: parseCleanNumber(r && r.target), realisasi: parseCleanNumber(r && r.realisasi), modeBanding: (r && r.modeBanding === 'lte') ? 'lte' : 'gte', keterangan: String((r && r.keterangan) || '') };
            });
        }
    }

    if (aiObj.eval4DModule && typeof aiObj.eval4DModule === 'object') {
        var e4 = aiObj.eval4DModule;
        lap.eval4DModule.enabled = (e4.enabled !== false);
        lap.eval4DModule.orientation = normalizeOrientation(e4.orientation || 'landscape', false);
        if (typeof e4.judul === 'string' && e4.judul.trim()) lap.eval4DModule.judul = e4.judul.trim();
        if (Array.isArray(e4.rows) && e4.rows.length > 0) {
            lap.eval4DModule.rows = e4.rows.map(function (r) {
                return { dimensi: String((r && r.dimensi) || ''), rencana: String((r && r.rencana) || ''), realisasi: String((r && r.realisasi) || ''), ketepatan: String((r && r.ketepatan) || 'Tepat'), kendala: String((r && r.kendala) || ''), usulanPerubahan: String((r && r.usulanPerubahan) || '') };
            });
        }
    }

    if (aiObj.evalLpLsModule && typeof aiObj.evalLpLsModule === 'object') {
        var lpM = aiObj.evalLpLsModule;
        lap.evalLpLsModule.enabled = (lpM.enabled !== false);
        lap.evalLpLsModule.orientation = normalizeOrientation(lpM.orientation || 'landscape', false);
        if (typeof lpM.judul === 'string' && lpM.judul.trim()) lap.evalLpLsModule.judul = lpM.judul.trim();
        if (Array.isArray(lpM.rows) && lpM.rows.length > 0) {
            lap.evalLpLsModule.rows = lpM.rows.map(function (r) {
                return { unsur: String((r && r.unsur) || ''), jenis: String((r && r.jenis) || 'LS'), peranRencana: String((r && r.peranRencana) || ''), dukunganNyata: String((r && r.dukunganNyata) || ''), hambatan: String((r && r.hambatan) || ''), masukan: String((r && r.masukan) || ''), rtlTl: String((r && r.rtlTl) || '') };
            });
        }
    }

    if (aiObj.smartToolModule && typeof aiObj.smartToolModule === 'object' && Array.isArray(aiObj.smartToolModule.cols) && aiObj.smartToolModule.cols.length > 0) {
        var sm = aiObj.smartToolModule;
        var stCols = sm.cols.map(function (x) { return String(x || ''); });
        lap.smartToolModule = {
            enabled: sm.enabled !== false,
            orientation: normalizeOrientation(sm.orientation || 'landscape', false),
            toolId: String(sm.toolId || lap.smartToolModule.toolId || ''),
            title: String(sm.title || ''),
            summary: String(sm.summary || ''),
            cols: stCols,
            rows: Array.isArray(sm.rows) ? sm.rows.map(function (r) {
                var arr = Array.isArray(r) ? r : [];
                return stCols.map(function (_, ci) { return arr[ci] !== undefined && arr[ci] !== null ? String(arr[ci]) : ''; });
            }) : []
        };
    }

    if (aiObj.biayaModule && typeof aiObj.biayaModule === 'object') {
        var bm = aiObj.biayaModule;
        lap.biayaModule.enabled = Boolean(bm.enabled && Array.isArray(bm.rows) && bm.rows.length > 0);
        lap.biayaModule.orientation = normalizeOrientation(bm.orientation || 'landscape', false);
        if (typeof bm.judul === 'string' && bm.judul.trim()) lap.biayaModule.judul = bm.judul.trim();
        if (typeof bm.catatan === 'string') lap.biayaModule.catatan = bm.catatan.trim();
        if (Array.isArray(bm.rows)) {
            lap.biayaModule.rows = bm.rows.map(function (r) {
                return { uraian: String((r && r.uraian) || ''), sumberDana: String((r && r.sumberDana) || 'BOK'), pagu: Math.round(parseCleanNumber(r && r.pagu)), realisasi: Math.round(parseCleanNumber(r && r.realisasi)), keterangan: String((r && r.keterangan) || '') };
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
                return { masalah: String((r && r.masalah) || ''), akarMasalah: String((r && r.akarMasalah) || ''), rtl: String((r && r.rtl) || ''), realisasiTL: String((r && r.realisasiTL) || ''), pj: String((r && r.pj) || ''), targetWaktu: String((r && r.targetWaktu) || ''), evaluasiTL: String((r && (r.evaluasiTL || r.statusTL)) || '') };
            });
        }
    }

    if (Array.isArray(aiObj.lampirans) && aiObj.lampirans.length > 0) {
        lap.lampirans = aiObj.lampirans.map(function (lp) {
            return { tag: String((lp && lp.tag) || ''), judul: String((lp && lp.judul) || 'LAMPIRAN'), intro: String((lp && lp.intro) || ''), orientation: normalizeOrientation((lp && lp.orientation) || 'portrait', false), tables: normalizeAiTables(lp && lp.tables), outro: String((lp && lp.outro) || '') };
        });
    }

    syncSlotSectionOrientationsFromModules(lap);
    if (autoSyncSummary) syncAllMetricsToRingkasan(true);

    saveDraftToLocalStorage();
    loadLapFormFromState();
    renderAiCatalogContextAndContinuity();
    updatePreview('pemetaan-ep');
}

function runAiAssistant() {
    if (aiIsBusy) return;

    var promptText = (document.getElementById('aiPromptInput').value || '').trim();
    if (!promptText && aiReferenceFiles.length === 0) {
        setAiStatus('is-error', '<i class="fa-solid fa-triangle-exclamation"></i> Mohon isi instruksi atau pilih salah satu dari 10 preset cepat terlebih dahulu.');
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
    var includeTool = document.getElementById('aiIncludeSmartToolData') ? document.getElementById('aiIncludeSmartToolData').checked : true;
    var smartToolExp = (includeTool && typeof getActiveSmartToolExportData === 'function') ? getActiveSmartToolExportData() : null;
    var auditInfo = runLocalContinuityAudit(lap, catalogObj);
    var btnRun = document.getElementById('btnRunAiAssistant');

    aiIsBusy = true;
    if (btnRun) {
        btnRun.disabled = true;
        btnRun.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> AI Sedang Menganalisis...';
    }
    setAiStatus('is-loading', '<i class="fa-solid fa-circle-notch fa-spin"></i> Mengirim konteks 12 CSV, hasil Smart Tool &amp; audit kontinuitas ke Worker AI (Gemini / Groq Fallback)...');

    buildAiPartsFromReferenceFiles()
        .then(function (fileParts) {
            var userHeader = [
                'JENIS DOKUMEN: ' + lap.docKind + ' (' + lap.shortKind + ')',
                'MODE AKSI: ' + (aiActionMode === 'revise' ? 'EDIT & AUDIT KONTINUITAS LAPORAN AKTIF' : 'SUSUN LAPORAN 8 BAB BARU'),
                'INSTANSI: ' + idData.puskesmas + ' (' + idData.pemda + ', Tahun Anggaran ' + (lap.tahunAnggaran || getDefaultYear()) + ')',
                'INSTRUKSI PENGGUNA:\n' + (promptText || 'Susun/revisi laporan 8 Bab secara lengkap sesuai acuan terlampir.')
            ];

            if (aiActionMode === 'revise') {
                userHeader.push('\n=== HASIL AUDIT KONTINUITAS OTOMATIS (PRE-FLIGHT DIAGNOSTIC) ===\n' + auditInfo.digestText);
                if (auditInfo.findings.length > 0) {
                    userHeader.push('TEMUAN CELAH WAJIB DIPERBAIKI:\n- ' + auditInfo.findings.join('\n- '));
                }
                var snapshotForAi = {
                    judul: lap.judul, subjudul: lap.subjudul, noAcuan: lap.noAcuan, kodeEP: lap.kodeEP, kodeRDOWS: lap.kodeRDOWS,
                    periodePelaksanaan: lap.periodePelaksanaan, lokasi: lap.lokasi, klaster: lap.klaster, sumberDana: lap.sumberDana,
                    penyusun: lap.penyusun, jabatanPenyusun: lap.jabatanPenyusun, alurTanggungJawab: lap.alurTanggungJawab,
                    buktiD: lap.buktiD, ringkasan: lap.ringkasan, sections: lap.sections,
                    capaianModule: lap.capaianModule, eval4DModule: lap.eval4DModule, evalLpLsModule: lap.evalLpLsModule,
                    smartToolModule: lap.smartToolModule, biayaModule: lap.biayaModule, rtlModule: lap.rtlModule, lampirans: lap.lampirans
                };
                userHeader.push('\n=== DATA LENGKAP LAPORAN AKTIF SAAT INI (JSON) ===\n' + JSON.stringify(snapshotForAi));
            }

            var parts = [{ text: userHeader.join('\n') }].concat(fileParts);

            return fetch(workerUrl, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'X-App-Token': workerToken },
                body: JSON.stringify({
                    providerPreference: providerPref,
                    systemInstruction: buildAiSystemInstruction(lap, aiActionMode, reviseScope, catalogObj, smartToolExp),
                    parts: parts,
                    temperature: aiActionMode === 'revise' ? 0.22 : 0.30
                })
            });
        })
        .then(function (res) {
            return res.json().then(function (data) {
                if (!res.ok || !data || data.ok === false) throw new Error((data && data.error) ? data.error : ('HTTP ' + res.status));
                return data;
            });
        })
        .then(function (data) {
            var parsed = extractJsonFromAiText(data.text);
            applyAiJsonToActiveState(parsed);
            var note = (parsed && parsed.summaryNote) ? escapeHtml(parsed.summaryNote) : 'Laporan 8 Bab berhasil disusun/diselaraskan dengan kontinuitas penuh.';
            var engineBadge = (data.provider || data.model) ? (' <span style="opacity:0.8;">[' + escapeHtml((data.provider || 'AI').toUpperCase()) + ': ' + escapeHtml(data.model || '') + ']</span>') : '';
            setAiStatus('is-success', '<i class="fa-solid fa-circle-check"></i> <strong>Berhasil diterapkan ke laporan aktif!</strong>' + engineBadge + '<br>' + note);
        })
        .catch(function (err) {
            setAiStatus('is-error', '<i class="fa-solid fa-circle-xmark"></i> <strong>Gagal memproses AI:</strong> ' + escapeHtml((err && err.message) ? err.message : 'Kesalahan jaringan Worker AI.'));
        })
        .finally(function () {
            aiIsBusy = false;
            if (btnRun) {
                btnRun.disabled = false;
                btnRun.innerHTML = '<i class="fa-solid fa-sparkles"></i> Proses dengan AI';
            }
        });
}
