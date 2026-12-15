// ==========================================================================
// Laporan Kegiatan Akreditasi Puskesmas Builder Pro v2.0 by Anwar Hidayat
// Modul 4/5: Parser Konten, Mesin Paginasi Multi-Orientasi 8 Bab (Termasuk
//            Bab IV.1 Evaluasi 4+1 Dimensi, Bab IV.2 Evaluasi LP/LS, Bab V
//            Smart Tool, Bab VII Closed-Loop RTL/TL, Grid Foto Anti-Terpotong),
//            Sistem Zoom Preview & Auto-Highlight Sinkronisasi Sidebar
// ==========================================================================

var effectiveZoomScale = 1;
var lastHighlightTimer = null;

// ==========================================================================
// PARSER TEKS TERFORMAT & TABEL DINAMIS KE BLOK ALIR
// ==========================================================================

function parseRichTextToBlocks(rawText, useIndent, orientation) {
    if (!rawText || !rawText.trim()) return [];
    var orient = normalizeOrientation(orientation, false);
    var lines = rawText.replace(/\r\n/g, '\n').split('\n');
    var blocks = [];
    var i = 0;

    while (i < lines.length) {
        var line = lines[i].trim();
        if (!line) { i++; continue; }

        // Dukungan tabel pipa opsional | col1 | col2 |
        if (line.charAt(0) === '|' && line.charAt(line.length - 1) === '|') {
            var tableLines = [];
            while (i < lines.length) {
                var tl = lines[i].trim();
                if (tl.charAt(0) === '|' && tl.charAt(tl.length - 1) === '|') {
                    tableLines.push(tl);
                    i++;
                } else {
                    break;
                }
            }
            var parsedRows = [];
            for (var t = 0; t < tableLines.length; t++) {
                var cells = tableLines[t].slice(1, -1).split('|').map(function (c) { return c.trim(); });
                var isSep = cells.every(function (c) { return /^[-:\s]+$/.test(c); });
                if (!isSep) parsedRows.push(cells);
            }
            if (parsedRows.length > 0) {
                blocks.push({
                    isTable: true,
                    orientation: orient,
                    tableTitle: '',
                    cols: parsedRows[0],
                    rows: parsedRows.slice(1)
                });
            }
            continue;
        }

        // Daftar bernomor / huruf / bullet
        var listMatch = line.match(/^(\d+\.|[a-zA-Z]\.|-|•)\s+(.*)$/);
        if (listMatch) {
            var marker = listMatch[1] === '-' ? '•' : listMatch[1];
            blocks.push({
                orientation: orient,
                html: '<div class="doc-list-item"><span class="doc-list-num">' + escapeHtml(marker) + '</span><div class="doc-list-text">' + escapeHtml(listMatch[2]) + '</div></div>',
                keepWithNext: false
            });
            i++;
            continue;
        }

        blocks.push({
            orientation: orient,
            html: '<p class="doc-para' + (useIndent ? ' doc-para-indent' : '') + '">' + escapeHtml(line) + '</p>',
            keepWithNext: false
        });
        i++;
    }
    return blocks;
}

function appendDynamicTablesAsBlocks(blocks, tables, orientation, anchorPrefix) {
    if (!tables || tables.length === 0) return;
    var orient = normalizeOrientation(orientation, false);
    for (var t = 0; t < tables.length; t++) {
        var tbl = tables[t];
        if (!tbl.cols || tbl.cols.length === 0) continue;
        blocks.push({
            isTable: true,
            anchorId: anchorPrefix ? (anchorPrefix + '-' + t) : '',
            orientation: orient,
            tableTitle: (tbl.judul || '').trim(),
            cols: tbl.cols,
            rows: tbl.rows || []
        });
    }
}

// ==========================================================================
// MESIN PAGINASI MULTI-ORIENTASI (KEEP-WITH-TABLE & ANCHOR TRACKING)
// ==========================================================================

function createDocPageShell(options) {
    options = options || {};
    var isLand = (options.orientation === 'landscape');
    var page = document.createElement('div');
    page.className = 'doc-page' +
        (options.isCover ? ' cover-page' : '') +
        (isLand ? ' is-landscape' : '');
    page.setAttribute('data-orientation', isLand ? 'landscape' : 'portrait');
    if (options.pageAnchor) {
        page.setAttribute('data-anchor', options.pageAnchor);
    }

    var innerHtml = '<div class="page-body"></div>';
    var bottomInner = '';
    if (options.footerHtml) {
        bottomInner += '<div class="page-running-footer' + (options.isBookFooter ? ' book-footer' : '') + '">' + options.footerHtml + '</div>';
    } else if (options.footerText) {
        bottomInner += '<div class="page-running-footer">' + escapeHtml(options.footerText) + '</div>';
    }
    if (bottomInner) {
        innerHtml += '<div class="page-bottom-meta">' + bottomInner + '</div>';
    }
    page.innerHTML = innerHtml;
    return page;
}

function getAvailableBodyHeight(pageEl) {
    var comp = window.getComputedStyle(pageEl);
    var padT = parseFloat(comp.paddingTop) || 0;
    var padB = parseFloat(comp.paddingBottom) || 0;
    var bottomMeta = pageEl.querySelector('.page-bottom-meta');
    var bottomH = bottomMeta ? Math.ceil(bottomMeta.getBoundingClientRect().height) : 0;
    return Math.floor(pageEl.clientHeight - padT - padB - bottomH) - 4;
}

function getCurrentBodyHeight(bodyEl) {
    return Math.ceil(bodyEl.getBoundingClientRect().height);
}

function createTableElementSkeleton(cols, tableClass, colClasses) {
    var tbl = document.createElement('table');
    tbl.className = 'doc-content-table' + (tableClass ? (' ' + tableClass) : '');
    var thead = '<thead><tr>';
    for (var c = 0; c < cols.length; c++) {
        var cls = (colClasses && colClasses[c]) ? (' class="' + colClasses[c] + '"') : '';
        thead += '<th' + cls + '>' + escapeHtml(cols[c]) + '</th>';
    }
    thead += '</tr></thead><tbody></tbody>';
    tbl.innerHTML = thead;
    return tbl;
}

function createTableRowElement(rowSpec, colCount) {
    var tr = document.createElement('tr');
    var cells = Array.isArray(rowSpec) ? rowSpec : (rowSpec.cells || []);
    if (!Array.isArray(rowSpec)) {
        if (rowSpec.rowClass) tr.className = rowSpec.rowClass;
        if (rowSpec.rowAnchor) tr.setAttribute('data-anchor', rowSpec.rowAnchor);
    }

    var html = '';
    if (Array.isArray(rowSpec)) {
        for (var c = 0; c < colCount; c++) {
            var val = (cells[c] !== undefined) ? cells[c] : '';
            var align = (c === 0) ? ' style="text-align:center;"' : '';
            html += '<td' + align + '>' + escapeHtmlWithBr(val) + '</td>';
        }
    } else {
        for (var i = 0; i < cells.length; i++) {
            var cell = cells[i];
            if (typeof cell === 'object' && cell !== null) {
                var attrs = '';
                if (cell.className) attrs += ' class="' + cell.className + '"';
                if (cell.colSpan && cell.colSpan > 1) attrs += ' colspan="' + cell.colSpan + '"';
                if (cell.style) attrs += ' style="' + cell.style + '"';
                var content = (cell.html !== undefined)
                    ? cell.html
                    : escapeHtmlWithBr(cell.text !== undefined ? cell.text : '');
                html += '<td' + attrs + '>' + content + '</td>';
            } else {
                html += '<td>' + escapeHtmlWithBr(cell !== undefined ? cell : '') + '</td>';
            }
        }
    }

    tr.innerHTML = html;
    return tr;
}

function setPageOrientationState(pageEl, orient) {
    var isLand = (orient === 'landscape');
    pageEl.classList.toggle('is-landscape', isLand);
    pageEl.setAttribute('data-orientation', isLand ? 'landscape' : 'portrait');
}

function markFirstOnPageClass(node) {
    if (!node || !node.classList) return;
    if (node.classList.contains('ka-sec-header') ||
        node.classList.contains('ka-sub-header') ||
        node.classList.contains('ka-exec-header') ||
        node.classList.contains('book-lamp-header')) {
        node.classList.add('is-first-on-page');
    }
}

