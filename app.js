(function () {
  'use strict';

  const $ = (id) => document.getElementById(id);

  const TOOL_META = {
    docx2pdf: { title: 'Word 转 PDF', sub: '本地开源解析 .docx 并导出真 PDF · 文件不上传云端' },
    pdf: { title: 'PDF 工具箱', sub: '合并 / 拆分提取 / 图片合 PDF · 开源 pdf-lib 本地执行' },
    image: { title: '图片压缩与格式转换', sub: '压缩体积 / 互转 JPG·PNG·WebP · 自动清除 EXIF 隐私' },
    audio: { title: '音频转码与裁剪', sub: '本地开源转 MP3 / WAV 与按秒裁剪 · 文件不上传云端' }
  };

  function formatBytes(bytes) {
    if (!Number.isFinite(bytes) || bytes < 0) return '0 B';
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
  }

  function stripExt(name) {
    return (name || 'output').replace(/\.[^.]+$/, '');
  }

  function setStatus(el, msg, isError) {
    if (!msg) {
      el.hidden = true;
      el.textContent = '';
      el.classList.remove('error');
      return;
    }
    el.hidden = false;
    el.textContent = msg;
    el.classList.toggle('error', !!isError);
  }

  function wireDropzone(dropzoneEl, inputEl, pickBtnEl, onFiles) {
    pickBtnEl.addEventListener('click', (e) => {
      e.stopPropagation();
      inputEl.click();
    });
    dropzoneEl.addEventListener('click', () => inputEl.click());
    dropzoneEl.addEventListener('dragover', (e) => {
      e.preventDefault();
      dropzoneEl.classList.add('dragover');
    });
    dropzoneEl.addEventListener('dragleave', () => dropzoneEl.classList.remove('dragover'));
    dropzoneEl.addEventListener('drop', (e) => {
      e.preventDefault();
      dropzoneEl.classList.remove('dragover');
      if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) {
        onFiles(Array.from(e.dataTransfer.files));
      }
    });
    inputEl.addEventListener('change', () => {
      if (inputEl.files && inputEl.files.length) {
        onFiles(Array.from(inputEl.files));
        inputEl.value = '';
      }
    });
  }

  let currentTool = 'docx2pdf';
  const params = new URLSearchParams(window.location.search);
  const requestedTool = (params.get('tool') || '').toLowerCase();

  function selectTool(toolName) {
    if (!TOOL_META[toolName]) toolName = 'docx2pdf';
    currentTool = toolName;
    $('headerTitle').textContent = TOOL_META[toolName].title;
    $('headerSub').textContent = TOOL_META[toolName].sub;
    document.querySelectorAll('.tool-panel').forEach((sec) => {
      sec.hidden = sec.id !== 'panel-' + toolName;
    });
    document.querySelectorAll('.tab-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tool === toolName);
    });
  }

  function selectPdfSubMode(mode) {
    document.querySelectorAll('.sub-tab').forEach((b) => {
      b.classList.toggle('active', b.dataset.pdfmode === mode);
    });
    ['merge', 'split', 'img2pdf'].forEach((m) => {
      $('pdf-sub-' + m).hidden = m !== mode;
    });
  }

  const tabsEl = $('toolTabs');
  const toggleBtn = $('toggleAllToolsBtn');
  if (requestedTool === 'docx2pdf') {
    tabsEl.hidden = true;
    selectTool('docx2pdf');
  } else if (requestedTool === 'pdf' || requestedTool === 'pdf_merge') {
    tabsEl.hidden = true;
    selectTool('pdf');
    selectPdfSubMode('merge');
  } else if (requestedTool === 'pdf_split') {
    tabsEl.hidden = true;
    selectTool('pdf');
    selectPdfSubMode('split');
  } else if (requestedTool === 'img2pdf') {
    tabsEl.hidden = true;
    selectTool('pdf');
    selectPdfSubMode('img2pdf');
  } else if (requestedTool === 'image') {
    tabsEl.hidden = true;
    selectTool('image');
  } else if (requestedTool === 'audio') {
    tabsEl.hidden = true;
    selectTool('audio');
  } else {
    tabsEl.hidden = false;
    toggleBtn.textContent = '收起导航';
    selectTool('docx2pdf');
  }

  toggleBtn.addEventListener('click', () => {
    tabsEl.hidden = !tabsEl.hidden;
    toggleBtn.textContent = tabsEl.hidden ? '全部工具' : '收起导航';
  });

  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => selectTool(btn.dataset.tool));
  });

  document.querySelectorAll('.sub-tab').forEach((btn) => {
    btn.addEventListener('click', () => selectPdfSubMode(btn.dataset.pdfmode));
  });

  $('openLicenseBtn').addEventListener('click', () => { $('licenseSheet').hidden = false; });
  $('closeLicenseBtn').addEventListener('click', () => { $('licenseSheet').hidden = true; });
  $('licenseSheet').addEventListener('click', (e) => {
    if (e.target === $('licenseSheet')) $('licenseSheet').hidden = true;
  });

  // TOOL 1: Word (.docx) -> Real PDF
  let selectedDocxFile = null;
  let docxResultUrl = null;

  function resetDocx() {
    selectedDocxFile = null;
    if (docxResultUrl) { URL.revokeObjectURL(docxResultUrl); docxResultUrl = null; }
    $('docxDropzone').hidden = false;
    $('docxFileCard').hidden = true;
    $('docxResult').hidden = true;
    setStatus($('docxStatus'), '');
  }

  wireDropzone($('docxDropzone'), $('docxInput'), $('docxPickBtn'), (files) => {
    const f = files[0];
    if (!f) return;
    if (f.name.toLowerCase().endsWith('.doc') && !f.name.toLowerCase().endsWith('.docx')) {
      setStatus($('docxStatus'), '暂不支持旧版二进制 .doc，请先用 Word/WPS 另存为 .docx 再转换。', true);
      return;
    }
    if (!f.name.toLowerCase().endsWith('.docx')) {
      setStatus($('docxStatus'), '请选择有效的 Word 文档（.docx 后缀）。', true);
      return;
    }
    selectedDocxFile = f;
    $('docxFileName').textContent = f.name;
    $('docxFileSize').textContent = formatBytes(f.size);
    $('docxDropzone').hidden = true;
    $('docxFileCard').hidden = false;
    $('docxResult').hidden = true;
    setStatus($('docxStatus'), '');
  });

  $('docxClearBtn').addEventListener('click', resetDocx);

  $('docxConvertBtn').addEventListener('click', async () => {
    if (!selectedDocxFile) return;
    const btn = $('docxConvertBtn');
    btn.disabled = true;
    $('docxResult').hidden = true;
    setStatus($('docxStatus'), '1/3 正在用开源 docx-preview 解析 Word 文档排版…', false);

    try {
      const stage = $('docxRenderStage');
      stage.innerHTML = '';
      const arrayBuf = await selectedDocxFile.arrayBuffer();

      await window.docx.renderAsync(arrayBuf, stage, null, {
        className: 'docx',
        inWrapper: false,
        ignoreWidth: false,
        ignoreHeight: false,
        ignoreFonts: false,
        breakPages: true,
        useBase64URL: true
      });

      await new Promise((r) => setTimeout(r, 150));

      setStatus($('docxStatus'), '2/3 正在高清渲染页面并分页封装为真实 PDF…', false);
      const canvas = await window.html2canvas(stage, {
        scale: 2,
        useCORS: true,
        backgroundColor: '#ffffff',
        logging: false,
        windowWidth: 794
      });

      const { jsPDF } = window.jspdf;
      const pdf = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait', compress: true });
      const pageWidthMm = 210;
      const pageHeightMm = 297;
      const marginMm = 8;
      const contentWidthMm = pageWidthMm - marginMm * 2;
      const contentHeightMm = pageHeightMm - marginMm * 2;

      const pxPerMm = canvas.width / contentWidthMm;
      const sliceHeightPx = Math.floor(contentHeightMm * pxPerMm);
      const totalPages = Math.max(1, Math.ceil(canvas.height / sliceHeightPx));

      for (let pageIdx = 0; pageIdx < totalPages; pageIdx++) {
        if (pageIdx > 0) pdf.addPage();
        const sy = pageIdx * sliceHeightPx;
        const sh = Math.min(sliceHeightPx, canvas.height - sy);
        const pageCanvas = document.createElement('canvas');
        pageCanvas.width = canvas.width;
        pageCanvas.height = sh;
        const ctx = pageCanvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, pageCanvas.width, pageCanvas.height);
        ctx.drawImage(canvas, 0, sy, canvas.width, sh, 0, 0, canvas.width, sh);

        const imgData = pageCanvas.toDataURL('image/jpeg', 0.92);
        const drawnHeightMm = sh / pxPerMm;
        pdf.addImage(imgData, 'JPEG', marginMm, marginMm, contentWidthMm, drawnHeightMm, undefined, 'FAST');
      }

      setStatus($('docxStatus'), '3/3 正在校验 PDF 文件头与完整性…', false);
      const pdfBlob = pdf.output('blob');
      const headerBytes = new Uint8Array(await pdfBlob.slice(0, 5).arrayBuffer());
      const headerStr = String.fromCharCode.apply(null, headerBytes);
      if (headerStr !== '%PDF-' || pdfBlob.size < 200) {
        throw new Error('生成的 PDF 文件校验未通过');
      }

      if (docxResultUrl) URL.revokeObjectURL(docxResultUrl);
      docxResultUrl = URL.createObjectURL(pdfBlob);
      const outName = stripExt(selectedDocxFile.name) + '.pdf';

      $('docxResultName').textContent = outName;
      $('docxResultMeta').textContent = totalPages + ' 页 · ' + formatBytes(pdfBlob.size);
      $('docxDownloadLink').href = docxResultUrl;
      $('docxDownloadLink').download = outName;
      $('docxResult').hidden = false;
      setStatus($('docxStatus'), '');
    } catch (err) {
      setStatus($('docxStatus'), '转换失败：' + (err && err.message ? err.message : String(err)), true);
    } finally {
      btn.disabled = false;
    }
  });

  $('docxPreviewBtn').addEventListener('click', () => {
    if (docxResultUrl) window.open(docxResultUrl, '_blank', 'noopener');
  });

  // TOOL 2A: PDF Merge
  let mergeItems = [];
  let mergeResultUrl = null;

  function renderMergeList() {
    const ul = $('pdfMergeList');
    ul.innerHTML = '';
    mergeItems.forEach((item, idx) => {
      const li = document.createElement('li');
      li.className = 'file-item';
      li.innerHTML =
        '<span class="item-idx">' + (idx + 1) + '</span>' +
        '<span class="item-title" title="' + item.file.name.replace(/"/g, '&quot;') + '">' + item.file.name + '</span>' +
        '<span class="item-meta">' + item.pages + ' 页</span>' +
        '<button type="button" class="mini-btn" data-act="up" data-idx="' + idx + '"' + (idx === 0 ? ' disabled' : '') + '>上移</button>' +
        '<button type="button" class="mini-btn" data-act="down" data-idx="' + idx + '"' + (idx === mergeItems.length - 1 ? ' disabled' : '') + '>下移</button>' +
        '<button type="button" class="mini-btn" data-act="del" data-idx="' + idx + '">删</button>';
      ul.appendChild(li);
    });
    $('pdfMergeActions').hidden = mergeItems.length === 0;
  }

  $('pdfMergeList').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-act]');
    if (!btn) return;
    const idx = Number(btn.dataset.idx);
    const act = btn.dataset.act;
    if (act === 'up' && idx > 0) {
      const t = mergeItems[idx - 1]; mergeItems[idx - 1] = mergeItems[idx]; mergeItems[idx] = t;
    } else if (act === 'down' && idx < mergeItems.length - 1) {
      const t = mergeItems[idx + 1]; mergeItems[idx + 1] = mergeItems[idx]; mergeItems[idx] = t;
    } else if (act === 'del') {
      mergeItems.splice(idx, 1);
    }
    $('pdfMergeResult').hidden = true;
    renderMergeList();
  });

  wireDropzone($('pdfMergeDropzone'), $('pdfMergeInput'), $('pdfMergePickBtn'), async (files) => {
    setStatus($('pdfMergeStatus'), '正在读取 PDF 页数…', false);
    for (const f of files) {
      if (!f.name.toLowerCase().endsWith('.pdf')) continue;
      try {
        const bytes = await f.arrayBuffer();
        const doc = await window.PDFLib.PDFDocument.load(bytes);
        mergeItems.push({ file: f, bytes, pages: doc.getPageCount() });
      } catch (err) {
        setStatus($('pdfMergeStatus'), '读取失败（' + f.name + '）：可能是加密或损坏的 PDF。', true);
        return;
      }
    }
    setStatus($('pdfMergeStatus'), '');
    $('pdfMergeResult').hidden = true;
    renderMergeList();
  });

  $('pdfMergeClearBtn').addEventListener('click', () => {
    mergeItems = [];
    if (mergeResultUrl) { URL.revokeObjectURL(mergeResultUrl); mergeResultUrl = null; }
    $('pdfMergeResult').hidden = true;
    setStatus($('pdfMergeStatus'), '');
    renderMergeList();
  });

  $('pdfMergeRunBtn').addEventListener('click', async () => {
    if (mergeItems.length < 2) {
      setStatus($('pdfMergeStatus'), '请至少添加 2 份 PDF 文件后再合并。', true);
      return;
    }
    const btn = $('pdfMergeRunBtn');
    btn.disabled = true;
    setStatus($('pdfMergeStatus'), '正在使用 pdf-lib 合并 ' + mergeItems.length + ' 份文档…', false);
    try {
      const outDoc = await window.PDFLib.PDFDocument.create();
      for (const item of mergeItems) {
        const srcDoc = await window.PDFLib.PDFDocument.load(item.bytes);
        const copied = await outDoc.copyPages(srcDoc, srcDoc.getPageIndices());
        copied.forEach((p) => outDoc.addPage(p));
      }
      const outBytes = await outDoc.save();
      const blob = new Blob([outBytes], { type: 'application/pdf' });
      if (mergeResultUrl) URL.revokeObjectURL(mergeResultUrl);
      mergeResultUrl = URL.createObjectURL(blob);
      $('pdfMergeMeta').textContent = '共 ' + outDoc.getPageCount() + ' 页 · ' + formatBytes(blob.size);
      $('pdfMergeDownload').href = mergeResultUrl;
      $('pdfMergeDownload').download = '合并结果_' + outDoc.getPageCount() + '页.pdf';
      $('pdfMergeResult').hidden = false;
      setStatus($('pdfMergeStatus'), '');
    } catch (err) {
      setStatus($('pdfMergeStatus'), '合并失败：' + (err.message || err), true);
    } finally {
      btn.disabled = false;
    }
  });

  // TOOL 2B: PDF Split
  let splitPdfData = null;
  let splitResultUrl = null;

  function parsePageRanges(spec, maxPages) {
    const out = [];
    const seen = new Set();
    const parts = (spec || '').replace(/，/g, ',').split(',').map((s) => s.trim()).filter(Boolean);
    if (!parts.length) throw new Error('请输入要提取的页码（如 1-3, 5）');
    for (const part of parts) {
      if (part.includes('-')) {
        const segs = part.split('-').map((x) => Number(x.trim()));
        if (segs.length !== 2 || !Number.isInteger(segs[0]) || !Number.isInteger(segs[1]) || segs[0] < 1 || segs[1] > maxPages || segs[0] > segs[1]) {
          throw new Error('页码范围无效：' + part + '（合法范围 1-' + maxPages + '）');
        }
        for (let p = segs[0]; p <= segs[1]; p++) {
          if (!seen.has(p)) { seen.add(p); out.push(p - 1); }
        }
      } else {
        const p = Number(part);
        if (!Number.isInteger(p) || p < 1 || p > maxPages) {
          throw new Error('页码超出范围：' + part + '（合法范围 1-' + maxPages + '）');
        }
        if (!seen.has(p)) { seen.add(p); out.push(p - 1); }
      }
    }
    return out;
  }

  wireDropzone($('pdfSplitDropzone'), $('pdfSplitInput'), $('pdfSplitPickBtn'), async (files) => {
    const f = files[0];
    if (!f) return;
    try {
      const bytes = await f.arrayBuffer();
      const doc = await window.PDFLib.PDFDocument.load(bytes);
      const pages = doc.getPageCount();
      splitPdfData = { file: f, bytes, pages };
      $('pdfSplitName').textContent = f.name;
      $('pdfSplitPages').textContent = '共 ' + pages + ' 页 · ' + formatBytes(f.size);
      $('pdfSplitRange').value = pages > 1 ? '1-' + Math.min(2, pages) : '1';
      $('pdfSplitDropzone').hidden = true;
      $('pdfSplitCard').hidden = false;
      $('pdfSplitResult').hidden = true;
      setStatus($('pdfSplitStatus'), '');
    } catch (err) {
      setStatus($('pdfSplitStatus'), '无法读取该 PDF：可能是加密或损坏文件。', true);
    }
  });

  $('pdfSplitClearBtn').addEventListener('click', () => {
    splitPdfData = null;
    if (splitResultUrl) { URL.revokeObjectURL(splitResultUrl); splitResultUrl = null; }
    $('pdfSplitDropzone').hidden = false;
    $('pdfSplitCard').hidden = true;
    $('pdfSplitResult').hidden = true;
    setStatus($('pdfSplitStatus'), '');
  });

  $('pdfSplitRunBtn').addEventListener('click', async () => {
    if (!splitPdfData) return;
    const btn = $('pdfSplitRunBtn');
    btn.disabled = true;
    try {
      const indices = parsePageRanges($('pdfSplitRange').value, splitPdfData.pages);
      const srcDoc = await window.PDFLib.PDFDocument.load(splitPdfData.bytes);
      const outDoc = await window.PDFLib.PDFDocument.create();
      const copied = await outDoc.copyPages(srcDoc, indices);
      copied.forEach((p) => outDoc.addPage(p));
      const outBytes = await outDoc.save();
      const blob = new Blob([outBytes], { type: 'application/pdf' });
      if (splitResultUrl) URL.revokeObjectURL(splitResultUrl);
      splitResultUrl = URL.createObjectURL(blob);
      $('pdfSplitMeta').textContent = '已提取 ' + indices.length + ' 页 · ' + formatBytes(blob.size);
      $('pdfSplitDownload').href = splitResultUrl;
      $('pdfSplitDownload').download = stripExt(splitPdfData.file.name) + '_提取' + indices.length + '页.pdf';
      $('pdfSplitResult').hidden = false;
      setStatus($('pdfSplitStatus'), '');
    } catch (err) {
      setStatus($('pdfSplitStatus'), err.message || String(err), true);
    } finally {
      btn.disabled = false;
    }
  });

  // TOOL 2C: Images to PDF
  let img2pdfFiles = [];
  let img2pdfUrl = null;

  function renderImg2PdfList() {
    const ul = $('img2pdfList');
    ul.innerHTML = '';
    img2pdfFiles.forEach((f, idx) => {
      const li = document.createElement('li');
      li.className = 'file-item';
      li.innerHTML =
        '<span class="item-idx">' + (idx + 1) + '</span>' +
        '<span class="item-title">' + f.name + '</span>' +
        '<span class="item-meta">' + formatBytes(f.size) + '</span>' +
        '<button type="button" class="mini-btn" data-del="' + idx + '">删</button>';
      ul.appendChild(li);
    });
    $('img2pdfActions').hidden = img2pdfFiles.length === 0;
  }

  $('img2pdfList').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-del]');
    if (!btn) return;
    img2pdfFiles.splice(Number(btn.dataset.del), 1);
    $('img2pdfResult').hidden = true;
    renderImg2PdfList();
  });

  wireDropzone($('img2pdfDropzone'), $('img2pdfInput'), $('img2pdfPickBtn'), (files) => {
    files.filter((f) => f.type.startsWith('image/')).forEach((f) => img2pdfFiles.push(f));
    $('img2pdfResult').hidden = true;
    setStatus($('img2pdfStatus'), '');
    renderImg2PdfList();
  });

  $('img2pdfClearBtn').addEventListener('click', () => {
    img2pdfFiles = [];
    if (img2pdfUrl) { URL.revokeObjectURL(img2pdfUrl); img2pdfUrl = null; }
    $('img2pdfResult').hidden = true;
    setStatus($('img2pdfStatus'), '');
    renderImg2PdfList();
  });

  function loadImageFromFile(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('无法读取图片：' + file.name)); };
      img.src = url;
    });
  }

  $('img2pdfRunBtn').addEventListener('click', async () => {
    if (!img2pdfFiles.length) return;
    const btn = $('img2pdfRunBtn');
    btn.disabled = true;
    setStatus($('img2pdfStatus'), '正在合成 ' + img2pdfFiles.length + ' 张图片为 PDF…', false);
    try {
      const pdfDoc = await window.PDFLib.PDFDocument.create();
      const A4_W = 595.28;
      const A4_H = 841.89;
      const margin = 24;

      for (const f of img2pdfFiles) {
        const imgEl = await loadImageFromFile(f);
        const c = document.createElement('canvas');
        c.width = imgEl.naturalWidth;
        c.height = imgEl.naturalHeight;
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, c.width, c.height);
        ctx.drawImage(imgEl, 0, 0);
        const jpgBytes = await new Promise((res) => c.toBlob((b) => b.arrayBuffer().then(res), 'image/jpeg', 0.92));
        const embedded = await pdfDoc.embedJpg(jpgBytes);
        const page = pdfDoc.addPage([A4_W, A4_H]);
        const maxW = A4_W - margin * 2;
        const maxH = A4_H - margin * 2;
        const scale = Math.min(maxW / embedded.width, maxH / embedded.height, 1);
        const w = embedded.width * scale;
        const h = embedded.height * scale;
        page.drawImage(embedded, {
          x: (A4_W - w) / 2,
          y: (A4_H - h) / 2,
          width: w,
          height: h
        });
      }

      const bytes = await pdfDoc.save();
      const blob = new Blob([bytes], { type: 'application/pdf' });
      if (img2pdfUrl) URL.revokeObjectURL(img2pdfUrl);
      img2pdfUrl = URL.createObjectURL(blob);
      $('img2pdfMeta').textContent = '共 ' + pdfDoc.getPageCount() + ' 页 · ' + formatBytes(blob.size);
      $('img2pdfDownload').href = img2pdfUrl;
      $('img2pdfDownload').download = '图片合成_' + pdfDoc.getPageCount() + '页.pdf';
      $('img2pdfResult').hidden = false;
      setStatus($('img2pdfStatus'), '');
    } catch (err) {
      setStatus($('img2pdfStatus'), '合成失败：' + (err.message || err), true);
    } finally {
      btn.disabled = false;
    }
  });

  // TOOL 3: Image Compress / Convert
  let imgState = null;
  let imgOutUrl = null;

  $('imgQuality').addEventListener('input', () => {
    $('imgQualityVal').textContent = $('imgQuality').value + '%';
  });

  wireDropzone($('imgDropzone'), $('imgInput'), $('imgPickBtn'), async (files) => {
    const f = files[0];
    if (!f || !f.type.startsWith('image/')) {
      setStatus($('imgStatus'), '请选择有效的图片文件（JPG / PNG / WebP）。', true);
      return;
    }
    try {
      const imgEl = await loadImageFromFile(f);
      imgState = { file: f, imgEl };
      const previewUrl = URL.createObjectURL(f);
      $('imgThumb').src = previewUrl;
      $('imgName').textContent = f.name;
      $('imgOrigMeta').textContent = imgEl.naturalWidth + '×' + imgEl.naturalHeight + ' · ' + formatBytes(f.size);
      $('imgDropzone').hidden = true;
      $('imgCard').hidden = false;
      $('imgResult').hidden = true;
      setStatus($('imgStatus'), '');
    } catch (err) {
      setStatus($('imgStatus'), err.message, true);
    }
  });

  $('imgClearBtn').addEventListener('click', () => {
    imgState = null;
    if (imgOutUrl) { URL.revokeObjectURL(imgOutUrl); imgOutUrl = null; }
    $('imgDropzone').hidden = false;
    $('imgCard').hidden = true;
    $('imgResult').hidden = true;
    setStatus($('imgStatus'), '');
  });

  $('imgRunBtn').addEventListener('click', async () => {
    if (!imgState) return;
    const btn = $('imgRunBtn');
    btn.disabled = true;
    setStatus($('imgStatus'), '正在重绘像素、清除 EXIF 并编码…', false);
    try {
      const mime = $('imgFormat').value;
      const maxW = Number($('imgMaxWidth').value);
      const quality = Number($('imgQuality').value) / 100;
      const { imgEl, file } = imgState;

      let w = imgEl.naturalWidth;
      let h = imgEl.naturalHeight;
      if (maxW > 0 && w > maxW) {
        h = Math.round((h * maxW) / w);
        w = maxW;
      }

      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (mime === 'image/jpeg') {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h);
      }
      ctx.drawImage(imgEl, 0, 0, w, h);

      const blob = await new Promise((resolve, reject) => {
        canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('编码失败'))), mime, quality);
      });

      if (imgOutUrl) URL.revokeObjectURL(imgOutUrl);
      imgOutUrl = URL.createObjectURL(blob);
      const ext = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg';
      const outName = stripExt(file.name) + '_处理.' + ext;
      const savedPct = Math.round((1 - blob.size / Math.max(1, file.size)) * 100);
      const deltaStr = savedPct >= 0 ? '体积减少 ' + savedPct + '%' : '体积变化 +' + Math.abs(savedPct) + '%';

      $('imgResultMeta').textContent = w + '×' + h + ' · ' + formatBytes(blob.size) + '（' + deltaStr + '）';
      $('imgDownload').href = imgOutUrl;
      $('imgDownload').download = outName;
      $('imgResult').hidden = false;
      setStatus($('imgStatus'), '');
    } catch (err) {
      setStatus($('imgStatus'), '处理失败：' + (err.message || err), true);
    } finally {
      btn.disabled = false;
    }
  });

  // TOOL 4: Audio Convert / Trim
  let audioState = null;
  let audioOutUrl = null;

  function floatTo16BitPCM(float32Array) {
    const out = new Int16Array(float32Array.length);
    for (let i = 0; i < float32Array.length; i++) {
      const s = Math.max(-1, Math.min(1, float32Array[i]));
      out[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
    }
    return out;
  }

  function encodeWavBlob(channelsData, sampleRate) {
    const numChannels = channelsData.length;
    const numSamples = channelsData[0].length;
    const bytesPerSample = 2;
    const blockAlign = numChannels * bytesPerSample;
    const dataSize = numSamples * blockAlign;
    const buffer = new ArrayBuffer(44 + dataSize);
    const view = new DataView(buffer);

    const writeStr = (off, str) => {
      for (let i = 0; i < str.length; i++) view.setUint8(off + i, str.charCodeAt(i));
    };
    writeStr(0, 'RIFF');
    view.setUint32(4, 36 + dataSize, true);
    writeStr(8, 'WAVE');
    writeStr(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, numChannels, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * blockAlign, true);
    view.setUint16(32, blockAlign, true);
    view.setUint16(34, 16, true);
    writeStr(36, 'data');
    view.setUint32(40, dataSize, true);

    let offset = 44;
    for (let i = 0; i < numSamples; i++) {
      for (let ch = 0; ch < numChannels; ch++) {
        const s = Math.max(-1, Math.min(1, channelsData[ch][i]));
        view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
        offset += 2;
      }
    }
    return new Blob([buffer], { type: 'audio/wav' });
  }

  function encodeMp3Blob(channelsData, sampleRate) {
    const numChannels = Math.min(2, channelsData.length);
    const encoder = new window.lamejs.Mp3Encoder(numChannels, sampleRate, 128);
    const left = floatTo16BitPCM(channelsData[0]);
    const right = numChannels === 2 ? floatTo16BitPCM(channelsData[1]) : null;
    const blockSize = 1152;
    const chunks = [];

    for (let i = 0; i < left.length; i += blockSize) {
      const lChunk = left.subarray(i, i + blockSize);
      const mp3buf = numChannels === 2
        ? encoder.encodeBuffer(lChunk, right.subarray(i, i + blockSize))
        : encoder.encodeBuffer(lChunk);
      if (mp3buf.length > 0) chunks.push(new Uint8Array(mp3buf));
    }
    const endBuf = encoder.flush();
    if (endBuf.length > 0) chunks.push(new Uint8Array(endBuf));
    return new Blob(chunks, { type: 'audio/mpeg' });
  }

  wireDropzone($('audioDropzone'), $('audioInput'), $('audioPickBtn'), async (files) => {
    const f = files[0];
    if (!f) return;
    setStatus($('audioStatus'), '正在本地解码音频波形…', false);
    try {
      const arrayBuf = await f.arrayBuffer();
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      const ctx = new AudioCtx();
      const audioBuf = await ctx.decodeAudioData(arrayBuf.slice(0));
      await ctx.close();

      audioState = { file: f, buffer: audioBuf };
      $('audioName').textContent = f.name;
      $('audioOrigMeta').textContent =
        audioBuf.duration.toFixed(1) + ' 秒 · ' +
        audioBuf.sampleRate + ' Hz · ' +
        audioBuf.numberOfChannels + ' 声道 · ' +
        formatBytes(f.size);
      $('audioStart').value = '0';
      $('audioEnd').value = audioBuf.duration.toFixed(1);
      $('audioEnd').max = audioBuf.duration.toFixed(1);
      $('audioDropzone').hidden = true;
      $('audioCard').hidden = false;
      $('audioResult').hidden = true;
      setStatus($('audioStatus'), '');
    } catch (err) {
      setStatus($('audioStatus'), '音频解码失败：请确认文件是常见音频格式（MP3/WAV/M4A/OGG）。', true);
    }
  });

  $('audioClearBtn').addEventListener('click', () => {
    audioState = null;
    if (audioOutUrl) { URL.revokeObjectURL(audioOutUrl); audioOutUrl = null; }
    $('audioDropzone').hidden = false;
    $('audioCard').hidden = true;
    $('audioResult').hidden = true;
    setStatus($('audioStatus'), '');
  });

  $('audioRunBtn').addEventListener('click', async () => {
    if (!audioState) return;
    const btn = $('audioRunBtn');
    btn.disabled = true;
    setStatus($('audioStatus'), '正在使用开源引擎编码音频…', false);
    try {
      const { file, buffer } = audioState;
      const fmt = $('audioFormat').value;
      const startSec = Math.max(0, Number($('audioStart').value) || 0);
      const endSec = Math.min(buffer.duration, Number($('audioEnd').value) || buffer.duration);
      if (endSec <= startSec) {
        throw new Error('结束时间必须大于开始时间');
      }
      const startSample = Math.floor(startSec * buffer.sampleRate);
      const endSample = Math.floor(endSec * buffer.sampleRate);
      const channels = [];
      for (let ch = 0; ch < Math.min(2, buffer.numberOfChannels); ch++) {
        channels.push(buffer.getChannelData(ch).slice(startSample, endSample));
      }

      await new Promise((r) => setTimeout(r, 30));

      const blob = fmt === 'mp3'
        ? encodeMp3Blob(channels, buffer.sampleRate)
        : encodeWavBlob(channels, buffer.sampleRate);

      if (audioOutUrl) URL.revokeObjectURL(audioOutUrl);
      audioOutUrl = URL.createObjectURL(blob);
      const outName = stripExt(file.name) + '_处理.' + fmt;
      $('audioPlayer').src = audioOutUrl;
      $('audioResultMeta').textContent = (endSec - startSec).toFixed(1) + ' 秒 · ' + fmt.toUpperCase() + ' · ' + formatBytes(blob.size);
      $('audioDownload').href = audioOutUrl;
      $('audioDownload').download = outName;
      $('audioResult').hidden = false;
      setStatus($('audioStatus'), '');
    } catch (err) {
      setStatus($('audioStatus'), '转换失败：' + (err.message || err), true);
    } finally {
      btn.disabled = false;
    }
  });
})();
