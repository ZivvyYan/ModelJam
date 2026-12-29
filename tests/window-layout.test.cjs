const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const vm=require('node:vm');
const fs=require('node:fs');
const dirname=path.join(__dirname,'..','electron');
const source=fs.readFileSync(path.join(dirname,'main.cjs'),'utf8');

function host() {
  const current={minimized:false,maximized:false,area:{x:0,y:0,width:1707,height:912}};
  const events={};
  const on=(name,fn)=>events[name]=fn;
  const screen={getDisplayMatching:()=>({workArea:current.area}),on};
  const app={whenReady:()=>({then(){}}),on};
  const window={
    getBounds:()=>current.bounds, isDestroyed:()=>false,isMinimized:()=>current.minimized,
    isMaximized:()=>current.maximized,isFullScreen:()=>false,
    setMinimumSize:(w,h)=>current.min=[w,h],
    setBounds:v=>current.bounds={...v}
  };
  const modules={fs,path,'../adapters/runtime.cjs':{},electron:{app,screen,ipcMain:{handle(){}}}};
  vm.runInNewContext(source+'\nmainWindow = hidden; current.fit = fitWindow;',{
    require:id=>modules[id],__dirname:dirname,current,hidden:window
  });
  return current;
}

test('normal windows stay inside monitor work areas at different scales, taskbar positions and monitor origins',()=>{
  const w=host();
  for(const area of [
    {x:0,y:0,width:1707,height:912}, {x:0,y:42,width:1536,height:822},
    {x:-1860,y:-340,width:1860,height:1032}, {x:1920,y:400,width:1200,height:715},
    {x:60,y:0,width:836,height:490}
  ]){
    w.area=area;
    w.bounds={x:area.x-150,y:area.y+380,width:2200,height:1523};
    w.fit();
    assert.deepEqual(w.bounds,area);
    assert.deepEqual(w.min,[Math.min(area.width,980),Math.min(area.height,600)]);
    const normal={x:area.x+5,y:area.y+7,width:area.width-20,height:area.height-15};
    w.bounds=normal;w.fit();
    assert.equal(w.bounds,normal);
  }
});
test('the OS owns maximized bounds and minimized coordinates are left alone',()=>{
  const w=host();
  w.maximized=true;
  w.bounds={x:-8,y:-8,width:1723,height:928};
  w.fit();
  assert.equal(w.bounds.y,-8);
  w.maximized=false;
  w.minimized=true;
  w.bounds={x:-32000,y:-32000,width:1024,height:740};
  w.fit();
  assert.equal(w.bounds.y,-32000);
  w.minimized=false;
  w.fit();
  assert.equal(w.bounds.y,0);
});
