const test = require('node:test');
const assert = require('node:assert/strict');
const {setImmediate:tick} = require('node:timers/promises');
const Workflow = require('../workflow.js');
const Discussion = require('../discussion.js');
const Collaboration = require('../collaboration.js');

test('portable workflow files ignore arbitrary state and require valid assignments and bounded stages',()=>{
  const fs=require('node:fs'), path=require('node:path');
  const samples=path.join(__dirname,'..','examples');
  for(const name of fs.readdirSync(samples).filter(file=>file.endsWith('.json'))) {
    const source=fs.readFileSync(path.join(samples,name),'utf8');
    assert.equal(Workflow.serialize(Workflow.parse(source)),source);
  }
  const data=Workflow.create('custom',['codex','claude']);
  data.providerKey='SECRET';
  data.stages[0].slots[0].cache='PRIVATE';
  const text=Workflow.serialize(data);
  assert.doesNotMatch(text,/PRIVATE|SECRET/);
  const file=JSON.parse(text);
  file.workflow.stages[0].slots[0].agent='unknown';
  assert.throws(()=>Workflow.parse(JSON.stringify(file)));
  assert.throws(()=>Workflow.parse(' '.repeat(65537)));
  file.workflow.stages=Array(20).fill(file.workflow.stages.at(-1));
  assert.throws(()=>Workflow.parse(JSON.stringify(file)));
  assert.throws(()=>Workflow.parse('{"format":"script"}'));
});

function makeRoom(id='review', people=Object.keys(Collaboration.names)) {
  return Collaboration.prepareRoom({
    id:'studio', messages:[], participants:people.slice(), mode:'workflow',
    memories:[{copy:'LOCAL_ONLY'}, {copy:'SHARED_NOTE',enabled:true}],
    workflowId:id, workflows:{[id]:Workflow.create(id, people)}, lastMention:people.at(-1)
  });
}
const data = payload => JSON.parse(payload.prompt.split('\n\n').find(line=>line.startsWith('{"assignment"')));
const answer = text => ({ok:true,text});
function scenario(room, invoke, available=()=>true) {
  const calls=[],cancelled=[];
  const plan = Collaboration.plan(room,'Explain this',available);
  assert.equal(plan.error,undefined);
  const models = Object.fromEntries(plan.allowed.map(id => [id,{label:id+' label',id:id+'-v2',effort:'high'}]));
  const run = Discussion.create({
    room,question:'Explain this',plan,models,runId:'test',time:'12:03',available,
    invoke(payload) { calls.push(payload); return invoke(payload,calls.length-1); },
    cancel(key) {cancelled.push(key);},changed(){}
  });
  return {run, group:run.group, plan, calls, cancelled};
}

test('all workflow templates have valid, bounded execution graphs including single-member rooms',()=>{
  const counts = {review:[3,4],team:[4,4],debate:[4,5],evolve:[4,4],custom:[2,2]};
  for(const id of Object.keys(Workflow.templates)) {
    const room = makeRoom(id,['gemini']);
    const plan = Collaboration.plan(room,'普通消息');
    assert.deepEqual(plan.allowed,['gemini']);
    assert.deepEqual(Object.values(Workflow.cost(plan.workflow)),counts[id]);
    assert.equal(plan.lastMention,'gemini');
    assert.equal(plan.mode,'workflow');
    assert.ok(plan.limit<=Workflow.maxCalls);
    assert.ok(plan.workflow.stages.every(s=>s.slots.length<=Workflow.maxParallel));
    assert.equal(plan.workflow.stages.at(-1).slots.length,1);
    assert.notEqual(plan.workflow,room.workflows[id]);
    assert.ok(Collaboration.plan(room,'@gemini prevent an accidental broadcast').error);
  }
});

test('malformed templates, unconnected members and invalid graph shapes stop before any calls',()=>{
  const room = makeRoom();
  const config = room.workflows.review;
  const invalid = edit=>{
    const copy = structuredClone(config);
    edit(copy,copy.stages);
    assert.ok(Workflow.plan(room,()=>true,copy).error);
  };
  invalid(c=>c.name='x'.repeat(37));
  invalid(c=>c.id='__proto__');
  invalid(c=>c.stages=null);
  invalid((c,s)=>s[1].slots=[]);
  invalid((c,s)=>s[1].slots[0].agent='unknown');
  invalid((c,s)=>s[1].slots[0].task='x'.repeat(1001));
  invalid((c,s)=>s[1].slots[0].role='constructor');
  invalid((c,s)=>s[1].slots[0].role='custom');
  invalid((c,s)=>s[1].input='unfiltered');
  invalid((c,s)=>s[0].onRevision=true);
  invalid((c,s)=>s[2].slots[0].role='planner');
  invalid((c,s)=>s[3].slots.push(s[1].slots[0]));
  invalid((c,s)=>s[0].slots.push(...Array(3).fill(s[1].slots[0])));
  invalid((c,s)=>s.unshift(...Array(5).fill(s[0])));
  assert.ok(Workflow.plan(room,id=>id!=='claude').error);
  room.participants = ['codex'];
  assert.ok(Workflow.plan(room).error);
  delete room.workflows;
  assert.ok(Workflow.plan(room).error);
});

