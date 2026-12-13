// Connect to the existing Edge session. No cookies or credentials are copied.
const { chromium } = require('playwright-core');
const fs = require('node:fs');
const path = require('node:path');
const profile = process.env.EDGE_USER_DATA_DIR || path.join(require('node:os').homedir(), 'AppData', 'Local', 'Microsoft', 'Edge', 'User Data');
async function connect() {
  const portFile = path.join(profile, 'DevToolsActivePort');
  if (!fs.existsSync(portFile)) throw new Error('EDGE_DEBUGGING_DISABLED: Enable remote debugging in Edge first.');
  const [port, socketPath] = fs.readFileSync(portFile, 'utf8').trim().split(/\r?\n/);
  if (!/^\d+$/.test(port)) throw new Error('Invalid local debugging port');
  if (!socketPath?.startsWith('/devtools/browser/')) throw new Error('Invalid debugging socket path');
  return chromium.connectOverCDP(`ws://127.0.0.1:${port}${socketPath}`, { timeout: 60000 });
}
async function inspect(browser) {
  const pages = browser.contexts().flatMap(c => c.pages()).filter(p => {
    try { return new URL(p.url()).origin === new URL(process.env.COURSE_URL).origin; } catch { return false; }
  });
  return Promise.all(pages.map(async page => ({
    url: page.url(),
    title: await page.title(),
    videos: await page.locator('video').evaluateAll(vs => vs.map(v => ({
      currentTime: v.currentTime, duration: Number.isFinite(v.duration) ? v.duration : null,
      paused: v.paused, ended: v.ended, playbackRate: v.playbackRate,
      readyState: v.readyState, error: v.error?.code ?? null
    })))
  })));
}
if (require.main === module) (async () => {
  let browser;
  try {
    browser = await connect();
    console.log(JSON.stringify(await inspect(browser), null, 2));
  } catch (e) { console.error(e.message); process.exitCode = 1; }
  finally { if (browser) await browser.close(); }
})();
module.exports = { connect, inspect };
