const BASE='https://jbyzyqpyvclloeqbzzkv.supabase.co', KEY='sb_publishable_MlpHNE_98ERST415vY2XhA_3HsFGGw6';

const $=id=>document.getElementById(id);
const pad=n=>String(n).padStart(2,'0');
const iso=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const M=['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'];
const W={a:1,an:1,one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10};
const MR='(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';

function findDate(s){
  s=s.toLowerCase();
  const now=new Date();now.setHours(12,0,0,0);
  const back=n=>{const d=new Date(now);d.setDate(d.getDate()-n);return d};
  const make=(y,m,day)=>{
    let yr=y?+y:now.getFullYear();if(yr<100)yr+=2000;
    let d=new Date(yr,m,+day,12);
    if(!y&&d>now)d=new Date(yr-1,m,+day,12);
    return d.getDate()===+day&&d.getMonth()===m?d:null;
  };
  let x;
  if(x=s.match(/\b(\d{4})-(\d\d?)-(\d\d?)\b/))return make(x[1],x[2]-1,x[3]);
  if(x=s.match(/\b(\d\d?)[\/.-](\d\d?)[\/.-](\d{4}|\d\d)\b/))return make(x[3],x[2]-1,x[1]);
  if(x=s.match(new RegExp('\\b(\\d\\d?)(?:st|nd|rd|th)?\\s+(?:of\\s+)?'+MR+'\\b,?\\s*(\\d{4})?')))return make(x[3],M.indexOf(x[2].slice(0,3)),x[1]);
  if(x=s.match(new RegExp('\\b'+MR+'\\s+(\\d\\d?)(?:st|nd|rd|th)?\\b,?\\s*(\\d{4})?')))return make(x[3],M.indexOf(x[1].slice(0,3)),x[2]);
  if(x=s.match(/\b(\d+|a|an|one|two|three|four|five|six|seven|eight|nine|ten)\s+(day|week|month)s?\s+(?:ago|back|before)\b/)){
    const n=W[x[1]]||+x[1];
    if(x[2]!=='month')return back(n*(x[2]==='week'?7:1));
    const d=new Date(now);d.setDate(1);d.setMonth(d.getMonth()-n);
    d.setDate(Math.min(now.getDate(),new Date(d.getFullYear(),d.getMonth()+1,0).getDate()));
    return d;
  }
  if(/\bday before yesterday\b/.test(s))return back(2);
  if(/\byesterday\b/.test(s))return back(1);
  if(x=s.match(/\blast\s+(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/)){
    const t=['sunday','monday','tuesday','wednesday','thursday','friday','saturday'].indexOf(x[1]);
    return back((now.getDay()-t+7)%7||7);
  }
  return null;
}
const nice=s=>new Date(s+'T12:00').toLocaleDateString('en-IN',{weekday:'short',day:'numeric',month:'short',year:'numeric'});

function drawTodos(){
  calendar();
  const box=$('todos');box.textContent='';
  for(const t of [...todos].sort((a,b)=>a.done-b.done||a.made-b.made)){
    if(selectedDay&&taskDay(t)!==selectedDay)continue;
    const r=el('div','',box);r.className='row';r.style.flexWrap='nowrap';
    const l=el('label','',r);l.style.cssText='flex:1;min-width:0;overflow-wrap:anywhere';
    const c=el('input','',l);c.type='checkbox';c.checked=t.done;c.style.marginRight='.6rem';
    const s=el('span',t.text,l);if(t.done){s.style.textDecoration='line-through';s.className='mut'}
    c.onchange=()=>putTodo({...t,done:c.checked});
    const x=el('button','✕',r);x.setAttribute('aria-label','Delete to-do');x.onclick=()=>putTodo(t,true);
  }
}
function dateRange(start,end,format=nice){
  return end ? shortDate(start)+' to '+shortDate(end) : format(start);
}
function bindRange(from,to){
  const sync=()=>{to.min=from.value||iso(new Date())};
  from.addEventListener('input',sync);
  to.addEventListener('focus',sync);
  sync();
  return sync;
}
const syncNote=bindRange($('date'),$('dateEnd'));
const syncChat=bindRange($('chatDate'),$('chatDateEnd'));
const syncPhoto=bindRange($('photoDate'),$('photoDateEnd'));
const syncUpload=bindRange($('uploadDate'),$('uploadDateEnd'));
function refresh(){
  const found=findDate($('text').value);
  if(!manual)$('date').value=iso(found||new Date());
  syncNote();
  $('hint').textContent=$('dateEnd').validity.valid
    ? 'Will save under '+dateRange($('date').value||iso(new Date()),$('dateEnd').value)
    : 'To must be on or after From.';
}
function reset(){$('dateEnd').value='';$('text').value='';$('picked').textContent='';cur={};manual=false;refresh()}
function el(tag,text,parent){const e=document.createElement(tag);e.textContent=text;parent.appendChild(e);return e}
function render(){
  const q=$('find').value.toLowerCase(),list=$('list');list.textContent='';
  const shown=notes.filter(n=>n.text||!n.photo).filter(n=>(n.text+' '+nice(n.date)+' '+dateRange(n.date,n.end_date)).toLowerCase().includes(q)).sort((a,b)=>b.date.localeCompare(a.date)||b.made-a.made);
  if(!shown.length)el('p',q?'No notes match.':'No notes yet. Write your first one above.',list).className='mut';
  let day='',year='';
  if(asList){
    for(const n of shown){
      const y=n.date.slice(0,4);
      if(y!==year){year=y;el('h2',y,list)}
      const label=dateRange(n.date,n.end_date,shortDate);
      if(label!==day){day=label;el('b',label,list).style.cssText='display:block;margin-top:.6rem'}
      el('div',(n.text.split('\n')[0]||'Photo')+(n.photo?' 📷':''),list).style.overflowWrap='anywhere';
    }
    return;
  }
  for(const n of shown){
    const label=dateRange(n.date,n.end_date);
    if(label!==day){day=label;el('h2',label,list)}
    const a=el('article','',list);el('p',n.text,a);
    if(n.photo)showPhoto(n,a);
    const r=el('div','',a);r.className='row';
    el('button','Edit',r).onclick=async()=>{
      if(!await flush()||cur.dirty)return;
      const saved=notes.find(x=>x.id===n.id);
      if(!saved)return;
      cur={id:n.id,made:saved.made,photo:saved.photo};
      manual=true;$('text').value=saved.text;$('date').value=saved.date;$('dateEnd').value=saved.end_date||'';refresh();$('text').focus();scrollTo(0,0);
    };
    const move=el('button','Move to Chats',r);
    move.onclick=async()=>{
      if(!confirm('Move this note and any attached photo to Chats? It will leave Notes and Photos.'))return;
      if(!await flush()||cur.dirty)return;
      move.disabled=true;
      if(cur.id===n.id)reset();
      try{
        const [updated]=await request(table+'?kind=eq.note&id=eq.'+encodeURIComponent(n.id),'PATCH',{kind:'chat'});
        if(!updated)throw Error();
        notes=notes.filter(x=>x.id!==n.id);
        chats.push(updated);drawChats();render();statusText('Moved to Chats.');
      }catch{move.disabled=false;statusText('Could not move this note. Refresh and check again.')}
    };
    const del=el('button','Delete',r);
    del.onclick=async()=>{
      if(!confirm('Permanently delete this entry and its photo?'))return;
      del.disabled=true;
      try{
        await queue;
        const saved=notes.find(x=>x.id===n.id);
        await remove(n.id);
        if(cur.id===n.id){clearTimeout(timer);reset()}
        notes=notes.filter(x=>x.id!==n.id);render();
        statusText('Deleted');
        if(saved?.photo)await discard(saved.photo);
      }catch{statusText('Could not delete this entry. Try again.');del.disabled=false}
    };
  }
}

let notes=[],todos=[],cur={},manual=false,timer,queue=Promise.resolve(true),asList=false;
let session,renewing;
const statusText=s=>$('status').textContent=s;
const table='/rest/v1/diary_items';
const bucket='/storage/v1/object/diary-photos/';
const path=name=>session.user.id+'/'+name;
const uuid=()=>crypto.randomUUID();
let pendingWrites=0;
async function request(endpoint,method='GET',body,auth=true){
  if(method!=='GET')pendingWrites++;
  try{return await sendRequest(endpoint,method,body,auth)}
  finally{if(method!=='GET')pendingWrites--}
}
async function sendRequest(endpoint,method,body,auth){
  if(auth && session.expires_at*1000<Date.now()+60000){
    renewing??=renewSession().finally(()=>renewing=null);
    await renewing;
  }
  const blob=body instanceof Blob;
  const headers={apikey:KEY};
  if(auth&&unlockKey)headers['x-diary-unlock']=unlockKey;
  if(auth)headers.Authorization='Bearer '+session.access_token;
  if(body)headers['Content-Type']=blob?'image/jpeg':'application/json';
  if(endpoint===table&&method==='POST')headers.Prefer='resolution=merge-duplicates,return=minimal';
  if(method==='PATCH')headers.Prefer='return=representation';
  if(blob)headers['cache-control']='no-store';
  const res=await fetch(BASE+endpoint,{method,headers,cache:'no-store',credentials:'omit',
    body:blob?body:JSON.stringify(body)});
  if(!res.ok)throw Error(String(res.status));
  if(res.headers.get('content-type')?.startsWith('image/'))return res.blob();
  const text=await res.text();return text?JSON.parse(text):null;
}
const saveItem=item=>request(table,'POST',{...item,owner_id:session.user.id});
const remove=id=>request(table+'?id=eq.'+encodeURIComponent(id),'DELETE');
async function discard(name,report=statusText){
  try{await request('/storage/v1/object/diary-photos','DELETE',{prefixes:[path(name)]})}
  catch{report('The old photo could not be removed from private storage.')}
}
function showPhoto(n,a){
  const b=el('button','View photo',a);
  b.onclick=async()=>{
    b.disabled=true;
    try{
      const blob=await request('/storage/v1/object/authenticated/diary-photos/'+path(n.photo));
      const i=document.createElement('img');i.alt='Photo from '+nice(n.date);
      const url=URL.createObjectURL(blob);i.src=url;
      try{await i.decode()}finally{URL.revokeObjectURL(url)}
      b.replaceWith(i);
    }catch{b.textContent='Retry photo';b.disabled=false}
  };
}
async function readRows(filter=''){
  let all=[];
  for(let offset=0;;){
    const rows=await request(table+'?'+filter+'order=id.asc&limit=200&offset='+offset);
    all.push(...rows);offset+=rows.length;if(rows.length<200)break;
  }
  return all;
}
async function loadItems(){
  if(!unlockKey)throw Error('Locked');
  const all=await readRows();
  if(!unlockKey||closing)throw Error('Locked');
  notes=all.filter(n=>n.kind==='note');todos=all.filter(n=>n.kind==='todo');
  groups=all.filter(n=>n.kind==='list_group');
  items=all.filter(n=>n.kind==='list');
  chats=all.filter(n=>n.kind==='chat');
  drawChats();drawLists();render();drawTodos();
}
async function putTodo(t,del){
  try{
    if(del)await remove(t.id);else await saveItem({...t,kind:'todo'});
    todos=todos.filter(o=>o.id!==t.id);if(!del)todos.push(t);
    drawTodos();$('taskStatus').textContent='';return true;
  }catch{drawTodos();$('taskStatus').textContent='Task change was not saved. Try again.';return false}
}
$('tform').onsubmit=async e=>{
  e.preventDefault();const text=$('task').value.trim();if(!text)return;
  $('task').disabled=true;
  if(await putTodo({id:uuid(),text,done:false,date:selectedDay||iso(new Date()),made:Date.now()}))$('task').value='';
  $('task').disabled=false;
};
async function write(c,text,date,file,endDate){
  c.id??=uuid();c.made??=Date.now();
  const old=c.photo;
  try{
    statusText('Saving…');
    if(file&&file!==c.uploaded){
      const photo=uuid()+'.jpg';
      await request(bucket+path(photo),'POST',await shrink(file));
      c.uploaded=file;c.pending=photo;
    }
    const item={...notes.find(n=>n.id===c.id),id:c.id,kind:'note',text,date,end_date:endDate,made:c.made,photo:c.pending||old||null};
    await saveItem(item);
    c.photo=item.photo;c.pending=null;
    if(file===c.file)c.file=null;
    notes=notes.filter(n=>n.id!==c.id).concat(item);render();
    statusText('Saved to private cloud ✓');
    if(!text&&item.photo)statusText('Saved in Photos ✓');
    if(old&&old!==c.photo)await discard(old);
    return true;
  }catch{c.dirty=true;statusText('Not saved. Check your connection and tap Done to retry.');return false}
}
function flush(){
  clearTimeout(timer);
  const c=cur,text=$('text').value.trim(),file=c.file,date=$('date').value||iso(new Date());
  if(!c.dirty)return queue;
  if(!text&&!file&&!c.photo){c.dirty=false;return queue;}
  const endDate=$('dateEnd').value||null;
  syncNote();
  if(!$('date').validity.valid||!$('dateEnd').validity.valid){
    statusText('Not saved. Check the dates. To must be on or after From.');
    return Promise.resolve(false);
  }
  c.dirty=false;
  return queue=queue.then(()=>write(c,text,date,file,endDate));
}
function changed(){cur.dirty=true;clearTimeout(timer);timer=setTimeout(flush,1200)}
$('save').onclick=async()=>{const c=cur;if(await flush()&&cur===c&&!c.dirty)reset()};
$('text').oninput=()=>{refresh();changed()};
$('dateEnd').oninput=()=>{refresh();changed()};
$('date').oninput=()=>{manual=true;refresh();changed()};
$('find').oninput=render;
$('view').onclick=()=>{asList=!asList;$('view').textContent=asList?'Show full notes':'Show as list';render()};
document.addEventListener('visibilitychange',()=>{if(document.hidden&&session)flush()});
for(const [btn,id] of [['bcam','cam'],['bgal','photo']]){
  $(btn).onclick=()=>$(id).click();
  $(id).onchange=async()=>{
    const f=$(id).files[0];$(id).value='';if(!f)return;
      if(!f.type.startsWith('image/'))return statusText('Choose an image.');
      if((cur.photo||cur.file)&&!confirm('Replace the photo on this entry?'))return;
      cur.file=f;
    $('picked').textContent=f.name;changed();
  };
}
async function shrink(f){
  const u=URL.createObjectURL(f),i=new Image();i.src=u;
  try{await i.decode()}finally{URL.revokeObjectURL(u)}
  const k=Math.min(1,1600/Math.max(i.width,i.height)),c=document.createElement('canvas');
  c.width=Math.round(i.width*k);c.height=Math.round(i.height*k);
  c.getContext('2d').drawImage(i,0,0,c.width,c.height);
  return new Promise((ok,no)=>c.toBlob(b=>b?ok(b):no(Error('photo')),'image/jpeg',.82));
}
function legacy(){
  const rows=[];
  for(const [key,kind] of [['diary','note'],['todos','todo']]){
    try{
      for(const item of JSON.parse(localStorage.getItem(key)||'[]')){
        if(!item.id||typeof item.text!=='string')continue;
        rows.push({kind,id:'legacy-'+kind+'-'+item.id,text:item.text,made:item.made||Date.now(),
          date:kind==='note'?item.date:null,done:!!item.done});
      }
    }catch{}
  }
  return rows;
}
$('import').onclick=async()=>{
  if(!confirm('Copy notes and tasks from this browser to '+session.user.email+'? The original copies will remain on this device.'))return;
  $('import').disabled=true;
  try{
    const existing=new Set([...notes,...todos].map(x=>x.id));
    for(const row of legacy())if(!existing.has(row.id))await saveItem(row);
    await loadItems();$('import').hidden=true;statusText('Import complete.');
  }catch{statusText('Import incomplete. Try again.')}
  finally{$('import').disabled=false}
};
$('login').onsubmit=async e=>{
  e.preventDefault();
  const signup=e.submitter===$('signup');
  const credentials={email:$('email').value.trim(),password:$('password').value};
  const message=s=>$('message').textContent=s;
  $('enter').disabled=$('signup').disabled=true;
  message(signup?'Creating account…':'Signing in…');
  try{
    if(signup){
      // Email confirmation only. Discard the challenge secret and require a fresh password sign-in.
      const challenge=crypto.getRandomValues(new Uint8Array(32));
      credentials.code_challenge=btoa(String.fromCharCode(...challenge)).replaceAll('+','-').replaceAll('/','_').replaceAll('=','');
      credentials.code_challenge_method='s256';
      await request('/auth/v1/signup?redirect_to='+encodeURIComponent(location.origin+'/diary/'),'POST',credentials,false);
      message('Check your email and tap the confirmation link. Return here to sign in even if the link opens a blank or unavailable page.');
      return;
    }
    session=await request('/auth/v1/token?grant_type=password','POST',credentials,false);
    remember=$('remember').checked;
    if(remember)persist(session);else forget();
    await startPlanner();
  }catch(e){
    message(e.message==='429'?'Too many attempts. Please wait and try again.':session?'Could not load your diary. Try again.':signup?'Could not create an account. Use your Supabase team email and a strong password.':'Check your connection, confirmed email and password.');
    session=null;
  }finally{$('enter').disabled=$('signup').disabled=false}
};
$('logout').onclick=async()=>{
  if($('chatFields').disabled)return;
  if(chatDirty&&!confirm('Sign out and discard unsaved chat changes?'))return;
  if(!await flush()&&!confirm('Unsaved changes will be lost. Sign out anyway?'))return;
  forget();$('diary').hidden=true;
  try{await request('/auth/v1/logout?scope=local','POST')}catch{}
  location.reload();
};
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});

