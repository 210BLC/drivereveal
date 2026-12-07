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
  setTimeout(() => chrome.action.setBadgeText({ text: '' }), 2500);
}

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
