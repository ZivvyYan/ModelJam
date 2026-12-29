const { test } = require('node:test');
const assert = require('node:assert/strict');
const C = require('../collaboration.js');
const Discussion = require('../discussion.js');

test('API context is opt-in, limited to three turns and isolated by room, access and sender',async()=>{
  const room=makeRoom({mode:'mention'});
  for(let i=0;i<7;i++) {
    const cards=[
      {agent:'codex',access:i===6?'account-session':'api-key',text:'own-'+i,status:'done'},
      {agent:'gemini',access:'api-key',text:'other-'+i,status:'done'}
    ];
    room.messages.push({type:'message',author:'user',text:'ask-'+i},
      {type:'parallel',mode:i===4?'workflow':'parallel',cards});
  }
  const plan=C.plan(room,'@Codex question');
  const payloads=[];
  const ask=async access=>{
    const job=Discussion.create({room,question:'@Codex question',plan,runId:'new-turn',time:'08:00',
      models:{codex:{...models.codex,access}},available:()=>true,changed(){},cancel(){},
      invoke:async item=>{payloads.push(item.prompt);return {ok:true,text:'done'};}});
    await job.start();
    return payloads.at(-1);
  };
  assert.equal(await ask('api-key'),'@Codex question');
  room.apiContext=true;
  const text=await ask('api-key');
  assert.match(text,/ask-2.*own-2.*ask-3.*own-3.*ask-5.*own-5/);
  assert.doesNotMatch(text,/other-|own-(?:0|1|4|6)|ask-(?:0|1|4|6)/);
  assert.equal(await ask('account-session'),'@Codex question');
});

const makeRoom = overrides => C.prepareRoom({ id: 'test-room', mode: 'roundtable', messages: [], ...overrides });
const models = Object.fromEntries(Object.keys(C.names).map(id => [id, { id: id + '-selected', label: id + ' chosen', effort: 'high' }]));
function scenario({ room = makeRoom(), question = '@Codex 讨论方案', available = () => true, reply, changed = () => {} } = {}) {
  const calls = [];
  const cancelled = [];
  const plan = C.plan(room, question, available);
  assert.ifError(plan.error);
  const run = Discussion.create({
    room, plan, models, question, available, changed, runId: 'test-' + room.id, time: '10:31',
    cancel: id => cancelled.push(id),
    invoke: async payload => {
      calls.push(payload);
      const result = await reply?.(payload, calls.length);
      return typeof result === 'object' ? result : { ok: true, text: result || 'Done' };
    }
  });
  room.messages.push(run.group);
  return { run, room, calls, cancelled, recipients: () => calls.map(call => call.agentId) };
}

test('user mentions survive punctuation and distinguish code, quotes, usernames and email', () => {
  assert.deepEqual(C.mentions('先@cODeX，看下 @Gemini. @Claude! ＠DeepSeek：你好'), ['codex','gemini','claude','deepseek']);
  assert.deepEqual(C.mentions('a@codex.com @Gemini `@DeepSeek`\n> @Claude\n```py\n@Codex\n```\n    @DeepSeek\n\\@Claude'), ['gemini']);
  assert.deepEqual(C.mentions('@@Codex a@claude.io `@all`'), []);
  assert.deepEqual(C.plan(makeRoom({mode:'parallel'}), '@DeepSeek.').targets, ['deepseek']);
  assert.match(C.plan(makeRoom(), '@CodexTwo please').error, /not in/);
  assert.match(C.plan(makeRoom(), '@Codex @Unknown please').error, /not in/);
  assert.deepEqual(C.plan(makeRoom(), '@Gemini 你好 @Gemini').targets, ['gemini']);
});

