// The editor works on a draft. Only a successful local save changes future requests.
function initRoomMemory({ activeRoom, persist, refresh, notify, esc, authorName }) {
  const node = id => document.getElementById(id);
  const editor = node('memory-dialog');
  const settings = node('discussion-dialog');
  const title = node('memory-title');
  const copy = node('memory-copy');
  const enabled = node('memory-enabled');
  const pinned = node('memory-pinned');
  const remove = node('memory-delete');
  let draft;
  let settingsRoom;

  function warning(id, message) {
    const target = node(id);
    target.textContent = t(message);
    target.hidden = !message;
  }

  function sourceAt(messageIndex, cardIndex) {
    const message = activeRoom().messages[Number(messageIndex)];
    const card = message?.cards?.[Number(cardIndex)];
    const entry = card || message;
    if (!entry) return null;
    const author = card?.agent || message.author;
    return { entry, origin: [authorName(author), card?.model, message.time].filter(Boolean).join(' / ') };
  }

  function render() {
    const room = activeRoom();
    const rows = [];
    const candidates = [];
    room.messages.forEach((message, i) => message.cards?.forEach((card, j) => {
      if (card.suggestion) candidates.push({ card, i, j });
    }));
    for (const { card, i, j } of candidates.reverse()) {
      rows.push(`<button class="memory-row" data-action="review-memory" data-message="${i}" data-card="${j}">
        <span class="memory-row-title">${esc(t('Review {name}’s suggestion', { name: authorName(card.agent) }))}</span>
        <span class="memory-row-text">${esc(card.suggestion)}</span>
      </button>`);
    }
    const notes = [...room.memories].sort((a, b) => Number(b.pinned) - Number(a.pinned));
    for (const note of notes.map(Starters.localNote)) {
      const tags = [note.pinned && 'Pinned', !note.enabled && 'Local only'].filter(Boolean);
      const label = note.title || note.copy;
      rows.push(`<div class="memory-entry">
        <button class="memory-row" data-action="edit-memory" data-note="${esc(note.id)}">
          <span class="memory-row-title">${esc(label)}</span>
          ${note.title ? `<span class="memory-row-text">${esc(note.copy)}</span>` : ''}
          ${tags.length ? `<span class="memory-row-state">${tags.map(tag => t(tag)).join(' / ')}</span>` : ''}
        </button>
        <button class="memory-switch" data-action="toggle-memory" data-note="${esc(note.id)}" role="switch"
          aria-checked="${note.enabled}" aria-label="${esc(t('Share memory: {label}', { label: label.slice(0, 80) }))}"></button>
      </div>`);
    }
    node('memory-list').innerHTML = rows.join('');
    node('memory-add').hidden = rows.length > 0;
    node('memory-paused').hidden = room.useMemory;
    const count = notes.filter(note => note.enabled).length;
    const status = !room.useMemory ? t('paused') : count ? t('{count} shared', { count }) : '';
    const info = [status, candidates.length && t('{count} to review', { count: candidates.length })].filter(Boolean).join(t(', '));
    node('memory-shortcut-text').textContent = info ? t('Room memory ({info})', { info }) : t('Room memory');
  }

  function openEditor({ note = null, suggestion = null, origin = '', text = '' } = {}) {
    const room = activeRoom();
    draft = { room, note, suggestion, origin: note?.origin || origin, confirming: false };
    node('memory-heading').textContent = t(note ? 'Edit memory' : suggestion ? 'Review suggestion' : 'Add memory');
    node('memory-origin').textContent = [Starters.name(room), draft.origin, !room.useMemory && t('Sharing paused')].filter(Boolean).join(' / ');
    title.value = Starters.localNote(note)?.title || '';
    copy.value = Starters.localNote(note)?.copy ?? suggestion?.suggestion ?? text;
    enabled.checked = note ? note.enabled : true;
    pinned.checked = Boolean(note?.pinned);
    remove.hidden = !note && !suggestion;
    remove.textContent = t(suggestion ? 'Dismiss' : 'Delete');
    warning('memory-warning', '');
    updateEditor();
    editor.showModal();
    if (copy.value) title.focus();
    else copy.focus();
  }

  function notesFromEditor() {
    const item = {
      id: draft.note?.id || draft.id, origin: draft.origin,
      title: title.value.trim(), copy: copy.value.trim(), enabled: enabled.checked, pinned: pinned.checked,
      updatedAt: Date.now()
    };
    return [item, ...draft.room.memories.filter(m => m !== draft.note)];
  }

  function updateEditor() {
    const size = Collaboration.memorySize(notesFromEditor());
    node('memory-size').textContent = size + ' / ' + Collaboration.memoryBudget;
    node('memory-save').textContent = t(enabled.checked && draft.room.useMemory ? 'Save and share' : 'Save');
    draft.confirming = false;
    remove.textContent = t(draft.suggestion ? 'Dismiss' : 'Delete');
    warning('memory-warning', size > Collaboration.memoryBudget ? 'Active memory is full. Shorten the note or keep it local.' : '');
  }

  function commit(room, notes, suggestion) {
    const previous = room.memories;
    const originalText = suggestion?.suggestion;
    room.memories = notes;
    if (suggestion) delete suggestion.suggestion;
    if (!persist()) {
      room.memories = previous;
      if (suggestion) suggestion.suggestion = originalText;
      return false;
    }
    return true;
  }
  const notSaved = 'Could not save changes. Check local storage and try again.';
  function finish(notes, label) {
    if (!draft || draft.room !== activeRoom()) return;
    if (!commit(draft.room, notes, draft.suggestion)) {
      warning('memory-warning', notSaved);
      return;
    }
    editor.close();
    render();
    refresh(Boolean(draft.suggestion));
    notify(label);
    draft = null;
  }
  node('memory-form').addEventListener('input', updateEditor);
  node('memory-form').addEventListener('submit', event => {
    event.preventDefault();
    if (!draft) return;
    if (!draft.note) draft.id = crypto.randomUUID();
    const notes = notesFromEditor();
    const problem = Collaboration.validateNotes(notes);
    if (problem) { warning('memory-warning', problem); return; }
    finish(notes, enabled.checked && draft.room.useMemory ? 'Memory shared in this room' : 'Memory saved locally');
  });
  remove.addEventListener('click', () => {
    if (draft.suggestion) { finish(draft.room.memories, 'Suggestion dismissed'); return; }
    if (!draft.note) return;
    if (!draft.confirming) {
      draft.confirming = true;
      remove.textContent = t('Confirm delete');
      warning('memory-warning', 'This removes the note from future requests. Earlier conversations are unchanged.');
      return;
    }
    finish(draft.room.memories.filter(m => m !== draft.note), 'Memory deleted');
  });

  function toggle(note) {
    const room = activeRoom();
    const notes = room.memories.map(item => item === note ? { ...Starters.localNote(item), example:false, enabled: !item.enabled } : item);
    if (!note.enabled && Collaboration.memorySize(notes) > Collaboration.memoryBudget) {
      notify('Active memory is full. Pause another note first.');
      return;
    }
    if (!commit(room, notes)) { notify(notSaved); return; }
    render();
    refresh(false);
    notify(note.enabled ? 'Kept locally' : room.useMemory ? 'Shared with this room' : 'Note enabled. Room sharing is paused.');
  }

  function openSettings() {
    settingsRoom = activeRoom();
    node('discussion-room').textContent = Starters.name(settingsRoom);
    node('discussion-limit').value = settingsRoom.maxCalls;
    node('discussion-memory').checked = settingsRoom.useMemory;
    node('discussion-suggest').checked = settingsRoom.suggestMemory;
    node('discussion-history').checked = settingsRoom.apiContext===true;
    warning('discussion-warning', '');
    settings.showModal();
  }
  node('discussion-form').addEventListener('submit', event => {
    event.preventDefault();
    if (settingsRoom !== activeRoom()) return;
    const { maxCalls, useMemory, suggestMemory, apiContext } = settingsRoom;
    if (node('discussion-memory').checked && Collaboration.memorySize(settingsRoom.memories) > Collaboration.memoryBudget) {
      warning('discussion-warning', 'Pause some notes before enabling room memory.');
      return;
    }
    settingsRoom.maxCalls = Collaboration.limitFor(node('discussion-limit').valueAsNumber);
    settingsRoom.useMemory = node('discussion-memory').checked;
    settingsRoom.suggestMemory = node('discussion-suggest').checked;
    settingsRoom.apiContext = node('discussion-history').checked;
    if (!persist()) {
      Object.assign(settingsRoom, { maxCalls, useMemory, suggestMemory, apiContext });
      warning('discussion-warning', notSaved);
      return;
    }
    settings.close();
    render();
    refresh(false);
    notify('Room settings saved');
  });

  // Keep a text selection intact long enough to save just the highlighted passage.
  document.addEventListener('pointerdown', event => {
    if (event.target.closest('[data-action="save-memory"]') && window.getSelection()?.toString()) event.preventDefault();
  });

  function handle(action, target) {
    if (action === 'close-dialog') target.closest('dialog')?.close();
    else if (action === 'room-settings') openSettings();
    else if (action === 'add-memory') openEditor();
    else if (action === 'edit-memory' || action === 'toggle-memory') {
      const note = activeRoom().memories.find(item => item.id === target.dataset.note);
      if (note) action === 'edit-memory' ? openEditor({ note }) : toggle(note);
    } else if (action === 'save-memory' || action === 'review-memory') {
      const source = sourceAt(target.dataset.message, target.dataset.card);
      if (!source) return true;
      const { entry, origin } = source;
      if (action === 'review-memory' && entry.suggestion) openEditor({ suggestion: entry, origin });
      else if (entry.text) {
        const selection = window.getSelection();
        const body = target.closest('article')?.querySelector('.message-body, .parallel-card-body');
        const selected = selection?.rangeCount && body?.contains(selection.getRangeAt(0).commonAncestorContainer) ? selection.toString().trim() : '';
        openEditor({ text: selected || entry.text, origin });
      }
    } else return false;
    return true;
  }
  return { render, handle };
}
