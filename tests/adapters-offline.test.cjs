// Feed the production adapters deterministic pipes and HTTP responses.
// No launch, network request or real provider configuration is allowed here.
const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { EventEmitter } = require('node:events');
const { PassThrough } = require('node:stream');
const { setImmediate: tick } = require('node:timers/promises');
const path = require('node:path');
const vm = require('node:vm');
const runtime = path.join(__dirname, '..', 'adapters', 'runtime.cjs');

function fixture(options = {}) {
  const calls = [], requests = [], writes = new Map();
  function assertClientEnvironment(opts) {
    for(const name of ['GEMINI_API_KEY','DEEPSEEK_API_KEY','ANTHROPIC_API_KEY','ANTHROPIC_AUTH_TOKEN',
      'GOOGLE_API_KEY','CODEX_API_KEY','OPENAI_API_KEY','GH_TOKEN','GITHUB_TOKEN']) {
      assert.equal(opts.env[name],undefined,'Client inherited '+name);
    }
  }
  const modules = {
    './quota.cjs': require('../adapters/quota.cjs'),
    './antigravity.cjs': {
      isConversation:require('../adapters/antigravity.cjs').isConversation,
      readStep(file,step,signal) {
        assert.ok(file.endsWith('test-gemini-thread.db'));
        if (options.holdGemini) return new Promise((_,reject)=>{
          signal.addEventListener('abort',()=>reject(signal.reason),{once:true});
        });
        return {ok:true,step:3,text:'public answer'};
      },
      runHeadless:async request=>{calls.push({headless:request});return {ok:true,text:'ready',thread:'demo-id'};}
    },
    path, 'node:timers/promises': require('node:timers/promises'),
    fs: {
      readFileSync(file) { if (writes.has(file)) return writes.get(file); throw new Error('No test file'); },
      readdirSync() { return []; },
      writeFileSync(file, contents) { writes.set(file, contents); },
      mkdirSync() {}, existsSync(file) { return Boolean(options.agy) && file===options.agy; }
    },
    child_process: {
      execFile(file, args, opts, cb) {
        assertClientEnvironment(opts);
        if (options.agy && file===options.agy) {
          calls.push({file,args});
          assert.equal(opts.windowsHide,true);
          assert.equal(opts.env.GEMINI_API_KEY,undefined);
          if (args[0]==='models') return cb(null,options.models||'','');
          return cb(null,JSON.stringify({command:{name:'usage',data:{groups:[{buckets:[
            {id:'gemini-weekly',window:'weekly',remaining_fraction:0.8}
          ]}]}}}),'');
        }
        if (args[0] === '--version') return cb(null, 'test', '');
        throw new Error('Unexpected external process');
      },
      spawn(file,args,opts) {
        assertClientEnvironment(opts);
        if(args[0]!=='agentapi') assert.equal(opts.env.ANTIGRAVITY_CSRF_TOKEN,undefined);
        calls.push({file,args});
        const child = new EventEmitter();
        child.stdout = new PassThrough();
        child.stderr = new PassThrough();
        child.stdin = new PassThrough();
        child.kill = () => { child.killed = true; };
        if (args[0] === 'agentapi') {
          queueMicrotask(() => {
            child.stdout.write(JSON.stringify({response:{newConversation:{conversationId:'test-gemini-thread'}}}));
            child.emit('close',0);
          });
          return child;
        }
        assert.equal(args[0],'app-server');
        child.stdin.on('data', chunk => {
          const { id, method, params } = JSON.parse(chunk);
          requests.push({method,params});
          const turnId='turn-' + id;
          const early = [];
          let result={};
          if (method==='account/rateLimits/read') result=options.limits;
          if (method==='thread/start') result={thread:{id:'thread-' + id}};
          if (method==='turn/start') {
            result={turn:{id:turnId}};
            const threadId=params.threadId;
            early.push({method:'turn/completed',params:{threadId,turn:{id:'old',status:'completed',items:[{type:'agentMessage',text:'@Gemini: STALE'}]}}});
            if (!options.hold) {
              early.push({method:'item/agentMessage/delta',params:{turnId,threadId,delta:'intermediate status'}});
              early.push({method:'item/completed',params:{turnId,threadId,item:{type:'agentMessage',phase:'final_answer',text:'你好，公开回复。'}}});
              early.push({method:'turn/completed',params:{threadId,turn:{id:turnId,status:'completed'}}});
            }
          }
          const bytes=Buffer.from([{id,result},...early].map(e=>JSON.stringify(e)).join('\n')+'\n');
          const at=bytes.indexOf('你好');
          if (at>=0) {
            child.stdout.write(bytes.subarray(0,at+1));
            child.stdout.write(bytes.subarray(at+1));
          } else child.stdout.write(bytes);
        });
        return child;
      }
    }
  };
  const config = options.antigravity ? {ANTIGRAVITY_LS_ADDRESS:'127.0.0.1:0',ANTIGRAVITY_CSRF_TOKEN:'fake'} : {};
  const module={exports:{}};
  async function fetch(url, args) {
    calls.push({url,args});
    if (options.httpStatus) return {ok:false,status:options.httpStatus,text:async()=>{throw new Error('Do not expose error bodies');}};
    if (url.endsWith('/user/balance')) return {ok:true,text:async()=>JSON.stringify(options.balance)};
    if (options.hold) {
      return new Promise((resolve,reject)=>{
        args.signal.throwIfAborted();
        args.signal.addEventListener('abort',()=>reject(args.signal.reason),{once:true});
      });
    }
    return {ok:true, text:async()=>JSON.stringify({
      data:[{id:'gpt-test'},{id:'gpt-image-test'}],models:[{name:'models/gemini-test',displayName:'Gemini Test',supportedGenerationMethods:['generateContent']}],
      output:[{type:'reasoning',text:'private'},{type:'message',role:'assistant',content:[{type:'output_text',text:'Response'}]}],
      state:{runState:options.busy?'RUN_STATE_RUNNING':'RUN_STATE_IDLE'},
      choices:[{message:{content:'body',reasoning_content:'private'}}],
      candidates:[{content:{parts:[{thought:true,text:'private'},{text:'gemini response'}]}}],
      content:[{type:'thinking',text:'private'},{type:'text',text:'claude response'}]
    })};
  }
  vm.runInNewContext(readFileSync(runtime,'utf8'),{
    module, require:id=>{assert.ok(Object.hasOwn(modules,id));return modules[id];},
    process:{env:{...config,ANTIGRAVITY_CLI_PATH:options.agy,GEMINI_API_KEY:'fake',DEEPSEEK_API_KEY:'fake',ANTHROPIC_API_KEY:'fake',...options.environment}},
    __dirname:path.dirname(runtime), URL, fetch, setTimeout, clearTimeout, AbortController, AbortSignal
  });
  return {api:module.exports,calls,requests,writes};
}

