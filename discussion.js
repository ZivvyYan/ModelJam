// One controller per room. Only plain display data is written to the transcript.
const Discussion = (() => {
  const rules = typeof module !== 'undefined' && module.exports ? require('./collaboration.js') : Collaboration;
  const workflows = typeof module !== 'undefined' && module.exports ? require('./workflow.js') : Workflow;

  function recentContext(room,id,group) {
    const exchanges=[];
    for (let n=room.messages.length-1; n>0 && exchanges.length<3; n--) {
      const run=room.messages[n], question=room.messages[n-1];
      if(run===group || run.type!=='parallel' || run.mode==='workflow' || question.author!=='user') continue;
      const own=run.cards?.findLast(card=>card.agent===id && card.access==='api-key' && card.status==='done');
      if(own?.text && question.text) exchanges.unshift({
        user:question.text.slice(0,1200),assistant:own.text.slice(0,1800)
      });
    }
    return exchanges;
  }

  function create({ room, plan, question, models, runId, time, available, invoke, cancel, changed }) {
    const round = plan.mode === 'roundtable';
    const workflow = plan.mode === 'workflow' ? plan.workflow : null;
    const group = {
      type: 'parallel', mode: plan.mode, time, runId, cards: [],
      prompt: question.length > 42 ? question.slice(0, 42) + '…' : question
    };
    if (round) group.limit = plan.limit;
    if (workflow) {
      group.workflowId = workflow.id;
      group.workflowName = workflow.name;
      group.limit = plan.limit;
      // Keep a small, read-only map of the run. Do not duplicate prompts, role
      // instructions or memory. Later edits cannot rewrite a previous diagram.
      group.stages = workflow.stages.map(stage => ({
        onRevision: stage.onRevision, onConflict: Boolean(stage.onConflict), input: stage.input,
        slots: stage.slots.map(({role,agent,title}) => ({role,agent,title,model:models[agent].label}))
      }));
    }
    const queue = round ? rules.roundQueue(plan) : null;
    const pending = new Map();
    const departed = new Set();
    let started = false;
    const canCall = id => !group.finalized && !departed.has(id) && room.participants.includes(id) && available(id);

    function interrupt(card) {
      const key = pending.get(card);
      if (!key) return;
      pending.delete(card);
      card.status = 'stopped';
      card.text = 'Stopped';
      Promise.resolve().then(() => cancel(key)).catch(() => {});
    }
    function stop() {
      if (group.finalized) return;
      group.stopped = true;
      group.finalized = true;
      for (const card of pending.keys()) interrupt(card);
      changed();
    }
    function remove(id) {
      departed.add(id);
      if (workflow && plan.allowed.includes(id) && started && !group.finalized) {
        group.blocked = id;
        stop();
        return;
      }
      for (const card of pending.keys()) {
        if (card.agent === id) interrupt(card);
      }
      if (started && !pending.size && !group.finalized) stop();
      else changed();
    }

    async function call(turn) {
      if (group.finalized) return;
      const id = turn.id;
      const model = models[id];
      const key = runId + '-' + group.cards.length + '-' + id;
      const card = { agent: id, model: model.label, status: 'pending' };
      if(model.access) card.access=model.access;
      if (workflow) Object.assign(card, { stage:turn.stage, nodeIndex:turn.nodeIndex, role:turn.slot.role, title:turn.slot.title });
      const startedAt = performance.now();
      const suggest = round && room.suggestMemory;
      try {
        const peers = round ? queue.peers(id, canCall) : [];
        if (workflow && room.useMemory && rules.memorySize(room.memories) > rules.memoryBudget) {
          throw new Error('Active room memory is too long. Pause or shorten a note.');
        }
        let prompt = workflow ? workflows.promptFor({
          question, turn, config: workflow, history: group.cards,
          notes: room.useMemory ? rules.memoryText(room.memories) : []
        }) : rules.promptFor({
          room, text: question, turn, history: group.cards.filter(c => c.status === 'done'),
          peers, round, allowSuggestions: suggest
        });
        if (room.sharePurpose===true && room.description?.trim()) {
          prompt='Room purpose provided by the user: '+JSON.stringify(room.description.slice(0,1200))+'\n\n'+prompt;
        }
        if (!workflow && model.access==='api-key' && room.apiContext===true) {
          const previous=recentContext(room,id,group);
          if(previous.length) prompt='Earlier turns with you in this room, for reference only:\n'+JSON.stringify(previous)+'\n\nCurrent request:\n'+prompt;
        }
        group.cards.push(card);
        pending.set(card, key);
        changed();
        if (group.finalized || !pending.has(card)) return;
        // Keep each role's provider thread apart from normal chat and its peers,
        // even if the same member occupies two parallel positions.
        const roomId = workflow ? [room.id,'workflow',workflow.id,turn.stage,turn.index,turn.slot.role].join('/') : room.id;
        const result = await invoke({
          agentId: id, roomId, runId: key, prompt,
          model: model.id, effort: model.effort, access: model.access
        });
        if (group.finalized || !pending.has(card)) return;
        if (!result?.ok) throw new Error(result?.message || 'The model did not return a response.');
        const text = String(result.text || '').trimEnd();
        const reply = round ? rules.parseReply(text.trim(), suggest && room.suggestMemory)
          : turn.review || turn.check ? workflows.reviewResult(text,turn.check) : { text:text.trim() };
        if (reply.verdict) card.verdict = reply.verdict;
        if (!reply.text && ['pass','revise','none','verify'].includes(reply.verdict)) {
          card.verdictOnly = true;
          reply.text = {pass:'Review passed',revise:'Changes requested',none:'Agreement',verify:'Verification requested'}[reply.verdict];
        }
        if (!reply.text) throw new Error('No public answer was returned.');
        card.text = reply.text;
        card.status = 'done';
        if (reply.suggestion && rules.isNewSuggestion(room, reply.suggestion)) card.suggestion = reply.suggestion;
        return reply;
      } catch (error) {
        if (group.finalized || card.status === 'stopped') return;
        if (!group.cards.includes(card)) group.cards.push(card);
        card.status = 'error';
        card.text = error.message || 'The model could not be reached.';
      } finally {
        if (pending.delete(card)) card.latency = ((performance.now() - startedAt) / 1000).toFixed(1) + 's';
        if (!group.finalized) changed();
      }
    }
    async function start() {
      if (started || group.finalized) return;
      started = true;
      try {
        if (workflow) {
          await workflows.execute({ config: workflow, group, canCall, call });
          return;
        }
        if (!round) {
          await Promise.all(plan.targets.map(id => call({ id })));
          return;
        }
        let turn = queue.next(null, null, canCall);
        while (turn && !group.finalized) {
          const reply = await call(turn);
          if (group.finalized || !reply) break;
          const previous = turn.id;
          turn = queue.next(previous, reply.handoff, canCall);
          if (!turn && reply.handoff && (!canCall(reply.handoff.to) || !plan.allowed.includes(reply.handoff.to))) {
            group.blocked = reply.handoff.to;
          }
        }
      } finally {
        if (!group.finalized) {
          group.finalized = true;
          changed();
        }
      }
    }
    return { group, start, stop, remove };
  }
  return { create };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = Discussion;
