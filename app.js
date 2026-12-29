const iconPaths = {
  trash: '<path d="M4 6h16M9 6V4h6v2M6 6l1 14h10l1-14M10 10v6M14 10v6"/>',
  flow: '<rect x="9" y="3" width="6" height="5" rx="1.5"/><rect x="2.5" y="16" width="6" height="5" rx="1.5"/><rect x="15.5" y="16" width="6" height="5" rx="1.5"/><path d="M12 8v4m-6.5 4v-4h13v4"/>',
  pencil: '<path d="M14.6 5.4l4 4M4 20l4.6-1L20 7.6a2.8 2.8 0 0 0-4-4L4.9 14.9 4 20Z"/>',
  parallel: '<path d="M5 5v14m0-7h6a4 4 0 0 0 4-4V6m0 12v-2a4 4 0 0 0-4-4M12 7l3-3 3 3m-6 10 3 3 3-3"/>',
  bookmark: '<path d="M6 4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v17l-6-4-6 4z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  dots: '<circle cx="5" cy="12" r="1" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1" fill="currentColor" stroke="none"/><circle cx="19" cy="12" r="1" fill="currentColor" stroke="none"/>',
  spark: '<path d="m12 3 1.2 5.7L19 10l-5.8 1.3L12 17l-1.2-5.7L5 10l5.8-1.3L12 3Z"/><path d="m19 16 .5 2.5L22 19l-2.5.5L19 22l-.5-2.5L16 19l2.5-.5L19 16Z"/>',
  settings: '<path d="M4 6h7M15 6h5M4 12h3M11 12h9M4 18h9M17 18h3"/><circle cx="13" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="15" cy="18" r="2"/>',
  chevron: '<path d="m8 10 4 4 4-4"/>',
  layers: '<path d="m12 3 8 4-8 4-8-4 8-4Z"/><path d="m4 12 8 4 8-4M4 17l8 4 8-4"/>',
  search: '<circle cx="10.8" cy="10.8" r="6.6"/><path d="m16 16 4.5 4.5"/>',
  sliders: '<path d="M4 6h7M15 6h5M4 12h3M11 12h9M4 18h9M17 18h3"/><circle cx="13" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="15" cy="18" r="2"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
  panelRight: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M15 4v16"/>',
  paperclip: '<path d="m20.5 11.5-8.2 8.2a5 5 0 0 1-7.1-7.1l8.4-8.4a3.5 3.5 0 0 1 5 5l-8.4 8.4a2 2 0 1 1-2.8-2.8l7.9-7.9"/>',
  at: '<circle cx="12" cy="12" r="8"/><path d="M16 9v5.2a2.8 2.8 0 0 0 5.5.8M16 9v5a4 4 0 1 1-1.6-3.2"/>',
  wave: '<path d="M4 12c1.3-4.4 2.7-4.4 4 0s2.7 4.4 4 0 2.7-4.4 4 0 2.7 4.4 4 0"/>',
  arrowUp: '<path d="M12 19V5M6.5 10.5 12 5l5.5 5.5"/>',
  arrowRight: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  shield: '<path d="M12 3 20 6v5.5c0 4.6-3.3 8-8 9.5-4.7-1.5-8-4.9-8-9.5V6l8-3Z"/><path d="m9 12 2 2 4-4"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  plug: '<path d="M9 7V3M15 7V3M7 7h10v4a5 5 0 0 1-10 0V7ZM12 16v5"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  reply: '<path d="M9 15 4 10l5-5"/><path d="M4 10h10a6 6 0 0 1 6 6v1"/>',
  copy: '<rect x="8" y="8" width="11" height="11" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
  bolt: '<path d="m13 2-8 11h6l-1 9 8-12h-6l1-8Z"/>',
  message: '<path d="M20 11.5a7.5 7.5 0 0 1-8 7.5 8.5 8.5 0 0 1-4-.9L4 20l1.5-3.3A7.5 7.5 0 1 1 20 11.5Z"/>',
  folder: '<path d="M3 7.5A2.5 2.5 0 0 1 5.5 5H10l2 2h6.5A2.5 2.5 0 0 1 21 9.5v7A2.5 2.5 0 0 1 18.5 19h-13A2.5 2.5 0 0 1 3 16.5v-9Z"/>'
};

const agentAssets = {
  codex: 'assets/brands/codex.svg',
  gemini: 'assets/brands/gemini.svg',
  claude: 'assets/brands/claude.svg',
  deepseek: 'assets/brands/deepseek.svg'
};

// The desktop provider is the source of model IDs and supported reasoning levels.
const agents = Object.fromEntries([
  ['codex','Codex','OpenAI','account-session'],
  ['gemini','Gemini','Google','account-session'],
  ['claude','Claude','Anthropic','api-key'],
  ['deepseek','DeepSeek','DeepSeek','api-key']
].map(([id,name,provider,authMode])=>[id,{
  id, name, provider, authMode, color:id,
  models:[], model:'', modelId:'', reasoningEffort:'', profiles:{}
}]));

const userProfile = { name: 'You', avatarData: '' };
let profileDraftAvatarData = '';
function loadUserProfile() {
  try {
    const saved = JSON.parse(localStorage.getItem('conflux-user-profile-v1') || '{}');
    if (typeof saved.name === 'string' && saved.name.trim()) userProfile.name = saved.name.trim();
    if (typeof saved.avatarData === 'string') userProfile.avatarData = saved.avatarData;
  } catch (_) {}
}
function saveUserProfile() {
  try { localStorage.setItem('conflux-user-profile-v1', JSON.stringify(userProfile)); } catch (_) {}
}
function userAvatarMarkup(size = 'message') {
  const src = userProfile.avatarData || 'assets/modeljam-mark.svg';
  return `<span class="avatar user modeljam-user-avatar ${size}"><img src="${esc(src)}" alt="" aria-hidden="true"></span>`;
}
function profileName() { return userProfile.name === 'You' ? t('You') : userProfile.name; }
function renderUserProfile() {
  const footerAvatar = document.querySelector('.user-button .user-avatar');
  if (footerAvatar) footerAvatar.innerHTML = `<img src="${esc(userProfile.avatarData || 'assets/modeljam-mark.svg')}" alt="" aria-hidden="true">`;
  const footerName = document.querySelector('.user-button .user-name');
  if (footerName) footerName.textContent = profileName();
}

function loadAgentPreferences() {
  try {
    const saved = JSON.parse(localStorage.getItem('relay-agent-preferences-v1') || '{}');
    Object.entries(saved).forEach(([id, preference]) => {
      if (!Object.hasOwn(agents,id) || !preference || typeof preference!=='object') return;
      const agent=agents[id];
      if (typeof preference.modelId==='string' && preference.modelId && preference.modelId!=='manual') {
        agent.modelId=preference.modelId;
        agent.model=String(preference.model||agent.modelId);
        agent.modelTouched=preference.modelTouched??true;
        agent.models=[{id:agent.modelId,label:agent.model}];
        agent.reasoningEffort=String(preference.reasoningEffort||'');
      }
      if (preference.authMode==='api-key' || (connections.hasAccount(id) && preference.authMode==='account-session')) {
        agent.authMode=preference.authMode;
        agent.authTouched=preference.authTouched??true;
      }
      if (preference.profiles && typeof preference.profiles==='object') agent.profiles=preference.profiles;
    });
  } catch (_) {}
}
function saveAgentPreferences() {
  try {
    const saved = Object.fromEntries(Object.entries(agents).map(([id, agent]) => [id, {
      modelId:agent.modelId, model:agent.model, reasoningEffort:agent.reasoningEffort,
      authMode:agent.authMode, modelTouched:!!agent.modelTouched, authTouched:!!agent.authTouched,
      profiles:agent.profiles
    }]));
    localStorage.setItem('relay-agent-preferences-v1', JSON.stringify(saved));
  } catch (_) {}
}
function reasoningOptions(agent) {
  const selectedModel = agent.models.find(model => model.id === agent.modelId);
  const levels = selectedModel?.reasoningEfforts;
  if (!levels?.length) return `<option value="">${t('Provider default')}</option>`;
  const labels = { none: 'None', minimal: 'Minimal', low: 'Low', medium: 'Medium', high: 'High', xhigh: 'Very high', max: 'Max', ultra: 'Ultra', persistent: 'Persistent', fast: 'Fast', balanced: 'Balanced', deep: 'Deep' };
  if (!levels.includes(agent.reasoningEffort)) agent.reasoningEffort = levels.includes('medium') ? 'medium' : levels[0];
  return levels.map(level => `<option value="${esc(level)}" ${level === agent.reasoningEffort ? 'selected' : ''}>${esc(labels[level] ? t(labels[level]) : level)}</option>`).join('');
}