function paginateFlowBlocks(container, blocks, pageFactory) {
    var pages = [];
    var currentPage = null;
    var currentBody = null;
    var maxH = 0;
    var currentOrient = (blocks.length > 0 && blocks[0].orientation === 'landscape') ? 'landscape' : 'portrait';
    var anchorPageMap = {};

    function openNewPage(orient) {
        currentOrient = (orient === 'landscape') ? 'landscape' : 'portrait';
        currentPage = pageFactory(pages.length, currentOrient);
        setPageOrientationState(currentPage, currentOrient);
        container.appendChild(currentPage);
        currentBody = currentPage.querySelector('.page-body');
        maxH = getAvailableBodyHeight(currentPage);
        pages.push(currentPage);
    }

    openNewPage(currentOrient);

    for (var i = 0; i < blocks.length; i++) {
        var blk = blocks[i];
        var blkOrient = (blk.orientation === 'landscape' || blk.orientation === 'portrait') ? blk.orientation : currentOrient;
        var orientChanged = (blkOrient !== currentOrient);

        if (blk.pageBreakBefore || orientChanged) {
            if (currentBody.children.length > 0) {
                openNewPage(blkOrient);
            } else {
                currentOrient = blkOrient;
                setPageOrientationState(currentPage, currentOrient);
                maxH = getAvailableBodyHeight(currentPage);
            }
        }

        // TABEL (RINGKASAN, CAPAIAN, 4+1D, LP/LS, SMART TOOL, BIAYA, RTL, & DINAMIS)
        if (blk.isTable) {
            var cols = blk.cols || [];
            var rows = blk.rows || [];
            if (cols.length === 0) continue;

            var capNode = null;
            if (blk.tableTitle) {
                capNode = document.createElement('div');
                capNode.className = 'doc-table-caption';
                capNode.textContent = blk.tableTitle;
                currentBody.appendChild(capNode);
            }

            var tblEl = createTableElementSkeleton(cols, blk.tableClass, blk.colClasses);
            var tbodyEl = tblEl.querySelector('tbody');
            currentBody.appendChild(tblEl);

            if (blk.anchorId) {
                (capNode || tblEl).setAttribute('data-anchor', blk.anchorId);
                if (capNode) tblEl.setAttribute('data-anchor-table', blk.anchorId);
                anchorPageMap[blk.anchorId] = pages.length;
            }

            if (rows.length === 0) {
                if (getCurrentBodyHeight(currentBody) > maxH && currentBody.children.length > (capNode ? 2 : 1)) {
                    if (capNode) currentBody.removeChild(capNode);
                    currentBody.removeChild(tblEl);
                    openNewPage(currentOrient);
                    if (capNode) currentBody.appendChild(capNode);
                    currentBody.appendChild(tblEl);
                    if (blk.anchorId) anchorPageMap[blk.anchorId] = pages.length;
                }
                continue;
            }

            for (var r = 0; r < rows.length; r++) {
                var tr = createTableRowElement(rows[r], cols.length);
                tbodyEl.appendChild(tr);

                if (getCurrentBodyHeight(currentBody) > maxH) {
                    if (tbodyEl.children.length === 1) {
                        var prevSiblingCount = currentBody.children.length - (capNode ? 2 : 1);
                        if (prevSiblingCount > 0) {
                            if (capNode) currentBody.removeChild(capNode);
                            currentBody.removeChild(tblEl);
                            openNewPage(currentOrient);
                            if (capNode) currentBody.appendChild(capNode);
                            currentBody.appendChild(tblEl);
                            if (blk.anchorId) anchorPageMap[blk.anchorId] = pages.length;
                        }
                    } else {
                        tbodyEl.removeChild(tr);
                        openNewPage(currentOrient);
                        tblEl = createTableElementSkeleton(cols, blk.tableClass, blk.colClasses);
                        tbodyEl = tblEl.querySelector('tbody');
                        tbodyEl.appendChild(tr);
                        currentBody.appendChild(tblEl);
                    }
                }
            }
            continue;
        }

        // BLOK STANDAR: Kumpulkan grup keepWithNext (non-tabel, orientasi sama)
        var groupEnd = i;
        while (
            blocks[groupEnd].keepWithNext &&
            groupEnd + 1 < blocks.length &&
            !blocks[groupEnd + 1].pageBreakBefore &&
            !blocks[groupEnd + 1].isTable &&
            ((blocks[groupEnd + 1].orientation || currentOrient) === currentOrient)
        ) {
            groupEnd++;
            if (groupEnd - i >= 3) break;
        }

        var nextIdx = groupEnd + 1;
        var leadsIntoTable = (
            blocks[groupEnd].keepWithNext &&
            nextIdx < blocks.length &&
            blocks[nextIdx].isTable &&
            !blocks[nextIdx].pageBreakBefore &&
            ((blocks[nextIdx].orientation || currentOrient) === currentOrient)
        );

        var priorCount = currentBody.children.length;
        var insertedNodes = [];
        for (var g = i; g <= groupEnd; g++) {
            var wrap = document.createElement('div');
            wrap.innerHTML = blocks[g].html;
            var node = wrap.firstElementChild || wrap;
            if (blocks[g].anchorId) {
                node.setAttribute('data-anchor', blocks[g].anchorId);
            }
            if (priorCount === 0 && g === i) markFirstOnPageClass(node);
            currentBody.appendChild(node);
            insertedNodes.push({ node: node, blk: blocks[g] });
        }

        // Probe sementara untuk memastikan Judul/Pengantar menyatu halaman dengan Tabelnya
        var probeNodes = [];
        if (leadsIntoTable) {
            var nextTbl = blocks[nextIdx];
            if (nextTbl.cols && nextTbl.cols.length > 0) {
                if (nextTbl.tableTitle) {
                    var pCap = document.createElement('div');
                    pCap.className = 'doc-table-caption';
                    pCap.textContent = nextTbl.tableTitle;
                    currentBody.appendChild(pCap);
                    probeNodes.push(pCap);
                }
                var pTbl = createTableElementSkeleton(nextTbl.cols, nextTbl.tableClass, nextTbl.colClasses);
                if (nextTbl.rows && nextTbl.rows.length > 0) {
                    pTbl.querySelector('tbody').appendChild(createTableRowElement(nextTbl.rows[0], nextTbl.cols.length));
                }
                currentBody.appendChild(pTbl);
                probeNodes.push(pTbl);
            }
        }

        var overflowed = getCurrentBodyHeight(currentBody) > maxH;

        for (var pn = 0; pn < probeNodes.length; pn++) {
            currentBody.removeChild(probeNodes[pn]);
        }

        if (overflowed && priorCount > 0) {
            for (var rm = 0; rm < insertedNodes.length; rm++) {
                currentBody.removeChild(insertedNodes[rm].node);
            }
            openNewPage(currentOrient);
            for (var ad = 0; ad < insertedNodes.length; ad++) {
                var n2 = insertedNodes[ad].node;
                if (ad === 0) markFirstOnPageClass(n2);
                currentBody.appendChild(n2);
            }
        }

        for (var k = 0; k < insertedNodes.length; k++) {
            if (insertedNodes[k].blk.anchorId) {
                anchorPageMap[insertedNodes[k].blk.anchorId] = pages.length;
            }
        }

        i = groupEnd;
    }

    return { pages: pages, anchorPageMap: anchorPageMap };
}

// ==========================================================================
// KOMPONEN DEPAN: COVER, PENGESAHAN, TANDA TANGAN, & DAFTAR ISI
// ==========================================================================

function buildCoverPage(lap, idData) {
    var nomor = (lap.nomorLengkap || '').trim() || assembleNomor(lap.kodeDepan, lap.noUrut, lap.kodeUnit, lap.tahun);
    var page = createDocPageShell({ isCover: true, orientation: 'portrait', pageAnchor: 'cover-page' });
    var body = page.querySelector('.page-body');

    var subtitleHtml = (lap.subjudul || '').trim()
        ? '<div class="cover-doc-subtitle">' + escapeHtml(lap.subjudul.trim()) + '</div>'
        : '';

    var epHtml = (lap.kodeEP || '').trim()
        ? '<div class="cover-doc-ep">Acuan Akreditasi: ' + escapeHtml(lap.kodeEP.trim()) + '</div>'
        : '';

    var penyusunHtml = (lap.penyusun || '').trim()
        ? '<div class="cover-penyusun-lbl">Disusun Oleh :</div><div class="cover-penyusun-val">' + escapeHtml(lap.penyusun.trim()) + '</div>'
        : '';

    body.innerHTML =
        '<div class="book-cover-frame" data-anchor="kop-cover">' +
            '<div class="book-cover-inner">' +
                '<div class="cover-top">' +
                    '<div class="cover-doc-type">' + escapeHtml(lap.docKind) + '</div>' +
                    '<div class="cover-doc-title">' + escapeHtml((lap.judul || '').trim().toUpperCase()) + '</div>' +
                    subtitleHtml +
                    '<div class="cover-doc-nomor">Nomor : ' + escapeHtml(nomor) + '</div>' +
                    epHtml +
                '</div>' +
                '<div class="cover-middle">' +
                    logoImgHtml('cover-logo', idData.logoSrc) +
                    penyusunHtml +
                '</div>' +
                '<div class="cover-bottom">' +
                    '<div>' + escapeHtml(idData.pemda) + '</div>' +
                    '<div>' + escapeHtml(idData.dinas) + '</div>' +
                    '<div>' + escapeHtml(idData.puskesmas) + '</div>' +
                    '<div class="cover-tahun">TAHUN ANGGARAN ' + escapeHtml((lap.tahunAnggaran || getDefaultYear()).trim()) + '</div>' +
                '</div>' +
            '</div>' +
        '</div>';

    return page;
}

