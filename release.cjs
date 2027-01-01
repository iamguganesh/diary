// Increment the app release and invalidate all script URLs together before publishing.
const fs=require('node:fs');
const original=fs.readFileSync('index.html','utf8');
const marker=/<meta name="diary-release" content="(\d+)">/;
const version=Number(original.match(marker)[1])+1;
const html=original.replace(marker,'<meta name="diary-release" content="'+version+'">')
  .replace(/(src="\.\/[^"]+\.js\?v=)\d+"/g,(_,prefix)=>prefix+version+'"');
fs.writeFileSync('index.html',html);
console.log('My Diary release '+version);
