(function (global) {
  'use strict';
  const C = global.HallCore;

  // 1. Permanent QR Code Generator with Logo
  C.registerTool('qrcode', (stage) => {
    let logoImg = null;
    stage.innerHTML = `
      <div class="card">
        <div class="chip-row">
          <button type="button" class="chip-btn active" data-qm="url">🔗 链接 / 文本</button>
          <button type="button" class="chip-btn" data-qm="wifi">📶 寝室 / 实验室 WiFi 一键连</button>
        </div>
        <div id="qr_url_box">
          <label class="field"><span>输入网址或任意文字（静态纯编码，永不过期、无广告跳转）</span>
            <input type="text" id="qr_txt" value="https://ybxy.openai.chaoxing.com" />
          </label>
        </div>
        <div id="qr_wifi_box" class="grid-2" hidden>
          <label class="field"><span>WiFi 名称 (SSID)</span><input type="text" id="qr_ssid" placeholder="例如：Dorm-408-5G" /></label>
          <label class="field"><span>WiFi 密码</span><input type="text" id="qr_pwd" placeholder="输入密码" /></label>
        </div>
        <div class="grid-3">
          <label class="field"><span>码点颜色</span><input type="color" id="qr_fg" value="#131B26" /></label>
          <label class="field"><span>背景颜色</span><input type="color" id="qr_bg" value="#FFFFFF" /></label>
          <label class="field"><span>居中嵌 Logo（可选）</span>
            <div class="btn-row"><input type="file" id="qr_logo" accept="image/*" hidden /><button type="button" class="secondary-btn full" id="qr_lpick">选择校徽/Logo</button></div>
          </label>
        </div>
        <div style="display:flex;flex-direction:column;align-items:center;gap:8px">
          <canvas id="qr_cv" width="280" height="280" style="border:1px solid var(--border);border-radius:12px;background:#fff"></canvas>
          <div class="btn-row">
            <button type="button" class="primary-btn" id="qr_dl">下载高清 PNG（560×560）</button>
            <button type="button" class="ghost-btn" id="qr_clogo">清除 Logo</button>
          </div>
        </div>
      </div>
    `;
    const el = (id) => stage.querySelector('#' + id);
    let qmode = 'url';
    async function renderQr() {
      await C.ensureLibs(['qrcode']);
      const payload = qmode === 'wifi'
        ? `WIFI:T:WPA;S:${el('qr_ssid').value || 'CampusWiFi'};P:${el('qr_pwd').value || ''};;`
        : (el('qr_txt').value.trim() || '校园数字生活大厅');
      const qr = global.qrcode(0, 'H');
      qr.addData(payload, 'Byte');
      qr.make();
      const count = qr.getModuleCount();
      const size = 560, pad = 32;
      const cell = (size - pad * 2) / count;
      const cv = el('qr_cv'); cv.width = size; cv.height = size;
      cv.style.width = '240px'; cv.style.height = '240px';
      const ctx = cv.getContext('2d');
      ctx.fillStyle = el('qr_bg').value; ctx.fillRect(0, 0, size, size);
      ctx.fillStyle = el('qr_fg').value;
      for (let r = 0; r < count; r++) {
        for (let c = 0; c < count; c++) {
          if (qr.isDark(r, c)) ctx.fillRect(Math.floor(pad + c * cell), Math.floor(pad + r * cell), Math.ceil(cell), Math.ceil(cell));
        }
      }
      if (logoImg) {
        const ls = size * 0.22;
        const lx = (size - ls) / 2, ly = (size - ls) / 2;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.roundRect(lx - 8, ly - 8, ls + 16, ls + 16, 14); ctx.fill();
        ctx.drawImage(logoImg, lx, ly, ls, ls);
      }
    }
    stage.querySelectorAll('[data-qm]').forEach((b) => b.addEventListener('click', () => {
      stage.querySelectorAll('[data-qm]').forEach((x) => x.classList.remove('active'));
      b.classList.add('active'); qmode = b.dataset.qm;
      el('qr_url_box').hidden = qmode !== 'url'; el('qr_wifi_box').hidden = qmode !== 'wifi';
      renderQr();
    }));
    ['qr_txt', 'qr_ssid', 'qr_pwd', 'qr_fg', 'qr_bg'].forEach((id) => el(id).addEventListener('input', renderQr));
    el('qr_lpick').addEventListener('click', () => el('qr_logo').click());
    el('qr_logo').addEventListener('change', async () => {
      if (el('qr_logo').files[0]) { logoImg = await C.loadImageFromFile(el('qr_logo').files[0]); renderQr(); }
    });
    el('qr_clogo').addEventListener('click', () => { logoImg = null; renderQr(); });
    el('qr_dl').addEventListener('click', () => {
      el('qr_cv').toBlob((b) => C.triggerDownload(b, '高清二维码.png'), 'image/png');
    });
    renderQr();
  });

  // 2. LaTeX Formula Editor -> Transparent PNG (KaTeX)
  C.registerTool('latex', (stage) => {
    const SAMPLES = [
      ['最小二乘回归', 'a = \\frac{\\sum_{i=1}^{n}(x_i - \\bar{x})(y_i - \\bar{y})}{\\sum_{i=1}^{n}(x_i - \\bar{x})^2}, \\quad R^2 = 1 - \\frac{SS_{\\text{res}}}{SS_{\\text{tot}}}'],
      ['正态分布密度', 'f(x) = \\frac{1}{\\sigma\\sqrt{2\\pi}} e^{-\\frac{(x-\\mu)^2}{2\\sigma^2}}'],
      ['定积分分部', '\\int_a^b u\\,dv = \\Big[uv\\Big]_a^b - \\int_a^b v\\,du'],
      ['矩阵特征值', '\\det(A - \\lambda I) = \\begin{vmatrix} a_{11}-\\lambda & a_{12} \\\\ a_{21} & a_{22}-\\lambda \\end{vmatrix} = 0']
    ];
    stage.innerHTML = `
      <div class="card">
        <div class="card-title"><span>常用大学数学 / 统计公式模板</span></div>
        <div class="chip-row">${SAMPLES.map(([n], i) => `<button type="button" class="chip-btn" data-si="${i}">${n}</button>`).join('')}</div>
        <label class="field"><span>LaTeX 公式代码</span>
          <textarea id="lx_in" style="min-height:76px;font-family:monospace">${C.escHtml(SAMPLES[0][1])}</textarea>
        </label>
        <div class="grid-2">
          <label class="field"><span>导出字号</span><select id="lx_sz"><option value="22">标准 (22px)</option><option value="30" selected>PPT 高清 (30px)</option><option value="40">超大展板 (40px)</option></select></label>
          <label class="field"><span>导出背景</span><select id="lx_bg"><option value="transparent">透明底 PNG（直接贴 PPT）</option><option value="#ffffff">纯白底 PNG（贴 Word）</option></select></label>
        </div>
        <div class="preview-box" style="text-align:center;min-height:84px;display:flex;align-items:center;justify-content:center;background:#fff">
          <div id="lx_out" style="padding:10px 18px"></div>
        </div>
        <div class="status-bar" id="lx_err" hidden></div>
        <div class="btn-row">
          <button type="button" class="primary-btn full" id="lx_dl">导出高清公式 PNG</button>
          <button type="button" class="secondary-btn" id="lx_copy">复制 LaTeX 代码</button>
        </div>
      </div>
    `;
    const el = (id) => stage.querySelector('#' + id);
    async function render() {
      await C.ensureLibs(['katex']);
      el('lx_out').style.fontSize = el('lx_sz').value + 'px';
      try {
        global.katex.render(el('lx_in').value, el('lx_out'), { displayMode: true, throwOnError: true });
        C.setStatus(el('lx_err'), '');
      } catch (e) {
        C.setStatus(el('lx_err'), '语法提示：' + e.message, 'error');
      }
    }
    stage.querySelectorAll('[data-si]').forEach((b) => b.addEventListener('click', () => {
      el('lx_in').value = SAMPLES[Number(b.dataset.si)][1]; render();
    }));
    el('lx_in').addEventListener('input', render);
    el('lx_sz').addEventListener('change', render);
    el('lx_copy').addEventListener('click', () => C.copyText(el('lx_in').value));
    el('lx_dl').addEventListener('click', async () => {
      await C.ensureLibs(['html2canvas']);
      const bg = el('lx_bg').value === 'transparent' ? null : '#ffffff';
      const cv = await global.html2canvas(el('lx_out'), { scale: 3, backgroundColor: bg, logging: false });
      cv.toBlob((b) => C.triggerDownload(b, '数学公式.png'), 'image/png');
    });
    render();
  });

  // 3. Flowchart / Architecture / Mindmap (Mermaid)
  C.registerTool('diagram', (stage) => {
    const TPLS = {
      arch: `flowchart LR\n  A["大学生提出需求"] --> B{"AI 智能体意图识别"}\n  B -->|文档/PDF| C["开源本地工具卡片"]\n  B -->|数据/表格| D["Python 确定性沙箱"]\n  B -->|图片/OCR| E["原生视觉识别插件"]\n  C --> F["浏览器本地直出真文件"]\n  D --> F\n  E --> F`,
      mind: `mindmap\n  root((期末复习规划))\n    专业核心课\n      重点章节思维导图\n      历年真题错题复盘\n    课程论文与实验\n      实验数据线性拟合\n      GB/T 7714 文献校验\n    答辩与展示\n      核心架构图绘制\n      5分钟录屏彩排`,
      seq: `sequenceDiagram\n  participant S as 学生用户\n  participant AI as 校园数字生活大厅\n  participant T as 本地开源工具箱\n  S->>AI: 帮我把这份 30MB PDF 压到 5MB 以内\n  AI->>T: 唤起 pdf_compress 工具卡片\n  S->>T: 拖入本地 PDF（不上传云端）\n  T-->>S: 输出压缩后的真实 PDF 下载`
    };
    stage.innerHTML = `
      <div class="card">
        <div class="chip-row">
          <button type="button" class="chip-btn active" data-mt="arch">🔀 系统架构 / 流程图</button>
          <button type="button" class="chip-btn" data-mt="mind">🧠 思维导图</button>
          <button type="button" class="chip-btn" data-mt="seq">⏱️ 交互时序图</button>
        </div>
        <label class="field"><span>Mermaid 源码（修改后点击「渲染图形」，可直接放进论文和设计方案！）</span>
          <textarea id="dg_code" style="min-height:115px;font-family:monospace">${C.escHtml(TPLS.arch)}</textarea>
        </label>
        <div class="btn-row">
          <button type="button" class="primary-btn" id="dg_run">渲染图形</button>
          <button type="button" class="secondary-btn" id="dg_svg">导出矢量 SVG</button>
          <button type="button" class="secondary-btn" id="dg_png">导出高清 PNG</button>
        </div>
        <div class="status-bar" id="dg_st" hidden></div>
        <div class="preview-box" id="dg_pv" style="background:#fff;text-align:center"></div>
      </div>
    `;
    const el = (id) => stage.querySelector('#' + id);
    let lastSvg = '';

    async function drawDiagram() {
      C.setStatus(el('dg_st'), '正在加载 Mermaid 图形引擎…');
      try {
        await C.ensureLibs(['mermaid']);
        const id = 'mmd_' + Date.now();
        const { svg } = await global.mermaid.render(id, el('dg_code').value.trim());
        lastSvg = svg;
        el('dg_pv').innerHTML = svg;
        C.setStatus(el('dg_st'), '');
      } catch (e) {
        C.setStatus(el('dg_st'), '语法错误：' + (e.message || e), 'error');
      }
    }
    stage.querySelectorAll('[data-mt]').forEach((b) => b.addEventListener('click', () => {
      stage.querySelectorAll('[data-mt]').forEach((x) => x.classList.remove('active'));
      b.classList.add('active');
      el('dg_code').value = TPLS[b.dataset.mt];
      drawDiagram();
    }));
    el('dg_run').addEventListener('click', drawDiagram);
    el('dg_svg').addEventListener('click', () => {
      if (!lastSvg) return;
      C.triggerDownload(new Blob([lastSvg], { type: 'image/svg+xml;charset=utf-8' }), '流程图.svg');
    });
    el('dg_png').addEventListener('click', async () => {
      const svgEl = el('dg_pv').querySelector('svg');
      if (!svgEl) return;
      await C.ensureLibs(['html2canvas']);
      const cv = await global.html2canvas(el('dg_pv'), { scale: 2.5, backgroundColor: '#ffffff', logging: false });
      cv.toBlob((b) => C.triggerDownload(b, '流程图_高清.png'), 'image/png');
    });
    drawDiagram();
  });

  // 4. GB/T 7714-2015 Academic Citation Generator
  C.registerTool('citation', (stage) => {
    const saved = [];
    stage.innerHTML = `
      <div class="card">
        <div class="grid-2">
          <label class="field"><span>文献类型</span>
            <select id="ct_type">
              <option value="J">期刊论文 [J]</option>
              <option value="M">专著 / 教材 [M]</option>
              <option value="D">学位论文 [D]</option>
              <option value="EB">电子资源 / 网页 [EB/OL]</option>
            </select>
          </label>
          <label class="field"><span>作者（多位用逗号分隔，超3位自动加“等”）</span><input type="text" id="ct_author" placeholder="例如：张三, 李四" /></label>
        </div>
        <label class="field"><span>文献题名</span><input type="text" id="ct_title" placeholder="例如：生成式人工智能赋能高校智慧校园服务路径研究" /></label>
        <div class="grid-3">
          <label class="field"><span id="ct_src_lbl">期刊名</span><input type="text" id="ct_src" placeholder="例如：中国电化教育" /></label>
          <label class="field"><span>年份</span><input type="text" id="ct_year" value="2026" /></label>
          <label class="field"><span id="ct_extra_lbl">卷(期): 起止页码</span><input type="text" id="ct_extra" placeholder="例如：45(3): 12-19" /></label>
        </div>
        <div class="btn-row">
          <button type="button" class="primary-btn full" id="ct_add">按 GB/T 7714 生成并加入清单</button>
          <button type="button" class="secondary-btn" id="ct_copy">一键复制全部条目</button>
          <button type="button" class="ghost-btn" id="ct_clr">清空</button>
        </div>
        <div class="preview-box" id="ct_list" style="font-family:'SimSun','Songti SC',serif;line-height:1.8">
          <span class="dz-hint">生成后的国标参考文献条目将按 [1] [2] 自动编号列在这里…</span>
        </div>
      </div>
    `;
    const el = (id) => stage.querySelector('#' + id);
    el('ct_type').addEventListener('change', () => {
      const t = el('ct_type').value;
      el('ct_src_lbl').textContent = t === 'J' ? '期刊名' : t === 'M' ? '出版地: 出版社' : t === 'D' ? '保存地: 授予单位' : '网站/发布机构';
      el('ct_extra_lbl').textContent = t === 'J' ? '卷(期): 页码' : t === 'M' ? '引文页码（可选）' : t === 'D' ? '页码（可选）' : '访问链接 URL';
    });
    function fmtAuthors(raw) {
      const arr = raw.replace(/[，、;；]+/g, ',').split(',').map((s) => s.trim()).filter(Boolean);
      if (!arr.length) return '佚名';
      return arr.length > 3 ? arr.slice(0, 3).join(', ') + ', 等' : arr.join(', ');
    }
    function renderList() {
      if (!saved.length) { el('ct_list').innerHTML = '<span class="dz-hint">生成后的国标参考文献条目将按 [1] [2] 自动编号列在这里…</span>'; return; }
      el('ct_list').innerHTML = saved.map((s, i) => `<div>[${i + 1}] ${C.escHtml(s)}</div>`).join('');
    }
    el('ct_add').addEventListener('click', () => {
      const t = el('ct_type').value;
      const author = fmtAuthors(el('ct_author').value);
      const title = el('ct_title').value.trim();
      const src = el('ct_src').value.trim();
      const year = el('ct_year').value.trim() || '2026';
      const extra = el('ct_extra').value.trim();
      if (!title) { C.toast('请填写文献题名'); return; }
      let line = '';
      if (t === 'J') line = `${author}. ${title}[J]. ${src}, ${year}${extra ? ', ' + extra : ''}.`;
      else if (t === 'M') line = `${author}. ${title}[M]. ${src}, ${year}${extra ? ': ' + extra : ''}.`;
      else if (t === 'D') line = `${author}. ${title}[D]. ${src}, ${year}.`;
      else {
        const today = new Date().toISOString().slice(0, 10);
        line = `${author}. ${title}[EB/OL]. (${year})[${today}]. ${extra || src}.`;
      }
      saved.push(line);
      renderList();
      C.copyText(`[${saved.length}] ${line}`);
    });
    el('ct_copy').addEventListener('click', () => {
      if (!saved.length) { C.toast('清单为空'); return; }
      C.copyText(saved.map((s, i) => `[${i + 1}] ${s}`).join('\n'));
    });
    el('ct_clr').addEventListener('click', () => { saved.length = 0; renderList(); });
  });

  // 5. Anti-Distraction Pomodoro + Local Web Audio White Noise
  C.registerTool('pomodoro', (stage) => {
    let totalSec = 25 * 60, remain = 25 * 60, timer = null, running = false;
    let audioCtx = null, noiseNode = null, gainNode = null, noiseMode = 'off';

    stage.innerHTML = `
      <div class="card">
        <div class="chip-row" style="justify-content:center">
          <button type="button" class="chip-btn active" data-pm="25">🎯 经典专注 25 分钟</button>
          <button type="button" class="chip-btn" data-pm="50">🔥 深度自习 50 分钟</button>
          <button type="button" class="chip-btn" data-pm="5">☕ 短暂休息 5 分钟</button>
        </div>
        <div class="pomo-clock" id="po_clk">25:00</div>
        <div class="btn-row" style="justify-content:center">
          <button type="button" class="primary-btn" id="po_toggle">开始专注</button>
          <button type="button" class="secondary-btn" id="po_reset">重置</button>
        </div>
        <div style="border-top:1px solid var(--border);padding-top:10px;margin-top:4px">
          <div class="field" style="margin-bottom:6px"><span>纯本地实时合成环境白噪音（零外链音频，不切出手机分心）</span></div>
          <div class="chip-row" id="po_noises">
            <button type="button" class="chip-btn active" data-ns="off">🔇 静音</button>
            <button type="button" class="chip-btn" data-ns="rain">🌧️ 细雨白噪</button>
            <button type="button" class="chip-btn" data-ns="brown">📚 图书馆暖底噪</button>
            <button type="button" class="chip-btn" data-ns="wind">🍃 林间微风</button>
          </div>
          <label class="field" style="margin-top:8px"><span>白噪音音量</span><input type="range" id="po_vol" min="0" max="100" value="35" /></label>
        </div>
      </div>
    `;
    const el = (id) => stage.querySelector('#' + id);
    function paint() {
      el('po_clk').textContent = String(Math.floor(remain / 60)).padStart(2, '0') + ':' + String(remain % 60).padStart(2, '0');
    }
    function stopNoise() {
      if (noiseNode) { try { noiseNode.stop(); } catch (e) {} noiseNode = null; }
      if (audioCtx) { try { audioCtx.close(); } catch (e) {} audioCtx = null; }
    }
    function startNoise(mode) {
      stopNoise();
      noiseMode = mode;
      if (mode === 'off') return;
      const AC = global.AudioContext || global.webkitAudioContext;
      audioCtx = new AC();
      const len = audioCtx.sampleRate * 3;
      const buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
      const data = buf.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        if (mode === 'brown') {
          data[i] = (lastOut + 0.02 * white) / 1.02;
          lastOut = data[i];
          data[i] *= 3.2;
        } else {
          data[i] = white * 0.45;
        }
      }
      const src = audioCtx.createBufferSource();
      src.buffer = buf; src.loop = true;
      const filter = audioCtx.createBiquadFilter();
      filter.type = mode === 'wind' ? 'bandpass' : 'lowpass';
      filter.frequency.value = mode === 'rain' ? 1400 : mode === 'wind' ? 520 : 420;
      gainNode = audioCtx.createGain();
      gainNode.gain.value = (Number(el('po_vol').value) / 100) * 0.35;
      src.connect(filter); filter.connect(gainNode); gainNode.connect(audioCtx.destination);
      src.start();
      noiseNode = src;
    }

    stage.querySelectorAll('[data-pm]').forEach((b) => b.addEventListener('click', () => {
      stage.querySelectorAll('[data-pm]').forEach((x) => x.classList.remove('active'));
      b.classList.add('active');
      clearInterval(timer); running = false; el('po_toggle').textContent = '开始专注';
      totalSec = Number(b.dataset.pm) * 60; remain = totalSec; paint();
    }));
    el('po_toggle').addEventListener('click', () => {
      if (running) {
        clearInterval(timer); running = false; el('po_toggle').textContent = '继续专注';
      } else {
        running = true; el('po_toggle').textContent = '暂停';
        timer = setInterval(() => {
          remain--;
          paint();
          if (remain <= 0) {
            clearInterval(timer); running = false; el('po_toggle').textContent = '重新开始';
            C.toast('🎉 本轮专注时间到！休息一下吧');
          }
        }, 1000);
      }
    });
    el('po_reset').addEventListener('click', () => {
      clearInterval(timer); running = false; el('po_toggle').textContent = '开始专注';
      remain = totalSec; paint();
    });
    el('po_noises').addEventListener('click', (e) => {
      const b = e.target.closest('[data-ns]'); if (!b) return;
      el('po_noises').querySelectorAll('.chip-btn').forEach((x) => x.classList.remove('active'));
      b.classList.add('active');
      startNoise(b.dataset.ns);
    });
    el('po_vol').addEventListener('input', () => {
      if (gainNode) gainNode.gain.value = (Number(el('po_vol').value) / 100) * 0.35;
    });
    return () => { clearInterval(timer); stopNoise(); };
  });
})(window);
