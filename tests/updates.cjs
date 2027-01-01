const {chromium,devices}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),http=require('node:http');
const html=fs.readFileSync('index.html','utf8');
const version=Number(html.match(/name="diary-release" content="(\d+)"/)[1]);
let release=version, unavailable=false;
const server=http.createServer((req,res)=>{
  const url=new URL(req.url,'http://localhost');
  if(unavailable && url.searchParams.has('diaryUpdate')){res.writeHead(503);res.end();return}
  const file=url.pathname.slice(7)||'index.html';
  if(!/^[a-z0-9.-]+$/.test(file)||!fs.existsSync(file)){res.writeHead(404);res.end();return}
  res.setHeader('Content-Type',{'js':'application/javascript','html':'text/html','webmanifest':'application/manifest+json','png':'image/png'}[file.split('.').pop()]||'text/plain');
  res.setHeader('Cache-Control','public, max-age=600');
  res.end(file==='index.html'?html.replace('diary-release" content="'+version,'diary-release" content="'+release).replaceAll('.js?v='+version,'.js?v='+release):fs.readFileSync(file));
});
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const root='http://127.0.0.1:'+server.address().port+'/diary/';
 const b=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});
 try{
  const p=await b.newPage(devices['Pixel 7']);p.setDefaultTimeout(8000);
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  const endpoint=fs.readFileSync('diary.js','utf8').match(/const BASE='([^']+)'/)[1];
  await p.route(endpoint+'/**',r=>r.fulfill({json:r.request().url().includes('/token')?
    {user:{id:'demo',email:'demo@example.org'},access_token:'test',refresh_token:'mock-refresh',expires_at:Date.now()/1000+7200}:r.request().url().includes("unlock_diary")?"test-grant":[]}));
  await p.goto(root);await p.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));
  const check=()=>p.click('#checkUpdate');
  const message=text=>p.locator('#updateStatus').filter({hasText:text}).waitFor();
  await check();await message('up to date');
  await p.context().setOffline(true);await check();await message('Couldn’t check');
  release++;
  await p.context().setOffline(false);await message('update is ready');
  await p.fill('#email','demo@example.org');await p.fill('#password','testpassword');await p.click('#enter');await p.waitForSelector('#planner');await p.evaluate(()=>promptUnlock());await p.fill('#passcode','demo');await p.click('#unlock');
  await p.click('[data-page=chats]');await p.fill('#chatText','draft');
  await p.click('#pageSwitch');await check();await message('draft in Chats');
  await p.click('[data-page=chats]');assert.equal(await p.inputValue('#chatText'),'draft');
  await p.click('#saveChat');await messageInChat();
  async function messageInChat(){await p.locator('#chatStatus').filter({hasText:'saved'}).waitFor()}
  await p.click('#pageSwitch');
  p.once('dialog',d=>d.dismiss());await check();assert.equal(p.url(),root);
  unavailable=true;p.once('dialog',d=>d.accept());await check();await message('unavailable');
  assert(await p.isVisible('#homePage'));
  unavailable=false;p.once('dialog',d=>d.accept());
  await Promise.all([p.waitForNavigation(),check()]);
  await message('up to date');assert.equal(p.url(),root);
  assert.equal(await p.locator('meta[name=diary-release]').getAttribute('content'),String(release));
  await p.waitForSelector('#planner');
  assert.deepEqual(errors,[]);console.log('Update tests passed');
 }finally{await b.close();server.close()}
})().catch(e=>{console.error(e);process.exit(1)});
