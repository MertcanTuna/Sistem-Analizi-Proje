'use strict';

/**
 * Sıfır bağımlılıklı, yerel OpenXML (.xlsx) Excel çalışma kitabı üreticisi.
 * Microsoft Excel, LibreOffice Calc ve Google Sheets ile tam uyumludur (uyarı vermez).
 */

const zlib = require('zlib');

// ==========================================
// 1. CRC32 & ZIP ARŞİVLEYİCİ (PURE NODE.JS)
// ==========================================
const CRC_TABLE = (() => {
    const table = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
        let c = n;
        for (let k = 0; k < 8; k++) {
            c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
        }
        table[n] = c >>> 0;
    }
    return table;
})();

function crc32(buf) {
    let c = 0xFFFFFFFF;
    for (let i = 0; i < buf.length; i++) {
        c = CRC_TABLE[(c ^ buf[i]) & 0xFF] ^ (c >>> 8);
    }
    return (c ^ 0xFFFFFFFF) >>> 0;
}

function getDosDateTime(date = new Date()) {
    const year = Math.max(1980, date.getFullYear());
    const dosTime = ((date.getHours() & 0x1F) << 11) | ((date.getMinutes() & 0x3F) << 5) | ((date.getSeconds() >> 1) & 0x1F);
    const dosDate = (((year - 1980) & 0x7F) << 9) | (((date.getMonth() + 1) & 0x0F) << 5) | (date.getDate() & 0x1F);
    return { dosTime, dosDate };
}

function createZipBuffer(files) {
    const localParts = [];
    const centralParts = [];
    let offset = 0;
    const { dosTime, dosDate } = getDosDateTime();

    for (const file of files) {
        const nameBuf = Buffer.from(file.name, 'utf8');
        const rawBuf = Buffer.isBuffer(file.data) ? file.data : Buffer.from(String(file.data), 'utf8');
        const crc = crc32(rawBuf);
        const compBuf = zlib.deflateRawSync(rawBuf, { level: 6 });

        const localHeader = Buffer.alloc(30);
        localHeader.writeUInt32LE(0x04034B50, 0); // Local file header signature
        localHeader.writeUInt16LE(20, 4);         // Version needed (2.0)
        localHeader.writeUInt16LE(0x0800, 6);     // UTF-8 filename flag
        localHeader.writeUInt16LE(8, 8);          // Compression method: Deflate
        localHeader.writeUInt16LE(dosTime, 10);
        localHeader.writeUInt16LE(dosDate, 12);
        localHeader.writeUInt32LE(crc, 14);
        localHeader.writeUInt32LE(compBuf.length, 18);
        localHeader.writeUInt32LE(rawBuf.length, 22);
        localHeader.writeUInt16LE(nameBuf.length, 26);
        localHeader.writeUInt16LE(0, 28);

        localParts.push(localHeader, nameBuf, compBuf);

        const centralHeader = Buffer.alloc(46);
        centralHeader.writeUInt32LE(0x02014B50, 0); // Central directory file header signature
        centralHeader.writeUInt16LE(20, 4);         // Version made by
        centralHeader.writeUInt16LE(20, 6);         // Version needed
        centralHeader.writeUInt16LE(0x0800, 8);     // UTF-8 filename flag
        centralHeader.writeUInt16LE(8, 10);         // Deflate
        centralHeader.writeUInt16LE(dosTime, 12);
        centralHeader.writeUInt16LE(dosDate, 14);
        centralHeader.writeUInt32LE(crc, 16);
        centralHeader.writeUInt32LE(compBuf.length, 20);
        centralHeader.writeUInt32LE(rawBuf.length, 24);
        centralHeader.writeUInt16LE(nameBuf.length, 28);
        centralHeader.writeUInt16LE(0, 30);
        centralHeader.writeUInt16LE(0, 32);
        centralHeader.writeUInt16LE(0, 34);
        centralHeader.writeUInt16LE(0, 36);
        centralHeader.writeUInt32LE(0, 38);
        centralHeader.writeUInt32LE(offset, 42);

        centralParts.push(centralHeader, nameBuf);
        offset += localHeader.length + nameBuf.length + compBuf.length;
    }

    const centralBuf = Buffer.concat(centralParts);
    const eocd = Buffer.alloc(22);
    eocd.writeUInt32LE(0x06054B50, 0); // End of central directory signature
    eocd.writeUInt16LE(0, 4);
    eocd.writeUInt16LE(0, 6);
    eocd.writeUInt16LE(files.length, 8);
    eocd.writeUInt16LE(files.length, 10);
    eocd.writeUInt32LE(centralBuf.length, 12);
    eocd.writeUInt32LE(offset, 16);
    eocd.writeUInt16LE(0, 20);

    return Buffer.concat([...localParts, centralBuf, eocd]);
}

