// Run with "electron tests/desktop-smoke.cjs [resources/app.asar]".
// A real sandboxed renderer, preload and IPC. No installed account is opened.
const electron=require('electron');
const {app,BrowserWindow}=electron;
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const {once}=require('node:events');
const root=process.argv[2]?path.resolve(process.argv[2]):path.resolve(__dirname,'..');
const sandbox=fs.mkdtempSync(path.join(os.tmpdir(),'modeljam-renderer-'));
app.setPath('userData',sandbox);
app.setPath('sessionData',sandbox);
app.commandLine.appendSwitch('disable-background-networking');
app.commandLine.appendSwitch('disable-gpu');
const timeout=setTimeout(()=>{console.error('Timed out');app.exit(1);},30000);
let win,requests=[],ready;
const problems=[];
const fake={
  setKeyProvider(){},shutdown(){},readQuota:()=>({kind:'unknown',reason:'unsupported'}),
  checkProvider:async id=>({available:id==='codex',access:['codex','gemini'].includes(id)?'account-session':'api-key',
    models:[{id:'smoke',label:'Test connection'}],state:id==='codex'?'connected':'missing-config'}),
  runAgent:(id,payload)=>{requests.push({id,...payload});return {ok:true,text:'Offline test answer'};}
};
function HiddenWindow(opts) {
  assert.ok(opts.webPreferences.sandbox && opts.webPreferences.contextIsolation && !opts.webPreferences.nodeIntegration);
  win=new BrowserWindow({...opts,show:false});
  win.maximize=()=>{};
  win.show=()=>{};
  win.webContents.on('preload-error',(_event,_file,error)=>problems.push(error.message));
  win.webContents.on('console-message',details=>{
    if (details.level==='error') problems.push(details.message);
  });
  ready=once(win.webContents,'did-finish-load');
  return win;
}
const main=path.join(root,'electron','main.cjs');
const fakeApp={
  getPath:key=>key==='appData'?path.join(sandbox,'profile'):sandbox,
  whenReady:()=>({then:fn=>fn()}), on(){},isPackaged:true
};
const bindings={app:fakeApp,ipcMain:electron.ipcMain,BrowserWindow:HiddenWindow,screen:electron.screen,
  shell:{openExternal(){throw new Error('Unexpected external navigation');}},safeStorage:electron.safeStorage};
function load(id) {
  if(id==='electron')return bindings;
  if(id==='../adapters/runtime.cjs')return fake;
  if(id.startsWith('./'))return require(path.join(root,'electron',id));
  return require(id);
}
async function run() {
  // Resolve packaged adapter dependencies as well as source modules.
  process.env.APPDATA = path.join(sandbox,'profile');
  process.env.LOCALAPPDATA = process.env.APPDATA;
  const packagedAdapters=require(path.join(root,'adapters','runtime.cjs'));
  assert.equal(typeof packagedAdapters.checkProvider,'function');
  // This API is loaded lazily in production. Test Electron's embedded Node
  // against a synthetic conversation, never the installed Antigravity profile.
  const {readStep}=require(path.join(root,'adapters','antigravity.cjs'));
  const dbPath=path.join(sandbox,'conversation.db');
  const db=new (require('node:sqlite').DatabaseSync)(dbPath);
  db.exec('CREATE TABLE steps(idx INTEGER,step_type INTEGER,status INTEGER,step_payload BLOB)');
  db.prepare('INSERT INTO steps VALUES(1,15,3,?)').run(Buffer.from([18,4,10,2,79,75]));
  db.close();
  assert.deepEqual(readStep(dbPath),{ok:true,text:'OK',step:1});
  vm.runInNewContext(fs.readFileSync(main,'utf8'),{
    require:load,__dirname:path.dirname(main),process,console,setTimeout,clearTimeout
  },{filename:main});
  await ready;
  const js=script=>win.webContents.executeJavaScript(script);
  const waitFor=async script=>{
    for(let i=0;i<80;i++) {
      if(await js(script))return;
      await new Promise(resolve=>setTimeout(resolve,50));
    }
    throw new Error('Failed check: '+script+' '+problems.join(','));
  };
  await waitFor("document.title==='ModelJam' && document.querySelector('[data-agent-model=codex]')?.value==='smoke'");
  assert.equal(await js('window.relayDesktop.isDesktop'),true);
  assert.equal(await js('typeof require'),'undefined');
  assert.equal(await js('typeof window.relayDesktop.readKey'),'undefined');
  assert.equal(await js('document.querySelectorAll(".room-item").length'),3);
  assert.ok(await js('Array.from(document.images).every(img=>img.complete && img.naturalWidth>0)'));
  assert.equal(await js('window.relayDesktop.keyStatus().then(s=>s.stored.codex)'), 'none');
  const keys=require(path.join(root,'electron','provider-keys.cjs')).providerKeys(sandbox,electron.safeStorage);
  if(process.platform==='win32') {
    assert.equal((await keys.summary()).canSave,true);
    assert.equal((await keys.change('gemini','save','dummy-for-smoke')).ok,true);
    assert.equal(await keys.read('gemini'),'dummy-for-smoke');
    assert.equal(await js('window.relayDesktop.keyStatus().then(s=>s.stored.gemini)'), 'saved');
    await keys.change('gemini','remove');
  }
  await js('document.querySelector(".footer-button[data-action=manage-adapters]").click()');
  await waitFor("document.getElementById('connections-dialog').open");
  await js("document.getElementById('connections-dialog').close()");
  for(const [w,h] of [[1080,680],[1280,780]]) {
    win.setSize(w,h);
    await js("document.querySelector('.avatar-stack-button').click()");
    const ok=await js("(()=>{const b=document.querySelector('.composer-shell').getBoundingClientRect();return b.height>40 && b.y>0 && b.bottom<=innerHeight})()");
    assert.ok(ok);
  }
  await js("document.querySelector('[data-action=edit-workflow]').click()");
  await waitFor("document.querySelector('#workflow-stages .wf-links path')?.getAttribute('d')?.startsWith('M')");
  await js("document.getElementById('workflow-dialog').close()");
  await js("document.getElementById('composer-input').value='@Codex test';document.querySelector('[data-action=send]').click()");
  await waitFor("document.querySelector('.parallel-card-body')?.innerText.includes('Offline test answer')");
  assert.equal(requests.length,1);
  assert.equal(requests[0].model,'smoke');
  assert.equal(requests[0].access,'account-session');
  assert.equal(await js("document.getElementById('composer-input').value"),'');
  assert.deepEqual(problems,[]);
  console.log('PASS  Electron '+process.versions.electron+' sandbox, preload, assets, IPC, model selection, workflow graph and composer');
}
app.whenReady().then(run).then(()=>{clearTimeout(timeout);app.exit(0);})
  .catch(error=>{console.error(error.message,problems);app.exit(1);});
