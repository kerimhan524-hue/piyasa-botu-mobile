/* AIWorkers dosya üretici: yanıt metninden gerçek .docx ve .xlsx dosyası yapar. Her şey cihazda olur, kitaplık yok.
   Tablolar "| a | b |" satırlarıdır. Excel formüllerinde yalnızca aşağıdaki güvenli işlevlere izin verilir. */
(function () {
  "use strict";
  const SAFE_FN = ["SUM", "AVERAGE", "MIN", "MAX", "COUNT", "COUNTA", "IF", "ROUND", "SUMIF", "COUNTIF", "ABS", "PRODUCT", "AND", "OR"];
  const xml = (s) => String(s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  const RTL = /[\u0590-\u08FF]/;

  // ---- metni parçalara ayır: {type:"table", rows} veya {type:"text", lines}
  const isRow = (l) => /^\s*\|.*\|\s*$/.test(l);
  const isSep = (l) => /^\s*\|(\s*:?-{2,}:?\s*\|)+\s*$/.test(l);
  const cells = (l) => l.trim().slice(1, -1).split("|").map((c) => c.trim());
  function parse(text) {
    const out = [];
    String(text || "").replace(/\r/g, "").split("\n").forEach((l) => {
      const type = isRow(l) ? "table" : "text";
      let b = out[out.length - 1];
      if (!b || b.type !== type) out.push((b = type === "table" ? { type, rows: [] } : { type, lines: [] }));
      if (type === "text") b.lines.push(l); else if (!isSep(l)) b.rows.push(cells(l));
    });
    return out.filter((b) => b.type === "text" || b.rows.length);
  }
  const tables = (text) => parse(text).filter((b) => b.type === "table" && b.rows.length > 1);

  // ---- ZIP (sıkıştırmasız)
  const CRC = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
  const crc32 = (d) => { let c = 0xffffffff; for (let i = 0; i < d.length; i++) c = CRC[(c ^ d[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  function zip(files, mime) {
    const enc = new TextEncoder(), parts = [], dir = []; let off = 0;
    const head = (len, fill) => { const b = new Uint8Array(len), v = new DataView(b.buffer); fill((p, x) => v.setUint16(p, x, true), (p, x) => v.setUint32(p, x, true)); return b; };
    Object.keys(files).forEach((name) => {
      const n = enc.encode(name), d = enc.encode(files[name]), crc = crc32(d);
      const local = head(30, (u2, u4) => { u4(0, 0x04034b50); u2(4, 20); u2(6, 0x0800); u2(12, 0x21); u4(14, crc); u4(18, d.length); u4(22, d.length); u2(26, n.length); });
      const central = head(46, (u2, u4) => { u4(0, 0x02014b50); u2(4, 20); u2(6, 20); u2(8, 0x0800); u2(14, 0x21); u4(16, crc); u4(20, d.length); u4(24, d.length); u2(28, n.length); u4(42, off); });
      parts.push(local, n, d); dir.push(central, n); off += 30 + n.length + d.length;
    });
    const size = dir.reduce((a, b) => a + b.length, 0), count = Object.keys(files).length;
    const end = head(22, (u2, u4) => { u4(0, 0x06054b50); u2(8, count); u2(10, count); u4(12, size); u4(16, off); });
    return new Blob([...parts, ...dir, end], { type: mime });
  }
  const rels = (list) => HEAD + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + list.map((r, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/${r[0]}" Target="${r[1]}"/>`).join("") + "</Relationships>";
  const types = (list) => HEAD + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>' + list.map((o) => `<Override PartName="${o[0]}" ContentType="application/vnd.openxmlformats-officedocument.${o[1]}+xml"/>`).join("") + "</Types>";

  // ---- Word
  function para(text, { bold, size, indent } = {}) {
    const rtl = RTL.test(text);
    const pPr = `<w:pPr>${rtl ? "<w:bidi/>" : ""}<w:spacing w:after="${text ? 100 : 0}"/>${indent ? '<w:ind w:start="360" w:hanging="220"/>' : ""}</w:pPr>`;
    const rPr = `<w:rPr>${bold ? "<w:b/><w:bCs/>" : ""}${size ? `<w:sz w:val="${size}"/><w:szCs w:val="${size}"/>` : ""}${rtl ? "<w:rtl/>" : ""}</w:rPr>`;
    return `<w:p>${pPr}<w:r>${rPr}<w:t xml:space="preserve">${xml(text)}</w:t></w:r></w:p>`;
  }
  function wordTable(rows) {
    const cols = Math.max(...rows.map((r) => r.length)), w = Math.floor(9360 / cols), rtl = rows.some((r) => r.some((c) => RTL.test(c)));
    const border = ["top", "left", "bottom", "right", "insideH", "insideV"].map((s) => `<w:${s} w:val="single" w:sz="4" w:color="999999"/>`).join("");
    return `<w:tbl><w:tblPr>${rtl ? "<w:bidiVisual/>" : ""}<w:tblW w:w="5000" w:type="pct"/><w:tblBorders>${border}</w:tblBorders></w:tblPr><w:tblGrid>${`<w:gridCol w:w="${w}"/>`.repeat(cols)}</w:tblGrid>` +
      rows.map((r, i) => "<w:tr>" + Array.from({ length: cols }, (_, c) => `<w:tc><w:tcPr><w:tcW w:w="${w}" w:type="dxa"/>${i ? "" : '<w:shd w:val="clear" w:fill="E8EEEB"/>'}</w:tcPr>${para(r[c] || "", { bold: i === 0 })}</w:tc>`).join("") + "</w:tr>").join("") + "</w:tbl>" + para("");
  }
  function docx(text) {
    let body = "", first = true;
    parse(text).forEach((b) => {
      if (b.type === "table") { body += wordTable(b.rows); first = false; return; }
      b.lines.forEach((l, i) => {
        const t = l.trim(), bullet = /^[-•]\s+/.test(t);
        if (first && !t) return;
        const title = first && t.length <= 70 && !bullet && !/[.!?,;]$/.test(t) && !(b.lines[i + 1] || "").trim();
        const heading = !bullet && t.length <= 60 && /[:：]$/.test(t);
        body += para(bullet ? "• " + t.replace(/^[-•]\s+/, "") : l.replace(/\s+$/, ""), { indent: bullet, bold: title || heading, size: title ? 32 : 0 });
        first = false;
      });
    });
    const NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"';
    return zip({
      "[Content_Types].xml": types([["/word/document.xml", "wordprocessingml.document.main"], ["/word/styles.xml", "wordprocessingml.styles"]]),
      "_rels/.rels": rels([["officeDocument", "word/document.xml"]]),
      "word/_rels/document.xml.rels": rels([["styles", "styles.xml"]]),
      "word/styles.xml": `${HEAD}<w:styles ${NS}><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Arial"/><w:sz w:val="22"/><w:szCs w:val="22"/></w:rPr></w:rPrDefault></w:docDefaults></w:styles>`,
      "word/document.xml": `${HEAD}<w:document ${NS}><w:body>${body || para("")}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="0" w:footer="0" w:gutter="0"/></w:sectPr></w:body></w:document>`,
    }, "application/vnd.openxmlformats-officedocument.wordprocessingml.document");
  }

  // ---- Excel
  function safeFormula(v) {
    if (!v.startsWith("=") || v.length > 200) return null;
    const f = v.slice(1), bare = f.replace(/"[^"]*"/g, "0");
    if (!f || !/^[A-Z0-9$:,.+\-*/()<>=% ]*$/i.test(bare)) return null;
    const calls = bare.match(/[A-Z_.]+[0-9]*\s*\(/gi) || [];
    if (calls.some((c) => !SAFE_FN.includes(c.replace(/\s*\($/, "").toUpperCase()))) return null;
    // işlev adı dışında yalnızca hücre adresi (A1, $B$2) veya TRUE/FALSE bulunabilir
    const words = bare.replace(/[A-Z_.]+[0-9]*\s*\(/gi, "(").match(/[A-Z_][A-Z0-9_$]*|\$[A-Z]+\$?[0-9]*/gi) || [];
    if (words.some((w) => !/^(\$?[A-Z]{1,3}\$?[0-9]{1,7}|TRUE|FALSE)$/i.test(w))) return null;
    let depth = 0; for (const ch of bare) { if (ch === "(") depth++; else if (ch === ")" && --depth < 0) return null; }
    return depth ? null : f;
  }
  const colName = (i) => (i >= 26 ? colName(Math.floor(i / 26) - 1) : "") + String.fromCharCode(65 + (i % 26));
  function cell(v, r, c, header) {
    const ref = colName(c) + (r + 1), st = header ? ' s="1"' : "";
    const f = header ? null : safeFormula(v);
    if (f) return `<c r="${ref}"><f>${xml(f)}</f></c>`;
    // düz sayılar sayı olur; baştaki sıfır (telefon, kod) ve çok uzun diziler metin kalır
    if (!header && /^-?(0|[1-9]\d{0,14})([.,]\d{1,6})?$/.test(v) && !/^-?\d{1,3},\d{3}$/.test(v)) return `<c r="${ref}"><v>${v.replace(",", ".")}</v></c>`;
    return `<c r="${ref}" t="inlineStr"${st}><is><t xml:space="preserve">${xml(v)}</t></is></c>`;
  }
  function xlsx(text) {
    const list = tables(text); if (!list.length) return null;
    const NS = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"';
    const files = {
      "[Content_Types].xml": types([["/xl/workbook.xml", "spreadsheetml.sheet.main"], ["/xl/styles.xml", "spreadsheetml.styles"], ...list.map((_, i) => [`/xl/worksheets/sheet${i + 1}.xml`, "spreadsheetml.worksheet"])]),
      "_rels/.rels": rels([["officeDocument", "xl/workbook.xml"]]),
      "xl/workbook.xml": `${HEAD}<workbook ${NS} xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${list.map((_, i) => `<sheet name="Tablo ${i + 1}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets><calcPr fullCalcOnLoad="1"/></workbook>`,
      "xl/_rels/workbook.xml.rels": rels([...list.map((_, i) => ["worksheet", `worksheets/sheet${i + 1}.xml`]), ["styles", "styles.xml"]]),
      "xl/styles.xml": `${HEAD}<styleSheet ${NS}><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE8EEEB"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="2"><xf/><xf fontId="1" fillId="2" applyFont="1" applyFill="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`,
    };
    list.forEach((t, i) => {
      const cols = Math.max(...t.rows.map((r) => r.length)), rtl = t.rows[0].some((c) => RTL.test(c));
      const widths = Array.from({ length: cols }, (_, c) => Math.min(60, Math.max(10, ...t.rows.map((r) => ((r[c] || "").startsWith("=") ? 10 : (r[c] || "").length + 2)))));
      files[`xl/worksheets/sheet${i + 1}.xml`] = `${HEAD}<worksheet ${NS}><sheetViews><sheetView workbookViewId="0"${rtl ? ' rightToLeft="1"' : ""}><pane ySplit="1" topLeftCell="A2" state="frozen"/></sheetView></sheetViews><cols>${widths.map((w, c) => `<col min="${c + 1}" max="${c + 1}" width="${w}" customWidth="1"/>`).join("")}</cols><sheetData>${t.rows.map((r, ri) => `<row r="${ri + 1}">${r.map((v, c) => cell(v, ri, c, ri === 0)).join("")}</row>`).join("")}</sheetData></worksheet>`;
    });
    return zip(files, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  }
  function save(blob, name) {
    const url = URL.createObjectURL(blob), a = document.createElement("a");
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }
  window.AW_FILES = { parse, tables, docx, xlsx, save };
})();