let items=[],groups=[],renaming=null;
const listStatus=message=>$('listStatus').textContent=message;
const itemDate=item=>item.date||iso(new Date(item.made));
function shortDate(date){
  const [y,m,d]=date.split('-');
  return Number(d)+'/'+Number(m)+'/'+y.slice(-2);
}
function nameList(group){
  renaming=group;
  $('nameHeading').textContent=group?'Rename list':'New list';
  $('listName').value=group?.text||'';
  $('listName').placeholder='List '+(groups.length+1);
  $('saveName').textContent=group?'Save':'Create list';
  $('nameError').textContent='';
  $('nameDialog').showModal();$('listName').focus();
}
$('newList').onclick=()=>nameList(null);
$('cancelName').onclick=()=>$('nameDialog').close();
$('nameForm').onsubmit=async e=>{
  e.preventDefault();
  const group={id:renaming?.id||uuid(),made:renaming?.made??Date.now(),kind:'list_group',
    text:$('listName').value.trim()||renaming?.text||$('listName').placeholder};
  $('saveName').disabled=true;
  try{
    await saveItem(group);
    groups=groups.filter(g=>g.id!==group.id).concat(group);
    $('nameDialog').close();drawLists(group.id);
  }catch{$('nameError').textContent='Could not save this list. Try again.'}
  finally{$('saveName').disabled=false}
};
function drawLists(active){
  const root=$('listGroups');root.replaceChildren();
  const ids=new Set(groups.map(g=>g.id));
  const grouped=new Map(groups.map(g=>[g.id,[]]));
  for(const item of items){
    const id=ids.has(item.list_id)?item.list_id:'original';
    if(!grouped.has(id))grouped.set(id,[]);
    grouped.get(id).push(item);
  }
  const all=[...groups].sort((a,b)=>b.made-a.made);
  if(!ids.has('original')&&(!all.length||grouped.has('original')))
    all.push({id:'original',made:0,text:'My list'});
  for(const group of all){
    const card=el('section','',root);card.className='listCard';
    const head=el('header','',card);el('h3',group.text,head);
    const editing=active===group.id;
    const pencil=el('button',editing?'Done':'',head);
    if(!editing){
      pencil.className='pencil';
      pencil.setAttribute('aria-label','Add or edit items in '+group.text);
      pencil.innerHTML='<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M3 21l5-1L21 7l-4-4L4 16Z M14 6l4 4"/></svg>';
    }
    pencil.onclick=()=>drawLists(editing?null:group.id);
    const rows=(grouped.get(group.id)||[]).sort((a,b)=>itemDate(b).localeCompare(itemDate(a))||a.made-b.made||a.id.localeCompare(b.id));
    const ol=el('ol','',card);
    if(!rows.length&&!editing)el('div','Tap the pencil to add your first item.',card).className='mut';
    let current=null;
    for(const item of rows){
      const li=el('li','',ol);
      const date=itemDate(item);
      el('time',dateRange(date,item.end_date,shortDate),li).dateTime=date;
      el('span',' - '+item.text,li);
      if(!editing)continue;
      const actions=el('div','',li);actions.className='actions';
      el('button','Edit',actions).onclick=()=>{
        current=item;text.value=item.text;when.value=date;until.value=item.end_date||'';syncList();save.textContent='Save';text.focus();
      };
      const del=el('button','Delete',actions);
      del.onclick=async()=>{
        if(!confirm('Delete this item?'))return;
        del.disabled=true;
        try{
          await remove(item.id);
          items=items.filter(i=>i.id!==item.id);li.remove();
          if(current===item)resetRow();
        }catch{del.disabled=false;notice.textContent='Could not delete. Try again.'}
      };
    }
    if(!editing)continue;
    const form=el('form','',card);
    const text=el('input','',form);text.placeholder='Add an item';text.required=true;
    text.setAttribute('aria-label','List item');text.autocomplete='off';
    const dates=el('div','',form);dates.className='dates';
    const when=el('input','',el('label','From',dates));when.type='date';when.min='0001-01-01';when.max='9999-12-31';
    when.id='itemFrom';
    const until=el('input','',el('label','To (optional)',dates));
    until.type='date';until.id='itemTo';until.max='9999-12-31';
    const syncList=bindRange(when,until);
    const controls=el('div','',form);controls.className='row';
    const save=el('button','Add',controls);save.className='primary';
    const rename=el('button','Rename list',controls);rename.type='button';rename.onclick=()=>nameList(group);
    const notice=el('div','',form);notice.className='mut';notice.setAttribute('role','status');
    let manualDate=false;
    function resetRow(){
      current=null;text.value='';save.textContent='Add';manualDate=false;when.value=iso(new Date());until.value='';syncList();
    }
    resetRow();
    when.oninput=()=>{manualDate=true};
    text.oninput=()=>{
      if(!manualDate&&!current)when.value=iso(findDate(text.value)||new Date());
      syncList();
    };
    form.onsubmit=async e=>{
      e.preventDefault();
      if(!text.value.trim()||save.disabled)return;
      const item={id:current?.id||uuid(),kind:'list',list_id:group.id,
        made:current?.made??Date.now(),date:when.value||iso(new Date()),end_date:until.value||null,text:text.value.trim()};
      for(const control of card.querySelectorAll('button,input'))control.disabled=true;
      notice.textContent='Saving…';
      try{
        await saveItem(item);
        items=items.filter(i=>i.id!==item.id).concat(item);
        drawLists(group.id);
      }catch{
        for(const control of card.querySelectorAll('button,input'))control.disabled=false;
        notice.textContent='Not saved. Try again.';
      }
    };
    requestAnimationFrame(()=>{if(text.isConnected)text.focus()});
  }
}

