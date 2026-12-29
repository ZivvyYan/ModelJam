const {test} = require('node:test');
const assert = require('node:assert/strict');
const {codexQuota,deepSeekBalance,antigravityQuota} = require('../adapters/quota.cjs');
const now = 1790000000000;
const primary = {usedPercent:26, windowDurationMins:10080, resetsAt:1790100000};
const legacy = value => codexQuota({rateLimits:{primary:value}}, 'chosen', now);

test('Antigravity uses fractions remaining, filters the unrelated third-party pool and discards account metadata',()=>{
  const groups = [
    {buckets:[{id:'3p-weekly',window:'weekly',remaining_fraction:0.1}]},
    {buckets:[{id:'gemini-5h',window:'5h',remaining_fraction:0.83,reset_time:'2027-01-01T08:00:00Z'},
      {id:'gemini-weekly',window:'weekly',remaining_fraction:0.95},{id:'gemini-daily',remaining_fraction:null}]}
  ];
  const raw={conversation_id:'private',command:{name:'usage',data:{groups}}};
  const q=antigravityQuota(raw,'gemini-4-neon-high',now);
  assert.equal(q.source,'antigravity');
  assert.equal(q.remaining,83);
  assert.deepEqual(q.windows.map(w=>w.minutes),[300,10080]);
  assert.equal(q.windows[0].resetAt,Date.parse('2027-01-01T08:00:00Z'));
  assert.ok(!JSON.stringify(q).includes('private'));
  assert.equal(antigravityQuota(raw,'claude',now).kind,'unknown');
  groups[1].buckets[1].remaining_fraction=0;
  assert.equal(antigravityQuota(raw,'gemini-example',now).remaining,0);
  groups.pop();
  assert.equal(antigravityQuota(raw,'gemini-example',now).kind,'unknown');
});

test('Codex reports consumed quota. A weekly primary is not a five-hour allowance',()=>{
  assert.deepEqual(legacy(primary), {kind:'limits', scope:'account', remaining:74,
    windows:[{remaining:74,minutes:10080,resetAt:1790100000000}], checkedAt:now});
});
test('Show the limiting window, and keep all returned reset times in milliseconds',()=>{
  const short = {usedPercent:82,windowDurationMins:300,resetsAt:1790010000};
  const account = {primary,secondary:short};
  const snapshot = {rateLimits:{primary:{usedPercent:0}},rateLimitsByLimitId:{codex:account,'chosen':{primary:{usedPercent:2}}}};
  const limits = codexQuota(snapshot,'other',now);
  assert.equal(limits.remaining,18);
  assert.deepEqual(limits.windows.map(w=>w.resetAt),[1790100000000,1790010000000]);
  const specific = codexQuota(snapshot,'chosen',now);
  assert.equal(specific.remaining,98);
  assert.equal(specific.scope,'model');
  assert.equal(codexQuota(snapshot,'other',1790010000000).remaining,74);
  assert.equal(codexQuota(snapshot,'other',1790100000000).kind,'unknown');
});
test('Clamp out-of-range values. Zero used and zero left are both real results',()=>{
  for(const [usedPercent,expected] of [[0,100],[100,0],[110,0],[-5,100],[63.5,36.5]]) {
    assert.equal(legacy({usedPercent}).remaining,expected);
  }
});
test('Never present missing, malformed or unrelated limits as a full allowance',()=>{
  for(const value of [null,undefined,'',false,NaN,Infinity,'27']) assert.equal(legacy({usedPercent:value}).kind,'unknown');
  for(const data of [null, {}, {rateLimitsByLimitId:{review:{primary}}}, {rateLimits:{limitId:'review',primary}}]) {
    assert.equal(codexQuota(data,'chosen',now).kind,'unknown');
  }
  assert.equal(codexQuota({rateLimits:{primary:null,secondary:primary}},'chosen',now).remaining,74);
  assert.equal(legacy({usedPercent:15,resetsAt:null}).windows[0].resetAt,null);
});
test('Monetary balances retain currency and precision and ignore invalid entries',()=>{
  const data = {balance_infos:[
    {currency:'CNY',total_balance:'0.00025',granted_balance:'4'},
    {currency:'USD',total_balance:'-0.52'},
    {currency:'XYZ',total_balance:'40'}, {currency:'USD',total_balance:'<b>fake</b>'}
  ]};
  assert.deepEqual(deepSeekBalance(data,now),{kind:'balance',balances:[{currency:'CNY',amount:'0.00025'},{currency:'USD',amount:'-0.52'}],checkedAt:now});
  for(const value of [null,{}, {balance_infos:[]}, {is_available:true}]) assert.equal(deepSeekBalance(value,now).kind,'unknown');
});
