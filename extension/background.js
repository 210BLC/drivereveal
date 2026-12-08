// DriveReveal – background service worker
// Toolbar button, keyboard shortcut (⌥⇧F), right-click menu on Drive links, and the bridge to the
// DriveReveal helper on the Mac. The helper is reached only via Chrome native messaging: Chrome starts
// it for this extension alone (allowed_origins in the host manifest), websites cannot reach it.

const HOST = 'ch.drivereveal.helper';
const DRIVE_HOSTS = new Set(['drive.google.com', 'docs.google.com']);
const ID_RE = /^[A-Za-z0-9_-]{10,128}$/;
const STATUS_RE = /^[a-z]{2,20}$/;

// Returns the Drive file/folder ID of a real https://drive.google.com or docs.google.com link, else null.
// The host is compared exactly – look-alikes such as drive.google.com.example.org are rejected.
function idFromUrl(url) {
  let u;
  try { u = new URL(url); } catch (e) { return null; }
  // Google's own redirect links (https://www.google.com/url?q=<drive link>)
  if (u.protocol === 'https:' && u.hostname === 'www.google.com' && u.pathname === '/url') {
    try { u = new URL(u.searchParams.get('q') || u.searchParams.get('url') || ''); } catch (e) { return null; }
  }
  if (u.protocol !== 'https:' || !DRIVE_HOSTS.has(u.hostname)) return null;
  const m = u.pathname.match(/\/(?:d|folders)\/([^/]+)/);
  const id = m ? m[1] : u.searchParams.get('id');
  return id && ID_RE.test(id) ? id : null;
}

// Ask the helper to show the item in Finder. Returns a status word.
async function revealId(id) {
  if (!ID_RE.test(id)) return 'invalid';
  try {
    const res = await chrome.runtime.sendNativeMessage(HOST, { cmd: 'reveal', id });
    const status = res && typeof res.status === 'string' && STATUS_RE.test(res.status) ? res.status : 'error';
    return status;
  } catch (e) {
    return 'nohelper';   // helper not installed (or not reachable)
  }
}

let setupOpened = false;
function openSetupOnce() {
  if (setupOpened) return;
  setupOpened = true;
  chrome.tabs.create({ url: chrome.runtime.getURL('welcome.html') });
}

const OK = new Set(['revealed', 'opened']);
async function flashBadge(status) {
  const good = OK.has(status);
  await chrome.action.setBadgeBackgroundColor({ color: good ? '#3B6BF6' : '#E5484D' });
  await chrome.action.setBadgeText({ text: good ? '✓' : '!' });
  setTimeout(() => chrome.action.setBadgeText({ text: '' }), 2500);
}

async function revealAndReport(id) {
  const status = await revealId(id);
  flashBadge(status);
  if (status === 'nohelper') openSetupOnce();
  return status;
}

async function revealActiveTab(tab) {
  if (!tab || tab.id == null) return;
  // On Drive/Docs pages the content script knows the current file (also a selected file in Drive lists)
  try {
    const res = await chrome.tabs.sendMessage(tab.id, { type: 'driveReveal:reveal' });
    if (res && res.ok) return;
  } catch (e) { /* no content script on this page */ }
  const id = idFromUrl(tab.url);
  if (!id) { flashBadge('invalid'); return; }
  revealAndReport(id);
}

// Requests from our own content script (button on Drive/Docs pages)
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (sender.id !== chrome.runtime.id || !msg || msg.type !== 'driveReveal:open') return;
  if (typeof msg.id !== 'string' || !ID_RE.test(msg.id)) { sendResponse({ status: 'invalid' }); return; }
  revealAndReport(msg.id).then((status) => sendResponse({ status }));
  return true;   // answer asynchronously
});

chrome.runtime.onInstalled.addListener(async (details) => {
  if (details.reason === 'install') {
    chrome.tabs.create({ url: chrome.runtime.getURL('welcome.html') });
  }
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
      'https://drive.google.com/*',
      'https://docs.google.com/*',
      'https://www.google.com/url*'
    ]
  });
  chrome.contextMenus.create({
    id: 'driveReveal-page',
    title: 'Im Finder öffnen',
    contexts: ['page'],
    documentUrlPatterns: ['https://drive.google.com/*', 'https://docs.google.com/*']
  });
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === 'driveReveal-help') {
    chrome.tabs.create({ url: chrome.runtime.getURL('welcome.html') });
    return;
  }
  if (info.menuItemId === 'driveReveal-page') { revealActiveTab(tab); return; }
  const id = idFromUrl(info.linkUrl);
  if (!id) { flashBadge('invalid'); return; }
  revealAndReport(id);
});

chrome.action.onClicked.addListener(revealActiveTab);

chrome.commands.onCommand.addListener(async (command, tab) => {
  if (command !== 'reveal') return;
  if (!tab) [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  revealActiveTab(tab);
});