function buildSignatureGridHtml(lap, idData) {
    return '<table class="pengesahan-sig-grid">' +
        '<tr>' +
            '<td>Mengetahui,</td>' +
            '<td>' + escapeHtml(idData.kota) + ', ' + escapeHtml(formatTanggalIndo(lap.tanggal)) + '</td>' +
        '</tr>' +
        '<tr>' +
            '<td style="font-weight:bold;">Kepala ' + escapeHtml(idData.puskesmas) + '</td>' +
            '<td style="font-weight:bold;">' + escapeHtml(lap.jabatanPenyusun || 'Penanggung Jawab') + '</td>' +
        '</tr>' +
        '<tr>' +
            '<td class="pengesahan-sig-space"></td>' +
            '<td class="pengesahan-sig-space"></td>' +
        '</tr>' +
        '<tr>' +
            '<td class="pengesahan-sig-nama">' + escapeHtml(idData.kaPuskesmas) + '</td>' +
            '<td class="pengesahan-sig-nama">' + escapeHtml(lap.namaPenyusun || '-') + '</td>' +
        '</tr>' +
        '<tr>' +
            '<td>NIP. ' + escapeHtml(idData.nipKa) + '</td>' +
            '<td>' + (lap.nipPenyusun ? 'NIP. ' + escapeHtml(lap.nipPenyusun) : '') + '</td>' +
        '</tr>' +
    '</table>';
}

function buildPengesahanPage(lap, idData, romanPageLabel) {
    var nomor = (lap.nomorLengkap || '').trim() || assembleNomor(lap.kodeDepan, lap.noUrut, lap.kodeUnit, lap.tahun);
    var biayaText = '-';
    if (lap.biayaModule && lap.biayaModule.enabled && lap.biayaModule.rows && lap.biayaModule.rows.length > 0) {
        var bt = computeBiayaTotals(lap);
        biayaText = formatRupiah(bt.totalRealisasi) + ' dari Pagu ' + formatRupiah(bt.totalPagu) + ' (' + formatPercentID(bt.totalSerapanPct) + ')';
    } else if (lap.sumberDana) {
        biayaText = lap.sumberDana;
    }

    var page = createDocPageShell({ orientation: 'portrait', footerText: romanPageLabel });
    var body = page.querySelector('.page-body');

    body.innerHTML =
        '<div class="front-section-title" data-anchor="pengesahan">LEMBAR PENGESAHAN LAPORAN</div>' +
        '<table class="pengesahan-meta-table">' +
            '<tr><td style="width:48mm; font-weight:bold;">Jenis Dokumen</td><td style="width:5mm;">:</td><td>' + escapeHtml(lap.docKind) + '</td></tr>' +
            '<tr><td style="font-weight:bold;">Judul Laporan</td><td>:</td><td style="font-weight:bold;">' + escapeHtml((lap.judul || '').trim().toUpperCase()) + '</td></tr>' +
            '<tr><td style="font-weight:bold;">Nomor Laporan</td><td>:</td><td>' + escapeHtml(nomor) + '</td></tr>' +
            '<tr><td style="font-weight:bold;">Nomor Acuan KAK / KAP</td><td>:</td><td>' + escapeHtml(lap.noAcuan || '-') + '</td></tr>' +
            '<tr><td style="font-weight:bold;">Standar / EP Akreditasi</td><td>:</td><td>' + escapeHtml(lap.kodeEP || '-') + '</td></tr>' +
            '<tr><td style="font-weight:bold;">Klaster / Unit Pelaksana</td><td>:</td><td>' + escapeHtml(lap.klaster || '-') + '</td></tr>' +
            '<tr><td style="font-weight:bold;">Periode / Lokasi</td><td>:</td><td>' + escapeHtml((lap.periodePelaksanaan || '-') + ' | ' + (lap.lokasi || '-')) + '</td></tr>' +
            '<tr><td style="font-weight:bold;">Realisasi Pembiayaan</td><td>:</td><td>' + escapeHtml(biayaText) + '</td></tr>' +
            '<tr><td style="font-weight:bold;">Tanggal Pengesahan</td><td>:</td><td>' + escapeHtml(formatTanggalIndo(lap.tanggal)) + '</td></tr>' +
        '</table>' +
        '<p class="doc-para">Dokumen ' + escapeHtml(lap.docKind) + ' ini telah diperiksa kebenaran data, konsistensi antar-bab, dan kesesuaiannya terhadap Standar Akreditasi Puskesmas (KMK HK.01.07/MENKES/165/2023), Integrasi Layanan Primer (ILP), serta peraturan perundang-undangan terkait, dan disahkan sebagai bukti dokumen resmi (Kode D) di lingkungan ' + escapeHtml(idData.puskesmas) + '.</p>' +
        buildSignatureGridHtml(lap, idData);

    return page;
}

function insertPaginatedTOCPages(container, insertBeforeNode, tocEntries, startRomanNum) {
    var createdCount = 0;
    var currentPage = null;
    var currentBody = null;
    var currentTbody = null;
    var maxH = 0;

    function openTOCPage(isFirst) {
        var romLabel = toSmallRoman(startRomanNum + createdCount);
        currentPage = createDocPageShell({ orientation: 'portrait', footerText: romLabel });
        if (insertBeforeNode) container.insertBefore(currentPage, insertBeforeNode);
        else container.appendChild(currentPage);
        currentBody = currentPage.querySelector('.page-body');
        maxH = getAvailableBodyHeight(currentPage);

        if (isFirst) {
            var titleDiv = document.createElement('div');
            titleDiv.className = 'front-section-title';
            titleDiv.setAttribute('data-anchor', 'daftar-isi');
            titleDiv.textContent = 'DAFTAR ISI';
            currentBody.appendChild(titleDiv);
        }

        var tbl = document.createElement('table');
        tbl.className = 'toc-table';
        tbl.innerHTML = '<tbody></tbody>';
        currentBody.appendChild(tbl);
        currentTbody = tbl.querySelector('tbody');
        createdCount++;
    }

    openTOCPage(true);

    for (var i = 0; i < tocEntries.length; i++) {
        var item = tocEntries[i];
        var tr = document.createElement('tr');
        tr.className = item.rowClass;
        tr.innerHTML = '<td>' + item.titleHtml + '</td><td class="toc-page-cell">' + escapeHtml(item.pageText) + '</td>';
        currentTbody.appendChild(tr);

        if (getCurrentBodyHeight(currentBody) > maxH && currentTbody.children.length > 1) {
            currentTbody.removeChild(tr);
            openTOCPage(false);
            currentTbody.appendChild(tr);
        }
    }

    return createdCount;
}

// ==========================================================================
// KOMPONEN MODUL 8 BAB (EP CARD, RINGKASAN, CAPAIAN, 4+1D, LP/LS, TOOL, BIAYA, RTL, FOTO)
// ==========================================================================

function buildEpMappingCardBlock(lap) {
    var buktiList = lap.buktiD || [];
    var buktiHtml = '';
    if (buktiList.length > 0) {
        buktiHtml = '<div class="ep-bukti-checklist">';
        for (var i = 0; i < buktiList.length; i++) {
            var b = buktiList[i];
            var mark = b.checked ? '[&#10003;]' : '[ &nbsp; ]';
            buktiHtml += '<div class="ep-bukti-item"><span class="ep-bukti-box">' + mark + '</span><span>' + escapeHtml(b.text || '-') + '</span></div>';
        }
        buktiHtml += '</div>';
    } else {
        buktiHtml = '<em>Belum ada daftar bukti Kode D yang ditambahkan.</em>';
    }

    var alurRow = (lap.alurTanggungJawab || '').trim()
        ? '<tr><td class="ep-doc-lbl">Alur &amp; Pertanggungjawaban</td><td>' + escapeHtml(lap.alurTanggungJawab.trim()) + '</td></tr>'
        : '';

    return {
        anchorId: 'pemetaan-ep',
        orientation: 'portrait',
        keepWithNext: false,
        html:
            '<div class="ep-doc-card">' +
                '<div class="ep-doc-card-head">PEMETAAN STANDAR AKREDITASI (KMK 165/2023 &times; ILP) &amp; VERIFIKASI BUKTI (KODE D)</div>' +
                '<table class="ep-doc-table">' +
                    '<tr><td class="ep-doc-lbl">Standar / Kriteria / EP</td><td><strong>' + escapeHtml(lap.kodeEP || '-') + '</strong>' + (lap.kodeRDOWS ? (' &nbsp;(Kode RDOWS: ' + escapeHtml(lap.kodeRDOWS) + ')') : '') + '</td></tr>' +
                    '<tr><td class="ep-doc-lbl">Nomor Acuan KAK/KAP/RPK</td><td>' + escapeHtml(lap.noAcuan || '-') + '</td></tr>' +
                    alurRow +
                    '<tr><td class="ep-doc-lbl">Verifikasi Bukti Kode D</td><td>' + buktiHtml + '</td></tr>' +
                '</table>' +
            '</div>'
    };
}

