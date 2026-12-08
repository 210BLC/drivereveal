// DriveReveal setup guide – native window host (JavaScript for Automation, built into macOS)
//   osascript -l JavaScript guide.js <guideDir> <extensionId> <storeUrl> <supportDir>
//
// Shows guide.html in a floating window on the right side of the screen.
// Only three fixed commands are accepted, and only from the guide's own local page.
// Every second it writes state.js for the page (Chrome installed? extension installed? test done?)
// and reads commands from the page title ("cmd:<name>:<n>").

ObjC.import('Cocoa');
ObjC.import('WebKit');

function run(argv) {
  const DIR = argv[0];
  const EXT_ID = argv[1];
  const STORE_URL = argv[2];
  const SUPPORT = argv[3];
  const HOME = ObjC.unwrap($.NSHomeDirectory());

  const sa = Application.currentApplication();
  sa.includeStandardAdditions = true;
  const sh = (cmd) => { try { return sa.doShellScript(cmd); } catch (e) { return ''; } };
  const q = (s) => "'" + String(s).replace(/'/g, "'\\''") + "'";
  const fm = $.NSFileManager.defaultManager;
  const exists = (p) => !!fm.fileExistsAtPath($(p));

  // ---------- state ----------
  const CHROME_APPS = ['/Applications/Google Chrome.app', HOME + '/Applications/Google Chrome.app'];
  const PREFS = q(HOME + '/Library/Application Support/Google/Chrome');

  function extInstalled() {
    if (!/^[a-p]{32}$/.test(EXT_ID)) return false;
    const hit = sh('grep -lsF ' + q('"' + EXT_ID + '"') + ' ' + PREFS + '/*/"Secure Preferences" ' + PREFS + '/*/Preferences | head -1');
    return hit.length > 0;
  }

  function writeState() {
    const st = {
      chrome: CHROME_APPS.some(exists),
      ext: extInstalled(),
      ping: exists(SUPPORT + '/ping.ok')
    };
    const js = 'window.__drState && window.__drState(' + JSON.stringify(st) + ');';
    $(js).writeToFileAtomicallyEncodingError(DIR + '/state.js', true, $.NSUTF8StringEncoding, null);
  }
  writeState();

  // ---------- window ----------
  const app = $.NSApplication.sharedApplication;
  app.setActivationPolicy(1);                 // accessory: no Dock icon
  app.finishLaunching;

  const vf = $.NSScreen.mainScreen.visibleFrame;
  const W = 420;
  const H = Math.min(700, vf.size.height - 40);
  const X = vf.origin.x + vf.size.width - W - 28;
  const Y = vf.origin.y + vf.size.height - H - 28;

  // titled | closable | miniaturizable, buffered
  const win = $.NSWindow.alloc.initWithContentRectStyleMaskBackingDefer($.NSMakeRect(X, Y, W, H), 1 | 2 | 4, 2, false);
  win.title = 'DriveReveal Setup';
  win.titlebarAppearsTransparent = true;
  win.backgroundColor = $.NSColor.colorWithSRGBRedGreenBlueAlpha(12 / 255, 10 / 255, 17 / 255, 1);
  try { win.appearance = $.NSAppearance.appearanceNamed($('NSAppearanceNameDarkAqua')); } catch (e) {}
  win.level = 3;                              // floating: stays above Chrome
  win.releasedWhenClosed = false;

  const cfg = $.WKWebViewConfiguration.alloc.init;
  const web = $.WKWebView.alloc.initWithFrameConfiguration($.NSMakeRect(0, 0, W, H), cfg);
  try { web.setValueForKey($.NSNumber.numberWithBool(false), $('drawsBackground')); } catch (e) {}
  web.autoresizingMask = 2 | 16;              // flexible width + height
  try { web.unregisterDraggedTypes; } catch (e) {}   // dropped links/files must not replace the guide
  win.contentView = web;
  const PAGE = $.NSURL.fileURLWithPath($(DIR + '/guide.html'));
  const PAGE_URL = ObjC.unwrap(PAGE.absoluteString);
  web.loadFileURLAllowingReadAccessToURL(PAGE, $.NSURL.fileURLWithPath($(DIR)));
  const onOwnPage = () => {
    try {
      const u = ObjC.unwrap(web.URL.absoluteString).split(/[?#]/)[0];
      return u === PAGE_URL || (u.startsWith('file://') && u.endsWith('/DriveReveal/guide/guide.html'));
    } catch (e) { return false; }
  };

  win.makeKeyAndOrderFront(null);
  app.activateIgnoringOtherApps(true);

  // ---------- event loop ----------
  const ANY = (typeof $.NSEventMaskAny === 'number') ? $.NSEventMaskAny : 0xFFFFFFFF;
  const MODE = $('kCFRunLoopDefaultMode');
  const started = Date.now();
  let lastTick = 0;
  let lastTitle = '';

  while (true) {
    const ev = app.nextEventMatchingMaskUntilDateInModeDequeue(ANY, $.NSDate.dateWithTimeIntervalSinceNow(0.12), MODE, true);
    if (ev && !ev.isNil()) app.sendEvent(ev);

    if (!win.isVisible) break;                // red close button
    const now = Date.now();
    if (now - lastTick > 1000) { lastTick = now; writeState(); }
    if (now - started > 45 * 60 * 1000) break; // safety: never hang around forever

    const title = ObjC.unwrap(web.title) || '';
    if (title !== lastTitle && onOwnPage()) {   // commands only from our own local page
      lastTitle = title;
      const m = title.match(/^cmd:(close|store|getchrome):\d+$/);
      if (m) {
        const cmd = m[1];
        if (cmd === 'close') break;
        if (cmd === 'store') sh('open -a "Google Chrome" ' + q(STORE_URL));
        if (cmd === 'getchrome') sh('open ' + q('https://www.google.com/chrome/'));
      }
    }
  }

  win.orderOut(null);
  return 'ok';
}
