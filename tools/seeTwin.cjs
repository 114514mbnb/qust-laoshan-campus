const {chromium}=require('playwright');
(async()=>{
require('fs').mkdirSync('preview',{recursive:true});
const b=await chromium.launch({channel:'chrome'});
try{
const p=await b.newPage({viewport:{width:1440,height:940}});
p.on('console',m=>console.log(m.text().slice(0,300)));p.on('pageerror',m=>{console.error(m);process.exitCode=1});
await p.context().setOffline(true);
await p.goto(require('node:url').pathToFileURL(require('path').resolve('campus.html')).href);
const snap=async name=>{await p.waitForTimeout(850);await p.screenshot({path:'preview/twin-'+name+'.png'})};
await snap('home');await p.click('#fly');await p.keyboard.down('KeyW');await p.waitForTimeout(450);await p.keyboard.up('KeyW');await snap('fly');await p.click('#walk');await snap('walk');await p.keyboard.press('Escape');
if(process.argv.includes('all')){
await p.locator('[data-view=top]').click();await snap('top');
await p.locator('[data-view=south]').click();await snap('south');
await p.fill('#query','图书馆');await p.press('#query','Enter');await snap('library');
await p.locator('#home').click();await p.waitForTimeout(800);await p.setViewportSize({width:390,height:844});await snap('mobile');
}
}finally{await b.close()}
})().catch(e=>{console.log(e);process.exitCode=1});


