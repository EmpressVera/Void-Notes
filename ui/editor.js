const host = window.__TAURI__.window.getCurrentWindow()
async function invoke(action, data = {}) {
  try { return await window.__TAURI__.core.invoke(action, data) }
  catch (err) { throw new Error(err?.message || String(err)) }
}
let pending = false
function lockFile(active) {
  pending = active
  src.readOnly = active
  for (const id of ['newDoc','home','startNew','startOpen','browse','resume','open','save','saveAs','link']) $(id).disabled = active
}
function normalizeMath(t){
 return t.replace(/\\\\(?=[a-zA-Z,;:!])/g,'\\').replace(/\\([_<>\[\]])/g,'$1')
}
function repaired(text){
 let fence='',display=''
 return text.split('\n').map((line,i,lines)=>{
 let f=/^ {0,3}([\x60~]{3,})/.exec(line)
 if(f){if(!fence)fence=f[1];else if(f[1][0]===fence[0]&&f[1].length>=fence.length)fence='';return line}
 if(fence)return line
 let t=line.trim()
 if(display){if(t===display){display='';return line}return normalizeMath(line)}
 if(t==='$$'||t==='\\['){display=t==='$$'?t:'\\]';return line}
 if(/^ {4}/.test(line))return line
 return line.replace(/(\x60+).*?\1|\$\$.*?\$\$|\$(?!\s)(?:\\.|[^$\\])+\$|\\\(.+?\\\)|\\\[.+?\\\]/g,x=>x[0]==='\x60'?x:x.startsWith('\\[')?'\\['+normalizeMath(x.slice(2,-2))+'\\]':normalizeMath(x))
 }).join('\n')
}
function external(href){
 try{let u=new URL(href);return ['http:','https:','mailto:'].includes(u.protocol)?u.href:null}catch{return null}
}
function anchor(t,parser){
 let href=external(t.href)||(/^#[^\s]*$/.test(t.href)?t.href:null),label=parser.parseInline(t.tokens)
 return href?'<a href="'+esc(href)+'" title="'+esc(href)+'">'+label+'</a>':label
}
function follow(e){
 let a=e.target.closest('a');if(!a)return;e.preventDefault()
 let h=a.getAttribute('href')
 if(h.startsWith('#')){
 let slug=t=>t.toLowerCase().trim().replace(/[^\p{L}\p{N}\s_-]/gu,'').replace(/\s+/g,'-')
 let target=[...page.querySelectorAll('h1,h2,h3,h4,h5,h6')].find(el=>slug(el.textContent)===slug(h.slice(1)))
 if(target)jump(target,target.textContent);else say('Heading not found')
 }else if(external(h))invoke('link',{href:h}).catch(e=>say(e.message))
}

const $=id=>document.getElementById(id),src=$('source'),page=$('page'),article=page.parentNode,main=document.querySelector('main'),say=t=>$(document.body.classList.contains('home')?'homeStatus':'status').textContent=t
let nameDoc,handle,baseline,stamp,timer,blocks=[],cache=new Map()
const md=new marked.Marked({gfm:true,extensions:[
{name:'displaymath',level:'block',start(s){return s.search(/\$\$|\\\[/)},tokenizer(s){let m=/^(?:\$\$([\s\S]*?)\$\$|\\\[([\s\S]*?)\\\])[ \t]*(?:\n|$)/.exec(s);if(m)return {type:'displaymath',raw:m[0],text:m[1]??m[2]}},renderer(t){return '<div class="eq">'+formula(normalizeMath(t.text.trim()),true)+'</div>'}},
{name:'inlineformula',level:'inline',start(s){return s.search(/\$|\\\(/)},tokenizer(s){let m=/^(?:\$(?!\s|\$)((?:\\.|[^\n$\\])+?)\$(?!\d)|\\\((.+?)\\\))/.exec(s);if(m)return {type:'inlineformula',raw:m[0],text:m[1]??m[2]}},renderer(t){return formula(normalizeMath(t.text),false)}}
],renderer:{
 html(t){return esc(t.text)},image(t){return esc(t.text||'Image')},link(t){return anchor(t,this.parser)},
 code(t){let lang=(t.lang||'').split(/\s/)[0].toLowerCase()
 if(!['','py','python','python3'].includes(lang))return '<pre><code>'+esc(t.text)+'</code></pre>'
 let id=blocks.push(t.text)-1;return '<div class="panel" data-id="'+id+'"></div>'}
}})
function panel(el){
 const code=blocks[+el.dataset.id]
 const state=cache.get(code)||{stdin:'',result:''}
 cache.set(code,state)
 el.innerHTML='<details open><summary>Python source</summary><pre>'+esc(code)+'</pre></details><details><summary>Standard input</summary><textarea class="stdin" placeholder="One input per line"></textarea></details><div class="bar"><button class="run">Run as Python</button></div><pre class="out" hidden></pre>'
 const q=c=>el.querySelector('.'+c)
 q('stdin').value=state.stdin
 q('stdin').oninput=()=>{state.stdin=q('stdin').value;show('')}
 function show(t){state.result=t;q('out').hidden=!t;q('out').textContent=t}
 show(state.result)
 async function run(){
   const data={code,stdin:state.stdin}
   let dlg=$('confirmRun');$('review').textContent=code;dlg.returnValue='';dlg.showModal()
   await new Promise(done=>dlg.onclose=done);if(dlg.returnValue!=='yes')return
   show('Running…')
   try{let r=await invoke('run',{data});show((r.exit?'Exit '+r.exit+'\n':'')+(r.output||'Completed without output.'))}catch(e){show(e.message)}
   if(el.isConnected)q('out').scrollIntoView({block:'nearest'})
   if(!el.isConnected&&cache.get(code)===state)render()
 }
 q('run').onclick=run
}
function render(){
 clearTimeout(timer);blocks=[]
 let pos=article.scrollTop;let expanded=[...page.querySelectorAll('.panel')].map(p=>[...p.querySelectorAll('details')].map(d=>d.open))
 try{
 let view=document.createElement('template');view.innerHTML=md.parse(repaired(src.value))
 const allowed=new Set('a h1 h2 h3 h4 h5 h6 hr p br em strong del div span pre code table thead tbody tr th td blockquote ul ol li math mrow mi mn mo mtext msqrt mroot mfrac msub msup msubsup munder mover munderover mspace'.split(' '))
 for(let a of view.content.querySelectorAll('*')){
 if(!allowed.has(a.localName)){a.remove();continue}
 for(let attr of [...a.attributes])if(!['href','class','title','display','data-id','align','start','mathvariant','width'].includes(attr.name))a.removeAttribute(attr.name)
 }
 page.replaceChildren(view.content)
 for(let el of page.querySelectorAll('.panel')){panel(el);if(expanded[el.dataset.id])el.querySelectorAll('details').forEach((d,i)=>d.open=expanded[el.dataset.id][i])}
 for(let table of page.querySelectorAll('table')){let w=document.createElement('div');w.className='scroll';table.replaceWith(w);w.append(table)}
 let o=$('outline');o.replaceChildren(new Option('Jump to section',''))
 page.querySelectorAll('h1,h2,h3').forEach((h,i)=>o.add(new Option(h.textContent,i)))
 $('calc').hidden=!blocks.length
 $('repair').disabled=repaired(src.value)===src.value;let bad=page.querySelectorAll('.bad').length
 const formulas=page.querySelectorAll('math').length
 $('count').textContent=formulas+(formulas===1?' formula':' formulas')+' · '+blocks.length+(blocks.length===1?' code block':' code blocks')+(bad?' · '+bad+' math warnings':'')
 article.scrollTop=pos
 }catch(e){say(e.message)}
}
function mode(k){main.className=k;for(let b of ['split','read','edit'])$(b).classList.toggle('on',k===b)}
for(let k of ['split','read','edit'])$(k).onclick=()=>mode(k)
function jump(el,needle){if(!el)return;if(main.className==='edit')mode('split');el.scrollIntoView({block:'start'});let n=src.value.indexOf(needle);if(n>=0){src.setSelectionRange(n,n);src.blur();let temp=document.createElement('div');temp.style.cssText='position:absolute;visibility:hidden;white-space:pre-wrap;overflow-wrap:break-word;font:'+getComputedStyle(src).font+';width:'+(src.clientWidth-50)+'px';temp.textContent=src.value.slice(0,n);document.body.append(temp);src.scrollTop=temp.offsetHeight-20;temp.remove()}}
$('outline').onchange=e=>{let h=page.querySelectorAll('h1,h2,h3')[e.target.value];if(h)jump(h,h.textContent);e.target.value=''}
$('calc').onclick=()=>{let p=page.querySelector('.panel');if(p)jump(p,blocks[p.dataset.id])}
function dirty(){return src.value!==baseline}

function label(){$('filename').textContent=(dirty()?'● ':'')+nameDoc;document.title=$('filename').textContent+' · Void Notes';host.setTitle(document.title).catch(e=>say(String(e)))}
function loadDoc(t,n,h=false){resume();src.value=t;baseline=src.value;nameDoc=n;handle=h;cache.clear();label();render();article.scrollTop=src.scrollTop=0;say(h?'Opened local file':'Save to choose a local file')}
const ok=()=>!pending&&(!dirty()||confirm('Discard unsaved changes?'))
host.onCloseRequested(e=>{if(!ok())e.preventDefault()}).catch(e=>say(String(e)))
src.oninput=()=>{label();say(dirty()?'Unsaved changes':'No changes');clearTimeout(timer);timer=setTimeout(render,150)}
$('newDoc').onclick=()=>{if(ok()){loadDoc('','Untitled.md');mode('split');src.focus()}}
async function openDoc(action,args={}) {
 if (!ok()) return
 lockFile(true)
 try { const f=await invoke(action,args); if(f)loadDoc(f.text,f.name,f.local) }
 catch(e){say(e.message)}
 finally {lockFile(false)}
}
$('open').onclick=()=>openDoc('open_doc')
async function save(as){
 if(pending)return
 lockFile(true)
 let text=src.value
 try{let n=await invoke('save',{saveAs:as||!handle,name:nameDoc,text});if(n){baseline=text;nameDoc=n;handle=true;label();say('Saved '+n)}}
 catch(e){say(e.message)}finally{lockFile(false)}
}
$('save').onclick=()=>save(false);$('saveAs').onclick=()=>save(true)
$('repair').onclick=()=>{let t=repaired(src.value);if(t===src.value)return say('No escaped math detected.');src.focus();src.select();document.execCommand('insertText',false,t);render();say('Math repaired · Ctrl+Z to undo · Save to keep changes')}
function addLink(){
 if(pending)return
 let a=src.selectionStart,b=src.selectionEnd,label=src.value.slice(a,b)||'Link text',url=prompt('Enter an https://, http://, mailto: or #heading link','https://')
 if(!url)return
 if(!external(url)&&!url.startsWith('#'))return say('Unsupported link type.')
 src.focus();src.setSelectionRange(a,b);document.execCommand('insertText',false,'['+label+']('+url.replaceAll(' ','%20')+')')
}
$('link').onclick=addLink;page.onclick=follow;page.onauxclick=e=>{if(e.target.closest('a'))e.preventDefault()}
let listing=null
function goHome(){
 if(pending)return
 document.body.classList.add('home')
 $('resume').hidden=!nameDoc
 $('resume').textContent='Return to '+(nameDoc||'')+(dirty()?' • Unsaved':'')
 $('homeStatus').textContent=''
 $('startNew').focus({preventScroll:true})
}
function resume(){
 document.body.classList.remove('home')
 if(main.className!=='read')src.focus({preventScroll:true})
}
function showFiles(){
 const list=$('files'),term=$('search').value.toLowerCase()
 list.replaceChildren()
 listing.files.forEach((name,index)=>{
  if(!name.toLowerCase().includes(term))return
  const entry=document.createElement('button')
  entry.textContent=name
  entry.onclick=()=>openDoc('open_entry',{index})
  list.append(entry)
 })
 if(!list.childElementCount)list.textContent=term?'No matching files':'No Markdown files in this folder'
}
async function browse(){
 if(pending)return
 goHome()
 lockFile(true)
 try{
  const folder=await invoke('browse_folder')
  if(!folder)return
  listing=folder
  $('folderName').textContent=folder.name||'Markdown files'
  $('directory').hidden=false
  $('search').value=''
  showFiles()
  $('search').focus()
 }catch(err){say(err.message)}finally{lockFile(false)}
}
$('search').oninput=showFiles
$('search').onkeydown=e=>{if(e.key==='Enter')$('files').querySelector('button')?.click()}
$('browse').onclick=browse
$('home').onclick=goHome
$('resume').onclick=resume
$('startNew').onclick=()=>$('newDoc').click()
$('startOpen').onclick=()=>$('open').click()
document.ondragover=e=>{e.preventDefault();document.body.classList.add('dragging')}
document.ondragleave=e=>{if(!e.relatedTarget)document.body.classList.remove('dragging')}
document.ondrop=async e=>{
 e.preventDefault();document.body.classList.remove('dragging')
 const f=e.dataTransfer.files[0]
 if(!f||pending)return
 if(!/\.(md|markdown|mdown|txt)$/i.test(f.name))return say('Drop a Markdown or text file.')
 if(!ok())return
 lockFile(true)
 try{loadDoc(await f.text(),f.name);say('Opened a copy. Use Save as to choose its location.')}
 catch(err){say(err.message)}finally{lockFile(false)}
}
document.onkeydown=e=>{
 if($('confirmRun').open)return
 let k=e.key.toLowerCase()
 if(k==='escape'&&document.body.classList.contains('home')&&nameDoc&&!pending){resume();return}
 if(k==='f5'||(e.ctrlKey&&k==='r')){e.preventDefault();return}
 if(!e.ctrlKey||!['n','o','k','s','h'].includes(k))return
 e.preventDefault()
 if(pending)return
 if(k==='n')$('newDoc').click()
 else if(k==='o')e.shiftKey?browse():openDoc('open_doc')
 else if(k==='h')goHome()
 else if(!document.body.classList.contains('home'))k==='s'?save(e.shiftKey):addLink()
}
baseline=''
openDoc('start')