const payload = (runId,roomId='a') => ({roomId,runId,prompt:'test only',model:'chosen-version',effort:'high'});

test('a Claude gateway uses its configured header, but an in-app replacement goes only to Anthropic',async()=>{
  const environment={ANTHROPIC_API_KEY:'',ANTHROPIC_AUTH_TOKEN:'dummy',ANTHROPIC_BASE_URL:'https://gateway.example/v1/'};
  const {api,calls}=fixture({environment});
  assert.equal((await api.checkProvider('claude','api-key')).gateway,'gateway.example');
  await api.runAgent('claude',{...payload('gateway'),access:'api-key'});
  assert.deepEqual(calls.map(c=>c.url),['https://gateway.example/v1/models','https://gateway.example/v1/messages']);
  for (const call of calls) {
    assert.equal(call.args.headers.authorization,'Bearer dummy');
    assert.ok(!call.args.headers['x-api-key']);
  }
  await api.validateKey('claude','candidate');
  assert.equal(calls.at(-1).url,'https://api.anthropic.com/v1/models');
  assert.equal(calls.at(-1).args.headers['x-api-key'],'candidate');
  const bad=fixture({environment:{...environment,ANTHROPIC_BASE_URL:'http://gateway.example'}});
  assert.equal((await bad.api.checkProvider('claude','api-key')).available,false);
  assert.equal(bad.calls.length,0);
});

test('Gemini shares concurrent reads of the active Antigravity account without sending a chat',async()=>{
  const agy=path.resolve('test-agy');
  const {api,calls}=fixture({antigravity:true,agy});
  const readings=await Promise.all(['gemini-pro','gemini-flash'].map(model=>api.readQuota('gemini','account-session',model)));
  assert.deepEqual(readings.map(r=>r.remaining),[80,80]);
  assert.equal(calls.length,1);
  assert.deepEqual([...calls[0].args],['usage','--json']);
});

test('Quota reads use the signed-in Codex app-server without starting a thread or leaking metadata', async () => {
  const {api,requests,calls,writes} = fixture({
    limits:{accountId:'private', rateLimitsByLimitId:{codex:{primary:{usedPercent:26,windowDurationMins:10080,private:'private'}}}}
  });
  const usage = await api.readQuota('codex','account-session','selected');
  assert.equal(usage.remaining,74);
  assert.equal(usage.windows[0].minutes,10080);
  assert.deepEqual(requests.map(r=>r.method), ['initialize','account/rateLimits/read']);
  assert.ok(!JSON.stringify(usage).includes('private'));
  assert.equal(writes.size,0);
  assert.equal(calls.length,1);
  api.shutdown();
});