// ==========================================
// 2. OPENXML YARDIMCILARI VE STİL TABLOSU
// ==========================================
function escapeXml(val) {
    return String(val == null ? '' : val)
        .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&apos;');
}

function colLetter(colIdxZeroBased) {
    let n = colIdxZeroBased + 1;
    let s = '';
    while (n > 0) {
        const rem = (n - 1) % 26;
        s = String.fromCharCode(65 + rem) + s;
        n = Math.floor((n - 1) / 26);
    }
    return s;
}

function sanitizeSheetName(name, idx) {
    const clean = String(name || `Sayfa ${idx + 1}`)
        .replace(/[:\\/?*[\]]/g, ' ')
        .trim()
        .slice(0, 31);
    return clean || `Sayfa ${idx + 1}`;
}

/**
 * Stil İndeksleri (cellXfs):
 *  0: Varsayılan metin (sol hizalı, ince kenarlık)
 *  1: Başlık Bandı (Lacivert #0B1E3F zemin, beyaz kalın 13pt)
 *  2: Alt Başlık Bandı (Açık gri #F1F5F9 zemin, koyu gri 10pt)
 *  3: Tablo Sütun Başlığı (Koyu Mavi #1E3A8A zemin, beyaz kalın 10pt, ortalı)
 *  4: Normal Hücre - Sol Hizalı (sarılı metin, ince kenarlık)
 *  5: Normal Hücre - Ortalı (ince kenarlık)
 *  6: Sayısal / Miktar Hücresi - Kalın Ortalı (#0F172A)
 *  7: Durum: Yeşil / Tamamlandı (#D1FAE5 zemin, #065F46 kalın)
 *  8: Durum: İndigo / Tedarik İstendi (#E0E7FF zemin, #3730A3 kalın)
 *  9: Durum: Kehribar / Bekliyor & Kısmi (#FEF3C7 zemin, #92400E kalın)
 * 10: Durum: Kırmızı / Red & İptal & Uyuşmazlık (#FFE4E6 zemin, #9F1239 kalın)
 * 11: Durum: Mavi / Onaylandı Sevk Bekliyor (#DBEAFE zemin, #1E40AF kalın)
 * 12: Durum: Turkuaz / Stok Girişi Yapıldı (#CCFBF1 zemin, #115E59 kalın)
 * 13: Bölüm Başlığı (Koyu Gri #334155 zemin, beyaz kalın 10pt)
 * 14: Boş Hücre (kenarlıksız)
 */
const STYLES = {
    DEFAULT: 0,
    BANNER_TITLE: 1,
    BANNER_SUB: 2,
    TABLE_HEADER: 3,
    TEXT_WRAP: 4,
    CENTER: 5,
    NUMBER_BOLD: 6,
    STATUS_GREEN: 7,
    STATUS_INDIGO: 8,
    STATUS_AMBER: 9,
    STATUS_ROSE: 10,
    STATUS_BLUE: 11,
    STATUS_TEAL: 12,
    SECTION_HEADER: 13,
    BLANK: 14
};

