// Measure the real, zoomed nodes. SVG coordinates follow the graph's own
// dimensions so branching and merging stay attached when the window changes.
function drawWorkflowEdges(graph) {
  if (!graph.clientWidth) return;
  const svg = graph.querySelector('svg.wf-links');
  const bounds = graph.getBoundingClientRect();
  const scale = bounds.width / graph.clientWidth;
  const rows = [...graph.querySelectorAll('.wf-stage')].map(row =>
    [...row.querySelectorAll('.wf-node, .wf-end')].map(node => {
      const b = node.getBoundingClientRect();
      return { x: (b.left-bounds.left+b.width/2)/scale, top:(b.top-bounds.top)/scale,
        bottom:(b.bottom-bounds.top)/scale };
    }));
  const paths = [];
  const arrow = (x,y) => `M${x-3.5} ${y-4}l3.5 4 3.5 -4`;
  for (let i=1;i<rows.length;i++) {
    const from = rows[i-1];
    const to = rows[i];
    const start = Math.max(...from.map(p=>p.bottom)) + 1;
    const end = Math.min(...to.map(p=>p.top)) - 4;
    const mid = (start+end)/2;
    if (from.length > 1 && to.length > 1) {
      const xs = [...from,...to].map(p=>p.x);
      paths.push(`M${Math.min(...xs)} ${mid}H${Math.max(...xs)}`);
      for (const p of from) paths.push(`M${p.x} ${p.bottom+1}V${mid}`);
      for (const q of to) paths.push(`M${q.x} ${mid}V${end}`);
    } else {
      // Rounded elbows align every branch with the centre of its destination.
      for (const p of from) for (const q of to) {
        const r = Math.sign(q.x-p.x) * Math.min(8,Math.abs(q.x-p.x)/2);
        const h = Math.abs(r);
        paths.push(`M${p.x} ${p.bottom+1}V${mid-h}Q${p.x} ${mid} ${p.x+r} ${mid}H${q.x-r}Q${q.x} ${mid} ${q.x} ${mid+h}V${end}`);
      }
    }
    for (const q of to) paths.push(arrow(q.x,end));
  }
  svg.setAttribute('viewBox',`0 0 ${graph.clientWidth} ${graph.clientHeight}`);
  svg.querySelector('path').setAttribute('d', paths.join(' '));
}

function drawWorkflowNodes(graph, stages, renderNode, approved = null) {
  graph.innerHTML = `<svg class="wf-links" aria-hidden="true" preserveAspectRatio="none"><path /></svg>` +
    stages.map((stage,i) => `<div class="wf-stage" role="group" aria-label="${t('Stage {number}',{number:i+1})}">
      ${stage.onRevision || stage.onConflict ? `<div class="wf-end ${approved===false ? 'wf-skipped' : approved ? 'wf-taken' : ''}">
        <span class="wf-branch-label">${t(stage.onConflict?'Agreement':'Approved')}</span>
        <span class="icon" aria-hidden="true"><svg viewBox="0 0 24 24">${iconPaths.check}</svg></span>${t(stage.onConflict?'Skip check':'Use draft')}</div>` : ''}
      ${stage.slots.map((slot,j)=>renderNode(slot,i,j,stage.onRevision?'Needs work':stage.onConflict?'Disputed':'')).join('')}
    </div>`).join('');
  drawWorkflowEdges(graph);
}

