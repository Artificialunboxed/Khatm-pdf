/* global __dirname */
const {chromium}=require('playwright-core'),fs=require('node:fs');
(async()=>{
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/chromium'});
try{
for(const [kind,width,height,dir] of [['ios',1320,2868,'App-Store-iPhone'],['pad',2064,2752,'App-Store-iPad'],['play',1080,1920,'Google-Play']]){
const p=await browser.newPage({viewport:{width,height}});
await p.route('**/*',route=>route.fulfill({path:__dirname+new URL(route.request().url()).pathname}));
fs.mkdirSync('artwork/'+dir,{recursive:true});
for(const [i,name] of ['Sign-and-stamp','Scan','Quick-edit','Folder'].entries()){
await p.goto('https://gallery.test/gallery.html?'+kind+'='+i);
await p.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(img=>img.decode()));});
await p.screenshot({path:'artwork/'+dir+'/0'+(i+1)+'-'+name+'.png'});
}
await p.close();
}
}finally{await browser.close()}
})();
