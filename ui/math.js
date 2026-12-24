const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
function formula(src,block){
 const sym=Object.fromEntries('alpha beta gamma delta epsilon zeta eta theta iota kappa lambda mu nu xi omicron pi rho sigma tau upsilon phi chi psi omega Gamma Delta Theta Lambda Xi Pi Sigma Upsilon Phi Psi Omega varepsilon varphi partial nabla infty approx ge le geq leq neq ne equiv sim cdot times div pm mp to rightarrow leftarrow leftrightarrow uparrow downarrow Rightarrow Leftarrow Leftrightarrow in notin subset subseteq forall exists cup cap int iint oint sum prod ldots cdots lbrace rbrace langle rangle vert'.split(' ').map((n,i)=>[n,Array.from('αβγδεζηθικλμνξοπρστυφχψωΓΔΘΛΞΠΣΥΦΨΩϵϕ∂∇∞≈≥≤≥≤≠≠≡∼⋅×÷±∓→→←↔↑↓⇒⇐⇔∈∉⊂⊆∀∃∪∩∫∬∮∑∏…⋯{}⟨⟩|')[i]]))
 const tag=(n,x)=>'<m'+n+'>'+x+'</m'+n+'>',op=x=>tag('o',esc(x)),row=x=>tag('row',x)
 let i=0,s=src.replace(/\\(?:left|right|displaystyle|limits)\b/g,'').replace(/\\rm\s+([^}]+)/g,'\\mathrm{$1}')
 function skip(){while(/\s/.test(s[i]||''))i++}
 function group(end){
   let out=''; skip()
   while(i<s.length&&s[i]!==end){
     let base=atom(),low='',high=''
     skip()
     while(['^','_',"'"].includes(s[i])){
       let c=s[i++]; if(c==='_')low=atom();else high+=c==="'"?op('′'):atom()
       skip()
     }
     let big=block&&/^(<mo>(∑|∏)<\/mo>|<mi[^>]*>lim<\/mi>)$/.test(base)
     out+=low||high?tag(big?(low&&high?'underover':low?'under':'over'):(low&&high?'subsup':low?'sub':'sup'),base+(low?row(low):'')+(high?row(high):'')):base
   }
   if(end&&s[i++]!==end) throw Error('Missing '+end)
   return row(out)
 }
 function atom(){
   skip();let c=s[i++]
   if(!c||c==='}')throw Error('Incomplete expression')
   if(c==='{')return group('}')
   if(c==='\\'){
     let n=s.slice(i).match(/^[a-zA-Z]+|^./)?.[0]||'';i+=n.length
     if(['frac','tfrac','dfrac'].includes(n))return tag('frac',atom()+atom())
     if(n==='sqrt'){skip();if(s[i]==='['){i++;let degree=group(']');return tag('root',atom()+degree)}return tag('sqrt',atom())}
     if(['text','mathrm','operatorname','mathbf','mathit','mathbb'].includes(n)){
       skip();let m=s.slice(i).match(/^\{([^{}]*)\}/);if(!m)return atom();i+=m[0].length
       return '<mtext style="font-weight:'+(n==='mathbf'?'bold':'normal')+';font-style:'+(n==='mathit'?'italic':'normal')+'">'+esc(m[1])+'</mtext>'
     }
     if(['hat','bar','overline','vec','dot'].includes(n))return tag('over',atom()+op(({hat:'^',vec:'→',dot:'˙'})[n]||'¯'))
     if(['quad','qquad',',','!',';',':',' '].includes(n))return '<mspace width="'+(n==='quad'?1:n==='qquad'?2:n==='!'?0:0.18)+'em"/>'
     if(/^(ln|log|sin|cos|tan|cot|sec|csc|exp|arcsin|arccos|arctan|sinh|cosh|tanh|min|max|lim|det|mod)$/.test(n))return '<mi mathvariant="normal">'+n+'</mi>'
     if(Object.hasOwn(sym,n))return tag(/[α-ωΑ-Ωϵϕ∂∇∞]/.test(sym[n])?'i':'o',esc(sym[n]))
     if(n.length===1)return op(n)
     throw Error('Unsupported command \\'+n)
   }
   return /[0-9.]/.test(c)?tag('n',c):/\p{L}/u.test(c)?tag('i',esc(c)):op(c==='-'?'−':c)
 }
 try{return '<math title="'+esc(src)+'" display="'+(block?'block':'inline')+'">'+group()+'</math>'}
 catch(e){return '<code class="bad" title="'+esc(e.message)+'">'+esc(src)+'</code>'}
}