test('Quota reads never borrow data from another access type or provider', async () => {
  const {api,calls} = fixture();
  for (const [id,access] of [['codex','api-key'], ['deepseek','account-session'], ['gemini','account-session'], ['claude','api-key'], ['__proto__','api-key']]) {
    const data = await api.readQuota(id,access,'test');
    assert.equal(data.kind,'unknown');
    assert.equal(data.remaining,undefined);
  }
  assert.equal(calls.length,0);
});

test('DeepSeek reads the API balance with GET, never a chat request or an invented percentage', async () => {
  const {api,calls} = fixture({balance:{is_available:false, balance_infos:[{currency:'CNY',total_balance:'0.00'}]}});
  const data = await api.readQuota('deepseek','api-key','test');
  assert.equal(calls.length,1);
  assert.equal(calls[0].url,'https://api.deepseek.com/user/balance');
  assert.equal(calls[0].args.method,'GET');
  assert.equal(calls[0].args.redirect,'error');
  assert.equal(data.kind,'balance');
  assert.equal(data.balances[0].amount,'0.00');
  assert.equal(data.remaining,undefined);
  assert.ok(!JSON.stringify(data).includes('fake'));
});

test('Codex uses the same room thread on re-entry, separate rooms and only the final message',async()=>{
  const {api,calls,requests}=fixture();
  const pending=new Map();
  const first=api.runAgent('codex',payload('r1'),pending);
  const second=api.runAgent('codex',payload('r2','b'),pending);
  const answers=await Promise.all([first,second]);
  assert.ok(answers.every(answer=>answer.ok && answer.text==='你好，公开回复。'));
  const last=await api.runAgent('codex',{...payload('r3'),model:'next-model'},pending);
  assert.equal(last.text,'你好，公开回复。');
  assert.equal(calls.length,1);
  const turns=requests.filter(r=>r.method==='turn/start');
  assert.equal(turns.length,3);
  assert.notEqual(turns[0].params.threadId,turns[1].params.threadId);
  assert.equal(turns[0].params.threadId,turns[2].params.threadId);
  assert.equal(turns[2].params.model,'next-model');
  assert.equal(turns[2].params.effort,'high');
  assert.equal(pending.size,0);
  api.shutdown();
});

test('Codex cancellation interrupts only its own turn; an early stop never submits a turn',async()=>{
  const {api,requests}=fixture({hold:true});
  const pending=new Map();
  const early=api.runAgent('codex',payload('early'),pending);
  pending.get('early').cancel();
  assert.equal((await early).code,'cancelled');
  assert.equal(requests.filter(r=>r.method==='turn/start').length,0);
  const current=api.runAgent('codex',payload('current'),pending);
  await tick();
  pending.get('current').cancel();
  assert.equal((await current).code,'cancelled');
  assert.equal(requests.filter(r=>r.method==='turn/interrupt').length,1);
  assert.equal(pending.size,0);
  api.shutdown();
});

test('Gemini re-enters the Antigravity conversation for the same room',async()=>{
  const {api,calls}=fixture({antigravity:true});
  for (const id of ['r1','r2']) {
    const response=await api.runAgent('gemini',payload(id));
    assert.equal(response.text,'public answer');
  }
  assert.equal(calls[0].args[1],'new-conversation');
  assert.equal(calls[0].args[2],'--model=chosen-version');
  assert.equal(calls[1].args[1],'send-message');
  assert.equal(calls[1].args[2],'test-gemini-thread');
  assert.equal(calls[1].args[3],'test only');
});

test('a late Antigravity reply cannot be consumed by the next call after Stop',async()=>{
  const options={antigravity:true,holdGemini:true,busy:true};
  const {api,calls}=fixture(options);
  const pending=new Map();
  const first=api.runAgent('gemini',payload('first'),pending);
  await tick();
  pending.get('first').cancel();
  assert.equal((await first).code,'cancelled');
  options.holdGemini=false;
  assert.equal((await api.runAgent('gemini',payload('blocked'))).code,'busy');
  assert.equal(calls.filter(c=>c.args?.[0]==='agentapi').length,1);
  options.busy=false;
  assert.equal((await api.runAgent('gemini',payload('again'))).text,'public answer');
  assert.equal(calls.filter(c=>c.args?.[0]==='agentapi').length,2);
});

