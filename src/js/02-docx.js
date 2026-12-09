// ──────────────────────────────────────
// 2. DOCX PARSER (minimal, zero-dependency)
// ──────────────────────────────────────
const DocxParser = {
  // Helper: decompress a deflate-raw buffer to string
  async _inflate(compData) {
    const ds = new DecompressionStream('deflate-raw');
    const writer = ds.writable.getWriter();
    writer.write(compData);
    writer.close();
    const reader = ds.readable.getReader();
    const chunks = [];
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
    }
    const total = chunks.reduce((s, c) => s + c.length, 0);
    const decomp = new Uint8Array(total);
    let o = 0;
    for (const c of chunks) { decomp.set(c, o); o += c.length; }
    return new TextDecoder().decode(decomp);
  },

  async _inflateBytes(compData) {
    const ds = new DecompressionStream('deflate-raw');
    const writer = ds.writable.getWriter();
    writer.write(compData);
    writer.close();
    const reader = ds.readable.getReader();
    const chunks = [];
    let total = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      total += value.length;
    }
    const out = new Uint8Array(total);
    let o = 0;
    for (const c of chunks) { out.set(c, o); o += c.length; }
    return out;
  },

  // Parse numbering.xml to map numId -> ilvl -> format string
  _parseNumbering(xmlStr) {
    const map = {}; // { numId: { ilvl: format } }
    const xmlDoc = new DOMParser().parseFromString(xmlStr, 'text/xml');
    const NS = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
    // Build abstractNumId -> ilvl -> lvlText map
    const abstractMap = {};
    const absNums = xmlDoc.getElementsByTagNameNS(NS, 'abstractNum');
    for (const an of absNums) {
      const absId = an.getAttributeNS(NS, 'abstractNumId') || an.getAttribute('w:abstractNumId');
      const lvlMap = {};
      const lvls = an.getElementsByTagNameNS(NS, 'lvl');
      for (const lvl of lvls) {
        const ilvl = (lvl.getAttributeNS(NS, 'ilvl') || lvl.getAttribute('w:ilvl') || '0');
        const lvlText = lvl.getElementsByTagNameNS(NS, 'lvlText')[0];
        const val = lvlText ? (lvlText.getAttributeNS(NS, 'val') || lvlText.getAttribute('w:val') || '%1.') : '%1.';
        lvlMap[ilvl] = val;
      }
      abstractMap[absId] = lvlMap;
    }
    // Map numId -> abstractNumId
    const nums = xmlDoc.getElementsByTagNameNS(NS, 'num');
    for (const num of nums) {
      const numId = num.getAttributeNS(NS, 'numId') || num.getAttribute('w:numId');
      const ref = num.getElementsByTagNameNS(NS, 'abstractNumId')[0];
      const absId = ref ? (ref.getAttributeNS(NS, 'val') || ref.getAttribute('w:val')) : null;
      if (absId && abstractMap[absId]) {
        map[numId] = abstractMap[absId];
      }
    }
    return map;
  },

  async extractText(file) {
    const buf = await file.arrayBuffer();
    const view = new DataView(buf);
    const eocdOff = (() => {
      const len = view.byteLength;
      for (let i = len - 22; i >= Math.max(0, len - 65557); i--) {
        if (view.getUint32(i, true) === 0x06054b50) return i;
      }
      return -1;
    })();
    if (eocdOff === -1) throw new Error('无法解析文件：不是有效的 ZIP/DOCX 格式');

    const cdOff = view.getUint32(eocdOff + 16, true);
    const cdSize = view.getUint32(eocdOff + 12, true);
    let docOff, docCSize, docMethod, numOff, numCSize, numMethod;
    let relsOff, relsCSize, relsMethod;
    const mediaEntries = {};  // fn -> { off, cSize, method }
    let pos = cdOff;
    const cdEnd = cdOff + cdSize;
    while (pos < cdEnd) {
      if (view.getUint32(pos, true) !== 0x02014b50) break;
      const method = view.getUint16(pos + 10, true);
      const cSize = view.getUint32(pos + 20, true);
      const fnLen = view.getUint16(pos + 28, true);
      const extraLen = view.getUint16(pos + 30, true);
      const commentLen = view.getUint16(pos + 32, true);
      const localOff = view.getUint32(pos + 42, true);
      const fnBytes = new Uint8Array(buf, pos + 46, fnLen);
      const fn = new TextDecoder().decode(fnBytes);
      if (fn === 'word/document.xml') {
        let lp = localOff;
        const lfnLen = view.getUint16(lp + 26, true);
        const lexLen = view.getUint16(lp + 28, true);
        docOff = lp + 30 + lfnLen + lexLen;
        docCSize = cSize;
        docMethod = method;
      }
      if (fn === 'word/numbering.xml') {
        let lp = localOff;
        const lfnLen = view.getUint16(lp + 26, true);
        const lexLen = view.getUint16(lp + 28, true);
        numOff = lp + 30 + lfnLen + lexLen;
        numCSize = cSize;
        numMethod = method;
      }
      if (fn === 'word/_rels/document.xml.rels') {
        let lp = localOff;
        const lfnLen = view.getUint16(lp + 26, true);
        const lexLen = view.getUint16(lp + 28, true);
        relsOff = lp + 30 + lfnLen + lexLen;
        relsCSize = cSize;
        relsMethod = method;
      }
      if (fn.startsWith('word/media/') && /\.(png|jpg|jpeg|gif|bmp|svg|webp)$/i.test(fn)) {
        let lp = localOff;
        const lfnLen = view.getUint16(lp + 26, true);
        const lexLen = view.getUint16(lp + 28, true);
        mediaEntries[fn] = { off: lp + 30 + lfnLen + lexLen, cSize, method };
      }
      pos += 46 + fnLen + extraLen + commentLen;
    }
    if (docOff === undefined) throw new Error('DOCX 中未找到 word/document.xml');

    // Decompress document.xml
    const docComp = new Uint8Array(buf, docOff, docCSize);
    const docXmlStr = docMethod === 8 ? await this._inflate(docComp) : new TextDecoder().decode(docComp);

    // Parse numbering.xml if present
    let numFormatMap = {};
    if (numOff !== undefined) {
      const numComp = new Uint8Array(buf, numOff, numCSize);
      const numXmlStr = numMethod === 8 ? await this._inflate(numComp) : new TextDecoder().decode(numComp);
      numFormatMap = this._parseNumbering(numXmlStr);
    }

    // Parse relationships: rId -> word/media/xxx
    const relMap = {};
    if (relsOff !== undefined) {
      const relComp = new Uint8Array(buf, relsOff, relsCSize);
      const relXml = relsMethod === 8 ? await this._inflate(relComp) : new TextDecoder().decode(relComp);
      try {
        const relDoc = new DOMParser().parseFromString(relXml, 'text/xml');
        const rels = relDoc.getElementsByTagName('Relationship');
        for (const r of rels) {
          const id = r.getAttribute('Id');
          let target = r.getAttribute('Target') || '';
          if (!id || !target) continue;
          if (target.startsWith('/')) target = target.slice(1);
          else if (!target.startsWith('word/')) target = 'word/' + target;
          relMap[id] = target;
        }
      } catch (e) { /* rels 解析失败就当作没有图片 */ }
    }

    const NS = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
    const xmlDoc = new DOMParser().parseFromString(docXmlStr, 'text/xml');
    const paras = xmlDoc.getElementsByTagNameNS(NS, 'p');
    const result = [];
    // Track per-list counters for auto-numbering
    const listCounters = {}; // { numId: { ilvl: count } }
    const imgNumByFn = {};   // media 路径 -> 图号
    let imgSeq = 0;
    const imgOrder = [];

    for (const p of paras) {
      // Check for auto-numbering
      const numPr = p.getElementsByTagNameNS(NS, 'numPr')[0];
      let autoNum = '';
      if (numPr) {
        const numIdEl = numPr.getElementsByTagNameNS(NS, 'numId')[0];
        const ilvlEl = numPr.getElementsByTagNameNS(NS, 'ilvl')[0];
        const numId = numIdEl ? (numIdEl.getAttributeNS(NS, 'val') || numIdEl.getAttribute('w:val')) : null;
        const ilvl = ilvlEl ? (ilvlEl.getAttributeNS(NS, 'val') || ilvlEl.getAttribute('w:val') || '0') : '0';
        if (numId) {
          if (!listCounters[numId]) listCounters[numId] = {};
          if (!listCounters[numId][ilvl]) listCounters[numId][ilvl] = 0;
          listCounters[numId][ilvl]++;
          const count = listCounters[numId][ilvl];
          const fmtMap = numFormatMap[numId];
          const lvlFmt = (fmtMap && fmtMap[ilvl]) ? fmtMap[ilvl] : '%1.';
          autoNum = lvlFmt.replace('%1', count);
        }
      } else {
        // Reset counters when encountering non-numbered paragraph? No — keep them.
      }

      // Iterate runs to preserve bold formatting as **...** marks
      const runs = p.getElementsByTagNameNS(NS, 'r');
      let txt = '';
      for (const r of runs) {
        const rPr = r.getElementsByTagNameNS(NS, 'rPr')[0];
        let isBold = false;
        if (rPr) {
          const bEl = rPr.getElementsByTagNameNS(NS, 'b')[0];
          if (bEl) {
            const val = bEl.getAttributeNS(NS, 'val') || bEl.getAttribute('w:val');
            isBold = val !== 'false' && val !== '0';
          }
        }
        const tNodes = r.getElementsByTagNameNS(NS, 't');
        let runText = '';
        for (const t of tNodes) { runText += t.textContent || ''; }
        if (runText) {
          txt += isBold ? '**' + runText + '**' : runText;
        }
      }
      // 图片：同一段落里的 blip 依次标号，插到该段末尾
      const blips = p.getElementsByTagNameNS('http://schemas.openxmlformats.org/drawingml/2006/main', 'blip');
      for (const b of blips) {
        const rid = b.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'embed') || b.getAttribute('r:embed');
        const target = rid && relMap[rid];
        if (target && mediaEntries[target]) {
          if (!imgNumByFn[target]) { imgNumByFn[target] = ++imgSeq; imgOrder.push(target); }
          txt += ' [图' + imgNumByFn[target] + ']';
        }
      }
      if (txt.trim()) {
        result.push(autoNum ? autoNum + txt.trim() : txt.trim());
      } else if (autoNum) {
        // Auto-numbered paragraph with no text (e.g. just the number)
        result.push(autoNum);
      }
    }

    // 提取并压缩图片，存进图片库
    const docImages = [];
    for (const fn of imgOrder.slice(0, 25)) {
      const ent = mediaEntries[fn];
      if (!ent) continue;
      try {
        const comp = new Uint8Array(buf, ent.off, ent.cSize);
        const bytes = ent.method === 8 ? await this._inflateBytes(comp) : comp;
        const dataUrl = await imageBytesToDataUrl(bytes, imageMimeByName(fn));
        if (!dataUrl) continue;
        const id = 'img_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
        imageBank[id] = { dataUrl, name: fn.split('/').pop() };
        docImages.push({ id, name: fn.split('/').pop(), marker: imgNumByFn[fn], dataUrl });
      } catch (e) { /* 单张图坏了不影响整篇文字 */ }
    }
    return { text: result.join('\n\n'), imageCount: imgOrder.length, images: docImages };
  }
};

