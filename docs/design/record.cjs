// Record the shipping renderer. The bridge returns scripted public replies.
// Frames are captured after real clicks and deliveries. No private profile,
// generated chat pictures, external connections or paid model requests.
const { chromium } = require('playwright-core');
const { pathToFileURL } = require('node:url');
const path = require('node:path');
const fs = require('node:fs');
const assert = require('node:assert/strict');
const { PNG } = require('pngjs');
const { GIFEncoder, quantize, applyPalette } = require('gifenc');

const app = pathToFileURL(path.resolve(__dirname, '../../index.html')).href;
const images = path.resolve(__dirname, '../images');
const fixture = () => {
  const queue = [],
    calls = [];
  window.demo = { calls, reply: (text) => queue.shift()({ ok: true, text }) };
  window.relayDesktop = {
    isDesktop: true,
    adapterHealth: async () =>
      Object.fromEntries(
        Object.entries({
          codex: 'GPT-5.4',
          gemini: 'Gemini Pro',
          claude: 'Claude Sonnet',
          deepseek: 'DeepSeek Chat',
        }).map(([id, label]) => [
          id,
          {
            available: true,
            models: [
              { id: id + '-example', label, reasoningEfforts: id === 'codex' ? ['low', 'medium', 'high'] : [] },
            ],
          },
        ])
      ),
    runAgent({ agentId }) {
      calls.push(agentId);
      return new Promise((resolve) => queue.push(resolve));
    },
    readQuota: async (id) =>
      id === 'codex'
        ? {
            kind: 'limits',
            scope: 'account',
            remaining: 74,
            checkedAt: Date.now(),
            windows: [{ remaining: 74, minutes: 300, resetAt: Date.now() + 3600000 }],
          }
        : { kind: 'unknown', reason: 'unsupported' },
    cancelRun: async () => {},
  };
};

const workshop = {
  en: [
    '15–18 people are coming. Room A is $180 flat, room B is $11 per person. Which should we book?',
    'Room A costs less for 18 people.\n\nA costs $180. B costs 18 × $11 = $198.\n\nA saves $18 if everyone comes.',
    'What if only 15 people come?\n\nB would cost 15 × $11 = $165. That saves $15.\n\nWe need a cutoff for the headcount.',
    'Both calculations work. The recommendations differ because one assumes 18 attendees and the other assumes 15.\n\nAt what headcount does $180 beat $11 per person?\n[[dispute:verify]]',
    'The break-even point is $180 ÷ $11 ≈ 16.36.\n\n16 people → B is $176. B wins by $4.\n17 people → B is $187. A wins by $7.\n\nThe choice changes at 17 people.',
    'Get a final headcount before booking.\n\n15 or 16 people → choose room B.\n17 or 18 people → choose room A.\n\nIf everyone comes, you save $18 with A.',
  ],
  zh: [
    '活动有 15 到 18 人参加。A 厅包场 180 元，B 厅每人 11 元，订哪间更划算？',
    '如果 18 人都来，订 A 厅更省钱。\n\nA 厅包场 180 元，B 厅要 18 × 11 = 198 元。\n\n订 A 厅能省 18 元。',
    '如果最后只有 15 人呢？\n\nB 厅只要 15 × 11 = 165 元，能省 15 元。\n\n得先找出人数的分界点。',
    '两边的计算都成立。结论不同，因为一个按 18 人算，另一个按 15 人算。\n\n从多少人开始，包场 180 元比每人 11 元划算？\n[[dispute:verify]]',
    '180 ÷ 11 ≈ 16.36，分界点在 16 人和 17 人之间。\n\n16 人 → B 厅 176 元，省 4 元。\n17 人 → B 厅 187 元，A 厅省 7 元。\n\n从 17 人开始，包场更划算。',
    '先确认最终人数，再订场地。\n\n15 或 16 人 → 订 B 厅，按人付费。\n17 或 18 人 → 订 A 厅，直接包场。\n\n如果 18 人都来，订 A 厅能省 18 元。',
  ],
};

function encoder() {
  const gif = GIFEncoder();
  let last;
  return {
    add(frame, delay) {
      const { width, height, data } = PNG.sync.read(frame);
      const palette = quantize(data, 255);
      const pixels = applyPalette(data, palette);
      const transparentIndex = palette.length;
      if (last) {
        assert.equal(last.length, data.length);
        // Preserve unchanged pixels across frames to keep downloads small.
        const before = new Uint32Array(last.buffer, last.byteOffset, last.length / 4);
        const current = new Uint32Array(data.buffer, data.byteOffset, data.length / 4);
        for (let i = 0; i < pixels.length; i++) if (before[i] === current[i]) pixels[i] = transparentIndex;
        palette.push([0, 0, 0]);
      }
      gif.writeFrame(pixels, width, height, {
        palette,
        repeat: 0,
        delay,
        dispose: 1,
        transparent: !!last,
        transparentIndex,
      });
      last = data;
    },
    save(name) {
      gif.finish();
      fs.writeFileSync(path.join(images, name + '.gif'), gif.bytes());
      console.log(name, Math.ceil(gif.bytes().length / 1024), 'KiB');
    },
  };
}

