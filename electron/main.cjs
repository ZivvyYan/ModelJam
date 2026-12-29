const {app, BrowserWindow, ipcMain, shell, screen, safeStorage} = require('electron');
const fs = require('fs');
const path = require('path');
const adapters = require('../adapters/runtime.cjs');

let mainWindow;
let keys;
const runningAdapters = new Map();
const homepage = path.join(__dirname, '..', 'index.html');
const providers = ['codex','gemini','claude','deepseek'];

function fitWindow() {
  if (!mainWindow || mainWindow.isDestroyed() || mainWindow.isMinimized()) return;
  const bounds=mainWindow.getBounds();
  const area=screen.getDisplayMatching(bounds).workArea;
  mainWindow.setMinimumSize(Math.min(980,area.width),Math.min(600,area.height));
  if (mainWindow.isMaximized() || mainWindow.isFullScreen()) return;
  const width=Math.min(area.width,bounds.width), height=Math.min(area.height,bounds.height);
  const x=Math.max(area.x, Math.min(bounds.x,area.x+area.width-width));
  const y=Math.max(area.y, Math.min(bounds.y,area.y+area.height-height));
  if (x!==bounds.x || y!==bounds.y || width!==bounds.width || height!==bounds.height)
    mainWindow.setBounds({x,y,width,height});
}

function createWindow() {
  const area=screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea;
  mainWindow=new BrowserWindow({
    x:area.x,y:area.y,width:Math.min(1480,area.width),height:Math.min(940,area.height),
    minWidth:Math.min(980,area.width),minHeight:Math.min(600,area.height),
    backgroundColor:'#ffffff', autoHideMenuBar:true, title:'ModelJam',
    icon:path.join(__dirname,'..','assets','modeljam-mark.png'),show:false,
    webPreferences:{
      contextIsolation:true,nodeIntegration:false,sandbox:true,webviewTag:false,
      preload:path.join(__dirname,'preload.cjs')
    }
  });
  mainWindow.webContents.setWindowOpenHandler(()=>({action:'deny'}));
  mainWindow.webContents.on('will-navigate',event=>event.preventDefault());
  mainWindow.webContents.session.setPermissionRequestHandler((_wc,_permission,callback)=>callback(false));
  mainWindow.once('ready-to-show',()=>{
    if (process.platform==='win32') mainWindow.maximize();
    else mainWindow.center();
    mainWindow.show();
  });
  mainWindow.on('closed',()=>{mainWindow=null;});
  mainWindow.on('restore',fitWindow);
  mainWindow.on('moved',fitWindow);
  mainWindow.on('resized',fitWindow);
  mainWindow.loadFile(homepage).catch(error=>{console.error('ModelJam could not open its UI',error.message);});
  if (!app.isPackaged && process.env.MODELJAM_DEVTOOLS==='1') mainWindow.webContents.openDevTools({mode:'detach'});
}

function handle(name,handler) {
  ipcMain.handle('relay:'+name,(event,...args)=>{
    if (mainWindow && (event.sender!==mainWindow.webContents || event.senderFrame!==event.sender.mainFrame))
      throw new Error('Request outside the workspace');
    return handler(...args);
  });
}
const helpLinks={
  codex:'https://developers.openai.com/codex/app/',
  gemini:'https://antigravity.google/download',
  openaiKey:'https://platform.openai.com/api-keys',
  geminiKey:'https://aistudio.google.com/apikey',
  claudeKey:'https://platform.claude.com/settings/keys',
  deepseekKey:'https://platform.deepseek.com/api_keys'
};
handle('open-external',id=>{ if(Object.hasOwn(helpLinks,id)) return shell.openExternal(helpLinks[id]); });
handle('key-status',()=>keys.summary());
handle('change-key',async(id,action,value)=>{
  if (action==='remove') return keys.change(id,action);
  if(!['save','session'].includes(action)) return {ok:false,code:'invalid'};
  const checked=await adapters.validateKey(id,value);
  if(!checked.ok) return checked;
  const changed=await keys.change(id,action,value);
  return changed.ok?{ok:true,models:checked.models}:changed;
});
handle('check-provider',(id,access)=>adapters.checkProvider(id,access));
handle('adapter-health',access=>adapters.health(access));
handle('read-quota',(id,access,model)=>adapters.readQuota(id,access,model));
handle('discover-models',async(id,access)=>{
  try {return await adapters.discoverModels(id,access);}
  catch {return {ok:false,code:'unavailable',message:'Model discovery failed'};}
});
handle('run-agent',payload=>{
  if (!payload || !providers.includes(payload.agentId) || typeof payload.prompt!=='string' ||
      typeof payload.runId!=='string' || !payload.runId || typeof payload.roomId!=='string' ||
      typeof payload.model!=='string' || !payload.model || payload.model.length>256 ||
      !['api-key','account-session'].includes(payload.access))
    return {ok:false,code:'invalid-request',message:'Invalid adapter request.'};
  const {runId,agentId,prompt,roomId,model,effort,access}=payload;
  return adapters.runAgent(agentId,{runId,prompt,roomId,model,effort,access},runningAdapters);
});
handle('cancel-run',runId=>{
  runningAdapters.get(runId)?.cancel?.();
  runningAdapters.delete(runId);
  return {ok:true};
});

// Preserve the previous desktop profile on upgrade without modifying its files
// during installation. New installations always get a fresh ModelJam profile.
if (app.getPath) {
  const legacy=path.join(app.getPath('appData'),'conflux-multi-model-workspace');
  if (!fs.existsSync(path.join(app.getPath('userData'),'Local Storage','leveldb')) &&
      fs.existsSync(path.join(legacy,'Local Storage','leveldb'))) app.setPath('userData',legacy);
}
if (app.requestSingleInstanceLock && !app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance',()=>{
    if(!mainWindow || mainWindow.isDestroyed()) return;
    if(mainWindow.isMinimized()) mainWindow.restore();
    fitWindow();
    mainWindow.show();
    mainWindow.focus();
  });
  app.whenReady().then(()=>{
    keys=require('./provider-keys.cjs').providerKeys(app.getPath('userData'),safeStorage);
    adapters.setKeyProvider(keys.read);
    createWindow();
    screen.on('display-metrics-changed',fitWindow);
    screen.on('display-added',fitWindow);
    screen.on('display-removed',fitWindow);
    app.on('activate',()=>{ if (!BrowserWindow.getAllWindows().length) createWindow(); });
  });
}

app.on('window-all-closed',()=>{
  for(const entry of runningAdapters.values()) entry.cancel?.();
  runningAdapters.clear();
  adapters.shutdown?.();
  if (process.platform!=='darwin') app.quit();
});
