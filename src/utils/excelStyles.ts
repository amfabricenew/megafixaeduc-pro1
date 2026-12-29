import * as XLSX from 'xlsx';
import JSZip from 'jszip';

/**
 * Post-processes an OpenXML .xlsx archive to genuinely bold the header row(s)
 * in Excel, LibreOffice, Google Sheets, and Apple Numbers.
 *
 * (SheetJS community edition strips cell `.s` style objects during write, so we
 * inject a real bold black <font> and <xf> into `xl/styles.xml` and assign that
 * style index to every cell inside the target header rows across all worksheets.)
 */
export async function applyBoldHeadersToXlsxBuffer(
  input: ArrayBuffer | Uint8Array | Buffer,
  headerRows: number[] = [1]
): Promise<Uint8Array> {
  const zip = await JSZip.loadAsync(input);
  const stylesFile = zip.file('xl/styles.xml');
  if (!stylesFile) {
    return input instanceof Uint8Array ? input : new Uint8Array(input);
  }

  let stylesXml = await stylesFile.async('string');

  // 1. Append a bold, pure-black font cloned from font 0
  const fontsMatch = stylesXml.match(/<fonts\b([^>]*)>([\s\S]*?)<\/fonts>/);
  let boldFontId = 0;
  if (fontsMatch) {
    const fontsAttrs = fontsMatch[1];
    const fontsBody = fontsMatch[2];
    const fontItems = fontsBody.match(/<font\b[^>]*>[\s\S]*?<\/font>|<font\s*\/>/g) || [];
    boldFontId = fontItems.length;

    const baseFont = fontItems[0] || '<font><sz val="11"/><name val="Calibri"/></font>';
    let boldFont = baseFont;
    // Strip existing <b/> or <color .../> so we produce a clean bold black font
    boldFont = boldFont.replace(/<b\s*\/>|<b\b[^>]*><\/b>/g, '');
    boldFont = boldFont.replace(/<color\b[^>]*\/>|<color\b[^>]*><\/color>/g, '');
    if (boldFont.endsWith('/>')) {
      boldFont = '<font><b/><color rgb="FF000000"/><sz val="11"/><name val="Calibri"/></font>';
    } else {
      boldFont = boldFont.replace(/^<font\b([^>]*)>/, '<font$1><b/><color rgb="FF000000"/>');
    }

    const updatedCount = boldFontId + 1;
    const updatedFontsAttrs = /count="\d+"/.test(fontsAttrs)
      ? fontsAttrs.replace(/count="\d+"/, `count="${updatedCount}"`)
      : `${fontsAttrs} count="${updatedCount}"`;
    stylesXml = stylesXml.replace(
      fontsMatch[0],
      `<fonts${updatedFontsAttrs}>${fontsBody}${boldFont}</fonts>`
    );
  }

  // 2. Append a cellXf referencing boldFontId cloned from cellXf 0
  const cellXfsMatch = stylesXml.match(/<cellXfs\b([^>]*)>([\s\S]*?)<\/cellXfs>/);
  let boldXfId = 0;
  if (cellXfsMatch) {
    const xfsAttrs = cellXfsMatch[1];
    const xfsBody = cellXfsMatch[2];
    const xfItems = xfsBody.match(/<xf\b[^>]*>[\s\S]*?<\/xf>|<xf\b[^>]*\/>/g) || [];
    boldXfId = xfItems.length;

    let baseXf = xfItems[0] || '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>';
    if (/fontId="\d+"/.test(baseXf)) {
      baseXf = baseXf.replace(/fontId="\d+"/, `fontId="${boldFontId}"`);
    } else {
      baseXf = baseXf.replace(/^<xf\b/, `<xf fontId="${boldFontId}"`);
    }
    if (/applyFont="[^"]*"/.test(baseXf)) {
      baseXf = baseXf.replace(/applyFont="[^"]*"/, 'applyFont="1"');
    } else {
      baseXf = baseXf.replace(/^<xf\b/, '<xf applyFont="1"');
    }

    const updatedCount = boldXfId + 1;
    const updatedXfsAttrs = /count="\d+"/.test(xfsAttrs)
      ? xfsAttrs.replace(/count="\d+"/, `count="${updatedCount}"`)
      : `${xfsAttrs} count="${updatedCount}"`;
    stylesXml = stylesXml.replace(
      cellXfsMatch[0],
      `<cellXfs${updatedXfsAttrs}>${xfsBody}${baseXf}</cellXfs>`
    );
  }

  zip.file('xl/styles.xml', stylesXml);

  // 3. Apply boldXfId to every cell in each specified header row across all worksheets
  const targetRows = Array.from(new Set(headerRows.filter((r) => Number.isInteger(r) && r >= 1)));
  const sheetPaths = Object.keys(zip.files).filter((p) =>
    /^xl\/worksheets\/sheet\d+\.xml$/i.test(p)
  );

  for (const sheetPath of sheetPaths) {
    const sheetFile = zip.file(sheetPath);
    if (!sheetFile) continue;
    let sheetXml = await sheetFile.async('string');

    for (const rowNum of targetRows) {
      const rowRegex = new RegExp(`(<row\\b[^>]*\\br="${rowNum}"[^>]*>)([\\s\\S]*?)(<\\/row>)`);
      sheetXml = sheetXml.replace(rowRegex, (_full, openTag: string, inner: string, closeTag: string) => {
        const updatedInner = inner.replace(/<c\b([^>]*?)(\/?>)/g, (_cellFull, attrs: string, end: string) => {
          if (/\bs="\d+"/.test(attrs)) {
            return `<c${attrs.replace(/\bs="\d+"/, `s="${boldXfId}"`)}${end}`;
          }
          return `<c${attrs} s="${boldXfId}"${end}`;
        });
        return `${openTag}${updatedInner}${closeTag}`;
      });
    }

    zip.file(sheetPath, sheetXml);
  }

  return await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
}

/**
 * Browser helper: writes a SheetJS workbook as `.xlsx` with genuinely bold header row(s)
 * and triggers a safe download via Blob URL.
 */
export async function downloadXlsxWithBoldHeaders(
  wb: XLSX.WorkBook,
  filename: string,
  headerRows: number[] = [1]
): Promise<void> {
  const raw = XLSX.write(wb, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer;
  let finalBytes: Uint8Array;
  try {
    finalBytes = await applyBoldHeadersToXlsxBuffer(raw, headerRows);
  } catch (err) {
    console.warn('Bold header styling fallback:', err);
    finalBytes = new Uint8Array(raw);
  }
  const safeCopy = new Uint8Array(finalBytes.byteLength);
  safeCopy.set(finalBytes);
  const blob = new Blob([safeCopy], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Server/Node helper: builds a `.xlsx` Buffer with genuinely bold header row(s).
 */
export async function buildXlsxBufferWithBoldHeaders(
  wb: XLSX.WorkBook,
  headerRows: number[] = [1]
): Promise<Buffer> {
  const raw = XLSX.write(wb, { bookType: 'xlsx', type: 'buffer' }) as Buffer;
  try {
    const styled = await applyBoldHeadersToXlsxBuffer(raw, headerRows);
    return Buffer.from(styled);
  } catch (err) {
    console.warn('Server bold header styling fallback:', err);
    return raw;
  }
}