test('a passing standalone review returns the actual draft and spends no revision call',async()=>{
  const room = makeRoom();
  const {run,calls,group} = scenario(room,(_,i)=>answer(['Plan','An answer','[[review:pass]]'][i]));
  const config = room.workflows.review;
  config.name='A later change';
  config.stages[1].slots[0].agent='deepseek';
  await run.start();
  assert.deepEqual(calls.map(c=>c.agentId),['codex','gemini','claude']);
  assert.ok(group.finalized && group.approved);
  assert.equal(group.cards[group.resultIndex].text,'An answer');
  assert.equal(group.cards[2].verdict,'pass');
  assert.equal(group.cards[2].status,'done');
  assert.equal(group.stages[1].slots[0].agent,'gemini');
  assert.equal(group.workflowName,'');
  assert.doesNotMatch(JSON.stringify(group),/SHARED_NOTE|LOCAL_ONLY|review:pass/);
  assert.ok(calls.every(c=>c.model===c.agentId+'-v2' && c.effort==='high'));
  assert.ok(calls.every(c=>c.prompt.includes('SHARED_NOTE') && !c.prompt.includes('LOCAL_ONLY')));
  assert.deepEqual(data(calls[0]).nextRoles,['Author']);
  assert.deepEqual(data(calls[2]).publicResults.map(p=>p.text),['Plan','An answer']);
  assert.match(calls[2].prompt,/\[\[review:pass\]\]/);
  await run.start();
  assert.equal(calls.length,3);
});

test('a failing review starts exactly one revision, strips the directive and cannot invite members',async()=>{
  const room = makeRoom();
  const answers=['Plan @DeepSeek','Draft','Check a source\n[[review:revise]]','Improved answer'];
  const {run,calls,group} = scenario(room,(_,i)=>answer(answers[i]));
  await run.start();
  assert.equal(calls.length,4);
  assert.deepEqual(calls.map(c=>c.agentId),['codex','gemini','claude','gemini']);
  assert.deepEqual(group.cards.map(c=>c.role),['planner','writer','critic','editor']);
  assert.equal(group.cards[2].text,'Check a source');
  assert.equal(group.cards[2].verdict,'revise');
  assert.equal(group.cards[group.resultIndex].text,'Improved answer');
  assert.doesNotMatch(calls.at(-1).prompt,/review:revise/);
  assert.match(calls.at(-1).prompt,/Check a source/);
  assert.notEqual(calls[1].roomId,calls[3].roomId);
  assert.equal(group.approved,undefined);
});

test('only a final, unambiguous control line outside of code can skip revision',async()=>{
  for(const text of ['Looks fine','```\n[[review:pass]]','````js\n```\n[[review:pass]]',
    '    [[review:pass]]','[[review:pass]]\nmore','> [[review:pass]]',
    '[[review:revise]]\n[[review:pass]]','approval [[review:pass]]']) {
    assert.equal(Workflow.reviewResult(text).verdict,'unconfirmed');
  }
  assert.deepEqual(Workflow.reviewResult('Approved\r\n[[review:pass]]\n'),{text:'Approved',verdict:'pass'});
  const {run,group,calls} = scenario(makeRoom(),()=>answer('regular text'));
  await run.start();
  assert.equal(calls.length,4);
  assert.equal(group.cards[2].verdict,'unconfirmed');
  assert.equal(group.resultIndex,3);
});