function buildStylesXml() {
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <numFmts count="1">
    <numFmt numFmtId="164" formatCode="#,##0"/>
  </numFmts>
  <fonts count="11">
    <font><sz val="10"/><color rgb="FF1E293B"/><name val="Calibri"/></font>
    <font><b/><sz val="13"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
    <font><b/><sz val="10"/><color rgb="FF334155"/><name val="Calibri"/></font>
    <font><b/><sz val="10"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
    <font><b/><sz val="10"/><color rgb="FF0F172A"/><name val="Calibri"/></font>
    <font><b/><sz val="9.5"/><color rgb="FF065F46"/><name val="Calibri"/></font>
    <font><b/><sz val="9.5"/><color rgb="FF3730A3"/><name val="Calibri"/></font>
    <font><b/><sz val="9.5"/><color rgb="FF92400E"/><name val="Calibri"/></font>
    <font><b/><sz val="9.5"/><color rgb="FF9F1239"/><name val="Calibri"/></font>
    <font><b/><sz val="9.5"/><color rgb="FF1E40AF"/><name val="Calibri"/></font>
    <font><b/><sz val="9.5"/><color rgb="FF115E59"/><name val="Calibri"/></font>
  </fonts>
  <fills count="12">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF0B1E3F"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFF1F5F9"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF1E3A8A"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFD1FAE5"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFE0E7FF"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFFEF3C7"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFFFE4E6"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFDBEAFE"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFCCFBF1"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF334155"/><bgColor indexed="64"/></patternFill></fill>
  </fills>
  <borders count="3">
    <border><left/><right/><top/><bottom/><diagonal/></border>
    <border>
      <left style="thin"><color rgb="FFCBD5E1"/></left>
      <right style="thin"><color rgb="FFCBD5E1"/></right>
      <top style="thin"><color rgb="FFCBD5E1"/></top>
      <bottom style="thin"><color rgb="FFCBD5E1"/></bottom>
      <diagonal/>
    </border>
    <border>
      <left style="thin"><color rgb="FF1E3A8A"/></left>
      <right style="thin"><color rgb="FF1E3A8A"/></right>
      <top style="thin"><color rgb="FF1E3A8A"/></top>
      <bottom style="medium"><color rgb="FF0B1E3F"/></bottom>
      <diagonal/>
    </border>
  </borders>
  <cellStyleXfs count="1">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>
  </cellStyleXfs>
  <cellXfs count="15">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>
    <xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment horizontal="left" vertical="center" indent="1"/></xf>
    <xf numFmtId="0" fontId="2" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center" indent="1"/></xf>
    <xf numFmtId="0" fontId="3" fillId="4" borderId="2" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="164" fontId="4" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="5" fillId="5" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="6" fillId="6" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="7" fillId="7" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="8" fillId="8" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="9" fillId="9" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="10" fillId="10" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="3" fillId="11" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center" indent="1"/></xf>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
  </cellXfs>
  <cellStyles count="1">
    <cellStyle name="Normal" xfId="0" builtinId="0"/>
  </cellStyles>
</styleSheet>`;
}

function buildWorksheetXml(sheet) {
    const colWidths = Array.isArray(sheet.columns) ? sheet.columns : [];
    const rows = Array.isArray(sheet.rows) ? sheet.rows : [];
    const merges = Array.isArray(sheet.merges) ? sheet.merges : [];

    let sheetViewsXml = '<sheetViews><sheetView workbookViewId="0"/></sheetViews>';
    if (sheet.freezeRow && sheet.freezeRow > 0) {
        const topLeft = `A${sheet.freezeRow + 1}`;
        sheetViewsXml = `<sheetViews><sheetView workbookViewId="0"><pane ySplit="${sheet.freezeRow}" topLeftCell="${topLeft}" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="${topLeft}" sqref="${topLeft}"/></sheetView></sheetViews>`;
    }

    const colsXml = colWidths.length > 0
        ? '<cols>' + colWidths.map((w, idx) => `<col min="${idx + 1}" max="${idx + 1}" width="${Number(w) || 14}" customWidth="1"/>`).join('') + '</cols>'
        : '';

    const rowsXml = rows.map((rowObj, rIdx) => {
        const rowNum = rIdx + 1;
        const cells = Array.isArray(rowObj) ? rowObj : (rowObj && rowObj.cells ? rowObj.cells : []);
        const heightAttr = rowObj && rowObj.height ? ` ht="${Number(rowObj.height)}" customHeight="1"` : '';
        const cellsXml = cells.map((cell, cIdx) => {
            if (cell == null) return '';
            const ref = `${colLetter(cIdx)}${rowNum}`;
            const isObj = typeof cell === 'object' && cell !== null;
            const rawVal = isObj ? cell.v : cell;
            const styleIdx = isObj && cell.s != null ? cell.s : STYLES.DEFAULT;
            const explicitType = isObj ? cell.t : null;

            if (rawVal === '' || rawVal == null) {
                return `<c r="${ref}" s="${styleIdx}"/>`;
            }
            if ((explicitType === 'n' || typeof rawVal === 'number') && Number.isFinite(Number(rawVal))) {
                return `<c r="${ref}" s="${styleIdx}" t="n"><v>${Number(rawVal)}</v></c>`;
            }
            return `<c r="${ref}" s="${styleIdx}" t="inlineStr"><is><t xml:space="preserve">${escapeXml(rawVal)}</t></is></c>`;
        }).join('');
        return `<row r="${rowNum}"${heightAttr}>${cellsXml}</row>`;
    }).join('');

    const autoFilterXml = sheet.autoFilterRef
        ? `<autoFilter ref="${escapeXml(sheet.autoFilterRef)}"/>`
        : '';

    const mergeCellsXml = merges.length > 0
        ? `<mergeCells count="${merges.length}">` + merges.map(m => `<mergeCell ref="${escapeXml(m)}"/>`).join('') + '</mergeCells>'
        : '';

    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  ${sheetViewsXml}
  <sheetFormatPr defaultRowHeight="21"/>
  ${colsXml}
  <sheetData>${rowsXml}</sheetData>
  ${autoFilterXml}
  ${mergeCellsXml}
</worksheet>`;
}

