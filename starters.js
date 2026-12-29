// These starter prompts stay local. They are inserted into the composer only
// after a click, so opening a room cannot start a paid request.
const Starters = (() => {
  const rooms = [
    {
      id:'research', name:'Compare two options', icon:'layers', template:'debate',
      headline:'Which option fits better?',
      question:'I’m choosing between two options. Ask me about my priorities, then compare the cost, time and trade-offs and recommend one.',
      notes:[
        ['Priorities','Start with my must-haves and distinguish them from nice-to-haves.'],
        ['Trade-offs','Compare total cost, effort and risk on the same basis.'],
        ['Next step','End with one small step I can take today.']
      ]
    },
    {
      id:'paper', name:'Plan my week', icon:'folder', template:'team',
      headline:'What needs to happen this week?',
      question:'Ask me for my tasks and deadlines. Build a realistic five-day plan, leaving some time for unexpected work.',
      notes:[['Schedule','Leave time between tasks and keep evenings free.']]
    },
    {
      id:'code', name:'Polish an email', icon:'message', template:'review',
      headline:'How should this email sound?',
      question:'Help me rewrite an email. Keep my meaning, make the request clear and suggest a short subject line. Here is my draft:\n',
      notes:[['Tone','Use a friendly, direct tone and keep the message concise.']]
    }
  ];
  const byId = id=>rooms.find(entry=>entry.id===id);
  const entry = room => room.starter ? byId(room.id) : null;
  const name = room => entry(room)?.name === room.name ? t(room.name) : room.name;
  const defaults = () => rooms.map(({id,name,icon,notes})=>({
    id,name,icon,starter:true,description:'',unread:0,messages:[],
    memories:notes.map(([title,copy],i)=>({title,copy,example:true,enabled:false,pinned:i===0}))
  }));
  function localNote(note) {
    return note?.example && !note.enabled ? {...note,title:t(note.title),copy:t(note.copy)} : note;
  }

  // Match only the bundled sample prefix of a legacy room. Keep all later
  // messages, custom titles, user-edited notes, assignments and room settings.
  const legacy = {
    "research": {
      "name": 1104705828,
      "description": 1733649419,
      "memories": [
        3046186681,
        2518659653,
        3077378053
      ],
      "messages": 2135446193,
      "count": 5
    },
    "paper": {
      "name": 1282351599,
      "description": 1608389224,
      "memories": [
        2496468536
      ],
      "messages": 3432649019,
      "count": 3
    },
    "code": {
      "name": 1641971455,
      "description": 1812499174,
      "memories": [
        916226641
      ],
      "messages": 2461672910,
      "count": 2
    }
  };
  const signature = value=>[...String(value)].reduce((h,c)=>Math.imul(h^c.codePointAt(0),16777619)>>>0,2166136261);
  function migrate(room) {
    const seed = byId(room.id);
    if (!seed || room.starter !== undefined) return;
    const record = legacy[room.id];
    const prefix = room.messages?.slice(0,record.count) || [];
    const sameName = signature(room.name)===record.name;
    const sameDescription = signature(room.description)===record.description;
    const bundled = prefix.length === record.count && signature(JSON.stringify(
      prefix.map(m=>m.text || m.label || m.cards?.map(c=>c.text))))===record.messages;
    if (!sameName && !sameDescription && !bundled) return;
    room.starter = sameName;
    if (sameName) {room.name=seed.name;room.icon=seed.icon;}
    if (sameDescription) room.description='';
    if (bundled) room.messages.splice(0,record.count);
    if (bundled && !room.messages.length) room.unread=0;
    for (const note of room.memories || []) {
      if (note.enabled || note.updatedAt || note.origin) continue;
      const i=record.memories.indexOf(signature(note.title+'\n'+note.copy));
      if (i<0) continue;
      const [title,copy]=seed.notes[i];
      Object.assign(note,{title,copy,example:true});
    }
  }
  return {entry,defaults,name,localNote,migrate};
})();
