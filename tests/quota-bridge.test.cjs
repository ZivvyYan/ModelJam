const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync, existsSync } = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');

test('The desktop bridge passes the same model and access to the read-only handler', async () => {
  let bridge, read;
  const handlers = new Map();
  const electron = {
    ipcMain:{handle:(channel,handler)=>handlers.set(channel,handler)},
    ipcRenderer:{invoke:(channel,...args)=>handlers.get(channel)({},...args)},
    contextBridge:{exposeInMainWorld(name,api) {assert.equal(name,'relayDesktop'); bridge=api;}},
    app:{commandLine:{appendSwitch(){}},whenReady:()=>({then(){}}),on(){}}
  };
  const modules = {
    electron,fs:{},path,'../adapters/runtime.cjs':{
      readQuota(...args) { read=args; return {kind:'limits',remaining:38}; },
      runAgent() { throw new Error('Quota calls must not run a model'); }
    }
  };
  for(const name of ['main.cjs','preload.cjs']) {
    const file=path.join(root,'electron',name);
    vm.runInNewContext(readFileSync(file,'utf8'),{
      __dirname:path.dirname(file),process:{platform:'win32'},require:id=>{assert.ok(Object.hasOwn(modules,id));return modules[id];}
    });
  }
  assert.equal((await bridge.readQuota('codex','account-session','chosen-model')).remaining,38);
  assert.deepEqual(read,['codex','account-session','chosen-model']);
});

test('Packaged app includes all renderer scripts and the quota adapter',()=>{
  const files = JSON.parse(readFileSync(path.join(root,'package.json'),'utf8')).build.files;
  const html = readFileSync(path.join(root,'index.html'),'utf8');
  const scripts = [...html.matchAll(/<script src="([^"]+)"/g)].map(m=>m[1]);
  assert.ok(scripts.indexOf('i18n.js')>=0 && scripts.indexOf('i18n.js')<scripts.indexOf('app.js'));
  assert.ok(scripts.includes('quota-ui.js'));
  for(const file of scripts) assert.ok(files.includes(file) && existsSync(path.join(root,file)),file);
  assert.ok(files.includes('adapters/*.cjs') && existsSync(path.join(root,'adapters','quota.cjs')));
});
