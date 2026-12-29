"""Capture both READMEs from fresh, offline ModelJam windows with scripted replies.

Run with the same Python + Playwright setup as tests/run-ui.py.
"""

import os
import runpy
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'docs' / 'images'
UI = runpy.run_path(str(ROOT / 'tests' / 'room-ui.py'))
PRELOAD = UI['MOCK'] + """
window.relayDesktop.adapterHealth = async () => Object.fromEntries([
  ['codex', 'GPT-5.4'], ['gemini', 'Gemini Pro'],
  ['claude', 'Claude Sonnet'], ['deepseek', 'DeepSeek Chat']
].map(([provider, label]) => [provider, {available:true, models:[{id:provider+'-demo', label}]}]));
"""
SAMPLES = {
    'en-US': (
        '@Codex Our book club has 18 readers. The café is free but seats 12. The library seats 24 and costs $36. Which should we book?',
        'Book the library. All 18 readers will fit, with six seats to spare.\n@Gemini: What will that cost per person?',
        'It works out to $2 each. Even if three people cancel, it’s $2.40 each.\n@Claude: Draft a short invite with the price.',
        'Book club is at the library this month! Bring your book and $2 for the room. Let me know by Friday if you can make it.'
    ),
    'zh-CN': (
        '@Codex 这次读书会有 18 人。咖啡馆场地免费，只有 12 个座位。图书馆有 24 个座位，场地费 180 元。选哪家？',
        '建议订图书馆。18 个人都能坐下，还能留出 6 个空位。\n@Gemini：帮忙算一下人均费用？',
        '每人 10 元。如果临时有 3 人来不了，平摊下来每人 12 元。\n@Claude：写一条简短的群通知，把费用说清楚。',
        '这次读书会约在图书馆！场地费预计每人 10 元。能来的朋友请在周五前接龙，别忘了带上你的书。'
    )
}


def capture(browser, locale):
    errors = []
    page = browser.new_page(locale=locale, viewport={'width': 1220, 'height': 790},
                            device_scale_factor=1.5, service_workers='block')
    page.set_default_timeout(6000)
    page.route('https://**/*', lambda route: route.abort())
    page.route('http://**/*', lambda route: route.abort())
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.add_init_script(PRELOAD)
    page.goto(UI['APP'])

    def save(scene):
        page.mouse.move(1, 1)
        page.evaluate("() => document.fonts.ready.then(() => true)")
        assert not errors, errors
        name = f"{scene}-{locale[:2]}.png"
        page.screenshot(path=str(OUT / name), animations='disabled', caret='hide')
        print(name, flush=True)

    page.click('[data-action=edit-workflow]')
    page.click('[data-template=debate]')
    expect(page.locator('[data-template=debate]')).to_be_visible()
    save('workflow')
    page.keyboard.press('Escape')

    page.set_viewport_size({'width': 1220, 'height': 1090})
    page.click('.topbar [data-action=room-settings]')
    page.locator('#discussion-limit').fill('4')
    page.click('#discussion-form [type=submit]')
    page.click('#mode-trigger')
    page.click('[data-mode=roundtable]')
    question, *answers = SAMPLES[locale]
    page.evaluate("items => testChat.answers = items", answers)
    page.fill('#composer-input', question)
    page.press('#composer-input', 'Enter')
    expect(page.locator('.parallel-card')).to_have_count(3)
    expect(page.locator('#thinking-strip')).to_be_hidden()
    assert page.evaluate("testChat.calls.map(c => c.agentId)") == ['codex', 'gemini', 'claude']
    expect(page.get_by_text(answers[-1], exact=True)).to_be_in_viewport()
    expect(page.locator('#toast.visible')).to_have_count(0)
    save('room')
    page.close()


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(
            headless=True, channel='msedge' if os.name == 'nt' else None,
            args=['--disable-background-networking'])
        for language in SAMPLES:
            capture(browser, language)
        browser.close()