// The graph and editor share one draft. Only Apply writes to the room.
function initWorkflowEditor({ activeRoom, agents, available, persist, onApply, icons, escape }) {
  const dialog = document.getElementById('workflow-dialog');
  const $ = selector => dialog.querySelector(selector);
  const templates = $('#workflow-templates');
  const graph = $('#workflow-stages');
  const pane = $('#workflow-inspector');
  const viewport = $('.wf-viewport');
  const name = $('#workflow-name');
  const warning = $('#workflow-warning');
  const icon = id => `<span class="icon" aria-hidden="true"><svg viewBox="0 0 24 24">${icons[id]}</svg></span>`;
  const option = (value, label, active, disabled = false) =>
    `<option value="${escape(value)}" ${active === value ? 'selected' : ''} ${disabled ? 'disabled' : ''}>${escape(label)}</option>`;
  const label = (key, args) => escape(t(key, args));
  const roleDetails = slot => Workflow.roles[slot.role][I18n.locale === 'zh-CN' ? 2 : 1];
  let room, drafts, config, selected, dragSource;
  const people = () => room.participants.filter(available);
  const ready = id => room.participants.includes(id) && available(id);
  const stageIndex = () => config.stages.findIndex(stage => stage.slots.includes(selected));
  // While providers are being detected, update only untouched template assignments.
  // A restored workflow or explicit choice always belongs to the user.
  const automatic=new WeakSet();
  function makeTemplate(id) {
    const fresh=Workflow.create(id,people());
    automatic.add(fresh);
    return fresh;
  }

  function status() {
    const result = Workflow.plan(room,available,config);
    const { min, max } = Workflow.cost(config);
    $('#workflow-cost').textContent = t('{count} model calls per message', { count: min === max ? max : min + '–' + max });
    warning.hidden = !result.error;
    warning.textContent = t(result.error || '');
    $('#workflow-apply').disabled = Boolean(result.error);
    $('#workflow-export').disabled = Boolean(Workflow.plan({participants:Object.keys(agents)},()=>true,config).error);
    $('[data-workflow="add-stage"]').disabled = max >= Workflow.maxCalls;
    const check = Workflow.canCheck(config.stages);
    $('#workflow-gate-row').hidden = !check && !Workflow.canGate(config.stages);
    $('#workflow-gate-label').textContent = t(check?'Skip check on agreement':'Skip revision on approval');
    $('#workflow-gate').checked = check ? config.stages.at(-2).onConflict : config.stages.at(-1).onRevision;
    return !result.error;
  }

  new ResizeObserver(() => drawWorkflowEdges(graph)).observe(graph);

  function graphNode(slot,i,j,conditional) {
    const member = agents[slot.agent];
    const assigned = room.participants.includes(slot.agent) && member;
    const ok = ready(slot.agent);
    const role = Workflow.slotTitle(slot,t);
    const who = assigned ? member.name : t('Select a member');
    const text = t('Stage {number}', {number:i+1}) + ', ' + role + ', ' + who + (ok ? '' : ', ' + t('unavailable'));
    return `<button type="button" class="wf-node ${ok ? '' : 'wf-invalid'}" data-stage="${i}" data-slot="${j}"
      data-workflow="node" draggable="true" aria-pressed="${slot === selected}" aria-label="${escape(text)}">
      ${conditional ? `<span class="wf-branch-label">${t(conditional)}</span>` : ''}
      ${assigned ? miniAvatar(slot.agent) : icon('plus')}
      <span class="wf-node-copy"><strong>${escape(role)}</strong><span>${escape(who)}${!ok ? ' !' : ''}</span></span>
    </button>`;
  }
  function renderGraph() {
    drawWorkflowNodes(graph,config.stages,graphNode);
  }
  function orderButton(action,symbol,key,disabled) {
    return `<button type="button" class="wf-icon" data-workflow="${action}" title="${label(key)}" aria-label="${label(key)}"
      ${disabled ? 'disabled' : ''}>${icon(symbol)}</button>`;
  }
  function renderPane() {
    const i = stageIndex();
    const stage = config.stages[i];
    const slot = selected;
    const choices = Object.entries(Workflow.roles).map(([role,[key]]) =>
      option(role,t(key),slot.role)).join('');
    const memberOptions = [
      !room.participants.includes(slot.agent) ? option('',t('Select a member'),'',true) : '',
      ...room.participants.map(id => option(id,agents[id].name+(available(id)?'':' ('+t('unavailable')+')'),slot.agent,!available(id)))
    ].join('');
    const logo = room.participants.includes(slot.agent) ? miniAvatar(slot.agent) : '';
    const full = Workflow.cost(config).max >= Workflow.maxCalls;
    pane.innerHTML = `<div class="wf-pane-heading">
        <strong>${t('Stage {number}',{number:i+1})}</strong>
        <div class="wf-tools">
          ${orderButton('up','arrowUp','Move stage up',i===0)}
          ${orderButton('down','arrowUp','Move stage down',i===config.stages.length-1)}
          ${orderButton('remove','trash','Remove role',config.stages.length===1 && stage.slots.length===1)}
        </div>
      </div>
      <label>${t('Assigned to')}
        <span class="wf-member ${ready(slot.agent) ? '' : 'wf-invalid'}">${logo}
          <select data-slot-field="agent" aria-label="${label('Choose a member')}">${memberOptions}</select>
        </span>
      </label>
      <label>${t('Role')}<select data-slot-field="role">${choices}</select></label>
      ${slot.role==='custom' || slot.title ? `<label>${t('Role name')}<input data-slot-field="title" maxlength="32" value="${escape(slot.title)}"></label>` : ''}
      <label>${t('Role instructions')}
        <textarea data-slot-field="task" rows="4" maxlength="1000"
          placeholder="${label('Describe the expected work and output')}">${escape(slot.task || roleDetails(slot))}</textarea>
      </label>
      ${i >= 2 ? `<label>${t('Input for this stage')}<select data-slot-field="input">
        ${option('all',t('All earlier stages'),stage.input)}
        ${option('previous',t('Previous stage only'),stage.input)}
      </select></label>` : ''}
      <button type="button" class="wf-branch" data-workflow="parallel" ${full || stage.slots.length >= Workflow.maxParallel ? 'disabled' : ''}>
        ${icon('parallel')}${t('Add parallel role')}
      </button>`;
  }
  function render({focus=false, reveal=false} = {}) {
    if (stageIndex() < 0) selected = config.stages[0].slots[0];
    for (const stage of config.stages.slice(0,-1)) stage.onRevision = false;
    if (!Workflow.canGate(config.stages)) config.stages.at(-1).onRevision = false;
    const check = Workflow.canCheck(config.stages) ? config.stages.at(-2) : null;
    for (const stage of config.stages) if (stage !== check) stage.onConflict = false;
    const template = Workflow.templates[config.id];
    const original = template.steps;
    const matching = original.length === config.stages.length && config.stages.every((stage,i) =>
      stage.slots.length === original[i].length && stage.slots.every((slot,j) => slot.role === original[i][j][0]));
    $('#workflow-description').textContent = t(matching && (config.id !== 'review' || config.stages.at(-1).onRevision)
      && (config.id !== 'debate' || check?.onConflict)
      ? template.description : 'Roles in the same row work in parallel.');
    renderGraph();
    renderPane();
    status();
    const node = graph.querySelector('[aria-pressed=true]');
    if (reveal) node.scrollIntoView({block:'nearest',inline:'nearest'});
    if (focus) node.focus({preventScroll:true});
  }
  function select(id) {
    if (!Object.hasOwn(Workflow.templates,id)) return;
    const saved = room.workflows?.[id];
    const usable = saved?.id === id && !Workflow.plan({ ...room, participants:Object.keys(agents) }, () => true, saved).error;
    if (!drafts[id]) drafts[id] = usable ? structuredClone(saved) : makeTemplate(id);
    config = drafts[id];
    selected = config.stages[0].slots[0];
    name.value = config.name;
    name.placeholder = t(Workflow.templates[id].label);
    for (const tab of templates.querySelectorAll('[data-template]')) tab.setAttribute('aria-pressed',String(tab.dataset.template === id));
    render();
    viewport.scrollTop = pane.scrollTop = 0;
  }
  function open(template) {
    room = activeRoom();
    drafts = {};
    templates.innerHTML = Object.entries(Workflow.templates).map(([key,entry]) =>
      `<button type="button" data-template="${key}">${icon(entry.icon)}<span>${t(entry.label)}</span></button>`
    ).join('');
    select(template || Workflow.active(room)?.id || 'review');
    dialog.showModal();
    drawWorkflowEdges(graph);
    $('[data-template][aria-pressed="true"]').focus({preventScroll:true});
  }
  function nodeSlot(node) {
    return config.stages[node.dataset.stage].slots[node.dataset.slot];
  }
  function changeSelection(node) {
    selected = nodeSlot(node);
    for (const current of graph.querySelectorAll('.wf-node')) current.setAttribute('aria-pressed',String(current === node));
    renderPane();
    pane.scrollTop = 0;
  }
  // Dragging swaps only the people. The role instructions and dependency graph
  // remain in place. The member selector provides the keyboard equivalent.
  graph.addEventListener('dragstart',event => {
    const node = event.target.closest('.wf-node');
    if (!node) return;
    dragSource = nodeSlot(node);
    event.dataTransfer.setData('text/plain',agents[dragSource.agent]?.name || '');
    event.dataTransfer.effectAllowed = 'move';
  });
  graph.addEventListener('dragover',event => {
    if (!dragSource) return;
    const node = event.target.closest('.wf-node');
    if (node) { event.preventDefault(); node.classList.add('wf-target'); }
  });
  graph.addEventListener('dragleave',event => event.target.closest('.wf-node')?.classList.remove('wf-target'));
  graph.addEventListener('dragend',() => {
    dragSource = null;
    for (const node of graph.querySelectorAll('.wf-target')) node.classList.remove('wf-target');
  });
  graph.addEventListener('drop',event => {
    const node = event.target.closest('.wf-node');
    if (!node || !dragSource) return;
    event.preventDefault();
    selected = nodeSlot(node);
    automatic.delete(config);
    [selected.agent,dragSource.agent] = [dragSource.agent,selected.agent];
    dragSource = null;
    render({focus:true});
  });
  dialog.addEventListener('click',event => {
    const template = event.target.closest('[data-template]');
    if (template) { select(template.dataset.template); return; }
    const button = event.target.closest('[data-workflow]');
    if (!button || button.disabled) return;
    const action = button.dataset.workflow;
    if (action === 'cancel') { dialog.close(); return; }
    if (action === 'node') { changeSelection(button); return; }
    if (action === 'reset') {
      drafts[config.id] = makeTemplate(config.id);
      select(config.id);
      return;
    }
    const i = stageIndex();
    const stage = config.stages[i];
    automatic.delete(config);
    if (action === 'remove') {
      stage.slots.splice(stage.slots.indexOf(selected),1);
      if (!stage.slots.length) config.stages.splice(i,1);
      selected = config.stages[Math.min(i,config.stages.length-1)].slots[0];
    } else if (action === 'up' || action === 'down') {
      config.stages.splice(i,1);
      config.stages.splice(i+(action==='up' ? -1 : 1),0,stage);
    } else if (action === 'parallel' || action === 'add-stage') {
      if (Workflow.cost(config).max >= Workflow.maxCalls) return;
      const target = action === 'parallel' ? stage : {slots:[],input:'all',onRevision:false};
      if (target.slots.length >= Workflow.maxParallel) return;
      if (action === 'add-stage') config.stages.push(target);
      const member = people().find(id => !target.slots.some(slot=>slot.agent === id));
      const role = action === 'parallel'
        ? ['auditor','analyst','skeptic'].find(key => !target.slots.some(slot=>slot.role===key))
        : 'synthesis';
      selected = {role,agent:member || people()[0] || '',title:'',task:''};
      target.slots.push(selected);
    }
    render({focus:true,reveal:true});
    pane.scrollTop = 0;
  });
  dialog.addEventListener('input',event => {
    const input = event.target;
    if (input === name) { config.name = input.value.trim(); return; }
    const key = input.dataset.slotField;
    if (!['title','task'].includes(key)) return;
    selected[key] = input.value.trim();
    if (key === 'task' && selected.task === roleDetails(selected)) selected.task = '';
    if (key === 'title') renderGraph();
    status();
  });
  dialog.addEventListener('change',event => {
    const input = event.target;
    if (input.id === 'workflow-gate') {
      if (Workflow.canCheck(config.stages)) config.stages.at(-2).onConflict = input.checked;
      else config.stages.at(-1).onRevision = input.checked;
      render({reveal:true});
      return;
    }
    const key = input.dataset.slotField;
    if (!['agent','role','input'].includes(key)) return;
    if (key === 'input') config.stages[stageIndex()].input = input.value;
    else if (key === 'role') {
      selected.role = input.value;
      selected.title = selected.task = '';
    } else { selected.agent = input.value; automatic.delete(config); }
    render();
    const next = key === 'role' && selected.role === 'custom' ? 'title' : key;
    pane.querySelector('[data-slot-field='+next+']').focus({preventScroll:true});
  });
  const fileInput=$('#workflow-file');
  $('#workflow-import').addEventListener('click',()=>{
    fileInput.value='';
    fileInput.click();
  });
  fileInput.addEventListener('change',async()=>{
    const file=fileInput.files[0], current=drafts;
    if(!file || !dialog.open) return;
    try {
      if (file.size>65536) throw new Error();
      const imported=Workflow.parse(await file.text());
      if(!dialog.open || drafts!==current) return;
      drafts[imported.id]=imported;
      select(imported.id);
      if(warning.hidden) {
        warning.textContent=t('Imported. Review the roles before applying.');
        warning.hidden=false;
      }
    } catch {
      if (dialog.open && drafts===current) {
        warning.textContent=t('Choose a valid ModelJam workflow file.');
        warning.hidden=false;
      }
    } finally {fileInput.value='';}
  });
  $('#workflow-export').addEventListener('click',()=>{
    try {
      const title=Workflow.title(config,t);
      downloadLocal('ModelJam - '+title+'.json',Workflow.serialize(config),'application/json');
    } catch {
      warning.textContent=t('Check assignments');
      warning.hidden=false;
    }
  });
  $('#workflow-form').addEventListener('submit',event=>{
    event.preventDefault();
    if (!status() || room !== activeRoom()) return;
    const previous = {workflows:room.workflows,workflowId:room.workflowId,mode:room.mode};
    room.workflows = {...room.workflows,[config.id]:structuredClone(config)};
    room.workflowId = config.id;
    room.mode = 'workflow';
    if (!persist()) {
      Object.assign(room,previous);
      warning.textContent = t('Could not save changes. Check local storage and try again.');
      warning.hidden = false;
      return;
    }
    dialog.close();
    onApply();
  });
  dialog.addEventListener('close',() => {
    if (!dialog.open) drafts = config = selected = room = dragSource = null;
  });
  function updateMembers() {
    if (!dialog.open) return;
    for (const draft of Object.values(drafts)) {
      if (!automatic.has(draft)) continue;
      const fresh=Workflow.create(draft.id,people());
      draft.stages.forEach((stage,i)=>stage.slots.forEach((slot,j)=>{
        slot.agent=fresh.stages[i].slots[j].agent;
      }));
    }
    const select = pane.querySelector('[data-slot-field=agent]');
    if (!select) return;
    for (const option of select.options) {
      if (!option.value || !agents[option.value]) continue;
      option.disabled = !available(option.value);
      option.textContent = agents[option.value].name + (option.disabled ? ' (' + t('unavailable') + ')' : '');
    }
    if(automatic.has(config)) select.value=selected.agent;
    select.parentElement.classList.toggle('wf-invalid',!ready(select.value));
    renderGraph();
    status();
  }
  return {open,updateMembers};
}