async function demoPage(browser, locale, options = {}) {
  const page = await browser.newPage({
    viewport: { width: 1060, height: 670 },
    locale: locale === 'zh' ? 'zh-CN' : 'en-US',
    deviceScaleFactor: 1.25,
    serviceWorkers: 'block',
    ...options,
  });
  const errors = [];
  page.setDefaultTimeout(5000);
  page.on('pageerror', (err) => errors.push(err.message));
  await page.route(/^https?:/, (route) => route.abort());
  await page.addInitScript(fixture);
  await page.clock.install({ time: new Date('2026-04-12T09:30:00Z') });
  await page.goto(app);
  return { page, errors };
}

async function controls(browser, locale) {
  const { page, errors } = await demoPage(browser, locale, {
    viewport: { width: 1280, height: 900 },
    deviceScaleFactor: 2,
  });
  const click = (s) => page.click(s);
  const box = async (s) => page.locator(s).first().boundingBox();
  let panelHeight;
  async function capture(name, start, end) {
    await page.mouse.move(10, 40);
    await page.clock.fastForward(4000);
    await page.evaluate(() => document.fonts.ready);
    const { x, width } = await box('#inspector');
    const top = await box(start);
    const bottom = await box(end);
    const y = Math.max(0, Math.floor(top.y - 18));
    const height = panelHeight ?? Math.ceil(bottom.y + bottom.height - y + 4);
    panelHeight = height;
    assert.ok(bottom.y + bottom.height <= y + height, 'Clipped control');
    assert.ok(y + height <= 900);
    await page.screenshot({
      path: path.join(images, name + '-' + locale + '.png'),
      clip: { x: x + 1, y, width: width - 1, height },
      animations: 'disabled',
      caret: 'hide',
    });
  }
  await click('[data-action=new-room]');
  const zh = locale === 'zh';
  await page.fill('#room-name-input', zh ? '周末工作坊' : 'Weekend workshop');
  await click('[data-action=create-room]');
  if (!(await page.locator('#inspector').isVisible())) await click('.avatar-stack-button');
  await page.selectOption('[data-agent-reasoning=codex]', 'high');
  await capture('member', '.inspector-header', '.participant-card');
  const notes = zh
    ? [
        ['备忘', '周四之前确认场地。', false],
        ['预算', '场租最多 200 元。', true],
        ['场地要求', '周六下午需要带投影的场地，能坐下 18 人。', true],
      ]
    : [
        ['Reminder', 'Confirm the booking by Thursday.', false],
        ['Budget', 'Spend up to $200 on the room.', true],
        ['Venue', 'We need a projector and up to 18 seats on Saturday afternoon.', true],
      ];
  for (const [title, copy, enabled] of notes) {
    await click('.memory-tools [data-action=add-memory]');
    await page.fill('#memory-title', title);
    await page.fill('#memory-copy', copy);
    await page.setChecked('#memory-enabled', enabled);
    await click('#memory-save');
  }
  await click('[data-action=show-memory]');
  assert.equal(await page.locator('.memory-switch[aria-checked=true]').count(), 2);
  await capture('memory', '#memory-panel', '.memory-entry:last-child');
  assert.deepEqual(await page.evaluate(() => demo.calls), []);
  assert.deepEqual(errors, []);
  await page.close();
}

