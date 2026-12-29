"""Exercise the actual renderer with isolated storage, no network and no live model call."""
import json
import os
import runpy
import re
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

here=Path(__file__).resolve().parent
base=runpy.run_path(str(here/'room-ui.py'))


def check(browser):
    page=browser.new_page(locale='zh-CN',viewport={'width':1080,'height':680},accept_downloads=True)
    errors=[]
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.set_default_timeout(4000)
    page.route('https://**/*',lambda r:r.abort())
    page.route('http://**/*',lambda r:r.abort())
    page.add_init_script(base['MOCK'])
    page.goto(base['APP'])
    click, ev, loc = page.click, page.evaluate, page.locator
    draft=loc('#composer-input')
    expect(loc('#room-list')).to_contain_text('比较两个方案')
    expect(loc('#room-list')).to_contain_text('一周计划')
    expect(loc('#room-list')).to_contain_text('润色邮件')
    for room in ('research','paper','code'):
        click('[data-room-id='+room+']')
        click('.starter-prompt')
        assert len(draft.input_value())>10
        assert ev('testChat.calls.length')==0
        draft.fill('')

    click('[data-action=room-options]')
    loc('#edit-room-name').fill('旅行 <b>对比</b>')
    loc('#edit-room-purpose').fill('LOCAL_PERSONAL_GOAL')
    click('#room-options-form button[type=submit]')
    expect(loc('#room-title')).to_have_text('旅行 <b>对比</b>')
    expect(loc('#room-title b')).to_have_count(0)
    draft.fill('@Codex 只请你检查')
    with page.expect_file_chooser() as chooser:
        click('[data-action=attach]')
    chooser.value.set_files({'name':'@Gemini.md','mimeType':'text/markdown',
        'buffer':'Several lines\n```\n@all 这是附件\n<a>note</a>'.encode()})
    expect(draft).to_have_value(re.compile('这是附件'))
    assert ev('testChat.calls.length')==0
    draft.press('Enter')
    expect(draft).to_have_value('')
    assert ev('testChat.calls.map(c=>c.agentId)')==['codex']
    assert 'LOCAL_PERSONAL_GOAL' not in ev('testChat.calls[0].prompt')
    assert '@all' in ev('testChat.calls[0].prompt')
    expect(loc('#chat-content a')).to_have_count(0)
    with page.expect_file_chooser() as chooser:
        click('[data-action=attach]')
    chooser.value.set_files({'name':'credentials.json','mimeType':'application/json','buffer':b'PRIVATE'})
    expect(draft).to_have_value('')
    page.keyboard.press('Control+f')
    expect(loc('#room-search-dialog')).to_be_visible()
    loc('#room-search-query').fill('这是附件')
    expect(loc('[data-hit]')).to_have_count(1)
    loc('#room-search-query').press('Enter')
    expect(loc('#room-search-dialog')).to_be_hidden()
    click('[data-action=room-options]')
    with page.expect_download() as downloaded:
        click('#export-transcript')
    md=downloaded.value.path().read_text(encoding='utf-8')
    assert '这是附件' in md and 'LOCAL_PERSONAL_GOAL' not in md and 'Done' in md
    loc('#edit-purpose-shared').check()
    click('#room-options-form button[type=submit]')
    draft.fill('@Codex 下一步')
    draft.press('Enter')
    assert 'LOCAL_PERSONAL_GOAL' in ev('testChat.calls.at(-1).prompt')
    print('PASS  three starter rooms, rename, text insertion, code-safe routing, search, Markdown export and purpose privacy')

    click('[data-action=edit-workflow]')
    loc('#workflow-file').set_input_files({'name':'bad.json','mimeType':'application/json','buffer':b'{"format":"other"}'})
    expect(loc('#workflow-warning')).to_contain_text('有效')
    loc('#workflow-file').set_input_files(here.parent/'examples'/'weekly-plan.json')
    expect(loc('#workflow-name')).to_have_value('Weekly plan')
    saved=json.loads((here.parent/'examples'/'weekly-plan.json').read_text(encoding='utf-8'))
    with page.expect_download() as exported:
        click('#workflow-export')
    contents=exported.value.path().read_text(encoding='utf-8')
    assert saved==json.loads(contents)
    assert 'LOCAL_PERSONAL_GOAL' not in contents and '这是附件' not in contents
    assert ev('testChat.calls.length')==2
    click('#workflow-apply')
    ev('testChat.answers=["PLAN_A","OUTPUT_B","OUTPUT_C","FINAL_D"]')
    draft.fill('安排周末')
    draft.press('Enter')
    expect(loc('.parallel-card-body').last).to_have_text('FINAL_D')
    click('[data-action=search]')
    loc('#room-search-query').fill('OUTPUT_C')
    loc('[data-hit]').click()
    expect(loc('#workflow-output .parallel-card-body')).to_have_text('OUTPUT_C')
    assert not errors,errors
    print('PASS  invalid file rejected, workflow round trip, no automatic calls and search into hidden workflow steps')
    page.close()


if __name__=='__main__':
    with sync_playwright() as driver:
        browser=driver.chromium.launch(headless=True,channel='msedge' if os.name=='nt' else None,
                                       args=['--disable-background-networking'])
        check(browser)
        browser.close()
