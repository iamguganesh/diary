(() => {
  const api='/rest/v1/planner_entries';
  const dialog=$('dailyTool'), form=$('toolForm'), list=$('records'), status=$('toolStatus');
  const today=()=>iso(new Date());
  const now=()=>today()+'T'+pad(new Date().getHours())+':'+pad(new Date().getMinutes());
  const days=date=>(Date.parse(date)-Date.parse(today()))/86400000;
  const when=v=>new Date(v).toLocaleString('en-IN',{dateStyle:'medium',timeStyle:'short'});
  const privateKind=k=>['expense','activity','dashboard'].includes(k);
  const date=['date','Date','date'], time=['at','Date and time','datetime-local'];
  const config={
    quick:['Quick notes','M4 3H20V14L14 21H4ZM14 21V14H20M8 8H16M8 12H11',
      [['text','Quick note','textarea']],'Visible in Planner without the diary password.'],
    reminder:['Reminders','M3 18h18l-3-5V9a6 6 0 0 0-12 0v4ZM10 21h4M12 3V1',
      [['text','Remind me to'],time],'Due reminders appear in Planner. For alerts when closed, open the calendar file, save the event and check its alert settings.'],
    countdown:['Countdown','M4 5H20V21H4ZM8 3V7M16 3V7M4 10H20M10 15H14',
      [['text','Event'],date],'Days until your event, based on your local calendar.'],
    shopping:['Shopping list','M2 4H5L8 16H19L22 7H6M9 20h1M17 20h1',
      [['text','Item and quantity']],'Check off items as you shop.'],
    habit:['Habit tracker','M20 6L10 16L5 11M21 12A9 9 0 1 1 14 3',
      [['text','Daily habit']],'Mark each habit once per day. Missed days break your streak.'],
    idea:['Ideas','M9 18C9 14 5 14 5 9A7 7 0 1 1 19 9C19 14 15 14 15 18ZM10 21H14',
      [['text','Idea'],['note','Details (optional)','textarea',true]],'Capture ideas separately from quick notes.'],
    expense:['Expenses','M20 8H5a2 2 0 0 1 0-4H18V8M3 6V18a2 2 0 0 0 2 2H21V8ZM21 12H15V16H21',
      [date,['amount','Amount (₹)','number'],['category','Category'],['note','What was it for? (optional)','text',true]],
      'Select a date to see spending for that day and month.'],
    dashboard:['Health Dashboard','M2 12H6L10 4L14 20L18 12H22',[],''],
    activity:['Activity','M2 12H6L10 4L14 20L18 12H22',[],
      'Health Connect · Activity received from Diary Sync.']
  };
  let kind,rows=[],editing,busy=false,version=0;
  const button=(parent,text,fn)=>{
    const b=el('button',text,parent);b.type='button';b.onclick=fn;return b;
  };
  Object.entries(config).forEach(([k,[label,path]],i)=>{
    if(k==='activity')return;
    const b=button($(privateKind(k)?'wellness':'tools'),label,()=>openTool(k));
    b.dataset.tool=k;
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
    const line=document.createElementNS(svg.namespaceURI,'path');line.setAttribute('d',path);svg.append(line);
    const hue=[231,28,271,151,184,39,162,219][i];
    svg.style.background='hsl('+hue+' 85% 93%)';svg.style.color='hsl('+hue+' 65% 32%)';b.prepend(svg);
  });

  async function read(k){
    const entries=[];
    for(;;){
      const batch=await request(api+'?kind=eq.'+k+'&order=created_at.desc,id.desc&limit=200&offset='+entries.length);
      entries.push(...batch);
      if(batch.length<200)return entries;
    }
  }
  function clear(){
    version++;disable(false);list.hidden=false;list.inert=false;kind=null;editing=null;rows=[];busy=false;
    list.replaceChildren();form.replaceChildren();status.textContent='';
  }
  dialog.onclose=()=>{clear();dashboardDay=''};
  let dirty=false;
  form.oninput=()=>{if(kind!=='activity')dirty=true};
  const canClose=()=>!busy&&(!dirty||confirm('Discard unsaved changes?'));
  dialog.oncancel=e=>{if(!canClose())e.preventDefault()};
  $('closeTool').onclick=()=>{if(canClose())dialog.close()};
  function disable(value){
    busy=value;for(const b of dialog.querySelectorAll('input,textarea,button'))b.disabled=value;
  }
  async function activity(action='read',args={}){
    const v=version;
    disable(true);status.textContent='Connecting…';
    try{
      const result=await request('/rest/v1/rpc/activity_settings','POST',{action,...args});
      if(v!==version||!dialog.open||!unlockKey||closing)return;
      status.textContent='';
      const {goal,code,days}=result;
      form.replaceChildren();list.replaceChildren();
      if(code){
        el('p','Paste this private code into Diary Sync. Anyone with it can send activity to this account. It disappears when you close this view.',form);
        const field=el('input','',form);field.readOnly=true;field.value=code;field.setAttribute('aria-label','Device code');
        button(form,'Copy code',async()=>{
          try{await navigator.clipboard.writeText(code);status.textContent='Copied. Open Diary Sync.'}
          catch{field.select();status.textContent='Select and copy the code.'}
        }).className='primary';
      }else if(goal){
        el('p','Open Diary Sync on your phone to send recent activity.',form);
      }else el('p','Install Diary Sync, then pair your phone to send the last seven days of available activity.',form);
      const bar=el('div','',form);bar.className='controls';
      button(bar,goal?'New code':'Pair phone',()=>{
        if(!goal||confirm('Replace your current phone code?'))activity('pair');
      });
      if(goal){
        button(bar,'Refresh',()=>activity());
        button(bar,'Disconnect',()=>{if(confirm('Revoke the phone code? Existing days will be kept.'))activity('disconnect')});
      }
      if(!days.length){el('p','No synced days yet.',list);return}
      const latest=days.reduce((a,b)=>a.synced>b.synced?a:b);
      el('p','Last sync · '+when(latest.synced),list).className='mut';
      for(const d of days){
        const card=el('article','',list);
        el('strong',nice(d.day),card);
        el('p',[d.steps!=null?d.steps.toLocaleString()+' steps':'',d.meters!=null?(d.meters/1000).toFixed(2)+' km':'',
          d.kcal!=null?d.kcal+' active kcal':''].filter(Boolean).join(' · '),card);
        button(card,'Delete day',()=>{
          if(confirm('Delete this day from Diary? Recent days can return on the next sync unless disconnected.'))activity('delete',{remove_day:d.day});
        });
      }
    }catch{if(v===version)status.textContent='Could not connect. Close and reopen Activity.'}
    finally{if(v===version)disable(false)}
  }
  let dashboardDay='',range=7,metric='steps';
  const fields={
    steps:['Steps',''],km:['Distance','km'],kcal:['Active calories','kcal'],
  };
  const format=(n,k)=>n==null?'—':n.toLocaleString('en-IN',{maximumFractionDigits:3})+' '+fields[k][1];
  async function dashboard(){
    const v=version;
    try{
      const sync=await request('/rest/v1/rpc/activity_settings','POST',{action:'read'});
      if(v!==version||!dialog.open||!unlockKey||closing)return;
      const history=new Map(sync.days.map(d=>[d.day,{
        steps:d.steps,km:d.meters==null?null:d.meters/1000,kcal:d.kcal
      }]));
      const latest=sync.days.map(d=>d.synced).sort().at(-1);
      status.textContent='';
      const last=latest?'Last sync · '+when(latest):'Waiting for first sync';
      el('strong',last,form);
      el('p',!sync.goal?'Pair your phone in Activity.': 'Open Diary Sync on your phone, then refresh here.',form).className='mut';
      const controls=el('div','',form);controls.className='controls';
      function link(parent,k,text){
        const b=button(parent,text,()=>{if(canClose())openTool(k,true)});
        b.dataset.tool=k;
      }
      link(controls,'activity','Activity & pairing');
      button(controls,'Refresh',()=>{if(canClose())openTool('dashboard',true)});
      const picker=el('input','',el('label','View date',form));picker.type='date';
      picker.value=dashboardDay||today();picker.max=today();
      picker.oninput=e=>e.stopPropagation();
      picker.onchange=()=>{if(picker.value&&picker.checkValidity()){dashboardDay=picker.value;render()}};
      function render(){
        const date=picker.value,day=history.get(date)||{};
        list.replaceChildren();
        function group(title,keys){
          el('h2',title,list);
          const grid=el('div','',list);grid.className='metrics';
          for(const k of keys){
            const card=el('article','',grid);card.dataset.metric=k;
            el('small',fields[k][0],card).className='mut';
            el('p',format(day[k],k),card).className='value';
          }
        }
        group('Health Connect',Object.keys(fields));
        el('p','A dash means no synced reading for this date.',list).className='mut';
        el('h2','Trends',list);
        const select=el('select','',list);select.setAttribute('aria-label','Measurement');
        for(const [k,[name]] of Object.entries(fields))el('option',name,select).value=k;
        select.value=metric;select.onchange=()=>{metric=select.value;plot()};
        const tabs=el('div','',list);tabs.className='controls';
        for(const [n,label] of [[1,'Day'],[7,'Week'],[30,'Month']]){
          const b=button(tabs,label,()=>{range=n;plot()});b.dataset.range=n;
        }
        const chart=el('article','',list);chart.id='trend';
        function plot(){
          for(const b of tabs.children)b.className=Number(b.dataset.range)===range?'primary':'';
          chart.replaceChildren();
          const points=[];
          for(let i=0;i<range;i++){
            const day=new Date(date+'T12:00');day.setDate(day.getDate()-i);
            const key=iso(day),n=history.get(key)?.[metric];
            if(n!=null)points.push({key,n});
          }
          el('small',range+' day'+(range===1?'':'s')+' ending '+nice(date),chart);
          if(!points.length){el('p','No readings for this period.',chart);return}
          const value=points.reduce((a,p)=>a+p.n,0);
          el('p','Total '+format(value,metric),chart).className='value';
          el('small',points.length+' of '+range+' days recorded',chart);
          const max=Math.max(1,...points.map(p=>p.n));
          for(const p of points){
            const line=el('p',nice(p.key)+' · '+format(p.n,metric),chart);
            const bar=el('progress','',chart);bar.max=max;bar.value=p.n;bar.setAttribute('aria-label',line.textContent);
          }
        }
        plot();
      }
      render();
    }catch{if(v===version)status.textContent='Could not load dashboard. Reopen when connected.'}
  }
  async function openTool(k,nested=false){
    if((dialog.open&&!nested)||privateKind(k)&&(!unlockKey||closing))return;
    clear();dirty=false;kind=k;
    if(!nested)dashboardDay='';
    $('backHealth').hidden=!nested||k==='dashboard';
    $('backHealth').onclick=()=>{if(canClose())openTool('dashboard',true)};
    const v=version;
    $('toolTitle').textContent=config[k][0];$('toolHelp').textContent=config[k][3];
    status.textContent='Loading…';if(!dialog.open)dialog.showModal();dialog.scrollTop=0;
    if(k==='dashboard')return dashboard();
    if(k==='activity')return activity();
    try{
      const result=await read(k);
      if(v!==version||!dialog.open)return;
      rows=result;status.textContent='';editor(null,nested?dashboardDay:null);draw();
    }catch{if(v===version)status.textContent='Could not load. Reopen when connected.'}
  }
  function editor(row,day){
    dirty=false;editing=row;form.replaceChildren();
    list.inert=!!row;list.hidden=!!row;
    for(const [key,label,type='text',optional] of config[kind][2]){
      const field=el(type==='textarea'?'textarea':'input','',el('label',label,form));
      if(type!=='textarea')field.type=type;
      field.name=key;field.required=!optional;field.maxLength=type==='textarea'?8000:250;
      if(type==='number'){
        if(key==='amount'){
          field.min='0.01';field.step='0.01';field.max='999999999.99';field.inputMode='decimal';
        }
      }
      field.value=row?.data[key]??(key==='date'?day||today():key==='at'?now():'');
      if(key==='category'){
        field.maxLength=40;field.placeholder='Choose or type a category';
        const options=el('datalist','',form);options.id='expenseCategories';
        field.setAttribute('list',options.id);
        for(const name of new Set(['Food','Travel','Shopping','Bills','Health','Other',...rows.map(r=>r.data.category)]))
          el('option','',options).value=name;
      }
      if(kind==='expense'&&key==='date')field.onchange=draw;
    }
    const bar=el('div','',form);bar.className='row';
    el('button',row?'Save changes':'Add',bar).className='primary';
    if(row)button(bar,'Cancel',()=>{editor();draw()});
  }
  form.onsubmit=e=>{
    e.preventDefault();
    if(kind==='activity'||kind==='dashboard')return;
    const data={...editing?.data};
    for(const [key,,,optional] of config[kind][2]){
      data[key]=form.elements[key].value.trim();
      if(!optional&&!data[key]){status.textContent='Fill in the required fields.';return}
    }
    save(editing,data);
  };
  async function save(row,data){
    if(busy||!kind||privateKind(kind)&&(!unlockKey||closing))return;
    if(row&&!editing&&dirty&&!confirm('Discard unsaved changes?'))return;
    const v=version,k=kind;
    status.textContent='Saving…';disable(true);
    try{
      const filter=row?'?id=eq.'+row.id+'&kind=eq.'+k:'';
      await request(api+filter,!row?'POST':data?'PATCH':'DELETE',!row?{kind:k,data}:data?{data}:undefined);
      if(k==='reminder')refreshDue();
      if(v!==version||!dialog.open)return;
      editor(null,k==='expense'?(data||row.data).date:null);disable(true);
      list.replaceChildren();status.textContent='Saved. Refreshing…';
      const updated=await read(k);
      if(v!==version||!dialog.open)return;
      rows=updated;
      draw();status.textContent='Saved';
    }catch{
      if(v===version)status.textContent=status.textContent.startsWith('Saved')?'Saved. Reopen to refresh.':'Could not confirm the change. Check your connection and reopen.';
    }finally{if(v===version)disable(false)}
  }
  function calendar(data,id,parent){
    const start=new Date(data.at);
    const utc=d=>d.toISOString().replace(/[-:]/g,'').split('.')[0]+'Z';
    const title=data.text.replace(/[\\,;]/g,c=>'\\'+c).replace(/[\r\n]/g,' ');
    const file=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Planner//Reminders//EN','BEGIN:VEVENT',
      'UID:'+id+'@iamguganesh.github.io','DTSTAMP:'+utc(new Date()),'DTSTART:'+utc(start),
      'DTEND:'+utc(new Date(+start+900000)),'SUMMARY:'+title,'BEGIN:VALARM','ACTION:DISPLAY',
      'DESCRIPTION:Reminder','TRIGGER:PT0M','END:VALARM','END:VEVENT','END:VCALENDAR',''].join('\r\n');
    const link=el('a','Calendar file',parent);
    link.href='data:text/calendar;charset=utf-8,'+encodeURIComponent(file);link.download='reminder.ics';
  }
  function streak(log){
    const d=new Date();d.setHours(12,0,0,0);
    if(!log.includes(today()))d.setDate(d.getDate()-1);
    let n=0;const set=new Set(log);
    while(set.has(iso(d))){n++;d.setDate(d.getDate()-1)}
    return n;
  }
  const money=new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR'});
  const paise=d=>Math.round(Number(d.amount)*100);
  function expenses(){
    const day=form.elements.date.value;
    if(!day)return [];
    const monthly=rows.filter(r=>r.data.date.slice(0,7)===day.slice(0,7));
    const categories=new Map();
    let total=0,daily=0;
    for(const {data:d} of monthly){
      const cost=paise(d);
      total+=cost;
      if(d.date===day)daily+=cost;
      categories.set(d.category,(categories.get(d.category)||0)+cost);
    }
    const month=new Date(day+'T12:00').toLocaleDateString('en-IN',{month:'long',year:'numeric'});
    const panel=el('article','',list);
    el('small',nice(day),panel);
    el('p',money.format(daily/100),panel).className='value';
    el('p',month+' · '+money.format(total/100),panel);
    for(const [label,sum] of [...categories].sort((a,b)=>b[1]-a[1])){
      const line=el('p',label+' · '+money.format(sum/100),panel);
      line.className='mut';
      const bar=el('progress','',panel);bar.max=total;bar.value=sum;
      bar.setAttribute('aria-label',label);bar.style.width='100%';
    }
    el('h2','Expenses · '+month,list);
    return monthly;
  }
  function draw(){
    list.replaceChildren();
    let shown=kind==='expense'?expenses():rows.slice();
    if(kind==='shopping'||kind==='reminder')shown.sort((a,b)=>
      Number(!!a.data.done)-Number(!!b.data.done)||(a.data.at||'').localeCompare(b.data.at||''));
    if(kind==='countdown')shown.sort((a,b)=>Number(days(a.data.date)<0)-Number(days(b.data.date)<0)||a.data.date.localeCompare(b.data.date));
    if(privateKind(kind))shown.sort((a,b)=>(b.data.date||b.data.at).localeCompare(a.data.date||a.data.at));
    if(!shown.length)el('p','No entries yet.',list).className='mut';
    for(const row of shown){
      const d=row.data, card=el('article','',list);
      const main=el('p',d.text||'',card);
      let detail=when(row.created_at);
      if(d.done)main.style.textDecoration='line-through';
      if(kind==='expense'){
        main.textContent=money.format(paise(d)/100)+' · '+d.category;
        detail=nice(d.date);
      }
      if(kind==='countdown'){
        const n=days(d.date);
        detail=nice(d.date);
        el('p',n===0?'Today':Math.abs(n)+(Math.abs(n)===1?' day':' days')+(n<0?' ago':' left'),card).className='value';
      }
      if(kind==='reminder')detail=(!d.done&&d.at<=now()?'Due · ':'')+when(d.at);
      const log=d.log||[],done=log.includes(today());
      if(kind==='habit')detail=streak(log)+' day streak · '+log.length+' days completed';
      if(d.note)el('p',d.note,card);
      el('small',detail,card).className='mut';
      const bar=el('div','',card);bar.className='controls';
      if(kind==='habit')button(bar,done?'✓ Today · Undo':'Mark today',()=>save(row,{...d,log:done?log.filter(t=>t!==today()):[...log,today()]}));
      if(['shopping','reminder'].includes(kind))button(bar,d.done?'Undo':kind==='shopping'?'Bought':'Done',()=>save(row,{...d,done:!d.done}));
      if(kind==='reminder'&&!d.done)calendar(d,row.id,bar);
      button(bar,'Edit',()=>{if(dirty&&!confirm('Discard unsaved changes?'))return;editor(row);dialog.scrollTop=0;status.textContent=''});
      button(bar,'Delete',()=>{if(confirm('Delete this entry?'))save(row)});
    }
  }
  let reminders=[],lastCheck=0,lastMinute='';
  const due=$('dueNow');
  due.onclick=()=>openTool('reminder');
  function tick(){
    const current=now();
    const pending=reminders.filter(r=>!r.data.done&&r.data.at<=current).sort((a,b)=>a.data.at.localeCompare(b.data.at));
    due.hidden=!pending.length;
    due.textContent=pending.length?'Due now · '+pending[0].data.text+(pending.length>1?' + '+(pending.length-1):''):'';
    if(due.textContent.length>100)due.textContent=due.textContent.slice(0,98)+'…';
    if(lastMinute!==current&&dialog.open&&!busy&&['countdown','reminder','habit'].includes(kind))draw();
    lastMinute=current;
  }
  async function refreshDue(){
    if(!session||$('diary').hidden||document.hidden)return;
    lastCheck=Date.now();
    try{reminders=await read('reminder');tick()}catch{lastCheck=0}
  }
  new MutationObserver(refreshDue).observe($('planner'),{attributes:true,attributeFilter:['hidden']});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden){tick();refreshDue()}});
  setInterval(()=>{if(!document.hidden&&session){tick();if(Date.now()-lastCheck>300000)refreshDue()}},15000);
  refreshDue();
})();
