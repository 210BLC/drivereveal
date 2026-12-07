// DriveReveal setup guide – UI logic
// The native host (guide.js) writes state.js every second and reads commands from document.title.

const $ = (id) => document.getElementById(id);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- talk to the host ----------
let cmdN = 0;
function send(cmd) { document.title = `cmd:${cmd}:${++cmdN}`; }

// ---------- code skull (from skull.c) ----------
function renderArt(el) {
  const segs = [];
  const n = SKULL_ART.rows.length;
  SKULL_ART.rows.forEach((row, r) => {
    const kinds = SKULL_ART.kinds[r];
    let i = 0;
    while (i < row.length) {
      const k = kinds[i] || '.';
      let j = i;
      while (j < row.length && (kinds[j] || '.') === k) j++;
      const text = row.slice(i, j);
      if (k === '.') el.appendChild(document.createTextNode(text));
      else {
        const s = document.createElement('span');
        s.className = k; s.textContent = text;
        if (k === 'f') {
          s.style.setProperty('--r', r);
          s.style.setProperty('--dx', ((r % 2 ? -1 : 1) * (0.5 + 2 * (1 - r / n))).toFixed(2) + 'px');
          segs.push(s);
        }
        el.appendChild(s);
      }
      i = j;
    }
    el.appendChild(document.createTextNode('\n'));
  });
  return segs;
}
const flames = [...renderArt($('art1')), ...renderArt($('art2'))];
if (!reduced) {
  const CH = '*/;(){}[]<>=+-!#%&|^~0123456789abcdefghijklmnopqrstuvwxyz';
  setInterval(() => {
    for (let k = 0; k < 6; k++) {
      const s = flames[(Math.random() * flames.length) | 0], t = s.textContent, a = (Math.random() * t.length) | 0;
      s.textContent = t.slice(0, a) + CH[(Math.random() * CH.length) | 0] + t.slice(a + 1);
    }
    const hot = flames[(Math.random() * flames.length) | 0];
    hot.classList.add('hot'); setTimeout(() => hot.classList.remove('hot'), 240);
  }, 110);
}

// ---------- screens ----------
function show(id) {
  document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('on', s.id === id));
}
function toast(text, ms = 2200) {
  const t = $('toast'); t.textContent = text; t.classList.add('show');
  clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('show'), ms);
}

// ---------- state machine ----------
const ui = { started: false, step: 2, manual2: false, storeClicked: false, finished: false };
let state = { chrome: true, ext: false, ping: false };

function setStep(step) {
  ui.step = step;
  $('s2').classList.toggle('active', step === 2);
  $('s3').classList.toggle('active', step === 3);
  $('s2').classList.toggle('done', step > 2);
  $('s3').classList.toggle('done', step > 3);
  $('s2').querySelector('.dot').textContent = step > 2 ? '✓' : '2';
  $('s3').querySelector('.dot').textContent = step > 3 ? '✓' : '3';
  const doneCount = Math.min(3, step - 1);
  $('count').textContent = `${doneCount} von 3 erledigt`;
  $('bar').style.width = (doneCount / 3 * 100) + '%';
  if (step === 3) setTimeout(() => $('later3').classList.add('show'), 12000);
}

const cheers2 = ['Nice! Erweiterung ist drin 🎉', 'Boom – Chrome kennt DriveReveal 💥', 'Läuft bei dir! 🙌'];
function apply() {
  if (!ui.started || ui.finished) return;
  $('nochrome').hidden = state.chrome;
  $('store').textContent = state.chrome ? 'Chrome Web Store öffnen' : 'Chrome herunterladen';
  if (ui.step === 2 && (state.ext || ui.manual2)) {
    setStep(3);
    toast(cheers2[(Math.random() * cheers2.length) | 0]);
  }
  if (state.ping && ui.step >= 2) finish();
}

function finish() {
  ui.finished = true;
  setStep(4);
  setTimeout(() => { show('done'); confetti(); }, 700);
}

// state.js from the host: window.__drState({...})
window.__drState = (s) => { state = Object.assign(state, s); apply(); };
function poll() {
  const sc = document.createElement('script');
  sc.src = 'state.js?t=' + Date.now();
  sc.onload = sc.onerror = () => sc.remove();
  document.head.appendChild(sc);
}
setInterval(poll, 700);
poll();

// ---------- buttons ----------
$('start').addEventListener('click', () => {
  ui.started = true;
  show('steps');
  setStep(2);
  if (state.ext) { setTimeout(() => toast('DriveReveal ist schon in Chrome 👌'), 500); }
  setTimeout(apply, 400);
});
$('store').addEventListener('click', () => {
  if (!state.chrome) { send('getchrome'); return; }
  send('store');
  ui.storeClicked = true;
  $('w2').hidden = false;
  $('store').textContent = 'Nochmal öffnen';
  setTimeout(() => $('later2').classList.add('show'), 20000);
});
$('skip2').addEventListener('click', () => { ui.manual2 = true; apply(); });
$('ping').addEventListener('click', () => { send('ping'); toast('Teste … 🔍'); });
$('close').addEventListener('click', () => send('close'));

// ---------- confetti ----------
function confetti() {
  if (reduced) return;
  const c = $('confetti'), x = c.getContext('2d');
  const dpr = window.devicePixelRatio || 1;
  c.width = innerWidth * dpr; c.height = innerHeight * dpr; x.scale(dpr, dpr);
  const colors = ['#E6007E', '#FF4FA8', '#FFB3D9', '#FFFFFF', '#FF2D96', '#2BD47D'];
  const parts = Array.from({ length: 160 }, () => ({
    x: innerWidth / 2 + (Math.random() - .5) * 80, y: innerHeight * .32,
    vx: (Math.random() - .5) * 11, vy: -Math.random() * 11 - 4,
    w: 5 + Math.random() * 6, h: 3 + Math.random() * 5, r: Math.random() * 6, vr: (Math.random() - .5) * .35,
    c: colors[(Math.random() * colors.length) | 0], life: 0
  }));
  let frame = 0;
  (function tick() {
    x.clearRect(0, 0, innerWidth, innerHeight);
    let alive = 0;
    for (const p of parts) {
      p.vy += .28; p.vx *= .99; p.x += p.vx; p.y += p.vy; p.r += p.vr; p.life++;
      if (p.y < innerHeight + 20) alive++;
      x.save(); x.translate(p.x, p.y); x.rotate(p.r);
      x.globalAlpha = Math.max(0, 1 - p.life / 170);
      x.fillStyle = p.c; x.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); x.restore();
    }
    if (alive && ++frame < 260) requestAnimationFrame(tick); else x.clearRect(0, 0, innerWidth, innerHeight);
  })();
}

// test hooks for previews (?demo=steps|step3|done)
const demo = new URLSearchParams(location.search).get('demo');
if (demo) {
  ui.started = true;
  if (demo === 'steps') { show('steps'); setStep(2); }
  if (demo === 'step3') { show('steps'); setStep(3); }
  if (demo === 'done') { ui.finished = true; show('done'); setTimeout(confetti, 300); }
}
