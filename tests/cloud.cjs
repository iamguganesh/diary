const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
const b=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});
try{
const p=await b.newPage({viewport:{width:375,height:820}});p.setDefaultTimeout(5000);
const errors=[];p.on('pageerror',e=>errors.push(e.message));
const rows=new Map(),photos=new Map();
await p.route('https://example.org/diary/**',r=>r.fulfill({path:process.cwd()+'/'+(new URL(r.request().url()).pathname.split('/').pop()||'index.html')}));
const endpoint=require('fs').readFileSync('diary.js','utf8').match(/const BASE='([^']+)'/)[1];
await p.route(endpoint+'/**',r=>{
 const req=r.request(),url=new URL(req.url()),m=req.method(),q=url.pathname;
 if(q.includes('/signup')){
 assert.equal(url.searchParams.get('redirect_to'),'https://example.org/diary/');
 return r.fulfill({json:{}})
 }
 if(q.includes('/token'))return r.fulfill({json:{user:{id:'abc',email:'sample@example.org'},access_token:'test',refresh_token:'mock-refresh',expires_at:Date.now()/1000+7200}});
 assert.equal(req.headers().authorization,'Bearer test');
 if(q.includes('/rpc/unlock_diary'))return r.fulfill({json:'test-grant'});
 if(q.includes('/rpc/change_photo_group')){
   assert.equal(req.headers()['x-diary-unlock'],'test-grant');
   const {members,operation,group_name}=req.postDataJSON(),files=[];
   for(const member of members){
     const item=rows.get(member.id);
     assert.equal(item.photo,member.photo);
     if(operation==='delete'&&!item.text){files.push(item.photo);rows.delete(item.id)}
     else {item.photo_group=group_name;item.photo_ungrouped=operation!=='assign'}
   }
   return r.fulfill({json:{files}});
 }
 if(q.includes('/rest/')){
 if(m==='POST'){const item=req.postDataJSON();rows.set(item.id,item)}
 if(m==='PATCH'){
  const item=rows.get(url.searchParams.get('id').slice(3));
  assert.equal(item.kind,'note');Object.assign(item,req.postDataJSON());
  return r.fulfill({json:[item]});
 }
 if(m==='DELETE')rows.delete(url.searchParams.get('id').slice(3));
 if(m==='GET')return r.fulfill({json:[...rows.values()].filter(i=>(!url.searchParams.has("kind")||i.kind==="todo"))});
 }
 if(q.includes('/storage/')){
 const key=q.split('/diary-photos/').pop();
 if(m==='POST')photos.set(key,req.postDataBuffer());
 if(m==='GET')return r.fulfill({body:photos.get(key),contentType:'image/jpeg'});
 if(m==='DELETE')for(const key of req.postDataJSON().prefixes)photos.delete(key);
 }
 return r.fulfill({json:{}});
});
await p.goto('https://example.org/diary/');
const login=async page=>{if(await p.isVisible("#login")){await p.fill('#email','sample@example.org');await p.fill('#password','example-test');await p.click('#enter');}
 await p.waitForSelector('#planner');assert(!await p.isVisible('#homePage'));
 await p.evaluate(()=>promptUnlock());await p.fill('#passcode','demo');await p.click('#unlock');
 await p.waitForSelector('#homePage');if(page)await p.click('[data-page='+page+']');
};
assert.equal(await p.isVisible('#diary'),false);
await p.fill('#email','sample@example.org');await p.fill('#password','example-test');await p.click('#signup');
await p.waitForFunction(()=>document.querySelector('#message').textContent.includes('Check your email'));
assert.equal(await p.isVisible('#diary'),false);
await login();
const openPage=async name=>{
 await p.click('[data-page="'+name+'"]');
 await p.waitForSelector('#'+name+'Page');
 assert.equal(await p.locator('#diary > section:visible').count(),1);
 assert.equal(await p.isVisible('#homePage'),false);
};
const home=async()=>{
 await p.click('#pageSwitch');
 await p.waitForSelector('#homePage');
 assert.equal(await p.locator('#diary > section:visible').count(),0);
};
assert.deepEqual(await p.locator('#homePage button').allTextContents(),['To-do','Notes','Lists','Photos','Chats']);
assert.equal(await p.locator('#diary > section:visible').count(),0);
if(process.env.CAPTURE)await p.screenshot({path:'/tmp/diary-menu.png'});
await openPage('todo');
await p.fill('#task','task');await p.press('#task','Enter');await p.waitForSelector('#todos label');
await p.goBack();await p.waitForSelector('#homePage');
await openPage('chats');
await p.setInputFiles('#chatfile',{name:'Weekend.txt',mimeType:'text/plain',buffer:Buffer.from('A: Hello\nB: Bye')});
await p.waitForFunction(()=>document.querySelector('#chatText').value.includes('Hello'));
await p.fill('#chatDate','2026-12-02');await p.fill('#chatDateEnd','2026-12-04');
await p.setInputFiles('#chatImage','icon-192.png');
await p.click('#saveChat');await p.waitForSelector('#chatList summary');
assert.equal([...rows.values()].filter(x=>x.kind==='chat').length,1);
await home();await openPage('photos');
assert.equal(await p.locator('figure').count(),0);
await home();await openPage('notes');
assert.equal(await p.locator('article').count(),0);
await home();await openPage('chats');
await p.reload();await login('chats');
assert.equal(await p.innerText('#chatList time'),'2/12/26 to 4/12/26');
await p.fill('#chatSearch','missing');assert.equal(await p.locator('#chatList details').count(),0);
await p.fill('#chatSearch','Hello');await p.click('#chatList summary');
await p.waitForSelector('#chatList details p');
assert.equal(await p.innerText('#chatList details p'),'A: Hello\nB: Bye');
await p.getByText('View photo',{exact:true}).click();await p.waitForSelector('#chatList img');
await p.getByText('Edit',{exact:true}).click();
await p.fill('#chatText','New text');await p.click('#saveChat');
await p.waitForSelector('#chatList details:not([open])');
await p.click('#chatList summary');await p.waitForSelector('#chatList details p');
assert.equal(await p.innerText('#chatList details p'),'New text');
let cancelDelete=false;
p.on('dialog',d=>cancelDelete?d.dismiss():d.accept());
await p.getByText('Delete chat',{exact:true}).click();
await p.waitForSelector('#chatList details',{state:'detached'});
await home();await openPage('notes');
await p.fill('#text','A: Hello\nB: Bye');
await p.fill('#date','2026-12-02');await p.fill('#dateEnd','2026-12-04');
await p.setInputFiles('#photo','icon-192.png');await p.click('#save');
await p.waitForSelector('article');assert.equal(rows.size,2);
assert(await p.evaluate(()=>localStorage.getItem('planner.session.v1')&&!JSON.stringify(localStorage).includes('test-grant')));
await Promise.all([p.waitForNavigation(),p.click('#logout')]);await p.waitForSelector('#login');await login('notes');
assert.equal(await p.innerText('article p'),'A: Hello\nB: Bye');
assert.equal(await p.innerText('#list h2'),'2/12/26 to 4/12/26');
await p.click('article button');await p.waitForSelector('article img');
assert.equal(await p.evaluate(()=>document.body.scrollWidth<=innerWidth),true);
await p.getByText('Delete',{exact:true}).click();await p.waitForSelector('article',{state:'detached'});await p.waitForTimeout(300);
assert.equal(rows.size,1);assert.equal(photos.size,0);await p.evaluate(()=>localStorage.setItem('diary',JSON.stringify([{id:'old',text:'browser note',made:123,date:'2026-01-01'}])));
await p.reload();await login('notes');assert.equal(rows.size,1);
await p.click('#import');await p.waitForSelector('article');
assert.equal(await p.innerText('article p'),'browser note');
assert.equal(rows.size,2);
await home();await openPage('lists');
const card=p.locator('.listCard');
const today=await p.evaluate(()=>iso(new Date()));
const addRow=async(text,date,end)=>{
 await p.fill('.listCard input[aria-label="List item"]',text);
 if(date)await p.fill('#itemFrom',date);
 if(end)await p.fill('#itemTo',end);
 await p.click('.listCard .primary');
 await p.waitForSelector('.listCard li span:text("'+text+'")');
};
await p.click('.pencil');
await p.fill('#itemFrom','2026-12-02');await p.fill('#itemTo','2026-12-01');
assert.equal(await p.locator('#itemTo').evaluate(e=>e.validity.rangeUnderflow),true);
await addRow('abc','2026-12-02','2026-12-04');
assert.equal(await p.inputValue('#itemTo'),'');
await addRow('Second entry');
const expectedDates=[today,'2026-12-02'].sort().reverse();
assert.deepEqual(await p.locator('.listCard time').evaluateAll(es=>es.map(e=>e.dateTime)),expectedDates);
assert.equal(await p.innerText('.listCard time[datetime="2026-12-02"]'),'2/12/26 to 4/12/26');
await p.click('#newList');await p.fill('#listName','Weekends');await p.click('#saveName');
await p.waitForSelector('.listCard h3:text("Weekends")');
await addRow('Go cycling','2027-01-03');
await card.first().getByText('Done',{exact:true}).click();
assert.equal(await card.count(),2);
assert.equal(await card.first().locator('li').count(),1);
assert.equal(await card.last().locator('li').count(),2);
if(process.env.CAPTURE)await p.screenshot({path:'/tmp/list-check.png'});
await home();await openPage('photos');
await p.setInputFiles('#galleryFiles','icon-192.png');
await p.waitForSelector('#gallery img');
assert.equal(await p.getAttribute('#gallery time','datetime'),today);
assert.equal(await p.locator('#gallery strong').count(),0);
await p.click('.preview');await p.waitForSelector('#viewer[open] img');
await p.click('#closePhoto');
await p.getByText('Edit details',{exact:true}).click();
await p.fill('#photoDate','2019-02-21');
await p.fill('#photoDateEnd','2019-02-25');await p.fill('#photoTitle','Holiday');
await p.fill('#photoSubtitle','Mountain walk');
await p.click('#savePhoto');await p.waitForSelector('figcaption strong');
await p.click('#uploadDetails summary');
await p.fill('#uploadStory','Coffee before the train.');await p.fill('#uploadTitle','Coffee');await p.fill('#uploadDate','2022-03-04');await p.fill('#uploadDateEnd','2022-03-06');
await p.setInputFiles('#galleryFiles','icon-192.png');
await p.waitForSelector('figcaption strong:text("Coffee")');
await p.reload();await login('photos');
await p.waitForSelector('#gallery img');
assert.deepEqual(await p.locator('figcaption strong').allTextContents(),['Coffee','Holiday']);
assert.deepEqual(await p.locator('figcaption time').allTextContents(),['4/3/22 to 6/3/22','21/2/19 to 25/2/19']);
assert.equal(await p.innerText('figcaption span'),'Mountain walk');
assert.equal(await p.locator('#gallery time').last().getAttribute('datetime'),'2019-02-21');
await p.click('#stories');
assert.equal(await p.locator('#gallery figure').count(),2);
assert.equal(await p.innerText('#gallery figcaption p'),'Coffee before the train.');
const headings=p.locator('.storyTitle span');
assert.deepEqual(await headings.allTextContents(),['Coffee','Holiday']);
assert.deepEqual(await p.locator('#photoTitles option').evaluateAll(opts=>opts.map(o=>o.value)),['Coffee','Holiday']);
async function renameSecond(title){
 await p.locator('#gallery figure').nth(1).locator('figcaption button').last().click();
 await p.fill('#photoTitle',title);await p.click('#savePhoto');
 await p.waitForSelector('#photoDialog',{state:'hidden'});
}
await renameSecond('Coffee');
assert.deepEqual(await headings.allTextContents(),['Coffee']);
assert.equal(await p.innerText('.storyTitle small'),'2 photos');
await renameSecond('');
assert.deepEqual(await headings.allTextContents(),['Coffee','Untitled photos']);
await renameSecond('Holiday');
await p.click('button:text("Add story")');
const memory='We hiked up the hill.\n'+ 'The valley was covered in mist. '.repeat(18).trim();
await p.fill('#photoStory',memory);await p.click('#savePhoto');
await p.waitForSelector('.moreStory:visible');await p.click('.moreStory:visible');
assert.equal(await p.locator('figcaption p').last().textContent(),memory);
await p.reload();await login('photos');await p.click('#stories');
await p.waitForSelector('#gallery figure img');
assert.equal(await p.locator('figcaption p').last().textContent(),memory);
for(const width of [320,375,412]){
 await p.setViewportSize({width,height:820});
 assert(await p.evaluate(()=>{
   const photo=document.querySelector('#gallery .preview').getBoundingClientRect();
   const caption=document.querySelector('#gallery figcaption').getBoundingClientRect();
   return photo.right<caption.left&&document.documentElement.scrollWidth<=innerWidth;
 }));
}
await p.locator('#gallery .preview').first().click();await p.waitForSelector('#viewer[open] img');await p.click('#closePhoto');
await p.click('#daily');
if(process.env.CAPTURE)await p.screenshot({path:'/tmp/photo-check.png'});
await p.getByText('Edit details',{exact:true}).first().click();
await p.fill('#photoDateEnd','');await p.fill('#photoDate','2019-02-21');await p.click('#savePhoto');
await p.waitForSelector("#photoDialog",{state:"hidden"});
await p.click('#grouped');assert.equal(await p.locator('.album').count(),1);
assert.deepEqual(await p.locator('figcaption strong').allTextContents(),['Coffee']);
await p.click('.album');assert.deepEqual(await p.locator('figcaption strong').allTextContents(),['Holiday']);
await p.click('#daily');
await home();await openPage('lists');
assert.equal(await card.count(),2);
await card.last().locator('.pencil').click();
await card.last().locator('li').filter({hasText:'abc'}).getByText('Edit').click();
assert.equal(await p.inputValue('#itemTo'),'2026-12-04');
await p.fill('#itemTo','');
await addRow('Edited','2020-03-27');
assert.equal(await card.last().locator('li').last().locator('time').innerText(),'27/3/20');
await card.last().locator('li').last().getByText('Delete').click();
await p.waitForSelector('.listCard li span:text("Edited")',{state:'detached'});
assert.equal(await card.last().locator('li').count(),1);
for(const width of [320,375,412]){
 await p.setViewportSize({width,height:820});
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
}
await home();await openPage('photos');
await p.getByText('Delete photo',{exact:true}).first().click();
await p.locator('figure').nth(1).waitFor({state:'detached'});
await p.getByText('Delete photo',{exact:true}).click();
await p.waitForSelector('#gallery figure',{state:'detached'});
await p.click('#grouped');await p.click('#startGroup');await p.fill('#uploadGroup','Trip');
await p.setInputFiles('#galleryFiles',['icon-192.png','icon-512.png']);
await p.waitForSelector('.deleteGroup');assert.equal(await p.locator('figure').count(),2);
await p.click('button:text-is("Add to group")');
assert.equal(await p.inputValue('#uploadGroup'),'Trip');
await p.setInputFiles('#galleryFiles','icon-192.png');
await p.waitForSelector('.deleteGroup:text("3")');
await p.click('button:text-is("Ungroup")');await p.waitForSelector('#groupExisting');
assert.equal(await p.locator('figure').count(),3);
await p.click('#groupExisting');await p.fill('#targetGroup','Weekend');
await p.locator('.pickPhoto input').nth(0).check();await p.locator('.pickPhoto input').nth(1).check();
await p.click('#assignGroup');await p.waitForSelector('.deleteGroup:text("2")');
cancelDelete=true;await p.click('.deleteGroup');assert.equal(await p.locator('figure').count(),2);
cancelDelete=false;await p.click('.deleteGroup');await p.waitForSelector('#groupExisting');
assert.equal(await p.locator('figure').count(),1);
assert.equal(photos.size,1);
await p.getByText('Delete photo',{exact:true}).click();await p.waitForSelector('#gallery figure',{state:'detached'});
await home();await openPage('notes');
await p.fill('#text','Draft via back');
await p.goBack();await p.waitForSelector('#homePage');
await openPage('notes');
assert.equal(await p.inputValue('#text'),'Draft via back');
await p.waitForSelector('article p:text("Draft via back")');
await p.locator('article').filter({hasText:'browser note'}).getByText('Move to Chats').click();
await p.waitForSelector('article p:text("browser note")',{state:'detached'});
await home();await openPage('chats');
await p.waitForSelector('#chatList summary:text("browser note")');
assert.equal([...rows.values()].filter(x=>x.kind==='chat').length,1);
assert.deepEqual(errors,[]);console.log('PASS');
}finally{await b.close()}})()
