(function (global) {
  'use strict';
  const C = global.HallCore;

  // 1. 万能证件照制作（换底色 + 考证像素裁剪 + 指定 KB 二分压缩）
  C.registerTool('idphoto', (stage) => {
    const PRESETS = {
      '1inch':   { label: '一寸标准 (295×413)', w: 295, h: 413, maxKb: 100 },
      '2inch':   { label: '二寸标准 (413×579)', w: 413, h: 579, maxKb: 150 },
      'cet':     { label: '四六级报名 (240×320, ≤100KB)', w: 240, h: 320, maxKb: 95 },
      'ntce':    { label: '教师资格证 (295×413, ≤190KB)', w: 295, h: 413, maxKb: 185 },
      'ncre':    { label: '计算机/普通话 (390×567, ≤100KB)', w: 390, h: 567, maxKb: 95 },
      'passport':{ label: '小二寸/护照 (390×567)', w: 390, h: 567, maxKb: 150 }
    };
    let srcImg = null, bgTargetRgb = [67, 142, 219], sampleRgb = null;
    stage.innerHTML = `
      <div class="dropzone compact" id="id_dz">
        <input type="file" id="id_in" accept="image/*" hidden />
        <div class="dz-icon">🪪</div>
        <div class="dz-title">拖入或选择人像正面照（建议纯色背景）</div>
        <div class="dz-hint">本地智能换蓝/红/白底 + 一寸/二寸/四六级/教资标准像素 + 控 KB 压缩，肖像绝不上传云端</div>
        <button type="button" class="primary-btn" id="id_pick">选择人像照片</button>
      </div>
      <div class="card" id="id_card" hidden>
        <div class="grid-2">
          <div style="display:flex;flex-direction:column;align-items:center;gap:6px">
            <canvas id="id_cv" style="max-height:240px;border:1px solid var(--border);border-radius:10px;cursor:crosshair"></canvas>
            <span class="dz-hint">提示：可直接点击预览图背景处重新吸取原底色</span>
          </div>
          <div style="display:flex;flex-direction:column;gap:8px">
            <label class="field"><span>考试/证件规格</span>
              <select id="id_preset">${Object.entries(PRESETS).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join('')}</select>
            </label>
            <div class="field"><span>目标底色</span>
              <div class="chip-row" id="id_colors">
                <button type="button" class="chip-btn active" data-rgb="67,142,219">🔵 证件蓝</button>
                <button type="button" class="chip-btn" data-rgb="217,43,43">🔴 证件红</button>
                <button type="button" class="chip-btn" data-rgb="255,255,255">⚪ 纯白底</button>
                <button type="button" class="chip-btn" data-rgb="keep">保留原底</button>
              </div>
            </div>
            <label class="field"><span>抠底容差：<strong id="id_tol_v">36</strong>（背景没换净调大，边缘吃进头发调小）</span>
              <input type="range" id="id_tol" min="10" max="90" value="36" />
            </label>
            <div class="grid-2">
              <label class="field"><span>缩放：<strong id="id_zoom_v">100%</strong></span><input type="range" id="id_zoom" min="70" max="180" value="100" /></label>
              <label class="field"><span>上下微调</span><input type="range" id="id_oy" min="-100" max="100" value="0" /></label>
            </div>
            <label class="field"><span>体积上限（KB，0 表示不限）</span>
              <input type="number" id="id_kb" value="100" min="0" max="2000" />
            </label>
          </div>
        </div>
        <div class="btn-row">
          <button type="button" class="primary-btn full" id="id_dl">生成并下载标准证件照 (.jpg)</button>
          <button type="button" class="ghost-btn" id="id_clear">换一张</button>
        </div>
        <div class="status-bar" id="id_st" hidden></div>
      </div>
    `;
    const el = (id) => stage.querySelector('#' + id);

    function sampleCorners(ctx, w, h) {
      const pts = [[4, 4], [w - 5, 4], [Math.floor(w * 0.15), 4], [Math.floor(w * 0.85), 4]];
      let r = 0, g = 0, b = 0;
      for (const [x, y] of pts) {
        const d = ctx.getImageData(x, y, 1, 1).data;
        r += d[0]; g += d[1]; b += d[2];
      }
      return [Math.round(r / pts.length), Math.round(g / pts.length), Math.round(b / pts.length)];
    }

    function renderIdPhoto() {
      if (!srcImg) return;
      const spec = PRESETS[el('id_preset').value];
      const cv = el('id_cv');
      cv.width = spec.w; cv.height = spec.h;
      const ctx = cv.getContext('2d', { willReadFrequently: true });
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, spec.w, spec.h);

      const zoom = Number(el('id_zoom').value) / 100;
      const oy = Number(el('id_oy').value);
      const baseScale = Math.max(spec.w / srcImg.naturalWidth, spec.h / srcImg.naturalHeight);
      const dw = srcImg.naturalWidth * baseScale * zoom;
      const dh = srcImg.naturalHeight * baseScale * zoom;
      const dx = (spec.w - dw) / 2;
      const dy = (spec.h - dh) / 2 + oy;
      ctx.drawImage(srcImg, dx, dy, dw, dh);

      if (!bgTargetRgb) return; // keep original
      const imgData = ctx.getImageData(0, 0, spec.w, spec.h);
      const data = imgData.data;
      if (!sampleRgb) sampleRgb = sampleCorners(ctx, spec.w, spec.h);
      const [sr, sg, sb] = sampleRgb;
      const [tr, tg, tb] = bgTargetRgb;
      const tol = Number(el('id_tol').value);
      const soft = tol + 16;

      // Flood-fill from top/left/right border pixels so clothes matching background color aren't wrongly replaced!
      const w = spec.w, h = spec.h;
      const visited = new Uint8Array(w * h);
      const alphaBg = new Float32Array(w * h);
      const queue = new Int32Array(w * h);
      let head = 0, tail = 0;

      function distAt(idx) {
        const o = idx * 4;
        const dr = data[o] - sr, dg = data[o + 1] - sg, db = data[o + 2] - sb;
        return Math.sqrt(dr * dr * 0.3 + dg * dg * 0.59 + db * db * 0.11) * 1.65;
      }

      function push(x, y) {
        if (x < 0 || x >= w || y < 0 || y >= h) return;
        const idx = y * w + x;
        if (visited[idx]) return;
        const d = distAt(idx);
        if (d <= soft) {
          visited[idx] = 1;
          alphaBg[idx] = d <= tol ? 1 : (soft - d) / (soft - tol);
          queue[tail++] = idx;
        }
      }

      for (let x = 0; x < w; x++) { push(x, 0); push(x, 1); }
      for (let y = 0; y < Math.floor(h * 0.85); y++) { push(0, y); push(w - 1, y); }

      while (head < tail) {
        const idx = queue[head++];
        const x = idx % w, y = (idx - x) / w;
        if (alphaBg[idx] > 0.25) {
          push(x - 1, y); push(x + 1, y); push(x, y - 1); push(x, y + 1);
        }
      }

      for (let idx = 0; idx < w * h; idx++) {
        const a = alphaBg[idx];
        if (a > 0) {
          const o = idx * 4;
          data[o]     = Math.round(data[o]     * (1 - a) + tr * a);
          data[o + 1] = Math.round(data[o + 1] * (1 - a) + tg * a);
          data[o + 2] = Math.round(data[o + 2] * (1 - a) + tb * a);
        }
      }
      ctx.putImageData(imgData, 0, 0);
    }

    C.wireDropzone(el('id_dz'), el('id_in'), el('id_pick'), async (fs) => {
      const f = fs[0]; if (!f || !f.type.startsWith('image/')) return;
      try {
        srcImg = await C.loadImageFromFile(f);
        sampleRgb = null;
        el('id_dz').hidden = true; el('id_card').hidden = false;
        renderIdPhoto();
      } catch (e) { C.toast(e.message); }
    });

    el('id_cv').addEventListener('click', (e) => {
      if (!srcImg) return;
      const rect = el('id_cv').getBoundingClientRect();
      const x = Math.floor((e.clientX - rect.left) * (el('id_cv').width / rect.width));
      const y = Math.floor((e.clientY - rect.top) * (el('id_cv').height / rect.height));
      // Temporarily render raw to pick original background pixel
      const prevTarget = bgTargetRgb; bgTargetRgb = null;
      renderIdPhoto();
      const d = el('id_cv').getContext('2d').getImageData(x, y, 1, 1).data;
      sampleRgb = [d[0], d[1], d[2]];
      bgTargetRgb = prevTarget;
      renderIdPhoto();
      C.toast('已重新吸取背景基准色');
    });

    el('id_colors').addEventListener('click', (e) => {
      const b = e.target.closest('[data-rgb]'); if (!b) return;
      el('id_colors').querySelectorAll('.chip-btn').forEach((x) => x.classList.remove('active'));
      b.classList.add('active');
      bgTargetRgb = b.dataset.rgb === 'keep' ? null : b.dataset.rgb.split(',').map(Number);
      renderIdPhoto();
    });
    el('id_preset').addEventListener('change', () => {
      el('id_kb').value = PRESETS[el('id_preset').value].maxKb;
      renderIdPhoto();
    });
    el('id_tol').addEventListener('input', () => { el('id_tol_v').textContent = el('id_tol').value; renderIdPhoto(); });
    el('id_zoom').addEventListener('input', () => { el('id_zoom_v').textContent = el('id_zoom').value + '%'; renderIdPhoto(); });
    el('id_oy').addEventListener('input', renderIdPhoto);
    el('id_clear').addEventListener('click', () => { srcImg = null; el('id_dz').hidden = false; el('id_card').hidden = true; });

    el('id_dl').addEventListener('click', async () => {
      if (!srcImg) return;
      const cv = el('id_cv');
      const maxKb = Number(el('id_kb').value) || 0;
      let blob = await new Promise((res) => cv.toBlob(res, 'image/jpeg', 0.94));
      if (maxKb > 0 && blob.size > maxKb * 1024) {
        let lo = 0.25, hi = 0.93, best = blob;
        for (let step = 0; step < 8; step++) {
          const mid = (lo + hi) / 2;
          const b = await new Promise((res) => cv.toBlob(res, 'image/jpeg', mid));
          if (b.size <= maxKb * 1024) { best = b; lo = mid; } else { hi = mid; }
        }
        blob = best;
      }
      const spec = PRESETS[el('id_preset').value];
      const fname = `证件照_${spec.w}x${spec.h}_${Math.round(blob.size / 1024)}KB.jpg`;
      C.triggerDownload(blob, fname);
      C.setStatus(el('id_st'), `已生成：${spec.w}×${spec.h} px · ${C.formatBytes(blob.size)}（已自动清除 EXIF 隐私）`);
    });
  });

  // 2. Image Compress / Convert / Strip EXIF (Batch supported!)
  C.registerTool('image', (stage) => {
    let filesArr = [];
    stage.innerHTML = `
      <div class="dropzone compact" id="im_dz">
        <input type="file" id="im_in" accept="image/*" multiple hidden />
        <div class="dz-icon">🖼️</div>
        <div class="dz-title">选择单张或多张图片（批量压缩 / 互转 / 去 EXIF 隐私）</div>
        <div class="dz-hint">重绘像素自动剔除 GPS 定位与相机型号，支持 JPG / WebP / PNG</div>
        <button type="button" class="primary-btn" id="im_pick">选择图片</button>
      </div>
      <div class="card" id="im_card" hidden>
        <ul class="file-list" id="im_list"></ul>
        <div class="grid-3">
          <label class="field"><span>输出格式</span>
            <select id="im_fmt">
              <option value="image/jpeg">JPEG（体积更小）</option>
              <option value="image/webp">WebP（高压缩）</option>
              <option value="image/png">PNG（无损透明）</option>
            </select>
          </label>
          <label class="field"><span>最大宽度</span>
            <select id="im_mw">
              <option value="0">保持原尺寸</option>
              <option value="1920">1920 px</option>
              <option value="1280" selected>1280 px</option>
              <option value="800">800 px</option>
            </select>
          </label>
          <label class="field"><span>画质：<strong id="im_qv">82%</strong></span><input type="range" id="im_q" min="20" max="100" value="82" /></label>
        </div>
        <div class="btn-row">
          <button type="button" class="primary-btn full" id="im_run">开始本地处理</button>
          <button type="button" class="ghost-btn" id="im_clear">清空</button>
        </div>
      </div>
      <div class="status-bar" id="im_st" hidden></div>
    `;
    const el = (id) => stage.querySelector('#' + id);
    el('im_q').addEventListener('input', () => { el('im_qv').textContent = el('im_q').value + '%'; });
    function renderList() {
      el('im_list').innerHTML = filesArr.map((f, i) => `
        <li class="file-item"><span class="item-idx">${i + 1}</span><span class="item-title">${C.escHtml(f.name)}</span><span class="item-meta">${C.formatBytes(f.size)}</span><button type="button" class="mini-btn" data-del="${i}">删</button></li>`).join('');
      el('im_card').hidden = filesArr.length === 0;
    }
    el('im_list').addEventListener('click', (e) => {
      const b = e.target.closest('[data-del]'); if (!b) return;
      filesArr.splice(Number(b.dataset.del), 1); renderList();
    });
    C.wireDropzone(el('im_dz'), el('im_in'), el('im_pick'), (fs) => {
      fs.filter((f) => f.type.startsWith('image/')).forEach((f) => filesArr.push(f));
      renderList();
    });
    el('im_clear').addEventListener('click', () => { filesArr = []; renderList(); C.setStatus(el('im_st'), ''); });
    el('im_run').addEventListener('click', async () => {
      if (!filesArr.length) return;
      el('im_run').disabled = true;
      C.setStatus(el('im_st'), '正在处理图片并剥离 EXIF…');
      try {
        const mime = el('im_fmt').value;
        const maxW = Number(el('im_mw').value);
        const q = Number(el('im_q').value) / 100;
        const ext = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg';
        let origTotal = 0, outTotal = 0;
        const results = [];
        for (const f of filesArr) {
          origTotal += f.size;
          const img = await C.loadImageFromFile(f);
          let w = img.naturalWidth, h = img.naturalHeight;
          if (maxW > 0 && w > maxW) { h = Math.round(h * maxW / w); w = maxW; }
          const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
          const ctx = cv.getContext('2d');
          if (mime === 'image/jpeg') { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h); }
          ctx.drawImage(img, 0, 0, w, h);
          const blob = await new Promise((res) => cv.toBlob(res, mime, q));
          outTotal += blob.size;
          results.push({ name: C.stripExt(f.name) + '_处理.' + ext, blob });
        }
        if (results.length === 1) {
          C.triggerDownload(results[0].blob, results[0].name);
        } else {
          await C.ensureLibs(['jszip']);
          const zip = new global.JSZip();
          results.forEach((r) => zip.file(r.name, r.blob));
          C.triggerDownload(await zip.generateAsync({ type: 'blob' }), `批量图片处理_${results.length}张.zip`);
        }
        const pct = Math.round((1 - outTotal / Math.max(1, origTotal)) * 100);
        C.setStatus(el('im_st'), `完成 ${results.length} 张：${C.formatBytes(origTotal)} → ${C.formatBytes(outTotal)}（${pct >= 0 ? '瘦身 ' + pct + '%' : '+' + Math.abs(pct) + '%'}），EXIF 已清除`);
      } catch (e) {
        C.setStatus(el('im_st'), '处理失败：' + (e.message || e), 'error');
      } finally {
        el('im_run').disabled = false;
      }
    });
  });

  // 3. Long Image Stitch & 9-Grid Splitter
  C.registerTool('img_stitch', (stage) => {
    let stitchFiles = [], gridFile = null;
    stage.innerHTML = `
      <div class="chip-row">
        <button type="button" class="chip-btn active" data-sm="stitch">🧩 多图拼长图（竖拼 / 横拼）</button>
        <button type="button" class="chip-btn" data-sm="grid">🔲 朋友圈九宫格切图（打包 ZIP）</button>
      </div>
      <div id="sm_stitch" class="card">
        <div class="dropzone compact" id="st_dz">
          <input type="file" id="st_in" accept="image/*" multiple hidden />
          <div class="dz-title">添加多张截图 / 笔记照片拼成无缝长图</div>
          <button type="button" class="primary-btn" id="st_pick">添加图片</button>
        </div>
        <ul class="file-list" id="st_list"></ul>
        <div class="grid-2">
          <label class="field"><span>拼接方向</span><select id="st_dir"><option value="v">纵向竖拼长图</option><option value="h">横向对比拼图</option></select></label>
          <label class="field"><span>图片间距（px）</span><input type="number" id="st_gap" value="6" min="0" max="60" /></label>
        </div>
        <div class="btn-row">
          <button type="button" class="primary-btn full" id="st_run">生成拼接长图</button>
          <button type="button" class="ghost-btn" id="st_clear">清空</button>
        </div>
        <div class="preview-box" id="st_pv" hidden></div>
      </div>
      <div id="sm_grid" class="card" hidden>
        <div class="dropzone compact" id="gr_dz">
          <input type="file" id="gr_in" accept="image/*" hidden />
          <div class="dz-title">选择 1 张校园风景 / 活动照切为标准 3×3 九宫格</div>
          <button type="button" class="primary-btn" id="gr_pick">选择图片</button>
        </div>
        <div id="gr_pv" style="display:grid;grid-template-columns:repeat(3,1fr);gap:4px;max-width:300px;margin:0 auto" hidden></div>
        <div class="btn-row" id="gr_acts" hidden>
          <button type="button" class="primary-btn full" id="gr_dl">打包下载 9 张切片 (.zip)</button>
        </div>
      </div>
      <div class="status-bar" id="sm_st" hidden></div>
    `;
    const el = (id) => stage.querySelector('#' + id);
    stage.querySelectorAll('[data-sm]').forEach((b) => b.addEventListener('click', () => {
      stage.querySelectorAll('[data-sm]').forEach((x) => x.classList.remove('active'));
      b.classList.add('active');
      el('sm_stitch').hidden = b.dataset.sm !== 'stitch';
      el('sm_grid').hidden = b.dataset.sm !== 'grid';
      C.setStatus(el('sm_st'), '');
    }));

    function renderStitchList() {
      el('st_list').innerHTML = stitchFiles.map((f, i) => `
        <li class="file-item"><span class="item-idx">${i + 1}</span><span class="item-title">${C.escHtml(f.name)}</span>
        <button type="button" class="mini-btn" data-a="up" data-i="${i}" ${i === 0 ? 'disabled' : ''}>上移</button>
        <button type="button" class="mini-btn" data-a="del" data-i="${i}">删</button></li>`).join('');
    }
    el('st_list').addEventListener('click', (e) => {
      const b = e.target.closest('button[data-a]'); if (!b) return;
      const i = Number(b.dataset.i);
      if (b.dataset.a === 'up' && i > 0) [stitchFiles[i - 1], stitchFiles[i]] = [stitchFiles[i], stitchFiles[i - 1]];
      else if (b.dataset.a === 'del') stitchFiles.splice(i, 1);
      renderStitchList();
    });
    C.wireDropzone(el('st_dz'), el('st_in'), el('st_pick'), (fs) => {
      fs.filter((f) => f.type.startsWith('image/')).forEach((f) => stitchFiles.push(f));
      renderStitchList();
    });
    el('st_clear').addEventListener('click', () => { stitchFiles = []; renderStitchList(); el('st_pv').hidden = true; });
    el('st_run').addEventListener('click', async () => {
      if (stitchFiles.length < 2) { C.setStatus(el('sm_st'), '请至少添加 2 张图片。', 'error'); return; }
      const imgs = [];
      for (const f of stitchFiles) imgs.push(await C.loadImageFromFile(f));
      const dir = el('st_dir').value;
      const gap = Number(el('st_gap').value) || 0;
      const cv = document.createElement('canvas');
      if (dir === 'v') {
        const targetW = Math.min(1200, Math.max(...imgs.map((x) => x.naturalWidth)));
        const hs = imgs.map((x) => Math.round(x.naturalHeight * (targetW / x.naturalWidth)));
        cv.width = targetW; cv.height = hs.reduce((a, b) => a + b, 0) + gap * (imgs.length - 1);
        const ctx = cv.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cv.width, cv.height);
        let y = 0;
        imgs.forEach((im, idx) => { ctx.drawImage(im, 0, y, targetW, hs[idx]); y += hs[idx] + gap; });
      } else {
        const targetH = Math.min(900, Math.max(...imgs.map((x) => x.naturalHeight)));
        const ws = imgs.map((x) => Math.round(x.naturalWidth * (targetH / x.naturalHeight)));
        cv.height = targetH; cv.width = ws.reduce((a, b) => a + b, 0) + gap * (imgs.length - 1);
        const ctx = cv.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cv.width, cv.height);
        let x = 0;
        imgs.forEach((im, idx) => { ctx.drawImage(im, x, 0, ws[idx], targetH); x += ws[idx] + gap; });
      }
      const blob = await new Promise((res) => cv.toBlob(res, 'image/jpeg', 0.92));
      C.triggerDownload(blob, `拼接长图_${imgs.length}张.jpg`);
      el('st_pv').innerHTML = '';
      const preview = document.createElement('img'); preview.src = URL.createObjectURL(blob);
      el('st_pv').appendChild(preview); el('st_pv').hidden = false;
      C.setStatus(el('sm_st'), `拼接完成并已下载：${cv.width}×${cv.height} px · ${C.formatBytes(blob.size)}`);
    });

    let gridBlobs = [];
    C.wireDropzone(el('gr_dz'), el('gr_in'), el('gr_pick'), async (fs) => {
      const f = fs[0]; if (!f || !f.type.startsWith('image/')) return;
      gridFile = f;
      const img = await C.loadImageFromFile(f);
      const side = Math.min(img.naturalWidth, img.naturalHeight);
      const sx = Math.floor((img.naturalWidth - side) / 2);
      const sy = Math.floor((img.naturalHeight - side) / 2);
      const cell = Math.floor(side / 3);
      gridBlobs = [];
      el('gr_pv').innerHTML = '';
      for (let r = 0; r < 3; r++) {
        for (let col = 0; col < 3; col++) {
          const c = document.createElement('canvas'); c.width = cell; c.height = cell;
          c.getContext('2d').drawImage(img, sx + col * cell, sy + r * cell, cell, cell, 0, 0, cell, cell);
          const b = await new Promise((res) => c.toBlob(res, 'image/jpeg', 0.94));
          gridBlobs.push({ name: `九宫格_${r * 3 + col + 1}.jpg`, blob: b });
          const im = document.createElement('img'); im.src = URL.createObjectURL(b); im.style.width = '100%'; im.style.borderRadius = '4px';
          el('gr_pv').appendChild(im);
        }
      }
      el('gr_pv').hidden = false; el('gr_acts').hidden = false;
      C.setStatus(el('sm_st'), `已居中裁切为 9 张 ${cell}×${cell} px 正方形切片`);
    });
    el('gr_dl').addEventListener('click', async () => {
      if (!gridBlobs.length) return;
      await C.ensureLibs(['jszip']);
      const zip = new global.JSZip();
      gridBlobs.forEach((g) => zip.file(g.name, g.blob));
      C.triggerDownload(await zip.generateAsync({ type: 'blob' }), C.stripExt(gridFile.name) + '_九宫格.zip');
    });
  });

  // 4. Poster Palette Extractor + WCAG Contrast Checker
  C.registerTool('color_wcag', (stage) => {
    stage.innerHTML = `
      <div class="card">
        <div class="card-title"><span>1. PPT / 海报文字可读性校验（WCAG 2.1）</span></div>
        <div class="grid-2">
          <label class="field"><span>文字颜色</span><div class="range-pair"><input type="color" id="cw_fg" value="#1D3557" style="width:52px" /><input type="text" id="cw_fg_t" value="#1D3557" /></div></label>
          <label class="field"><span>背景颜色</span><div class="range-pair"><input type="color" id="cw_bg" value="#F1FAEE" style="width:52px" /><input type="text" id="cw_bg_t" value="#F1FAEE" /></div></label>
        </div>
        <div id="cw_box" style="border-radius:12px;padding:16px;text-align:center;border:1px solid var(--border)">
          <div style="font-size:20px;font-weight:800">宜宾学院 · 期末汇报与答辩大标题</div>
          <div style="font-size:13px;margin-top:4px">正文示例：确保后排同学与评委在教室强光投影下依然一眼看清。</div>
        </div>
        <div id="cw_res" class="result-head"></div>
      </div>
      <div class="card">
        <div class="card-title"><span>2. 上传参考海报/图片自动提取 6 色主色卡</span></div>
        <div class="dropzone compact" id="cw_dz">
          <input type="file" id="cw_in" accept="image/*" hidden />
          <div class="dz-title">拖入你喜欢的海报 / PPT 截图，一键吸出配色方案</div>
          <button type="button" class="secondary-btn" id="cw_pick">选择参考图片</button>
        </div>
        <div class="swatch-grid" id="cw_swatches" hidden></div>
      </div>
    `;
    const el = (id) => stage.querySelector('#' + id);
    function hexToRgb(hex) {
      const m = /^#?([0-9a-f]{6})$/i.exec((hex || '').trim());
      if (!m) return null;
      const n = parseInt(m[1], 16);
      return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    }
    function luma([r, g, b]) {
      const f = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
      return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
    }
    function ratio(c1, c2) {
      const l1 = luma(c1), l2 = luma(c2);
      return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
    }
    function updateWcag() {
      const fg = hexToRgb(el('cw_fg_t').value), bg = hexToRgb(el('cw_bg_t').value);
      if (!fg || !bg) return;
      el('cw_box').style.color = el('cw_fg_t').value;
      el('cw_box').style.background = el('cw_bg_t').value;
      const r = ratio(fg, bg);
      const badge = r >= 7 ? '<span class="ok-badge">AAA 极佳清晰</span>'
        : r >= 4.5 ? '<span class="ok-badge">AA 合格（正文/大字均清晰）</span>'
        : r >= 3 ? '<span class="warn-badge">仅大字合格（正文偏淡）</span>'
        : '<span class="err-badge">不合格（投影仪大概率看不清）</span>';
      let tip = '';
      if (r < 4.5) {
        const rb = ratio([0, 0, 0], bg), rw = ratio([255, 255, 255], bg);
        tip = rb > rw ? ` · 建议文字改用深黑 #111111 (${rb.toFixed(1)}:1)` : ` · 建议文字改用纯白 #FFFFFF (${rw.toFixed(1)}:1)`;
      }
      el('cw_res').innerHTML = `${badge}<span class="file-size">对比度：<strong>${r.toFixed(2)} : 1</strong>${tip}</span>`;
    }
    ['fg', 'bg'].forEach((k) => {
      el('cw_' + k).addEventListener('input', () => { el('cw_' + k + '_t').value = el('cw_' + k).value.toUpperCase(); updateWcag(); });
      el('cw_' + k + '_t').addEventListener('input', () => { if (hexToRgb(el('cw_' + k + '_t').value)) { el('cw_' + k).value = el('cw_' + k + '_t').value; updateWcag(); } });
    });
    updateWcag();

    C.wireDropzone(el('cw_dz'), el('cw_in'), el('cw_pick'), async (fs) => {
      const f = fs[0]; if (!f) return;
      const img = await C.loadImageFromFile(f);
      const cv = document.createElement('canvas'); cv.width = 64; cv.height = 64;
      const ctx = cv.getContext('2d'); ctx.drawImage(img, 0, 0, 64, 64);
      const d = ctx.getImageData(0, 0, 64, 64).data;
      const buckets = {};
      for (let i = 0; i < d.length; i += 4) {
        const r = Math.round(d[i] / 24) * 24, g = Math.round(d[i + 1] / 24) * 24, b = Math.round(d[i + 2] / 24) * 24;
        const key = `${Math.min(255, r)},${Math.min(255, g)},${Math.min(255, b)}`;
        buckets[key] = (buckets[key] || 0) + 1;
      }
      const sorted = Object.entries(buckets).sort((a, b) => b[1] - a[1]).map(([k]) => k.split(',').map(Number));
      const picked = [];
      for (const rgb of sorted) {
        if (picked.every((p) => Math.hypot(p[0] - rgb[0], p[1] - rgb[1], p[2] - rgb[2]) > 55)) {
          picked.push(rgb);
          if (picked.length >= 6) break;
        }
      }
      el('cw_swatches').innerHTML = picked.map(([r, g, b]) => {
        const hex = '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase();
        return `<div class="swatch-item" data-hex="${hex}" title="点击复制色号"><div class="swatch-color" style="background:${hex}"></div><div class="swatch-hex">${hex}</div></div>`;
      }).join('');
      el('cw_swatches').hidden = false;
    });
    el('cw_swatches').addEventListener('click', (e) => {
      const it = e.target.closest('[data-hex]'); if (!it) return;
      C.copyText(it.dataset.hex);
      el('cw_fg').value = el('cw_fg_t').value = it.dataset.hex;
      updateWcag();
    });
  });
})(window);
