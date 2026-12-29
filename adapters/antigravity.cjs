// ModelJam only follows conversation IDs returned by its own turns. Do not
// enumerate the user's other conversations. The desktop protocol may change.
const fs = require('node:fs');
const {spawn} = require('node:child_process');
const isConversation = value => typeof value==='string' && /^[A-Za-z0-9_-]{1,128}$/.test(value);

function responseText(buffer) {
  // Extract the public reply field in a completed assistant step. Do not scan
  // the remaining payload for printable strings or expose other step types.
  const decode = new TextDecoder('utf-8',{fatal:true});
  function *fields(data) {
    let offset=0;
    function integer() {
      let value=0;
      for(let i=0;i<10 && offset<data.length;i++) {
        const byte=data[offset++];
        value+=(byte&127)*2**(7*i);
        if(byte<128) return value;
      }
      throw new RangeError('truncated');
    }
    while(offset<data.length) {
      const key=integer(), type=key%8, id=Math.floor(key/8);
      if(!id) return;
      if(type===0) integer();
      else if(type===1) offset+=8;
      else if(type===5) offset+=4;
      else if(type===2) {
        const size=integer();
        if(size>data.length-offset) return;
        yield [id,data.subarray(offset,offset+size)];
        offset+=size;
      } else return;
    }
  }
  let found='';
  try {
    for (const [,outer] of fields(buffer)) {
      try {
        for (const [field,bytes] of fields(outer)) {
          if (field!==1 || !bytes.length) continue;
          const text=decode.decode(bytes);
          if(text.trim() && !/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(text)) found=text;
        }
      } catch { /* not a nested field */ }
    }
  } catch {return '';}
  return found;
}
function readStep(dbPath,after=-1) {
  const {DatabaseSync} = require('node:sqlite');
  let db;
  try {
    if (!fs.existsSync(dbPath)) return {ok:false,code:'waiting'};
    db=new DatabaseSync(dbPath,{readOnly:true,timeout:100});
    const row=db.prepare('SELECT idx, step_payload FROM steps WHERE step_type=15 AND status=3 AND idx>? ORDER BY idx DESC LIMIT 1').get(after);
    if(!row) return {ok:false,code:'no-new-response'};
    const text=responseText(row.step_payload||new Uint8Array());
    return text?{ok:true,text,step:row.idx}:{ok:false,code:'empty'};
  } catch {return {ok:false,code:'process',message:'Could not read the Antigravity response.'};}
  finally {db?.close();}
}

// Optional official headless protocol. Send the question on stdin so it isn't
// in the process command line. Only the final public response enters the room.
function runHeadless({tool,dir,env,model,prompt,conversation,signal}) {
  signal.throwIfAborted();
  fs.mkdirSync(dir,{recursive:true});
  const args=['--input-format','stream-json','--output-format','stream-json',
    '--disable-slash-commands','--mode','plan','--model='+model];
  if(isConversation(conversation)) args.push('--conversation='+conversation);
  return new Promise(resolve=>{
    const child=spawn(tool,args,{cwd:dir,windowsHide:true,env,signal,stdio:['pipe','pipe','pipe']});
    let pending='',id,result,completed=false;
    const fail=()=>finish({ok:false,code:'provider',message:'Antigravity did not complete this turn.'});
    function finish(value) {
      if (completed) return;
      completed=true;
      resolve(value);
    }
    function line(value) {
      let item;
      try {item=JSON.parse(value);} catch {return;}
      if (item.event==='init' && isConversation(item.conversation_id)) id=item.conversation_id;
      if (item.event==='result') result=item.result;
    }
    child.stderr.resume();
    child.stdout.setEncoding('utf8');
    child.stdout.on('data',chunk=>{
      pending+=chunk;
      if(pending.length>8*1024*1024){ child.kill();fail();return; }
      const lines=pending.split('\n');
      pending=lines.pop();
      for(const input of lines) line(input);
    });
    child.on('error',fail);
    child.stdin.on('error',fail);
    child.on('close',code=>{
      if(pending) line(pending);
      if (code!==0 || result?.status!=='SUCCESS' || typeof result?.response!=='string' || !result.response.trim()) return fail();
      const thread=isConversation(result.conversation_id)?result.conversation_id:id;
      finish({ok:true,text:result.response.trimEnd(),thread});
    });
    child.stdin.end(JSON.stringify({event:'user',message:{content:prompt}})+'\n');
  });
}
module.exports={isConversation,readStep,responseText,runHeadless};
