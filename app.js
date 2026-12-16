'use strict';
const $ = id => document.getElementById(id);
const video = $('video');
const on = id => $(id).getAttribute('aria-pressed') === 'true';
let screen, gains = {}, cam,
    state = 'idle', recorder, streams = [], audioCtx, handle, writer, writes, chunks,
    bytes, elapsed, since, ticker, frame, url, cancelled, failure;

const say = (text, type = 'info') => { $('msg').textContent = text; $('msg').className = `toastx ${type}`;
  clearTimeout(say.timer);
  if (type === 'info' || type === 'success') say.timer = setTimeout(() => $('msg').className = 'toastx gone', 5000);
};
const icons = { mic: ['mic-fill', 'mic-mute-fill'], sys: ['volume-up-fill', 'volume-mute-fill'], cam: ['camera-video-fill', 'camera-video-off-fill'] };
const setPressed = (id, value) => {
  $(id).setAttribute('aria-pressed', value);
  $(id).firstElementChild.className = `bi bi-${icons[id][value ? 0 : 1]}`;
};

function setState(next) {
  state = document.body.dataset.state = next;
  const active = next === 'recording' || next === 'paused';
  $('start').disabled = $('options').disabled = next !== 'idle';
  $('pause').disabled = !active;
  $('stop').disabled = !(active || next === 'starting');
  $('pick').disabled = next !== 'idle';
  const label = next === 'paused' ? 'Resume' : 'Pause';
  $('pause').ariaLabel = $('pause').title = label;
  $('pause').firstElementChild.className = `bi bi-${label === 'Resume' ? 'play' : 'pause'}-fill`;
  ['mic', 'sys'].forEach(id => $(id).disabled = next !== 'idle' && !(active && gains[id]));
}

