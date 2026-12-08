// Install/uninstall commands are pinned to one fixed, unchangeable commit of the GitHub repo.
const COMMIT = '172032e9f389c7a806c5f583ae4f72356ba35a05';
const REPO_RAW = `https://raw.githubusercontent.com/210BLC/drivereveal/${COMMIT}`;
const INSTALL_CMD = `curl -fsSL ${REPO_RAW}/install.sh | bash -s -- ${COMMIT}`;
const UNINSTALL_CMD = `curl -fsSL ${REPO_RAW}/uninstall.sh | bash`;

document.querySelectorAll('.installCmd').forEach((el) => { el.textContent = INSTALL_CMD; });
document.getElementById('uninstall').textContent = UNINSTALL_CMD;
document.getElementById('ver').textContent = chrome.runtime.getManifest().version;

document.querySelectorAll('.copyBtn').forEach((btn) => {
  btn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(INSTALL_CMD);
    } catch (e) {
      const r = document.createRange();
      r.selectNodeContents(btn.previousElementSibling);
      const s = getSelection(); s.removeAllRanges(); s.addRange(r);
      document.execCommand('copy');
    }
    btn.textContent = 'Kopiert ✓';
    btn.classList.add('copied');
    setTimeout(() => { btn.textContent = 'Kopieren'; btn.classList.remove('copied'); }, 2500);
  });
});

// ---------- skull made of code (from skull.c) ----------
const art = document.getElementById('art');
const flameSegs = [];
if (art && typeof SKULL_ART !== 'undefined') {
  const rowsN = SKULL_ART.rows.length;
  SKULL_ART.rows.forEach((row, r) => {
    const kinds = SKULL_ART.kinds[r];
    let i = 0;
    while (i < row.length) {
      const k = kinds[i] || '.';
      let j = i;
      while (j < row.length && (kinds[j] || '.') === k) j++;
      const text = row.slice(i, j);
      if (k === '.') {
        art.appendChild(document.createTextNode(text));
      } else {
        const span = document.createElement('span');
        span.className = k;
        span.textContent = text;
        if (k === 'f') {
          // flames sway more the higher they are
          const lift = 1 - r / rowsN;
          span.style.setProperty('--r', r);
          span.style.setProperty('--dx', ((r % 2 ? -1 : 1) * (0.6 + 2.4 * lift)).toFixed(2) + 'px');
          flameSegs.push(span);
        }
        art.appendChild(span);
      }
      i = j;
    }
    art.appendChild(document.createTextNode('\n'));
  });
}

// flame characters keep mutating like living code
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
if (flameSegs.length && !reduced) {
  const CHARS = '*/;(){}[]<>=+-!#%&|^~0123456789abcdefghijklmnopqrstuvwxyz';
  setInterval(() => {
    for (let n = 0; n < 7; n++) {
      const seg = flameSegs[(Math.random() * flameSegs.length) | 0];
      const t = seg.textContent;
      const at = (Math.random() * t.length) | 0;
      seg.textContent = t.slice(0, at) + CHARS[(Math.random() * CHARS.length) | 0] + t.slice(at + 1);
    }
    const hot = flameSegs[(Math.random() * flameSegs.length) | 0];
    hot.classList.add('hot');
    setTimeout(() => hot.classList.remove('hot'), 260);
  }, 110);
}

// floating embers above the flames
const embers = document.getElementById('embers');
if (embers && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  for (let i = 0; i < 22; i++) {
    const e = document.createElement('i');
    const size = 2 + Math.random() * 3.5;
    e.style.width = e.style.height = size + 'px';
    e.style.left = (8 + Math.random() * 84) + '%';
    e.style.setProperty('--dx', (Math.random() * 60 - 30) + 'px');
    e.style.animationDuration = (2.4 + Math.random() * 2.8) + 's';
    e.style.animationDelay = (-Math.random() * 5) + 's';
    embers.appendChild(e);
  }
}

// Connection test through Chrome native messaging (no browser prompt needed)
document.getElementById('test').addEventListener('click', async () => {
  const ok = document.getElementById('testOk'), hint = document.getElementById('testHint');
  ok.classList.remove('show'); hint.classList.remove('show');
  let pong = false;
  try {
    const res = await chrome.runtime.sendNativeMessage('ch.drivereveal.helper', { cmd: 'ping' });
    pong = !!(res && res.status === 'pong');
  } catch (e) { pong = false; }
  (pong ? ok : hint).classList.add('show');
});
