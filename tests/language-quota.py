"""End-to-end language and quota checks. All model connections are offline fakes."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

APP = (Path(__file__).resolve().parents[1] / "index.html").as_uri()
PRELOAD = r"""
window.testLimits = {
  calls: [], messages: [], next: null,
  windows: (first = 74, second = 85) => ({
    kind:'limits', scope:'account', remaining:Math.min(first,second), checkedAt:Date.now(),
    windows:[{remaining:second,minutes:300,resetAt:Date.now()+3600000},
             {remaining:first,minutes:10080,resetAt:Date.now()+86400000}]
  })
};
window.relayDesktop = {
  isDesktop:true,
  adapterHealth:async()=>Object.fromEntries(['codex','gemini','deepseek','claude'].map(id=>[id,{
    available:true,
    models:(id==='codex'?['gpt-6.3-astra','gpt-6.2-astra']:id==='gemini'?['gemini-pro','gemini-flash']:[id+'-sample'])
      .map(model=>({id:model,label:model,reasoningEfforts:id==='codex'?['low','medium','high']:['fast','balanced','deep']}))
  }])),
  runAgent(payload) {
    testLimits.messages.push(payload);
    return new Promise(resolve=>{testLimits.finish=()=>resolve({ok:true,text:'Settings'})});
  },
  async readQuota(id, access, model) {
    const state=testLimits;
    state.calls.push([id,access,model]);
    if (id==='codex') {
      if (access !== 'account-session') return {kind:'unknown',reason:'access'};
      const response=state.next;
      state.next=null;
      if (response==='hold') return new Promise(resolve=>state.late=resolve);
      if (response==='fail') throw new Error('Do not show old quota');
      return response || state.windows();
    }
    if(id==='deepseek') return {kind:'balance',balances:[{currency:'CNY',amount:'12.3401'}],checkedAt:Date.now()};
    return {kind:'unknown',reason:'unsupported'};
  }
};
"""

def exercise(browser):
    page=browser.new_page(locale='zh-CN', viewport={'width':1080,'height':680})
    page.set_default_timeout(4500)
    page.add_init_script(PRELOAD)
    errors=[]
    page.on('pageerror',lambda err:errors.append(str(err)))
    page.route("https://**/*", lambda route: route.abort())
    page.route("http://**/*", lambda route: route.abort())
    page.goto(APP)
    el=page.locator
    click=page.click
    evaluate=page.evaluate
    press=page.keyboard.press
    def language(value):
        click('[data-action=settings]')
        click('[data-language="'+value+'"]')
        expect(el('html')).to_have_attribute('lang',value)
        expect(el('[data-language="'+value+'"]')).to_have_attribute('aria-pressed','true')
        expect(el('#settings-title')).to_have_text('设置' if value=='zh-CN' else 'Settings')
        click('.settings-footer button')
    expect(el('html')).to_have_attribute('lang','zh-CN')
    expect(el('[data-action=settings]')).to_have_text('设置')
    expect(el('#composer-input')).to_have_attribute('placeholder','发送消息，输入 @ 提及模型')
    click('[data-action=new-room]')
    el('#room-name-input').fill('Settings')
    click('[data-action=create-room]')
    click('.avatar-stack-button')
    click('button[aria-label="添加记忆"]')
    el('#memory-title').fill('Room memory')
    el('#memory-copy').fill('Refresh')
    click('#memory-save')
    el('[data-agent-model=codex]').select_option('gpt-6.2-astra')
    el('[data-agent-reasoning=codex]').select_option('high')
    el('#composer-input').fill('Settings @Codex')
    room=evaluate("localStorage.getItem('relay-rooms-v1')")
    language('en')
    expect(el('#room-title')).to_have_text('Settings')
    expect(el('#composer-input')).to_have_value('Settings @Codex')
    expect(el('[data-agent-reasoning=codex] option:checked')).to_have_text('High')
    language('zh-CN')
    expect(el('#room-title')).to_have_text('Settings')
    expect(el('#composer-input')).to_have_value('Settings @Codex')
    expect(el('.memory-row-title')).to_have_text('Room memory')
    expect(el('.memory-row-text')).to_have_text('Refresh')
    expect(el('[data-agent-model=codex]')).to_have_value('gpt-6.2-astra')
    expect(el('[data-agent-reasoning=codex] option:checked')).to_have_text('高')
    assert evaluate("localStorage.getItem('relay-rooms-v1')")==room
    assert evaluate("testLimits.messages.length")==0
    click('#mode-trigger')
    expect(el('#roundtable-hint')).to_contain_text('自动互相')
    click('[data-mode=mention]')
    el('#composer-input').press('Enter')
    expect(el('#thinking-copy')).to_have_text('Codex 正在回答')
    language('en')
    expect(el('#thinking-copy')).to_have_text('Codex is responding')
    evaluate('testLimits.finish()')
    expect(el('.parallel-status')).to_have_text('complete')
    language('zh-CN')
    expect(el('.parallel-status')).to_have_text('已完成')
    expect(el('.message-user .message-body')).to_have_text('Settings @Codex')
    expect(el('.parallel-card-body')).to_have_text('Settings')
    assert evaluate("testLimits.messages.length")==1
    language('en')
    page.reload()
    expect(el('[data-action=settings]')).to_have_text('Settings')
    language('zh-CN')
    page.reload()
    expect(el('[data-action=settings]')).to_have_text('设置')
    expect(el('#room-title')).to_have_text('Settings')
    expect(el('.parallel-card-body')).to_have_text('Settings')
    print('PASS  immediate switching, reload, Chinese system locale, unchanged draft, model, memory and active discussion')

    click('.avatar-stack-button')
    quota=el('[data-quota=codex]')
    popup=el('#quota-popover')
    expect(quota).to_have_text('74%')
    expect(quota.locator('.quota-progress')).to_have_attribute('stroke-dasharray','74 100')
    quota.click()
    expect(popup).to_be_in_viewport()
    expect(popup).to_contain_text('5 小时')
    expect(popup).to_contain_text('85%')
    expect(popup).to_contain_text('每周')
    expect(popup).to_contain_text('74%')
    expect(popup).to_contain_text('重置')
    evaluate('testLimits.next=testLimits.windows(0,100)')
    click('[data-action=refresh-quota]')
    expect(quota).to_have_text('0%')
    expect(quota.locator('.quota-progress')).to_have_attribute('stroke-dasharray','0 100')
    expect(popup).to_contain_text('剩余 0%')
    evaluate("testLimits.next='fail'")
    click('[data-action=refresh-quota]')
    expect(quota).to_have_text('—')
    expect(popup).to_contain_text('刷新失败')
    expect(quota.locator('svg')).not_to_be_visible()
    press('Escape')
    expect(popup).not_to_be_visible()
    click('[data-quota=gemini]')
    expect(popup).to_contain_text('暂无数据')
    expect(el('[data-quota=gemini]')).to_have_text('—')
    press('Escape')
    click('[data-quota=deepseek]')
    expect(el('[data-quota=deepseek]')).to_have_text('¥12.34')
    expect(popup).to_contain_text('CNY 12.3401')
    assert '%' not in popup.inner_text()
    expect(popup).to_be_in_viewport()
    click('[data-action=close-quota]')
    print('PASS  separate reset windows, zero, refresh errors, unknowns, real currency units and precision')

    evaluate("testLimits.next='hold'")
    el('[data-agent-model=codex]').select_option('gpt-6.3-astra')
    expect(quota).to_have_text('…')
    el('[data-agent-access=codex]').select_option('api-key')
    expect(quota).to_have_text('—')
    evaluate('testLimits.late(testLimits.windows(99,99))')
    expect(quota).to_have_text('—')
    quota.click()
    expect(popup).to_contain_text('选择「账号」')
    press('Escape')
    click('[data-action=reset-access][data-agent=codex]')
    expect(quota).to_have_text('74%')
    assert evaluate('testLimits.messages.length')==0
    assert not evaluate("Object.keys(localStorage).some(k=>k.includes('quota'))")
    assert 'checkedAt' not in evaluate("JSON.stringify(localStorage)")
    language('en')
    quota.click()
    expect(popup).to_contain_text('Weekly')
    expect(popup).to_contain_text('5 hours')
    expect(popup).to_contain_text('Resets')
    evaluate("""() => {
        const data=testLimits.windows(0,100);
        data.windows[1].resetAt=Date.now()+1300;
        testLimits.next=data;
    }""")
    click('[data-action=refresh-quota]')
    expect(quota).to_have_text('0%')
    expect(quota).to_have_text('74%')
    press('Escape')
    click('[data-action=settings]')
    for name in ('sky','paper','lavender','graphite','forest'):
        click('[data-theme-choice='+name+']')
        for lang in ('en','zh-CN'):
            click('[data-language='+lang+']')
            expect(el('.settings-footer button')).to_be_in_viewport()
            assert el('.settings-modal').evaluate('(e)=>e.scrollWidth<=e.clientWidth+1')
    click('.settings-footer button')
    for width, height in [(1080,680),(1440,850),(1707,912)]:
        page.set_viewport_size({'width':width,'height':height})
        for scale in ['0.95','1','1.16']:
            click('[data-action=settings]')
            el('#text-scale-input').fill(scale)
            expect(el('.settings-footer button')).to_be_in_viewport(ratio=0.99)
            click('.settings-footer button')
            quota.click()
            expect(popup).to_be_in_viewport(ratio=0.99)
            rect=popup.bounding_box()
            assert 0<=rect['x'] and rect['x']+rect['width']<=width
            assert 0<=rect['y'] and rect['y']+rect['height']<=height
            press('Escape')
            expect(el('.send-button')).to_be_in_viewport(ratio=0.99)
            footer=el('.composer-wrap').bounding_box()
            assert abs(footer['height']+footer['y']-height)<1, (scale,footer)
            assert el('#room-title').bounding_box()['x']+el('#room-title').bounding_box()['width']<=el('.topbar-actions').bounding_box()['x']
            click('[data-action=toggle-mentions]')
            expect(el('#mention-popover')).to_be_in_viewport(ratio=0.99)
            press('Escape')
    evaluate("""() => {
        testLimits.calls=[];
        testLimits.next=testLimits.windows(61,100);
        window.relayDesktop.runAgent=payload=>new Promise(resolve=>{
            if (payload.agentId==='codex') resolve({ok:true,text:'Done'});
            else testLimits.slow=resolve;
        });
    }""")
    click('#mode-trigger')
    click('[data-mode=parallel]')
    el('#composer-input').fill('@Codex @Gemini example')
    el('#composer-input').press('Enter')
    expect(quota).to_have_text('61%')
    expect(el('#thinking-strip')).to_be_visible()
    assert evaluate("testLimits.calls.map(args=>args[0])")==['codex']
    evaluate("testLimits.slow({ok:true,text:'Done'})")
    expect(el('#thinking-strip')).to_be_hidden()
    assert not errors, errors
    print('PASS  access change, discarded late result, localized quota details, no persisted quota, all five themes')
    print('PASS  quota and mention popovers, composer bottom, settings and room header at 3 zoom levels and 3 window sizes')
    print('PASS  reset deadline and independent refresh while a second model is still responding')
    page.close()


if __name__=='__main__':
    with sync_playwright() as driver:
        browser = driver.chromium.launch(headless=True, channel='msedge' if os.name=='nt' else None,
                                         args=['--disable-background-networking'])
        try:
            exercise(browser)
        finally:
            browser.close()