// The transcript owns this graph, including its original name and membership.
// Selecting a node pins that output while the rest of the run continues.
function initWorkflowViewer() {
  const dialog = document.getElementById('workflow-run');
  const graph = dialog.querySelector('.wf-graph');
  const output = dialog.querySelector('#workflow-output');
  const status = dialog.querySelector('.wf-status');
  const stop = dialog.querySelector('[data-action="stop-run"]');
  let group, index, selected, pinned, slots;
  new ResizeObserver(() => drawWorkflowEdges(graph)).observe(graph);
  const nodeIndex = j => group.cards[j]?.nodeIndex ?? j;
  const cardIndex = pos => group.cards.findIndex((_,j)=>nodeIndex(j)===pos);
  function renderNode(slot,stage,_,conditional) {
    const pos = slots.indexOf(slot);
    const card = group.cards[cardIndex(pos)];
    const skipped = conditional && (group.approved || group.consensus);
    const state = card?.status || (skipped ? 'skipped' : group.finalized ? 'stopped' : 'waiting');
    const statusKey = {pending:'working',done:'done',stopped:'stopped',error:'failed',skipped:'Skipped',waiting:'Waiting'}[state];
    const role = Workflow.slotTitle(slot,t);
    const who = agents[slot.agent]?.name || t('Model');
    const caption = [t('Stage {number}', {number:stage+1}),role,who,t(statusKey)].join(t(', '));
    const badge = state === 'done' ? `<span class="icon"><svg viewBox="0 0 24 24">${iconPaths.check}</svg></span>`
      : state === 'error' ? '!' : state === 'pending' ? '…' : state === 'waiting' ? '' : '–';
    return `<button type="button" class="wf-node ${skipped ? 'wf-skipped' : ''}" data-output="${pos}" data-state="${state}"
      aria-pressed="${selected===pos}" aria-label="${esc(caption)}">
      ${conditional ? `<span class="wf-branch-label">${t(conditional)}</span>` : ''}
      ${agents[slot.agent] ? miniAvatar(slot.agent) : ''}
      <span class="wf-node-copy"><strong>${esc(role)}</strong><span>${esc(who)}</span></span>
      <span class="wf-status-mark" aria-hidden="true">${badge}</span>
    </button>`;
  }
  function renderOutput() {
    const slot = slots[selected];
    const j = cardIndex(selected);
    const card = group.cards[j];
    const i = group.stages.findIndex(stage => stage.slots.includes(slot));
    const verdictKey = {pass:'Review passed',revise:'Changes requested',none:'Agreement',verify:'Verification requested',unconfirmed:'No verdict'}[card?.verdict];
    const notes = [t('Stage {number}',{number:i+1})];
    if (j === group.resultIndex) notes.push(t('Final answer'));
    if (verdictKey && !card.verdictOnly) notes.push(t(verdictKey));
    const message = group.approved ? 'The draft passed review. No revision was needed.'
      : group.consensus && group.stages[i].onConflict ? 'Agreement, verification skipped'
      : group.finalized ? 'This role did not run.' : 'This stage is waiting for earlier results.';
    const inner = `<header class="wf-output-title"><h3>${esc(Workflow.slotTitle(slot,t))}</h3>
      <span>${esc(notes.join(t(', ')))}</span></header>
      ${card ? renderRunCard(group,index,j,true) : `<p>${esc(t(message))}</p>`}`;
    // Avoid destroying an in-progress selection or scrolling a pinned result.
    if (output.sourceMarkup !== inner) {
      output.innerHTML = inner;
      output.sourceMarkup = inner;
      output.scrollTop = 0;
    }
  }
  function refresh(updated) {
    if (!dialog.open || updated !== group) return;
    if (!pinned) {
      const failed = group.cards.findIndex(c=>c.status==='error');
      const pending = group.cards.findIndex(c=>c.status==='pending');
      selected = nodeIndex(group.resultIndex ?? (failed >= 0 ? failed : pending >= 0 ? pending : Math.max(0,group.cards.length-1)));
    }
    const focused = graph.contains(document.activeElement);
    const rejection = group.cards.some(card=>['verify','revise','unconfirmed'].includes(card.verdict) && card.status==='done');
    drawWorkflowNodes(graph, group.stages, renderNode, group.approved || group.consensus ? true : rejection ? false : null);
    const current = graph.querySelector('[aria-pressed=true]');
    if (focused) current?.focus({preventScroll:true});
    if (!pinned) current?.scrollIntoView({block:'nearest',inline:'nearest'});
    const summary = group.cards.some(card=>card.status==='pending') ? t('in progress') : workflowStatus(group);
    status.textContent = [summary, t('{count} model calls',{count:group.cards.length})].join(t(', '));
    stop.hidden = Boolean(group.finalized);
    renderOutput();
  }
  graph.addEventListener('click',event => {
    const node = event.target.closest('[data-output]');
    if (!node) return;
    pinned = true;
    selected = Number(node.dataset.output);
    for (const el of graph.querySelectorAll('[data-output]')) el.setAttribute('aria-pressed',String(el===node));
    renderOutput();
  });
  function open(active, position) {
    if (active?.mode !== 'workflow' || !active.stages?.length) return;
    group = active;
    slots = group.stages.flatMap(stage=>stage.slots);
    index = position;
    pinned = false;
    output.sourceMarkup = null;
    dialog.querySelector('h2').textContent = Workflow.title({id:group.workflowId,name:group.workflowName},t);
    dialog.showModal();
    refresh(group);
  }
  dialog.addEventListener('close',() => {
    if (dialog.open) return;
    group = slots = output.sourceMarkup = null;
    graph.replaceChildren();
    output.replaceChildren();
  });
  return {open,refresh};
}
