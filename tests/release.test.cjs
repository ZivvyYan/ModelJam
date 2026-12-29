const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const root = path.resolve(__dirname,'..');
const read = file => fs.readFileSync(path.join(root,file),'utf8');
const starters=vm.runInNewContext(read('starters.js')+'\nStarters',{t:label=>label});

test('starter rooms are everyday drafts with no conversation, active memory or prior identity',()=>{
  const fresh=starters.defaults();
  assert.deepEqual(Array.from(fresh,row=>row.name),['Compare two options','Plan my week','Polish an email']);
  for (const room of fresh) {
    assert.equal(room.messages.length,0);
    assert.equal(room.description,'');
    assert.ok(room.memories.every(note=>note.example && note.enabled===false));
    assert.ok(starters.entry(room).question);
  }
  fresh[0].memories[0].enabled=true;
  assert.equal(starters.defaults()[0].memories[0].enabled,false);
});

test('legacy starter migration is idempotent and preserves personal notes, messages and renamed rooms',()=>{
  const room={id:'paper',name:'Paper sprint',description:'Keep this description',
    memories:[{title:'My note',copy:'A custom preference',enabled:true}],
    messages:[{text:'First'},{text:'Second'},{text:'Third'},{text:'Fourth'}]};
  const expected=structuredClone(room);
  starters.migrate(room);
  starters.migrate(room);
  assert.deepEqual(room,{...expected,name:'Plan my week',icon:'folder',starter:true});
  const personal={...expected,name:'Travel ideas'};
  starters.migrate(personal);
  assert.deepEqual(personal,{...expected,name:'Travel ideas'});
  assert.equal(starters.entry(personal),null);
});

test('all repository documentation links and product screenshots resolve locally',()=>{
  const docs=['README.md','README.zh-CN.md','docs/architecture.md','adapters/README.md',
    'CONTRIBUTING.md','SECURITY.md','assets/brands/ATTRIBUTION.md'];
  for (const file of docs) {
    const source=read(file);
    for (const [,url] of source.matchAll(/(?:\]\(|(?:href|src)=")([^"\s)]+)/g)) {
      const target=url.split('#')[0];
      if(!target || target.startsWith('https://')) continue;
      const resolved=path.resolve(root,path.dirname(file),target);
      assert.ok(resolved.startsWith(root+path.sep) && fs.existsSync(resolved),file+' → '+url);
    }
  }
  for(const language of ['en','zh']) {
    const page=read(language==='en'?'README.md':'README.zh-CN.md');
    for(const scene of ['room','workflow']) {
      const image=`docs/images/${scene}-${language}.png`;
      assert.ok(page.includes(image));
      assert.equal(fs.readFileSync(path.join(root,image)).subarray(1,4).toString(),'PNG');
    }
  }
});

test('release asset names match the package version and both READMEs',()=>{
  const pkg=JSON.parse(read('package.json'));
  const lock=JSON.parse(read('package-lock.json'));
  assert.equal(pkg.version,lock.version);
  assert.deepEqual(pkg.devDependencies,lock.packages[''].devDependencies);
  const prefix=`https://github.com/${pkg.repository.slice(7)}/releases/download/v${pkg.version}/`;
  for(const file of ['README.md','README.zh-CN.md']) {
    const source=read(file);
    for(const dest of ['nsis','portable']) {
      const name=pkg.build[dest].artifactName.replace('${version}',pkg.version)
        .replace('${arch}','x64').replace('${ext}','exe');
      assert.ok(source.includes(prefix+name),file+' → '+name);
    }
    assert.ok(source.includes(prefix+'SHA256SUMS.txt'));
  }
});
