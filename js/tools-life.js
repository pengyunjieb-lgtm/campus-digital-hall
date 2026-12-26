(function (global) {
  'use strict';
  const C = global.HallCore;

  // 1. Dorm / Party Minimum-Transfer AA Bill Splitter
  C.registerTool('aa_split', (stage) => {
    let members = ['小陈', '小林', '小周', '小吴'];
    let expenses = [
      { title: '火锅聚餐', payer: '小陈', amount: 240, participants: ['小陈', '小林', '小周', '小吴'] },
      { title: '奶茶外卖（小周没喝）', payer: '小林', amount: 54, participants: ['小陈', '小林', '小吴'] },
      { title: '回校打车', payer: '小周', amount: 28, participants: ['小陈', '小林', '小周', '小吴'] }
    ];

    stage.innerHTML = `
      <div class="card">
        <div class="card-title"><span>1. 参与成员（逗号或空格分隔）</span></div>
        <div class="btn-row">
          <input type="text" id="aa_mem" value="小陈, 小林, 小周, 小吴" style="flex:1;padding:7px 9px;border:1px solid var(--border);border-radius:9px" />
          <button type="button" class="secondary-btn" id="aa_setm">更新成员</button>
        </div>
        <div class="card-title" style="margin-top:4px"><span>2. 记一笔垫付账单</span></div>
        <div class="grid-3">
          <label class="field"><span>消费项目</span><input type="text" id="aa_it" placeholder="例如：烧烤 / KTV" /></label>
          <label class="field"><span>垫付人</span><select id="aa_payer"></select></label>
          <label class="field"><span>金额（元）</span><input type="number" id="aa_amt" min="0.01" step="0.01" placeholder="0.00" /></label>
        </div>
        <div class="field"><span>分摊人员（可取消未参与的同学）</span><div class="chip-row" id="aa_parts"></div></div>
        <div class="btn-row"><button type="button" class="primary-btn full" id="aa_add">+ 添加这笔支出</button></div>
      </div>
      <div class="card">
        <div class="card-title"><span>账单明细</span><button type="button" class="ghost-btn" id="aa_clr">清空重算</button></div>
        <ul class="file-list" id="aa_list"></ul>
      </div>
      <div class="card" id="aa_res_card">
        <div class="card-title"><span>最优最少转账方案</span><button type="button" class="secondary-btn" id="aa_copy">复制账单发群里</button></div>
        <div id="aa_out"></div>
      </div>
    `;
    const el = (id) => stage.querySelector('#' + id);
    let selectedParts = new Set(members);
    let lastSummary = '';

    function renderControls() {
      el('aa_payer').innerHTML = members.map((m) => `<option value="${C.escHtml(m)}">${C.escHtml(m)}</option>`).join('');
      el('aa_parts').innerHTML = members.map((m) =>
        `<button type="button" class="chip-btn${selectedParts.has(m) ? ' active' : ''}" data-pm="${C.escHtml(m)}">${C.escHtml(m)}</button>`
      ).join('');
    }

    function solveAndRender() {
      el('aa_list').innerHTML = expenses.length ? expenses.map((ex, i) => `
        <li class="file-item">
          <span class="item-idx">${i + 1}</span>
          <span class="item-title"><strong>${C.escHtml(ex.title)}</strong> · ${C.escHtml(ex.payer)} 垫付 ¥${ex.amount.toFixed(2)}（${ex.participants.length}人分摊）</span>
          <button type="button" class="mini-btn" data-del="${i}">删</button>
        </li>`).join('') : '<li class="dz-hint">暂无支出记录，请在上方添加一笔消费</li>';

      // Integer cents math to avoid float drift
      const net = {};
      members.forEach((m) => { net[m] = 0; });
      let totalCents = 0;
      for (const ex of expenses) {
        const cents = Math.round(ex.amount * 100);
        totalCents += cents;
        if (net[ex.payer] === undefined) net[ex.payer] = 0;
        net[ex.payer] += cents;
        const validP = ex.participants.filter((p) => net[p] !== undefined);
        if (!validP.length) continue;
        const share = Math.floor(cents / validP.length);
        let rem = cents - share * validP.length;
        validP.forEach((p) => {
          net[p] -= share + (rem > 0 ? 1 : 0);
          if (rem > 0) rem--;
        });
      }

      const creditors = [], debtors = [];
      Object.entries(net).forEach(([name, c]) => {
        if (c > 0) creditors.push({ name, c });
        else if (c < 0) debtors.push({ name, c: -c });
      });
      creditors.sort((a, b) => b.c - a.c);
      debtors.sort((a, b) => b.c - a.c);

      const transfers = [];
      let i = 0, j = 0;
      while (i < debtors.length && j < creditors.length) {
        const pay = Math.min(debtors[i].c, creditors[j].c);
        if (pay > 0) transfers.push({ from: debtors[i].name, to: creditors[j].name, amt: (pay / 100).toFixed(2) });
        debtors[i].c -= pay; creditors[j].c -= pay;
        if (debtors[i].c === 0) i++;
        if (creditors[j].c === 0) j++;
      }

      const lines = [`【AA 结算账单】总支出 ¥${(totalCents / 100).toFixed(2)}（共 ${expenses.length} 笔）`];
      if (!transfers.length) lines.push('大家账目已平，无需转账！');
      else transfers.forEach((t, idx) => lines.push(`${idx + 1}. ${t.from} → 转给 ${t.to}：¥${t.amt}`));
      lastSummary = lines.join('\n');

      el('aa_out').innerHTML = `
        <div class="stat-grid" style="margin-bottom:8px">
          <div class="stat-box"><div class="stat-num">¥${(totalCents / 100).toFixed(2)}</div><div class="stat-label">累计总支出</div></div>
          <div class="stat-box"><div class="stat-num">${transfers.length} 笔</div><div class="stat-label">最少转账次数</div></div>
        </div>
        ${transfers.length ? transfers.map((t) => `<div class="file-item"><span class="ok-badge">转账</span><span class="item-title"><strong>${C.escHtml(t.from)}</strong> → 转给 <strong>${C.escHtml(t.to)}</strong></span><strong style="color:var(--accent)">¥${t.amt}</strong></div>`).join('') : '<div class="dz-hint">账目已结平，无需转账。</div>'}
      `;
    }

    el('aa_setm').addEventListener('click', () => {
      const list = el('aa_mem').value.replace(/[，、\s]+/g, ',').split(',').map((s) => s.trim()).filter(Boolean);
      if (list.length < 2) { C.toast('至少需要 2 位成员'); return; }
      members = Array.from(new Set(list));
      selectedParts = new Set(members);
      renderControls(); solveAndRender(); C.toast('成员列表已更新');
    });
    el('aa_parts').addEventListener('click', (e) => {
      const b = e.target.closest('[data-pm]'); if (!b) return;
      const m = b.dataset.pm;
      if (selectedParts.has(m)) selectedParts.delete(m); else selectedParts.add(m);
      b.classList.toggle('active', selectedParts.has(m));
    });
    el('aa_add').addEventListener('click', () => {
      const title = el('aa_it').value.trim() || '日常消费';
      const payer = el('aa_payer').value;
      const amount = Number(el('aa_amt').value);
      const parts = Array.from(selectedParts);
      if (!Number.isFinite(amount) || amount <= 0) { C.toast('请输入有效金额'); return; }
      if (!parts.length) { C.toast('请至少勾选 1 位分摊人'); return; }
      expenses.push({ title, payer, amount, participants: parts });
      el('aa_it').value = ''; el('aa_amt').value = '';
      solveAndRender();
    });
    el('aa_list').addEventListener('click', (e) => {
      const b = e.target.closest('[data-del]'); if (!b) return;
      expenses.splice(Number(b.dataset.del), 1); solveAndRender();
    });
    el('aa_clr').addEventListener('click', () => { expenses = []; solveAndRender(); });
    el('aa_copy').addEventListener('click', () => C.copyText(lastSummary));

    renderControls();
    solveAndRender();
  });

  // 2. Two-Version Text Diff (jsdiff)
  C.registerTool('text_diff', (stage) => {
    stage.innerHTML = `
      <div class="card">
        <div class="grid-2">
          <label class="field"><span>修改前（原版文稿 / 通知）</span>
            <textarea id="df_a">作品提交截止时间为 12 月 30 日。
提交材料包括设计方案、访问链接和 3 分钟演示视频。
参赛者可个人参赛。</textarea>
          </label>
          <label class="field"><span>修改后（新版文稿 / 导师反馈稿）</span>
            <textarea id="df_b">作品提交截止时间为 1 月 6 日 23:59。
提交材料包括设计方案（PDF，3000字以内）、访问链接、1-5 分钟演示视频、配置截图与提示词文档。
参赛者可个人或 1-3 人跨专业组队参赛。</textarea>
          </label>
        </div>
        <div class="btn-row">
          <button type="button" class="primary-btn full" id="df_run">开始红绿高亮对比</button>
          <select id="df_mode" style="padding:7px 10px;border:1px solid var(--border);border-radius:10px;background:var(--surface-soft)">
            <option value="chars">逐字精细对比（中文论文推荐）</option>
            <option value="lines">逐行段落对比</option>
          </select>
        </div>
        <div class="result-head" id="df_stat"></div>
        <div class="preview-box diff-out" id="df_out"></div>
      </div>
    `;
    const el = (id) => stage.querySelector('#' + id);
    async function runDiff() {
      await C.ensureLibs(['diff']);
      const a = el('df_a').value, b = el('df_b').value;
      const parts = el('df_mode').value === 'lines' ? global.Diff.diffLines(a, b) : global.Diff.diffChars(a, b);
      let added = 0, removed = 0;
      el('df_out').innerHTML = parts.map((p) => {
        if (p.added) { added += p.value.length; return `<span class="diff-add">${C.escHtml(p.value)}</span>`; }
        if (p.removed) { removed += p.value.length; return `<span class="diff-del">${C.escHtml(p.value)}</span>`; }
        return C.escHtml(p.value);
      }).join('');
      el('df_stat').innerHTML = `<span class="ok-badge">+ 新增 ${added} 字符</span><span class="err-badge">- 删除 ${removed} 字符</span>`;
    }
    el('df_run').addEventListener('click', runDiff);
    el('df_mode').addEventListener('change', runDiff);
    runDiff();
  });

  // 3. Campus Fair Wheel & Random Grouping
  C.registerTool('wheel', (stage) => {
    const PRESETS = {
      food: '一食堂二楼黄焖鸡\n二食堂麻辣香锅\n临港校区面馆\n烤肉拌饭\n砂锅米线\n轻食沙拉\n冒菜\n铁板炒饭',
      dorm: '1号床下楼拿\n2号床下楼拿\n3号床下楼拿\n4号床下楼拿',
      group: '第1组\n第2组\n第3组\n第4组\n第5组\n第6组'
    };
    let angle = 0, spinning = false;
    stage.innerHTML = `
      <div class="card">
        <div class="chip-row">
          <button type="button" class="chip-btn active" data-wp="food">🍜 今天食堂吃什么</button>
          <button type="button" class="chip-btn" data-wp="dorm">📦 寝室谁拿外卖</button>
          <button type="button" class="chip-btn" data-wp="group">🎤 课堂答辩抽签</button>
        </div>
        <div class="grid-2">
          <div class="wheel-wrap">
            <div class="wheel-pointer">▼</div>
            <canvas id="wh_cv" width="260" height="260"></canvas>
            <div id="wh_res" class="ok-badge" style="font-size:13px">点击下方开始抽签</div>
          </div>
          <div style="display:flex;flex-direction:column;gap:8px">
            <label class="field"><span>候选名单（每行一项，可自由增删）</span>
              <textarea id="wh_in" style="min-height:170px">${PRESETS.food}</textarea>
            </label>
            <div class="btn-row">
              <button type="button" class="primary-btn full" id="wh_spin">🎯 转动转盘</button>
              <button type="button" class="secondary-btn" id="wh_shuffle">随机排序/分组</button>
            </div>
          </div>
        </div>
        <div class="preview-box" id="wh_shuf_out" hidden></div>
      </div>
    `;
    const el = (id) => stage.querySelector('#' + id);
    const COLORS = ['#0066FF', '#14B8A6', '#F59E0B', '#EF4444', '#8B5CF6', '#EC4899', '#0EA5E9', '#10B981'];

    function getItems() {
      return el('wh_in').value.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
    }

    function drawWheel() {
      const items = getItems();
      const cv = el('wh_cv'), ctx = cv.getContext('2d');
      const cx = 130, cy = 130, r = 122;
      ctx.clearRect(0, 0, 260, 260);
      if (!items.length) return;
      const step = (Math.PI * 2) / items.length;
      items.forEach((label, i) => {
        const a0 = angle + i * step - Math.PI / 2;
        const a1 = a0 + step;
        ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, r, a0, a1); ctx.closePath();
        ctx.fillStyle = COLORS[i % COLORS.length]; ctx.fill();
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
        ctx.save();
        ctx.translate(cx, cy); ctx.rotate(a0 + step / 2);
        ctx.textAlign = 'right'; ctx.fillStyle = '#fff'; ctx.font = 'bold 12px "Microsoft YaHei",sans-serif';
        ctx.fillText(label.slice(0, 8), r - 12, 4);
        ctx.restore();
      });
      ctx.beginPath(); ctx.arc(cx, cy, 18, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill();
    }

    stage.querySelectorAll('[data-wp]').forEach((b) => b.addEventListener('click', () => {
      stage.querySelectorAll('[data-wp]').forEach((x) => x.classList.remove('active'));
      b.classList.add('active');
      el('wh_in').value = PRESETS[b.dataset.wp];
      el('wh_shuf_out').hidden = true;
      drawWheel();
    }));
    el('wh_in').addEventListener('input', drawWheel);

    el('wh_spin').addEventListener('click', () => {
      const items = getItems();
      if (spinning || items.length < 2) { if (items.length < 2) C.toast('至少需要 2 个选项'); return; }
      spinning = true;
      const startA = angle;
      const extra = Math.PI * 2 * (5 + Math.random() * 4) + Math.random() * Math.PI * 2;
      const dur = 2600, t0 = performance.now();
      function frame(now) {
        const p = Math.min(1, (now - t0) / dur);
        const ease = 1 - Math.pow(1 - p, 3);
        angle = startA + extra * ease;
        drawWheel();
        if (p < 1) requestAnimationFrame(frame);
        else {
          spinning = false;
          const norm = (((-angle) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
          const idx = Math.floor(norm / ((Math.PI * 2) / items.length)) % items.length;
          el('wh_res').textContent = '🎉 抽中结果：' + items[idx];
        }
      }
      requestAnimationFrame(frame);
    });

    el('wh_shuffle').addEventListener('click', () => {
      const arr = getItems();
      if (arr.length < 2) return;
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
      }
      el('wh_shuf_out').innerHTML = '<strong>公平随机顺序结果：</strong><br>' + arr.map((x, i) => `${i + 1}. ${C.escHtml(x)}`).join('　');
      el('wh_shuf_out').hidden = false;
    });
    drawWheel();
  });
})(window);