function buildRingkasanPDCABlock(lap) {
    var rk = lap.ringkasan || {};
    var rows = [
        { cells: [{ text: '1. Dasar, Regulasi & RPK/KAK (Plan)', className: 'ka-sum-aspect' }, { text: rk.dasar || '-' }] },
        { cells: [{ text: '2. Pelaksanaan, Lokasi & LP/LS (Do)', className: 'ka-sum-aspect' }, { text: rk.pelaksanaan || '-' }] },
        { cells: [{ text: '3. Sasaran & Ketepatan 4+1 Dimensi', className: 'ka-sum-aspect' }, { text: rk.sasaran || '-' }] },
        { cells: [{ text: '4. Capaian & Hasil Tool (Check/Study)', className: 'ka-sum-aspect' }, { text: rk.hasil || '-' }] },
        { cells: [{ text: '5. Kendala (Internal/LP/LS) & Akar', className: 'ka-sum-aspect' }, { text: rk.kendala || '-' }] },
        { cells: [{ text: '6. RTL, Realisasi TL & Perubahan (Act)', className: 'ka-sum-aspect' }, { text: rk.rtl || '-' }] },
        { cells: [{ text: '7. Realisasi Biaya & Serapan', className: 'ka-sum-aspect' }, { text: rk.biaya || '-' }] }
    ];

    return {
        isTable: true,
        orientation: 'portrait',
        tableTitle: '',
        tableClass: 'ka-summary-table',
        cols: ['Aspek Pelaporan PDCA / PDSA', 'Ringkasan Realisasi & Evaluasi'],
        rows: rows
    };
}

function buildCapaianTableBlock(lap, forcedOrient) {
    var cm = lap.capaianModule;
    if (!cm || !cm.enabled) return null;
    var orient = normalizeOrientation(forcedOrient || cm.orientation, false);
    var rows = cm.rows || [];
    var cols = ['No', 'Indikator / Output yang Diukur', 'Target', 'Realisasi', 'Capaian (%)', 'Status', 'Keterangan / Analisis'];
    var bodyRows = [];

    for (var i = 0; i < rows.length; i++) {
        var r = rows[i];
        var ev = evaluateCapaianRow(r);
        var sat = (r.satuan || '').trim();
        var tgtPrefix = ev.lowerBetter ? '≤ ' : '';
        var tgtStr = tgtPrefix + formatNumberID(r.target) + (sat ? (' ' + sat) : '');
        var realStr = formatNumberID(r.realisasi) + (sat ? (' ' + sat) : '');
        var pillHtml = '<span class="doc-status-pill ' + ev.pillClass + '">' + escapeHtml(ev.statusLabel) + '</span>';

        bodyRows.push({
            rowAnchor: 'modul-capaian-row-' + i,
            cells: [
                { text: String(i + 1), className: 'cell-center' },
                { text: r.indikator || '' },
                { text: tgtStr, className: 'cell-center' },
                { text: realStr, className: 'cell-center' },
                { text: ev.pctText, className: 'cell-center', style: 'font-weight:bold;' },
                { html: pillHtml, className: 'cell-center' },
                { text: r.keterangan || '' }
            ]
        });
    }

    if (rows.length > 0) {
        var sum = computeCapaianSummary(lap);
        bodyRows.push({
            rowClass: 'summary-total-row',
            cells: [
                { text: 'RINGKASAN KETERCAPAIAN INDIKATOR', colSpan: 4, style: 'text-align:right;' },
                { text: formatPercentID(sum.avgPct), className: 'cell-center' },
                { text: sum.okCount + ' / ' + sum.total + ' Tercapai', className: 'cell-center' },
                { text: sum.okCount === sum.total ? 'Seluruh indikator memenuhi target' : ((sum.total - sum.okCount) + ' indikator wajib RTL/PDSA di Bab VII') }
            ]
        });
    }

    return {
        isTable: true,
        anchorId: 'modul-capaian',
        orientation: orient,
        tableTitle: (cm.judul || '').trim(),
        cols: cols,
        rows: bodyRows
    };
}

function buildEval4DTableBlock(lap, forcedOrient) {
    var em = lap.eval4DModule;
    if (!em || !em.enabled) return null;
    var orient = normalizeOrientation(forcedOrient || em.orientation, false);
    var rows = em.rows || [];
    var cols = ['No', 'Dimensi Evaluasi', 'Rencana (KAK/RPK)', 'Realisasi Lapangan', 'Ketepatan', 'Kendala / Deviasi', 'Usulan Perubahan (Siklus Berikutnya)'];
    var bodyRows = [];

    for (var i = 0; i < rows.length; i++) {
        var r = rows[i];
        var kt = (r.ketepatan || 'Tepat').trim();
        var pillCls = (kt === 'Tepat') ? 'is-tercapai' : ((kt === 'Tidak Tepat') ? 'is-belum' : 'is-proses');
        bodyRows.push({
            rowAnchor: 'modul-eval4d-row-' + i,
            cells: [
                { text: String(i + 1), className: 'cell-center' },
                { text: r.dimensi || '', style: 'font-weight:bold;' },
                { text: r.rencana || '' },
                { text: r.realisasi || '' },
                { html: '<span class="doc-status-pill ' + pillCls + '">' + escapeHtml(kt) + '</span>', className: 'cell-center' },
                { text: r.kendala || '' },
                { text: r.usulanPerubahan || '' }
            ]
        });
    }

    return {
        isTable: true,
        anchorId: 'modul-eval4d',
        orientation: orient,
        tableTitle: (em.judul || 'Tabel 4.1 Evaluasi Ketepatan 4+1 Dimensi & Kemungkinan Perubahan').trim(),
        cols: cols,
        rows: bodyRows
    };
}

function buildEvalLpLsTableBlock(lap, forcedOrient) {
    var lm = lap.evalLpLsModule;
    if (!lm || !lm.enabled) return null;
    var orient = normalizeOrientation(forcedOrient || lm.orientation, false);
    var rows = lm.rows || [];
    var cols = ['No', 'Unsur / Instansi (LP/LS)', 'Peran Direncanakan', 'Bentuk Dukungan Nyata', 'Hambatan Keterlibatan', 'Masukan / Umpan Balik', 'RTL & Realisasi TL'];
    var bodyRows = [];

    for (var i = 0; i < rows.length; i++) {
        var r = rows[i];
        var jns = r.jenis ? (' [' + r.jenis + ']') : '';
        bodyRows.push({
            rowAnchor: 'modul-lpls-row-' + i,
            cells: [
                { text: String(i + 1), className: 'cell-center' },
                { text: (r.unsur || '') + jns, style: 'font-weight:bold;' },
                { text: r.peranRencana || '' },
                { text: r.dukunganNyata || '' },
                { text: r.hambatan || '' },
                { text: r.masukan || '' },
                { text: r.rtlTl || '' }
            ]
        });
    }

    return {
        isTable: true,
        anchorId: 'modul-lpls',
        orientation: orient,
        tableTitle: (lm.judul || 'Tabel 4.2 Evaluasi Keterlibatan Lintas Program & Lintas Sektor').trim(),
        cols: cols,
        rows: bodyRows
    };
}

function buildSmartToolBlocks(lap, forcedOrient) {
    var sm = lap.smartToolModule;
    if (!sm || !sm.enabled || !sm.cols || sm.cols.length === 0) return [];
    var orient = normalizeOrientation(forcedOrient || sm.orientation, false);
    var out = [];

    if ((sm.summary || '').trim()) {
        out.push({
            anchorId: 'modul-smarttool',
            orientation: orient,
            keepWithNext: true,
            html: '<div class="doc-smart-summary-box"><strong>Ringkasan Hasil Instrumen Teknis' + (sm.toolId ? (' (' + escapeHtml(sm.toolId) + ')') : '') + ':</strong> ' + escapeHtml(sm.summary.trim()) + '</div>'
        });
    }

    out.push({
        isTable: true,
        anchorId: (sm.summary || '').trim() ? '' : 'modul-smarttool',
        orientation: orient,
        tableTitle: (sm.title || 'Tabel Hasil Perhitungan Instrumen Teknis').trim(),
        cols: sm.cols,
        rows: sm.rows || []
    });

    return out;
}

function buildBiayaBlocks(lap, forcedOrient) {
    var bm = lap.biayaModule;
    if (!bm || !bm.enabled) return [];
    var orient = normalizeOrientation(forcedOrient || bm.orientation, false);
    var rows = bm.rows || [];
    var cols = ['No', 'Uraian Belanja / Komponen', 'Sumber Dana', 'Pagu (Rp)', 'Realisasi (Rp)', 'Serapan (%)', 'Sisa (Rp)', 'Keterangan SPJ'];
    var bodyRows = [];

    for (var i = 0; i < rows.length; i++) {
        var r = rows[i];
        var m = computeBiayaRowMetrics(r);
        bodyRows.push({
            rowAnchor: 'modul-biaya-row-' + i,
            cells: [
                { text: String(i + 1), className: 'rab-center' },
                { text: r.uraian || '' },
                { text: r.sumberDana || '', className: 'rab-center' },
                { text: formatRupiah(m.pagu), className: 'rab-num' },
                { text: formatRupiah(m.realisasi), className: 'rab-num' },
                { text: formatPercentID(m.serapanPct), className: 'rab-center' },
                { text: formatRupiah(m.sisa), className: 'rab-num' },
                { text: r.keterangan || '' }
            ]
        });
    }

    var tot = computeBiayaTotals(lap);
    bodyRows.push({
        rowClass: 'rab-total-row',
        cells: [
            { text: 'TOTAL REALISASI ANGGARAN', colSpan: 3, style: 'text-align:right;' },
            { text: formatRupiah(tot.totalPagu), className: 'rab-num' },
            { text: formatRupiah(tot.totalRealisasi), className: 'rab-num' },
            { text: formatPercentID(tot.totalSerapanPct), className: 'rab-center' },
            { text: formatRupiah(tot.totalSisa), className: 'rab-num' },
            { text: '' }
        ]
    });

    bodyRows.push({
        cells: [
            { text: 'Terbilang Realisasi: ' + terbilangAngka(tot.totalRealisasi) + ' Rupiah', colSpan: 8, style: 'font-style:italic; font-weight:bold; text-align:left;' }
        ]
    });

    var out = [{
        isTable: true,
        anchorId: 'modul-biaya',
        orientation: orient,
        tableTitle: (bm.judul || '').trim(),
        tableClass: 'rab-table',
        cols: cols,
        rows: bodyRows
    }];

    if ((bm.catatan || '').trim()) {
        out.push({
            orientation: orient,
            html: '<div class="rab-note">Catatan Pertanggungjawaban: ' + escapeHtml(bm.catatan.trim()) + '</div>',
            keepWithNext: false
        });
    }
    return out;
}

