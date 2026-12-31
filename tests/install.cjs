const {chromium,devices}=require('playwright'),assert=require('node:assert/strict');
const http=require('node:http'),fs=require('node:fs');
const server=http.createServer((req,res)=>{
 const name=req.url==='/diary/'?'index.html':req.url.slice(7);
 if(!/^[a-z0-9.-]+$/.test(name)||!fs.existsSync(name)){res.writeHead(404);res.end();return}
 res.setHeader('Content-Type',{'js':'application/javascript','html':'text/html','webmanifest':'application/manifest+json','png':'image/png'}[name.split('.').pop()]||'text/plain');
 res.end(fs.readFileSync(name));
});
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const root=process.env.LIVE?'https://iamguganesh.github.io/diary/':'http://127.0.0.1:'+server.address().port+'/diary/';
 const b=await chromium.launchPersistentContext('',{...devices['Pixel 7'],ignoreHTTPSErrors:true,executablePath:'/usr/bin/chromium',args:['--no-sandbox', '--ignore-certificate-errors']});
 try{
 const p=await b.newPage();
 p.setDefaultTimeout(9000);
 const cdp=await p.context().newCDPSession(p);
 await cdp.send('Page.enable');
 await p.goto(root);
 const scope=await p.evaluate(async()=>Promise.race([navigator.serviceWorker.ready.then(r=>r.scope),new Promise(r=>setTimeout(()=>r('timeout'),8000))]));
 assert.equal(scope,root);
 const manifest=await cdp.send('Page.getAppManifest');
 assert.deepEqual(manifest.errors,[]);
 assert.equal(new URL(JSON.parse(manifest.data).start_url,manifest.url).href,root);
 console.log(root,await cdp.send('Page.getInstallabilityErrors'));
 await p.reload();
 if(await p.innerText('#install')==='Add to Home screen')await p.click('#install');
 if(await p.isVisible('#installHelp')){
 assert.match(await p.innerText('#installSteps'),/Chrome.*Install/);
 assert.equal(await p.inputValue('#installUrl'),root);
 }
 await p.evaluate(()=>{
 const e=new Event('beforeinstallprompt',{cancelable:true});
 e.prompt=async()=>{window.triggered=true};
 e.userChoice=Promise.resolve({outcome:'dismissed'});
 window.dispatchEvent(e);
 });
 await p.getByText('Install My Diary',{exact:true}).click();
 assert(await p.evaluate(()=>window.triggered));
 assert(await p.isVisible('#installHelp'));
 await p.evaluate(()=>window.dispatchEvent(new Event('appinstalled')));
 assert(!await p.isVisible('#installBox'));
 await p.context().setOffline(true);await p.reload();assert.match(await p.innerText('body'),/Connect to the internet/);
 console.log('PASS');
 }finally{await b.close();server.close()}
})().catch(e=>{console.error(e);process.exit(1)});
