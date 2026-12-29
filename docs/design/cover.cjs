// Compose a GitHub-compatible masthead from the original paper artwork,
// actual provider marks, and localized typography. No network requests.
const { chromium } = require('playwright-core');
const { pathToFileURL } = require('node:url');
const path = require('node:path');
const fs = require('node:fs');
const file = (name) => pathToFileURL(path.resolve(__dirname, name)).href;

function font(name) {
  const directory = path.dirname(require.resolve('@fontsource-variable/' + name + '/package.json'));
  return `@font-face {
    font-family:'${name}';font-weight:200 900;
    src:url("${file(path.join(directory, 'files', name + '-latin-wght-normal.woff2'))}") format('woff2');
  }`;
}

function banner(language, compact) {
  const zh = language === 'zh';
  const marks = ['Codex', 'Gemini', 'Claude', 'DeepSeek'].map(
    (name) =>
      `<span><img src="${file('../../assets/brands/' + name.toLowerCase() + '.svg')}" />${compact ? '' : name}</span>`
  );
  return `<!doctype html><html lang="${language}"><meta charset="utf-8">
  <style>
  ${font('space-grotesk')}
  ${font('manrope')}
  body {margin:0;background:#fff3e3 url("${file('paper.png')}") center/cover no-repeat;
    height:100vh;display:flex;flex-direction:column;justify-content:center;
    align-items:flex-start;padding-left:53px;color:#191814;
    font-family:manrope,'Noto Sans SC','Microsoft YaHei',sans-serif}
  h1 {font-family:space-grotesk,sans-serif;font-size:84px;letter-spacing:-.066em;
    margin:0 0 0 -14px;display:flex;align-items:center;line-height:1.1;font-weight:700}
  h1 img {width:78px;margin-right:6px}
  p {font-size:30px;font-weight:600;letter-spacing:${zh ? '.025em' : '-.03em'};line-height:1.45;margin:16px 0 38px}
  .brands,span {display:flex;align-items:center}
  .brands {gap:19px;line-height:1}
  span {gap:6px;font-weight:700;letter-spacing:-.035em;font-size:18px}
  .brands img {height:25px;width:25px}
  ${
    compact
      ? `p{font-size:${zh ? 44 : 43}px;line-height:1.15;margin:21px 0 29px}
  .brands{gap:36px}.brands img{height:52px;width:52px}`
      : ''
  }
  </style>
  <h1><img src="${file('../../assets/modeljam-mark.svg')}" alt="">ModelJam</h1>
  <p>${zh ? '让不同模型坐到同一桌' : compact ? 'Your AI models<br>in one room' : 'Your AI models in one room'}</p>
  <div class="brands">${marks.join('')}</div></html>`;
}

(async () => {
  const browser = await chromium.launch({ channel: process.platform === 'win32' ? 'msedge' : undefined });
  try {
    const page = await browser.newPage({ viewport: { width: 1200, height: 400 }, deviceScaleFactor: 1.8 });
    await page.route(/^https?:/, (route) => route.abort());
    for (const language of ['en', 'zh'])
      for (const compact of [false, true]) {
        await page.setViewportSize({ width: 1200, height: 400 });
        const template = path.resolve(__dirname, '.tmp-cover.html');
        fs.writeFileSync(template, banner(language, compact));
        await page.goto(file(template));
        await page.evaluate(async () => {
          await document.fonts.ready;
          if (Array.from(document.images).some((i) => !i.naturalWidth)) throw Error('Missing brand mark');
          for (const el of document.querySelectorAll('h1,p,.brands')) {
            if (el.getBoundingClientRect().right > 525) throw Error('Masthead text exceeds available width');
          }
        });
        const dest = '../images/cover-' + language + (compact ? '-compact' : '') + '.jpg';
        await page.screenshot({
          path: path.resolve(__dirname, dest),
          scale: compact ? 'css' : 'device',
          quality: 92,
        });
        fs.unlinkSync(template);
      }
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