test('room membership, previous mention, mode and settings are isolated and persist', () => {
  const room = makeRoom({participants: ['codex', 'gemini','gemini','bogus'], mode:'mention', lastMention:'gemini', maxCalls:5});
  const loaded = C.prepareRoom(JSON.parse(JSON.stringify(room)));
  assert.deepEqual(loaded.participants, ['codex','gemini']);
  assert.equal(loaded.maxCalls, 5);
  assert.deepEqual(C.plan(loaded,'continue').targets,['gemini']);
  assert.deepEqual(C.plan(loaded,'@all').targets,['codex','gemini']);
  assert.deepEqual(C.plan(loaded,'@Codex').targets,['codex']);
  assert.match(C.plan(loaded,'@DeepSeek hello').error,/not in/);
  loaded.participants.pop();
  assert.match(C.plan(loaded,'continue').error,/Mention/);
  assert.equal(makeRoom().lastMention,null);
  assert.equal(makeRoom({maxCalls:999}).maxCalls,3);
  assert.equal(makeRoom({maxCalls:0}).maxCalls,3);
  assert.match(C.plan(makeRoom({maxCalls:2}), '@Gemini @Codex @Claude').error, /limit/);
});

test('only the dedicated final address can hand off; suggested text is separate', () => {
  const parsed = C.parseReply('讨论结论\r\n@Gemini：你来复核？\r\n\r\n[[remember: 先复核再发布。]]');
  assert.deepEqual(parsed, { text:'讨论结论\n@Gemini：你来复核？', handoff:{ to:'gemini', question:'你来复核？' }, suggestion:'先复核再发布。' });
  assert.equal(C.parseReply('done\n[[remember: not wanted]]', false).suggestion, '');
  for (const answer of [
    'Ask @Codex to review', '@Gemini', '@all: hello', '@Claude: ask @DeepSeek too', '@Gemini: hello\nFurther notes.',
    '> @DeepSeek: look', '```js\n@Codex: test\n```', '~~~\n@Codex: test', '    @Codex: test', 'me@Gemini: hi'
  ]) assert.equal(C.parseReply(answer).handoff, null, answer);
  assert.equal(C.parseReply('```\n[[remember: example]]').suggestion, '');
});

test('one directed question can go to Gemini and back; only public text crosses providers', async () => {
  const room = makeRoom({memories:[
    {title:'Pref',copy:'APPROVED',enabled:true},
    {copy:'LOCAL_ONLY',enabled:false},
    {copy:'PRE_EXISTING',meta:'Pinned — 2h ago'}
  ], messages: [{type:'message', text:'EARLIER_ROOM_TEXT'}]});
  const {run,calls,recipients} = scenario({room, reply: (_,n) => [
    'First proposal\n@Gemini: Check the details?\n[[remember: CANDIDATE_ONLY]]',
    'Second response\n@Codex 回答一下？',
    'Final\n@Claude: continue?'
  ][n-1]});
  await run.start();
  assert.deepEqual(recipients(), ['codex','gemini','codex']);
  assert.equal(new Set(calls.map(c => c.runId)).size, 3);
  assert.equal(run.group.finalized,true);
  assert.equal(run.group.cards[0].suggestion,'CANDIDATE_ONLY');
  assert.doesNotMatch(run.group.cards[0].text,/remember/);
  assert.equal(room.memories.length,3);
  assert.match(calls[1].prompt,/First proposal/);
  assert.match(calls[1].prompt,/Check the details/);
  assert.match(calls[2].prompt,/Second response/);
  for (const call of calls) {
    assert.equal(call.model,call.agentId+'-selected');
    assert.equal(call.effort,'high');
    assert.equal(call.roomId,room.id);
    assert.match(call.prompt,/APPROVED/);
    assert.match(call.prompt,/讨论方案/);
    assert.doesNotMatch(call.prompt,/CANDIDATE_ONLY|LOCAL_ONLY|PRE_EXISTING|EARLIER_ROOM_TEXT/);
  }
  assert.doesNotMatch(JSON.stringify(run.group), /APPROVED/);
});