function buildRtlTableBlock(lap, forcedOrient) {
    var rm = lap.rtlModule;
    if (!rm || !rm.enabled) return null;
    var orient = normalizeOrientation(forcedOrient || rm.orientation, false);
    var rows = rm.rows || [];
    var cols = ['No', 'Kendala / Hambatan / Gap', 'Akar Masalah (5 Whys)', 'Rencana Tindak Lanjut (RTL)', 'Realisasi Tindak Lanjut (TL)', 'PJ Pelaksana', 'Target Waktu', 'Evaluasi TL / Revisi RPK'];
    var bodyRows = [];

    for (var i = 0; i < rows.length; i++) {
        var r = rows[i];
        var evalTxt = (r.evaluasiTL !== undefined && r.evaluasiTL !== '') ? r.evaluasiTL : (r.statusTL || '');
        bodyRows.push({
            rowAnchor: 'modul-rtl-row-' + i,
            cells: [
                { text: String(i + 1), className: 'cell-center' },
                { text: r.masalah || '' },
                { text: r.akarMasalah || '' },
                { text: r.rtl || '' },
                { text: r.realisasiTL || '-' },
                { text: r.pj || '' },
                { text: r.targetWaktu || '', className: 'cell-center' },
                { text: evalTxt }
            ]
        });
    }

    return {
        isTable: true,
        anchorId: 'modul-rtl',
        orientation: orient,
        tableTitle: (rm.judul || '').trim(),
        cols: cols,
        rows: bodyRows
    };
}

function buildFotoAppendixBlocks(lap) {
    var fm = lap.fotoModule;
    if (!fm || !fm.enabled) return [];
    var orient = normalizeOrientation(fm.orientation, false);
    var colsCount = (fm.cols === '1') ? 1 : 2;
    var items = fm.items || [];
    var titleText = (fm.judul || 'DOKUMENTASI FOTO KEGIATAN').trim().toUpperCase();

    var blocks = [{
        anchorId: 'modul-foto',
        orientation: orient,
        pageBreakBefore: true,
        keepWithNext: true,
        html: '<div class="book-lamp-header">LAMPIRAN DOKUMENTASI FOTO<br>' + escapeHtml(titleText) + '</div>'
    }];

    if (items.length === 0) {
        blocks.push({
            orientation: orient,
            keepWithNext: false,
            html: '<p class="doc-para" style="font-style:italic; border:0.8pt dashed #666; padding:6mm; text-align:center;">Belum ada foto kegiatan yang diunggah. Gunakan tombol <strong>"Pilih / Tambah Foto Kegiatan"</strong> pada sidebar Pengaturan Lampiran untuk menampilkan foto otomatis di halaman ini.</p>'
        });
        return blocks;
    }

    for (var i = 0; i < items.length; i += colsCount) {
        var rowHtml = '<div class="doc-foto-row cols-' + colsCount + '">';
        for (var c = 0; c < colsCount; c++) {
            var idx = i + c;
            if (idx >= items.length) {
                rowHtml += '<div></div>';
                continue;
            }
            var it = items[idx];
            var metaParts = [];
            if ((it.tanggal || '').trim()) metaParts.push(it.tanggal.trim());
            if ((it.lokasi || '').trim()) metaParts.push(it.lokasi.trim());
            var metaLine = metaParts.join(' • ');

            var imgTag = it.dataUrl
                ? '<img src="' + it.dataUrl + '" alt="Foto ' + (idx + 1) + '" class="doc-foto-img">'
                : '<span style="font-size:8.5pt; color:#666;">[Foto belum dimuat — unggah ulang]</span>';

            rowHtml +=
                '<div class="doc-foto-card">' +
                    '<div class="doc-foto-img-box">' + imgTag + '</div>' +
                    '<div class="doc-foto-caption">Gambar ' + (idx + 1) + '. ' + escapeHtml(it.caption || 'Dokumentasi Kegiatan') + '</div>' +
                    (metaLine ? '<div class="doc-foto-meta">' + escapeHtml(metaLine) + '</div>' : '') +
                '</div>';
        }
        rowHtml += '</div>';

        blocks.push({
            orientation: orient,
            keepWithNext: false,
            html: rowHtml
        });
    }

    return blocks;
}

// ==========================================================================
// PEMBANGUN BLOK NASKAH UTAMA 8 BAB & RENDER PREVIEW
// ==========================================================================

