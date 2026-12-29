// The diagrams use the same stages, member assignments and call ranges as
// an imported recipe. Each file is self-contained for GitHub's image proxy.
const fs = require('node:fs');
const path = require('node:path');
const { cost, plan } = require('../../workflow.js');
const root = path.resolve(__dirname, '../..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const esc = (s) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const palettes = {
  review: ['#EAF1FF', '#184BAF', '#6493E6'],
  team: ['#E4F6EF', '#046755', '#57B49C'],
  debate: ['#FFEFE4', '#A93A16', '#F28B64'],
  evolve: ['#FFF6D6', '#835300', '#DAA82D'],
};
const recipes = {
  review: ['email-polish', ['Polish an email', '润色邮件'], ['Plan & review', '规划与反思']],
  team: ['weekly-plan', ['Plan a week', '安排一周'], ['Divide & combine', '并行分工']],
  debate: ['decision-brief', ['Make a decision', '比较方案'], ['Resolve disputes', '分歧核查']],
  evolve: ['learn-by-example', ['Teach a concept', '讲解概念'], ['Compare & refine', '方案竞选']],
};
const titles = {
  planner: ['Plan', '规划'],
  writer: ['Draft', '起草'],
  critic: ['Review', '评审'],
  editor: ['Revise', '修订'],
  analyst: ['Schedule', '排日程'],
  auditor: ['Check dates', '查冲突'],
  synthesis: ['Combine', '汇总'],
  proposer: ['Propose', '提案'],
  skeptic: ['Challenge', '质疑'],
  mapper: ['Compare', '找分歧'],
  verifier: ['Verify', '核查'],
  practical: ['Example', '举例'],
  explorer: ['Contrast', '反例'],
  judge: ['Blind review', '匿名评审'],
  evolver: ['Refine', '改进'],
  approved: ['Use draft', '保留原稿'],
  agreed: ['Skip check', '免核查'],
};

