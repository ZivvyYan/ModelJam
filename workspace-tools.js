// Private room utilities. Downloads are built from public chat text, never
// from serialized application state (which can include local notes and drafts).
function downloadLocal(name,body,type='text/plain') {
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([body],{type:type+';charset=utf-8'}));
  a.download=name.replace(/[\\/:*?"<>|\x00-\x1f]/g,'-');
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href),30000);
}
function initWorkspaceTools() {
  const $=id=>document.getElementById(id);
  const edit=$('room-options-dialog'), search=$('room-search-dialog'), input=$('room-search-query');
  const draft=$('composer-input'), attachment=$('text-attachment');
  const results=$('search-results');
  let editing,lookup=[],fileRoom;
  function options() {
    editing=activeRoom();
    $('edit-room-name').value=Starters.name(editing);
    $('edit-room-purpose').value=editing.description||'';
    $('edit-purpose-shared').checked=editing.sharePurpose===true;
    $('export-transcript').disabled=!editing.messages.some(row=>['message','parallel'].includes(row.type));
    edit.showModal();
    $('edit-room-name').select();
  }
  edit.addEventListener('submit',event=>{
    event.preventDefault();
    if(!editing || editing!==activeRoom()) return;
    const title=$('edit-room-name').value.trim();
    if(!title) return $('edit-room-name').focus();
    const old={name:editing.name,description:editing.description,sharePurpose:editing.sharePurpose,starter:editing.starter};
    if(title!==Starters.name(editing)) {editing.name=title; editing.starter=false;}
    editing.description=$('edit-room-purpose').value.trim();
    editing.sharePurpose=$('edit-purpose-shared').checked;
    if(!persistRooms()) {Object.assign(editing,old);return;}
    edit.close();
    render();
  });
  function transcript(room) {
    const rows=[];
    room.messages.forEach((item,index)=>{
      if (item.type==='message') {
        const name=item.author==='user'?profileName():agents[item.author]?.name;
        if (name && item.text) rows.push({index,name,body:item.text});
      } else if (item.type==='parallel') {
        (item.cards||[]).forEach((card,at)=>{
          if(!card.text || card.status!=='done' || card.verdictOnly) return;
          const role=item.mode==='workflow'?Workflow.slotTitle(card,t):'';
          const name=[agents[card.agent]?.name,role].filter(Boolean).join(' / ');
          rows.push({index,name,body:card.text,card:at,step:item.stages?card.nodeIndex??at:null});
        });
      }
    });
    return rows;
  }
  $('export-transcript').addEventListener('click',()=>{
    // Indent each body as literal Markdown so embedded HTML, image references
    // and remote links in model output cannot fetch anything on preview.
    const lines=['# '+Starters.name(editing).replace(/[\\<>\[\]()*_#`!]/g,'\\$&')];
    for(const row of transcript(editing)) {
      lines.push('## '+row.name.replace(/[\\<>\[\]()*_#`!]/g,'\\$&'),
        String(row.body).split(/\r?\n/).map(s=>'    '+s).join('\n'));
    }
    downloadLocal('ModelJam - '+Starters.name(editing)+'.md',lines.join('\n\n')+'\n','text/markdown');
  });

  function filter() {
    const query=input.value.trim().toLocaleLowerCase();
    const rows=query?lookup.filter(row=>row.body.toLocaleLowerCase().includes(query)):lookup;
    results.innerHTML=rows.slice(0,100).map((row,n)=>{
      const pos=Math.max(0,row.body.toLocaleLowerCase().indexOf(query));
      const start=Math.max(0,pos-36), end=Math.min(row.body.length,pos+Math.min(query.length,70)+84);
      const excerpt=(start?'…':'')+row.body.slice(start,end)+(end<row.body.length?'…':'');
      return `<button type="button" data-hit="${n}"><strong>${esc(row.name)}</strong><span>${esc(excerpt)}</span></button>`;
    }).join('');
    results.scrollTop=0;
    results.onclick=event=>{
      const button=event.target.closest('[data-hit]');
      if(!button) return;
      const row=rows[Number(button.dataset.hit)];
      search.close();
      if(row.step!=null) {
        workflowViewer.open(activeRoom().messages[row.index],row.index);
        $('workflow-run').querySelector(`[data-output="${row.step}"]`)?.click();
        $('workflow-run').querySelector(`[data-output="${row.step}"]`)?.scrollIntoView({block:'nearest'});
        return;
      }
      const item=$('chat-content').querySelector(`[data-row="${row.index}"]`);
      const node=row.card!=null?item?.querySelector(`[data-reply-index="${row.card}"]`):item;
      if(!node) return;
      node.scrollIntoView({block:'center',behavior:'instant'});
      node.animate([{backgroundColor:'rgba(168,151,52,.2)'},{backgroundColor:'transparent'}],1200);
    };
    $('room-search-count').textContent=rows.length
      ? t(rows.length>100?'Showing the latest 100 matches':'{count} results',{count:rows.length})
      : t('No matching messages');
  }
  function find() {
    lookup=transcript(activeRoom()).reverse();
    input.value='';
    filter();
    search.showModal();
    input.focus();
  }
  input.addEventListener('input',filter);
  input.addEventListener('keydown',event=>{
    if(event.isComposing) return;
    if(event.key==='Enter') results.firstElementChild?.click();
    if(event.key==='ArrowDown') results.firstElementChild?.focus();
  });
  search.addEventListener('close',()=>{lookup=[];results.onclick=null;results.replaceChildren();});
  function attach() {
    fileRoom=activeRoom().id;
    attachment.value='';
    attachment.click();
  }
  attachment.addEventListener('change',async()=>{
    const file=attachment.files?.[0], roomId=fileRoom;
    if(!file) return;
    if(!attachment.accept.split(',').some(ext=>file.name.toLowerCase().endsWith(ext)) ||
      /^(?:\.env|id_rsa|credentials\.|secrets\.|auth\.|\.npmrc)/i.test(file.name))
      return showToast('Choose a text or source file without secrets.');
    if(file.size>48*1024) return showToast('Choose a file smaller than 48 KB.');
    try {
      const value=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
      if(!value.trim() || value.includes('\x00')) throw new Error();
      if(roomId!==activeRoom().id) return;
      const fence='`'.repeat(1+Math.max(2,...Array.from(value.matchAll(/`+/g),m=>m[0].length)));
      const label=file.name.replace(/[`\r\n]/g,'_');
      const block=fence+' '+label+'\n'+value+'\n'+fence+'\n';
      draft.value=(draft.value?draft.value+'\n\n':'')+block;
      draft.dispatchEvent(new Event('input',{bubbles:true}));
      draft.focus({preventScroll:true});
      draft.setSelectionRange(draft.value.length,draft.value.length);
      draft.scrollTop=draft.scrollHeight;
      showToast('File inserted into your draft. Review it before sending.');
    } catch {showToast('Choose a readable UTF-8 text file.');}
    finally {attachment.value='';}
  });
  return {options,find,attach};
}