test('extra or overlong suggested notes cannot leak into the next public excerpt', async () => {
  const answer = 'Public\n[[remember: PRIVATE_1]]\n@Gemini: check?\n[[remember: PRIVATE_2' + 'x'.repeat(700) + ']]';
  const s = scenario({reply:(_,n)=>n===1?answer:'checked'});
  await s.run.start();
  assert.deepEqual(s.recipients(),['codex','gemini']);
  assert.equal(s.run.group.cards[0].suggestion,'PRIVATE_1');
  assert.doesNotMatch(s.calls[1].prompt,/PRIVATE_/);
  assert.doesNotMatch(s.run.group.cards[0].text,/PRIVATE_/);
});

test('self calls, repeated directed edges, removed and out-of-scope targets stop', async () => {
  for (const [line,participants] of [['@Codex: more?', ['codex','gemini']], ['@Gemini: more?', ['codex']], ['@all: more?', ['codex','gemini']]]) {
    const s=scenario({room:makeRoom({participants,maxCalls:8}),reply:()=>line});
    await s.run.start();
    assert.deepEqual(s.recipients(),['codex']);
  }
  const repeat=scenario({room:makeRoom({maxCalls:8}),reply:({agentId})=>agentId==='codex'?'@Gemini: go':'@Codex: go'});
  await repeat.run.start();
  assert.deepEqual(repeat.recipients(),['codex','gemini','codex']);
  const restricted=scenario({question:'@Codex @Gemini please',reply:()=>'@Claude: check'});
  await restricted.run.start();
  assert.deepEqual(restricted.recipients(),['codex','gemini']);
  assert.equal(restricted.run.group.blocked,'claude');
});

test('an open floor runs sequentially, skips offline members, honors cap and prefers handoffs', async () => {
  let active=0;
  const s=scenario({
    question:'Discuss', room:makeRoom({maxCalls:2}), available:id=>id!=='gemini',
    reply:async(_,n)=>{ assert.equal(++active,1); await Promise.resolve(); active--; return n===1?'@DeepSeek: check':'done'; }
  });
  await s.run.start();
  assert.deepEqual(s.recipients(),['codex','deepseek']);
  const t=scenario({question:'@all 讨论',available:id=>id!=='codex'});
  await t.run.start();
  assert.deepEqual(t.recipients(),['gemini','claude','deepseek']);
  assert.match(C.plan(makeRoom(),'@Claude go',()=>false).error,/unavailable/);
  assert.match(C.plan(makeRoom(),'Discuss',()=>false).error,/connected/);
});

test('a parallel call fans out once and mention-only does not route model text or save it', async () => {
  for (const mode of ['parallel','mention']) {
    const s=scenario({room:makeRoom({mode,lastMention:'gemini'}),question:'please help',reply:()=>'@DeepSeek: hey\n[[remember: x]]'});
    const promise=s.run.start();
    assert.equal(s.calls.length,mode==='parallel'?4:1);
    await promise;
    assert.deepEqual(s.recipients(),mode==='parallel'?Object.keys(C.names):['gemini']);
    assert.ok(s.calls.every(call=>call.prompt==='please help'));
    assert.ok(s.run.group.cards.every(card=>!card.suggestion));
  }
});

test('stop discards late answers, no automatic next turn, simultaneous rooms independent', async () => {
  let release;
  const slow=scenario({reply:()=>new Promise(resolve=>{release=resolve;})});
  const other=scenario({room:makeRoom({id:'second',mode:'mention'}),question:'@Claude hi'});
  const promise=slow.run.start();
  await other.run.start();
  slow.run.stop();
  release('@Gemini: secret?\n[[remember: secret]]');
  await promise;
  assert.deepEqual(slow.cancelled,[slow.calls[0].runId]);
  assert.equal(slow.run.group.cards[0].status,'stopped');
  assert.equal(slow.run.group.stopped,true);
  assert.doesNotMatch(JSON.stringify(slow.run.group), /secret/);
  assert.deepEqual(slow.recipients(),['codex']);
  assert.equal(other.run.group.cards[0].status,'done');
  assert.equal(other.calls[0].roomId,'second');
});