function mark(agent, x, y, size, key) {
  return read('assets/brands/' + agent + '.svg')
    .trim()
    .replace(/<title>.*?<\/title>/, '')
    .replaceAll(/id="([^"]+)"/g, `id="${key}-$1"`)
    .replaceAll('url(#', `url(#${key}-`)
    .replace('<svg ', `<svg x="${x - size / 2}" y="${y - size / 2}" width="${size}" height="${size}" `);
}
function label(x, y, value, size, weight = 600, color = '#191A1D', align = 'middle') {
  return `<text x="${x}" y="${y + Math.round(size * 0.35)}" font-size="${size}" font-weight="${weight}" fill="${color}" text-anchor="${align}">${esc(value)}</text>`;
}
function svg(width, height, language, title, elements) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" lang="${language}" font-family="Segoe UI, -apple-system, BlinkMacSystemFont, Arial, Microsoft YaHei, PingFang SC, Noto Sans CJK SC, sans-serif">
<title>${esc(title)}</title>
${elements.join('\n')}
</svg>`;
}
function arrow(x1, y1, x2, y2, color, dotted = false) {
  const mid = (x1 + x2) / 2;
  const route = y1 === y2 ? `H${x2}` : `C${mid + 4} ${y1} ${mid - 4} ${y2} ${x2} ${y2}`;
  return `<g stroke="${color}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" fill="none"><path d="M${x1} ${y1} ${route}"${dotted ? ' stroke-dasharray="4 6"' : ''}/><path d="M${x2 - 7} ${y2 - 6}l7 6-7 6"/></g>`;
}
function diagram(id, language, small) {
  const [name, task, pattern] = recipes[id];
  const { workflow } = JSON.parse(read('examples/' + name + '.json'));
  const checked = plan({ participants: ['codex', 'gemini', 'claude', 'deepseek'] }, () => true, workflow);
  if (checked.error || workflow.id !== id) throw Error(checked.error || name);
  const { min, max } = cost(workflow);
  const [background, ink, border] = palettes[id];
  const cn = language === 'zh',
    local = (values) => values[cn ? 1 : 0];
  const count = (min === max ? max : min + '–' + max) + (cn ? ' 次调用' : ' calls');
  const width = small ? 620 : 1120,
    height = small ? 266 : 164;
  const gutter = small ? 16 : 30;
  const stages = workflow.stages.length,
    four = stages === 4;
  const boxWidth = small ? (four ? 120 : 144) : four ? 166 : 202;
  const first = boxWidth / 2 + (small ? gutter : 276),
    last = width - boxWidth / 2 - gutter;
  const h = small ? 84 : 54;
  const center = small ? 152 : 82,
    spread = small ? 49 : 35;
  const columns = workflow.stages.map((stage, i) => {
    const slots = stage.slots.slice();
    if (stage.onRevision) slots.push({ role: 'approved' });
    if (stage.onConflict) slots.push({ role: 'agreed' });
    return slots.map((slot, j) => ({
      ...slot,
      x: Math.round(first + ((last - first) * i) / (stages - 1)),
      y: center + (2 * j + 1 - slots.length) * spread,
      key: `c${i}r${j}`,
    }));
  });
  const out = [`<rect width="100%" height="100%" rx="19" fill="${background}"/>`];
  if (small) {
    out.push(
      label(24, 33, local(task), 29, 700, ink, 'start'),
      label(width - 24, 33, count, 24, 600, ink, 'end')
    );
  } else {
    out.push(
      label(30, 47, local(task), cn ? 30 : 26, 700, ink, 'start'),
      label(30, 87, local(pattern), 22, 600, '#222428', 'start'),
      label(30, 120, count, 20, 600, ink, 'start')
    );
  }
  for (let i = 1; i < columns.length; i++) {
    for (const a of columns[i - 1])
      for (const b of columns[i]) {
        out.push(arrow(a.x + boxWidth / 2, a.y, b.x - boxWidth / 2 - 5, b.y, ink, !a.agent || !b.agent));
      }
  }
  for (const { x, y, role, agent, key } of columns.flat()) {
    let name = local(titles[role]);
    if (id === 'debate' && role === 'synthesis') name = cn ? '结论' : 'Decide';
    if (small && !cn && role === 'auditor') name = 'Check';
    if (small && !cn && role === 'skeptic') name = 'Critique';
    if (small && !cn && role === 'judge') name = 'Judge';
    if (small && !cn && role === 'agreed') name = 'Skip';
    const size = small ? 32 : 29;
    const xx = small ? x : x - boxWidth / 2 + 32,
      yy = small ? y - 17 : y;
    out.push(
      `<g data-role="${role}" data-agent="${agent || ''}">`,
      `<rect x="${x - boxWidth / 2}" y="${y - h / 2}" width="${boxWidth}" height="${h}" rx="13"
 fill="${agent ? '#FFFFFF' : background}" stroke="${agent ? border : ink}" stroke-width="1.6"${agent ? '' : ' stroke-dasharray="6 5"'}/>`,
      agent
        ? mark(agent, xx, yy, size, key)
        : `<path d="M${xx - 9} ${yy}l6 6 13-14" fill="none" stroke="${ink}" stroke-width="3.3" stroke-linecap="round" stroke-linejoin="round"/>`,
      label(
        small ? x : x + 20,
        small ? y + 20 : y,
        name,
        small ? 22 : cn ? 22 : 20,
        600,
        agent ? '#191A1D' : ink
      ),
      '</g>'
    );
  }
  return svg(width, height, language, [local(task), local(pattern), count].join(' / '), out);
}
function architecture(language, small) {
  const zh = language === 'zh';
  const pick = (en, cn) => (zh ? cn : en);
  const [blue, indigo] = palettes.review,
    [mint, teal] = palettes.team;
  const w = small ? 632 : 1120,
    h = small ? 644 : 350;
  const box = (x, y, width, height, color = '#fff', radius = 16) =>
    `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="${radius}" fill="${color}"/>`;
  const title = pick('How a question moves through ModelJam', '一条消息在 ModelJam 中的流向');
  const icon = read('assets/modeljam-mark.svg')
    .trim()
    .replace('<svg ', '<svg x="20" y="15" width="42" height="42" ');
  const out = [
    box(0, 0, small ? w : 654, 350, blue, 20),
    icon,
    label(72, 36, pick('On your computer', '本机处理'), 28, 700, indigo, 'start'),
    box(22, 74, 236, 112),
    box(22, 214, 236, 112),
    box(328, 74, 282, 252),
    label(140, 110, pick('Your question', '你的问题'), 25, 700),
    label(140, 151, pick('+ shared notes', '附上已共享的记忆'), 21, 500),
    label(140, 250, pick('Room history', '房间记录'), 25, 700),
    label(140, 291, pick('Replies and graphs', '回复与执行图'), 21, 500),
    arrow(258, 130, 321, 130, indigo),
    `<g transform="translate(586 0) scale(-1 1)">${arrow(258, 270, 321, 270, indigo)}</g>`,
    label(469, 114, 'ModelJam', 28, 700, indigo),
  ];
  const steps = zh
    ? ['选择本轮成员', '安排并行和接力', '检查调用上限']
    : ['Select members', 'Schedule calls', 'Check limits'];
  steps.forEach((step, i) => {
    const y = 169 + i * 54;
    out.push(
      `<circle cx="364" cy="${y}" r="17" fill="${blue}"/>`,
      label(364, y, String(i + 1), 20, 700, indigo),
      label(393, y, step, 22, 600, '#202329', 'start')
    );
  });
  // Each two-headed arrow denotes a request and its public reply.
  const pair = (x, y, width, transform = '') =>
    `<g transform="translate(${x} ${y}) ${transform}" fill="none" stroke="${teal}" stroke-linejoin="round" stroke-linecap="round" stroke-width="3"><path d="M0 0h${width}M9-8 0 0l9 8M${width - 9}-8l9 8-9 8"/></g>`;
  if (!small) {
    out.push(
      box(678, 0, 442, 350, mint, 20),
      label(727, 36, pick('Model connections', '按所选方式连接'), 28, 700, teal, 'start'),
      box(732, 74, 366, 112),
      box(732, 214, 366, 112),
      pair(620, 130, 102),
      pair(620, 270, 102),
      label(915, 106, pick('Signed-in account', '已登录的账号'), 24, 700),
      mark('codex', 781, 149, 29, 'codex'),
      label(839, 149, 'Codex', 21),
      mark('gemini', 915, 149, 29, 'gemini'),
      label(999, 149, 'Antigravity', 21),
      label(915, 243, pick('Provider API', '服务商 API'), 24, 700),
      label(915, 279, 'OpenAI / Google', 20, 500),
      label(915, 306, 'Anthropic / DeepSeek', 20, 500)
    );
  } else {
    out.push(
      box(0, 414, w, 230, mint, 20),
      pair(469, 340, 88, 'rotate(90)'),
      label(25, 451, pick('Model connections', '按所选方式连接'), 27, 700, teal, 'start'),
      box(22, 486, 282, 136),
      box(328, 486, 282, 136),
      label(163, 516, pick('Signed-in account', '已登录的账号'), 24, 700),
      mark('codex', 95, 556, 26, 'codex'),
      label(121, 556, 'Codex', 22, 500, '#202329', 'start'),
      mark('gemini', 95, 591, 26, 'gemini'),
      label(121, 591, 'Antigravity', 22, 500, '#202329', 'start'),
      label(469, 516, pick('Provider API', '服务商 API'), 24, 700),
      label(469, 556, 'OpenAI / Google', 22, 500),
      label(469, 591, 'Anthropic / DeepSeek', 22, 500)
    );
  }
  return svg(w, h, language, title, out);
}
function download(language) {
  const zh = language === 'zh';
  const caption = zh ? '下载 Windows 版' : 'Download for Windows';
  const w = zh ? 260 : 310;
  return svg(w, 58, language, caption, [
    `<rect width="100%" height="100%" rx="14" fill="#164DAC"/>`,
    `<path d="M31 16v17m-7-7 7 7 7-7m-18 8v4q0 3 3 3h16q3 0 3-3v-4" stroke="white" fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.6"/>`,
    label((w + 30) / 2, 28, caption, zh ? 23 : 21, 650, '#FFFFFF'),
  ]);
}
function* assets() {
  for (const language of ['en', 'zh']) {
    yield ['download-' + language + '.svg', download(language)];
    for (const small of [false, true]) {
      const suffix = language + (small ? '-compact' : '') + '.svg';
      yield ['architecture-' + suffix, architecture(language, small)];
      for (const id of Object.keys(recipes)) {
        yield ['flow-' + id + '-' + suffix, diagram(id, language, small)];
      }
    }
  }
}
if (require.main === module) {
  for (const [filename, content] of assets()) {
    fs.writeFileSync(path.join(root, 'docs/images', filename), content + '\n');
  }
}
module.exports = { assets };
