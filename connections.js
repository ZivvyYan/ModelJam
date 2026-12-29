// Provider probing is independent. A late discovery result must never change
// the access, selected model or quota of a newer connection.
function initConnections() {
  const host=window.relayDesktop;
  const native=Boolean(host?.checkProvider);
  const dialog=document.getElementById('connections-dialog');
  const $=selector=>dialog.querySelector(selector);
  const detail=$('#connection-detail');
  const feedback=$('#connection-message');
  const list=$('#connection-list');
  const providers=Object.keys(agents);
  const epoch={};
  const fallback=id=>['codex','gemini'].includes(id)?'account-session':'api-key';
  let selected,method,store={stored:{}},saving=false;
  const hasAccount=id=>fallback(id)==='account-session';
  const profile=agent=>({modelId:agent.modelId,model:agent.model,effort:agent.reasoningEffort,chosen:!!agent.modelTouched});
  function access(id,value) {
    const agent=agents[id];
    if (!hasAccount(id)) value='api-key';
    if (agent.authMode===value) return;
    agent.profiles ||= {};
    agent.profiles[agent.authMode]=profile(agent);
    const next=agent.profiles[value];
    agent.authMode=value;
    if (!native) return;
    agent.modelId=next?.modelId || '';
    agent.model=next?.model || '';
    agent.reasoningEffort=next?.effort || '';
    agent.modelTouched=Boolean(next?.chosen);
    agent.models=agent.modelId ? [{id:agent.modelId,label:agent.model||agent.modelId}] : [];
    quotas.clear(id);
  }

  function adoptModels(id,models) {
    const agent=agents[id];
    const rows=models.filter(row=>typeof row?.id==='string' && row.id && row.id!=='manual' && row.id.length<=256)
      .map(row=>({...row,label:row.label||row.id}));
    let matching=rows.find(row=>row.id===agent.modelId||Object.values(row.variants||{}).includes(agent.modelId));
    if (!matching && agent.modelTouched && agent.modelId) {
      matching={id:agent.modelId,label:agent.model||agent.modelId,custom:true};
      rows.unshift(matching);
    }
    let chosen=matching && agent.modelTouched ? matching : rows.find(row=>row.isDefault) || matching || rows[0];
    if (chosen) {
      agent.model=chosen.label;
      if (chosen.id!==agent.modelId && !agent.modelTouched) agent.reasoningEffort=chosen.defaultReasoningEffort || '';
      agent.modelId=chosen.id;
    }
    agent.models=[...rows,{id:'manual',label:'Custom model ID…'}];
  }
  function redraw() {
    renderParticipants();
    renderConnectionSummary();
    renderSelectedAgents();
    renderParticipantPicker();
    workflowEditor.updateMembers();
    const entry=document.querySelector('#starter-connect');
    if (entry) entry.hidden=!needsSetup();
    drawList();
  }
  function needsSetup() {
    return native && activeRoom().participants.every(id=>liveStatus(id)?.available===false) &&
      activeRoom().participants.every(id=>liveStatus(id)?.state!=='checking');
  }
  async function lookup(id,explicit=false) {
    if (!host?.discoverModels) return;
    const agent=agents[id];
    const request=epoch[id], mode=agent.authMode;
    try {
      const result=await host.discoverModels(id,mode);
      if (epoch[id]!==request || agent.authMode!==mode) return;
      if (!result?.ok || !result.models?.length) {
        if (explicit) showToast(result?.message||t('{name} returned no models',{name:agent.name}));
        return;
      }
      adoptModels(id,result.models);
      if (state.adapterStatus[id]?.state==='manual') Object.assign(state.adapterStatus[id],{available:true,state:'connected',label:'API connected'});
      redraw();
      saveAgentPreferences();
      if (explicit) showToast(t('{name} models updated',{name:agent.name}));
    } catch {if(explicit) showToast('Model discovery failed');}
  }
  async function check(id,requested,verified) {
    const agent=agents[id];
    const request=epoch[id]=(epoch[id]||0)+1;
    const accessValue=requested || (agent.authTouched?agent.authMode:undefined);
    state.adapterStatus[id]={available:false,state:'checking',label:'Checking…'};
    redraw();
    try {
      const result=verified || await host.checkProvider(id,accessValue);
      if (epoch[id]!==request) return;
      if (result.access) access(id,result.access);
      state.adapterStatus[id]=result;
      if (result.available) {
        if (result.models?.length) adoptModels(id,result.models);
        else if (id==='gemini' && result.source==='antigravity') {
          adoptModels(id,[{id:'pro',label:'Gemini Pro'},{id:'flash',label:'Gemini Flash'},{id:'flash_lite',label:'Gemini Flash Lite'}]);
          void lookup(id);
        } else if (id==='codex' && agent.authMode==='account-session') {
          adoptModels(id,[{id:'account-default',label:t('Account default')}]);
          void lookup(id);
        } else {
          adoptModels(id,[]);
          if(!agent.modelId) Object.assign(result,{available:false,state:'manual',label:'Set a model ID'}); else Object.assign(result,{state:'connected',label:'API connected'});
          if (result.source==='local-session') void lookup(id);
        }
      }
    } catch {
      if(epoch[id]===request) state.adapterStatus[id]={available:false,state:'unavailable',label:'Could not reach the provider'};
    } finally {
      if (epoch[id]===request) { redraw(); saveAgentPreferences(); }
    }
  }
  async function sync() {
    if (!native) {
      if (!host?.adapterHealth) return redraw();
      try {
        state.adapterStatus=await host.adapterHealth();
        for (const id of providers) if (liveStatus(id)?.models?.length) adoptModels(id,liveStatus(id).models);
        redraw();
      } catch {showToast('Could not read local adapter status');}
      return;
    }
    await Promise.all(providers.map(id=>check(id)));
  }
  function choose(id,value,verified) {
    const agent=agents[id];
    if (!agent) return;
    agent.authTouched=Boolean(value);
    access(id,value||fallback(id));
    saveAgentPreferences();
    if(native) return check(id,value,verified);
    redraw();
  }
  async function discover(id) {
    if(!host?.discoverModels) return showToast('Model discovery is available in the desktop app');
    showToast(t('Checking {name} models…',{name:agents[id].name}));
    if(native && liveStatus(id)?.available===false) await check(id,agents[id].authMode);
    return lookup(id,true);
  }
  function drawList() {
    if(!dialog.open) return;
    const count=providers.filter(id=>liveStatus(id)?.available).length;
    $('#connections-count').textContent=native?t('{count} of 4 connected',{count}):t('Use the desktop app to connect providers.');
    $('#detect-connections').disabled=!native||saving||providers.some(id=>liveStatus(id)?.state==='checking');
    list.innerHTML=providers.map(id=>{
      const agent=agents[id], status=liveStatus(id);
      const name=id==='codex' && agent.authMode==='api-key'?'OpenAI':agent.name;
      const label=status?.state==='checking'?'checking':status?.available?'Connected':status?.label||'needs setup';
      return `<button class="connection-choice" data-connect="${id}" aria-pressed="${selected===id}" ${!native||saving?'disabled':''}>
        ${miniAvatar(id)}<span>${esc(name)}</span><span class="connect-state">${esc(t(label))}</span>
        <span class="icon"><svg viewBox="0 0 24 24">${iconPaths.chevron}</svg></span>
      </button>`;
    }).join('');
  }
  function drawDetail() {
    detail.hidden=!selected;
    if (!selected) {detail.replaceChildren();return;}
    const id=selected;
    const stored=store.stored?.[id]||'none';
    const password=method==='api-key';
    const keyName=id==='codex'?'OpenAI':agents[id].name;
    const keyPage=id==='codex'?'openaiKey':id+'Key';
    const gateway=liveStatus(id)?.gateway;
    detail.innerHTML=`<div class="connect-title">
      <strong>${esc(agents[id].name)}</strong>
      ${hasAccount(id)?`<div class="connection-tabs">
        <button type="button" data-method="account-session" aria-pressed="${!password}">${t('Account')}</button>
        <button type="button" data-method="api-key" aria-pressed="${password}">API</button></div>`:'API'}
    </div>
    ${password?`<form id="key-form" autocomplete="off">
      ${gateway?`<p>${esc(t('Configured gateway is {host}. New keys entered here connect to Anthropic directly.',{host:gateway}))}</p>`:''}
      ${liveStatus(id)?.state==='manual' && agents[id].authMode==='api-key'?`<button type="button" data-enter-id class="secondary-button">${t('Set a model ID')}</button>`:''}
      <label for="connection-key">${t('{name} API key',{name:keyName})}</label>
      <input type="password" id="connection-key" class="text-input" spellcheck="false" maxlength="2048" required
        autocomplete="new-password" placeholder="${esc(t(stored==='none'?'Paste API key':'Enter a replacement key'))}">
      <label class="connection-remember"><input id="remember-key" type="checkbox" ${store.canSave?'checked':'disabled'}>
        ${t(store.canSave?'Encrypt and remember on this device':'Session only on this device')}</label>
      <div class="connect-buttons">
        <button type="button" class="help-link" data-help="${keyPage}">${t('Get an API key')}</button>
        ${stored!=='none'?`<button type="button" class="help-link" data-forget>${t('Remove key')}</button>`:''}
        <button type="submit" class="primary-button">${t('Connect')}</button>
      </div></form>`:
    `<p>${t(id==='codex'?'Sign in to Codex on this computer, then check the account.':'Open Antigravity and sign in. Leave it running while using this connection.')}</p>
      <div class="connect-buttons"><button type="button" class="help-link" data-help="${id}">${t('Get the app')}</button>
      <button type="button" data-check-account class="primary-button">${t('Use this account')}</button></div>`}`;
    if(password) $('#connection-key').focus({preventScroll:true});
    detail.scrollIntoView({block:'nearest'});
  }

  async function open(id) {
    selected=providers.includes(id)?id:null;
    method=agents[selected]?.authMode;
    feedback.textContent='';
    detail.hidden=true;
    detail.replaceChildren();
    dialog.showModal();
    drawList();
    if(native){
      try {store=await host.keyStatus();}
      catch {store={stored:{}};}
      if (dialog.open && selected) drawDetail();
    }
  }
  async function change(action) {
    if(saving||!selected) return;
    const id=selected;
    const field=$('#connection-key');
    const value=field?.value.trim() || '';
    if(action!=='remove' && action!=='account' && !/^[!-~]{4,2048}$/.test(value)) {
      feedback.textContent=t('Enter a valid API key.');return;
    }
    saving=true;
    drawList();
    feedback.textContent=t('Checking…');
    detail.querySelectorAll('button,input').forEach(node=>node.disabled=true);
    if (field) field.value='';
    try {
      let verified;
      if(action!=='account') {
        const result=await host.changeKey(id,action,value);
        if(!result?.ok) {feedback.textContent=t(result?.label||'Could not save the key on this device.');return;}
        if (action!=='remove' && Array.isArray(result.models)) verified={available:true,state:'connected',models:result.models,access:'api-key',source:'api-key',label:'API connected'};
        store=await host.keyStatus();
        quotas.clear(id);
      }
      await choose(id,action==='remove'?null:action==='account'?'account-session':'api-key',verified);
      const result=liveStatus(id);
      feedback.textContent=action==='remove'?t('Key removed'):t(result?.available?'Connected':result?.label||'needs setup');
      if(result?.available || action==='remove') selected=null;
    } catch {feedback.textContent=t('Could not reach the provider');}
    finally {saving=false;drawList();if(dialog.open)drawDetail();}
  }
  dialog.addEventListener('submit',event=>{
    event.preventDefault();
    if(event.target.id==='key-form') void change($('#remember-key').checked?'save':'session');
  });
  dialog.addEventListener('click',event=>{
    const el=event.target.closest('button');
    if(!el||saving) return;
    if(el.id==='detect-connections') {feedback.textContent='';void sync();return;}
    if(el.dataset.connect){
      selected=el.dataset.connect===selected?null:el.dataset.connect;
      method=agents[selected]?.authMode;
      feedback.textContent='';
      drawList();drawDetail();
    } else if(el.dataset.method) {
      method=el.dataset.method;
      feedback.textContent='';drawDetail();
    } else if(el.dataset.help) host.openExternal(el.dataset.help);
    else if(el.hasAttribute('data-enter-id')) manual(selected);
    else if(el.hasAttribute('data-forget')) {
      if(!el.dataset.confirm) {el.dataset.confirm='true';el.textContent=t('Confirm removal');}
      else void change('remove');
    } else if(el.hasAttribute('data-check-account')) void change('account');
  });
  dialog.addEventListener('close',()=>{
    if(!dialog.open) {selected=null;detail.replaceChildren();feedback.textContent='';}
  });
  const modelDialog=document.querySelector('#model-id-dialog');
  function manual(id) {
    const agent=agents[id];
    modelDialog.dataset.id=id;
    modelDialog.dataset.method=agent.authMode;
    modelDialog.querySelector('label').textContent=t('Enter the exact model ID available to {name}',{name:agent.name});
    modelDialog.querySelector('#model-id-warning').hidden=true;
    const input=modelDialog.querySelector('#custom-model');
    input.value=agent.modelId==='account-default'?'':agent.modelId;
    modelDialog.showModal();
    input.select();
  }
  function selectModel(id,row) {
    const agent=agents[id];
    if (!agent.models.some(item=>item.id===row.id)) agent.models.unshift(row);
    agent.modelId=row.id;
    agent.model=row.label;
    agent.modelTouched=true;
    if (!row.reasoningEfforts?.includes(agent.reasoningEffort))
      agent.reasoningEffort=row.defaultReasoningEffort||'';
    if (liveStatus(id)?.state==='manual') {
      Object.assign(state.adapterStatus[id],{available:true,state:'connected',label:'API connected'});
    }
    redraw();
    saveAgentPreferences();
    showToast(t('{name} switched to {model}',{name:agent.name,model:row.label}));
  }
  modelDialog.addEventListener('submit',event=>{
    event.preventDefault();
    const {id,method}=modelDialog.dataset;
    const value=modelDialog.querySelector('#custom-model').value.trim();
    if (!/^[a-z0-9][a-z0-9_./:+-]{0,255}$/i.test(value) || ['manual','discover','account-default'].includes(value) || value.includes('..')) {
      const warn=modelDialog.querySelector('#model-id-warning');
      warn.textContent=t('Enter a valid model ID.');
      warn.hidden=false;
      return;
    }
    modelDialog.close();
    if(agents[id].authMode===method) {
      selectModel(id,agents[id].models.find(item=>item.id===value)||{id:value,label:value,custom:true});
      if(dialog.open && liveStatus(id)?.available) {
        feedback.textContent=t('Connected');
        selected=null;drawList();drawDetail();
      }
    }
  });
  return {native,open,choose,sync,discover,needsSetup,hasAccount,selectModel,manual};
}
