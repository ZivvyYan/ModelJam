const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {providerKeys}=require('../electron/provider-keys.cjs');
const {readStep,isConversation}=require('../adapters/antigravity.cjs');
const {DatabaseSync}=require('node:sqlite');

function temp(t) {
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'modeljam-test-'));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  return root;
}

test('keys use the OS wrapper, support session-only overrides and never return plaintext via status',async t=>{
  for (const modern of [true,false]) {
    const dir=temp(t);
    const store=new Map();
    let enabled=true;
    const wrap=v=>{store.set('opaque',v);return Buffer.from('opaque');};
    const osKeyStore=modern?{
      isAsyncEncryptionAvailable:async()=>enabled,
      encryptStringAsync:async v=>wrap(v),
      decryptStringAsync:async v=>({result:store.get(v.toString())})
    }:{
      isEncryptionAvailable:()=>enabled,
      encryptString:wrap, decryptString:v=>store.get(v.toString())
    };
    osKeyStore.getSelectedStorageBackend=()=>'native';
    const create=()=>providerKeys(dir,osKeyStore);
    const keys=create();
    assert.ok(!(await keys.change('../data','save','value')).ok);
    assert.ok(!(await keys.change('codex','save','\nnot-valid')).ok);
    assert.ok((await keys.change('codex','save','first')).ok);
    assert.ok((await keys.change('codex','session','second')).ok);
    assert.equal(await keys.read('codex'),'second');
    assert.equal(await create().read('codex'),'first');
    assert.equal((await keys.summary()).stored.codex,'session');
    assert.doesNotMatch(JSON.stringify(await keys.summary()),/first|second/);
    assert.equal(fs.readFileSync(path.join(dir,'providers','codex.bin'),'utf8'),'opaque');
    enabled=false;
    assert.equal((await create().summary()).stored.codex,'locked');
    assert.ok(!(await keys.change('claude','save','value')).ok);
    assert.ok((await keys.change('codex','remove')).ok);
    assert.equal(await keys.read('codex'),'');
    assert.equal(await create().read('codex'),'');
  }
});

test('the Antigravity desktop reader only returns newly completed public steps from one database',t=>{
  const dir=temp(t);
  const dbpath=path.join(dir,'conversation.db');
  assert.equal(readStep(dbpath).code,'waiting');
  assert.ok(!fs.existsSync(dbpath));
  assert.ok(!isConversation('../not-a-conversation'));
  assert.ok(isConversation('test-42'));
  const db=new DatabaseSync(dbpath);
  db.exec('CREATE TABLE steps(idx INTEGER, step_type INTEGER, status INTEGER, step_payload BLOB)');
  const add=db.prepare('INSERT INTO steps VALUES (?, ?, ?, ?)');
  const text=Buffer.from('回复 42 ✅');
  const publicStep=Buffer.concat([Buffer.from([18,text.length+2,10,text.length]),text]);
  add.run(1,15,3,publicStep);
  add.run(2,15,0,Buffer.from('partial'));
  add.run(3,123,3,Buffer.from('other'));
  db.close();
  assert.deepEqual(readStep(dbpath),{ok:true,text:'回复 42 ✅',step:1});
  assert.equal(readStep(dbpath,1).code,'no-new-response');
});

test('the local preview serves only the renderer and its brand assets',async t=>{
  const preview=require('../serve.cjs');
  await new Promise(resolve=>preview.listen(0,'127.0.0.1',resolve));
  t.after(()=>preview.close());
  const get=file=>fetch('http://127.0.0.1:'+preview.address().port+'/'+file);
  for(const file of ['','app.js','workflow.js','styles.css','assets/modeljam-mark.svg','assets/brands/claude.svg'])
    assert.equal((await get(file)).status,200,file);
  for(const file of ['.env','.git/config','%','package.json','adapters/runtime.cjs','electron/main.cjs','tests/run-ui.py'])
    assert.equal((await get(file)).status,404,file);
});
