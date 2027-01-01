const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});
 try{
 const p=await b.newPage({viewport:{width:340,height:740},hasTouch:true,isMobile:true,serviceWorkers:'block'});
 p.setDefaultTimeout(5000);
 const errors=[],entries=new Map();
 p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
 p.on('dialog',d=>d.accept());
 const root=process.env.LIVE?'https://iamguganesh.github.io/diary/':'https://example.org/diary/';
 if(!process.env.LIVE)await p.route(root+'**',r=>r.fulfill({path:process.cwd()+'/'+(new URL(r.request().url()).pathname.split('/').pop()||'index.html')}));
 await p.route('https://*.supabase.co/**',r=>{
   const req=r.request(),url=new URL(req.url()),path=url.pathname;
   if(path.includes('/token'))return r.fulfill({json:{user:{id:'test'},access_token:'test',refresh_token:'demo',expires_at:Date.now()/1000+3600}});
   if(path.includes('/unlock_diary'))return r.fulfill({json:'grant'});
   if(path.includes('/activity_settings')){
     assert.equal(req.headers()['x-diary-unlock'],'grant');
     const {action}=req.postDataJSON();
     return r.fulfill({json:{goal:action==='read'?null:6000,code:action==='pair'?'private-test-code':null,
       days:action==='read'?[]:[{day:new Date().toISOString().slice(0,10),steps:6532,meters:4210,kcal:185,synced:new Date().toISOString()}]}});
   }
   if(!path.includes('/planner_entries'))return r.fulfill({json:[]});
   const id=url.searchParams.get('id')?.slice(3),k=url.searchParams.get('kind')?.slice(3)||req.postDataJSON().kind;
   if(['health','pressure','expense'].includes(k))assert.equal(req.headers()['x-diary-unlock'],'grant');
   if(req.method()==='GET')return r.fulfill({json:[...entries.values()].filter(r=>r.kind===k)});
   if(req.method()==='POST'){
     const key=crypto.randomUUID();entries.set(key,{id:key,created_at:new Date().toISOString(),...req.postDataJSON()});
   }
   if(req.method()==='PATCH')Object.assign(entries.get(id),req.postDataJSON());
   if(req.method()==='DELETE')entries.delete(id);
   return r.fulfill({status:204});
 });
 await p.goto(root);
 await p.fill('#email','demo@example.org');await p.fill('#password','example-test');await p.click('#enter');
 await p.waitForSelector('#planner');
 assert(!await p.isVisible('#wellness'));
 const saved=()=>p.waitForSelector('#toolStatus:text-is("Saved")');
 const open=async k=>{await p.click('[data-tool='+k+']');await p.waitForSelector('#toolForm button')};
 const close=()=>p.click('#closeTool');
 for(const k of ['water','quick','countdown','shopping','habit','idea','reminder','health','expense','pressure']){
   if(k==='health'){
     await p.reload();await p.waitForSelector('#dueNow');
     await p.evaluate(()=>promptUnlock());await p.fill('#passcode','demo');await p.click('#unlock');
     await p.click('[data-tool=activity]');
     await p.click('button:text("Pair phone")');
     await p.waitForSelector('button:text("Copy code")');
     assert.equal(await p.inputValue('#toolForm input'),'private-test-code');
     await p.click('button:text("30 days")');
     assert.match(await p.innerText('#records'),/4[.]21 km · 185 active kcal/);
     await close();await p.waitForSelector('#toolForm input',{state:'detached'});
   }
   await open(k);
   if(k==='health')await p.fill('[name=steps]','4600');
   else if(k==='expense'){
     await p.fill('[name=amount]','100.25');await p.fill('[name=category]','Food');
     await p.fill('#toolForm [name=date]','2026-05-01');
   }
   else if(k==='pressure'){await p.fill('[name=sys]','120');await p.fill('[name=dia]','80')}
   else if(k!=='water')await p.fill('#toolForm [name=text]','Sample '+k);
   await p.click('#toolForm .primary');await saved();
   if(k==='expense'){
     await p.fill('[name=amount]','50.10');await p.fill('[name=category]','Travel');
     await p.fill('#toolForm [name=date]','2026-05-02');
     await p.click('#toolForm .primary');await saved();
     assert.match(await p.innerText('#records'),/₹50.10[\s\S]*May 2026 · ₹150.35/);
     await p.fill('#toolForm [name=date]','2026-04-30');
     assert.match(await p.innerText('#records'),/April 2026 · ₹0.00/);
     await p.fill('#toolForm [name=date]','2026-05-01');
     await p.locator('#records button:text("Delete")').first().click();
     await p.waitForSelector('#records p:text("May 2026 · ₹100.25")');
   }
   if(k==='water')assert.match(await p.innerText('#records'),/250 ml total/);
   if(k==='reminder')assert.match(decodeURIComponent(await p.getAttribute('#records a','href')),/BEGIN:VALARM/);
   if(k==='countdown')assert.match(await p.innerText('#records'),/Today/);
   if(['habit','shopping'].includes(k)){
     await p.click('#records button');await p.waitForSelector('#records button:text("Undo")');
   }
   await p.click('#records button:text("Edit")');
   if(k==='expense')await p.fill('[name=amount]','75.75');
   await p.click('#toolForm .primary');await saved();
   if(k==='expense')assert.match(await p.innerText('#records'),/May 2026 · ₹75[.]75/);
   await close();await open(k);
   if(k==='expense')await p.fill('#toolForm [name=date]','2026-05-01');
   await p.waitForSelector('#records article button');
   assert(await p.evaluate(()=>{const d=document.querySelector('#dailyTool');return d.scrollWidth<=d.clientWidth+1&&document.documentElement.scrollWidth<=innerWidth}));
   if(k==='pressure'){await p.evaluate(()=>seal());assert(!await p.isVisible('#dailyTool'));break}
   if(k!=='reminder'){await p.click('#records button:text("Delete")');await p.waitForSelector('#records article button',{state:'detached'})}
   await close();
 }
 assert.deepEqual(errors,[]);console.log('Daily tools passed');
 }finally{await b.close()}
})();