const photoDay=n=>n.photo_date||n.date;
const photoEnd=n=>n.photo_date?n.photo_end_date:n.end_date;
const photoRange=n=>dateRange(photoDay(n),photoEnd(n));
let selectedPhoto;
function editPhoto(n){
  selectedPhoto=n;
  $('photoGroup').value=n.photo_group||'';
  $('photoTitle').value=n.photo_title||'';
  $('photoSubtitle').value=n.photo_subtitle||'';
  $('photoStory').value=n.photo_story||'';
  $('photoDate').value=photoDay(n);$('photoDateEnd').value=photoEnd(n)||'';syncPhoto();
  $('photoError').textContent='';
  $('photoDialog').showModal();
  if(stories)$('photoStory').focus();
}
$('cancelPhoto').onclick=()=>$('photoDialog').close();
$('photoForm').onsubmit=async e=>{
  e.preventDefault();
  const n=selectedPhoto;
  const fields={photo_group:$('photoGroup').value.trim()||null,photo_title:$('photoTitle').value.trim()||null,
    photo_story:$('photoStory').value.trim()||null,
      photo_subtitle:$('photoSubtitle').value.trim()||null,photo_date:$('photoDate').value,photo_end_date:$('photoDateEnd').value||null};
  fields.photo_ungrouped=!!n.photo_ungrouped&&!fields.photo_group&&fields.photo_date===photoDay(n)&&fields.photo_end_date===(photoEnd(n)||null);
  $('savePhoto').disabled=true;
  try{
    const [updated]=await request(table+'?kind=eq.note&id=eq.'+encodeURIComponent(n.id)+'&photo=eq.'+encodeURIComponent(n.photo),'PATCH',fields);
    if(!updated)throw Error();
    notes=notes.map(row=>row.id===n.id?updated:row);
    $('photoDialog').close();drawGallery();photoStatus('Photo details saved.');
  }catch{$('photoError').textContent='Could not update this photo. Please try again.'}
  finally{$('savePhoto').disabled=false}
};
const photoStatus=message=>$('photoStatus').textContent=message;
const previews=new IntersectionObserver(entries=>{
  for(const entry of entries)if(entry.isIntersecting){
    previews.unobserve(entry.target);
    entry.target.loadImage();
  }
},{rootMargin:'160px'});
let grouped=false,stories=false,albumKey=null;
function album(n){
  const name=n.photo_group?.trim();
  if(name)return 'name:'+name;
  if(n.photo_ungrouped)return null;
  const end=photoEnd(n);
  return end&&end!==photoDay(n)?'dates:'+photoDay(n)+'/'+end:null;
}
let selecting=false,groupBusy=false;
const chosen=new Set();
function stopSelecting(){
  selecting=false;chosen.clear();$('targetGroup').value='';
  $('groupPicker').hidden=true;
}
$('startGroup').onclick=()=>{
  $('uploadDetails').open=true;
  $('uploadGroup').focus();
};
$('groupExisting').onclick=()=>{
  selecting=true;chosen.clear();albumKey=null;
  $('groupPicker').hidden=false;drawGallery();$('targetGroup').focus();
};
$('cancelGroup').onclick=()=>{stopSelecting();drawGallery()};
function countSelected(){
  $('assignGroup').textContent='Group selected ('+chosen.size+')';
  $('assignGroup').disabled=!chosen.size;
}
$('groupPicker').onsubmit=e=>{
  e.preventDefault();
  const name=$('targetGroup').value.trim();
  if(!name){$('targetGroup').focus();return}
  const entries=notes.filter(n=>n.photo&&chosen.has(n.id));
  if(entries.some(n=>album(n)&&album(n)!=='name:'+name)&&
    !confirm('Move the selected photos out of their previous groups and into “'+name+'”?'))return;
  changeGroup('assign',entries,name);
};
function albumActions(parent,entries){
  const first=entries[0],name=first.photo_group||photoRange(first);
  const count=entries.length,attached=entries.filter(n=>n.text).length;
  const actions=el('div','',parent);actions.className='groupRow row albumActions';
  const add=el('button','Add to group',actions);
  add.onclick=()=>{
    const named=!!first.photo_group;
    $('uploadDetails').open=true;
    $('uploadGroup').value=first.photo_group||'';
    if(!named){
      $('uploadDate').value=photoDay(first);$('uploadDateEnd').value=photoEnd(first);syncUpload();
    }
    $('uploadDetails').scrollIntoView({block:'start'});
    $('uploadGroup').focus({preventScroll:true});
    photoStatus('Group selected. Check the details, then tap Add photos to choose one or more.');
  };
  const split=el('button','Ungroup',actions);
  split.onclick=()=>{
    if(confirm('Ungroup “'+name+'”? Keep all '+count+' photos, dates, stories and notes.'))
      changeGroup('ungroup',entries);
  };
  if(count===attached)return;
  const total=count-attached;
  const del=el('button','Delete group ('+total+')',actions);del.className='deleteGroup';
  del.onclick=()=>{
    const kept=attached?'\n'+attached+' attached to notes will be kept outside the group.':'';
    if(confirm('Delete “'+name+'”?\nPermanently delete '+total+' photo'+(total===1?'':'s')+' and associated photo stories from every view.'+kept+'\nThis cannot be undone.'))
      changeGroup('delete',entries);
  };
}
async function changeGroup(operation,entries,name=null){
  if(!entries.length||groupBusy||!unlockKey||closing)return;
  if(pendingWrites||$('logout').disabled||cur.dirty){
    photoStatus('Wait for changes to finish saving, then try again.');return;
  }
  const members=entries.map(n=>({id:n.id,photo:n.photo,attached:!!n.text,name:n.photo_group??null,
    start:photoDay(n),finish:photoEnd(n)??null,loose:!!n.photo_ungrouped}));
  groupBusy=true;pendingWrites++;
  $('photosPage').inert=true;$('logout').disabled=true;
  photoStatus('Updating group…');
  try{
    const result=await request('/rest/v1/rpc/change_photo_group','POST',{operation,members,group_name:name});
    const ids=new Set(entries.map(n=>n.id));
    const removed=new Set(operation==='delete'?entries.filter(n=>!n.text).map(n=>n.id):[]);
    notes=notes.filter(n=>!removed.has(n.id)).map(n=>ids.has(n.id)?
      {...n,photo_group:name,photo_ungrouped:operation!=='assign'}:n);
    if(removed.has(cur.id)){clearTimeout(timer);reset()}
    stopSelecting();albumKey=name?'name:'+name:null;
    let message=operation==='assign'?'Photos grouped.':operation==='ungroup'?'Ungrouped. All photos kept.':'Group deleted. Photos removed: '+removed.size+'.';
    for(let i=0;i<result.files.length;i+=100){
      const prefixes=result.files.slice(i,i+100).map(path);
      try{await request('/storage/v1/object/diary-photos','DELETE',{prefixes})}
      catch{message='Group removed from Diary. Some files may still be in cloud storage.'}
    }
    if(!closing&&unlockKey){render();photoStatus(message)}
  }catch{
    photoStatus('Could not confirm the group change. Reopen Diary to check before trying again.');
  }finally{
    groupBusy=false;pendingWrites--;
    $('photosPage').inert=false;$('logout').disabled=false;
    if(unlockKey&&!closing&&currentPage==='photos')drawGallery();
  }
}
function photoMode(mode){
  stopSelecting();
  stories=mode==='stories';grouped=mode===true;albumKey=null;drawGallery();
}
$('daily').onclick=()=>photoMode(false);
$('stories').onclick=()=>photoMode('stories');
$('grouped').onclick=()=>photoMode(true);
function drawGallery(){
  previews.disconnect();
  const gallery=$('gallery');gallery.replaceChildren();
  gallery.classList.toggle('stories',stories);
  $('storyHelp').hidden=!stories;$('groupHelp').hidden=stories;
  $('stories').setAttribute('aria-pressed',String(stories));
  $('daily').setAttribute('aria-pressed',String(!grouped&&!stories));
  $('grouped').setAttribute('aria-pressed',String(grouped));
  const photos=notes.filter(n=>n.photo).sort((a,b)=>photoDay(b).localeCompare(photoDay(a))||b.made-a.made);
  $('photoTitles').replaceChildren();
  for(const title of new Set(photos.map(n=>n.photo_title?.trim()).filter(Boolean)))
    el('option','',$('photoTitles')).value=title;
  $('groupNames').replaceChildren();
  for(const name of new Set(photos.map(n=>n.photo_group).filter(Boolean)))
    el('option','',$('groupNames')).value=name;
  if(!photos.length)el('p','No photos yet.',gallery).className='groupRow';
  const albums=new Map();
  for(const n of photos){
    const key=album(n);
    if(!key)continue;
    if(!albums.has(key))albums.set(key,[]);
    albums.get(key).push(n);
  }
  const heading=text=>{el('h3',text,gallery).className='groupRow'};
  let shown=photos;
  if(grouped&&albumKey&&!albums.has(albumKey))albumKey=null;
  $('groupTools').hidden=!grouped||selecting||!!albumKey;
  $('groupExisting').disabled=!photos.length;
  if(selecting){
    countSelected();
    heading('Select photos from any group');
  }else if(grouped&&albumKey){
    const back=el('button','← All groups',gallery);back.className='groupRow';
    back.onclick=()=>photoMode(true);
    shown=albums.get(albumKey);
    heading(shown[0].photo_group||photoRange(shown[0]));
    albumActions(gallery,shown);
  }else if(grouped){
    for(const [key,members] of albums){
      const first=members[0];
      const cover=el('button','',gallery);cover.className='album groupRow';
      const info=el('span','',cover);
      el('strong',first.photo_group||photoRange(first),info);
      const start=photoDay(members.at(-1));
      const end=members.reduce((last,n)=>[last,photoEnd(n)||photoDay(n)].sort()[1],start);
      el('small',(first.photo_group?dateRange(start,start===end?null:end)+' · ':'')+
        members.length+(members.length===1?' photo':' photos'),info).className='mut';
      el('span','›',cover).style.flex='none';
      cover.onclick=()=>{albumKey=key;drawGallery()};
      cover.loadImage=async()=>{
        try{
          const blob=await request('/storage/v1/object/authenticated/diary-photos/'+path(first.photo));
          if(!cover.isConnected)return;
          const img=new Image(),url=URL.createObjectURL(blob);
          img.alt='';img.src=url;
          try{await img.decode()}finally{URL.revokeObjectURL(url)}
          cover.prepend(img);
        }catch{}
      };
      previews.observe(cover);
    }
    shown=photos.filter(n=>!album(n));
    if(shown.length)heading('Single photos');
  }
  // Preserve newest-first order within each title and place unlabelled photos last.
  const sections=new Map();
  if(stories){
    const untitled=[];
    for(const photo of shown){
      const title=photo.photo_title?.trim();
      if(!title){untitled.push(photo);continue}
      if(!sections.has(title))sections.set(title,[]);
      sections.get(title).push(photo);
    }
    if(untitled.length)sections.set(null,untitled);
  }else sections.set(null,shown);
  let day;
  for(const [title,entries] of sections){
    if(stories){
      const header=el('h3','',gallery);header.className='storyTitle';
      el('span',title||'Untitled photos',header);
      el('small',entries.length+(entries.length===1?' photo':' photos'),header);
    }
    for(const n of entries)drawPhoto(n);
  }
  function drawPhoto(n){
    if(!stories&&(!grouped||albumKey)&&day!==photoDay(n)){day=photoDay(n);heading(nice(day))}
    const card=el('figure','',gallery);
    const button=el('button','Loading…',card);button.className='preview';
    button.disabled=true;
    button.loadImage=async()=>{
      button.disabled=true;
      try{
        const blob=await request('/storage/v1/object/authenticated/diary-photos/'+path(n.photo));
        if(!button.isConnected)return;
        const img=new Image();img.alt=n.photo_title||'Photo from '+photoRange(n);
        const url=URL.createObjectURL(blob);img.src=url;
        try{await img.decode()}finally{URL.revokeObjectURL(url)}
        button.replaceChildren(img);
        button.onclick=()=>{
          $('fullPhoto').src=URL.createObjectURL(blob);
          $('viewer').showModal();
        };
      }catch{button.textContent='Retry photo';button.onclick=button.loadImage}
      finally{button.disabled=false}
    };
    previews.observe(button);
    const caption=el('figcaption','',card);
    if(stories){
      el('time',photoRange(n),caption).dateTime=photoDay(n);
      button.setAttribute('aria-label','Enlarge '+(n.photo_title||photoRange(n)));
    }
    if(n.photo_group)el('small',n.photo_group,caption).className='mut';
    if(!stories&&n.photo_title)el('strong',n.photo_title,caption);
    if(n.photo_subtitle)el('span',n.photo_subtitle,caption);
    if(stories){
      if(n.photo_story){
        const text=el('p',n.photo_story,caption);text.className='shortStory';
        const more=el('button','Read more',caption);more.className='moreStory';more.hidden=true;
        more.setAttribute('aria-expanded','false');
        requestAnimationFrame(()=>{more.hidden=text.scrollHeight<=text.clientHeight+1});
        more.onclick=()=>{
          const short=text.classList.toggle('shortStory');
          more.textContent=short?'Read more':'Show less';
          more.setAttribute('aria-expanded',String(!short));
        };
      }
      el('button',n.photo_story?'✎ Edit story':'✎ Add story',caption).onclick=()=>editPhoto(n);
      return;
    }
    el('time',photoRange(n),caption).dateTime=photoDay(n);
    if(selecting){
      const label=el('label','',card);label.className='pickPhoto';
      const box=el('input','',label);box.type='checkbox';box.checked=chosen.has(n.id);
      el('span','Select',label);
      box.onchange=()=>{if(box.checked)chosen.add(n.id);else chosen.delete(n.id);countSelected()};
      return;
    }
    el('button','Edit details',card).onclick=()=>editPhoto(n);
    if(n.text){
      el('small','Attached to note',card).className='mut';
    }else{
      const del=el('button','Delete photo',card);
      del.onclick=async()=>{
        if(!confirm('Delete this photo from your diary?'))return;
        del.disabled=true;
        try{
          await remove(n.id);
          notes=notes.filter(x=>x.id!==n.id);
          if(cur.id===n.id){clearTimeout(timer);reset()}
          drawGallery();render();
          await request('/storage/v1/object/diary-photos','DELETE',{prefixes:[path(n.photo)]});
          photoStatus('Photo deleted.');
        }catch{del.disabled=false;photoStatus('Could not finish deleting the photo.')}
      };
    }
  }
}
$('closePhoto').onclick=()=>$('viewer').close();
$('viewer').onclose=()=>{
  URL.revokeObjectURL($('fullPhoto').src);
  $('fullPhoto').removeAttribute('src');
};
const menuButtons=[...$('homePage').querySelectorAll('button[data-page]')];
let currentPage='home';
function showPage(){
  if(!session||!unlockKey||closing||$('diary').hidden)return;
  const target=menuButtons.find(button=>button.dataset.page===location.hash.slice(1));
  const page=target?.dataset.page||'home';
  const previous=currentPage;
  currentPage=page;
  $('homePage').hidden=!!target;
  $('pageSwitch').hidden=!target;
  for(const button of menuButtons){
    $(button.dataset.page+'Page').hidden=button!==target;
  }
  document.title=target?target.textContent+' · My Diary':'My Diary';
  if(page==='photos')drawGallery();
  else if(previous==='photos'){
    $('viewer').close();$('photoDialog').close();
    previews.disconnect();$('gallery').replaceChildren();
  }
  if(previous==='lists')$('nameDialog').close();
  if(previous==='notes'&&page!=='notes'){
    flush().then(saved=>{
      if(!saved&&currentPage!=='notes')alert('Your note is still open in Notes. Return there to retry saving.');
    });
  }
  const focus=target?$('pageSwitch'):menuButtons.find(b=>b.dataset.page===previous);
  focus?.focus({preventScroll:true});
  scrollTo(0,0);
}
for(const button of menuButtons){
  button.onclick=()=>{
    history.pushState({fromDiaryMenu:true},'', '#'+button.dataset.page);
    showPage();
  };
}
$('pageSwitch').onclick=()=>{
  if(history.state?.fromDiaryMenu)history.back();
  else{
    history.replaceState(null,'',location.pathname);
    showPage();
  }
};
window.addEventListener('hashchange',showPage);
for(const [id,button] of [['galleryFiles','uploadPhotos'],['galleryCamera','takePhoto']]){
  $(button).onclick=()=>$(id).click();
  $(id).onchange=async()=>{
    const files=Array.from($(id).files);$(id).value='';
    if(!files.length)return;
    syncUpload();
    if(!$('uploadDate').validity.valid||!$('uploadDateEnd').validity.valid){
      $('uploadDetails').open=true;
      photoStatus('Check the dates. To must be on or after From.');
      return;
    }
    const details={photo_group:$('uploadGroup').value.trim()||null,photo_title:$('uploadTitle').value.trim()||null,
      photo_story:$('uploadStory').value.trim()||null,
      photo_subtitle:$('uploadSubtitle').value.trim()||null,photo_date:$('uploadDate').value||iso(new Date()),photo_end_date:$('uploadDateEnd').value||null};
    const inputs=document.querySelectorAll('#uploadDetails input, #uploadDetails textarea');
    for(const field of inputs)field.disabled=true;
    $('uploadPhotos').disabled=$('takePhoto').disabled=$('logout').disabled=true;
    let saved=0;
    for(const [i,file] of files.entries()){
      photoStatus('Saving '+(i+1)+' of '+files.length+'…');
      const photo=uuid()+'.jpg';
      try{
        await request(bucket+path(photo),'POST',await shrink(file));
        const item={id:uuid(),kind:'note',text:'',date:details.photo_date,made:Date.now(),photo,...details};
        await saveItem(item);
        notes.push(item);saved++;
      }catch{continue}
    }
    $('uploadPhotos').disabled=$('takePhoto').disabled=$('logout').disabled=false;
    for(const field of inputs){field.disabled=false;if(saved===files.length)field.value=''}
    if(saved===files.length){syncUpload();$('uploadDetails').open=false}
    photoStatus(saved===files.length?'Saved to private cloud ✓':saved+' of '+files.length+' saved. Check your connection and file format.');
    if(saved&&grouped&&!selecting)albumKey=album(details);
    if(!$('photosPage').hidden&&!closing&&unlockKey)drawGallery();
  };
}