test('stop cancels every pending parallel request, each with a different id', async () => {
  const s=scenario({room:makeRoom({mode:'parallel'}),question:'fan out'});
  const pending=s.run.start();
  s.run.stop();
  s.run.stop();
  await pending;
  assert.equal(new Set(s.cancelled).size,4);
  assert.ok(s.run.group.cards.every(card=>card.status==='stopped'));
});

test('membership is checked again mid-turn and re-adding is not a reauthorization for this run', async () => {
  const s=scenario({reply:()=> 'message\n@Gemini: continue'});
  const pending=s.run.start();
  s.run.remove('gemini');
  await pending;
  assert.deepEqual(s.recipients(),['codex']);
  const t=scenario({reply:()=> 'message\n@Gemini: continue'});
  const active=t.run.start();
  t.run.remove('codex');
  await active;
  assert.deepEqual(t.recipients(),['codex']);
  assert.equal(t.run.group.cards[0].status,'stopped');
});

test('provider failures or an empty public answer end the discussion without proposals', async () => {
  for (const reply of [()=>({ok:false,message:'@Gemini: retry?'}),()=>{throw new Error('bad');},()=> '[[remember: private]]']) {
    const s=scenario({reply});
    await s.run.start();
    assert.equal(s.run.group.finalized,true);
    assert.equal(s.run.group.cards[0].status,'error');
    assert.equal(s.run.group.cards[0].suggestion,undefined);
    assert.equal(s.calls.length,1);
  }
});

test('memory opt-in, disabling, ordering, length budget and duplicate suggestions', async () => {
  const room=makeRoom({memories:[{copy:'old'},{copy:'recent',enabled:true},{copy:'important',pinned:true,enabled:true}]});
  assert.equal(room.memories[0].enabled,false);
  const args={ room, text:'hi' };
  assert.match(C.promptFor(args),/important.*recent/);
  assert.doesNotMatch(C.promptFor(args),/old/);
  assert.match(C.validateNotes([{copy:'a'.repeat(C.memoryBudget),enabled:true}]),/full/);
  assert.equal(C.validateNotes([{copy:'a'.repeat(C.memoryBudget),enabled:false}]),'');
  assert.match(C.validateNotes([{copy:'a  B'},{copy:'A b'}]),/already/);
  assert.equal(C.isNewSuggestion(room,' Recent '),false);
  assert.ok(room.memories.every(item=>item.id));
  const s=scenario({room,reply:(_,n)=>{
    room.useMemory=false;
    return n===1?'answer\n@Gemini: help?\n[[remember: independent check]]':'second\n[[remember: Independent   check]]';
  }});
  await s.run.start();
  assert.match(s.calls[0].prompt,/important/);
  assert.doesNotMatch(s.calls[1].prompt,/important|recent/);
  assert.equal(s.run.group.cards[1].suggestion,undefined);
  assert.equal(C.promptFor(args),'hi');
  room.suggestMemory=false;
  const disabled=scenario({room,reply:()=> 'done\n[[remember: hidden]]'});
  await disabled.run.start();
  assert.doesNotMatch(disabled.calls[0].prompt,/remember:/);
  assert.equal(disabled.run.group.cards[0].text,'done');
  assert.equal(disabled.run.group.cards[0].suggestion,undefined);
});

test('only two recent bounded public excerpts are inserted', () => {
  const prompt=C.promptFor({room:makeRoom(),round:true,text:'hello',turn:{id:'codex'},history:[
    {agent:'gemini',text:'EXPIRED'}, {agent:'claude',text:'head'+'x'.repeat(100000)+'tail'}, {agent:'deepseek',text:'last'}
  ]});
  assert.ok(prompt.length<4500);
  assert.doesNotMatch(prompt,/EXPIRED/);
  assert.match(prompt,/head.*tail.*last/);
});
