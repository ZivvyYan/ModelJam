"""Exercise first-run connection setup and model selection with an offline IPC shim."""
import os
from pathlib import Path
import runpy
from playwright.sync_api import sync_playwright, expect

base = runpy.run_path(str(Path(__file__).with_name('room-ui.py')))
mock = base['MOCK'] + r"""
window.mockConnect={checks:[],changes:[],entries:{},account:true,hold:false};
Object.assign(window.relayDesktop,{
 async keyStatus(){return {stored:mockConnect.entries,canSave:true};},
 async changeKey(id,action,value) {
  mockConnect.changes.push({id,action});
  if(action==='remove') {delete mockConnect.entries[id];return {ok:true};}
  if(value==='bad-key') return {ok:false,label:'API key rejected'};
  mockConnect.entries[id]=action==='save'?'saved':'session';
  return {ok:true,models:id==='claude'?[]:[{id:'api-one',label:'API One'},{id:'api-two',label:'API Two'}]};
 },
 async readQuota(){return {kind:'unknown',reason:'unsupported'};},
 async checkProvider(id,request){
   mockConnect.checks.push([id,request]);
   const access=request||(['codex','gemini'].includes(id)?'account-session':'api-key');
   if (access==='api-key') return mockConnect.entries[id]?{available:true,access,label:'API connected',models:[{id:'api-one',label:'API One'},{id:'api-two',label:'API Two'}]}:{available:false,access,state:'missing-config',label:'Add an API key'};
   if(id==='codex' && mockConnect.account) {
     const result={available:true,access,label:'Codex account connected',models:[{id:'default',label:'Account flagship',isDefault:true},{id:'chosen',label:'Account fast',reasoningEfforts:['low','high']}]};
     if(mockConnect.hold) return new Promise(done=>{mockConnect.release=()=>done(result);});
     return result;
   }
   if(id==='gemini' && mockConnect.account) return {available:true,access,label:'Gemini via Antigravity',source:'antigravity'};
   return {available:false,access,state:'missing-config',label:id==='codex'?'Codex account needs sign-in':'Open Antigravity and sign in to Gemini first.'};
 },
 async discoverModels(id){
   if(id==='gemini') return {ok:true,models:[{id:'gemini',label:'Gemini Pro',reasoningEfforts:['low','high'],variants:{low:'gemini-low',high:'gemini-high'}}]};
   return {ok:true,models:[{id:'default',label:'Account flagship',isDefault:true},{id:'chosen',label:'Account fast',reasoningEfforts:['low','high']}]};
 }
});
"""