// Saved conversations use their own editor and never enter the notes or gallery feeds.
let chats=[],chatDirty=false,chatDraft={};
const chatStatus=message=>$('chatStatus').textContent=message;
function resetChat(entry){
  $('chatForm').reset();
  chatDraft=entry?{id:entry.id,made:entry.made,photo:entry.photo}:{};
  $('chatTitle').value=entry?.chat_title||'';
  $('chatText').value=entry?.text||'';
  $('chatDate').value=entry?.date||iso(new Date());$('chatDateEnd').value=entry?.end_date||'';syncChat();
  $('chatPicked').textContent=entry?.photo?'Screenshot attached':'';
  $('cancelChat').hidden=!entry;
  $('saveChat').textContent=entry?'Save changes':'Save chat';
  chatDirty=false;chatStatus('');
}
resetChat();
$('chatForm').oninput=()=>{chatDirty=true};
$('cancelChat').onclick=()=>resetChat();
$('chat').onclick=()=>$('chatfile').click();
$('attachChat').onclick=()=>$('chatImage').click();
$('chatfile').onchange=async e=>{
  const file=e.target.files[0];e.target.value='';
  if(!file)return;
  if(!/\.txt$/i.test(file.name)||file.size>3000000)return chatStatus('Choose a .txt export up to 3 MB.');
  const draft=chatDraft;
  try{
    const text=await file.text();
    if(draft!==chatDraft||$('chatFields').disabled)return;
    if(!text.trim())return chatStatus('This file is empty.');
    if($('chatText').value&&!confirm('Append this file to the current conversation?'))return;
    $('chatText').value+=($('chatText').value?'\n':'')+text;
    if(!$('chatTitle').value)$('chatTitle').value=file.name.slice(0,-4).slice(0,160);
    chatDirty=true;chatStatus('Imported. Tap Save to keep this chat.');
  }catch{chatStatus('Could not read the file.')}
};
$('chatImage').onchange=e=>{
  const file=e.target.files[0];e.target.value='';
  if(!file)return;
  if(!file.type.startsWith('image/'))return chatStatus('Choose an image.');
  chatDraft.upload=null;chatDraft.file=file;chatDirty=true;
  $('chatPicked').textContent=file.name;
};
$('chatForm').onsubmit=async e=>{
  e.preventDefault();
  const draft=chatDraft,text=$('chatText').value;
  if($('chatFields').disabled)return;
  if(!text.trim()&&!draft.photo&&!draft.file)return chatStatus('Add a conversation or screenshot first.');
  if(new Blob([text]).size>4000000)return chatStatus('Split this conversation into smaller chats under 4 MB.');
  draft.id??=uuid();
  draft.made??=Date.now();
  const item={id:draft.id,made:draft.made,kind:'chat',text,date:$('chatDate').value,end_date:$('chatDateEnd').value||null,
    chat_title:$('chatTitle').value.trim(),photo:draft.photo||null};
  $('chatFields').disabled=true;chatStatus('Saving…');
  try{
    if(draft.file){
      if(!draft.upload){
        const name=uuid()+'.jpg';
        await request(bucket+path(name),'POST',await shrink(draft.file));
        draft.upload=name;
      }
      item.photo=draft.upload;
    }
    await saveItem(item);
    chats=chats.filter(c=>c.id!==item.id).concat(item);
    $('chatSearch').value='';resetChat();drawChats();chatStatus('Chat saved to private cloud ✓');
    if(draft.photo&&draft.photo!==item.photo)await discard(draft.photo,chatStatus);
  }catch{chatStatus('Chat not saved. Check your connection and try again.')}
  finally{$('chatFields').disabled=false}
};
$('chatSearch').oninput=drawChats;
function drawChats(){
  const list=$('chatList'),query=$('chatSearch').value.trim().toLowerCase();
  list.replaceChildren();
  const matches=chats.filter(c=>[c.chat_title,c.text,nice(c.date),dateRange(c.date,c.end_date)].some(s=>s?.toLowerCase().includes(query)))
    .sort((a,b)=>b.date.localeCompare(a.date)||b.made-a.made);
  if(!matches.length)el('p',query?'No matching chats.':'Your saved chats will appear here.',list).className='mut';
  for(const c of matches){
    const box=el('details','',list);
    const title=c.chat_title||c.text.trim().split('\n',1)[0].slice(0,75)||'Screenshot';
    const heading=el('summary',title,box);
    el('time',dateRange(c.date,c.end_date),heading).className='mut';
    box.ontoggle=()=>{
      if(!box.open||box.childElementCount>1)return;
      if(c.text)el('p',c.text,box);
      if(c.photo)showPhoto(c,box);
      const row=el('div','',box);row.className='row';
      const edit=el('button','Edit',row),del=el('button','Delete chat',row);
      edit.onclick=()=>{
        if($('chatFields').disabled||chatDirty&&!confirm('Discard unsaved chat changes?'))return;
        resetChat(c);$('chatTitle').focus();scrollTo(0,0);
      };
      del.onclick=async()=>{
        if($('chatFields').disabled||!confirm('Permanently delete this chat and its screenshot?'))return;
        edit.disabled=del.disabled=true;
        try{
          await remove(c.id);
          if(chatDraft.id===c.id)resetChat();
          chats=chats.filter(x=>x.id!==c.id);drawChats();chatStatus('Chat deleted.');
          if(c.photo)await discard(c.photo,chatStatus);
        }catch{edit.disabled=del.disabled=false;chatStatus('Could not delete this chat. Try again.')}
      };
    };
  }
}