[['MP4', 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'mp4'],
 ['WebM (VP9)', 'video/webm;codecs=vp9,opus', 'webm'],
 ['WebM (VP8)', 'video/webm;codecs=vp8,opus', 'webm']]
  .filter(f => window.MediaRecorder?.isTypeSupported(f[1]))
  .concat([['MKV', ['video/x-matroska;codecs=avc1,opus', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus'].find(m => window.MediaRecorder?.isTypeSupported(m)), 'mkv']].filter(f => f[1]))
  .forEach(([label, mime, ext]) => { const o = new Option(label, mime); o.dataset.ext = ext; $('format').add(o); });

const ext = () => $('format').selectedOptions[0].dataset.ext;
const fileName = () => `${$('name').value.replace(/[^\w -]/g, '').trim() || 'recording'}-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.${ext()}`;

function resetDestination() {
  handle = null;
  $('dest').textContent = window.showSaveFilePicker ? 'Saves to your Downloads folder.'
    : 'This browser cannot pick a folder. Files go to its download location.';
}
resetDestination();
$('choose').hidden = !window.showSaveFilePicker;
$('format').onchange = resetDestination;

$('choose').onclick = async () => {
  try {
    const type = ext() === 'mkv' ? 'video/x-matroska' : $('format').value.split(';')[0];
    handle = await showSaveFilePicker({ suggestedName: fileName(), types: [{ accept: { [type]: ['.' + ext()] } }] });
    $('dest').textContent = `Next recording saves to: ${handle.name}`;
  } catch (e) { if (e.name !== 'AbortError') say(e.message, 'danger'); }
};

async function listMics() {
  const selected = $('micId').value;
  const mics = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'audioinput' && d.deviceId && d.label);
  if (!mics.length) return;
  $('micId').replaceChildren(new Option('Default microphone', ''), ...mics.map(d => new Option(d.label, d.deviceId)));
  $('micId').value = selected;
}

const volume = id => { if (gains[id]) gains[id].gain.value = on(id) ? +$(id + 'Vol').value : 0; };

function mixAudio(sources) {
  const out = audioCtx.createMediaStreamDestination();
  const analyser = audioCtx.createAnalyser();
  analyser.fftSize = 512;
  sources.forEach(([id, stream]) => {
    const gain = gains[id] = audioCtx.createGain();
    audioCtx.createMediaStreamSource(stream).connect(gain);
    gain.connect(out); gain.connect(analyser);
    volume(id);
  });
  const data = new Uint8Array(analyser.fftSize);
  let last = 0;
  (function draw(now = 0) {
    frame = requestAnimationFrame(draw);
    if (now - last < 66) return;
    last = now;
    analyser.getByteTimeDomainData(data);
    $('level').value = Math.min(1, data.reduce((m, v) => Math.max(m, Math.abs(v - 128)), 0) / 100);
  })();
  return out.stream.getAudioTracks();
}

function cleanup() {
  clearInterval(ticker); cancelAnimationFrame(frame);
  streams.forEach(s => s.getTracks().forEach(t => t.stop()));
  streams = [];
  audioCtx?.close(); audioCtx = null; gains = {};
  dropScreen(); $('count').textContent = ''; $('level').value = 0;
}

function tick() {
  const s = Math.floor((elapsed + (state === 'recording' ? performance.now() - since : 0)) / 1000);
  $('time').value = [s / 3600, s / 60 % 60, s % 60].map(n => String(Math.floor(n)).padStart(2, '0')).join(':');
}

async function start() {
  if (state !== 'idle') return;
  if (!navigator.mediaDevices?.getDisplayMedia || !$('format').value) return say('Screen recording is not supported here. Use a desktop browser over HTTPS or localhost.', 'danger');
  setState('starting'); writer = null; cancelled = false; failure = null;
  try {
    audioCtx = new AudioContext();
    if (!screen) await pick();
    const track = screen.getVideoTracks()[0];
    let micStream;
    if (on('mic')) {
      const id = $('micId').value;
      streams.push(micStream = await navigator.mediaDevices.getUserMedia({ audio: { deviceId: id ? { exact: id } : undefined, echoCancellation: true, noiseSuppression: true } }));
      listMics();
    }
    const noSystem = on('sys') && !screen.getAudioTracks().length;
    say(noSystem ? 'No system sound was shared. To include it, stop and tick "Share audio" in the browser dialog.' : 'Get ready.', noSystem ? 'warning' : 'info');
    for (let n = +$('delay').value; n > 0 && !cancelled; n--) {
      $('count').textContent = n;
      $('count').classList.remove('pop'); void $('count').offsetWidth; $('count').classList.add('pop');
      await new Promise(r => setTimeout(r, 1000));
    }
    $('count').textContent = '';
    if (cancelled || track.readyState === 'ended') { cleanup(); setState('idle'); return say('Recording cancelled.'); }

    const sources = [['mic', micStream], ['sys', screen]].filter(([, s]) => s?.getAudioTracks().length);
    await audioCtx.resume();
    const audio = sources.length ? mixAudio(sources) : [];
    writer = handle ? await handle.createWritable() : null;
    writes = Promise.resolve(); chunks = []; bytes = elapsed = 0;
    await refresh();
    recorder = new MediaRecorder(new MediaStream([comp ? comp.getVideoTracks()[0] : track, ...audio]), { mimeType: $('format').value, videoBitsPerSecond: +$('rate').value, audioBitsPerSecond: 128000 });
    recorder.ondataavailable = ({ data }) => {
      if (!data.size) return;
      bytes += data.size;
      $('size').textContent = `${(bytes / 1048576).toFixed(1)} MB`;
      if (!writer) return chunks.push(data);
      writes = writes.then(() => writer.write(data)).catch(e => { failure = e; stop(); });
    };
    recorder.onstop = save;
    recorder.start(1000);
    since = performance.now(); setState('recording'); ticker = setInterval(() => {
      tick();
      const limit = +$('limit').value * 60000;
      if (limit && state === 'recording' && elapsed + performance.now() - since >= limit) stop();
    }, 250);
    if (!noSystem) say('Recording. Keep this tab open.', 'danger');
  } catch (e) {
    cleanup(); await writer?.abort().catch(() => {}); writer = null; setState('idle');
    say(e.name === 'NotAllowedError' ? 'Permission was denied or the dialog was closed.' : `Could not start: ${e.message}`, 'warning');
  }
}

function stop() {
  if (state === 'starting') { cancelled = true; return; }
  if (state !== 'recording' && state !== 'paused') return;
  tick(); setState('saving');
  recorder.stop();
}

async function save() {
  cleanup(); setState('saving');
  try {
    let blob, name;
    if (writer) {
      await writes;
      if (failure) { await writer.abort().catch(() => {}); throw failure; }
      await writer.close();
      blob = await handle.getFile(); name = handle.name;
    } else {
      blob = new Blob(chunks, { type: recorder.mimeType }); name = fileName();
    }
    url = URL.createObjectURL(blob);
    const item = document.createElement('li');
    item.append(Object.assign(document.createElement('a'), { href: url, download: name, textContent: name }));
    $('history').prepend(item);
    if ($('history').children.length > 5) { URL.revokeObjectURL($('history').lastChild.firstChild.href); $('history').lastChild.remove(); }
    if (!writer) Object.assign(document.createElement('a'), { href: url, download: name }).click();
    video.src = url; video.controls = true; video.muted = false;
    say(`Saved ${name}`, 'success');
  } catch (e) { say(`Could not save the recording: ${e.message}`, 'danger'); }
  writer = null; chunks = []; resetDestination(); setState('idle');
}

function togglePause() {
  if (state === 'recording') { recorder.pause(); elapsed += performance.now() - since; setState('paused'); }
  else if (state === 'paused') { recorder.resume(); since = performance.now(); setState('recording'); }
}

$('start').onclick = start;
$('stop').onclick = stop;
$('pause').onclick = togglePause;
addEventListener('keydown', e => {
  if (!e.altKey || !e.shiftKey || e.repeat) return;
  if (e.code === 'KeyR') { e.preventDefault(); state === 'idle' ? start() : stop(); }
  if (e.code === 'KeyS' && !$('shot').disabled) { e.preventDefault(); $('shot').click(); }
  if (e.code === 'KeyP') { e.preventDefault(); togglePause(); }
});
addEventListener('beforeunload', e => { if (state !== 'idle') e.preventDefault(); });
navigator.mediaDevices?.enumerateDevices && listMics();

function dropScreen() {
  screen?.getTracks().forEach(t => t.stop());
  screen = null; stopComp(); video.srcObject = null;
  $('selfbox').hidden = !cam; $('shot').disabled = true;
  $('source').hidden = video.hasAttribute('src');
}

async function pick() {
    const height = +$('res').value;
    const next = await navigator.mediaDevices.getDisplayMedia({
      video: { displaySurface: $('surface').value, frameRate: { ideal: +$('fps').value },
        ...(height && { height: { max: height }, width: { max: height * 16 / 9 } }) },
      audio: on('sys') && { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      selfBrowserSurface: 'exclude', monitorTypeSurfaces: 'include'
    });
  dropScreen(); screen = next;
  screen.getVideoTracks()[0].onended = () => state === 'idle' ? dropScreen() : stop();
  video.removeAttribute('src'); video.controls = false; video.muted = true;
  $('source').hidden = true;
  await refresh();
  $('shot').disabled = false;
}

setPressed('mic', false);
setPressed('cam', false);
say($('msg').textContent);
$('pick').onclick = () => pick()
  .then(() => say('Check the preview. Wrong monitor? Choose the screen again.'))
  .catch(e => say(`No screen selected: ${e.message}`, 'warning'));
addEventListener('pagehide', () => cam?.getTracks().forEach(t => t.stop()));
['surface', 'res', 'fps'].forEach(id => $(id).onchange = () => state === 'idle' && dropScreen());
['mic', 'sys'].forEach(id => {
  $(id).onclick = () => {
    setPressed(id, !on(id));
    volume(id);
    if (id === 'sys' && state === 'idle' && on(id) && screen && !screen.getAudioTracks().length) dropScreen();
  };
  $(id + 'Vol').oninput = () => volume(id);
});
$('gear').onclick = () => {
  $('panel').hidden = !$('panel').hidden;
  $('gear').setAttribute('aria-expanded', !$('panel').hidden);
};
$('shot').onclick = () => {
  const c = Object.assign(document.createElement('canvas'), { width: video.videoWidth, height: video.videoHeight });
  c.getContext('2d').drawImage(video, 0, 0);
  c.toBlob(blob => {
    const href = URL.createObjectURL(blob);
    Object.assign(document.createElement('a'), { href, download: `screenshot-${Date.now()}.png` }).click();
    setTimeout(() => URL.revokeObjectURL(href), 1000);
  });
};
$('cam').onclick = async () => {
  $('cam').disabled = true;
  try {
    if (cam) {
      cam.getTracks().forEach(t => t.stop()); cam = null;
    } else cam = await navigator.mediaDevices.getUserMedia({ video: true });
    $('self').srcObject = cam;
    if (cam) await $('self').play();
    $('selfbox').hidden = !cam || !!comp;
    setPressed('cam', !!cam);
    await refresh();
    if (cam && state !== 'idle' && !comp) say('Turn the camera on before recording to include it.', 'warning');
  } catch (e) { say(`Camera unavailable: ${e.message}`, 'warning'); }
  $('cam').disabled = false;
};
video.addEventListener('loadeddata', () => { $('shot').disabled = false; $('source').hidden = true; });

const source = document.createElement('video');
source.muted = true;
let comp, worker, place = [1, 1];

function draw(ctx) {
  const { width: W, height: H } = ctx.canvas;
  const k = Math.min(W / source.videoWidth, H / source.videoHeight);
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
  ctx.drawImage(source, (W - source.videoWidth * k) / 2, (H - source.videoHeight * k) / 2, source.videoWidth * k, source.videoHeight * k);
  const face = $('self');
  if (cam && face.videoWidth) {
    const round = $('shape').value === 'circle', m = W * .02;
    const w = W * +$('camSize').value, h = round ? w : w * face.videoHeight / face.videoWidth;
    const x = m + place[0] * (W - w - 2 * m), y = m + place[1] * (H - h - 2 * m);
    const crop = round ? Math.min(face.videoWidth, face.videoHeight) : 0;
    const sw = crop || face.videoWidth, sh = crop || face.videoHeight;
    ctx.save();
    ctx.beginPath(); ctx.roundRect(x, y, w, h, round ? w / 2 : w * .08); ctx.clip();
    if ($('mirror').checked) { ctx.translate(2 * x + w, 0); ctx.scale(-1, 1); }
    ctx.drawImage(face, (face.videoWidth - sw) / 2, (face.videoHeight - sh) / 2, sw, sh, x, y, w, h);
    ctx.restore();
  }
  const text = $('mark').value.trim();
  if (text) {
    ctx.font = `600 ${Math.round(H / 32)}px system-ui`;
    ctx.textBaseline = 'top'; ctx.lineWidth = 4;
    ctx.strokeStyle = '#0009'; ctx.fillStyle = '#fff';
    ctx.strokeText(text, W * .02, H * .02); ctx.fillText(text, W * .02, H * .02);
  }
}

function stopComp() {
  worker?.terminate(); comp?.getTracks().forEach(t => t.stop());
  worker = comp = null; source.srcObject = null;
}

async function refresh() {
  if (!screen) return;
  const busy = state === 'recording' || state === 'paused';
  const need = cam || $('mark').value.trim();
  if (!busy && !need) stopComp();
  if (!busy && need && !comp) {
    source.srcObject = screen; await source.play();
    const canvas = Object.assign(document.createElement('canvas'), { width: source.videoWidth, height: source.videoHeight });
    const ctx = canvas.getContext('2d', { alpha: false });
    draw(ctx);
    comp = canvas.captureStream(+$('fps').value);
    const code = URL.createObjectURL(new Blob([`setInterval(() => postMessage(0), ${1000 / +$('fps').value})`]));
    worker = new Worker(code); URL.revokeObjectURL(code);
    worker.onmessage = () => draw(ctx);
  }
  const view = comp || screen;
  if (video.srcObject !== view) {
    video.removeAttribute('src'); video.controls = false; video.muted = true;
    video.srcObject = view; await video.play();
  }
  $('selfbox').hidden = !cam || !!comp;
}

$('mark').onchange = refresh;
$('pos').onchange = () => place = $('pos').value.split(',').map(Number);

video.onpointerdown = video.onpointermove = e => {
  if (!comp || !cam || !(e.buttons & 1)) return;
  const box = video.getBoundingClientRect(), k = Math.min(box.width / video.videoWidth, box.height / video.videoHeight);
  const w = video.videoWidth * k, h = video.videoHeight * k;
  place = [(e.clientX - box.left - (box.width - w) / 2) / w, (e.clientY - box.top - (box.height - h) / 2) / h]
    .map(v => Math.min(1, Math.max(0, v)));
  video.setPointerCapture(e.pointerId);
};
