const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
const b=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});
try{
const p=await b.newPage({viewport:{width:375,height:820}});p.setDefaultTimeout(5000);
const errors=[];p.on('pageerror',e=>errors.push(e.message));
const rows=new Map();let photo;
await p.route('https://example.org/diary/**',r=>r.fulfill({path:process.cwd()+'/'+(r.request().url().split('/').pop()||'index.html')}));
const endpoint=require('fs').readFileSync('diary.js','utf8').match(/const BASE='([^']+)'/)[1];
await p.route(endpoint+'/**',r=>{
 const req=r.request(),url=new URL(req.url()),m=req.method(),q=url.pathname;
 if(q.includes('/signup')){
 assert.equal(url.searchParams.get('redirect_to'),'https://example.org/diary/');
 return r.fulfill({json:{}})
 }
 if(q.includes('/token'))return r.fulfill({json:{user:{id:'abc',email:'sample@example.org'},access_token:'test',expires_at:Date.now()/1000+7200}});
 assert.equal(req.headers().authorization,'Bearer test');
 if(q.includes('/rest/')){
 if(m==='POST'){const item=req.postDataJSON();rows.set(item.id,item)}
 if(m==='PATCH'){
  const item=rows.get(url.searchParams.get('id').slice(3));
  assert.equal(item.kind,'note');Object.assign(item,req.postDataJSON());
  return r.fulfill({json:[item]});
 }
 if(m==='DELETE')rows.delete(url.searchParams.get('id').slice(3));
 if(m==='GET')return r.fulfill({json:[...rows.values()]});
 }
 if(q.includes('/storage/')){
 if(m==='POST')photo=req.postDataBuffer();
 if(m==='GET')return r.fulfill({body:photo,contentType:'image/jpeg'});
 if(m==='DELETE')photo=null;
 }
 return r.fulfill({json:{}});
});
await p.goto('https://example.org/diary/');
const login=async()=>{await p.fill('#email','sample@example.org');await p.fill('#password','example-test');await p.click('#enter');await p.waitForSelector('#diary')};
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
await p.setInputFiles('#chatImage','icon-192.png');
await p.click('#saveChat');await p.waitForSelector('#chatList summary');
assert.equal([...rows.values()].filter(x=>x.kind==='chat').length,1);
await home();await openPage('photos');
assert.equal(await p.locator('figure').count(),0);
await home();await openPage('notes');
assert.equal(await p.locator('article').count(),0);
await home();await openPage('chats');
await p.reload();await login();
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
p.on('dialog',d=>d.accept());
await p.getByText('Delete chat',{exact:true}).click();
await p.waitForSelector('#chatList details',{state:'detached'});
await home();await openPage('notes');
await p.fill('#text','A: Hello\nB: Bye');
await p.setInputFiles('#photo','icon-192.png');await p.click('#save');
await p.waitForSelector('article');assert.equal(rows.size,2);
assert.equal(await p.evaluate(()=>localStorage.length),0);
await p.click('#logout');await p.waitForSelector('#login');await login();
assert.equal(await p.innerText('article p'),'A: Hello\nB: Bye');
await p.click('article button');await p.waitForSelector('article img');
assert.equal(await p.evaluate(()=>document.body.scrollWidth<=innerWidth),true);
await p.getByText('Delete',{exact:true}).click();await p.waitForSelector('article',{state:'detached'});await p.waitForTimeout(300);
assert.equal(rows.size,1);assert.equal(photo,null);await p.evaluate(()=>localStorage.setItem('diary',JSON.stringify([{id:'old',text:'browser note',made:123,date:'2026-01-01'}])));
await p.reload();await login();assert.equal(rows.size,1);
await p.click('#import');await p.waitForSelector('article');
assert.equal(await p.innerText('article p'),'browser note');
assert.equal(rows.size,2);
await home();await openPage('lists');
await p.fill('#datedText','Appointment');
await p.fill('#itemDate','2028-05-17');
await p.click('#datedForm button');
await p.waitForSelector('#datedItems time[datetime="2028-05-17"]');
await p.fill('#datedText','Today item');
await p.click('#datedForm button');
const today=await p.evaluate(()=>iso(new Date()));
await p.waitForSelector('#datedItems time[datetime="'+today+'"]');
for(const text of ['First','Second']){
 await p.fill('#plainText',text);
 await p.click('#plainForm button');
 await p.waitForSelector('#plainItems span:text("'+text+'")');
}
assert.equal([...rows.values()].filter(x=>x.kind==='list'&&x.date===null).length,2);
await home();await openPage('photos');
assert.equal(await p.isVisible('#homePage'),false);
await p.setInputFiles('#galleryFiles','icon-192.png');
await p.waitForSelector('#gallery img');
await p.click('.preview');await p.waitForSelector('#viewer[open] img');
await p.click('#closePhoto');
await p.reload();await login();
await p.waitForSelector('#gallery img');
await home();await openPage('lists');
assert.equal(await p.locator('article').count(),1);
assert.deepEqual(await p.locator('#plainItems span').allTextContents(),['First','Second']);
assert.equal(await p.locator('#datedItems time').count(),2);
await p.locator('#plainItems button').first().click();
await p.fill('#plainText','Edited');
await p.click('#plainForm button');
await p.waitForSelector('#plainItems span:text("Edited")');
await p.locator('#plainItems li').first().getByText('Delete').click();
await p.waitForSelector('#plainItems span:text("Edited")',{state:'detached'});
assert.deepEqual(await p.locator('#plainItems span').allTextContents(),['Second']);
for(const width of [320,375,412]){
 await p.setViewportSize({width,height:820});
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
}
await home();await openPage('photos');
await p.getByText('Delete photo',{exact:true}).click();
await p.waitForSelector('#gallery figure',{state:'detached'});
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