// Task and calendar data are available to the signed-in planner before unlocking.
let month=new Date(),selectedDay=null;
const taskDay=t=>t.date||iso(new Date(t.made));
function calendar(){
  const year=month.getFullYear(),m=month.getMonth();
  $('month').textContent=month.toLocaleDateString('en',{month:'long',year:'numeric'});
  const grid=$('days');grid.replaceChildren();
  for(const label of ['Su','Mo','Tu','We','Th','Fr','Sa'])el('span',label,grid);
  const active=new Set(todos.filter(t=>!t.done).map(taskDay));
  for(let n=1;n<=new Date(year,m+1,0).getDate();n++){
    const d=new Date(year,m,n),day=iso(d),btn=el('button',n,grid);
    if(n===1)btn.style.gridColumnStart=d.getDay()+1;
    if(day===iso(new Date()))btn.classList.add('today');
    if(active.has(day))btn.classList.add('hasTasks');
    btn.setAttribute('aria-label',nice(day));
    btn.setAttribute('aria-pressed',day===selectedDay);
    btn.onclick=()=>{selectedDay=day;drawTodos()};
  }
  $('todoPage').querySelector('h2').textContent=selectedDay?'To-do · '+nice(selectedDay):'To-do';
}
for(const [key,delta] of [['prevMonth',-1],['nextMonth',1]]){
  $(key).onclick=()=>{month=new Date(month.getFullYear(),month.getMonth()+delta,1);calendar()};
}
$('allTasks').onclick=()=>{selectedDay=null;drawTodos()};
$('today').onclick=()=>{month=new Date();selectedDay=iso(month);drawTodos()};