function buildLapBodyBlocks(lap, idData) {
    var blocks = [];
    var nomor = (lap.nomorLengkap || '').trim() || assembleNomor(lap.kodeDepan, lap.noUrut, lap.kodeUnit, lap.tahun);
    var hStyle = lap.headingStyle || 'bab';

    // 1. Kop Surat Resmi di Awal Naskah
    if (lap.showKop) {
        var addrHtml = '';
        if (idData.alamat1) addrHtml += '<div class="ka-kop-addr">' + escapeHtml(idData.alamat1) + '</div>';
        if (idData.alamat2) addrHtml += '<div class="ka-kop-addr">' + escapeHtml(idData.alamat2) + '</div>';

        blocks.push({
            anchorId: 'kop-naskah',
            orientation: 'portrait',
            keepWithNext: true,
            html: '<div>' +
                '<div class="ka-kop-wrap">' +
                    logoImgHtml('ka-kop-logo', idData.logoSrc) +
                    '<div class="ka-kop-text">' +
                        '<div class="ka-kop-pemda">' + escapeHtml(idData.pemda) + '</div>' +
                        '<div class="ka-kop-dinas">' + escapeHtml(idData.dinas) + '</div>' +
                        '<div class="ka-kop-pusk">' + escapeHtml(idData.puskesmas) + '</div>' +
                        addrHtml +
                    '</div>' +
                '</div>' +
                '<div class="ka-kop-double-line"></div>' +
            '</div>'
        });
    }

    // 2. Judul Naskah Utama & Strip Identitas
    if (lap.showKop || !lap.showCover) {
        var subHtml = (lap.subjudul || '').trim()
            ? '<div class="ka-header-sub">' + escapeHtml(lap.subjudul.trim()) + '</div>'
            : '';

        blocks.push({
            anchorId: lap.showKop ? '' : 'kop-naskah',
            orientation: 'portrait',
            keepWithNext: true,
            html: '<div class="ka-header-title-block">' +
                '<div class="ka-header-kind">' + escapeHtml(lap.docKind) + '</div>' +
                '<div class="ka-header-title">' + escapeHtml((lap.judul || '').trim().toUpperCase()) + '</div>' +
                subHtml +
                '<div class="ka-header-nomor">Nomor : ' + escapeHtml(nomor) + '</div>' +
            '</div>'
        });

        blocks.push({
            orientation: 'portrait',
            keepWithNext: !!(lap.showChecklistEP || lap.showRingkasan),
            html: '<table class="ka-meta-strip">' +
                '<tr>' +
                    '<td style="width:52%;"><strong>Klaster / Unit:</strong> ' + escapeHtml(lap.klaster || '-') + '</td>' +
                    '<td style="width:48%;"><strong>Periode / Waktu:</strong> ' + escapeHtml(lap.periodePelaksanaan || '-') + '</td>' +
                '</tr>' +
                '<tr>' +
                    '<td><strong>Lokasi:</strong> ' + escapeHtml(lap.lokasi || '-') + '</td>' +
                    '<td><strong>Sumber Dana:</strong> ' + escapeHtml(lap.sumberDana || '-') + '</td>' +
                '</tr>' +
            '</table>'
        });
    }

    // 3. Kartu Pemetaan Standar Akreditasi & Verifikasi Bukti (Kode D)
    if (lap.showChecklistEP) {
        blocks.push(buildEpMappingCardBlock(lap));
    }

    // 4. Ringkasan Eksekutif Pelaksanaan & Evaluasi PDCA/PDSA
    if (lap.showRingkasan) {
        blocks.push({
            anchorId: 'ringkasan-pdca',
            orientation: 'portrait',
            keepWithNext: true,
            html: '<div class="ka-exec-header">RINGKASAN EKSEKUTIF PELAKSANAAN &amp; EVALUASI (PDCA/PDSA)</div>'
        });
        blocks.push(buildRingkasanPDCABlock(lap));
    }

    // 5. Seluruh 8 Bab Utama & Sub-Bab
    var sections = lap.sections || [];
    var capaianInserted = false;
    var eval4DInserted = false;
    var evalLpLsInserted = false;
    var smartToolInserted = false;
    var biayaInserted = false;
    var rtlInserted = false;

    for (var i = 0; i < sections.length; i++) {
        var sec = sections[i];
        var hasCapaianSlot = (sec.role === 'capaian' && lap.capaianModule && lap.capaianModule.enabled);
        var hasEval4DSlot = (sec.role === 'eval4d' && ((lap.eval4DModule && lap.eval4DModule.enabled) || (lap.evalLpLsModule && lap.evalLpLsModule.enabled)));
        var hasSmartToolSlot = (sec.role === 'smarttool' && lap.smartToolModule && lap.smartToolModule.enabled && lap.smartToolModule.cols && lap.smartToolModule.cols.length > 0);
        var hasBiayaSlot = (sec.role === 'biaya' && lap.biayaModule && lap.biayaModule.enabled);
        var hasRtlSlot = (sec.role === 'rtl' && lap.rtlModule && lap.rtlModule.enabled);

        var secOrient = normalizeOrientation(sec.orientation, false);
        if (hasCapaianSlot) secOrient = normalizeOrientation(lap.capaianModule.orientation, false);
        else if (hasEval4DSlot) secOrient = normalizeOrientation((lap.eval4DModule && lap.eval4DModule.orientation) || 'landscape', false);
        else if (hasSmartToolSlot) secOrient = normalizeOrientation(lap.smartToolModule.orientation, false);
        else if (hasBiayaSlot) secOrient = normalizeOrientation(lap.biayaModule.orientation, false);
        else if (hasRtlSlot) secOrient = normalizeOrientation(lap.rtlModule.orientation, false);

        var prefix = formatSectionPrefix(i, hStyle);
        var isBabStyle = (hStyle === 'bab');
        var secHeaderHtml = isBabStyle
            ? ('<div class="ka-sec-header is-bab-style">' + escapeHtml(prefix) + '<br>' + escapeHtml((sec.judul || '').trim().toUpperCase()) + '</div>')
            : ('<div class="ka-sec-header">' + escapeHtml(prefix) + ' ' + escapeHtml((sec.judul || '').trim().toUpperCase()) + '</div>');

        var forceBreakForFirstSec = (i === 0 && !!(lap.showRingkasan || lap.showChecklistEP));

        blocks.push({
            anchorId: 'sec-' + i,
            orientation: secOrient,
            pageBreakBefore: forceBreakForFirstSec || (i > 0 && !!lap.babNewPage),
            keepWithNext: true,
            html: secHeaderHtml
        });

        var introBlocks = parseRichTextToBlocks(sec.intro, true, secOrient);
        var secHasDirectTable = ((sec.tables && sec.tables.length > 0) || hasCapaianSlot || hasEval4DSlot || hasSmartToolSlot || hasBiayaSlot || hasRtlSlot);

        if (secHasDirectTable && introBlocks.length > 0 && introBlocks.length <= 2 && !introBlocks[introBlocks.length - 1].isTable) {
            for (var ibk = 0; ibk < introBlocks.length; ibk++) introBlocks[ibk].keepWithNext = true;
        }
        for (var ib = 0; ib < introBlocks.length; ib++) blocks.push(introBlocks[ib]);

        appendDynamicTablesAsBlocks(blocks, sec.tables || [], secOrient, 'sec-tbl-' + i);

        var subs = sec.subs || [];
        for (var s = 0; s < subs.length; s++) {
            var sub = subs[s];
            var subRawOrient = normalizeOrientation(sub.orientation, true);
            var subOrient = (subRawOrient === 'inherit') ? secOrient : subRawOrient;
            var subPrefix = formatSubPrefix(s, hStyle);

            blocks.push({
                anchorId: 'sub-' + i + '-' + s,
                orientation: subOrient,
                keepWithNext: true,
                html: '<div class="ka-sub-header">' + escapeHtml(subPrefix) + ' ' + escapeHtml((sub.judul || '').trim()) + '</div>'
            });

            var subBlocks = parseRichTextToBlocks(sub.isi, true, subOrient);
            var subHasTable = (sub.tables && sub.tables.length > 0);
            if (subHasTable && subBlocks.length > 0 && subBlocks.length <= 2 && !subBlocks[subBlocks.length - 1].isTable) {
                for (var sbk = 0; sbk < subBlocks.length; sbk++) subBlocks[sbk].keepWithNext = true;
            }
            for (var sb = 0; sb < subBlocks.length; sb++) blocks.push(subBlocks[sb]);

            appendDynamicTablesAsBlocks(blocks, sub.tables || [], subOrient, 'sub-tbl-' + i + '-' + s);
        }

        if (hasCapaianSlot) {
            var cBlk = buildCapaianTableBlock(lap, secOrient);
            if (cBlk) { blocks.push(cBlk); capaianInserted = true; }
        }

        if (hasEval4DSlot) {
            if (lap.eval4DModule && lap.eval4DModule.enabled) {
                blocks.push({
                    anchorId: 'sub-eval4d',
                    orientation: secOrient,
                    keepWithNext: true,
                    html: '<div class="ka-sub-header">A. Evaluasi Ketepatan Pelaksanaan (Metode, Sasaran, Waktu, Tempat &amp; Pelaksana) dan Usulan Perubahan</div>'
                });
                var e4Blk = buildEval4DTableBlock(lap, secOrient);
                if (e4Blk) { blocks.push(e4Blk); eval4DInserted = true; }
            }
            if (lap.evalLpLsModule && lap.evalLpLsModule.enabled) {
                blocks.push({
                    anchorId: 'sub-lpls',
                    orientation: secOrient,
                    keepWithNext: true,
                    html: '<div class="ka-sub-header">B. Evaluasi Keterlibatan, Dukungan, Hambatan, Masukan &amp; RTL Lintas Program dan Lintas Sektor</div>'
                });
                var lpBlk = buildEvalLpLsTableBlock(lap, secOrient);
                if (lpBlk) { blocks.push(lpBlk); evalLpLsInserted = true; }
            }
        }

        if (hasSmartToolSlot) {
            var stBlks = buildSmartToolBlocks(lap, secOrient);
            for (var stb = 0; stb < stBlks.length; stb++) blocks.push(stBlks[stb]);
            smartToolInserted = true;
        }

        if (hasBiayaSlot) {
            var bBlks = buildBiayaBlocks(lap, secOrient);
            for (var bb = 0; bb < bBlks.length; bb++) blocks.push(bBlks[bb]);
            biayaInserted = true;
        }

        if (hasRtlSlot) {
            var rBlk = buildRtlTableBlock(lap, secOrient);
            if (rBlk) { blocks.push(rBlk); rtlInserted = true; }
        }
    }

    // Fallback bila modul aktif tetapi tidak ada Bab yang memiliki role slot terkait
    if (lap.capaianModule && lap.capaianModule.enabled && !capaianInserted) {
        var cFb = buildCapaianTableBlock(lap);
        if (cFb) blocks.push(cFb);
    }
    if (lap.eval4DModule && lap.eval4DModule.enabled && !eval4DInserted) {
        var e4Fb = buildEval4DTableBlock(lap);
        if (e4Fb) blocks.push(e4Fb);
    }
    if (lap.evalLpLsModule && lap.evalLpLsModule.enabled && !evalLpLsInserted) {
        var lpFb = buildEvalLpLsTableBlock(lap);
        if (lpFb) blocks.push(lpFb);
    }
    if (lap.smartToolModule && lap.smartToolModule.enabled && !smartToolInserted) {
        var stFb = buildSmartToolBlocks(lap);
        for (var sfi = 0; sfi < stFb.length; sfi++) blocks.push(stFb[sfi]);
    }
    if (lap.biayaModule && lap.biayaModule.enabled && !biayaInserted) {
        var bFb = buildBiayaBlocks(lap);
        for (var bfi = 0; bfi < bFb.length; bfi++) blocks.push(bFb[bfi]);
    }
    if (lap.rtlModule && lap.rtlModule.enabled && !rtlInserted) {
        var rFb = buildRtlTableBlock(lap);
        if (rFb) blocks.push(rFb);
    }

    // 6. Blok Tanda Tangan Sejajar di Akhir Naskah
    if (lap.showTtdAkhir) {
        blocks.push({
            anchorId: 'ttd-akhir',
            orientation: 'portrait',
            keepWithNext: false,
            html: '<div class="ka-end-sig-wrap">' + buildSignatureGridHtml(lap, idData) + '</div>'
        });
    }

    // 7. Lampiran Dokumentasi Foto Kegiatan
    if (lap.fotoModule && lap.fotoModule.enabled) {
        var fotoBlks = buildFotoAppendixBlocks(lap);
        for (var fi = 0; fi < fotoBlks.length; fi++) blocks.push(fotoBlks[fi]);
    }

    // 8. Multi-Lampiran (Notulensi, Daftar Hadir, Umpan Balik, Hasil Smart Tool, dll.)
    var lamps = lap.lampirans || [];
    for (var li = 0; li < lamps.length; li++) {
        var lp = lamps[li];
        var lpOrient = normalizeOrientation(lp.orientation, false);
        var lampLbl = 'LAMPIRAN ' + getRoman(li);
        var lpTitleClean = (lp.judul || '').trim().toUpperCase();
        var lpHeaderHtml = lpTitleClean
            ? (lampLbl + '<br>' + escapeHtml(lpTitleClean))
            : lampLbl;

        blocks.push({
            anchorId: 'lamp-' + li,
            orientation: lpOrient,
            pageBreakBefore: true,
            keepWithNext: true,
            html: '<div class="book-lamp-header">' + lpHeaderHtml + '</div>'
        });

        var lIntro = parseRichTextToBlocks(lp.intro, false, lpOrient);
        var lpHasTable = (lp.tables && lp.tables.length > 0);
        if (lpHasTable && lIntro.length > 0 && lIntro.length <= 2 && !lIntro[lIntro.length - 1].isTable) {
            for (var lik = 0; lik < lIntro.length; lik++) lIntro[lik].keepWithNext = true;
        }
        for (var k = 0; k < lIntro.length; k++) blocks.push(lIntro[k]);

        appendDynamicTablesAsBlocks(blocks, lp.tables || [], lpOrient, 'lamp-tbl-' + li);

        var lOutro = parseRichTextToBlocks(lp.outro, false, lpOrient);
        for (var k2 = 0; k2 < lOutro.length; k2++) blocks.push(lOutro[k2]);
    }

    return blocks;
}

