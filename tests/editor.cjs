// Run with Playwright, Chrome and a trusted Python installation. Tauri dialogs are simulated.
const { chromium }=require('playwright')
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const {execFileSync}=require('node:child_process')
const file=n=>path.resolve(__dirname,'..',n)
const runner=fs.readFileSync(file('src-tauri/runner.py'),'utf8')
const sample=String.raw`# Sample

| Variable | Value |
| --- | --- |
| $x\_1$ | $\\sqrt\[4\]{16}$ |

[Website](https://example.org) [Blocked](javascript:alert(1))

~~~python
print(int(input())*7)
~~~`
async function test(){
 const b=await chromium.launch({channel:'chrome',headless:true,args:['--disable-crashpad','--disable-gpu']})
 try{
 const page=await b.newPage({viewport:{width:1100,height:720}})
 page.setDefaultTimeout(5000)
 let errors=[],saves=[],links=[],runs=0
 page.on('pageerror',e=>errors.push(e.message))
 await page.exposeFunction('dispatch',(cmd,data)=>{
  if(cmd==='start')return null
  if(cmd==='open_doc')return {text:sample,name:'Example.md',local:true}
  if(cmd==='browse_folder')return {name:'Projects',files:['Alpha.md','Beta.md']}
  if(cmd==='open_entry'){assert.equal(data.index,1);return {text:'# Beta',name:'Beta.md',local:true}}
  if(cmd==='save'){saves.push(data);return data.name}
  if(cmd==='link'){links.push(data.href);return}
  if(cmd==='run'){runs++;return JSON.parse(execFileSync(process.env.VOIDNOTES_PYTHON||'python',['-I','-X','utf8','-c',runner],{input:JSON.stringify(data.data),encoding:'utf8'}))}
  throw Error(cmd)
 })
 await page.addInitScript(()=>{window.__TAURI__={core:{invoke:(...args)=>window.dispatch(...args)},window:{getCurrentWindow:()=>({setTitle:async()=>{},onCloseRequested:async cb=>{window.closeHandler=cb}})}}})
 await page.goto(pathToFileURL(file('ui/index.html')).href)
 await page.waitForSelector('#startNew:enabled')
 assert.equal(await page.isVisible('main'),false)
 if(process.env.PREVIEW)await page.screenshot({path:process.env.PREVIEW})
 await page.click('#startNew');await page.fill('#source','# New note')
 await page.click('#home')
 assert.ok((await page.innerText('#resume')).includes('Unsaved'))
 await page.click('#resume');assert.equal(await page.inputValue('#source'),'# New note')
 await page.click('#save');await page.waitForSelector('#home:enabled')
 assert.equal(saves[0].saveAs,true)
 await page.click('#home');await page.click('#browse')
 await page.fill('#search','bet');await page.click('#files button')
 await page.waitForSelector('main:visible')
 assert.equal(await page.inputValue('#source'),'# Beta')
 await page.click('#home');await page.click('#startOpen')
 await page.waitForSelector('mroot');assert.equal(await page.locator('msub').count(),1)
 assert.equal(await page.locator('#page a').count(),1);await page.click('#page a')
 await page.click('#repair');await page.click('#save');await page.waitForSelector('#home:enabled')
 assert.equal(saves[1].saveAs,false);assert.deepEqual(links,['https://example.org/'])
 assert.equal(runs,0)
 await page.click('.run');await page.click('button[value=cancel]');assert.equal(runs,0)
 await page.locator('details').nth(1).locator('summary').click()
 await page.fill('.stdin','6');await page.click('.run');await page.click('button[value=yes]')
 await page.waitForFunction(()=>document.querySelector('.out').innerText.trim()==='42')
 assert.equal(runs,1);assert.deepEqual(errors,[])
 console.log('PASS: start screen, new, resume, browse, filter, open, save, math, links and Python consent/input')
 }finally{await b.close()}
}
test().catch(e=>{console.error(e);process.exitCode=1})