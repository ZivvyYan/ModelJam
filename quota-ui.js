// The only state kept here is for this page. An access/model change must never
// reuse the previous selection's pending request or cached result.
function initQuotaUI(agents, liveStatus) {
  const entries = new Map();
  const refreshTimers = new Map();
  const panel = document.querySelector('#quota-popover');
  const refreshButton = panel.querySelector('[data-action="refresh-quota"]');
  const isOpen = () => panel.matches(':popover-open');
  const trigger = id => document.querySelector(`[data-quota="${id}"]`);
  const current = id => {
    const agent=agents[id], row=agent.models?.find(model=>model.id===agent.modelId);
    return row?.variants?.[agent.reasoningEffort] || agent.modelId;
  };
  const signature = id => JSON.stringify([agents[id].authMode,current(id)]);
  const ttl = 5 * 60 * 1000;
  let selected;
  let expiryTimer;

  function duration(minutes, scope) {
    if (!minutes) return t(scope === 'model' ? 'Model quota' : 'Account quota');
    if (minutes === 10080) return t('Weekly');
    if (minutes === 1440) return t('Daily');
    if (minutes === 60) return t('1 hour');
    if (minutes === 1) return t('1 minute');
    if (minutes % 1440 === 0) return t('{count} days', { count: minutes / 1440 });
    if (minutes % 60 === 0) return t('{count} hours', { count: minutes / 60 });
    return t('{count} minutes', { count: minutes });
  }
  function time(value, includeDate = false) {
    return new Intl.DateTimeFormat(I18n.locale, {
      ...(includeDate ? { month: 'short', day: 'numeric' } : {}),
      hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
    }).format(value);
  }
  function percent(value) {
    return new Intl.NumberFormat(I18n.locale, { style: 'percent', maximumFractionDigits: 2 }).format(value / 100);
  }
  function summary(data) {
    if (data?.kind === 'limits') return percent(data.remaining);
    if (data?.kind === 'balance') {
      if (data.balances.length > 1) return t('API balance');
      const { currency, amount } = data.balances[0];
      const symbol = currency === 'CNY' ? '¥' : '$';
      if (Number(amount) > 0 && Number(amount) < 0.01) return '<' + symbol + '0.01';
      return symbol + new Intl.NumberFormat(I18n.locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(amount);
    }
    return data ? '—' : '…';
  }
  function reason(id, data) {
    const reasons = {
      setup: 'Connect this model to check its quota.',
      'missing-agy': 'The Antigravity usage tool is not installed.',
      access: id === 'codex' ? 'Select Account to read ChatGPT quota.' : 'Select API to read the DeepSeek balance.',
      error: 'Could not refresh. Try again.',
      'no-data': 'No current quota was returned.',
      preview: 'Open ModelJam on desktop to check quota.'
    };
    return t(reasons[data.reason] || 'This connection does not report remaining quota.');
  }
  function position() {
    if (!isOpen()) return;
    const button = trigger(selected);
    if (!button) { panel.hidePopover(); return; }
    const anchor = button.getBoundingClientRect();
    const { width, height } = panel.getBoundingClientRect();
    const top = anchor.bottom + height + 16 <= innerHeight ? anchor.bottom + 6 : anchor.top - height - 6;
    // DOMRects are in viewport coordinates, while CSS offsets inherit body zoom.
    const scale = Number(getComputedStyle(document.body).zoom) || 1;
    panel.style.top = Math.max(8, Math.min(top, innerHeight - height - 8)) / scale + 'px';
    panel.style.left = Math.max(8, Math.min(anchor.right - width, innerWidth - width - 8)) / scale + 'px';
  }
  function details() {
    if (!selected) return;
    const id = selected;
    const agent = agents[id];
    const { data, pending } = entries.get(id) || {};
    const body = document.querySelector('#quota-details');
    const field = (tag, content) => {
      const element = document.createElement(tag);
      element.textContent = content;
      body.append(element);
    };
    document.querySelector('#quota-heading').textContent = agent.name + ' ' + t(data?.kind === 'balance' ? 'API balance' : 'Remaining quota');
    body.replaceChildren();
    if (!data) field('p', t('Checking quota…'));
    else if (data.kind === 'limits') {
      if (data.scope === 'model') field('p', agent.model);
      else if (id === 'codex') field('p', t('ChatGPT account'));
      else if (data.source === 'antigravity') field('p', 'Antigravity');
      for (const item of data.windows) {
        field('strong', duration(item.minutes, data.scope) + '  ' + t('{percent} remaining', { percent: percent(item.remaining) }));
        field('p', item.resetAt ? t('Resets {time}', { time: time(item.resetAt, true) }) : t('Reset time unavailable'));
      }
      if (data.windows.length > 1) field('p', t('The ring shows the lowest remaining percentage.'));
    } else if (data.kind === 'balance') {
      for (const balance of data.balances) field('strong', balance.currency + ' ' + balance.amount);
    } else {
      field('strong', t('No data'));
      field('p', reason(id, data));
    }
    document.querySelector('#quota-checked').textContent = data?.checkedAt ? t('Updated {time}', { time: time(data.checkedAt) }) : '';
    refreshButton.disabled = Boolean(pending);
    refreshButton.textContent = t(pending ? 'Refreshing…' : 'Refresh');
    refreshButton.hidden = ['access', 'unsupported', 'preview'].includes(data?.reason);
    position();
  }
  function paint(id) {
    const button = trigger(id);
    if (!button) return;
    const data = entries.get(id)?.data;
    const limits = data?.kind === 'limits';
    const label = limits ? t('{percent} remaining', { percent: summary(data) })
      : data?.kind === 'balance' ? summary(data) : data ? t('No data') : t('Checking quota…');
    button.setAttribute('aria-label', t('View quota for {name}', { name: agents[id].name }) + ', ' + label);
    button.setAttribute('aria-expanded', String(selected === id && isOpen()));
    button.querySelector('.quota-percent').textContent = summary(data);
    button.dataset.kind = data?.kind || 'pending';
    const progress = button.querySelector('.quota-progress');
    progress.setAttribute('stroke-dasharray', limits ? `${data.remaining} 100` : '0 100');
    if (selected === id && isOpen()) details();
  }
  function stale(entry, now = Date.now()) {
    return !entry || now - entry.updated >= ttl || entry.data?.windows?.some(w => w.resetAt && w.resetAt <= now);
  }
  function scheduleExpiry() {
    clearTimeout(expiryTimer);
    const times = [...entries.values()].flatMap(e => e.data?.windows || []).map(w => w.resetAt).filter(v => v && v > Date.now());
    if (times.length) expiryTimer = setTimeout(refreshVisible, Math.min(2147483647, Math.max(0, Math.min(...times) - Date.now() + 100)));
  }
  async function refresh(id, force = false) {
    const key = signature(id);
    const last = entries.get(id);
    if (!force && last?.key === key && (last.pending || !stale(last))) { paint(id); return; }
    const entry = { key, pending: true, data: last?.key === key && !stale(last) ? last.data : null };
    entries.set(id, entry);
    paint(id);
    let data;
    try {
      if (!window.relayDesktop?.readQuota) data = { kind: 'unknown', reason: 'preview' };
      else if (window.relayDesktop.checkProvider && !liveStatus(id)) data={kind:'unknown',reason:'setup'};
      else if (!force && liveStatus(id)?.available === false) data = { kind: 'unknown', reason: 'setup' };
      else data = await window.relayDesktop.readQuota(id,agents[id].authMode,current(id));
    } catch { data = { kind: 'unknown', reason: 'error' }; }
    if (entries.get(id) !== entry || signature(id) !== key) return;
    entry.data = data || { kind: 'unknown', reason: 'no-data' };
    entry.pending = false;
    entry.updated = Date.now();
    paint(id);
    scheduleExpiry();
  }
  function mount() {
    for (const element of document.querySelectorAll('[data-quota]')) {
      const id = element.dataset.quota;
      const last = entries.get(id);
      if (last && ((liveStatus(id)?.available===false && last.data?.reason!=='setup') ||
                   (liveStatus(id)?.available===true && last.data?.reason==='setup'))) entries.delete(id);
      refresh(id);
    }
    position();
  }
  function refreshVisible() {
    if (document.hidden) return;
    for (const node of document.querySelectorAll('[data-quota]')) refresh(node.dataset.quota);
  }
  function afterTurn(id) {
    // A slow peer should not delay a finished model's quota update.
    if (!agents[id]) return;
    clearTimeout(refreshTimers.get(id));
    refreshTimers.set(id, setTimeout(() => {
      refreshTimers.delete(id);
      if (trigger(id)) refresh(id, true);
      else entries.delete(id);
    }, 1000));
  }
  document.addEventListener('click', event => {
    const button = event.target.closest('[data-quota]');
    if (button) {
      selected = button.dataset.quota;
      refresh(selected);
      details();
    }
  });
  panel.addEventListener('toggle', () => {
    if (isOpen()) details();
    for (const node of document.querySelectorAll('[data-quota]')) {
      node.setAttribute('aria-expanded', String(isOpen() && node.dataset.quota === selected));
    }
  });
  panel.querySelector('[data-action="close-quota"]').addEventListener('click', () => panel.hidePopover());
  refreshButton.addEventListener('click', () => refresh(selected, true));
  window.addEventListener('resize', position);
  document.querySelector('#inspector').addEventListener('scroll', position, { passive: true });
  document.addEventListener('visibilitychange', refreshVisible);
  window.addEventListener('focus', refreshVisible);
  setInterval(refreshVisible, 60000);
  return { mount, afterTurn, clear: id=>entries.delete(id) };
}
