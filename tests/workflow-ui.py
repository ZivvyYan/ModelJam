"""Live renderer tests with fake adapters, isolated profiles and no network."""
import os
import re
from pathlib import Path
import runpy
from playwright.sync_api import sync_playwright, expect

fixtures = runpy.run_path(str(Path(__file__).with_name('room-ui.py')))
APP, MOCK = fixtures['APP'], fixtures['MOCK']


def open_page(browser, locale, offline=False):
    page = browser.new_page(locale=locale, viewport={'width': 1080, 'height': 680})
    page.set_default_timeout(5000)
    page.route('https://**/*', lambda request: request.abort())
    page.route('http://**/*', lambda request: request.abort())
    errors = []
    page.on('pageerror', lambda err: errors.append(str(err)))
    script = MOCK.replace('available:true', 'available:id!=="claude"') if offline else MOCK
    page.add_init_script(script)
    page.goto(APP)
    return page, errors


def check_graph(page, dialog='#workflow-dialog'):
    root = page.locator(dialog)
    path = root.locator('.wf-links path')
    expect(path).to_have_attribute('d', re.compile(r'^M'))
    assert not any(x in path.get_attribute('d') for x in ('NaN','Infinity'))
    metrics = root.evaluate("""el => {
      const one = s=>el.querySelector(s), box = s=>one(s).getBoundingClientRect();
      const graph=box('.wf-graph'), svg=box('.wf-links'), panel=el.getBoundingClientRect();
      const nodes=[...el.querySelectorAll('.wf-node,.wf-end')].map(n=>n.getBoundingClientRect());
      return {
        visible: panel.left>=0 && panel.top>=0 && panel.right<=innerWidth+1 && panel.bottom<=innerHeight+1,
        noOverflow: one('.wf-viewport').scrollWidth <= one('.wf-viewport').clientWidth+1,
        sameSize: Math.abs(graph.width-svg.width)<1 && Math.abs(graph.height-svg.height)<1,
        apart: nodes.every((a,i)=>nodes.slice(i+1).every(b =>
          a.right<=b.left || b.right<=a.left || a.bottom<=b.top || b.bottom<=a.top)),
        usable: nodes.every(n=>n.width>70 && n.height>42)
      };
    }""")
    assert all(metrics.values()), metrics


def menu_and_graph(browser):
    for lang in ('zh-CN','en-US'):
        page, errors = open_page(browser, lang)
        loc = page.locator
        page.click('.avatar-stack-button')
        for w,h,scale in [(1080,680,1.16),(1280,720,1),(1080,680,.95),(1000,600,1.16)]:
            page.set_viewport_size({'width':w,'height':h})
            page.evaluate('s=>document.documentElement.style.setProperty("--ui-scale",s)',str(scale))
            long_text='A long draft\n'*16
            loc('#composer-input').fill(long_text)
            page.click('#mode-trigger')
            trigger=loc('#mode-trigger').bounding_box()
            menu=loc('#mode-menu').bounding_box()
            option=loc('[data-mode="workflow"]')
            expect(option).to_be_in_viewport(ratio=.99)
            assert 0 <= menu['y'] < menu['y']+menu['height'] < trigger['y'], (menu,trigger)
            assert menu['x']>=0 and menu['x']+menu['width']<=w
            option.click()
            expect(loc('#workflow-apply')).to_be_in_viewport(ratio=.99)
            expect(loc('#workflow-gate')).to_be_checked()
            check_graph(page)
            for key,count in [('review',4),('team',4),('debate',5),('evolve',4),('custom',2)]:
                page.click(f'[data-template={key}]')
                expect(loc('#workflow-stages .wf-node')).to_have_count(count)
                check_graph(page)
            page.keyboard.press('Escape')
            expect(loc('#composer-input')).to_have_value(long_text)
            assert page.evaluate('testChat.calls.length')==0
        # Keyboard invocation skips directly to the lowest item.
        loc('#mode-trigger').press('ArrowUp')
        expect(loc('[data-mode=workflow]')).to_be_focused()
        page.keyboard.press('Enter')
        expect(loc('#workflow-dialog')).to_be_visible()
        page.keyboard.press('Escape')
        expect(loc('#mode-trigger')).to_be_focused()
        assert not errors, errors
        page.close()
        print('PASS',lang,'upward menus, four sizes, all templates, SVG and keyboard navigation')