test('parallel workers cannot see one another before the join, even with one provider',async()=>{
  const waiting=[];
  const room=makeRoom('team',['codex']);
  const {run,group,calls}=scenario(room,(_,i)=>{
    if(i===1 || i===2) return new Promise(resolve=>waiting.push(resolve));
    return answer(i===0?'Scope':'Synthesis');
  });
  const complete=run.start();
  await tick();
  assert.equal(calls.length,3);
  assert.deepEqual(data(calls[0]).nextRoles,['Analyst','Evidence checker']);
  for (const call of calls.slice(1)) assert.deepEqual(data(call).publicResults.map(r=>r.text),['Scope']);
  waiting[1](answer('Second'));
  await tick();
  assert.equal(calls.length,3);
  waiting[0](answer('First'));
  await complete;
  assert.equal(calls.length,4);
  assert.equal(new Set(calls.map(c=>c.roomId)).size,4);
  assert.equal(new Set(calls.map(c=>c.runId)).size,4);
  assert.deepEqual(data(calls[3]).publicResults.map(r=>r.text),['Scope','First','Second']);
  assert.equal(group.cards[group.resultIndex].text,'Synthesis');
});

test('the dispute verifier receives disputed claims only, and the last role gets both viewpoints',async()=>{
  const room=makeRoom('debate');
  const {run,group,calls}=scenario(room,(_,i)=>answer(['Proposal','Objection','Conflicts','Evidence','Consensus'][i]));
  room.useMemory=false;
  await run.start();
  assert.deepEqual(data(calls[3]).publicResults.map(r=>r.text),['Conflicts']);
  assert.deepEqual(data(calls[4]).publicResults.map(r=>r.text),['Proposal','Objection','Conflicts','Evidence']);
  assert.ok(calls.every(c=>!c.prompt.includes('SHARED_NOTE')));
  assert.equal(group.cards[group.resultIndex].text,'Consensus');
});

test('the judge sees candidate text without author, role or model labels',async()=>{
  const {run,calls}=scenario(makeRoom('evolve'),(_,i)=>answer('candidate '+i));
  await run.start();
  const compare=data(calls[2]);
  assert.deepEqual(compare.publicResults,[{candidate:1,text:'candidate 0'},{candidate:2,text:'candidate 1'}]);
  assert.equal(compare.assignment.role,'Judge');
  assert.doesNotMatch(calls[2].prompt,/Codex|Gemini|Pragmatist|Explorer/);
});

test('custom duties are delivered to the assigned member and previous results stay bounded',async()=>{
  const room=makeRoom('custom');
  const slot=room.workflows.custom.stages[0].slots[0];
  Object.assign(slot,{role:'custom',title:'负责人',task:'整理需求并列出限制。'});
  const {run,group,calls}=scenario(room,(_,i)=>answer(i===0?'start'+'a'.repeat(26000)+'end':'complete'));
  await run.start();
  assert.deepEqual(data(calls[0]).assignment,{role:slot.title,instruction:slot.task});
  assert.equal(group.cards[0].title,'负责人');
  assert.equal(group.stages[0].slots[0].task,undefined);
  const delivered=data(calls[1]).publicResults[0].text;
  assert.ok(delivered.length < 5600 && delivered.startsWith('start') && delivered.endsWith('end'));
});

test('an error stops downstream roles, retains successful peer answers and leaves no fabricated result',async()=>{
  const {run,calls,group}=scenario(makeRoom('team'),(_,i)=>i===1 ? {ok:false,message:'Unavailable'} : answer('OK'));
  await run.start();
  assert.equal(calls.length,3);
  assert.deepEqual(group.cards.map(c=>c.status),['done','error','done']);
  assert.equal(group.resultIndex,undefined);
  assert.equal(group.finalized,true);
});

test('losing a connection before a stage stops the entire stage',async()=>{
  let online=true;
  const {run,calls,group}=scenario(makeRoom('team'),()=>{online=false;return answer('OK');},id=>id!=='claude'||online);
  await run.start();
  assert.equal(calls.length,1);
  assert.equal(group.blocked,'claude');
  assert.equal(group.resultIndex,undefined);
});

test('stop and removal cancel both pending workers, ignore late replies and do not run the join',async()=>{
  for(const reason of ['stop','remove']) {
    const waiting=[];
    const {run,group,calls,cancelled}=scenario(makeRoom('team'),(_,i)=>i===0?answer('Plan'):new Promise(r=>waiting.push(r)));
    const complete=run.start();
    await tick();
    if(reason==='stop') run.stop(); else run.remove('gemini');
    await tick();
    assert.deepEqual(cancelled,calls.slice(1).map(payload=>payload.runId));
    assert.ok(group.stopped && group.finalized);
    waiting.forEach(resolve=>resolve(answer('This must not appear')));
    await complete;
    assert.equal(calls.length,3);
    assert.deepEqual(group.cards.map(c=>c.status),['done','stopped','stopped']);
    assert.doesNotMatch(JSON.stringify(group),/This must not appear/);
    assert.equal(group.resultIndex,undefined);
  }
});