function starterMarkup(room) {
  const seed = Starters.entry(room);
  const headline = seed ? t(seed.headline) : t('What would you like to work on?');
  const action = seed ? `<button class="starter-prompt" data-action="use-prompt" type="button">
    <span>${esc(t(seed.question))}</span><span class="icon" aria-hidden="true"><svg viewBox="0 0 24 24">${iconPaths.arrowRight}</svg></span>
  </button>` : '';
  return `<section class="starter-view">
    <div class="starter-members">${room.participants.map(id=>miniAvatar(id)).join('')}</div>
    <h2>${esc(headline)}</h2>${action}
    <button class="starter-plan" type="button" data-action="starter-workflow"><span class="icon" aria-hidden="true"><svg viewBox="0 0 24 24">${iconPaths.flow}</svg></span>${t(seed ? Workflow.templates[seed.template].label : 'Custom workflows')}</button>
    <button id="starter-connect" class="secondary-button" type="button" data-action="manage-adapters" ${connections.needsSetup()?'':'hidden'}>${t('Connect models')}</button>
  </section>`;
}

let roomStoreReadError = false;
const state = { rooms: loadRooms(), activeRoomId: '', inspectorOpen: false, mentionOpen: false, adapterStatus: {} };
const savedRoomId = localStorage.getItem('conflux-active-room');
state.activeRoomId = state.rooms.find(room => room.id === savedRoomId)?.id || state.rooms[0].id;
const activeRuns = new Map();
const drafts = new Map();

const themes = {
  paper: { bg: '#f5f5f3', panel: '#ffffff', panel2: '#fafaf9', panel3: '#f0f0ee', hover: '#e9e9e7', line: 'rgba(17, 24, 39, .14)', lineBright: 'rgba(17, 24, 39, .26)', text: '#111111', text2: '#272727', text3: '#68707c', accent: '#111111', accentSoft: 'rgba(17, 17, 17, .08)', shadow: '0 24px 80px rgba(0, 0, 0, .12)' },
  sky: { bg: '#eaf3f8', panel: '#f7fbfd', panel2: '#edf6fb', panel3: '#e1eef6', hover: '#d8eaf4', line: 'rgba(45, 91, 120, .16)', lineBright: 'rgba(45, 91, 120, .3)', text: '#132536', text2: '#3c596d', text3: '#688093', accent: '#267eaa', accentSoft: 'rgba(38, 126, 170, .13)', shadow: '0 24px 80px rgba(31, 83, 112, .15)' },
  lavender: { bg: '#f2eff7', panel: '#fbfaff', panel2: '#f4f0fa', panel3: '#e9e2f4', hover: '#e4dbf0', line: 'rgba(91, 72, 123, .16)', lineBright: 'rgba(91, 72, 123, .3)', text: '#241d35', text2: '#574c6c', text3: '#7b6f8f', accent: '#8465b5', accentSoft: 'rgba(132, 101, 181, .13)', shadow: '0 24px 80px rgba(72, 48, 109, .15)' },
  forest: { bg: '#edf4ef', panel: '#f8fcf9', panel2: '#eff7f1', panel3: '#e3efe6', hover: '#d9eadf', line: 'rgba(46, 95, 65, .16)', lineBright: 'rgba(46, 95, 65, .3)', text: '#16271d', text2: '#3f5d49', text3: '#6b8474', accent: '#4d9565', accentSoft: 'rgba(77, 149, 101, .13)', shadow: '0 24px 80px rgba(41, 91, 56, .15)' },
  graphite: { bg: '#0a0d12', panel: '#0f131a', panel2: '#121720', panel3: '#161c27', hover: '#1a2130', line: 'rgba(151, 169, 197, .13)', lineBright: 'rgba(173, 193, 225, .23)', text: '#eef3fb', text2: '#a7b2c4', text3: '#6e7b8f', accent: '#d7ff8e', accentSoft: 'rgba(215, 255, 142, .11)', shadow: '0 24px 80px rgba(0, 0, 0, .34)' }
};

function applyAppearance(themeName, accentOverride, scale) {
  const theme = themes[themeName] || themes.paper;
  const root = document.documentElement;
  const accent = accentOverride || theme.accent;
  root.dataset.theme = themeName;
  root.style.setProperty('--bg', theme.bg);
  root.style.setProperty('--panel', theme.panel);
  root.style.setProperty('--panel-2', theme.panel2);
  root.style.setProperty('--panel-3', theme.panel3);
  root.style.setProperty('--panel-hover', theme.hover);
  root.style.setProperty('--line', theme.line);
  root.style.setProperty('--line-bright', theme.lineBright);
  root.style.setProperty('--text', theme.text);
  root.style.setProperty('--text-2', theme.text2);
  root.style.setProperty('--text-3', theme.text3);
  root.style.setProperty('--accent', accent);
  root.style.setProperty('--accent-soft', `color-mix(in srgb, ${accent} 14%, transparent)`);
  root.style.setProperty('--shadow', theme.shadow);
  root.style.setProperty('--ui-scale', scale || '1');
  document.body.dataset.theme = themeName;
  localStorage.setItem('relay-appearance-v1', JSON.stringify({ theme: themeName, accent, scale: scale || '1' }));
  const input = document.querySelector('#accent-color-input');
  if (input) input.value = accent;
  const range = document.querySelector('#text-scale-input');
  if (range) range.value = scale || '1';
  document.querySelectorAll('[data-theme-choice]').forEach(button => button.classList.toggle('selected', button.dataset.themeChoice === themeName));
}

function loadAppearance() {
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem('relay-appearance-v1') || '{}'); } catch (error) {}
  if (saved.theme === 'paper' && saved.accent === '#4f8f72') saved.accent = null;
  applyAppearance(saved.theme || 'paper', saved.accent || null, saved.scale || '1');
}

