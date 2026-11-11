// DriveReveal – background service worker
// Toolbar button, keyboard shortcut (⌥⇧F) and right-click menu on Drive links.

const ID_PATTERNS = [/\/(?:d|folders)\/([\w-]{10,})/, /[?&]id=([\w-]{10,})/];

function idFromUrl(url) {
  if (!url) return null;
  // Unwrap redirect links (google.com/url?q=..., Slack/Mail tracking links with a ?url= param)
  try {
    const u = new URL(url);
    const inner = u.searchParams.get('q') || u.searchParams.get('url');
    if (inner && /(drive|docs)\.google\.com/.test(inner)) url = inner;
  } catch (e) { /* not a URL */ }
  if (!/(drive|docs)\.google\.com/.test(url)) return null;
  for (const re of ID_PATTERNS) {
    const m = url.match(re);
    if (m) return m[1];
  }
  return null;
}

// Runs inside the page: hands the link to the DriveReveal helper app on the Mac
function launchInPage(id) {
  window.location.href = 'gdreveal://' + id;
}

async function launch(tabId, id) {
  await chrome.scripting.executeScript({ target: { tabId }, func: launchInPage, args: [id] });
}

async function flashBadge(text, color) {
  await chrome.action.setBadgeBackgroundColor({ color });
  await chrome.action.setBadgeText({ text });
  setTimeout(showUpdateBadge, 2500);
}

// ---------- updates ----------
// The install script replaces the files in the extension folder. Chrome serves an unpacked
// extension's files straight from disk, so a changed manifest version means new files are
// there -> reload to apply them. A separate check against GitHub shows a badge when a newer
// version is published (update = run the install line again).
const REMOTE_MANIFEST = 'https://raw.githubusercontent.com/210BLC/drivereveal/main/extension/manifest.json';

function newer(a, b) {           // is version a > version b
  const pa = a.split('.').map(Number), pb = b.split('.').map(Number);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] || 0) - (pb[i] || 0);
    if (d) return d > 0;
  }
  return false;
}

async function checkLocalFiles() {
  try {
    const res = await fetch(chrome.runtime.getURL('manifest.json'), { cache: 'no-store' });
    const onDisk = (await res.json()).version;
    if (onDisk && onDisk !== chrome.runtime.getManifest().version) chrome.runtime.reload();
  } catch (e) { /* ignore */ }
}

async function checkRemote(force) {
  const { lastRemoteCheck = 0 } = await chrome.storage.local.get('lastRemoteCheck');
  if (!force && Date.now() - lastRemoteCheck < 6 * 3600e3) return;
  try {
    const res = await fetch(REMOTE_MANIFEST, { cache: 'no-store' });
    const remote = (await res.json()).version;
    const current = chrome.runtime.getManifest().version;
    await chrome.storage.local.set({
      lastRemoteCheck: Date.now(),
      updateAvailable: remote && newer(remote, current) ? remote : null
    });
  } catch (e) { /* offline – try again later */ }
  showUpdateBadge();
}

async function showUpdateBadge() {
  const { updateAvailable } = await chrome.storage.local.get('updateAvailable');
  const current = chrome.runtime.getManifest().version;
  if (updateAvailable && newer(updateAvailable, current)) {
    await chrome.action.setBadgeBackgroundColor({ color: '#E6007E' });
    await chrome.action.setBadgeText({ text: 'NEU' });
    await chrome.action.setTitle({ title: `DriveReveal ${updateAvailable} verfügbar – Rechtsklick → Einrichtung & Hilfe` });
  } else {
    await chrome.action.setBadgeText({ text: '' });
    await chrome.action.setTitle({ title: 'Im Finder öffnen (⌥⇧F)' });
  }
}

function startChecks() {
  chrome.alarms.create('driveReveal-check', { periodInMinutes: 1 });
  checkRemote(true);
}
chrome.runtime.onStartup.addListener(startChecks);
chrome.alarms.onAlarm.addListener((a) => {
  if (a.name !== 'driveReveal-check') return;
  checkLocalFiles();
  checkRemote(false);
});
chrome.runtime.onMessage.addListener((msg, _s, sendResponse) => {
  if (msg && msg.type === 'driveReveal:checkUpdate') {
    checkRemote(true).then(async () => sendResponse(await chrome.storage.local.get('updateAvailable')));
    return true;
  }
});

async function revealActiveTab(tab) {
  if (!tab || tab.id == null) return;
  // On Drive/Docs pages the content script knows the current file (also a selected file in Drive lists)
  try {
    const res = await chrome.tabs.sendMessage(tab.id, { type: 'driveReveal:reveal' });
    if (res && res.ok) return;
  } catch (e) { /* no content script on this page */ }
  const id = idFromUrl(tab.url);
  if (!id) return flashBadge('?', '#E5484D');
  try {
    await launch(tab.id, id);
    flashBadge('✓', '#3B6BF6');
  } catch (e) {
    flashBadge('!', '#E5484D');
  }
}

chrome.runtime.onInstalled.addListener(async (details) => {
  if (details.reason === 'install') {
    chrome.tabs.create({ url: chrome.runtime.getURL('welcome.html') });
  }
  startChecks();
  await chrome.contextMenus.removeAll();
  chrome.contextMenus.create({
    id: 'driveReveal-help',
    title: 'Einrichtung & Hilfe',
    contexts: ['action']
  });
  chrome.contextMenus.create({
    id: 'driveReveal-link',
    title: 'Im Finder öffnen',
    contexts: ['link'],
    targetUrlPatterns: [
      '*://drive.google.com/*',
      '*://docs.google.com/*',
      '*://www.google.com/url*'
    ]
  });
  chrome.contextMenus.create({
    id: 'driveReveal-page',
    title: 'Im Finder öffnen',
    contexts: ['page'],
    documentUrlPatterns: ['*://drive.google.com/*', '*://docs.google.com/*']
  });
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId === 'driveReveal-help') {
    return chrome.tabs.create({ url: chrome.runtime.getURL('welcome.html') });
  }
  if (!tab || tab.id == null) return;
  if (info.menuItemId === 'driveReveal-page') return revealActiveTab(tab);
  const id = idFromUrl(info.linkUrl);
  if (!id) return flashBadge('?', '#E5484D');
  try {
    await launch(tab.id, id);
    flashBadge('✓', '#3B6BF6');
  } catch (e) {
    flashBadge('!', '#E5484D');
  }
});

chrome.action.onClicked.addListener(revealActiveTab);

chrome.commands.onCommand.addListener(async (command, tab) => {
  if (command !== 'reveal') return;
  if (!tab) [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  revealActiveTab(tab);
});
