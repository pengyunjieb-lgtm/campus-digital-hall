(function (global) {
  'use strict';
  const C = global.HallCore;

  // 1. 班委花名册查漏比对
  C.registerTool('roster_diff', (stage) => {
    stage.innerHTML = `
      <div class="card">
        <div class="card-title">
          <span>班委 / 学委收作业查漏神器</span>
          <button type="button" class="mini-btn" id="rd_demo">填入演示名单</button>
        </div>
        <div class="grid-2">
          <label class="field">
            <span>全班应交花名册（每行一个姓名或学号，支持逗号/空格分隔）</span>
            <textarea id="rd_all" placeholder="张三&#10;李四&#10;王五&#10;赵六"></textarea>
          </label>
          <label class="field">
            <span>实际已提交名单（可直接粘贴收集表或文件名列表）</span>
            <textarea id="rd_sub" placeholder="张三&#10;张三&#10;王五&#10;陈七"></textarea>
          </label>
        </div>
        <div class="btn-row">
          <button type="button" class="primary-btn full" id="rd_run">1 秒比对查漏</button>
          <button type="button" class="secondary-btn" id="rd_copy" hidden>复制群聊催交文案</button>
          <button type="button" class="secondary-btn" id="rd_xlsx" hidden>导出核对 Excel</button>
        </div>
      </div>
      <div class="card" id="rd_res" hidden>
        <div class="stat-grid" id="rd_stats"></div>
        <div class="grid-3" id="rd_lists"></div>
      </div>
    `;
    const el = (id) => stage.querySelector('#' + id);
    let lastReport = null;

    function parseNames(raw) {
      return (raw || '')
        .replace(/[，,、;；\t]+/g, '\n')
        .split(/\r?\n/)
        .map((s) => s.trim())
        .filter(Boolean);
    }

    el('rd_demo').addEventListener('click', () => {
      el('rd_all').value = '陈明\n林晓\n周阳\n吴思琪\n郑浩\n何佳怡\n刘畅\n孙宇';
      el('rd_sub').value = '陈明\n周阳\n周阳\n吴思琪\n何佳怡\n孙宇\n张外援';
      el('rd_run').click();
    });

    el('rd_run').addEventListener('click', () => {
      const allList = parseNames(el('rd_all').value);
      const subList = parseNames(el('rd_sub').value);
      if (!allList.length) { C.toast('请先粘贴全班应交花名册'); return; }

      const allUnique = Array.from(new Set(allList));
      const allSet = new Set(allUnique);
      const counts = {};
      subList.forEach((n) => { counts[n] = (counts[n] || 0) + 1; });

      const missing = allUnique.filter((n) => !counts[n]);
      const submitted = allUnique.filter((n) => counts[n] > 0);
      const dups = Object.entries(counts).filter(([, c]) => c > 1).map(([n, c]) => `${n} (交了 ${c} 次)`);
      const extra = Object.keys(counts).filter((n) => !allSet.has(n));

      lastReport = { allUnique, submitted, missing, dups, extra };
      el('rd_stats').innerHTML = `
        <div class="stat-box"><div class="stat-num">${allUnique.length}</div><div class="stat-label">应交人数</div></div>
        <div class="stat-box"><div class="stat-num" style="color:var(--ok-text)">${submitted.length}</div><div class="stat-label">已交人数</div></div>
        <div class="stat-box"><div class="stat-num" style="color:var(--err-text)">${missing.length}</div><div class="stat-label">未交人数</div></div>
        <div class="stat-box"><div class="stat-num" style="color:var(--warn-text)">${dups.length}</div><div class="stat-label">重复提交</div></div>
      `;
      el('rd_lists').innerHTML = `
        <div class="preview-box"><strong style="color:var(--err-text)">未交名单 (${missing.length})</strong><div style="margin-top:6px">${missing.length ? missing.map(C.escHtml).join('、') : '全部交齐！'}</div></div>
        <div class="preview-box"><strong style="color:var(--warn-text)">重复提交 (${dups.length})</strong><div style="margin-top:6px">${dups.length ? dups.map(C.escHtml).join('<br>') : '无重复'}</div></div>
        <div class="preview-box"><strong>花名册外人员 (${extra.length})</strong><div style="margin-top:6px">${extra.length ? extra.map(C.escHtml).join('、') : '无异常'}</div></div>
      `;
      el('rd_res').hidden = false;
      el('rd_copy').hidden = false;
      el('rd_xlsx').hidden = false;
    });

    el('rd_copy').addEventListener('click', () => {
      if (!lastReport) return;
      const msg = lastReport.missing.length
        ? `【提交提醒】当前应交 ${lastReport.allUnique.length} 人，已交 ${lastReport.submitted.length} 人，还差 ${lastReport.missing.length} 位同学未交：\n${lastReport.missing.map((n) => '@' + n).join(' ')}\n请尽快提交哦！`
        : `【通知】全班 ${lastReport.allUnique.length} 人已全部提交完毕！`;
      C.copyText(msg);
    });

    el('rd_xlsx').addEventListener('click', async () => {
      if (!lastReport) return;
      await C.ensureLibs(['xlsx']);
      const rows = [['序号', '姓名/学号', '提交状态']];
      lastReport.allUnique.forEach((n, idx) => {
        rows.push([idx + 1, n, lastReport.missing.includes(n) ? '未交' : '已交']);
      });
      const wb = global.XLSX.utils.book_new();
      global.XLSX.utils.book_append_sheet(wb, global.XLSX.utils.aoa_to_sheet(rows), '核对结果');
      const buf = global.XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
      C.triggerDownload(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), '名单核对结果.xlsx');
    });
  });

  // 2. Excel / CSV (Fix UTF-8 BOM garbled Chinese) / JSON / Markdown Table Converter
  C.registerTool('sheet_convert', (stage) => {
    let rowsData = [];
    stage.innerHTML = `
      <div class="card">
        <div class="dropzone compact" id="sc_dz">
          <input type="file" id="sc_in" accept=".xlsx,.xls,.csv,.tsv,.json" hidden />
          <div class="dz-icon">🔄</div>
          <div class="dz-title">上传 .xlsx / .csv / .json 文件，或直接在下方粘贴表格</div>
          <div class="dz-hint">一键修复问卷星 CSV 打开中文乱码（补全 UTF-8 BOM）、去重并互转多种格式</div>
          <button type="button" class="primary-btn" id="sc_pick">选择表格文件</button>
        </div>
        <label class="field">
          <span>或者直接粘贴逗号/制表符分隔的表格文本</span>
          <textarea id="sc_raw" placeholder="学号,姓名,学院&#10;001,张三,经管学院&#10;001,张三,经管学院&#10;002,李四,计科学院"></textarea>
        </label>
        <div class="btn-row">
          <button type="button" class="primary-btn" id="sc_parse">解析并预览</button>
          <button type="button" class="secondary-btn" id="sc_dedup">整行去重</button>
          <button type="button" class="secondary-btn" id="sc_xlsx">导出 .xlsx</button>
          <button type="button" class="secondary-btn" id="sc_csv">导出防乱码 CSV</button>
          <button type="button" class="secondary-btn" id="sc_md">复制 Markdown 表格</button>
          <button type="button" class="secondary-btn" id="sc_json">导出 JSON</button>
        </div>
        <div class="status-bar" id="sc_st" hidden></div>
        <div class="preview-box" id="sc_pv" hidden></div>
      </div>
    `;
    const el = (id) => stage.querySelector('#' + id);

    function renderTable() {
      if (!rowsData.length) { el('sc_pv').hidden = true; return; }
      const previewRows = rowsData.slice(0, 30);
      let html = '<table style="width:100%;border-collapse:collapse;font-size:12px">';
      previewRows.forEach((r, idx) => {
        const tag = idx === 0 ? 'th' : 'td';
        html += '<tr>' + r.map((v) => `<${tag} style="border:1px solid #d5dbe5;padding:4px 7px;text-align:left">${C.escHtml(v)}</${tag}>`).join('') + '</tr>';
      });
      html += '</table>';
      if (rowsData.length > 30) html += `<div class="dz-hint" style="margin-top:6px">仅预览前 30 行（共 ${rowsData.length} 行，导出包含全部数据）</div>`;
      el('sc_pv').innerHTML = html;
      el('sc_pv').hidden = false;
    }

    async function loadFile(f) {
      await C.ensureLibs(['xlsx']);
      if (f.name.toLowerCase().endsWith('.json')) {
        const arr = JSON.parse(await f.text());
        if (Array.isArray(arr) && arr.length && typeof arr[0] === 'object') {
          const keys = Array.from(new Set(arr.flatMap((o) => Object.keys(o))));
          rowsData = [keys].concat(arr.map((o) => keys.map((k) => o[k] == null ? '' : String(o[k]))));
        }
      } else {
        const wb = global.XLSX.read(await f.arrayBuffer(), { type: 'array', raw: true });
        const sheet = wb.Sheets[wb.SheetNames[0]];
        rowsData = global.XLSX.utils.sheet_to_json(sheet, { header: 1, raw: false, defval: '' });
      }
      rowsData = rowsData.filter((r) => r.some((x) => String(x).trim() !== ''));
      C.setStatus(el('sc_st'), `已读取 ${f.name}：共 ${rowsData.length} 行 × ${(rowsData[0] || []).length} 列（前导零按文本保真）`);
      renderTable();
    }

    C.wireDropzone(el('sc_dz'), el('sc_in'), el('sc_pick'), (fs) => { if (fs[0]) loadFile(fs[0]).catch((e) => C.setStatus(el('sc_st'), '解析失败：' + e.message, 'error')); });

    el('sc_parse').addEventListener('click', () => {
      const txt = el('sc_raw').value.trim();
      if (!txt) { C.toast('请先上传文件或粘贴表格'); return; }
      const lines = txt.split(/\r?\n/).filter((l) => l.trim());
      const delim = lines[0].includes('\t') ? '\t' : ',';
      rowsData = lines.map((l) => l.split(delim).map((x) => x.trim()));
      C.setStatus(el('sc_st'), `解析成功：共 ${rowsData.length} 行 × ${(rowsData[0] || []).length} 列`);
      renderTable();
    });

    el('sc_dedup').addEventListener('click', () => {
      if (rowsData.length < 2) { C.toast('请先解析表格'); return; }
      const before = rowsData.length - 1;
      const seen = new Set();
      const kept = [rowsData[0]];
      for (let i = 1; i < rowsData.length; i++) {
        const key = JSON.stringify(rowsData[i]);
        if (!seen.has(key)) { seen.add(key); kept.push(rowsData[i]); }
      }
      rowsData = kept;
      C.setStatus(el('sc_st'), `去重完成：${before} 条 → ${kept.length - 1} 条（移除 ${before - (kept.length - 1)} 条重复行）`);
      renderTable();
    });

    el('sc_xlsx').addEventListener('click', async () => {
      if (!rowsData.length) { C.toast('请先解析数据'); return; }
      await C.ensureLibs(['xlsx']);
      const ws = global.XLSX.utils.aoa_to_sheet(rowsData);
      // Force text cell type so leading zeros like 001 are preserved
      Object.keys(ws).forEach((k) => { if (!k.startsWith('!') && ws[k] && ws[k].v != null) { ws[k].t = 's'; ws[k].v = String(ws[k].v); } });
      const wb = global.XLSX.utils.book_new();
      global.XLSX.utils.book_append_sheet(wb, ws, '数据表');
      const buf = global.XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
      C.triggerDownload(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), '保真表格导出.xlsx');
    });

    el('sc_csv').addEventListener('click', () => {
      if (!rowsData.length) { C.toast('请先解析数据'); return; }
      const csv = '\uFEFF' + rowsData.map((r) => r.map((v) => /[,"\r\n]/.test(String(v)) ? '"' + String(v).replace(/"/g, '""') + '"' : String(v)).join(',')).join('\r\n');
      C.triggerDownload(new Blob([csv], { type: 'text/csv;charset=utf-8' }), '防乱码表格_UTF8BOM.csv');
      C.toast('已导出带 UTF-8 BOM 的防乱码 CSV');
    });

    el('sc_md').addEventListener('click', () => {
      if (rowsData.length < 1) { C.toast('请先解析数据'); return; }
      const head = rowsData[0];
      const sep = head.map(() => '---');
      const md = [head, sep].concat(rowsData.slice(1)).map((r) => '| ' + r.join(' | ') + ' |').join('\n');
      C.copyText(md);
    });

    el('sc_json').addEventListener('click', () => {
      if (rowsData.length < 2) { C.toast('至少需要表头 + 1 行数据'); return; }
      const head = rowsData[0];
      const objs = rowsData.slice(1).map((r) => {
        const o = {}; head.forEach((h, i) => { o[h || ('col' + i)] = r[i] || ''; }); return o;
      });
      C.triggerDownload(new Blob([JSON.stringify(objs, null, 2)], { type: 'application/json;charset=utf-8' }), '表格转换结果.json');
    });
  });

  // 3. Quick Charts (Chart.js)
  C.registerTool('quick_chart', (stage) => {
    let chartInst = null;
    stage.innerHTML = `
      <div class="card">
        <div class="grid-3">
          <label class="field"><span>图表类型</span>
            <select id="qc_type">
              <option value="bar">柱状图（对比）</option>
              <option value="line">折线图（趋势）</option>
              <option value="pie">饼图（占比）</option>
              <option value="doughnut">环形图（占比）</option>
              <option value="radar">雷达图（多维能力）</option>
            </select>
          </label>
          <label class="field"><span>图表标题</span><input type="text" id="qc_title" value="大学生周高频工具使用分布" /></label>
          <label class="field"><span>数值系列名</span><input type="text" id="qc_series" value="使用人次" /></label>
        </div>
        <label class="field">
          <span>粘贴两列数据（标签, 数值；每行一组）</span>
          <textarea id="qc_data">PDF处理, 86
证件照制作, 74
班委名单查漏, 62
实验拟合绘图, 58
音频剪辑转码, 41
AA分账算账, 35</textarea>
        </label>
        <div class="btn-row">
          <button type="button" class="primary-btn full" id="qc_draw">更新高清图表</button>
          <button type="button" class="secondary-btn" id="qc_dl">导出高清 PNG</button>
        </div>
        <div class="preview-box" style="background:#ffffff">
          <canvas id="qc_cv" height="220"></canvas>
        </div>
      </div>
    `;
    const el = (id) => stage.querySelector('#' + id);
    const PALETTE = ['#0066FF', '#14B8A6', '#F59E0B', '#EF4444', '#8B5CF6', '#EC4899', '#0EA5E9', '#10B981'];

    async function draw() {
      await C.ensureLibs(['chart']);
      const lines = el('qc_data').value.trim().split(/\r?\n/).filter(Boolean);
      const labels = [], values = [];
      for (const ln of lines) {
        const parts = ln.split(/[,，\t]+/).map((s) => s.trim());
        if (parts.length >= 2 && !Number.isNaN(Number(parts[1]))) {
          labels.push(parts[0]);
          values.push(Number(parts[1]));
        }
      }
      if (!labels.length) { C.toast('请输入至少一组「标签, 数值」数据'); return; }
      const type = el('qc_type').value;
      if (chartInst) chartInst.destroy();
      const colors = labels.map((_, i) => PALETTE[i % PALETTE.length]);
      chartInst = new global.Chart(el('qc_cv'), {
        type,
        data: {
          labels,
          datasets: [{
            label: el('qc_series').value || '数值',
            data: values,
            backgroundColor: type === 'line' ? 'rgba(0,102,255,0.16)' : colors,
            borderColor: type === 'line' || type === 'radar' ? '#0066FF' : '#ffffff',
            borderWidth: 2,
            tension: 0.3,
            fill: type === 'line' || type === 'radar'
          }]
        },
        options: {
          responsive: true,
          plugins: {
            title: { display: !!el('qc_title').value.trim(), text: el('qc_title').value.trim(), font: { size: 15 } },
            legend: { display: type === 'pie' || type === 'doughnut' || type === 'radar' }
          }
        }
      });
    }

    el('qc_draw').addEventListener('click', draw);
    el('qc_type').addEventListener('change', draw);
    el('qc_dl').addEventListener('click', () => {
      if (!chartInst) return;
      const cv = el('qc_cv');
      const out = document.createElement('canvas');
      out.width = cv.width; out.height = cv.height;
      const ctx = out.getContext('2d');
      ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, out.width, out.height);
      ctx.drawImage(cv, 0, 0);
      out.toBlob((b) => C.triggerDownload(b, (el('qc_title').value.trim() || '数据图表') + '.png'), 'image/png');
    });
    draw();
    return () => { if (chartInst) chartInst.destroy(); };
  });
})(window);