function renderLapPreview(container, lap, idData) {
    var nomor = (lap.nomorLengkap || '').trim() || assembleNomor(lap.kodeDepan, lap.noUrut, lap.kodeUnit, lap.tahun);
    var pageCount = 0;
    var frontEntries = [];
    var romanCounter = 1;

    if (lap.showCover) {
        container.appendChild(buildCoverPage(lap, idData));
        pageCount++;
    }

    if (lap.showPengesahan) {
        var pLabel = toSmallRoman(romanCounter++);
        container.appendChild(buildPengesahanPage(lap, idData, pLabel));
        frontEntries.push({ rowClass: 'toc-row-bab', titleHtml: 'LEMBAR PENGESAHAN LAPORAN', pageText: pLabel });
        pageCount++;
    }

    var tocStartRoman = romanCounter;
    if (lap.showDaftarIsi) {
        frontEntries.push({ rowClass: 'toc-row-bab', titleHtml: 'DAFTAR ISI', pageText: toSmallRoman(tocStartRoman) });
    }

    var judulFooter = escapeHtml(lap.shortKind + ' — ' + (lap.judul || '').trim().toUpperCase());
    var nomorSafe = escapeHtml(nomor);
    var bodyBlocks = buildLapBodyBlocks(lap, idData);

    var bodyResult = paginateFlowBlocks(container, bodyBlocks, function (idx, orient) {
        if (lap.showFooter) {
            return createDocPageShell({
                orientation: orient,
                isBookFooter: true,
                footerHtml:
                    '<span class="footer-doc-title">' + judulFooter + '</span>' +
                    '<span class="footer-doc-right">' +
                        '<span class="footer-doc-nomor">No. ' + nomorSafe + '</span>' +
                        '<span class="footer-page-num">' + (idx + 1) + '</span>' +
                    '</span>'
            });
        }
        return createDocPageShell({ orientation: orient });
    });

    pageCount += bodyResult.pages.length;

    if (lap.showDaftarIsi) {
        var allTocEntries = frontEntries.slice();
        var hStyle = lap.headingStyle || 'bab';

        if (lap.showChecklistEP) {
            allTocEntries.push({
                rowClass: 'toc-row-bab',
                titleHtml: 'PEMETAAN STANDAR AKREDITASI &amp; VERIFIKASI BUKTI (KODE D)',
                pageText: String(bodyResult.anchorPageMap['pemetaan-ep'] || 1)
            });
        }

        if (lap.showRingkasan) {
            allTocEntries.push({
                rowClass: 'toc-row-bab',
                titleHtml: 'RINGKASAN EKSEKUTIF PELAKSANAAN &amp; EVALUASI (PDCA/PDSA)',
                pageText: String(bodyResult.anchorPageMap['ringkasan-pdca'] || 1)
            });
        }

        var sections = lap.sections || [];
        for (var i = 0; i < sections.length; i++) {
            var sec = sections[i];
            var secPage = bodyResult.anchorPageMap['sec-' + i] || 1;
            allTocEntries.push({
                rowClass: 'toc-row-bab',
                titleHtml: escapeHtml(formatSectionPrefix(i, hStyle)) + ' &nbsp; ' + escapeHtml((sec.judul || '').trim().toUpperCase()),
                pageText: String(secPage)
            });

            var subs = sec.subs || [];
            for (var s = 0; s < subs.length; s++) {
                var subPage = bodyResult.anchorPageMap['sub-' + i + '-' + s] || secPage;
                allTocEntries.push({
                    rowClass: 'toc-row-sub',
                    titleHtml: escapeHtml(formatSubPrefix(s, hStyle)) + ' ' + escapeHtml((subs[s].judul || '').trim()),
                    pageText: String(subPage)
                });
            }

            // Entri Sub-Bab otomatis untuk Bab IV (4+1 Dimensi & LP/LS)
            if (sec.role === 'eval4d') {
                if (lap.eval4DModule && lap.eval4DModule.enabled) {
                    allTocEntries.push({
                        rowClass: 'toc-row-sub',
                        titleHtml: 'A. Evaluasi Ketepatan 4+1 Dimensi &amp; Usulan Perubahan',
                        pageText: String(bodyResult.anchorPageMap['sub-eval4d'] || secPage)
                    });
                }
                if (lap.evalLpLsModule && lap.evalLpLsModule.enabled) {
                    allTocEntries.push({
                        rowClass: 'toc-row-sub',
                        titleHtml: 'B. Evaluasi Keterlibatan Lintas Program &amp; Lintas Sektor',
                        pageText: String(bodyResult.anchorPageMap['sub-lpls'] || secPage)
                    });
                }
            }
        }

        if (lap.fotoModule && lap.fotoModule.enabled) {
            allTocEntries.push({
                rowClass: 'toc-row-bab',
                titleHtml: 'LAMPIRAN DOKUMENTASI FOTO &nbsp; ' + escapeHtml((lap.fotoModule.judul || '').trim().toUpperCase()),
                pageText: String(bodyResult.anchorPageMap['modul-foto'] || 1)
            });
        }

        var lamps = lap.lampirans || [];
        for (var li = 0; li < lamps.length; li++) {
            var lampLbl = 'LAMPIRAN ' + getRoman(li);
            var lpTitle = (lamps[li].judul || '').trim().toUpperCase();
            var lpPage = bodyResult.anchorPageMap['lamp-' + li] || 1;
            allTocEntries.push({
                rowClass: 'toc-row-bab',
                titleHtml: lampLbl + (lpTitle ? ' &nbsp; ' + escapeHtml(lpTitle) : ''),
                pageText: String(lpPage)
            });
        }

        var firstBodyPage = bodyResult.pages.length > 0 ? bodyResult.pages[0] : null;
        var tocPagesCount = insertPaginatedTOCPages(container, firstBodyPage, allTocEntries, tocStartRoman);
        pageCount += tocPagesCount;
    }

    return pageCount;
}

// ==========================================================================
// PEMBUNGKUS SLOT ZOOM (ANTI-TERPOTONG LANDSCAPE) & UPDATE BADGE
// ==========================================================================

function wrapPagesIntoZoomSlots(container) {
    var directPages = [];
    for (var i = 0; i < container.children.length; i++) {
        var child = container.children[i];
        if (child.classList && child.classList.contains('doc-page')) {
            directPages.push(child);
        }
    }
    for (var j = 0; j < directPages.length; j++) {
        var page = directPages[j];
        var slot = document.createElement('div');
        slot.className = 'preview-page-slot';
        container.insertBefore(slot, page);
        slot.appendChild(page);
    }
}

