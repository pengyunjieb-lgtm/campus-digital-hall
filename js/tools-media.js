(function (global) {
  'use strict';
  const C = global.HallCore;

  function floatTo16BitPCM(f32) {
    const out = new Int16Array(f32.length);
    for (let i = 0; i < f32.length; i++) {
      const s = Math.max(-1, Math.min(1, f32[i]));
      out[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
    }
    return out;
  }

  function encodeWavBlob(channelsData, sampleRate) {
    const numCh = channelsData.length;
    const numSamples = channelsData[0].length;
    const blockAlign = numCh * 2;
    const dataSize = numSamples * blockAlign;
    const buf = new ArrayBuffer(44 + dataSize);
    const view = new DataView(buf);
    const w = (off, s) => { for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i)); };
    w(0, 'RIFF'); view.setUint32(4, 36 + dataSize, true); w(8, 'WAVE'); w(12, 'fmt ');
    view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, numCh, true);
    view.setUint32(24, sampleRate, true); view.setUint32(28, sampleRate * blockAlign, true);
    view.setUint16(32, blockAlign, true); view.setUint16(34, 16, true);
    w(36, 'data'); view.setUint32(40, dataSize, true);
    let offset = 44;
    for (let i = 0; i < numSamples; i++) {
      for (let ch = 0; ch < numCh; ch++) {
        const s = Math.max(-1, Math.min(1, channelsData[ch][i]));
        view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
        offset += 2;
      }
    }
    return new Blob([buf], { type: 'audio/wav' });
  }

  async function encodeMp3Blob(channelsData, sampleRate) {
    await C.ensureLibs(['lamejs']);
    const numCh = Math.min(2, channelsData.length);
    const enc = new global.lamejs.Mp3Encoder(numCh, sampleRate, 128);
    const left = floatTo16BitPCM(channelsData[0]);
    const right = numCh === 2 ? floatTo16BitPCM(channelsData[1]) : null;
    const block = 1152, chunks = [];
    for (let i = 0; i < left.length; i += block) {
      const l = left.subarray(i, i + block);
      const mp3 = numCh === 2 ? enc.encodeBuffer(l, right.subarray(i, i + block)) : enc.encodeBuffer(l);
      if (mp3.length > 0) chunks.push(new Uint8Array(mp3));
    }
    const end = enc.flush();
    if (end.length > 0) chunks.push(new Uint8Array(end));
    return new Blob(chunks, { type: 'audio/mpeg' });
  }

  // 1. Audio Convert & Trim
  C.registerTool('audio', (stage) => {
    let audioState = null, outUrl = null;
    stage.innerHTML = `
      <div class="dropzone compact" id="au_dz">
        <input type="file" id="au_in" accept="audio/*" hidden />
        <div class="dz-icon">🎵</div>
        <div class="dz-title">拖入或选择音频文件（M4A / MP3 / WAV / OGG）</div>
        <div class="dz-hint">口语作业手机录音转通用 MP3，或社团晚会伴奏按秒精准裁剪</div>
        <button type="button" class="primary-btn" id="au_pick">选择音频</button>
      </div>
      <div class="card" id="au_card" hidden>
        <div class="file-meta">
          <span class="file-badge">AUDIO</span>
          <div class="file-info"><div class="file-name" id="au_name"></div><div class="file-size" id="au_meta"></div></div>
          <button type="button" class="ghost-btn" id="au_clear">重选</button>
        </div>
        <div class="grid-2">
          <label class="field"><span>输出格式</span>
            <select id="au_fmt"><option value="mp3">MP3（128 kbps 通用）</option><option value="wav">WAV（16-bit 无损）</option></select>
          </label>
          <label class="field"><span>裁剪起止（秒）</span>
            <div class="range-pair"><input type="number" id="au_s" min="0" step="0.5" value="0" /><span>—</span><input type="number" id="au_e" min="0" step="0.5" value="0" /></div>
          </label>
        </div>
        <div class="btn-row"><button type="button" class="primary-btn full" id="au_run">开始转码 / 裁剪</button></div>
      </div>
      <div class="status-bar" id="au_st" hidden></div>
      <div class="card" id="au_res" hidden>
        <div class="result-head"><span class="ok-badge">✓ 音频生成完成</span><span class="file-size" id="au_rmeta"></span></div>
        <audio id="au_pl" controls class="audio-player"></audio>
        <div class="btn-row"><a class="primary-btn full" id="au_dl" download>下载音频文件</a></div>
      </div>
    `;
    const el = (id) => stage.querySelector('#' + id);
    C.wireDropzone(el('au_dz'), el('au_in'), el('au_pick'), async (fs) => {
      const f = fs[0]; if (!f) return;
      C.setStatus(el('au_st'), '正在解码本地音频波形…');
      try {
        const AC = global.AudioContext || global.webkitAudioContext;
        const ctx = new AC();
        const buf = await ctx.decodeAudioData((await f.arrayBuffer()).slice(0));
        await ctx.close();
        audioState = { file: f, buffer: buf };
        el('au_name').textContent = f.name;
        el('au_meta').textContent = `${buf.duration.toFixed(1)} 秒 · ${buf.sampleRate} Hz · ${buf.numberOfChannels} 声道 · ${C.formatBytes(f.size)}`;
        el('au_s').value = '0';
        el('au_e').value = buf.duration.toFixed(1);
        el('au_e').max = buf.duration.toFixed(1);
        el('au_dz').hidden = true; el('au_card').hidden = false; el('au_res').hidden = true;
        C.setStatus(el('au_st'), '');
      } catch (e) {
        C.setStatus(el('au_st'), '解码失败：请确认文件为常见音频格式（MP3/WAV/M4A/OGG）。', 'error');
      }
    });
    el('au_clear').addEventListener('click', () => { audioState = null; el('au_dz').hidden = false; el('au_card').hidden = true; el('au_res').hidden = true; C.setStatus(el('au_st'), ''); });
    el('au_run').addEventListener('click', async () => {
      if (!audioState) return;
      el('au_run').disabled = true;
      C.setStatus(el('au_st'), '正在本地开源编码…');
      try {
        const { file, buffer } = audioState;
        const fmt = el('au_fmt').value;
        const s = Math.max(0, Number(el('au_s').value) || 0);
        const e = Math.min(buffer.duration, Number(el('au_e').value) || buffer.duration);
        if (e <= s) throw new Error('结束时间必须大于开始时间');
        const ss = Math.floor(s * buffer.sampleRate), es = Math.floor(e * buffer.sampleRate);
        const channels = [];
        for (let ch = 0; ch < Math.min(2, buffer.numberOfChannels); ch++) channels.push(buffer.getChannelData(ch).slice(ss, es));
        await new Promise((r) => setTimeout(r, 20));
        const blob = fmt === 'mp3' ? await encodeMp3Blob(channels, buffer.sampleRate) : encodeWavBlob(channels, buffer.sampleRate);
        if (outUrl) URL.revokeObjectURL(outUrl);
        outUrl = URL.createObjectURL(blob);
        el('au_pl').src = outUrl;
        el('au_rmeta').textContent = `${(e - s).toFixed(1)} 秒 · ${fmt.toUpperCase()} · ${C.formatBytes(blob.size)}`;
        el('au_dl').href = outUrl;
        el('au_dl').download = `${C.stripExt(file.name)}_处理.${fmt}`;
        el('au_res').hidden = false;
        C.setStatus(el('au_st'), '');
      } catch (err) {
        C.setStatus(el('au_st'), '处理失败：' + (err.message || err), 'error');
      } finally {
        el('au_run').disabled = false;
      }
    });
    return () => { if (outUrl) URL.revokeObjectURL(outUrl); };
  });

  // 2. Video Extract Audio / Video to GIF / Frame Snapshot
  C.registerTool('video_tools', (stage) => {
    let vidFile = null, vidUrl = null;
    stage.innerHTML = `
      <div class="dropzone compact" id="vt_dz">
        <input type="file" id="vt_in" accept="video/*" hidden />
        <div class="dz-icon">🎞️</div>
        <div class="dz-title">拖入本地视频（MP4 / WebM / MOV）</div>
        <div class="dz-hint">三合一：提取纯音频 MP3/WAV · 截片段生成 PPT 轻量 GIF 动图 · 导出高清封面帧</div>
        <button type="button" class="primary-btn" id="vt_pick">选择视频文件</button>
      </div>
      <div class="card" id="vt_card" hidden>
        <div class="file-meta">
          <span class="file-badge">VIDEO</span>
          <div class="file-info"><div class="file-name" id="vt_name"></div><div class="file-size" id="vt_meta"></div></div>
          <button type="button" class="ghost-btn" id="vt_clear">重选</button>
        </div>
        <video id="vt_vid" controls class="video-player" style="max-height:220px" muted></video>
        <div class="grid-3">
          <label class="field"><span>GIF 起始秒</span><input type="number" id="vt_gs" min="0" step="0.5" value="0" /></label>
          <label class="field"><span>GIF 时长（秒，建议≤8s）</span><input type="number" id="vt_gd" min="0.5" max="15" step="0.5" value="3" /></label>
          <label class="field"><span>GIF 宽度 / 帧率</span>
            <select id="vt_gp">
              <option value="360,8" selected>360px · 8 FPS（轻量推荐）</option>
              <option value="480,10">480px · 10 FPS（高清演示）</option>
              <option value="280,6">280px · 6 FPS（极小体积）</option>
            </select>
          </label>
        </div>
        <div class="btn-row">
          <button type="button" class="primary-btn" id="vt_gif">生成 GIF 动图</button>
          <button type="button" class="secondary-btn" id="vt_mp3">提取纯音频 MP3</button>
          <button type="button" class="secondary-btn" id="vt_frame">截取当前帧 PNG</button>
        </div>
        <div class="status-bar" id="vt_st" hidden></div>
        <div class="preview-box" id="vt_pv" hidden></div>
      </div>
    `;
    const el = (id) => stage.querySelector('#' + id);
    C.wireDropzone(el('vt_dz'), el('vt_in'), el('vt_pick'), (fs) => {
      const f = fs[0]; if (!f) return;
      vidFile = f;
      if (vidUrl) URL.revokeObjectURL(vidUrl);
      vidUrl = URL.createObjectURL(f);
      const v = el('vt_vid');
      v.src = vidUrl;
      v.onloadedmetadata = () => {
        el('vt_name').textContent = f.name;
        el('vt_meta').textContent = `${v.videoWidth}×${v.videoHeight} · ${v.duration.toFixed(1)} 秒 · ${C.formatBytes(f.size)}`;
        el('vt_gd').value = Math.min(3, Math.max(0.5, Number(v.duration.toFixed(1))));
        el('vt_dz').hidden = true; el('vt_card').hidden = false;
      };
    });
    el('vt_clear').addEventListener('click', () => { vidFile = null; el('vt_dz').hidden = false; el('vt_card').hidden = true; el('vt_pv').hidden = true; C.setStatus(el('vt_st'), ''); });

    el('vt_frame').addEventListener('click', () => {
      const v = el('vt_vid');
      if (!v.videoWidth) return;
      const cv = document.createElement('canvas'); cv.width = v.videoWidth; cv.height = v.videoHeight;
      cv.getContext('2d').drawImage(v, 0, 0);
      cv.toBlob((b) => {
        C.triggerDownload(b, `${C.stripExt(vidFile.name)}_${v.currentTime.toFixed(1)}s.png`);
        C.setStatus(el('vt_st'), `已导出第 ${v.currentTime.toFixed(1)} 秒高清截图（${cv.width}×${cv.height}）`);
      }, 'image/png');
    });

    el('vt_mp3').addEventListener('click', async () => {
      if (!vidFile) return;
      el('vt_mp3').disabled = true;
      C.setStatus(el('vt_st'), '正在从视频容器解码音轨并编码为 MP3…');
      try {
        const AC = global.AudioContext || global.webkitAudioContext;
        const ctx = new AC();
        const buf = await ctx.decodeAudioData((await vidFile.arrayBuffer()).slice(0));
        await ctx.close();
        const chs = [];
        for (let ch = 0; ch < Math.min(2, buf.numberOfChannels); ch++) chs.push(buf.getChannelData(ch));
        const blob = await encodeMp3Blob(chs, buf.sampleRate);
        C.triggerDownload(blob, C.stripExt(vidFile.name) + '_提取音频.mp3');
        C.setStatus(el('vt_st'), `音频提取完成：${buf.duration.toFixed(1)} 秒 · ${C.formatBytes(blob.size)}`);
      } catch (e) {
        C.setStatus(el('vt_st'), '无法解码该视频音轨（可能为无声视频或浏览器不支持的音频编码）。', 'error');
      } finally {
        el('vt_mp3').disabled = false;
      }
    });

    el('vt_gif').addEventListener('click', async () => {
      const v = el('vt_vid');
      if (!v.videoWidth) return;
      el('vt_gif').disabled = true;
      C.setStatus(el('vt_st'), '正在加载开源 gifenc 抽帧编码 GIF…');
      try {
        await C.ensureLibs(['gifenc']);
        const { GIFEncoder, quantize, applyPalette } = global.gifenc;
        const [targetW, fps] = el('vt_gp').value.split(',').map(Number);
        const start = Math.max(0, Number(el('vt_gs').value) || 0);
        const dur = Math.min(v.duration - start, Math.max(0.5, Number(el('vt_gd').value) || 3));
        const totalFrames = Math.max(2, Math.min(120, Math.round(dur * fps)));
        const w = Math.min(targetW, v.videoWidth);
        const h = Math.round((v.videoHeight * w) / v.videoWidth);
        const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
        const ctx = cv.getContext('2d', { willReadFrequently: true });
        const gif = GIFEncoder();
        const delayMs = Math.round(1000 / fps);
        v.pause();

        for (let i = 0; i < totalFrames; i++) {
          const t = start + (i / fps);
          C.setStatus(el('vt_st'), `正在抽取并编码第 ${i + 1} / ${totalFrames} 帧…`);
          await new Promise((resolve) => {
            const onSeeked = () => { v.removeEventListener('seeked', onSeeked); resolve(); };
            v.addEventListener('seeked', onSeeked);
            v.currentTime = Math.min(v.duration - 0.01, t);
          });
          ctx.drawImage(v, 0, 0, w, h);
          const { data } = ctx.getImageData(0, 0, w, h);
          const palette = quantize(data, 128);
          const index = applyPalette(data, palette);
          gif.writeFrame(index, w, h, { palette, delay: delayMs });
        }
        gif.finish();
        const blob = new Blob([gif.bytes()], { type: 'image/gif' });
        C.triggerDownload(blob, `${C.stripExt(vidFile.name)}_动图.gif`);
        el('vt_pv').innerHTML = '';
        const img = document.createElement('img'); img.src = URL.createObjectURL(blob);
        el('vt_pv').appendChild(img); el('vt_pv').hidden = false;
        C.setStatus(el('vt_st'), `GIF 生成完成：${w}×${h} · ${totalFrames} 帧 · ${C.formatBytes(blob.size)}`);
      } catch (e) {
        C.setStatus(el('vt_st'), 'GIF 生成失败：' + (e.message || e), 'error');
      } finally {
        el('vt_gif').disabled = false;
      }
    });
    return () => { if (vidUrl) URL.revokeObjectURL(vidUrl); };
  });

  // 3. Browser Native Screen Recorder (Zero Install)
  C.registerTool('screen_rec', (stage) => {
    let recorder = null, streams = [], chunks = [], timer = null, sec = 0, outUrl = null;
    stage.innerHTML = `
      <div class="card">
        <div class="card-title"><span>免装 OBS · 浏览器原生录屏</span><span class="file-size" id="sr_t">00:00</span></div>
        <div class="dz-hint">适合在机房或临时电脑录制 1–5 分钟作业/比赛演示视频，支持同步录麦克风讲解，录完直接下载本地视频文件。</div>
        <div class="grid-2">
          <label class="field"><span>同时录制麦克风解说</span>
            <select id="sr_mic"><option value="no">仅录屏幕画面与系统音</option><option value="yes">同时录制麦克风语音</option></select>
          </label>
          <label class="field"><span>清晰度帧率</span>
            <select id="sr_fps"><option value="30" selected>标准流畅 30 FPS</option><option value="15">轻量省体积 15 FPS</option></select>
          </label>
        </div>
        <div class="btn-row">
          <button type="button" class="primary-btn full" id="sr_start">⏺️ 开始录制屏幕 / 窗口</button>
          <button type="button" class="danger-btn" id="sr_stop" disabled>⏹ 停止录制</button>
          <a class="secondary-btn" href="./?tool=screen_rec" target="_blank" rel="noopener">新窗口打开 ↗</a>
        </div>
        <div class="status-bar" id="sr_st" hidden></div>
        <div id="sr_res" hidden style="display:flex;flex-direction:column;gap:8px">
          <video id="sr_pl" controls class="video-player" style="max-height:220px"></video>
          <a class="primary-btn full" id="sr_dl" download="屏幕演示录制.webm">下载录制视频 (.webm)</a>
        </div>
      </div>
    `;
    const el = (id) => stage.querySelector('#' + id);
    function stopAll() {
      clearInterval(timer);
      if (recorder && recorder.state !== 'inactive') recorder.stop();
      streams.forEach((s) => s.getTracks().forEach((t) => t.stop()));
      streams = [];
      el('sr_start').disabled = false; el('sr_stop').disabled = true;
    }
    el('sr_start').addEventListener('click', async () => {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) {
        C.setStatus(el('sr_st'), '当前内置小窗环境不支持直接调起录屏权限，请点击上方「新窗口打开 ↗」即可正常录屏！', 'warn');
        return;
      }
      try {
        const fps = Number(el('sr_fps').value);
        const disp = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: fps }, audio: true });
        streams.push(disp);
        let finalStream = disp;
        if (el('sr_mic').value === 'yes') {
          try {
            const mic = await navigator.mediaDevices.getUserMedia({ audio: true });
            streams.push(mic);
            finalStream = new MediaStream([...disp.getVideoTracks(), ...disp.getAudioTracks(), ...mic.getAudioTracks()]);
          } catch (e) { C.toast('麦克风授权未开启，已仅录制屏幕'); }
        }
        chunks = [];
        const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9') ? 'video/webm;codecs=vp9' : 'video/webm';
        recorder = new MediaRecorder(finalStream, { mimeType: mime });
        recorder.ondataavailable = (ev) => { if (ev.data.size > 0) chunks.push(ev.data); };
        recorder.onstop = () => {
          const blob = new Blob(chunks, { type: 'video/webm' });
          if (outUrl) URL.revokeObjectURL(outUrl);
          outUrl = URL.createObjectURL(blob);
          el('sr_pl').src = outUrl;
          el('sr_dl').href = outUrl;
          el('sr_dl').download = `演示录屏_${sec}秒.webm`;
          el('sr_res').hidden = false;
          C.setStatus(el('sr_st'), `录制完成：时长 ${sec} 秒 · ${C.formatBytes(blob.size)}`);
        };
        disp.getVideoTracks()[0].addEventListener('ended', stopAll);
        recorder.start(500);
        sec = 0;
        el('sr_t').textContent = '00:00';
        timer = setInterval(() => {
          sec++;
          el('sr_t').textContent = String(Math.floor(sec / 60)).padStart(2, '0') + ':' + String(sec % 60).padStart(2, '0');
        }, 1000);
        el('sr_start').disabled = true; el('sr_stop').disabled = false; el('sr_res').hidden = true;
        C.setStatus(el('sr_st'), '正在录制中… 随时可点击「停止录制」或浏览器顶栏「停止共享」。');
      } catch (e) {
        C.setStatus(el('sr_st'), '未能启动录屏（可能是取消选择或当前 iframe 限制）：建议点击「新窗口打开 ↗」全屏使用。', 'warn');
        stopAll();
      }
    });
    el('sr_stop').addEventListener('click', stopAll);
    return () => { stopAll(); if (outUrl) URL.revokeObjectURL(outUrl); };
  });
})(window);