function buildXlsxBuffer(sheets) {
    const validSheets = (Array.isArray(sheets) && sheets.length > 0 ? sheets : [{ name: 'Rapor', rows: [] }])
        .map((s, idx) => ({ ...s, safeName: sanitizeSheetName(s.name, idx) }));

    const files = [];

    const sheetOverrides = validSheets
        .map((_, idx) => `<Override PartName="/xl/worksheets/sheet${idx + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`)
        .join('');

    files.push({
        name: '[Content_Types].xml',
        data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
  ${sheetOverrides}
</Types>`
    });

    files.push({
        name: '_rels/.rels',
        data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`
    });

    const workbookSheetsXml = validSheets
        .map((s, idx) => `<sheet name="${escapeXml(s.safeName)}" sheetId="${idx + 1}" r:id="rId${idx + 1}"/>`)
        .join('');

    files.push({
        name: 'xl/workbook.xml',
        data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>${workbookSheetsXml}</sheets>
</workbook>`
    });

    const workbookRelsXml = validSheets
        .map((_, idx) => `<Relationship Id="rId${idx + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${idx + 1}.xml"/>`)
        .join('') +
        `<Relationship Id="rId${validSheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>`;

    files.push({
        name: 'xl/_rels/workbook.xml.rels',
        data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  ${workbookRelsXml}
</Relationships>`
    });

    files.push({
        name: 'xl/styles.xml',
        data: buildStylesXml()
    });

    validSheets.forEach((s, idx) => {
        files.push({
            name: `xl/worksheets/sheet${idx + 1}.xml`,
            data: buildWorksheetXml(s)
        });
    });

    return createZipBuffer(files);
}

module.exports = {
    STYLES,
    colLetter,
    buildXlsxBuffer
};