def edit_and_run(browser):
    page, errors=open_page(browser,'zh-CN',offline=True)
    ev, click, loc=page.evaluate, page.click, page.locator
    def slot(stage, n=0):
        return loc(f'#workflow-stages [data-stage="{stage}"][data-slot="{n}"]')
    def member(stage, n=0):
        return slot(stage,n).locator('.wf-node-copy span').inner_text()
    def dispatch(question, *answers):
        ev("a=>testChat.answers=a",list(answers))
        loc('#composer-input').fill(question)
        loc('#composer-input').press('Enter')
        expect(loc('#composer-input')).to_have_value('')
    def history():
        return ev("JSON.parse(localStorage.getItem('relay-rooms-v1'))[0]['messages'].at(-1)")
    def output(i):
        return loc(f'#workflow-run [data-output="{i}"]')
    def close_viewer():
        click('#workflow-run .wf-footer [data-action=close-dialog]')
        expect(loc('#workflow-run')).to_be_hidden()

    click('#mode-trigger')
    click('[data-mode=workflow]')
    assert [member(i) for i in range(4)]==['Codex','Gemini','DeepSeek','Gemini']
    assert loc('[data-slot-field=agent] option[value=claude]').evaluate('option=>option.disabled')
    slot(0).drag_to(slot(1))
    assert [member(i) for i in range(2)]==['Gemini','Codex']
    expect(slot(0)).to_contain_text('规划者')
    expect(slot(1)).to_contain_text('起草者')
    slot(1).click()
    loc('[data-slot-field=agent]').select_option('deepseek')
    assert member(1)=='DeepSeek'
    click('#workflow-gate')
    expect(loc('#workflow-stages .wf-end')).to_have_count(0)
    expect(loc('#workflow-cost')).to_contain_text('4 次')
    click('[data-workflow=reset]')
    assert member(0)=='Codex'
    expect(loc('#workflow-cost')).to_contain_text('3–4')
    slot(0).click()
    loc('[data-slot-field=task]').fill('列出一步可以执行的计划。')
    loc('#workflow-name').fill('<b>两遍审阅</b>')
    click('#workflow-apply')
    expect(loc('#mode-trigger')).to_contain_text('<b>两遍审阅</b>')
    expect(loc('#mode-trigger b')).to_have_count(0)
    click('[data-room-id=paper]')
    expect(loc('#mode-trigger')).not_to_contain_text('两遍审阅')
    click('[data-room-id=research]')
    page.reload()
    expect(loc('#mode-trigger')).to_contain_text('两遍审阅')
    click('.wf-summary')
    expect(loc('[data-slot-field=task]')).to_have_value('列出一步可以执行的计划。')
    click('[data-template=team]')
    loc('#workflow-name').fill('UNSAVED')
    click('.wf-cancel[data-workflow=cancel]')
    expect(loc('#mode-trigger')).to_contain_text('两遍审阅')
    assert ev('testChat.calls.length')==0
    dispatch('为我起草一份报告','PLAN','THE_DRAFT','准确。\n[[review:pass]]')
    expect(loc('#thinking-strip')).to_be_hidden()
    assert ev('testChat.calls.length')==3
    assert ev('testChat.calls.map(c=>c.agentId)')==['codex','gemini','deepseek']
    assert '列出一步可以执行的计划。' in ev('testChat.calls[0].prompt')
    assert 'LOCAL_ONLY' not in ev('testChat.calls[0].prompt')
    last=loc('#chat-content .parallel-block').last
    expect(last.locator('.parallel-card')).to_have_count(1)
    expect(last.locator('.parallel-card-body')).to_have_text('THE_DRAFT')
    expect(last.locator('.wf-run-status')).to_contain_text('已跳过修订')
    expect(last.locator('.run-summary b')).to_have_count(0)
    assert history()['resultIndex']==1
    last.locator('.wf-open-run').click()
    check_graph(page,'#workflow-run')
    expect(output(3)).to_have_attribute('data-state','skipped')
    expect(output(1)).to_have_attribute('aria-pressed','true')
    expect(loc('#workflow-output')).to_contain_text('最终回答')
    output(2).click()
    expect(loc('#workflow-output .parallel-card-body')).to_have_text('准确。')
    expect(loc('#workflow-output')).not_to_contain_text('review:pass')
    output(3).click()
    expect(loc('#workflow-output')).to_contain_text('未调用修订者')
    output(0).click()
    click('#workflow-output [data-action=save-memory]')
    expect(loc('#memory-copy')).to_have_value('PLAN')
    page.keyboard.press('Escape')
    close_viewer()
    click('.wf-summary')
    loc('#workflow-name').fill('新名字')
    loc('[data-slot-field=agent]').select_option('gemini')
    click('#workflow-apply')
    page.reload()
    expect(loc('#mode-trigger')).to_contain_text('新名字')
    last.locator('.wf-open-run').click()
    expect(loc('#workflow-run-title')).to_have_text('<b>两遍审阅</b>')
    expect(output(0)).to_contain_text('Codex')
    close_viewer()
    dispatch('复查','Plan2','Draft2','需要修改\n[[review:revise]]','FINAL2')
    expect(last.locator('.parallel-card-body')).to_have_text('FINAL2')
    assert ev('testChat.calls.length')==4
    assert ev('testChat.calls[0].agentId')=='gemini'
    last.locator('.wf-open-run').click()
    expect(output(3)).to_have_attribute('data-state','done')
    expect(loc('#workflow-run .wf-end')).to_have_class(re.compile('wf-skipped'))
    close_viewer()
    print('PASS  assignments, drag swap, reset, offline members, room persistence, both review paths and immutable run history')

    click('.wf-summary')
    click('[data-template=debate]')
    click('#workflow-apply')
    dispatch('双方是否一致？','A','B','一致\n[[dispute:none]]','SUMMARY_WITHOUT_CHECK')
    expect(last.locator('.parallel-card-body')).to_have_text('SUMMARY_WITHOUT_CHECK')
    assert history()['resultIndex']==3
    assert [row['nodeIndex'] for row in history()['cards']]==[0,1,2,4]
    last.locator('.wf-open-run').click()
    expect(output(3)).to_have_attribute('data-state','skipped')
    output(4).click()
    expect(loc('#workflow-output .parallel-card-body')).to_have_text('SUMMARY_WITHOUT_CHECK')
    close_viewer()
    print('PASS  skipped verification keeps the final output on the correct graph node')

    click('.wf-summary')
    click('[data-template=custom]')
    click('[data-workflow=parallel]')
    expect(loc('#workflow-stages .wf-node')).to_have_count(3)
    loc('[data-slot-field=role]').select_option('custom')
    expect(loc('#workflow-apply')).to_be_disabled()
    loc('[data-slot-field=title]').fill('<img> 证据')
    loc('[data-slot-field=task]').fill('核验相关数字。')
    expect(loc('#workflow-apply')).to_be_enabled()
    click('[data-workflow=parallel]')
    expect(loc('[data-workflow=parallel]')).to_be_disabled()
    expect(slot(0,2)).to_contain_text('证据核查员')
    check_graph(page)
    click('[data-workflow=remove]')
    click('[data-workflow=down]')
    expect(loc('#workflow-apply')).to_be_disabled()
    click('[data-workflow=up]')
    expect(loc('#workflow-apply')).to_be_enabled()
    click('[data-workflow=add-stage]')
    loc('[data-slot-field=input]').select_option('previous')
    for _ in range(4):
        click('[data-workflow=add-stage]')
    expect(loc('#workflow-stages .wf-node')).to_have_count(8)
    expect(loc('[data-workflow=add-stage]')).to_be_disabled()
    check_graph(page)
    for _ in range(4):
        click('[data-workflow=remove]')
    expect(loc('[data-slot-field=input]')).to_have_value('previous')
    loc('#workflow-name').fill('我的流程')
    click('#workflow-apply')
    dispatch('并行核查','HOLD','HOLD','汇总','最终稿')
    expect(loc('#thinking-copy')).to_contain_text('第 1 阶段')
    last.locator('.wf-open-run').click()
    expect(loc('#workflow-run [data-state=pending]')).to_have_count(2)
    expect(loc('#workflow-run [data-state=waiting]')).to_have_count(2)
    expect(output(1)).to_contain_text('<img> 证据')
    expect(output(1).locator('img')).to_have_count(1)
    output(1).click()
    ev("Object.values(testChat.waiting)[1]({ok:true,text:'证据可查'})")
    expect(loc('#workflow-output .parallel-card-body')).to_have_text('证据可查')
    assert ev('testChat.calls.length')==10
    ev("Object.values(testChat.waiting)[0]({ok:true,text:'首稿'})")
    expect(output(3)).to_have_attribute('data-state','done')
    expect(loc('#workflow-output .parallel-card-body')).to_have_text('证据可查')
    expect(output(1)).to_have_attribute('aria-pressed','true')
    close_viewer()
    assert ev('testChat.calls.length')==12
    assert '核验相关数字。' in ev('testChat.calls.at(-3).prompt')
    assert '证据可查' in ev('testChat.calls.at(-2).prompt')
    assert '证据可查' not in ev('testChat.calls.at(-1).prompt')
    assert '汇总' in ev('testChat.calls.at(-1).prompt')
    expect(last.locator('.parallel-card-body')).to_have_text('最终稿')
    print('PASS  custom roles, branch edits, call limits, previous-stage input, active diagram and pinned results')

    dispatch('现在停止','HOLD','HOLD')
    last.locator('.wf-open-run').click()
    click('#workflow-run [data-action=stop-run]')
    expect(loc('#workflow-run .wf-status')).to_contain_text('已停止执行')
    expect(loc('#workflow-run [data-action=stop-run]')).to_be_hidden()
    assert ev('testChat.cancelled.length')==2
    close_viewer()
    expect(loc('#thinking-strip')).to_be_hidden()
    click('.avatar-stack-button')
    click('[data-action=remove-participant][data-agent=gemini]')
    expect(loc('.wf-summary')).to_contain_text('检查角色分配')
    loc('#composer-input').fill('此时不能发送')
    loc('#composer-input').press('Enter')
    expect(loc('#composer-input')).to_have_value('此时不能发送')
    assert ev('testChat.calls.length')==14
    click('.wf-summary')
    expect(loc('#workflow-apply')).to_be_disabled()
    expect(loc('#workflow-warning')).to_be_visible()
    page.keyboard.press('Escape')
    assert not errors, errors
    page.close()
    print('PASS  live cancellation, invalid saved assignments and blocked sends keep the draft')


if __name__ == '__main__':
    with sync_playwright() as driver:
        browser=driver.chromium.launch(headless=True,channel='msedge' if os.name=='nt' else None,
                                       args=['--disable-background-networking'])
        try:
            menu_and_graph(browser)
            edit_and_run(browser)
        finally:
            browser.close()