async function handoff(browser, locale) {
  const { page, errors } = await demoPage(browser, locale, {
    viewport: { width: 738, height: 1130 },
    deviceScaleFactor: 1.5,
  });
  const zh = locale === 'zh';
  const parts = zh
    ? [
        '@Codex 切换房间保留草稿，退出应用清空。请写一句更新说明。',
        '重点是切换房间时不会丢掉写到一半的消息。\n@Gemini：有什么限制要写清楚？',
        '退出应用后草稿会清空，不能承诺永久保存。\n@Claude：能把这两点写成一句话吗？',
        '切换房间时，未发送的草稿会为你保留，直到你退出应用。',
      ]
    : [
        '@Codex Drafts survive room changes but clear on exit. Write a one-line release note.',
        'The benefit is being able to switch rooms mid-draft.\n@Gemini: What should we clarify?',
        'The draft is gone when the app closes.\n@Claude: Can you fit both facts into one line?',
        'Your drafts stay in their rooms until you close the app.',
      ];
  await page.click('[data-action=new-room]');
  await page.fill('#room-name-input', zh ? '更新说明' : 'Release notes');
  await page.click('[data-action=create-room]');
  await page.click('.topbar [data-action=room-settings]');
  await page.fill('#discussion-limit', '4');
  await page.click('#discussion-form [type=submit]');
  await page.click('#mode-trigger');
  await page.click('[data-mode=roundtable]');
  await page.fill('#composer-input', parts[0]);
  await page.press('#composer-input', 'Enter');
  await page.mouse.move(1, 1);
  await page.clock.fastForward(2500);
  const frames = [];
  const chat = page.locator('#chat-scroller');
  const clip = await chat.boundingBox();
  for (const [i, reply] of parts.slice(1).entries()) {
    await page.waitForFunction((n) => demo.calls.length === n, i + 1);
    await page.evaluate((text) => demo.reply(text), reply);
    await page.waitForFunction(
      (n) => document.querySelectorAll('.parallel-card:not(.pending)').length === n,
      i + 1
    );
    await page.clock.fastForward(1200);
    assert.equal(await chat.evaluate((el) => el.scrollTop), 0);
    frames.push(await page.screenshot({ clip, animations: 'disabled', caret: 'hide' }));
  }
  assert.deepEqual(await page.evaluate(() => demo.calls), ['codex', 'gemini', 'claude']);
  assert.deepEqual(errors, []);
  const last = await page.locator('.parallel-card').last().boundingBox();
  const height = Math.ceil((last.y + last.height - clip.y + 32) * 1.5);
  const gif = encoder();
  for (const [i, frame] of frames.entries()) {
    // Leave enough space for the completed handoff in every frame.
    const png = PNG.sync.read(frame);
    assert.ok(height <= png.height, 'Handoff exceeds chat viewport');
    const crop = new PNG({ width: png.width, height });
    PNG.bitblt(png, crop, 0, 0, png.width, height, 0, 0);
    const bytes = PNG.sync.write(crop);
    gif.add(bytes, [2400, 2700, 4200][i]);
    if (i === 2) fs.writeFileSync(path.join(images, 'handoff-' + locale + '.png'), bytes);
  }
  gif.save('handoff-' + locale);
  await page.close();
}

async function record(browser, locale, compact = false) {
  const { page, errors } = await demoPage(
    browser,
    locale,
    compact
      ? {
          viewport: { width: 816, height: 604 },
          deviceScaleFactor: 1.75,
        }
      : {}
  );
  const gif = encoder();
  const click = (s) => page.click(s);
  let index = 0;
  const id = locale + (compact ? '-compact' : '');
  async function frame(delay) {
    await page.mouse.move(1, 1);
    await page.clock.fastForward(270);
    await page.evaluate(() => document.fonts.ready);
    const options = { animations: 'disabled', caret: 'hide' };
    if (compact) {
      const panel = page.locator('#workflow-output');
      assert.ok(await panel.evaluate((el) => el.scrollHeight <= el.clientHeight), 'Clipped role output');
      const bounds = await panel.boundingBox();
      // Keep the same close-up across the five answers, including the controls.
      const footer = await panel.locator('.parallel-card-footer').boundingBox();
      const height = Math.ceil(bounds.width * 0.83);
      assert.ok(footer.y + footer.height - bounds.y <= height, 'Clipped footer');
      options.clip = { ...bounds, height };
    }
    const bytes = await page.screenshot(options);
    gif.add(bytes, delay);
    if (index === (compact ? 4 : 7)) fs.writeFileSync(path.join(images, 'result-' + id + '.png'), bytes);
    if (process.env.MODELJAM_FRAMES)
      fs.writeFileSync(path.join(process.env.MODELJAM_FRAMES, `${id}-${index}.png`), bytes);
    index++;
  }
  const [question, ...answers] = workshop[locale];
  await click('[data-action=edit-workflow]');
  await click('[data-template=debate]');
  await page.hover('#workflow-apply');
  if (!compact) await frame(1900);
  await click('#workflow-apply');
  await page.fill('#composer-input', question);
  await page.clock.fastForward(2500);
  if (!compact) await frame(2500);
  await page.press('#composer-input', 'Enter');
  await click('.wf-open-run');
  assert.equal(await page.locator('#workflow-run [data-state=pending]').count(), 2);
  if (!compact) await frame(700);
  for (const [i, text] of answers.entries()) {
    await page.clock.fastForward(900);
    await page.evaluate((value) => window.demo.reply(value), text);
    await click(`#workflow-run [data-output="${i}"]`);
    await page.waitForFunction(
      (expected) => document.getElementById('workflow-output').textContent.includes(expected),
      text.split('\n')[0]
    );
    await frame([2100, 2400, 2500, 2900, 3300][i]);
  }
  assert.deepEqual(await page.evaluate(() => demo.calls), ['codex', 'gemini', 'claude', 'deepseek', 'codex']);
  assert.equal(await page.locator('#workflow-run [data-state=pending]').count(), 0);
  assert.deepEqual(errors, []);
  assert.equal(index, compact ? 5 : 8);
  gif.save('run-' + id);
  await page.close();
}

(async () => {
  const browser = await chromium.launch({
    channel: process.platform === 'win32' ? 'msedge' : undefined,
    args: ['--disable-background-networking'],
  });
  try {
    for (const lang of ['en', 'zh']) {
      await handoff(browser, lang);
      if (process.argv.includes('--handoff')) continue;
      await controls(browser, lang);
      await record(browser, lang, true);
      await record(browser, lang);
    }
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