def exercise(browser):
    page = browser.new_page(locale='zh-CN', viewport={'width': 1080, 'height': 680})
    errors=[]
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.set_default_timeout(5000)
    page.route('https://**/*', lambda r:r.abort())
    page.route('http://**/*', lambda r:r.abort())
    page.add_init_script(mock)
    page.goto(base['APP'])
    loc, click, ev = page.locator, page.click, page.evaluate
    model = loc('[data-agent-model=codex]')
    effort = loc('[data-agent-reasoning=codex]')
    access = loc('[data-agent-access=codex]')
    composer = loc('#composer-input')
    connect = '.footer-button[data-action=manage-adapters]'
    expect(loc(connect)).to_have_text('模型连接')
    expect(loc('#starter-connect')).to_be_hidden()
    expect(model).to_have_value('default')
    assert len(ev('mockConnect.checks')) == 4
    click('.avatar-stack-button')
    model.select_option('chosen')
    effort.select_option('high')
    click('[data-action=discover-models][data-agent=codex]')
    expect(model).to_have_value('chosen')
    page.reload()
    expect(model).to_have_value('chosen')
    expect(effort).to_have_value('high')
    composer.fill('@Codex Make a plan')
    composer.press('Enter')
    expect(composer).to_have_value('')
    assert ev('testChat.calls.map(p=>[p.agentId,p.model,p.effort,p.access])')==[['codex','chosen','high','account-session']]
    if not model.is_visible(): click('.avatar-stack-button')
    loc('[data-agent-reasoning=gemini]').select_option('high')
    composer.fill('@Gemini Pick one')
    composer.press('Enter')
    assert ev('testChat.calls.at(-1).model') == 'gemini-high'
    print('PASS  local detection, reload and refresh, explicit account selection, provider-specific effort variants')

    click(connect)
    expect(loc('#connections-count')).to_have_text('已连接 2 / 4')
    click('[data-connect=codex]')
    click('[data-method=api-key]')
    key=loc('#connection-key')
    key.fill('bad-key')
    click('#key-form button[type=submit]')
    expect(loc('#connection-message')).to_contain_text('密钥验证失败')
    expect(key).to_have_value('')
    expect(model).to_have_value('chosen')
    key.fill('dummy-one-session')
    loc('#remember-key').uncheck()
    click('#key-form button[type=submit]')
    expect(loc('#connection-detail')).to_be_hidden()
    assert ev('mockConnect.entries.codex') == 'session'
    assert 'dummy-one-session' not in ev("JSON.stringify(localStorage)")
    click('#connections-dialog .wf-footer button')
    expect(access).to_have_value('api-key')
    expect(model).to_have_value('api-one')
    model.select_option('api-two')
    expect(effort).to_be_disabled()
    composer.fill('@Codex Use API')
    composer.press('Enter')
    assert ev('testChat.calls.slice(-1).map(p=>[p.model,p.access,p.effort])')==[['api-two','api-key','']]
    access.select_option('account-session')
    expect(model).to_have_value('chosen')
    expect(effort).to_have_value('high')
    ev('mockConnect.hold=true')
    click(connect)
    click('#detect-connections')
    page.wait_for_function('!!mockConnect.release')
    click('#connections-dialog .wf-footer button')
    access.select_option('api-key')
    expect(model).to_have_value('api-two')
    ev('mockConnect.hold=false;mockConnect.release()')
    expect(access).to_have_value('api-key')
    expect(model).to_have_value('api-two')
    click(connect)
    click('[data-connect=codex]')
    click('[data-forget]')
    click('[data-forget]')
    expect(loc('#connection-message')).to_have_text('已移除密钥')
    expect(model).to_have_value('chosen')
    print('PASS  rejected key, session-only API, model isolation, stale probe suppression and key removal')

    click('[data-connect=claude]')
    key.fill('demo-key-for-tests')
    click('#key-form button[type=submit]')
    expect(loc('#connection-message')).to_have_text('请填写模型 ID')
    page.keyboard.press('Escape')
    claude=loc('[data-agent-model=claude]')
    claude.select_option('manual')
    loc('#custom-model').fill('../unsafe')
    click('#model-id-form button[type=submit]')
    expect(loc('#model-id-warning')).to_be_visible()
    loc('#custom-model').fill('custom-sonnet-2026')
    click('#model-id-form button[type=submit]')
    expect(claude).to_have_value('custom-sonnet-2026')
    composer.fill('@Claude review')
    composer.press('Enter')
    assert ev('testChat.calls.at(-1).model') == 'custom-sonnet-2026'
    assert 'demo-key-for-tests' not in ev('JSON.stringify(localStorage)')
    click(connect)
    assert ev('mockConnect.entries.claude') == 'saved'
    click('[data-connect=claude]')
    click('[data-forget]')
    click('[data-forget]')
    ev('mockConnect.account=false')
    click('#detect-connections')
    expect(loc('#connections-count')).to_have_text('已连接 0 / 4')
    page.keyboard.press('Escape')
    composer.fill('Do not lose this')
    composer.press('Enter')
    expect(loc('#connections-dialog')).to_be_visible()
    expect(composer).to_have_value('Do not lose this')
    assert len(ev('testChat.calls'))==4
    assert not errors,errors
    print('PASS  custom model ID, no renderer secrets, missing connection opens setup and preserves the draft')
    page.close()


if __name__=='__main__':
    with sync_playwright() as driver:
        browser=driver.chromium.launch(headless=True,channel='msedge' if os.name=='nt' else None,
                                       args=['--disable-background-networking'])
        exercise(browser)
        browser.close()