test('API adapters pass the selected model and prompt and return public text only',async()=>{
  const {api,calls}=fixture();
  for (const [id,expected] of [['gemini','gemini response'],['claude','claude response'],['deepseek','body']]) {
    assert.equal((await api.runAgent(id,payload(id))).text,expected);
    const request=calls.at(-1);
    assert.ok(request.url.includes('chosen-version') || JSON.parse(request.args.body).model==='chosen-version');
    assert.ok(request.args.body.includes('test only'));
    assert.ok(request.args.signal);
  }
});

test('parallel API calls abort independently and release each pending entry',async()=>{
  const {api,calls}=fixture({hold:true});
  const pending=new Map();
  const first=api.runAgent('claude',payload('r1'),pending);
  const second=api.runAgent('deepseek',payload('r2'),pending);
  assert.equal((await api.runAgent('deepseek',payload('r2'),pending)).code,'duplicate');
  pending.get('r1').cancel();
  assert.equal((await first).code,'cancelled');
  assert.ok(!calls[1].args.signal.aborted);
  assert.equal(pending.size,1);
  pending.get('r2').cancel();
  assert.equal((await second).code,'cancelled');
  assert.equal(pending.size,0);
});

test('an API choice uses the selected API key and model even if an account is available',async()=>{
  const {api,calls}=fixture({antigravity:true});
  api.setKeyProvider(id=>'in-memory-'+id);
  const models=await api.checkProvider('codex','api-key');
  assert.deepEqual(Array.from(models.models,m=>m.id),['gpt-test']);
  const result=await api.runAgent('codex',{...payload('r'),access:'api-key',model:'gpt-6-example'});
  assert.equal(result.text,'Response');
  const request=calls.at(-1);
  assert.equal(request.url,'https://api.openai.com/v1/responses');
  assert.equal(request.args.headers.authorization,'Bearer in-memory-codex');
  assert.deepEqual(JSON.parse(request.args.body),{model:'gpt-6-example',input:'test only',store:false,reasoning:{effort:'high'}});
  assert.equal((await api.runAgent('gemini',{...payload('g'),access:'api-key'})).text,'gemini response');
  assert.equal(calls.at(-1).args.headers['x-goog-api-key'],'in-memory-gemini');
  assert.ok(!calls.some(c=>c.args?.[0]==='agentapi'));
  assert.equal((await api.runAgent('claude',{...payload('bad'),access:'account-session'})).code,'unsupported');
});
test('key checks use only the intended official catalog, never message generation or reflected error bodies', async()=>{
  const opts={};
  const {api,calls}=fixture(opts);
  for(const id of ['codex','gemini','claude','deepseek']) {
    const result=await api.validateKey(id,'demo-test-value');
    assert.equal(result.ok,true);
    assert.ok(!JSON.stringify(result).includes('demo-test-value'));
    const {url,args}=calls.at(-1);
    assert.match(url,/^https:\/\/(api\.openai\.com|generativelanguage\.googleapis\.com|api\.anthropic\.com|api\.deepseek\.com)\/.*models/);
    assert.equal(args.redirect,'error');
    assert.ok(!args.body);
  }
  opts.httpStatus=401;
  assert.equal((await api.validateKey('claude','test-key')).label,'API key rejected');
  opts.httpStatus=403;
  assert.equal((await api.checkProvider('claude','api-key')).label,'Model list access denied');
  opts.httpStatus=502;
  assert.equal((await api.validateKey('claude','test-key')).ok,false);
  assert.equal((await api.validateKey('__proto__','test-key')).ok,false);
  assert.equal((await api.validateKey('gemini','bad\nvalue')).ok,false);
  assert.equal(calls.length,7);
});
test('Antigravity model discovery exposes effort variants and resumes only the specific CLI conversation',async()=>{
  const agy=path.resolve('test-agy');
  const {api,calls}=fixture({agy,models:'gemini-test-high\tGemini Test (High)\ngemini-test-low\tGemini Test (Low)\nother-xyz\tOther'});
  const state=await api.checkProvider('gemini','account-session');
  assert.equal(state.source,'agy');
  assert.equal(state.models.length,1);
  assert.equal(state.models[0].variants.low,'gemini-test-low');
  for(const [index,roomId] of ['roomA','roomA','roomB'].entries()){
    const result=await api.runAgent('gemini',{...payload('call'+index,roomId),access:'account-session'});
    assert.equal(result.text,'ready');
    assert.equal(calls.at(-1).headless.conversation,index===1?'demo-id':undefined);
  }
});