function loadRooms() {
  try {
    const saved = localStorage.getItem('relay-rooms-v1');
    if (saved) {
      const rooms = JSON.parse(saved);
      if (!Array.isArray(rooms) || !rooms.length) throw new Error('No saved rooms');
      rooms.forEach(room => {
        Collaboration.prepareRoom(room);
        Starters.migrate(room);
        room.messages = (room.messages || []).filter(message => {
          const isAutoRunSummary = message?.tags?.includes('adapter run complete') || message?.text === '这一轮真实适配器已经返回结果。可以继续把共识写入共享记忆，或针对某个模型继续追问。' || message?.text === '这一轮已结束。失败的适配器会在卡片中显示原因，配置连接后可以重新发送。';
          return !isAutoRunSummary;
        });
        room.messages.forEach(message => {
          if (message.author === 'verifier') message.author = 'deepseek';
          if (message.author === 'atlas') message.author = 'claude';
          if (message.type !== 'parallel') return;
          message.cards?.forEach(card => {
            if (card.agent === 'verifier') card.agent = 'deepseek';
            if (card.agent === 'atlas') card.agent = 'claude';
            if (card.status === 'pending') {
              card.status = 'error';
              card.text = 'Run was interrupted when ModelJam closed. Send the prompt again to restart the adapters.';
              card.latency = 'interrupted';
            }
          });
          if (message.cards?.length && message.cards.every(card => ['done', 'error', 'stopped'].includes(card.status))) message.finalized = true;
        });
      });
      return rooms;
    }
  } catch (_) {
    // Do not replace unreadable user data with the example rooms.
    roomStoreReadError = true;
  }
  return Starters.defaults().map(Collaboration.prepareRoom);
}
function persistRooms() {
  if (roomStoreReadError) {
    showToast('Saved rooms could not be read. Original data has been kept.');
    return false;
  }
  try {
    localStorage.setItem('relay-rooms-v1', JSON.stringify(state.rooms));
    return true;
  } catch (_) {
    showToast('Could not save on this device. Check available storage.');
    return false;
  }
}
function activeRoom() { return state.rooms.find(room => room.id === state.activeRoomId) || state.rooms[0]; }
function esc(value) { return String(value).replace(/[&<>'"]/g, char => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', "'":'&#39;', '"':'&quot;' }[char])); }
function textWithMentions(value) { return esc(value).replace(/(@(?:all|Codex|Gemini|Claude|DeepSeek|ModelJam))/gi, '<span class="mention">$1</span>').replace(/\n/g, '<br>'); }
function timeNow() { return new Intl.DateTimeFormat('en-US', { hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date()); }
function agentLogo(agentId) { const agent = agents[agentId]; const asset = agentAssets[agent.color]; return asset ? `<img class="agent-logo" src="${asset}" alt="" aria-hidden="true">` : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5.5 12 4.1 4.1L18.8 7"/></svg>'; }
function agentAvatar(agentId, extra = '') { const agent = agents[agentId]; return `<span class="avatar ${agent.color} ${extra}" aria-label="${esc(agent.name)}">${agentLogo(agentId)}</span>`; }
function miniAvatar(agentId) { const agent = agents[agentId]; return `<span class="mini-agent-avatar ${agent.color}-bg" aria-label="${esc(agent.name)}">${agentLogo(agentId)}</span>`; }
function renderAgentMarks(root = document) { root.querySelectorAll('[data-agent-mark]').forEach(node => { node.innerHTML = agentLogo(node.dataset.agentMark); }); }
function renderAgentStack() {
  const root = document.querySelector('#agent-stack');
  if (!root) return;
  const ids = activeRoom().participants;
  const visible = ids.slice(0, 3);
  const remaining = ids.length - visible.length;
  root.innerHTML = `${visible.map(id => `<span class="stack-avatar ${agents[id].color}-bg" data-agent-mark="${id}" aria-label="${esc(agents[id].name)}">${agentLogo(id)}</span>`).join('')}${remaining > 0 ? `<span class="stack-count">+${remaining}</span>` : ''}`;
}

function renderIcons(root = document) {
  root.querySelectorAll('[data-icon]').forEach(node => { node.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${iconPaths[node.dataset.icon] || iconPaths.spark}</svg>`; node.classList.add('icon'); });
}

function renderSidebar() {
  document.querySelector('#room-list').innerHTML = state.rooms.map(room => `<button class="room-item ${room.id === state.activeRoomId ? 'active' : ''}" data-action="select-room" data-room-id="${esc(room.id)}"><span class="room-icon"><span class="icon"><svg viewBox="0 0 24 24">${iconPaths[room.icon] || iconPaths.message}</svg></span></span><span class="room-name">${esc(Starters.name(room))}</span>${room.unread ? `<span class="room-unread">${esc(room.unread)}</span>` : ''}</button>`).join('');
}

function actionIcon(action, name, label, data = '') {
  return `<button type="button" class="msg-action" data-action="${action}" ${data} aria-label="${esc(t(label))}" title="${esc(t(label))}"><span class="icon"><svg viewBox="0 0 24 24">${iconPaths[name]}</svg></span></button>`;
}

function messageActions(author, index, cardIndex, canSave = true) {
  const data = `data-message="${index}"${cardIndex == null ? '' : ` data-card="${cardIndex}"`}`;
  const save = canSave ? actionIcon('save-memory', 'bookmark', 'Save to room memory', data) : '';
  const copy = canSave ? actionIcon('copy-message', 'copy', 'Copy') : '';
  const reply = author === 'user' || activeRoom().participants.includes(author)
    ? actionIcon('reply-agent', 'reply', 'Reply', `data-agent="${esc(author)}"`) : '';
  return `<span class="message-actions">${copy}${save}${reply}</span>`;
}

function renderRunCard(group, index, j, inGraph = false) {
  const card = group.cards[j];
  const agent = agents[card.agent];
  if (!agent) return '';
  const pending = card.status === 'pending';
  const foot = pending ? '<span class="status-dot busy"></span> ' + t('working')
    : card.status === 'done' ? '✓ ' + esc(card.latency || t('done'))
    : t(card.status === 'stopped' ? 'stopped' : 'failed');
  const review = card.suggestion ? `<button class="memory-review" data-action="review-memory" data-message="${index}" data-card="${j}">${t('Review memory')}</button>` : '';
  const role = group.mode === 'workflow' ? Workflow.slotTitle(card,t) : '';
  const body = card.status === 'error' || card.status === 'stopped' || card.verdictOnly ? t(card.text) : card.text;
  const actions = pending || card.verdictOnly ? '' : messageActions(card.agent, index, j, card.status === 'done');
  return `<article class="parallel-card ${pending ? 'pending' : ''}" data-reply-index="${j}">
    <div class="parallel-card-head">${agentAvatar(card.agent)}
      <div style="min-width:0"><div class="parallel-card-author">${esc(agent.name)}${role && !inGraph ? `<span class="wf-role">${esc(role)}</span>` : ''}</div><div class="parallel-card-model">${esc(card.model || agent.model)}</div></div>
    </div>
    <div class="parallel-card-body">${pending ? '<span class="typing-dots"><i></i><i></i><i></i></span> ' + t('thinking…') : textWithMentions(body)}</div>
    <div class="parallel-card-footer">${foot}${review}${actions}</div>
  </article>`;
}

function workflowStatus(group) {
  if (group.stopped) return t('Workflow stopped');
  if (group.blocked) return t('{name} not called',{name:Collaboration.names[group.blocked] || t('Model')});
  if (group.cards.some(card => card.status === 'error')) return t('ended with errors');
  if (!group.finalized) return t('in progress');
  if (group.approved) return t('Review passed, revision skipped');
  if (group.consensus) return t('Agreement, verification skipped');
  return t(group.resultIndex == null ? 'Workflow interrupted' : 'Final answer');
}

function renderRun(group, index) {
  const block = `<div class="parallel-block" data-row="${index}" data-run-id="${esc(group.runId)}">`;
  if (group.mode === 'workflow') {
    const title = Workflow.title({id:group.workflowId,name:group.workflowName}, t);
    const cards = group.cards.map((card, j) => {
      // The full stage transcript remains available in the graph, including
      // skipped and failed branches. Keep one definitive result in the chat.
      if (group.stages && (group.resultIndex != null ? j !== group.resultIndex :
          !group.finalized && !['pending','error'].includes(card.status))) return '';
      return renderRunCard(group,index,j);
    }).join('');
    return `${block}<div class="parallel-header wf-run-header">
      <span class="run-summary">${esc(title)}</span>
      <span class="wf-run-status">${esc(workflowStatus(group))}</span>
      ${group.stages ? `<button type="button" class="wf-open-run" data-action="view-workflow" data-message="${index}" aria-haspopup="dialog">
        <span class="icon" aria-hidden="true"><svg viewBox="0 0 24 24">${iconPaths.flow}</svg></span>${t('View run graph')}</button>` : ''}
      </div><div class="parallel-messages">${cards}</div>
    </div>`;
  }
  const round = group.mode === 'roundtable';
  const label = round ? 'Round table' : group.mode === 'mention' ? 'Mention' : 'Parallel run';
  const status = group.stopped ? 'stopped' : group.blocked ? t('{name} not called', { name: Collaboration.names[group.blocked] || t('Model') })
    : group.cards.some(card => card.status === 'pending') ? 'in progress'
    : group.cards.some(card => card.status === 'error') ? 'ended with errors'
    : round && group.cards.length === group.limit ? 'limit reached' : 'complete';
  return `${block}
    <div class="parallel-header"><span class="icon"><svg viewBox="0 0 24 24">${round ? iconPaths.at : iconPaths.bolt}</svg></span>
      <span class="run-summary">${t(label)} — ${esc(group.prompt)}</span>
      <span class="parallel-status"><strong>${esc(t(status))}</strong></span>
    </div>
    <div class="parallel-messages">${group.cards.map((_,j)=>renderRunCard(group,index,j)).join('')}</div>
  </div>`;
}

function renderMessage(message, index) {
  if (message.type === 'day') return `<div class="day-divider">${esc(message.label.split(' — ').map(part => t(part)).join(' — '))}</div>`;
  if (message.type === 'system') return `<div class="system-event"><span class="event-icon"><span class="icon"><svg viewBox="0 0 24 24">${iconPaths.spark}</svg></span></span><span>${esc(t(message.text))}</span></div>`;
  if (message.type === 'parallel') return renderRun(message, index);
  const user = message.author === 'user';
  const agent = agents[message.author];
  if (!user && !agent) return '';
  const tags = (message.tags || []).map((tag, i) => {
    const last = i === message.tags.length - 1;
    return `<span class="message-tag ${last ? 'green' : ''}">${last ? '✓' : '•'} ${esc(t(tag))}</span>`;
  }).join('');
  return `<article data-row="${index}" class="message ${user ? 'message-user' : ''}">
    ${user ? userAvatarMarkup() : agentAvatar(message.author)}
    <div class="message-main">
      <div class="message-meta">
        <span class="message-author ${user ? 'user-name-label' : ''}">${esc(user ? profileName() : agent.name)}</span>
        ${user ? '' : `<span class="message-model">${esc(agent.model)}</span>`}
        <span class="message-time">${esc(message.time || timeNow())}</span>
      </div>
      <div class="message-body">${textWithMentions(message.text)}</div>
      <div class="message-footer">${tags}${messageActions(message.author, index)}</div>
    </div>
  </article>`;
}

function renderChat(forceBottom = false) {
  const room = activeRoom();
  const scroller = document.querySelector('#chat-scroller');
  const atEnd = scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < 72;
  const switched = scroller.dataset.room !== room.id;
  scroller.dataset.room = room.id;
  document.querySelector('#room-title').textContent = Starters.name(room);
  const hasContent = room.messages.some(m => m.type==='message'||m.type==='parallel');
  document.querySelector('#chat-content').innerHTML = hasContent ? room.messages.map(renderMessage).join('') : starterMarkup(room);
  if (forceBottom || switched || atEnd) requestAnimationFrame(() => {
    if (activeRoom() === room) scroller.scrollTo({ top: scroller.scrollHeight, behavior: 'instant' });
  });
}

function liveStatus(id) { return state.adapterStatus[id] || null; }
function participantStatus(agent) {
  const live = liveStatus(agent.id);
  if (live?.state==='checking') return {className:'idle',label:'checking'};
  if (live?.available===false) return {className:'idle',label:live.state==='unavailable'?'unavailable':'needs setup'};
  if (activeRuns.get(activeRoom().id)?.group.cards.some(c => c.agent === agent.id && c.status === 'pending')) return { className: 'busy', label: 'thinking' };
  if (live?.available) return { className: 'online', label: 'online' };
  return { className: 'idle', label: window.relayDesktop?.adapterHealth ? 'checking' : 'preview' };
}
const quotas = initQuotaUI(agents, liveStatus);
const connections = initConnections();
function isReady(id) {
  if (connections.native) return Boolean(liveStatus(id)?.available && agents[id]?.modelId);
  return liveStatus(id)?.available!==false;
}
function renderParticipants() {
  document.querySelector('#participant-list').innerHTML = activeRoom().participants.map(id => {
    const agent = agents[id];
    const connection = participantStatus(agent);
    const label = source => esc(t(source, { name: agent.name }));
    const options = agent.models.length
      ? agent.models.map(model => `<option value="${esc(model.id)}" ${model.id === agent.modelId ? 'selected' : ''}>${esc(model.id === 'manual' ? t('Custom model ID…') : model.label)}</option>`).join('')
      : `<option value="" selected>${t(liveStatus(id)?.state==='checking'?'Checking…':connections.native?'Connect models':'Preview')}</option>`;
    const accessOptions = (connections.hasAccount(id) ? [['account-session','Account'],['api-key','API']] : [['api-key','API']])
      .map(([value, name]) => `<option value="${value}" ${agent.authMode === value ? 'selected' : ''}>${t(name)}</option>`).join('');
    const remove = label('Remove {name} from this room');
    return `<article class="participant-card">
      <div class="participant-top">
        ${agentAvatar(id)}
        <div class="participant-details">
          <div class="participant-name">${esc(agent.name)}</div>
          <div class="participant-status"><span class="status-dot ${connection.className}"></span><span>${t(connection.label)}</span></div>
        </div>
        <div class="participant-top-actions">
          <button type="button" class="quota-button" data-quota="${id}" popovertarget="quota-popover" aria-haspopup="dialog">
            <span class="quota-percent"></span>
            <svg class="quota-glyph" viewBox="0 0 20 20" width="20" height="20" aria-hidden="true">
              <circle class="quota-track" cx="10" cy="10" r="9" />
              <circle class="quota-progress" cx="10" cy="10" r="9" pathLength="100" transform="rotate(-90 10 10)" />
              <rect x="7.25" y="7.25" width="5.5" height="5.5" rx="1" transform="rotate(45 10 10)" />
            </svg>
          </button>
          <button class="remove-participant" data-action="remove-participant" data-agent="${id}" title="${remove}" aria-label="${remove}"><span class="icon"><svg viewBox="0 0 24 24">${iconPaths.close}</svg></span></button>
        </div>
      </div>
      <div class="participant-config">
        <div class="connection-row">
          <span class="config-label">${t('Access')}</span>
          <select class="access-picker" data-agent-access="${id}" aria-label="${label('Select access type for {name}')}">${accessOptions}</select>
          <button class="refresh-access" data-action="reset-access" data-agent="${id}" title="${t('Reset access')}">↻</button>
        </div>
        <div class="model-picker-row">
          <div class="picker-field">
            <span class="model-picker-label">${t('Model')}</span>
            <select class="model-picker" data-agent-model="${id}" aria-label="${label('Select model for {name}')}" ${agent.models.length?'':'disabled'}>${options}</select>
          </div>
          <div class="picker-field">
            <span class="reasoning-picker-label">${t('Reasoning')}</span>
            <select class="reasoning-picker" data-agent-reasoning="${id}" aria-label="${label('Select reasoning strength for {name}')}" ${agent.models.find(row=>row.id===agent.modelId)?.reasoningEfforts?.length?'':'disabled'}>${reasoningOptions(agent)}</select>
          </div>
          <button class="refresh-models" data-action="discover-models" data-agent="${id}" title="${t('Sync models from connected account')}">↻</button>
        </div>
      </div>
      <div class="participant-foot" ${!connections.native || isReady(id) || liveStatus(id)?.state==='checking'?'hidden':''}>
        <span class="participant-activity">${esc(t(liveStatus(id)?.label || (connections.native?'Checking…':'Preview')))}</span>
        ${connections.native && !isReady(id) && liveStatus(id)?.state!=='checking'?`<button type="button" data-action="manage-adapters" data-agent="${id}" class="help-link">${t('Connect')}</button>`:''}
      </div>
    </article>`;
  }).join('');
  quotas.mount();
}
function renderParticipantPicker() {
  const picker = document.querySelector('#participant-picker');
  if (!picker) return;
  const all = Object.keys(agents);
  picker.innerHTML = `<div class="participant-picker-title">${t('Add a model to this room')}</div>${all.map(id => {
    const agent = agents[id];
    const inRoom = activeRoom().participants.includes(id);
    return `<button type="button" class="participant-picker-option ${inRoom ? 'in-room' : ''}" data-action="select-participant" data-agent="${id}" ${inRoom ? 'disabled' : ''}>${miniAvatar(id)}<span class="participant-picker-copy"><strong>${esc(agent.name)}</strong><small>${esc(agent.model)}</small></span><span class="participant-picker-state">${t(inRoom ? 'In room' : 'Add')}</span></button>`;
  }).join('')}`;
}
function renderSelectedAgents() {
  const room = activeRoom();
  if (room.mode === 'workflow') {
    const plan = Workflow.plan(room, isReady);
    const count = plan.error ? null : Workflow.cost(plan.workflow);
    const label = count ? t('{count} model calls', { count: count.min === count.max ? count.max : count.min + '–' + count.max }) : t('Check assignments');
    document.querySelector('#selected-agents').innerHTML =
      `<button type="button" class="wf-summary" data-action="edit-workflow">${(plan.allowed || []).map(id => miniAvatar(id)).join('')}<span>${esc(label)}</span><span class="icon"><svg viewBox="0 0 24 24">${iconPaths.sliders}</svg></span></button>`;
    return;
  }
  const ids = room.mode === 'mention' ? (room.lastMention ? [room.lastMention] : []) : room.participants.filter(isReady);
  const label = room.mode === 'parallel' ? t('parallel run') : room.mode === 'roundtable' ? t('up to {count} calls', { count: room.maxCalls }) : t('mention only');
  document.querySelector('#selected-agents').innerHTML = ids.map(id => `<span class="agent-chip">${miniAvatar(id)}${esc(agents[id].name)}</span>`).join('')
    + `<span class="agent-chip"><span class="icon"><svg viewBox="0 0 24 24">${iconPaths.bolt}</svg></span> ${label}</span>`;
}
function renderModeMenu() {
  const { mode, maxCalls } = activeRoom();
  const labels = { parallel: 'Parallel — all selected', mention: 'Mention only', roundtable: 'Round table' };
  document.querySelector('#roundtable-hint').textContent = t('Auto @, up to {count} calls', { count: maxCalls });
  const native = document.querySelector('#mode-select');
  const trigger = document.querySelector('#mode-trigger');
  if (native) native.value = mode;
  if (trigger) {
    const label = trigger.querySelector('.mode-trigger-label');
    if (label) label.textContent = mode === 'workflow' ? Workflow.title(Workflow.active(activeRoom()),t) : t(labels[mode] || labels.parallel);
  }
  document.querySelector('#composer-input').placeholder = t(mode === 'workflow' ? 'Describe the task for this workflow' : 'Message the room… Use @ to call an agent');
  document.querySelectorAll('#mode-menu [data-mode]').forEach(option => {
    const selected = option.dataset.mode === mode;
    option.classList.toggle('selected', selected);
    option.setAttribute('aria-selected', selected ? 'true' : 'false');
  });
}
function renderConnectionSummary() {
  const label = document.querySelector('#connection-status-label');
  if (!label) return;
  const statuses = Object.values(state.adapterStatus);
  if (!statuses.length) { label.textContent = t(window.relayDesktop?.isDesktop ? 'Checking local adapters…' : 'Preview adapters'); return; }
  const connected = statuses.filter(status => status.available).length;
  label.textContent = connected ? t(connected === 1 ? '1 local adapter connected' : '{count} local adapters connected', { count: connected }) : t('No live adapters connected');
}
function syncAdapterHealth() { return connections.sync(); }
function positionModeMenu() {
  const menu = document.querySelector('#mode-menu');
  if (menu.hidden) return;
  const scale = Number(getComputedStyle(document.body).zoom) || 1;
  const anchor = menu.parentElement.getBoundingClientRect();
  const available = Math.max(0, anchor.top / scale - 18);
  menu.style.setProperty('--mode-menu-height', available + 'px');
  menu.style.right = Math.min(0, (anchor.right - menu.getBoundingClientRect().width - 8) / scale) + 'px';
  // When the window is very short, keep the final option by the trigger.
  menu.scrollTop = menu.scrollHeight;
}
window.addEventListener('resize', positionModeMenu);
new ResizeObserver(positionModeMenu).observe(document.getElementById('composer-shell'));
document.querySelector('.mode-menu-wrap').addEventListener('keydown', event => {
  if (!['ArrowUp','ArrowDown','Home','End','Escape'].includes(event.key)) return;
  const trigger = document.querySelector('#mode-trigger');
  const menu = document.querySelector('#mode-menu');
  if (event.key === 'Escape') {
    if (!menu.hidden) { closeModeMenu(); trigger.focus({preventScroll:true}); }
    return;
  }
  event.preventDefault();
  if (menu.hidden) trigger.click();
  const items = [...menu.querySelectorAll('[role=option]')];
  const current = items.indexOf(document.activeElement);
  const next = event.key === 'End' ? items.length-1 : event.key === 'Home' ? 0 :
    event.key === 'ArrowUp' ? (current <= 0 ? items.length-1 : current-1) : (current+1)%items.length;
  items[next].focus({preventScroll:true});
  items[next].scrollIntoView({block:'nearest',inline:'nearest'});
});
function closeModeMenu() {
  const menu = document.querySelector('#mode-menu');
  const trigger = document.querySelector('#mode-trigger');
  if (menu) menu.hidden = true;
  if (trigger) trigger.setAttribute('aria-expanded', 'false');
}
const workflowEditor = initWorkflowEditor({
  activeRoom, agents, available: isReady,
  persist: persistRooms, icons: iconPaths, escape: esc,
  onApply() { renderModeMenu(); renderSelectedAgents(); document.querySelector('#composer-input').focus({preventScroll:true}); }
});
const workflowViewer = initWorkflowViewer();
const workspaceTools=initWorkspaceTools();
const roomMemory = initRoomMemory({
  activeRoom, persist: persistRooms, notify: showToast, esc,
  authorName: id => id === 'user' ? profileName() : agents[id]?.name || t('Model'),
  refresh: updateMessages => {
    if (updateMessages) renderChat();
    renderModeMenu();
    renderSelectedAgents();
  }
});

function renderProgress() {
  const group = activeRuns.get(activeRoom().id)?.group;
  document.querySelector('#thinking-strip').hidden = !group;
  if (!group) return;
  const current = group.cards.find(card => card.status === 'pending');
  const name = agents[current?.agent]?.name || t('Model');
  if (group.mode === 'workflow') {
    const running = group.cards.filter(card => card.status === 'pending');
    document.querySelector('#thinking-copy').textContent = running.length
      ? t('Stage {number}', {number: running[0].stage+1}) + '  ' + running.map(card => Workflow.slotTitle(card,t)).join(' / ')
      : t('Preparing the next stage…');
    return;
  }
  document.querySelector('#thinking-copy').textContent = group.mode === 'roundtable'
    ? `${t('{name} is responding', { name })} (${group.cards.length}/${group.limit})`
    : group.cards.length === 1 ? t('{name} is responding', { name }) : t('Models are responding in parallel');
}

function render() {
  renderSidebar();
  renderUserProfile();
  renderChat();
  renderParticipants();
  renderParticipantPicker();
  roomMemory.render();
  renderSelectedAgents();
  renderAgentStack();
  renderModeMenu();
  renderIcons();
  renderAgentMarks();
  renderConnectionSummary();
  renderProgress();
  document.querySelector('#inspector').classList.toggle('open', state.inspectorOpen);
  document.querySelector('#app').classList.toggle('inspector-hidden', !state.inspectorOpen);
  const previewPill = document.querySelector('.preview-pill');
  if (previewPill) previewPill.textContent = t(window.relayDesktop?.isDesktop ? 'desktop' : 'preview');
}

function showToast(message) { const toast = document.querySelector('#toast'); toast.textContent = t(message); toast.classList.add('visible'); clearTimeout(showToast.timer); showToast.timer = setTimeout(() => toast.classList.remove('visible'), 2300); }
function currentModelForAgent(id) {
  const agent = agents[id];
  if (!agent) return { id: '', label: '' };
  const row=agent.models.find(option=>option.id===agent.modelId);
  const variant=row?.variants?.[agent.reasoningEffort];
  return { id:variant || agent.modelId, label:agent.model, access:agent.authMode };
}
function syncComposer() {
  const input = document.querySelector('#composer-input');
  input.value = drafts.get(activeRoom().id) || '';
  input.style.height = 'auto';
  if (input.value) input.style.height = Math.min(input.scrollHeight, 150) + 'px';
}

function switchRoom(roomId) {
  closeMentionPopover();
  state.activeRoomId = roomId;
  try { localStorage.setItem('conflux-active-room', roomId); } catch (_) {}
  activeRoom().unread = 0;
  syncComposer();
  persistRooms();
  render();
}

function runAgent(payload) {
  if (window.relayDesktop?.runAgent) return window.relayDesktop.runAgent(payload);
  return Promise.resolve({ok:true,text:t('Preview only. In the desktop app, connect a model to receive a real answer.'),mock:true});
}

function startRun(room, question, plan) {
  const models = {};
  for (const id of plan.allowed) {
    const agent=agents[id], row=agent.models.find(item=>item.id===agent.modelId);
    const effort=row?.reasoningEfforts?.includes(agent.reasoningEffort)?agent.reasoningEffort:'';
    models[id]={ ...currentModelForAgent(id), effort };
  }
  let queued = false;
  let firstPaint = true;
  const run = Discussion.create({
    room, question, plan, models, runId: 'run-' + crypto.randomUUID(), time: timeNow(),
    available: isReady,
    invoke: payload => runAgent(payload).finally(() => quotas.afterTurn(payload.agentId)),
    cancel: key => window.relayDesktop?.cancelRun?.(key),
    changed: () => {
      if (run.group.finalized && activeRuns.get(room.id) === run) {
        activeRuns.delete(room.id);
      }
      if (queued) return;
      queued = true;
      queueMicrotask(() => {
        queued = false;
        if (!state.rooms.includes(room)) return;
        if (activeRoom() === room) {
          renderChat(firstPaint);
          roomMemory.render();
          renderParticipants();
          workflowViewer.refresh(run.group);
          renderProgress();
        } else if (run.group.finalized) {
          room.unread = (room.unread || 0) + 1;
          renderSidebar();
        }
        firstPaint = false;
        persistRooms();
      });
    }
  });
  room.messages.push({ type: 'message', author: 'user', time: timeNow(), text: question, tags: ['sent to room'] }, run.group);
  activeRuns.set(room.id, run);
  run.start().catch(error => showToast(error.message || 'Discussion failed'));
}

function sendMessage() {
  const input = document.querySelector('#composer-input');
  const text = input.value.trim();
  const room = activeRoom();
  if (!text || activeRuns.has(room.id)) return;
  if (roomStoreReadError) { showToast('Cannot send until your saved room settings can be read.'); return; }
  if (connections.native && !room.participants.some(isReady)) {
    void connections.open();
    return;
  }
  const plan = Collaboration.plan(room, text, isReady);
  if (plan.error) {
    const missing = plan.error.match(/^@(.+) is not in this room\.$/);
    const offline = plan.error.match(/^(.+) is unavailable\. Check the connection first\.$/);
    showToast(missing ? t('@{name} is not in this room.', { name: missing[1] })
      : offline ? t('{name} is unavailable. Check the connection first.', { name: offline[1] }) : plan.error);
    if (connections.native && offline) {
      const id=room.participants.find(id=>!isReady(id) && agents[id].name===offline[1]);
      if (id) void connections.open(id);
    }
    return;
  }
  room.lastMention = plan.lastMention;
  startRun(room, text, plan);
  drafts.delete(room.id);
  syncComposer();
  closeMentionPopover();
  renderSelectedAgents();
}

function openMentionPopover(button) {
  const pop = document.querySelector('#mention-popover');
  pop.innerHTML = `<div class="mention-popover-header">${t('Mention an agent')}</div>` + activeRoom().participants.map(id =>
    `<button class="mention-option" data-action="mention-agent" data-agent="${id}">${miniAvatar(id)}<span class="mention-option-copy"><span class="mention-option-name">@${esc(agents[id].name)}</span></span></button>`
  ).join('');
  const rect = button.getBoundingClientRect();
  pop.hidden = false;
  const scale = Number(getComputedStyle(document.body).zoom) || 1;
  pop.style.left = Math.max(8, Math.min(window.innerWidth - pop.getBoundingClientRect().width - 8, rect.left)) / scale + 'px';
  pop.style.bottom = (window.innerHeight - rect.top) / scale + 8 + 'px';
  state.mentionOpen = true;
}
function closeMentionPopover() { document.querySelector('#mention-popover').hidden = true; state.mentionOpen = false; }
function mentionAgent(id, replace = false) {
  const room = activeRoom();
  if (!room.participants.includes(id) && id !== 'all') { showToast('Add this model to the room first.'); return; }
  const input = document.querySelector('#composer-input');
  const token = '@' + (agents[id]?.name || 'all') + ' ';
  const start = replace ? 0 : input.selectionStart ?? input.value.length;
  const end = replace ? input.value.length : input.selectionEnd ?? start;
  input.setRangeText(token, start, end, 'end');
  input.dispatchEvent(new Event('input', { bubbles: true }));
  if (id !== 'all') {
    room.lastMention = id;
    if (room.mode !== 'roundtable') room.mode = 'mention';
    persistRooms();
  }
  input.focus({ preventScroll: true });
  closeMentionPopover();
  renderSelectedAgents();
  renderModeMenu();
}
function openRoomModal() { document.querySelector('#room-modal').hidden = false; document.querySelector('#room-name-input').focus(); }
function closeRoomModal() { document.querySelector('#room-modal').hidden = true; }
function openSettings() { document.querySelector('#settings-modal').hidden = false; applyAppearance(document.body.dataset.theme || 'paper', document.querySelector('#accent-color-input').value, document.querySelector('#text-scale-input').value); }
function closeSettings() { document.querySelector('#settings-modal').hidden = true; }
function openProfile() { const modal = document.querySelector('#profile-modal'); document.querySelector('#profile-name-input').value = userProfile.name === 'You' ? '' : userProfile.name; profileDraftAvatarData = userProfile.avatarData; const preview = document.querySelector('#profile-avatar-preview'); preview.src = profileDraftAvatarData || 'assets/modeljam-mark.svg'; modal.hidden = false; document.querySelector('#profile-name-input').focus(); }
function closeProfile() { document.querySelector('#profile-modal').hidden = true; }
function saveProfile() { const name = document.querySelector('#profile-name-input').value.trim() || 'You'; userProfile.name = name; userProfile.avatarData = profileDraftAvatarData; saveUserProfile(); closeProfile(); render(); showToast('Profile saved'); }
function resetProfileAvatar() { profileDraftAvatarData = ''; document.querySelector('#profile-avatar-preview').src = 'assets/modeljam-mark.svg'; }
function createRoom() {
  const name = document.querySelector('#room-name-input').value.trim();
  const purpose=document.querySelector('#room-purpose-input').value.trim();
  const sharePurpose=document.querySelector('#room-purpose-shared').checked;
  if (!name) { showToast('Give the room a name first'); return; }
  const id = 'room-' + crypto.randomUUID();
  state.rooms.unshift(Collaboration.prepareRoom({
    id,name,icon:'message',unread:0,description:purpose,sharePurpose,memories:[],messages:[]
  }));
  if(!persistRooms()) {state.rooms.shift();return;}
  closeRoomModal();
  document.querySelector('#room-name-input').value='';
  document.querySelector('#room-purpose-input').value='';
  document.querySelector('#room-purpose-shared').checked=false;
  switchRoom(id);
  showToast('Room created');
}

function initPanelResizer() {
  const shell = document.querySelector('#app');
  const handle = document.querySelector('#panel-resizer');
  if (!shell || !handle) return;
  const minWidth = 320;
  const maxWidth = 448;
  const saved = Number(localStorage.getItem('relay-inspector-width'));
  if (Number.isFinite(saved)) {
    const clampedSaved = Math.round(Math.max(minWidth, Math.min(maxWidth, saved)));
    shell.style.setProperty('--inspector-width', `${clampedSaved}px`);
    localStorage.setItem('relay-inspector-width', String(clampedSaved));
  }
  let resizing = false;
  let pointerId = null;
  const setWidth = (clientX) => {
    const bounds = shell.getBoundingClientRect();
    const scale = Number(getComputedStyle(document.body).zoom) || 1;
    const width = Math.round(Math.max(minWidth, Math.min(maxWidth, (bounds.right - clientX) / scale)));
    shell.style.setProperty('--inspector-width', `${width}px`);
    localStorage.setItem('relay-inspector-width', String(width));
  };
  const stop = (event) => {
    if (!resizing) return;
    resizing = false;
    document.body.classList.remove('is-resizing');
    if (pointerId !== null && handle.hasPointerCapture(pointerId)) handle.releasePointerCapture(pointerId);
    pointerId = null;
    if (event) event.preventDefault();
  };
  handle.addEventListener('pointerdown', event => {
    if (window.matchMedia('(max-width: 960px)').matches) return;
    resizing = true;
    pointerId = event.pointerId;
    handle.setPointerCapture(pointerId);
    document.body.classList.add('is-resizing');
    event.preventDefault();
  });
  handle.addEventListener('pointermove', event => { if (resizing) setWidth(event.clientX); });
  handle.addEventListener('pointerup', stop);
  handle.addEventListener('pointercancel', stop);
  handle.addEventListener('keydown', event => {
    if (window.matchMedia('(max-width: 960px)').matches) return;
    const current = parseInt(getComputedStyle(shell).getPropertyValue('--inspector-width'), 10) || 344;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      const next = Math.max(minWidth, Math.min(maxWidth, current + (event.key === 'ArrowLeft' ? 24 : -24)));
      shell.style.setProperty('--inspector-width', `${next}px`);
      localStorage.setItem('relay-inspector-width', String(next));
      event.preventDefault();
    }
  });
}

document.addEventListener('click', event => {
  const target = event.target.closest('[data-action]');
  if (!event.target.closest('#mode-menu') && !event.target.closest('#mode-trigger')) closeModeMenu();
  if (!event.target.closest('#participant-picker') && !event.target.closest('[data-action="add-participant"]')) {
    const picker = document.querySelector('#participant-picker');
    if (picker) picker.hidden = true;
  }
  if (!target) { if (state.mentionOpen && !event.target.closest('#mention-popover')) closeMentionPopover(); return; }
  const action = target.dataset.action;
  if (action === 'language') {
    const saved = I18n.set(target.dataset.language);
    closeMentionPopover();
    document.querySelector('#toast').classList.remove('visible');
    render();
    if (!saved) showToast('Could not save language preference');
    return;
  }
  if (action === 'choose-avatar') {
    const input = document.querySelector('#profile-avatar-input');
    input.value = '';
    input.click();
    return;
  }
  if (roomMemory.handle(action, target)) return;
  if (action === 'select-room') { switchRoom(target.dataset.roomId); return; }
  if (action === 'new-room') { openRoomModal(); return; }
  if (action === 'close-modal') { closeRoomModal(); return; }
  if (action === 'settings') { openSettings(); return; }
  if (action === 'close-settings') { closeSettings(); return; }
  if (action === 'theme-choice') { applyAppearance(target.dataset.themeChoice, document.querySelector('#accent-color-input').value, document.querySelector('#text-scale-input').value); return; }
  if (action === 'create-room') { createRoom(); return; }
  if (action === 'toggle-inspector' || action === 'show-memory') {
    const inspector = document.querySelector('#inspector');
    state.inspectorOpen = action === 'show-memory' || !state.inspectorOpen;
    inspector.classList.toggle('open', state.inspectorOpen);
    document.querySelector('#app').classList.toggle('inspector-hidden', !state.inspectorOpen);
    if (action === 'show-memory') {
      const panel = document.querySelector('#memory-panel');
      const top = inspector.scrollTop + panel.getBoundingClientRect().top - inspector.getBoundingClientRect().top;
      inspector.scrollTo({ top: top - 16, behavior: 'instant' });
      panel.querySelector('[data-action="add-memory"]').focus({ preventScroll: true });
    } else if (state.inspectorOpen) inspector.scrollTop = 0;
    return;
  }
  if (action === 'toggle-mode-menu') {
    closeMentionPopover();
    const menu = document.querySelector('#mode-menu');
    const trigger = document.querySelector('#mode-trigger');
    if (!menu || !trigger) return;
    const open = menu.hidden;
    menu.hidden = !open;
    if (open) positionModeMenu();
    trigger.setAttribute('aria-expanded', open ? 'true' : 'false');
    return;
  }
  if (action === 'starter-workflow') {
    workflowEditor.open(Starters.entry(activeRoom())?.template);
    return;
  }
  if (action === 'use-prompt') {
    const input = document.querySelector('#composer-input');
    const example = Starters.entry(activeRoom());
    if (!example) return;
    const prompt = t(example.question);
    if (!input.value.includes(prompt)) input.value = [input.value,prompt].filter(Boolean).join('\n');
    input.dispatchEvent(new Event('input',{bubbles:true}));
    input.focus({preventScroll:true});
    return;
  }
  if (action === 'view-workflow') {
    const index = Number(target.dataset.message);
    workflowViewer.open(activeRoom().messages[index], index);
    return;
  }
  if (action === 'edit-workflow' || (action === 'select-mode' && target.dataset.mode === 'workflow')) {
    closeModeMenu();
    closeMentionPopover();
    document.querySelector('#mode-trigger').focus({preventScroll:true});
    workflowEditor.open();
    return;
  }
  if (action === 'select-mode') {
    const mode = target.dataset.mode;
    if (!['parallel', 'mention', 'roundtable'].includes(mode)) return;
    activeRoom().mode = mode;
    persistRooms();
    closeModeMenu();
    renderSelectedAgents();
    renderModeMenu();
    const labels = { parallel: 'Parallel — all selected', mention: 'Mention only', roundtable: 'Round table' };
    showToast(t('{mode} enabled', { mode: t(labels[mode]) }));
    return;
  }
  if (action === 'toggle-mentions') { state.mentionOpen ? closeMentionPopover() : openMentionPopover(target); return; }
  if (action === 'mention-agent') { mentionAgent(target.dataset.agent); return; }
  if (action === 'send') { sendMessage(); return; }
  if (action === 'stop-run') { activeRuns.get(activeRoom().id)?.stop(); return; }
  if (action === 'attach') { workspaceTools.attach(); return; }
  if (action === 'add-participant') {
    const picker = document.querySelector('#participant-picker');
    if (!picker) return;
    const open = picker.hidden;
    picker.hidden = !open;
    if (open) renderParticipantPicker();
    return;
  }
  if (action === 'select-participant') {
    const id = target.dataset.agent;
    if (!Object.hasOwn(agents, id) || activeRoom().participants.includes(id)) return;
    activeRoom().participants.push(id);
    persistRooms();
    closeMentionPopover();
    const picker = document.querySelector('#participant-picker');
    if (picker) picker.hidden = true;
    render();
    showToast(t('{name} added to the room', { name: agents[id].name }));
    return;
  }
  if (action === 'remove-participant') {
    const id = target.dataset.agent;
    const agent = agents[id];
    const room = activeRoom();
    if (!agent || !room.participants.includes(id)) return;
    if (room.participants.length <= 1) {
      showToast('Keep one model in the room');
      return;
    }
    room.participants = room.participants.filter(candidate => candidate !== id);
    if (room.lastMention === id) room.lastMention = null;
    activeRuns.get(room.id)?.remove(id);
    persistRooms();
    closeMentionPopover();
    render();
    showToast(t('{name} removed from the room', { name: agent.name }));
    return;
  }
  if (action === 'leave-room') {
    if (state.rooms.length <= 1) { showToast('Keep one room to continue working'); return; }
    const dialog=document.querySelector('#leave-dialog');
    dialog.dataset.room=activeRoom().id;
    document.querySelector('#leave-title').textContent=t('Leave {room}?',{room:Starters.name(activeRoom())});
    dialog.showModal();
    return;
  }
  if (action === 'confirm-leave') {
    const dialog=document.querySelector('#leave-dialog');
    if (!dialog.open || dialog.dataset.room!==state.activeRoomId || state.rooms.length<=1) return;
    const previous=state.rooms;
    state.rooms=state.rooms.filter(room=>room.id!==state.activeRoomId);
    if (!persistRooms()) {state.rooms=previous;dialog.close();return;}
    dialog.close();
    activeRuns.get(state.activeRoomId)?.stop();
    drafts.delete(state.activeRoomId);
    switchRoom(state.rooms[0].id);
    showToast('Left room');
    return;
  }
  if (action === 'manage-adapters') { void connections.open(target.dataset.agent); return; }
  if (action === 'discover-models') { void connections.discover(target.dataset.agent); return; }
  if (action === 'reset-access') { void connections.choose(target.dataset.agent,null); return; }
  if (action === 'profile') { openProfile(); return; }
  if (action === 'close-profile') { closeProfile(); return; }
  if (action === 'save-profile') { saveProfile(); return; }
  if (action === 'reset-profile-avatar') { resetProfileAvatar(); return; }
  if (action === 'room-options') { workspaceTools.options(); return; }
  if (action === 'search') { workspaceTools.find(); return; }
  if (action === 'copy-message') {
    const body = target.closest('article')?.querySelector('.message-body, .parallel-card-body')?.innerText || '';
    navigator.clipboard?.writeText(body).then(() => showToast('Message copied'), () => showToast('Clipboard unavailable'));
    return;
  }
  if (action === 'reply-agent') {
    event.preventDefault();
    target.closest('#workflow-run')?.close();
    mentionAgent(target.dataset.agent === 'user' ? 'all' : target.dataset.agent, true);
  }
});
document.addEventListener('input', event => {
  if (event.target.id === 'composer-input') {
    drafts.set(activeRoom().id, event.target.value);
    event.target.style.height = 'auto';
    event.target.style.height = Math.min(event.target.scrollHeight, 150) + 'px';
  }
  if (event.target.id === 'accent-color-input') applyAppearance(document.body.dataset.theme || 'paper', event.target.value, document.querySelector('#text-scale-input').value);
  if (event.target.id === 'text-scale-input') applyAppearance(document.body.dataset.theme || 'paper', document.querySelector('#accent-color-input').value, event.target.value);
});
document.addEventListener('change', event => {
  if (event.target.id !== 'profile-avatar-input') return;
  const file = event.target.files?.[0];
  if (!file) return;
  if (file.size > 2 * 1024 * 1024) { showToast('Avatar must be smaller than 2 MB'); event.target.value = ''; return; }
  const reader = new FileReader();
  reader.onload = () => { profileDraftAvatarData = String(reader.result || ''); document.querySelector('#profile-avatar-preview').src = profileDraftAvatarData || 'assets/modeljam-mark.svg'; };
  reader.readAsDataURL(file);
});
document.addEventListener('change', event => {
  if (event.target.matches('[data-agent-access]')) {
    void connections.choose(event.target.dataset.agentAccess,event.target.value);
    return;
  }
  if (!event.target.matches('[data-agent-model]')) return;
  const agent=agents[event.target.dataset.agentModel];
  const chosen=agent.models.find(row=>row.id===event.target.value);
  if (!chosen) return;
  if (chosen.id==='manual') {
    renderParticipants();
    connections.manual(agent.id);
  } else connections.selectModel(agent.id,chosen);
});
document.addEventListener('change', event => {
  if (!event.target.matches('[data-agent-reasoning]')) return;
  const agent = agents[event.target.dataset.agentReasoning];
  agent.reasoningEffort = event.target.value;
  saveAgentPreferences();
  renderParticipants();
  showToast(t('{name} reasoning set to {level}', { name: agent.name, level: event.target.options[event.target.selectedIndex].text }));
});
document.addEventListener('keydown', event => {
  if (event.isComposing || event.keyCode === 229 || document.querySelector('dialog[open]')) return;
  if (event.target.id === 'composer-input' && event.key === 'Enter' && !event.shiftKey) {
    event.preventDefault();
    sendMessage();
  }
  if ((event.metaKey||event.ctrlKey) && event.key.toLowerCase()==='f' && !document.querySelector('.modal-backdrop:not([hidden])')) {
    event.preventDefault();
    workspaceTools.find();
  }
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault();
    openRoomModal();
  }
  if (event.key === 'Escape') {
    closeMentionPopover(); closeModeMenu(); closeRoomModal(); closeSettings(); closeProfile();
  }
});
document.querySelector('#mode-select').addEventListener('change', event => {
  if (event.target.value === 'workflow') {
    event.target.value = activeRoom().mode;
    workflowEditor.open();
    return;
  }
  activeRoom().mode = event.target.value;
  persistRooms();
  renderSelectedAgents();
  renderModeMenu();
});
initPanelResizer();
loadAppearance();
loadUserProfile();
loadAgentPreferences();
render();
if (roomStoreReadError) showToast('Could not read saved rooms. Your original data has been kept.');
syncAdapterHealth();