const memoryKey='planner.session.v1';
let unlockKey=null,remember=false,lockTimer;
function recalled(){
  try{return JSON.parse(localStorage.getItem(memoryKey))}catch{return null}
}
function persist(s){
  if(!remember)return;
  try{
    localStorage.setItem(memoryKey,JSON.stringify({access_token:s.access_token,refresh_token:s.refresh_token,
      expires_at:s.expires_at,user:{id:s.user.id}}));
  }catch{
    remember=false;
    $('taskStatus').textContent='Device storage is unavailable. Sign in again next time.';
  }
}
function forget(){
  remember=false;
  try{localStorage.removeItem(memoryKey)}catch{}
}
async function renewSession(){
  const refresh=async()=>{
    const saved=remember&&recalled();
    if(remember&&saved?.user?.id!==session.user.id)throw Error('401');
    if(saved&&saved.expires_at*1000>Date.now()+60000){session=saved;return}
    const fresh=await request('/auth/v1/token?grant_type=refresh_token','POST',
      {refresh_token:(saved||session).refresh_token},false);
    if(fresh.user.id!==session.user.id)throw Error('401');
    session=fresh;persist(session);
  };
  return navigator.locks?navigator.locks.request(memoryKey,refresh):refresh();
}
async function startPlanner(){
  const list=await readRows('kind=eq.todo&');
  todos=list;drawTodos();
  $('login').reset();$('login').hidden=true;$('diary').hidden=false;
  showPlanner();
}
function showPlanner(){
  clearTimeout(lockTimer);
  $('diary').classList.add('sealed');
  for(const d of document.querySelectorAll('dialog[open]'))d.close();
  $('homePage').hidden=true;$('pageSwitch').hidden=true;$('lockNow').hidden=true;
  $('heading').textContent=document.title='Planner';
  $('planner').hidden=false;
  $('taskSlot').append($('todoPage'));$('todoPage').hidden=false;
  stopSelecting();$('gallery').replaceChildren();previews.disconnect();
  $('photoTitles').replaceChildren();$('groupNames').replaceChildren();
  selectedDay=null;drawTodos();currentPage='planner';
  if(location.hash)history.replaceState(null,'',location.pathname);
  scrollTo(0,0);
}
let closing=false,backgroundAt=0;
async function seal(){
  if(!unlockKey||closing)return;
  closing=true;
  showPlanner();
  try{
    await flush();
    while(pendingWrites||$('logout').disabled||$('chatFields').disabled)
      await new Promise(resolve=>setTimeout(resolve,150));
    const oldKey=unlockKey;
    unlockKey=null;
    fetch(BASE+'/rest/v1/rpc/lock_diary',{method:'POST',credentials:'omit',keepalive:true,
      headers:{apikey:KEY,Authorization:'Bearer '+session.access_token,'x-diary-unlock':oldKey,'Content-Type':'application/json'},body:'{}'}).catch(()=>{});
    if(!cur.dirty&&!chatDirty&&!document.querySelector('.listCard input:not([type=date])')?.value){
      notes=[];items=[];groups=[];chats=[];selectedPhoto=null;
      for(const id of ['list','listGroups','chatList'])$(id).replaceChildren();
      reset();resetChat();$('photoForm').reset();$('nameForm').reset();
    }
  }finally{closing=false}
}
$('lockNow').onclick=seal;
function promptUnlock(){
  if(!session||closing||unlockKey||$('diary').hidden||$('unlockDialog').open)return;
  $('unlockError').textContent='';$('passcode').value='';
  $('unlockDialog').showModal();$('passcode').focus();
}
let hold,x,y;
function cancelHold(){clearTimeout(hold);hold=null}
function startHold(){
  if(!hold)hold=setTimeout(()=>{cancelHold();promptUnlock()},3000);
}
document.addEventListener('pointerdown',e=>{
  if(!e.isPrimary||e.button!==0||e.target.closest('input,textarea,dialog,#accountTools,#updates'))return cancelHold();
  x=e.clientX;y=e.clientY;startHold();
});
document.addEventListener('pointermove',e=>{if(Math.hypot(e.clientX-x,e.clientY-y)>15)cancelHold()});
for(const type of ['pointercancel','pointerup','keyup'])document.addEventListener(type,cancelHold);
document.addEventListener('contextmenu',e=>{if(hold||$('unlockDialog').open)e.preventDefault()});
$('heading').onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();startHold()}};
$('cancelUnlock').onclick=()=>$('unlockDialog').close();
$('unlockDialog').onclose=()=>{$('passcode').value=''};
$('unlockForm').onsubmit=async e=>{
  e.preventDefault();
  if(closing||unlockKey)return;
  const passcode=$('passcode').value;$('passcode').value='';
  $('unlock').disabled=true;$('unlockError').textContent='Checking…';
  try{
    const key=await request('/rest/v1/rpc/unlock_diary','POST',{passcode});
    if(!key){$('unlockError').textContent='Incorrect password or temporarily locked. After five tries, wait five minutes.';return}
    if(!$('unlockDialog').open||document.hidden)return;
    unlockKey=key;refresh();
    await loadItems();
    if(!$('unlockDialog').open||document.hidden||!unlockKey){await seal();return}
    $('unlockDialog').close();$('planner').hidden=true;
    $('diary').classList.remove('sealed');
    $('homePage').after($('todoPage'));$('lockNow').hidden=false;
    $('heading').textContent='My Diary';
    $('import').hidden=!legacy().length;
    $('save').disabled=false;statusText('Private cloud • Wait for “Saved” before closing.');
    if(location.hash)history.replaceState(null,'',location.pathname);
    showPage();
    lockTimer=setTimeout(seal,11*60*60*1000);
  }catch{
    unlockKey=null;
    $('unlockError').textContent='Could not unlock. Check your connection and try again.';
  }finally{$('unlock').disabled=false}
};
document.addEventListener('visibilitychange',()=>{
  cancelHold();
  if(document.hidden){
    backgroundAt=Date.now();
    if(unlockKey)document.body.classList.add('masked');
    if($('unlockDialog').open)$('unlockDialog').close();
  }else{
    if(unlockKey&&backgroundAt&&Date.now()-backgroundAt>30000)seal();
    document.body.classList.remove('masked');backgroundAt=0;
  }
});
window.addEventListener('storage',e=>{
  if(e.key===memoryKey&&remember&&(!e.newValue||recalled()?.user?.id!==session?.user?.id))location.reload();
});
(async()=>{
  const stored=recalled();
  if(!stored?.refresh_token||!stored?.user?.id)return;
  session=stored;remember=true;$('login').hidden=true;
  try{await startPlanner()}
  catch(e){
    if(['400','401','403'].includes(e.message))forget();
    session=null;$('login').hidden=false;
    $('message').textContent=remember?'Could not reconnect. Reload when online.':'Your session expired. Sign in again.';
  }
})();
