// No IPC method exposes decrypted keys. Keep one-off keys in process memory
// and let Electron use the current OS account for encryption at rest.
const fs = require('node:fs');
const path = require('node:path');

function providerKeys(directory,safeStorage) {
  const providers=['codex','gemini','claude','deepseek'];
  const memory=new Map();
  const folder=path.join(directory,'providers');
  const filename=id=>path.join(folder,id+'.bin');
  const asyncStore=typeof safeStorage?.isAsyncEncryptionAvailable==='function';
  async function supported() {
    try {
      const available=asyncStore?await safeStorage.isAsyncEncryptionAvailable():safeStorage.isEncryptionAvailable();
      return available && (process.platform!=='linux' || safeStorage.getSelectedStorageBackend()!=='basic_text');
    } catch {return false;}
  }
  async function read(id) {
    if (!providers.includes(id)) return '';
    if (memory.has(id)) return memory.get(id);
    if (!fs.existsSync(filename(id))) return '';
    if (!await supported()) throw new Error('Saved key unavailable');
    try {
      const wrapped=fs.readFileSync(filename(id));
      const value=asyncStore?(await safeStorage.decryptStringAsync(wrapped)).result:safeStorage.decryptString(wrapped);
      if (!value) throw new Error();
      return value;
    } catch {throw new Error('Saved key unavailable');}
  }
  async function summary() {
    const canSave=await supported();
    const stored={};
    for (const id of providers) {
      stored[id]=memory.has(id)?'session':fs.existsSync(filename(id))?(canSave?'saved':'locked'):'none';
    }
    return {canSave,stored};
  }
  async function change(id,action,value) {
    if (!providers.includes(id) || !['save','session','remove'].includes(action)) return {ok:false,code:'invalid'};
    if (action!=='remove' && (typeof value!=='string'||!/^[!-~]{4,2048}$/.test(value))) return {ok:false,code:'invalid'};
    try {
      if (action==='remove') {
        fs.rmSync(filename(id),{force:true});
        memory.delete(id);
      } else if (action==='session') {
        memory.set(id,value);
      } else {
        if (!await supported()) return {ok:false,code:'unavailable'};
        const encrypted=asyncStore?await safeStorage.encryptStringAsync(value):safeStorage.encryptString(value);
        fs.mkdirSync(folder,{recursive:true,mode:0o700});
        const tmp=filename(id)+'.tmp';
        fs.writeFileSync(tmp,encrypted,{mode:0o600});
        fs.renameSync(tmp,filename(id));
        memory.delete(id);
      }
      return {ok:true};
    } catch {return {ok:false,code:'storage'};}
  }
  return {read,change,summary};
}
module.exports={providerKeys};