function applyPreviewZoom() {
    var vp = document.getElementById('previewViewport');
    var container = document.getElementById('previewAreaContainer');
    if (!vp || !container) return;

    var slots = container.querySelectorAll('.preview-page-slot');
    if (!slots.length) return;

    var vpStyle = window.getComputedStyle(vp);
    var padL = parseFloat(vpStyle.paddingLeft) || 0;
    var padR = parseFloat(vpStyle.paddingRight) || 0;
    var availW = Math.max(280, vp.clientWidth - padL - padR - 6);

    var maxNaturalW = 0;
    var pageDims = [];
    for (var i = 0; i < slots.length; i++) {
        var page = slots[i].querySelector('.doc-page');
        if (!page) continue;
        var natW = page.offsetWidth || 794;
        var natH = page.offsetHeight || 1123;
        if (natW > maxNaturalW) maxNaturalW = natW;
        pageDims.push({ slot: slots[i], page: page, w: natW, h: natH });
    }

    var scale = 1.0;
    if (currentPreviewZoom === 'fit') {
        scale = maxNaturalW > 0 ? Math.max(0.35, Math.min(1.25, availW / maxNaturalW)) : 1.0;
    } else if (ZOOM_MODES[currentPreviewZoom] && ZOOM_MODES[currentPreviewZoom].scale) {
        scale = ZOOM_MODES[currentPreviewZoom].scale;
    }
    effectiveZoomScale = scale;

    for (var j = 0; j < pageDims.length; j++) {
        var item = pageDims[j];
        item.slot.style.width = Math.ceil(item.w * scale) + 'px';
        item.slot.style.height = Math.ceil(item.h * scale) + 'px';
        item.page.style.transform = (Math.abs(scale - 1.0) < 0.001) ? '' : ('scale(' + scale + ')');
    }
}

function updateSummaryBadge() {
    var container = document.getElementById('previewAreaContainer');
    var badgeEl = document.getElementById('pageSummaryBadge');
    if (!container || !badgeEl) return;

    var lap = getActiveLap();
    var landCount = container.querySelectorAll('.doc-page.is-landscape').length;
    var fontInfo = (FONT_FAMILIES[currentFontFamily] || FONT_FAMILIES.arial).label + ' ' + currentFontSize + 'pt';
    var landInfo = landCount > 0 ? (' &bull; ' + landCount + ' Land.') : '';
    var spInfo = 'Spasi ' + (LINE_SPACINGS[currentLineSpacing] ? LINE_SPACINGS[currentLineSpacing].label : '1,15');
    var zoomPct = Math.round((effectiveZoomScale || 1) * 100);
    var zoomInfo = currentPreviewZoom === 'fit' ? ('Fit ' + zoomPct + '%') : (zoomPct + '%');

    badgeEl.innerHTML = '<i class="fa-solid fa-layer-group"></i> ' + totalRenderedPages +
        ' Hal. (' + lap.shortKind + ' &bull; ' + PAPER_SIZES[currentPaperSize].label + landInfo + ' &bull; ' + fontInfo + ' &bull; ' + spInfo + ' &bull; ' + zoomInfo + ')';
}

// ==========================================================================
// SINKRONISASI FOKUS & SOROTAN OTOMATIS SIDEBAR KE HALAMAN PREVIEW
// ==========================================================================

function resolvePreviewAnchorElement(targetId) {
    var container = document.getElementById('previewAreaContainer');
    if (!container || !targetId) return null;

    var candidates = [targetId];

    if (targetId === 'kop-cover') candidates.push('cover-page', 'kop-naskah', 'sec-0');
    else if (targetId === 'cover-page') candidates.push('kop-cover', 'kop-naskah', 'sec-0');
    else if (targetId === 'kop-naskah') candidates.push('pemetaan-ep', 'ringkasan-pdca', 'sec-0', 'kop-cover');
    else if (targetId === 'pengesahan') candidates.push('ttd-akhir', 'kop-naskah', 'kop-cover');
    else if (targetId === 'ttd-akhir') candidates.push('pengesahan', 'sec-0');
    else if (targetId === 'daftar-isi') candidates.push('pemetaan-ep', 'ringkasan-pdca', 'sec-0');
    else if (targetId === 'pemetaan-ep') candidates.push('ringkasan-pdca', 'kop-naskah', 'sec-0');
    else if (targetId === 'ringkasan-pdca') candidates.push('pemetaan-ep', 'kop-naskah', 'sec-0');
    else if (targetId.indexOf('modul-capaian-row-') === 0) candidates.push('modul-capaian');
    else if (targetId.indexOf('modul-eval4d-row-') === 0) candidates.push('modul-eval4d', 'sub-eval4d');
    else if (targetId.indexOf('modul-lpls-row-') === 0) candidates.push('modul-lpls', 'sub-lpls');
    else if (targetId.indexOf('modul-biaya-row-') === 0) candidates.push('modul-biaya');
    else if (targetId.indexOf('modul-rtl-row-') === 0) candidates.push('modul-rtl');
    else if (targetId.indexOf('sec-tbl-') === 0) {
        var sParts = targetId.split('-');
        if (sParts.length >= 3) candidates.push('sec-' + sParts[2]);
    } else if (targetId.indexOf('sub-tbl-') === 0) {
        var sbParts = targetId.split('-');
        if (sbParts.length >= 4) candidates.push('sub-' + sbParts[2] + '-' + sbParts[3], 'sec-' + sbParts[2]);
    } else if (targetId.indexOf('sub-') === 0) {
        var subParts = targetId.split('-');
        if (subParts.length >= 2) candidates.push('sec-' + subParts[1]);
    } else if (targetId.indexOf('lamp-tbl-') === 0) {
        var lParts = targetId.split('-');
        if (lParts.length >= 3) candidates.push('lamp-' + lParts[2]);
    }

    for (var i = 0; i < candidates.length; i++) {
        var found = container.querySelector('[data-anchor="' + candidates[i] + '"]');
        if (found) return found;
    }
    return null;
}

function clearPreviewHighlights() {
    var container = document.getElementById('previewAreaContainer');
    if (!container) return;
    var activePages = container.querySelectorAll('.doc-page.preview-page-active');
    for (var i = 0; i < activePages.length; i++) activePages[i].classList.remove('preview-page-active');
    var highlighted = container.querySelectorAll('.preview-focus-highlight');
    for (var j = 0; j < highlighted.length; j++) highlighted[j].classList.remove('preview-focus-highlight');
}

function scrollToPreviewTarget(targetId, forceScroll) {
    if (!targetId) return;
    var vp = document.getElementById('previewViewport');
    var el = resolvePreviewAnchorElement(targetId);
    if (!vp || !el) return;

    clearPreviewHighlights();
    var pageEl = el.classList.contains('doc-page') ? el : el.closest('.doc-page');
    if (pageEl) pageEl.classList.add('preview-page-active');

    var hlEl = el.classList.contains('doc-page') ? null : el;
    if (hlEl) {
        hlEl.classList.add('preview-focus-highlight');
        clearTimeout(lastHighlightTimer);
        lastHighlightTimer = setTimeout(function () {
            if (hlEl) hlEl.classList.remove('preview-focus-highlight');
        }, 2200);
    }

    var vpRect = vp.getBoundingClientRect();
    var elRect = el.getBoundingClientRect();

    var isVertVisible = (elRect.top >= vpRect.top + 16) && (elRect.bottom <= vpRect.bottom - 16);
    var isHorizVisible = (elRect.left >= vpRect.left + 8) && (elRect.right <= vpRect.right - 8);

    if (forceScroll || !isVertVisible || !isHorizVisible) {
        var desiredTop = vp.scrollTop + (elRect.top - vpRect.top) - Math.max(24, Math.min(120, vpRect.height * 0.2));
        var desiredLeft = vp.scrollLeft;

        if (pageEl) {
            var pRect = pageEl.getBoundingClientRect();
            if (pRect.width <= vpRect.width - 24) {
                desiredLeft = 0;
            } else if (!isHorizVisible) {
                desiredLeft = Math.max(0, vp.scrollLeft + (elRect.left - vpRect.left) - 24);
            }
        }

        vp.scrollTo({
            top: Math.max(0, Math.round(desiredTop)),
            left: Math.max(0, Math.round(desiredLeft)),
            behavior: forceScroll ? 'smooth' : 'auto'
        });
    }
}

function initSidebarFocusTracking() {
    var sidebar = document.getElementById('editorSidebar');
    if (!sidebar) return;

    function handleSidebarInteraction(evt) {
        var node = evt.target && evt.target.closest ? evt.target.closest('[data-focus-target]') : null;
        if (!node) return;
        var targetId = node.getAttribute('data-focus-target');
        if (!targetId) return;
        lastFocusedTarget = targetId;
        scrollToPreviewTarget(targetId, true);
    }

    sidebar.addEventListener('focusin', handleSidebarInteraction);
    sidebar.addEventListener('change', handleSidebarInteraction);
}

// ==========================================================================
// RENDER UTAMA PREVIEW
// ==========================================================================

function updatePreview(focusTarget) {
    var vp = document.getElementById('previewViewport');
    var container = document.getElementById('previewAreaContainer');
    if (!container) return;

    var prevScrollTop = vp ? vp.scrollTop : 0;
    var prevScrollLeft = vp ? vp.scrollLeft : 0;

    if (focusTarget) lastFocusedTarget = focusTarget;

    container.innerHTML = '';
    var idData = getIdentityData();
    var lap = getActiveLap();

    totalRenderedPages = renderLapPreview(container, lap, idData);
    wrapPagesIntoZoomSlots(container);
    applyPreviewZoom();
    updateSummaryBadge();

    if (focusTarget) {
        scrollToPreviewTarget(focusTarget, false);
    } else if (vp) {
        vp.scrollTop = prevScrollTop;
        vp.scrollLeft = prevScrollLeft;
    }
}
