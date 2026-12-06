# 校园数字生活大厅 · 开源文件工具箱

宜宾学院 2026 年「数智宜院」师生智能体大赛参赛作品「校园数字生活大厅」配套浏览器端开源执行引擎。

## 核心特点
- **AI 负责理解与调度，开源程序负责执行与验证**：由超星智能体识别学生自然语言需求并唤起对应内嵌工具卡片。
- **100% 浏览器本地确定性处理**：文件不上传至任何第三方服务器，保护学生文档与隐私安全。
- **零外部 CDN 依赖**：全部开源组件随静态站点打包，校园网环境稳定秒开。

## 包含能力
1. **Word（`.docx`）转真实 PDF**（`docx-preview` + `JSZip` + `html2canvas` + `jsPDF`）
2. **PDF 合并（可调顺序）/ 拆分提取 / 图片合 PDF**（`pdf-lib`）
3. **图片压缩 / 格式互转（JPG·PNG·WebP）/ 缩放去 EXIF**（HTML5 Canvas）
4. **音频转 MP3 / WAV 与按秒裁剪**（Web Audio API + `lamejs`）

## 开源组件许可声明
- `docx-preview` — MIT License
- `JSZip` — MIT / GPLv3 Dual License
- `html2canvas` — MIT License
- `jsPDF` — MIT License
- `pdf-lib` — MIT License
- `lamejs` — LGPL-3.0 License
