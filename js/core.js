(function (global) {
  'use strict';

  const CATEGORIES = [
    { id: 'doc',   icon: '📄', name: '文档与 PDF 急救', short: '文档与PDF',   sub: '作业提交、材料合并、超限压缩、防盗水印' },
    { id: 'img',   icon: '🪪', name: '证件照与图片处理', short: '图片与证件照', sub: '考证换底控KB、压缩去EXIF、拼长图、吸色验对比度' },
    { id: 'data',  icon: '📊', name: '表格与实验数据',   short: '表格与实验',   sub: '班委名单查漏、修乱码互转、快捷实验/汇报图表' },
    { id: 'media', icon: '🎬', name: '音视频与录屏',     short: '音视频录屏',   sub: '音频转MP3/WAV裁剪、视频提音/转GIF、免装录屏' },
    { id: 'study', icon: '🎓', name: '学习效率与排版',   short: '学习与排版',   sub: '永久二维码、LaTeX公式、流程图脑图、国标文献、番茄钟' },
    { id: 'life',  icon: '🏠', name: '校园生活小工具',   short: '校园生活',     sub: '寝室最少转账AA分账、两版文档对比、食堂/抽签转盘' }
  ];

  const TOOLS = [
    // 1. 文档与 PDF 急救
    { id: 'pdf2docx',      cat: 'doc',   icon: '📄', name: 'PDF 转 Word',       lib: 'PDF.js + JSZip',       desc: 'PDF 秒转真实可编辑 .docx，支持论文段落重组与扫描件原样版式', kw: 'pdf 转word 转为word 转成word docx 文献 论文 报告' },
    { id: 'docx2pdf',      cat: 'doc',   icon: '📝', name: 'Word 转 PDF',       lib: 'docx-preview + jsPDF', desc: '.docx 保留段落表格图片，本地直出真实 PDF', kw: 'word docx 转pdf 作业 论文' },
    { id: 'md2pdf',        cat: 'doc',   icon: '📑', name: 'Markdown 转 PDF',   lib: 'marked + jsPDF',       desc: 'Markdown 实时排版预览，导出高清 PDF 或 HTML', kw: 'markdown md 排版 论文 大纲 转pdf' },
    { id: 'pdf_merge',     cat: 'doc',   icon: '📚', name: 'PDF 合并与调序',    lib: 'pdf-lib',              desc: '多份 PDF 自由上移下移顺序，一键拼成单份文档', kw: 'pdf 合并 拼接 封面 顺序 申报书' },
    { id: 'pdf_split',     cat: 'doc',   icon: '✂️', name: 'PDF 拆分提取',      lib: 'pdf-lib',              desc: '按页码范围（如 1-3, 5）精准切出指定页打印', kw: 'pdf 拆分 提取 分页 教材 打印' },
    { id: 'img2pdf',       cat: 'doc',   icon: '🖼️', name: '图片合成 PDF',      lib: 'pdf-lib',              desc: '多张证书/笔记照片自动按 A4 居中合成单份 PDF', kw: '图片 照片 转pdf 合成 证书 扫描' },
    { id: 'pdf_compress',  cat: 'doc',   icon: '🗜️', name: 'PDF 体积压缩',      lib: 'pdf.js + jsPDF',       desc: '三档可控压缩，搞定系统 5MB/10MB 提交大小红线', kw: 'pdf 压缩 减小体积 5mb 10mb 超大' },
    { id: 'pdf2img',       cat: 'doc',   icon: '📜', name: 'PDF 转高清图/长图', lib: 'pdf.js',               desc: '逐页导出高清 PNG，或一键拼成适合群聊/朋友圈长图', kw: 'pdf 转图片 长图 朋友圈 通知 逐页' },
    { id: 'pdf_watermark', cat: 'doc',   icon: '🛡️', name: 'PDF 加水印与页码',  lib: 'pdf-lib',              desc: '支持中文防盗斜向水印与自动页码，保护证件扫描件', kw: 'pdf 水印 防盗 身份证 学生证 页码' },

    // 2. 证件照与图片处理
    { id: 'idphoto',    cat: 'img', icon: '🪪', name: '万能证件照制作',     lib: 'Canvas 智能抠底', desc: '红/蓝/白换底 + 一寸/二寸/四六级/教资尺寸 + 指定 KB 压图', kw: '证件照 一寸 二寸 四六级 教资 普通话 蓝底 红底 白底 换底色 kb' },
    { id: 'image',      cat: 'img', icon: '🖼️', name: '图片压缩与格式转换', lib: 'HTML5 Canvas',    desc: '批量压缩体积、JPG/PNG/WebP 互转、缩放并清除 EXIF 隐私', kw: '图片 压缩 格式 转换 jpg png webp 缩放 exif 隐私' },
    { id: 'img_stitch', cat: 'img', icon: '🧩', name: '长图拼接与九宫格',   lib: 'Canvas + JSZip',  desc: '多张截图竖拼/横拼无缝长图，或一键切朋友圈九宫格打包', kw: '拼图 长图 拼接 九宫格 切图 聊天记录 截图' },
    { id: 'color_wcag', cat: 'img', icon: '🎨', name: '海报吸色与对比度',   lib: 'Canvas + WCAG',   desc: '上传参考图提取 6 色主色卡，校验 PPT 文字投影可读性', kw: '配色 取色 色卡 海报 ppt 对比度 wcag 投影' },

    // 3. 表格与实验数据
    { id: 'roster_diff',   cat: 'data', icon: '📋', name: '班委花名册查漏',   lib: 'SheetJS',  desc: '花名册对比已交名单，1秒找出未交人员、重复提交并导 Excel', kw: '名单 未交 查漏 班委 学委 统计 比对 重复 催交 花名册' },
    { id: 'sheet_convert', cat: 'data', icon: '🔄', name: '表格互转与修乱码', lib: 'SheetJS',  desc: 'Excel / CSV(修中文乱码) / JSON / Markdown 表格去重互转', kw: 'excel csv xlsx json markdown 乱码 表格 转换 去重' },
    { id: 'quick_chart',   cat: 'data', icon: '📈', name: '快捷数据图表',     lib: 'Chart.js', desc: '贴表即出柱状/折线/饼图/雷达图，一键导高清透明 PNG', kw: '图表 柱状图 折线图 饼图 雷达图 汇报 实验 数据可视化' },

    // 4. 音视频与录屏
    { id: 'audio',       cat: 'media', icon: '🎵', name: '音频转码与裁剪',     lib: 'WebAudio + lamejs', desc: 'M4A/WAV/OGG 转通用 MP3/WAV，按秒精准裁剪试听', kw: '音频 mp3 wav m4a 录音 裁剪 伴奏 口语' },
    { id: 'video_tools', cat: 'media', icon: '🎞️', name: '视频提音/转GIF/截帧', lib: 'gifenc + lamejs',  desc: '视频提取纯音轨 MP3、截片段转轻量 GIF 动图、导出封面帧', kw: '视频 提取音频 gif 动图 截帧 封面 mp4' },
    { id: 'screen_rec',  cat: 'media', icon: '⏺️', name: '免装浏览器录屏',     lib: 'MediaRecorder',     desc: '无需装 OBS，网页一键录屏幕+麦克风并导出视频文件', kw: '录屏 屏幕录制 演示视频 答辩 录制 录像' },

    // 5. 学习效率与排版
    { id: 'qrcode',   cat: 'study', icon: '📱', name: '永久二维码(带Logo)', lib: 'qrcode-generator', desc: '网址/文本/WiFi 生成永不过期高清二维码，支持嵌校徽Logo', kw: '二维码 qrcode logo 招新 问卷 wifi 永久' },
    { id: 'latex',    cat: 'study', icon: '∑',  name: 'LaTeX 公式出图',     lib: 'KaTeX',            desc: '内置高数/线代/概率常用模板，实时渲染导高清透明 PNG', kw: '公式 latex 数学 高数 线代 概率 katex' },
    { id: 'diagram',  cat: 'study', icon: '🔀', name: '流程图与思维导图',   lib: 'Mermaid',          desc: '内置系统架构/业务流程/脑图模板，一键导矢量 SVG 与 PNG', kw: '流程图 架构图 思维导图 脑图 时序图 mermaid 论文' },
    { id: 'citation', cat: 'study', icon: '📖', name: '国标参考文献生成',   lib: 'GB/T 7714 引擎',   desc: '期刊/专著/学位论文/网页按国标自动排版，防标点格式扣分', kw: '参考文献 文献 引用 国标 7714 论文 格式' },
    { id: 'pomodoro', cat: 'study', icon: '🍅', name: '番茄钟与白噪音',     lib: 'Web Audio 合成',   desc: '专注倒计时 + 本地合成雨声/棕噪/图书馆柔风，防切App分心', kw: '番茄钟 专注 计时 白噪音 雨声 复习 期末' },

    // 6. 校园生活小工具
    { id: 'aa_split',  cat: 'life', icon: '💰', name: '寝室/聚餐 AA 分账', lib: '最小流结算算法', desc: '记录谁垫付/谁未参与，自动算出最少转账次数的精确账单', kw: 'aa 分账 聚餐 寝室 算账 转账 社团 费用' },
    { id: 'text_diff', cat: 'life', icon: '🔍', name: '两版文本差异对比',   lib: 'jsdiff',        desc: '左右粘贴修改前后文稿，红绿高亮揪出每一处增删改动', kw: '对比 diff 差异 修改 论文 修订 查重 通知' },
    { id: 'wheel',     cat: 'life', icon: '🎡', name: '食堂/抽签/分组转盘', lib: 'Canvas 公平随机', desc: '食堂今天吃什么、谁拿外卖、课堂小组随机分组与排序', kw: '转盘 抽签 随机 分组 食堂 吃什么 外卖 点名' }
  ];

  const LICENSES = [
    ['docx-preview', 'MIT License', 'Word (.docx) 结构与样式本地渲染'],
    ['JSZip', 'MIT / GPLv3', '压缩包读写（DOCX 解析与九宫格打包下载）'],
    ['html2canvas', 'MIT License', '文档与公式高清栅格化渲染'],
    ['jsPDF', 'MIT License', '浏览器本地 PDF 封装与压缩导出'],
    ['pdf-lib', 'MIT License', 'PDF 合并、拆分提取、图片合 PDF 与水印'],
    ['PDF.js (pdfjs-dist)', 'Apache-2.0 License', 'PDF 渲染解析（PDF 压缩与转高清长图）'],
    ['marked', 'MIT License', 'Markdown 文档实时解析排版'],
    ['SheetJS (xlsx)', 'Apache-2.0 License', 'Excel/CSV/JSON 表格读写与乱码修复'],
    ['Chart.js', 'MIT License', '交互式柱状/折线/饼图/雷达图绘制'],
    ['lamejs', 'LGPL-3.0 License', '浏览器端 MP3 音频编码'],
    ['gifenc', 'MIT License', '纯 JS 高效调色板量化与 GIF 编码'],
    ['qrcode-generator', 'MIT License', '静态永久二维码矩阵编码'],
    ['KaTeX', 'MIT License', 'LaTeX 数学公式高速排版渲染'],
    ['Mermaid', 'MIT License', '流程图、架构图、时序图与思维导图渲染'],
    ['jsdiff (diff)', 'BSD-3-Clause License', '文本逐行/逐词差异比对']
  ];

  const TOOL_ALIASES = {
    pdf2word: 'pdf2docx',
    pdf2doc: 'pdf2docx',
    toword: 'pdf2docx',
    pdf: 'pdf_merge',
    merge: 'pdf_merge',
    split: 'pdf_split',
    compress: 'pdf_compress',
    watermark: 'pdf_watermark',
    word: 'docx2pdf',
    md: 'md2pdf',
    markdown: 'md2pdf',
    photo: 'idphoto',
    id: 'idphoto',
    stitch: 'img_stitch',
    color: 'color_wcag',
    wcag: 'color_wcag',
    roster: 'roster_diff',
    excel: 'sheet_convert',
    csv: 'sheet_convert',
    chart: 'quick_chart',
    video: 'video_tools',
    gif: 'video_tools',
    record: 'screen_rec',
    qr: 'qrcode',
    formula: 'latex',
    math: 'latex',
    mindmap: 'diagram',
    mermaid: 'diagram',
    ref: 'citation',
    gb7714: 'citation',
    focus: 'pomodoro',
    aa: 'aa_split',
    diff: 'text_diff',
    random: 'wheel'
  };

  const handlers = {};
  const loadedScripts = {};
  const loadedCss = {};

  function $(id) { return document.getElementById(id); }

  function escHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function formatBytes(bytes) {
    if (!Number.isFinite(bytes) || bytes < 0) return '0 B';
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
  }

  function stripExt(name) {
    return (name || 'output').replace(/\.[^.]+$/, '');
  }

  let toastTimer = null;
  function toast(msg) {
    const el = $('toast');
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, 2200);
  }

  function setStatus(el, msg, type) {
    if (!el) return;
    if (!msg) {
      el.hidden = true;
      el.textContent = '';
      el.classList.remove('error', 'warn');
      return;
    }
    el.hidden = false;
    el.textContent = msg;
    el.classList.toggle('error', type === 'error' || type === true);
    el.classList.toggle('warn', type === 'warn');
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(() => toast('已复制到剪贴板')).catch(() => fallbackCopy(text));
    }
    fallbackCopy(text);
  }

  function fallbackCopy(text) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); toast('已复制到剪贴板'); } catch (e) { toast('复制失败，请手动选中复制'); }
    document.body.removeChild(ta);
  }

  function triggerDownload(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 15000);
  }

  function loadScript(src) {
    if (loadedScripts[src]) return loadedScripts[src];
    loadedScripts[src] = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = src;
      s.async = false;
      s.onload = () => resolve();
      s.onerror = () => reject(new Error('无法加载开源组件：' + src));
      document.head.appendChild(s);
    });
    return loadedScripts[src];
  }

  function loadCss(href) {
    if (loadedCss[href]) return;
    loadedCss[href] = true;
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = href;
    document.head.appendChild(link);
  }

  async function ensureLibs(names) {
    for (const name of names) {
      if (name === 'jszip') await loadScript('./vendor/jszip.min.js');
      else if (name === 'docx-preview') { await ensureLibs(['jszip']); await loadScript('./vendor/docx-preview.min.js'); }
      else if (name === 'html2canvas') await loadScript('./vendor/html2canvas.min.js');
      else if (name === 'jspdf') await loadScript('./vendor/jspdf.umd.min.js');
      else if (name === 'pdf-lib') await loadScript('./vendor/pdf-lib.min.js');
      else if (name === 'pdfjs') {
        await loadScript('./vendor/pdf.min.js');
        if (global.pdfjsLib && !global.pdfjsLib.GlobalWorkerOptions.workerSrc) {
          global.pdfjsLib.GlobalWorkerOptions.workerSrc = './vendor/pdf.worker.min.js';
        }
      }
      else if (name === 'marked') await loadScript('./vendor/marked.min.js');
      else if (name === 'xlsx') await loadScript('./vendor/xlsx.full.min.js');
      else if (name === 'chart') await loadScript('./vendor/chart.umd.min.js');
      else if (name === 'lamejs') await loadScript('./vendor/lame.min.js');
      else if (name === 'gifenc') await loadScript('./vendor/gifenc.umd.js');
      else if (name === 'qrcode') { await loadScript('./vendor/qrcode.js'); await loadScript('./vendor/qrcode_UTF8.js'); }
      else if (name === 'katex') { loadCss('./vendor/katex.min.css'); await loadScript('./vendor/katex.min.js'); }
      else if (name === 'mermaid') {
        await loadScript('./vendor/mermaid.min.js');
        if (global.mermaid && !global.__mermaidInited) {
          global.mermaid.initialize({ startOnLoad: false, theme: 'default', securityLevel: 'loose' });
          global.__mermaidInited = true;
        }
      }
      else if (name === 'diff') await loadScript('./vendor/diff.min.js');
    }
  }

  let pendingFiles = null;
  let pendingAutoRun = false;
  let pendingSubMode = '';

  const AUTO_RUN_BTNS = {
    pdf2docx: 'p2w_run',
    docx2pdf: 'd_run',
    pdf_compress: 'pc_run',
    pdf2img: 'p2i_run',
    img2pdf: 'ip_run',
    pdf_merge: 'pm_run'
  };

  function consumePendingFiles() {
    if (!pendingFiles || !pendingFiles.length) return null;
    const out = pendingFiles;
    pendingFiles = null;
    return out;
  }

  function wireDropzone(dropzoneEl, inputEl, pickBtnEl, onFiles) {
    if (pickBtnEl) {
      pickBtnEl.addEventListener('click', (e) => { e.stopPropagation(); inputEl.click(); });
    }
    dropzoneEl.addEventListener('click', () => inputEl.click());
    dropzoneEl.addEventListener('dragover', (e) => { e.preventDefault(); dropzoneEl.classList.add('dragover'); });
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

    // Zero-re-drag auto handoff from Homepage Universal File Intake
    if (pendingFiles && pendingFiles.length) {
      // If img_stitch was opened specifically for 9-grid, let gr_dz consume instead of st_dz
      if (pendingSubMode === 'grid' && dropzoneEl.id === 'st_dz') return;
      const subModeAtMount = pendingSubMode;
      const handoff = pendingFiles;
      const shouldRun = pendingAutoRun;
      const toolAtMount = activeToolId;
      pendingFiles = null;
      pendingAutoRun = false;
      pendingSubMode = '';
      setTimeout(async () => {
        try {
          if (subModeAtMount === 'grid') {
            const gTab = document.querySelector('[data-sm="grid"]');
            if (gTab) gTab.click();
          }
          await onFiles(handoff);
          if (shouldRun && toolAtMount === activeToolId) {
            const btnId = AUTO_RUN_BTNS[toolAtMount];
            const btn = btnId ? document.getElementById(btnId) : null;
            if (btn && !btn.disabled && btn.offsetParent !== null) {
              setTimeout(() => btn.click(), 120);
            }
          }
        } catch (e) {}
      }, 30);
    }
  }

  function loadImageFromFile(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('无法读取图片：' + file.name)); };
      img.src = url;
    });
  }

  function registerTool(id, renderFn) {
    handlers[id] = renderFn;
  }

  // ---- Navigation & UI State ----
  let activeCat = 'all';
  let activeToolId = null;
  let searchQuery = '';
  let activeCleanup = null;

  function updateFullUrl() {
    const u = new URL(window.location.href);
    u.searchParams.delete('mode');
    if (activeToolId) {
      u.searchParams.set('tool', activeToolId);
      u.searchParams.delete('cat');
    } else if (activeCat && activeCat !== 'all') {
      u.searchParams.set('cat', activeCat);
      u.searchParams.delete('tool');
    } else {
      u.searchParams.delete('tool');
      u.searchParams.delete('cat');
    }
    const btn = $('openFullBtn');
    if (btn) btn.href = u.toString();
  }

  function renderCatPills() {
    const wrap = $('catPills');
    const pills = [
      { id: 'all', icon: '✨', label: '全部工具', count: TOOLS.length }
    ].concat(CATEGORIES.map((c) => ({
      id: c.id,
      icon: c.icon,
      label: c.short,
      count: TOOLS.filter((t) => t.cat === c.id).length
    })));
    wrap.innerHTML = pills.map((p) =>
      '<button type="button" class="cat-pill' + (activeCat === p.id ? ' active' : '') + '" data-cat="' + p.id + '" role="tab">' +
      '<span>' + p.icon + ' ' + escHtml(p.label) + '</span><span class="cat-count">' + p.count + '</span></button>'
    ).join('');
  }

  function renderCatalog() {
    const container = $('catalogView');
    const q = searchQuery.trim().toLowerCase();
    const catsToShow = activeCat === 'all' ? CATEGORIES : CATEGORIES.filter((c) => c.id === activeCat);
    let html = '';
    let totalMatched = 0;

    for (const cat of catsToShow) {
      const matched = TOOLS.filter((t) => {
        if (t.cat !== cat.id) return false;
        if (!q) return true;
        const hay = (t.name + ' ' + t.desc + ' ' + t.lib + ' ' + t.kw + ' ' + cat.name).toLowerCase();
        return q.split(/\s+/).every((part) => hay.includes(part));
      });
      if (!matched.length) continue;
      totalMatched += matched.length;
      html += '<div class="cat-section">' +
        '<div class="cat-section-head"><h2>' + cat.icon + ' ' + escHtml(cat.name) + '</h2><span>' + escHtml(cat.sub) + '</span></div>' +
        '<div class="tool-grid">' +
        matched.map((t) =>
          '<button type="button" class="tool-card" data-open-tool="' + t.id + '">' +
            '<div class="tc-title">' + t.icon + ' ' + escHtml(t.name) + '</div>' +
            '<div class="tc-desc">' + escHtml(t.desc) + '</div>' +
            '<div class="tc-foot"><span class="tc-lib">' + escHtml(t.lib) + '</span></div>' +
          '</button>'
        ).join('') +
        '</div></div>';
    }

    if (!totalMatched) {
      html = '<div class="empty-search">未找到匹配「' + escHtml(searchQuery) + '」的工具，试试搜：PDF、证件照、名单、音频、公式、AA</div>';
    }
    container.innerHTML = html;
  }

  function showCatalog(catId) {
    if (typeof activeCleanup === 'function') { try { activeCleanup(); } catch (e) {} activeCleanup = null; }
    activeToolId = null;
    pendingFiles = null;
    pendingAutoRun = false;
    pendingSubMode = '';
    if (catId) activeCat = catId;
    const catObj = CATEGORIES.find((c) => c.id === activeCat);
    $('headerTitle').textContent = catObj ? (catObj.icon + ' ' + catObj.name) : '校园数字生活大厅 · 开源工具箱';
    $('headerSub').textContent = catObj ? catObj.sub : ('6 大场景 · ' + TOOLS.length + ' 项开源工具 · 桌面拖入一步直出 · 纯本地不上传云端');
    $('backHallBtn').hidden = true;
    if ($('heroIntake')) $('heroIntake').hidden = false;
    $('navStrip').hidden = false;
    $('catalogView').hidden = false;
    $('workspaceView').hidden = true;
    $('toggleCatalogBtn').textContent = '按类浏览';
    $('toggleCatalogBtn').hidden = true;
    renderCatPills();
    renderCatalog();
    updateFullUrl();
  }

  function openTool(toolId, opts) {
    const resolved = TOOL_ALIASES[toolId] || toolId;
    const meta = TOOLS.find((t) => t.id === resolved);
    if (!meta) { showCatalog('all'); return; }

    if (typeof activeCleanup === 'function') { try { activeCleanup(); } catch (e) {} activeCleanup = null; }
    activeToolId = meta.id;
    activeCat = meta.cat;
    pendingFiles = (opts && opts.files && opts.files.length) ? Array.from(opts.files) : null;
    pendingAutoRun = !!(opts && opts.autoRun);
    pendingSubMode = (opts && opts.subMode) || '';

    const catObj = CATEGORIES.find((c) => c.id === meta.cat);
    $('headerTitle').textContent = meta.icon + ' ' + meta.name;
    $('headerSub').textContent = (catObj ? catObj.short + ' · ' : '') + meta.lib + ' · 本地开源处理';
    $('backHallBtn').hidden = false;
    $('toggleCatalogBtn').hidden = false;
    $('toggleCatalogBtn').textContent = '全部工具';
    if ($('heroIntake')) $('heroIntake').hidden = true;
    $('navStrip').hidden = !!(opts && opts.focused);
    $('catalogView').hidden = true;
    $('workspaceView').hidden = false;

    // Render sibling tools within the same category so users can switch effortlessly
    const siblings = TOOLS.filter((t) => t.cat === meta.cat);
    $('toolSubbar').innerHTML = siblings.map((t) =>
      '<button type="button" class="sub-pill' + (t.id === meta.id ? ' active' : '') + '" data-open-tool="' + t.id + '">' +
      t.icon + ' ' + escHtml(t.name) + '</button>'
    ).join('');

    const stage = $('toolStage');
    stage.innerHTML = '';
    const fn = handlers[meta.id];
    if (typeof fn === 'function') {
      const cleanup = fn(stage, meta);
      if (typeof cleanup === 'function') activeCleanup = cleanup;
    } else {
      stage.innerHTML = '<div class="card">该工具模块正在加载中…</div>';
    }
    renderCatPills();
    updateFullUrl();
  }

  function boot() {
    const params = new URLSearchParams(window.location.search);
    const mode = (params.get('mode') || '').toLowerCase();
    const reqTool = (params.get('tool') || '').toLowerCase();
    const reqCat = (params.get('cat') || '').toLowerCase();

    if (mode === 'sidebar') {
      $('hallShell').classList.add('sidebar-mode');
    }

    // Populate open-source licenses
    $('licenseList').innerHTML = LICENSES.map(([name, lic, usage]) =>
      '<li><strong>' + escHtml(name) + '</strong> · ' + escHtml(lic) + '（' + escHtml(usage) + '）</li>'
    ).join('');

    // Wire global listeners
    $('catPills').addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-cat]');
      if (!btn) return;
      showCatalog(btn.dataset.cat);
    });

    $('catalogView').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-open-tool]');
      if (!btn) return;
      openTool(btn.dataset.openTool, { focused: true });
    });

    $('toolSubbar').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-open-tool]');
      if (!btn) return;
      openTool(btn.dataset.openTool, { focused: $('navStrip').hidden });
    });

    $('backHallBtn').addEventListener('click', () => showCatalog(activeCat));
    $('toggleCatalogBtn').addEventListener('click', () => showCatalog('all'));

    // ---- Homepage Universal File Intake + Command Super-Bar ----
    let heroFiles = [];

    function classifyHeroFiles(files) {
      const exts = files.map((f) => ((f.name || '').split('.').pop() || '').toLowerCase());
      const types = files.map((f) => (f.type || '').toLowerCase());
      const allPdf = exts.every((e) => e === 'pdf');
      const allDocx = exts.every((e) => e === 'docx');
      const allMd = exts.every((e) => ['md', 'markdown', 'txt'].includes(e));
      const allImg = exts.every((e, i) => ['jpg', 'jpeg', 'png', 'webp', 'bmp', 'gif'].includes(e) || types[i].startsWith('image/'));
      const allSheet = exts.every((e) => ['xlsx', 'xls', 'csv', 'tsv', 'json'].includes(e));
      const allAudio = exts.every((e, i) => ['mp3', 'wav', 'm4a', 'ogg', 'flac', 'aac'].includes(e) || types[i].startsWith('audio/'));
      const allVideo = exts.every((e, i) => ['mp4', 'webm', 'mov', 'mkv'].includes(e) || types[i].startsWith('video/'));
      if (allPdf) return 'pdf';
      if (allDocx) return 'docx';
      if (allMd) return 'md';
      if (allImg) return 'img';
      if (allSheet) return 'sheet';
      if (allAudio) return 'audio';
      if (allVideo) return 'video';
      return 'mixed';
    }

    function getSuggestedActions(kind, count) {
      if (kind === 'pdf') {
        if (count > 1) {
          return [
            { tool: 'pdf_merge', label: `📚 合并这 ${count} 份 PDF`, primary: true, autoRun: true },
            { tool: 'pdf2docx', label: '📄 转成 Word (.docx)', autoRun: true },
            { tool: 'pdf_compress', label: '🗜️ 压缩 PDF 体积', autoRun: true }
          ];
        }
        return [
          { tool: 'pdf2docx', label: '📄 转成 Word (.docx)', primary: true, autoRun: true },
          { tool: 'pdf_compress', label: '🗜️ 压缩到 5MB 以内', autoRun: true },
          { tool: 'pdf_split', label: '✂️ 拆分提取页面', autoRun: false },
          { tool: 'pdf2img', label: '📜 转高清长图', autoRun: true },
          { tool: 'pdf_watermark', label: '🛡️ 加防盗水印/页码', autoRun: false },
          { tool: 'pdf_merge', label: '📚 合并其他 PDF', autoRun: false }
        ];
      }
      if (kind === 'docx') {
        return [{ tool: 'docx2pdf', label: '📝 一键转真实 PDF', primary: true, autoRun: true }];
      }
      if (kind === 'md') {
        return [
          { tool: 'md2pdf', label: '📑 Markdown 排版转 PDF / HTML', primary: true, autoRun: false },
          { tool: 'text_diff', label: '🔍 两版文本对比', autoRun: false }
        ];
      }
      if (kind === 'img') {
        if (count > 1) {
          return [
            { tool: 'img2pdf', label: `🖼️ ${count} 张图合成 PDF`, primary: true, autoRun: true },
            { tool: 'img_stitch', label: '🧩 拼接高清长图', autoRun: false },
            { tool: 'image', label: '🗜️ 批量压图去 EXIF', autoRun: false },
            { tool: 'idphoto', label: '🪪 制作证件照', autoRun: false }
          ];
        }
        return [
          { tool: 'idphoto', label: '🪪 万能证件照（换底/控KB）', primary: true, autoRun: false },
          { tool: 'image', label: '🖼️ 压体积/转格式去EXIF', autoRun: false },
          { tool: 'img2pdf', label: '📄 合成 PDF', autoRun: true },
          { tool: 'img_stitch', label: '🧩 朋友圈九宫格切图', subMode: 'grid', autoRun: false },
          { tool: 'color_wcag', label: '🎨 提取海报色卡', autoRun: false }
        ];
      }
      if (kind === 'sheet') {
        return [
          { tool: 'sheet_convert', label: '🔄 表格互转/修乱码', primary: true, autoRun: false },
          { tool: 'roster_diff', label: '📋 班委花名册查漏', autoRun: false },
          { tool: 'quick_chart', label: '📈 快捷画图表', autoRun: false }
        ];
      }
      if (kind === 'audio') {
        return [{ tool: 'audio', label: '🎵 转 MP3 / WAV 与按秒裁剪', primary: true, autoRun: false }];
      }
      if (kind === 'video') {
        return [{ tool: 'video_tools', label: '🎞️ 提取音频 / 转 GIF / 截帧', primary: true, autoRun: false }];
      }
      return [
        { tool: 'pdf2docx', label: '📄 PDF 转 Word', autoRun: false },
        { tool: 'docx2pdf', label: '📝 Word 转 PDF', autoRun: false },
        { tool: 'image', label: '🖼️ 图片处理', autoRun: false }
      ];
    }

    function routeHeroIntent(text, files) {
      const q = (text || '').trim().toLowerCase();
      const kind = files.length ? classifyHeroFiles(files) : 'none';
      if (q) {
        if (/pdf转word|pdf转为word|pdf转成word|pdf2word|pdf2docx|转word|转为word|转成word|转docx|转为docx|转成docx|变成word/.test(q) && !/转pdf|转成pdf|转为pdf/.test(q)) {
          return { tool: 'pdf2docx', autoRun: kind === 'pdf' };
        }
        if (/证件照|一寸|二寸|换底|蓝底|红底|白底|四六级|教资/.test(q)) return { tool: 'idphoto', autoRun: false };
        if (/录屏|屏幕录制|录制屏幕/.test(q)) return { tool: 'screen_rec', autoRun: false };
        if (/gif|动图|提音|提取音频|截帧|封面帧/.test(q)) return { tool: 'video_tools', autoRun: false };
        if (/音频|mp3|wav|m4a|录音|裁剪/.test(q) && !/图|pdf/.test(q)) return { tool: 'audio', autoRun: false };
        if (/二维码|qrcode|wifi/.test(q)) return { tool: 'qrcode', autoRun: false };
        if (/latex|公式|katex/.test(q)) return { tool: 'latex', autoRun: false };
        if (/mermaid|流程图|思维导图|脑图|架构图|时序图/.test(q)) return { tool: 'diagram', autoRun: false };
        if (/参考文献|7714|国标/.test(q)) return { tool: 'citation', autoRun: false };
        if (/番茄|白噪音|专注|雨声/.test(q)) return { tool: 'pomodoro', autoRun: false };
        if (/aa|分账|算账|均摊|垫付/.test(q)) return { tool: 'aa_split', autoRun: false };
        if (/diff|对比|差异/.test(q)) return { tool: 'text_diff', autoRun: false };
        if (/转盘|抽签|吃什么|随机分组|点名/.test(q)) return { tool: 'wheel', autoRun: false };
        if (/花名册|未交|查漏|漏交|名单/.test(q)) return { tool: 'roster_diff', autoRun: false };
        if (/柱状图|折线图|饼图|雷达图|图表|chart/.test(q)) return { tool: 'quick_chart', autoRun: false };
        if (/乱码|csv|json|表格互转|表格转换/.test(q)) return { tool: 'sheet_convert', autoRun: false };
        if (/九宫格/.test(q)) return { tool: 'img_stitch', subMode: 'grid', autoRun: false };
        if (/拼长图|长图拼接|拼图/.test(q)) return { tool: 'img_stitch', autoRun: false };
        if (/吸色|取色|色卡|配色|对比度|wcag/.test(q)) return { tool: 'color_wcag', autoRun: false };
        if (/markdown|md/.test(q)) return { tool: 'md2pdf', autoRun: false };
        if (/水印|页码|防盗/.test(q)) return { tool: 'pdf_watermark', autoRun: false };
        if ((/pdf/.test(q) || kind === 'pdf') && /转图|转png|转jpg|长图|逐页/.test(q)) return { tool: 'pdf2img', autoRun: kind === 'pdf' };
        if ((/pdf/.test(q) || kind === 'pdf') && /压缩|减小|瘦身|5m|10m|缩小/.test(q)) return { tool: 'pdf_compress', autoRun: kind === 'pdf' };
        if ((/pdf/.test(q) || kind === 'pdf') && /合并|拼/.test(q)) return { tool: 'pdf_merge', autoRun: kind === 'pdf' && files.length > 1 };
        if ((/pdf/.test(q) || kind === 'pdf') && /拆分|提取|分页|页/.test(q)) return { tool: 'pdf_split', autoRun: false };
        if ((/pdf/.test(q) || kind === 'img') && (/转pdf|合pdf|合成pdf|成pdf/.test(q)) && kind === 'img') return { tool: 'img2pdf', autoRun: true };
        if (/docx|word|转pdf|转成pdf|转为pdf/.test(q)) return { tool: kind === 'img' ? 'img2pdf' : 'docx2pdf', autoRun: kind === 'docx' || kind === 'img' };
        if (/压缩|exif|webp|jpg|png|图片|照片/.test(q)) return { tool: 'image', autoRun: false };
      }
      if (files.length) {
        const acts = getSuggestedActions(kind, files.length);
        if (acts.length) return { tool: acts[0].tool, subMode: acts[0].subMode || '', autoRun: !!acts[0].autoRun };
      }
      return null;
    }

    function launchFromHero(act) {
      if (!act || !act.tool) return;
      const filesToPass = heroFiles.slice();
      openTool(act.tool, { focused: false, files: filesToPass, autoRun: !!act.autoRun, subMode: act.subMode || '' });
    }

    function renderHeroFiles() {
      const empty = $('heroEmpty');
      const filled = $('heroFilled');
      if (!empty || !filled) return;
      if (!heroFiles.length) {
        empty.hidden = false;
        filled.hidden = true;
        return;
      }
      empty.hidden = true;
      filled.hidden = false;
      $('heroFileChips').innerHTML = heroFiles.slice(0, 5).map((f) =>
        '<span class="hero-file-chip">✓ ' + escHtml(f.name) + ' · ' + formatBytes(f.size) + '</span>'
      ).join('') + (heroFiles.length > 5 ? '<span class="hero-file-chip">+' + (heroFiles.length - 5) + ' 个文件</span>' : '');

      const kind = classifyHeroFiles(heroFiles);
      const acts = getSuggestedActions(kind, heroFiles.length);
      $('heroActions').innerHTML = '<span class="hero-act-label">一键直达：</span>' + acts.map((a, idx) =>
        '<button type="button" class="hero-act-btn' + (a.primary ? ' primary' : '') + '" data-hero-act="' + idx + '">' + escHtml(a.label) + '</button>'
      ).join('');
      $('heroActions').querySelectorAll('[data-hero-act]').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          launchFromHero(acts[Number(btn.dataset.heroAct)]);
        });
      });
    }

    function acceptHeroFiles(fileList, append) {
      const arr = Array.from(fileList || []);
      if (!arr.length) return;
      heroFiles = append ? heroFiles.concat(arr) : arr;
      renderHeroFiles();
      toast('已接住 ' + heroFiles.length + ' 个文件，直接点操作或打字回车即可处理');
      const cmd = $('heroCmdInput');
      if (cmd) cmd.focus();
    }

    if ($('heroDrop')) {
      const hd = $('heroDrop');
      const fin = $('heroFileIn');
      let appendMode = false;
      $('heroPickBtn').addEventListener('click', (e) => { e.stopPropagation(); appendMode = false; fin.click(); });
      $('heroEmpty').addEventListener('click', () => { appendMode = false; fin.click(); });
      $('heroAddMoreBtn').addEventListener('click', (e) => { e.stopPropagation(); appendMode = true; fin.click(); });
      $('heroClearBtn').addEventListener('click', (e) => { e.stopPropagation(); heroFiles = []; renderHeroFiles(); });
      fin.addEventListener('change', () => {
        if (fin.files && fin.files.length) acceptHeroFiles(fin.files, appendMode);
        fin.value = '';
      });
      hd.addEventListener('dragover', (e) => { e.preventDefault(); hd.classList.add('dragover'); });
      hd.addEventListener('dragleave', () => hd.classList.remove('dragover'));
      hd.addEventListener('drop', (e) => {
        e.preventDefault();
        hd.classList.remove('dragover');
        if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) {
          acceptHeroFiles(e.dataTransfer.files, false);
        }
      });

      // Whole-page drop convenience when browsing the catalog
      document.addEventListener('dragover', (e) => { if (!activeToolId) e.preventDefault(); });
      document.addEventListener('drop', (e) => {
        if (!activeToolId && !hd.contains(e.target) && e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) {
          e.preventDefault();
          acceptHeroFiles(e.dataTransfer.files, false);
        }
      });

      const cmdInput = $('heroCmdInput');
      cmdInput.addEventListener('input', () => {
        if (!heroFiles.length) {
          searchQuery = cmdInput.value || '';
          if (searchQuery.trim() && activeCat !== 'all') { activeCat = 'all'; renderCatPills(); }
          renderCatalog();
        }
      });

      const runHeroCmd = () => {
        const q = (cmdInput.value || '').trim();
        const routed = routeHeroIntent(q, heroFiles);
        if (routed) {
          launchFromHero(routed);
        } else if (q) {
          searchQuery = q;
          activeCat = 'all';
          renderCatPills();
          renderCatalog();
          toast('已为你筛选相关工具，点击下方卡片即可使用');
        } else {
          toast('请先拖入文件，或输入你想处理的任务（如：转word、压缩PDF、证件照）');
        }
      };
      $('heroRunBtn').addEventListener('click', runHeroCmd);
      cmdInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); runHeroCmd(); } });
    }

    $('openLicenseBtn').addEventListener('click', () => { $('licenseSheet').hidden = false; });
    $('closeLicenseBtn').addEventListener('click', () => { $('licenseSheet').hidden = true; });
    $('licenseSheet').addEventListener('click', (e) => {
      if (e.target === $('licenseSheet')) $('licenseSheet').hidden = true;
    });

    // Initial route
    if (reqTool && reqTool !== 'all') {
      const mapped = TOOL_ALIASES[reqTool] || reqTool;
      if (TOOLS.some((t) => t.id === mapped)) {
        openTool(mapped, { focused: true });
        return;
      }
    }
    if (reqCat && CATEGORIES.some((c) => c.id === reqCat)) {
      showCatalog(reqCat);
      return;
    }
    showCatalog('all');
  }

  global.HallCore = {
    CATEGORIES,
    TOOLS,
    $,
    escHtml,
    formatBytes,
    stripExt,
    toast,
    setStatus,
    copyText,
    triggerDownload,
    ensureLibs,
    consumePendingFiles,
    wireDropzone,
    loadImageFromFile,
    registerTool,
    openTool,
    showCatalog,
    boot
  };
})(window);
