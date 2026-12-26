(function (global) {
  'use strict';
  const C = global.HallCore;

  // Helper: render HTML element to multi-page A4 PDF using html2canvas + jsPDF
  async function htmlElementToPdfBlob(stageEl, quality) {
    const canvas = await global.html2canvas(stageEl, {
      scale: 2,
      useCORS: true,
      backgroundColor: '#ffffff',
      logging: false,
      windowWidth: 794
    });
    const { jsPDF } = global.jspdf;
    const pdf = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait', compress: true });
    const pageW = 210, pageH = 297, margin = 8;
    const contentW = pageW - margin * 2;
    const contentH = pageH - margin * 2;
    const pxPerMm = canvas.width / contentW;
    const sliceH = Math.floor(contentH * pxPerMm);
    const totalPages = Math.max(1, Math.ceil(canvas.height / sliceH));

    for (let i = 0; i < totalPages; i++) {
      if (i > 0) pdf.addPage();
      const sy = i * sliceH;
      const sh = Math.min(sliceH, canvas.height - sy);
      const pc = document.createElement('canvas');
      pc.width = canvas.width;
      pc.height = sh;
      const ctx = pc.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, pc.width, pc.height);
      ctx.drawImage(canvas, 0, sy, canvas.width, sh, 0, 0, canvas.width, sh);
      pdf.addImage(pc.toDataURL('image/jpeg', quality || 0.92), 'JPEG', margin, margin, contentW, sh / pxPerMm, undefined, 'FAST');
    }
    const blob = pdf.output('blob');
    return { blob, totalPages };
  }

  // 1. Word (.docx) -> PDF
  C.registerTool('docx2pdf', (stage) => {
    let selectedFile = null;
    let outUrl = null;
    stage.innerHTML = `
      <div class="dropzone" id="d_dz">
        <input type="file" id="d_in" accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document" hidden />
        <div class="dz-icon">📝</div>
        <div class="dz-title">点击选择或拖入 Word 文档（.docx）</div>
        <div class="dz-hint">保留段落、标题、表格与图片，原地生成真实可下载 PDF</div>
        <button type="button" class="primary-btn" id="d_pick">选择 .docx 文件</button>
      </div>
      <div class="card" id="d_card" hidden>
        <div class="file-meta">
          <span class="file-badge">DOCX</span>
          <div class="file-info"><div class="file-name" id="d_name"></div><div class="file-size" id="d_size"></div></div>
          <button type="button" class="ghost-btn" id="d_clear">重选</button>
        </div>
        <div class="btn-row"><button type="button" class="primary-btn full" id="d_run">立即转为真实 PDF</button></div>
      </div>
      <div class="status-bar" id="d_st" hidden></div>
      <div class="card" id="d_res" hidden>
        <div class="result-head"><span class="ok-badge">✓ 转换并校验完成</span><span class="file-size" id="d_meta"></span></div>
        <div class="file-name" id="d_rname"></div>
        <div class="btn-row">
          <a class="primary-btn full" id="d_dl" download>下载 PDF 文件</a>
          <button type="button" class="secondary-btn" id="d_pv">新窗口预览</button>
        </div>
      </div>
      <div class="offscreen-stage-wrap"><div id="d_stage" class="docx-stage"></div></div>
    `;
    const el = (id) => stage.querySelector('#' + id);
    C.wireDropzone(el('d_dz'), el('d_in'), el('d_pick'), (files) => {
      const f = files[0];
      if (!f) return;
      if (f.name.toLowerCase().endsWith('.doc') && !f.name.toLowerCase().endsWith('.docx')) {
        C.setStatus(el('d_st'), '暂不支持老旧二进制 .doc，请先用 Word/WPS 另存为 .docx 再转换。', 'error');
        return;
      }
      if (!f.name.toLowerCase().endsWith('.docx')) {
        C.setStatus(el('d_st'), '请选择有效的 .docx 文档。', 'error');
        return;
      }
      selectedFile = f;
      el('d_name').textContent = f.name;
      el('d_size').textContent = C.formatBytes(f.size);
      el('d_dz').hidden = true;
      el('d_card').hidden = false;
      el('d_res').hidden = true;
      C.setStatus(el('d_st'), '');
    });
    el('d_clear').addEventListener('click', () => {
      selectedFile = null;
      el('d_dz').hidden = false; el('d_card').hidden = true; el('d_res').hidden = true;
      C.setStatus(el('d_st'), '');
    });
    el('d_run').addEventListener('click', async () => {
      if (!selectedFile) return;
      el('d_run').disabled = true;
      el('d_res').hidden = true;
      C.setStatus(el('d_st'), '1/3 正在加载 docx-preview 并解析文档排版…');
      try {
        await C.ensureLibs(['docx-preview', 'html2canvas', 'jspdf']);
        const renderBox = el('d_stage');
        renderBox.innerHTML = '';
        await global.docx.renderAsync(await selectedFile.arrayBuffer(), renderBox, null, {
          className: 'docx', inWrapper: false, breakPages: true, useBase64URL: true
        });
        await new Promise((r) => setTimeout(r, 150));
        C.setStatus(el('d_st'), '2/3 正在高清渲染并封装为 A4 PDF…');
        const { blob, totalPages } = await htmlElementToPdfBlob(renderBox, 0.92);
        const head = String.fromCharCode(...new Uint8Array(await blob.slice(0, 5).arrayBuffer()));
        if (head !== '%PDF-') throw new Error('PDF 文件头校验失败');
        if (outUrl) URL.revokeObjectURL(outUrl);
        outUrl = URL.createObjectURL(blob);
        const outName = C.stripExt(selectedFile.name) + '.pdf';
        el('d_rname').textContent = outName;
        el('d_meta').textContent = totalPages + ' 页 · ' + C.formatBytes(blob.size);
        el('d_dl').href = outUrl;
        el('d_dl').download = outName;
        el('d_res').hidden = false;
        C.setStatus(el('d_st'), '');
      } catch (e) {
        C.setStatus(el('d_st'), '转换失败：' + (e.message || e), 'error');
      } finally {
        el('d_run').disabled = false;
      }
    });
    el('d_pv').addEventListener('click', () => { if (outUrl) window.open(outUrl, '_blank', 'noopener'); });
    return () => { if (outUrl) URL.revokeObjectURL(outUrl); };
  });

  // 2. Markdown -> PDF / HTML
  C.registerTool('md2pdf', (stage) => {
    const sample = `# 课程实验 / 项目设计报告\n\n## 一、项目背景与核心需求\n针对大学生在课程学习与日常事务中高频遇到的**文档格式不兼容、PDF超限、表格统计耗时**等痛点，整合开源工具实现零广告本地处理。\n\n## 二、核心功能清单\n| 模块 | 代表工具 | 开源引擎 |\n| --- | --- | --- |\n| 文档急救 | Word转PDF / PDF压缩与水印 | pdf-lib / pdf.js |\n| 图片证件照 | 智能换底与控KB裁剪 | HTML5 Canvas |\n| 数据统计 | 班委查漏与图表绘制 | SheetJS / Chart.js |\n\n> 提示：你可以直接导入 \`.md\` 文件，或在此粘贴 Markdown 文本，一键导出高清 A4 PDF 或独立 HTML。`;
    stage.innerHTML = `
      <div class="card">
        <div class="card-title">
          <span>Markdown 源码</span>
          <div class="btn-row">
            <input type="file" id="md_in" accept=".md,.markdown,.txt" hidden />
            <button type="button" class="mini-btn" id="md_pick">导入 .md 文件</button>
            <button type="button" class="mini-btn" id="md_sample">填充示例</button>
          </div>
        </div>
        <label class="field">
          <textarea id="md_text" style="min-height:130px"></textarea>
        </label>
        <div class="grid-2">
          <label class="field"><span>导出文件名</span><input type="text" id="md_fname" value="文档排版输出" /></label>
          <label class="field"><span>排版主题</span>
            <select id="md_theme">
              <option value="clean">学术清爽（黑字蓝标题）</option>
              <option value="paper">论文宋体（传统公文风格）</option>
            </select>
          </label>
        </div>
        <div class="btn-row">
          <button type="button" class="primary-btn full" id="md_pdf">导出高清 PDF</button>
          <button type="button" class="secondary-btn" id="md_html">导出 HTML</button>
        </div>
        <div class="status-bar" id="md_st" hidden></div>
      </div>
      <div class="card">
        <div class="card-title"><span>实时排版预览</span></div>
        <div class="md-preview" id="md_pv" style="max-height:280px;overflow:auto"></div>
      </div>
      <div class="offscreen-stage-wrap"><div id="md_stage" class="docx-stage md-preview"></div></div>
    `;
    const el = (id) => stage.querySelector('#' + id);
    el('md_text').value = sample;

    async function renderPreview() {
      await C.ensureLibs(['marked']);
      const html = global.marked.parse(el('md_text').value || '');
      const isPaper = el('md_theme').value === 'paper';
      el('md_pv').style.fontFamily = isPaper ? '"SimSun","Songti SC",serif' : '';
      el('md_pv').innerHTML = html;
    }
    el('md_text').addEventListener('input', renderPreview);
    el('md_theme').addEventListener('change', renderPreview);
    el('md_sample').addEventListener('click', () => { el('md_text').value = sample; renderPreview(); });
    el('md_pick').addEventListener('click', () => el('md_in').click());
    el('md_in').addEventListener('change', async () => {
      const f = el('md_in').files[0];
      if (!f) return;
      el('md_text').value = await f.text();
      el('md_fname').value = C.stripExt(f.name);
      renderPreview();
    });
    el('md_html').addEventListener('click', async () => {
      await renderPreview();
      const docHtml = `<!DOCTYPE html><html lang="zh-CN"><head><meta charset="UTF-8"><title>${C.escHtml(el('md_fname').value)}</title><style>body{max-width:800px;margin:32px auto;padding:0 20px;font-family:-apple-system,"PingFang SC","Microsoft YaHei",sans-serif;line-height:1.75;color:#1c2430}table{width:100%;border-collapse:collapse}th,td{border:1px solid #d5dbe5;padding:6px 8px}pre{background:#f3f5f9;padding:12px;border-radius:8px;overflow:auto}</style></head><body>${el('md_pv').innerHTML}</body></html>`;
      C.triggerDownload(new Blob([docHtml], { type: 'text/html;charset=utf-8' }), (el('md_fname').value || 'document') + '.html');
      C.toast('已导出 HTML');
    });
    el('md_pdf').addEventListener('click', async () => {
      el('md_pdf').disabled = true;
      C.setStatus(el('md_st'), '正在渲染 Markdown 并生成 A4 PDF…');
      try {
        await C.ensureLibs(['marked', 'html2canvas', 'jspdf']);
        const box = el('md_stage');
        box.style.fontFamily = el('md_theme').value === 'paper' ? '"SimSun","Songti SC",serif' : '"Microsoft YaHei","PingFang SC",sans-serif';
        box.innerHTML = global.marked.parse(el('md_text').value || '');
        const { blob, totalPages } = await htmlElementToPdfBlob(box, 0.92);
        C.triggerDownload(blob, (el('md_fname').value || 'document') + '.pdf');
        C.setStatus(el('md_st'), `导出成功：共 ${totalPages} 页 · ${C.formatBytes(blob.size)}`);
      } catch (e) {
        C.setStatus(el('md_st'), '导出失败：' + (e.message || e), 'error');
      } finally {
        el('md_pdf').disabled = false;
      }
    });
    renderPreview();
  });

  // 3. PDF Merge
  C.registerTool('pdf_merge', (stage) => {
    let items = [];
    let outUrl = null;
    stage.innerHTML = `
      <div class="dropzone compact" id="pm_dz">
        <input type="file" id="pm_in" accept=".pdf,application/pdf" multiple hidden />
        <div class="dz-icon">📚</div>
        <div class="dz-title">添加多份 PDF 文件（支持自由调整先后顺序）</div>
        <div class="dz-hint">例如：封面.pdf + 成绩单.pdf + 证书扫描件.pdf 一键拼成整份申报材料</div>
        <button type="button" class="primary-btn" id="pm_pick">添加 PDF 文件</button>
      </div>
      <ul class="file-list" id="pm_list"></ul>
      <div class="btn-row" id="pm_acts" hidden>
        <button type="button" class="primary-btn full" id="pm_run">开始合并 PDF</button>
        <button type="button" class="ghost-btn" id="pm_clear">清空</button>
      </div>
      <div class="status-bar" id="pm_st" hidden></div>
      <div class="card" id="pm_res" hidden>
        <div class="result-head"><span class="ok-badge">✓ 合并完成</span><span class="file-size" id="pm_meta"></span></div>
        <div class="btn-row"><a class="primary-btn full" id="pm_dl" download="合并结果.pdf">下载合并后的 PDF</a></div>
      </div>
    `;
    const el = (id) => stage.querySelector('#' + id);
    function renderList() {
      el('pm_list').innerHTML = items.map((it, i) => `
        <li class="file-item">
          <span class="item-idx">${i + 1}</span>
          <span class="item-title" title="${C.escHtml(it.file.name)}">${C.escHtml(it.file.name)}</span>
          <span class="item-meta">${it.pages} 页</span>
          <button type="button" class="mini-btn" data-act="up" data-i="${i}" ${i === 0 ? 'disabled' : ''}>上移</button>
          <button type="button" class="mini-btn" data-act="dn" data-i="${i}" ${i === items.length - 1 ? 'disabled' : ''}>下移</button>
          <button type="button" class="mini-btn" data-act="del" data-i="${i}">删</button>
        </li>`).join('');
      el('pm_acts').hidden = items.length === 0;
    }
    el('pm_list').addEventListener('click', (e) => {
      const b = e.target.closest('button[data-act]');
      if (!b) return;
      const i = Number(b.dataset.i), a = b.dataset.act;
      if (a === 'up' && i > 0) [items[i - 1], items[i]] = [items[i], items[i - 1]];
      else if (a === 'dn' && i < items.length - 1) [items[i + 1], items[i]] = [items[i], items[i + 1]];
      else if (a === 'del') items.splice(i, 1);
      el('pm_res').hidden = true;
      renderList();
    });
    C.wireDropzone(el('pm_dz'), el('pm_in'), el('pm_pick'), async (files) => {
      C.setStatus(el('pm_st'), '正在读取 PDF 页数…');
      await C.ensureLibs(['pdf-lib']);
      for (const f of files) {
        if (!f.name.toLowerCase().endsWith('.pdf')) continue;
        try {
          const bytes = await f.arrayBuffer();
          const doc = await global.PDFLib.PDFDocument.load(bytes);
          items.push({ file: f, bytes, pages: doc.getPageCount() });
        } catch (err) {
          C.setStatus(el('pm_st'), '读取失败（' + f.name + '）：可能是加密或损坏的 PDF。', 'error');
          return;
        }
      }
      C.setStatus(el('pm_st'), '');
      el('pm_res').hidden = true;
      renderList();
    });
    el('pm_clear').addEventListener('click', () => { items = []; el('pm_res').hidden = true; C.setStatus(el('pm_st'), ''); renderList(); });
    el('pm_run').addEventListener('click', async () => {
      if (items.length < 2) { C.setStatus(el('pm_st'), '请至少添加 2 份 PDF 再合并。', 'error'); return; }
      el('pm_run').disabled = true;
      C.setStatus(el('pm_st'), `正在使用 pdf-lib 合并 ${items.length} 份文档…`);
      try {
        await C.ensureLibs(['pdf-lib']);
        const outDoc = await global.PDFLib.PDFDocument.create();
        for (const it of items) {
          const src = await global.PDFLib.PDFDocument.load(it.bytes);
          (await outDoc.copyPages(src, src.getPageIndices())).forEach((p) => outDoc.addPage(p));
        }
        const blob = new Blob([await outDoc.save()], { type: 'application/pdf' });
        if (outUrl) URL.revokeObjectURL(outUrl);
        outUrl = URL.createObjectURL(blob);
        el('pm_meta').textContent = `共 ${outDoc.getPageCount()} 页 · ${C.formatBytes(blob.size)}`;
        el('pm_dl').href = outUrl;
        el('pm_dl').download = `合并结果_${outDoc.getPageCount()}页.pdf`;
        el('pm_res').hidden = false;
        C.setStatus(el('pm_st'), '');
      } catch (e) {
        C.setStatus(el('pm_st'), '合并失败：' + (e.message || e), 'error');
      } finally {
        el('pm_run').disabled = false;
      }
    });
    return () => { if (outUrl) URL.revokeObjectURL(outUrl); };
  });

  // 4. PDF Split
  C.registerTool('pdf_split', (stage) => {
    let pdfData = null;
    let outUrl = null;
    stage.innerHTML = `
      <div class="dropzone compact" id="ps_dz">
        <input type="file" id="ps_in" accept=".pdf,application/pdf" hidden />
        <div class="dz-icon">✂️</div>
        <div class="dz-title">选择要拆分或提取页面的 PDF</div>
        <div class="dz-hint">例如从 300 页教材中仅切出第 3 章（45-68页）拿去打印店省钱</div>
        <button type="button" class="primary-btn" id="ps_pick">选择 PDF 文件</button>
      </div>
      <div class="card" id="ps_card" hidden>
        <div class="file-meta">
          <span class="file-badge">PDF</span>
          <div class="file-info"><div class="file-name" id="ps_name"></div><div class="file-size" id="ps_pages"></div></div>
          <button type="button" class="ghost-btn" id="ps_clear">重选</button>
        </div>
        <label class="field">
          <span>提取页码范围（逗号分隔，支持区间，如 1-3, 5, 8-10）</span>
          <input type="text" id="ps_range" value="1" />
        </label>
        <div class="btn-row"><button type="button" class="primary-btn full" id="ps_run">提取并导出 PDF</button></div>
      </div>
      <div class="status-bar" id="ps_st" hidden></div>
      <div class="card" id="ps_res" hidden>
        <div class="result-head"><span class="ok-badge">✓ 拆分完成</span><span class="file-size" id="ps_meta"></span></div>
        <div class="btn-row"><a class="primary-btn full" id="ps_dl" download="拆分结果.pdf">下载提取后的 PDF</a></div>
      </div>
    `;
    const el = (id) => stage.querySelector('#' + id);
    function parseRanges(spec, maxP) {
      const out = [], seen = new Set();
      const parts = (spec || '').replace(/，/g, ',').split(',').map((s) => s.trim()).filter(Boolean);
      if (!parts.length) throw new Error('请输入要提取的页码');
      for (const part of parts) {
        if (part.includes('-')) {
          const [a, b] = part.split('-').map((x) => Number(x.trim()));
          if (!Number.isInteger(a) || !Number.isInteger(b) || a < 1 || b > maxP || a > b) throw new Error(`页码区间无效：${part}（合法范围 1-${maxP}）`);
          for (let p = a; p <= b; p++) if (!seen.has(p)) { seen.add(p); out.push(p - 1); }
        } else {
          const p = Number(part);
          if (!Number.isInteger(p) || p < 1 || p > maxP) throw new Error(`页码超出范围：${part}（合法范围 1-${maxP}）`);
          if (!seen.has(p)) { seen.add(p); out.push(p - 1); }
        }
      }
      return out;
    }
    C.wireDropzone(el('ps_dz'), el('ps_in'), el('ps_pick'), async (files) => {
      const f = files[0]; if (!f) return;
      try {
        await C.ensureLibs(['pdf-lib']);
        const bytes = await f.arrayBuffer();
        const doc = await global.PDFLib.PDFDocument.load(bytes);
        pdfData = { file: f, bytes, pages: doc.getPageCount() };
        el('ps_name').textContent = f.name;
        el('ps_pages').textContent = `共 ${pdfData.pages} 页 · ${C.formatBytes(f.size)}`;
        el('ps_range').value = pdfData.pages > 1 ? `1-${Math.min(2, pdfData.pages)}` : '1';
        el('ps_dz').hidden = true; el('ps_card').hidden = false; el('ps_res').hidden = true;
        C.setStatus(el('ps_st'), '');
      } catch (e) {
        C.setStatus(el('ps_st'), '无法读取该 PDF：可能是加密或损坏文件。', 'error');
      }
    });
    el('ps_clear').addEventListener('click', () => { pdfData = null; el('ps_dz').hidden = false; el('ps_card').hidden = true; el('ps_res').hidden = true; C.setStatus(el('ps_st'), ''); });
    el('ps_run').addEventListener('click', async () => {
      if (!pdfData) return;
      el('ps_run').disabled = true;
      try {
        const idx = parseRanges(el('ps_range').value, pdfData.pages);
        const src = await global.PDFLib.PDFDocument.load(pdfData.bytes);
        const out = await global.PDFLib.PDFDocument.create();
        (await out.copyPages(src, idx)).forEach((p) => out.addPage(p));
        const blob = new Blob([await out.save()], { type: 'application/pdf' });
        if (outUrl) URL.revokeObjectURL(outUrl);
        outUrl = URL.createObjectURL(blob);
        el('ps_meta').textContent = `已提取 ${idx.length} 页 · ${C.formatBytes(blob.size)}`;
        el('ps_dl').href = outUrl;
        el('ps_dl').download = `${C.stripExt(pdfData.file.name)}_提取${idx.length}页.pdf`;
        el('ps_res').hidden = false;
        C.setStatus(el('ps_st'), '');
      } catch (e) {
        C.setStatus(el('ps_st'), e.message || String(e), 'error');
      } finally {
        el('ps_run').disabled = false;
      }
    });
    return () => { if (outUrl) URL.revokeObjectURL(outUrl); };
  });

  // 5. Images -> PDF
  C.registerTool('img2pdf', (stage) => {
    let filesArr = [];
    let outUrl = null;
    stage.innerHTML = `
      <div class="dropzone compact" id="ip_dz">
        <input type="file" id="ip_in" accept="image/*" multiple hidden />
        <div class="dz-icon">🖼️</div>
        <div class="dz-title">选择 1 张或多张图片合成为 A4 PDF</div>
        <div class="dz-hint">支持奖状照片、手写实验记录、承诺书拍照，自由调顺序合成单份 PDF</div>
        <button type="button" class="primary-btn" id="ip_pick">添加图片</button>
      </div>
      <ul class="file-list" id="ip_list"></ul>
      <div class="btn-row" id="ip_acts" hidden>
        <button type="button" class="primary-btn full" id="ip_run">合成为 PDF</button>
        <button type="button" class="ghost-btn" id="ip_clear">清空</button>
      </div>
      <div class="status-bar" id="ip_st" hidden></div>
      <div class="card" id="ip_res" hidden>
        <div class="result-head"><span class="ok-badge">✓ 合成完成</span><span class="file-size" id="ip_meta"></span></div>
        <div class="btn-row"><a class="primary-btn full" id="ip_dl" download="图片合成.pdf">下载 PDF 文件</a></div>
      </div>
    `;
    const el = (id) => stage.querySelector('#' + id);
    function render() {
      el('ip_list').innerHTML = filesArr.map((f, i) => `
        <li class="file-item">
          <span class="item-idx">${i + 1}</span>
          <span class="item-title">${C.escHtml(f.name)}</span>
          <span class="item-meta">${C.formatBytes(f.size)}</span>
          <button type="button" class="mini-btn" data-act="up" data-i="${i}" ${i === 0 ? 'disabled' : ''}>上移</button>
          <button type="button" class="mini-btn" data-act="dn" data-i="${i}" ${i === filesArr.length - 1 ? 'disabled' : ''}>下移</button>
          <button type="button" class="mini-btn" data-act="del" data-i="${i}">删</button>
        </li>`).join('');
      el('ip_acts').hidden = filesArr.length === 0;
    }
    el('ip_list').addEventListener('click', (e) => {
      const b = e.target.closest('button[data-act]'); if (!b) return;
      const i = Number(b.dataset.i), a = b.dataset.act;
      if (a === 'up' && i > 0) [filesArr[i - 1], filesArr[i]] = [filesArr[i], filesArr[i - 1]];
      else if (a === 'dn' && i < filesArr.length - 1) [filesArr[i + 1], filesArr[i]] = [filesArr[i], filesArr[i + 1]];
      else if (a === 'del') filesArr.splice(i, 1);
      el('ip_res').hidden = true;
      render();
    });
    C.wireDropzone(el('ip_dz'), el('ip_in'), el('ip_pick'), (fs) => {
      fs.filter((f) => f.type.startsWith('image/')).forEach((f) => filesArr.push(f));
      el('ip_res').hidden = true;
      render();
    });
    el('ip_clear').addEventListener('click', () => { filesArr = []; el('ip_res').hidden = true; render(); });
    el('ip_run').addEventListener('click', async () => {
      if (!filesArr.length) return;
      el('ip_run').disabled = true;
      C.setStatus(el('ip_st'), `正在排版并合成 ${filesArr.length} 张图片…`);
      try {
        await C.ensureLibs(['pdf-lib']);
        const pdfDoc = await global.PDFLib.PDFDocument.create();
        const A4_W = 595.28, A4_H = 841.89, margin = 24;
        for (const f of filesArr) {
          const img = await C.loadImageFromFile(f);
          const c = document.createElement('canvas');
          c.width = img.naturalWidth; c.height = img.naturalHeight;
          const ctx = c.getContext('2d');
          ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height); ctx.drawImage(img, 0, 0);
          const jpgBytes = await new Promise((res) => c.toBlob((b) => b.arrayBuffer().then(res), 'image/jpeg', 0.92));
          const emb = await pdfDoc.embedJpg(jpgBytes);
          const page = pdfDoc.addPage([A4_W, A4_H]);
          const scale = Math.min((A4_W - margin * 2) / emb.width, (A4_H - margin * 2) / emb.height, 1);
          page.drawImage(emb, { x: (A4_W - emb.width * scale) / 2, y: (A4_H - emb.height * scale) / 2, width: emb.width * scale, height: emb.height * scale });
        }
        const blob = new Blob([await pdfDoc.save()], { type: 'application/pdf' });
        if (outUrl) URL.revokeObjectURL(outUrl);
        outUrl = URL.createObjectURL(blob);
        el('ip_meta').textContent = `共 ${pdfDoc.getPageCount()} 页 · ${C.formatBytes(blob.size)}`;
        el('ip_dl').href = outUrl;
        el('ip_dl').download = `图片合成_${pdfDoc.getPageCount()}页.pdf`;
        el('ip_res').hidden = false;
        C.setStatus(el('ip_st'), '');
      } catch (e) {
        C.setStatus(el('ip_st'), '合成失败：' + (e.message || e), 'error');
      } finally {
        el('ip_run').disabled = false;
      }
    });
    return () => { if (outUrl) URL.revokeObjectURL(outUrl); };
  });

  // 6. PDF Compress (pdf.js + jsPDF)
  C.registerTool('pdf_compress', (stage) => {
    let selectedFile = null;
    let outUrl = null;
    stage.innerHTML = `
      <div class="dropzone compact" id="pc_dz">
        <input type="file" id="pc_in" accept=".pdf,application/pdf" hidden />
        <div class="dz-icon">🗜️</div>
        <div class="dz-title">选择需要压缩体积的 PDF 文件</div>
        <div class="dz-hint">轻松应对教务/比赛系统 5MB、10MB 上传大小限制，免 WPS 会员</div>
        <button type="button" class="primary-btn" id="pc_pick">选择 PDF 文件</button>
      </div>
      <div class="card" id="pc_card" hidden>
        <div class="file-meta">
          <span class="file-badge">PDF</span>
          <div class="file-info"><div class="file-name" id="pc_name"></div><div class="file-size" id="pc_size"></div></div>
          <button type="button" class="ghost-btn" id="pc_clear">重选</button>
        </div>
        <div class="grid-2">
          <label class="field"><span>压缩档位</span>
            <select id="pc_level">
              <option value="high">轻度压缩（清晰度优先 · 150 DPI / 82%）</option>
              <option value="mid" selected>平衡推荐（清晰与体积兼顾 · 120 DPI / 68%）</option>
              <option value="low">极限瘦身（专治超大扫描件 · 96 DPI / 50%）</option>
            </select>
          </label>
          <label class="field"><span>色彩模式</span>
            <select id="pc_gray">
              <option value="color" selected>保留原彩色</option>
              <option value="gray">灰度黑白（黑白打印/纯文字更小）</option>
            </select>
          </label>
        </div>
        <div class="btn-row"><button type="button" class="primary-btn full" id="pc_run">开始本地压缩 PDF</button></div>
      </div>
      <div class="status-bar" id="pc_st" hidden></div>
      <div class="card" id="pc_res" hidden>
        <div class="result-head"><span class="ok-badge">✓ 压缩完成</span><span class="file-size" id="pc_meta"></span></div>
        <div class="btn-row"><a class="primary-btn full" id="pc_dl" download>下载压缩后的 PDF</a></div>
      </div>
    `;
    const el = (id) => stage.querySelector('#' + id);
    C.wireDropzone(el('pc_dz'), el('pc_in'), el('pc_pick'), (fs) => {
      const f = fs[0]; if (!f || !f.name.toLowerCase().endsWith('.pdf')) return;
      selectedFile = f;
      el('pc_name').textContent = f.name;
      el('pc_size').textContent = '原始大小：' + C.formatBytes(f.size);
      el('pc_dz').hidden = true; el('pc_card').hidden = false; el('pc_res').hidden = true;
      C.setStatus(el('pc_st'), '');
    });
    el('pc_clear').addEventListener('click', () => { selectedFile = null; el('pc_dz').hidden = false; el('pc_card').hidden = true; el('pc_res').hidden = true; C.setStatus(el('pc_st'), ''); });
    el('pc_run').addEventListener('click', async () => {
      if (!selectedFile) return;
      el('pc_run').disabled = true;
      el('pc_res').hidden = true;
      C.setStatus(el('pc_st'), '正在加载开源 PDF.js 解析页面…');
      try {
        await C.ensureLibs(['pdfjs', 'jspdf']);
        const preset = { high: [150 / 72, 0.82], mid: [120 / 72, 0.68], low: [96 / 72, 0.5] }[el('pc_level').value];
        const isGray = el('pc_gray').value === 'gray';
        const pdfDoc = await global.pdfjsLib.getDocument({ data: new Uint8Array(await selectedFile.arrayBuffer()) }).promise;
        const total = pdfDoc.numPages;
        const { jsPDF } = global.jspdf;
        let outPdf = null;

        for (let p = 1; p <= total; p++) {
          C.setStatus(el('pc_st'), `正在压缩第 ${p} / ${total} 页…`);
          const page = await pdfDoc.getPage(p);
          const vp1 = page.getViewport({ scale: 1 });
          const vp = page.getViewport({ scale: preset[0] });
          const canvas = document.createElement('canvas');
          canvas.width = Math.round(vp.width);
          canvas.height = Math.round(vp.height);
          const ctx = canvas.getContext('2d');
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          await page.render({ canvasContext: ctx, viewport: vp }).promise;

          if (isGray) {
            const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const d = imgData.data;
            for (let i = 0; i < d.length; i += 4) {
              const g = d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114;
              d[i] = d[i + 1] = d[i + 2] = g;
            }
            ctx.putImageData(imgData, 0, 0);
          }
          const wMm = vp1.width * 0.352778;
          const hMm = vp1.height * 0.352778;
          const orient = wMm > hMm ? 'landscape' : 'portrait';
          if (!outPdf) outPdf = new jsPDF({ unit: 'mm', format: [wMm, hMm], orientation: orient, compress: true });
          else outPdf.addPage([wMm, hMm], orient);
          outPdf.addImage(canvas.toDataURL('image/jpeg', preset[1]), 'JPEG', 0, 0, wMm, hMm, undefined, 'FAST');
        }
        const blob = outPdf.output('blob');
        if (outUrl) URL.revokeObjectURL(outUrl);
        outUrl = URL.createObjectURL(blob);
        const pct = Math.round((1 - blob.size / Math.max(1, selectedFile.size)) * 100);
        const delta = pct >= 0 ? `体积减少 ${pct}%` : `原文件已极小（+${Math.abs(pct)}%）`;
        el('pc_meta').textContent = `${total} 页 · ${C.formatBytes(selectedFile.size)} → ${C.formatBytes(blob.size)}（${delta}）`;
        el('pc_dl').href = outUrl;
        el('pc_dl').download = C.stripExt(selectedFile.name) + '_压缩.pdf';
        el('pc_res').hidden = false;
        C.setStatus(el('pc_st'), '');
      } catch (e) {
        C.setStatus(el('pc_st'), '压缩失败：' + (e.message || e), 'error');
      } finally {
        el('pc_run').disabled = false;
      }
    });
    return () => { if (outUrl) URL.revokeObjectURL(outUrl); };
  });

  // 7. PDF -> Images / Long Image
  C.registerTool('pdf2img', (stage) => {
    let selectedFile = null;
    stage.innerHTML = `
      <div class="dropzone compact" id="p2i_dz">
        <input type="file" id="p2i_in" accept=".pdf,application/pdf" hidden />
        <div class="dz-icon">📜</div>
        <div class="dz-title">选择要转图片的 PDF 文档</div>
        <div class="dz-hint">把学院通知、手册 PDF 一键拼成高清长图，直接发群聊/朋友圈免下载</div>
        <button type="button" class="primary-btn" id="p2i_pick">选择 PDF 文件</button>
      </div>
      <div class="card" id="p2i_card" hidden>
        <div class="file-meta">
          <span class="file-badge">PDF</span>
          <div class="file-info"><div class="file-name" id="p2i_name"></div><div class="file-size" id="p2i_size"></div></div>
          <button type="button" class="ghost-btn" id="p2i_clear">重选</button>
        </div>
        <div class="grid-2">
          <label class="field"><span>导出方式</span>
            <select id="p2i_mode">
              <option value="long" selected>拼接成一张高清长图（PNG/JPG）</option>
              <option value="zip">逐页转高清图并打包 ZIP</option>
            </select>
          </label>
          <label class="field"><span>清晰度倍率</span>
            <select id="p2i_scale">
              <option value="1.5">标准高清（1.5x）</option>
              <option value="2" selected>超清推荐（2.0x）</option>
            </select>
          </label>
        </div>
        <div class="btn-row"><button type="button" class="primary-btn full" id="p2i_run">开始渲染转换</button></div>
      </div>
      <div class="status-bar" id="p2i_st" hidden></div>
      <div class="card" id="p2i_res" hidden>
        <div class="result-head"><span class="ok-badge">✓ 转换完成</span><span class="file-size" id="p2i_meta"></span></div>
        <div class="preview-box" id="p2i_pv"></div>
        <div class="btn-row"><button type="button" class="primary-btn full" id="p2i_dl">下载结果文件</button></div>
      </div>
    `;
    const el = (id) => stage.querySelector('#' + id);
    let resultBlob = null, resultName = '';
    C.wireDropzone(el('p2i_dz'), el('p2i_in'), el('p2i_pick'), (fs) => {
      const f = fs[0]; if (!f || !f.name.toLowerCase().endsWith('.pdf')) return;
      selectedFile = f;
      el('p2i_name').textContent = f.name;
      el('p2i_size').textContent = C.formatBytes(f.size);
      el('p2i_dz').hidden = true; el('p2i_card').hidden = false; el('p2i_res').hidden = true;
    });
    el('p2i_clear').addEventListener('click', () => { selectedFile = null; el('p2i_dz').hidden = false; el('p2i_card').hidden = true; el('p2i_res').hidden = true; C.setStatus(el('p2i_st'), ''); });
    el('p2i_run').addEventListener('click', async () => {
      if (!selectedFile) return;
      el('p2i_run').disabled = true;
      el('p2i_res').hidden = true;
      C.setStatus(el('p2i_st'), '正在渲染 PDF 页面…');
      try {
        await C.ensureLibs(['pdfjs', 'jszip']);
        const mode = el('p2i_mode').value;
        const scale = Number(el('p2i_scale').value);
        const pdf = await global.pdfjsLib.getDocument({ data: new Uint8Array(await selectedFile.arrayBuffer()) }).promise;
        const maxPages = mode === 'long' ? Math.min(pdf.numPages, 25) : pdf.numPages;
        const canvases = [];
        for (let p = 1; p <= maxPages; p++) {
          C.setStatus(el('p2i_st'), `正在渲染第 ${p} / ${maxPages} 页…`);
          const page = await pdf.getPage(p);
          const vp = page.getViewport({ scale });
          const c = document.createElement('canvas');
          c.width = Math.round(vp.width); c.height = Math.round(vp.height);
          const ctx = c.getContext('2d');
          ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
          await page.render({ canvasContext: ctx, viewport: vp }).promise;
          canvases.push(c);
        }
        el('p2i_pv').innerHTML = '';
        if (mode === 'long') {
          const maxW = Math.max(...canvases.map((c) => c.width));
          const gap = 8;
          const totalH = canvases.reduce((s, c) => s + c.height, 0) + gap * (canvases.length - 1);
          const outC = document.createElement('canvas');
          outC.width = maxW; outC.height = totalH;
          const octx = outC.getContext('2d');
          octx.fillStyle = '#e5e9f0'; octx.fillRect(0, 0, maxW, totalH);
          let y = 0;
          for (const c of canvases) { octx.drawImage(c, Math.round((maxW - c.width) / 2), y); y += c.height + gap; }
          resultBlob = await new Promise((res) => outC.toBlob(res, 'image/jpeg', 0.92));
          resultName = C.stripExt(selectedFile.name) + '_长图.jpg';
          const img = document.createElement('img');
          img.src = URL.createObjectURL(resultBlob);
          el('p2i_pv').appendChild(img);
          el('p2i_meta').textContent = `${maxPages} 页拼接 · ${maxW}×${totalH}px · ${C.formatBytes(resultBlob.size)}`;
        } else {
          const zip = new global.JSZip();
          for (let i = 0; i < canvases.length; i++) {
            const b = await new Promise((res) => canvases[i].toBlob(res, 'image/png'));
            zip.file(`第${String(i + 1).padStart(2, '0')}页.png`, b);
          }
          resultBlob = await zip.generateAsync({ type: 'blob' });
          resultName = C.stripExt(selectedFile.name) + '_逐页图.zip';
          const thumb = document.createElement('img');
          thumb.src = canvases[0].toDataURL('image/png');
          el('p2i_pv').appendChild(thumb);
          el('p2i_meta').textContent = `共 ${canvases.length} 张 PNG 已打包 · ${C.formatBytes(resultBlob.size)}`;
        }
        el('p2i_res').hidden = false;
        C.setStatus(el('p2i_st'), '');
      } catch (e) {
        C.setStatus(el('p2i_st'), '转换失败：' + (e.message || e), 'error');
      } finally {
        el('p2i_run').disabled = false;
      }
    });
    el('p2i_dl').addEventListener('click', () => { if (resultBlob) C.triggerDownload(resultBlob, resultName); });
  });

  // 8. PDF Watermark + Page Numbers (Chinese-safe via transparent Canvas PNG stamp)
  C.registerTool('pdf_watermark', (stage) => {
    let selectedFile = null;
    let outUrl = null;
    stage.innerHTML = `
      <div class="dropzone compact" id="pw_dz">
        <input type="file" id="pw_in" accept=".pdf,application/pdf" hidden />
        <div class="dz-icon">🛡️</div>
        <div class="dz-title">选择需要加防盗水印或页码的 PDF</div>
        <div class="dz-hint">身份证/学生证扫描件打斜向防盗水印，纯中文高清渲染绝不乱码</div>
        <button type="button" class="primary-btn" id="pw_pick">选择 PDF 文件</button>
      </div>
      <div class="card" id="pw_card" hidden>
        <div class="file-meta">
          <span class="file-badge">PDF</span>
          <div class="file-info"><div class="file-name" id="pw_name"></div><div class="file-size" id="pw_size"></div></div>
          <button type="button" class="ghost-btn" id="pw_clear">重选</button>
        </div>
        <label class="field">
          <span>水印文字（留空则只加页码）</span>
          <input type="text" id="pw_text" value="仅供本次报名审核使用，他用无效" />
        </label>
        <div class="chip-row">
          <button type="button" class="chip-btn" data-wm="仅供本次报名审核使用，他用无效">报名防盗</button>
          <button type="button" class="chip-btn" data-wm="仅限实习入职办理使用，复印无效">实习证件</button>
          <button type="button" class="chip-btn" data-wm="匿名评审稿 · 请勿外传">匿名评审稿</button>
        </div>
        <div class="grid-3">
          <label class="field"><span>透明度：<strong id="pw_op_v">22%</strong></span><input type="range" id="pw_op" min="8" max="60" value="22" /></label>
          <label class="field"><span>水印颜色</span><input type="color" id="pw_col" value="#2b3a55" /></label>
          <label class="field"><span>底部页码</span>
            <select id="pw_pn">
              <option value="yes" selected>自动添加页码（1 / N）</option>
              <option value="no">不添加页码</option>
            </select>
          </label>
        </div>
        <div class="btn-row"><button type="button" class="primary-btn full" id="pw_run">生成水印 PDF</button></div>
      </div>
      <div class="status-bar" id="pw_st" hidden></div>
      <div class="card" id="pw_res" hidden>
        <div class="result-head"><span class="ok-badge">✓ 水印添加完成</span><span class="file-size" id="pw_meta"></span></div>
        <div class="btn-row"><a class="primary-btn full" id="pw_dl" download>下载加水印 PDF</a></div>
      </div>
    `;
    const el = (id) => stage.querySelector('#' + id);
    el('pw_op').addEventListener('input', () => { el('pw_op_v').textContent = el('pw_op').value + '%'; });
    stage.querySelectorAll('[data-wm]').forEach((b) => b.addEventListener('click', () => { el('pw_text').value = b.dataset.wm; }));
    C.wireDropzone(el('pw_dz'), el('pw_in'), el('pw_pick'), (fs) => {
      const f = fs[0]; if (!f || !f.name.toLowerCase().endsWith('.pdf')) return;
      selectedFile = f;
      el('pw_name').textContent = f.name;
      el('pw_size').textContent = C.formatBytes(f.size);
      el('pw_dz').hidden = true; el('pw_card').hidden = false; el('pw_res').hidden = true;
    });
    el('pw_clear').addEventListener('click', () => { selectedFile = null; el('pw_dz').hidden = false; el('pw_card').hidden = true; el('pw_res').hidden = true; C.setStatus(el('pw_st'), ''); });

    function makeTextPng(text, color, opacity, tileW, tileH) {
      const c = document.createElement('canvas');
      c.width = tileW; c.height = tileH;
      const ctx = c.getContext('2d');
      ctx.save();
      ctx.globalAlpha = opacity;
      ctx.fillStyle = color;
      ctx.font = 'bold 28px "Microsoft YaHei","PingFang SC",sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let row = 0; row < 4; row++) {
        for (let col = 0; col < 2; col++) {
          ctx.save();
          ctx.translate((col + 0.5) * (tileW / 2), (row + 0.5) * (tileH / 4));
          ctx.rotate(-Math.PI / 6);
          ctx.fillText(text, 0, 0);
          ctx.restore();
        }
      }
      ctx.restore();
      return new Promise((res) => c.toBlob((b) => b.arrayBuffer().then(res), 'image/png'));
    }

    el('pw_run').addEventListener('click', async () => {
      if (!selectedFile) return;
      el('pw_run').disabled = true;
      C.setStatus(el('pw_st'), '正在渲染防盗水印并写入 PDF…');
      try {
        await C.ensureLibs(['pdf-lib']);
        const pdfDoc = await global.PDFLib.PDFDocument.load(await selectedFile.arrayBuffer());
        const wmText = el('pw_text').value.trim();
        const opacity = Number(el('pw_op').value) / 100;
        const color = el('pw_col').value;
        const addPn = el('pw_pn').value === 'yes';
        const pages = pdfDoc.getPages();
        let wmImg = null;
        if (wmText) {
          wmImg = await pdfDoc.embedPng(await makeTextPng(wmText, color, opacity, 1190, 1684));
        }
        const font = addPn ? await pdfDoc.embedFont(global.PDFLib.StandardFonts.Helvetica) : null;
        pages.forEach((page, i) => {
          const { width, height } = page.getSize();
          if (wmImg) page.drawImage(wmImg, { x: 0, y: 0, width, height });
          if (addPn && font) {
            const label = `${i + 1} / ${pages.length}`;
            const tw = font.widthOfTextAtSize(label, 10);
            page.drawText(label, { x: (width - tw) / 2, y: 18, size: 10, font, color: global.PDFLib.rgb(0.35, 0.4, 0.48) });
          }
        });
        const blob = new Blob([await pdfDoc.save()], { type: 'application/pdf' });
        if (outUrl) URL.revokeObjectURL(outUrl);
        outUrl = URL.createObjectURL(blob);
        el('pw_meta').textContent = `共 ${pages.length} 页 · ${C.formatBytes(blob.size)}`;
        el('pw_dl').href = outUrl;
        el('pw_dl').download = C.stripExt(selectedFile.name) + '_水印.pdf';
        el('pw_res').hidden = false;
        C.setStatus(el('pw_st'), '');
      } catch (e) {
        C.setStatus(el('pw_st'), '处理失败：' + (e.message || e), 'error');
      } finally {
        el('pw_run').disabled = false;
      }
    });
    return () => { if (outUrl) URL.revokeObjectURL(outUrl); };
  });
})(window);
