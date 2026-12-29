const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { assets } = require('../docs/design/flows.cjs');
const root = path.resolve(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8').replaceAll('\r\n', '\n');

test('the checked-in workflow diagrams match the current recipes and planner', () => {
  const pages = read('README.md') + read('README.zh-CN.md');
  for (const [filename, generated] of assets()) {
    const location = 'docs/images/' + filename;
    assert.ok(pages.includes(location), 'Unlinked asset ' + location);
    assert.equal(
      read(location).trim(),
      generated.replaceAll('\r\n', '\n').trim(),
      'Regenerate ' + filename + ' with node docs/design/flows.cjs'
    );
    assert.doesNotMatch(generated, /<script\b|<foreignObject\b|(?:href|src)="https?:/i);
  }
});

test('the visual tour has local images, text alternatives and accessible static frames', () => {
  for (const doc of ['README.md', 'README.zh-CN.md', 'docs/architecture.md', 'docs/design/README.md']) {
    const page = read(doc);
    for (const [, dest] of page.matchAll(/(?:\]\(|(?:srcset|src|href)=")([^"\s)]+)/g)) {
      if (/^(?:https:\/\/|#)/.test(dest)) continue;
      const resolved = path.resolve(root, path.dirname(doc), dest.split('#')[0]);
      assert.ok(resolved.startsWith(root + path.sep) && fs.existsSync(resolved), doc + ' → ' + dest);
    }
    for (const [img] of page.matchAll(/<img\b[^>]*>/g)) {
      assert.match(img, /\balt="[^"]+"/);
      assert.doesNotMatch(img, /\bsrc="https?:/);
    }
    for (const [picture] of page.matchAll(/<picture>[\s\S]*?<\/picture>/g)) {
      for (const [, stem] of picture.matchAll(/(?:src|srcset)="([^"]+)\.gif"/g)) {
        const frame = stem.replace(/run-/, 'result-') + '.png';
        const still = picture.indexOf('srcset="' + frame + '"');
        assert.ok(still > 0 && still < picture.indexOf(stem + '.gif'), 'Missing fallback for ' + stem);
        assert.match(picture.slice(0, still), /prefers-reduced-motion: reduce/);
      }
    }
  }
});

test('each workflow opens its importable JSON from both homepages', () => {
  const recipes = fs.readdirSync(path.join(root, 'examples')).filter((name) => name.endsWith('.json'));
  for (const [page, lang] of [
    ['README.md', 'en'],
    ['README.zh-CN.md', 'zh'],
  ]) {
    const text = read(page);
    for (const file of recipes) {
      const { workflow } = JSON.parse(read('examples/' + file));
      const link = text.split(`<a href="examples/${file}">`)[1]?.split('</a>')[0];
      const stem = `docs/images/flow-${workflow.id}-${lang}`;
      assert.ok(
        link?.includes(`src="${stem}.svg"`) && link.includes(`srcset="${stem}-compact.svg"`),
        page + ' → ' + file
      );
    }
  }
});
