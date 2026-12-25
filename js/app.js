// Book.list(chapters) comes from chapters/list.js; Book.add(id, content) comes from each chapter's own file, loaded when it is opened.
const Book={parts:[],chapters:[],data:{},list(p){this.parts=p;this.chapters=p.flatMap(x=>x.chapters).filter(c=>c.sections);App.start()},add(id,d){this.data[id]=d}};
const App=(()=>{
const PDFEN=true; // English PDFs are in pdf/en/
const $=s=>document.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)],esc=s=>String(s).replace(/[&<>"']/g,c=>`&#${c.charCodeAt(0)};`);
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches,KEY='pocketsx:v1';
const ICON={play:'<path d="M8 5l11 7-11 7z"/>',pause:'<path d="M7 5h3.500v14H7zM13.500 5H17v14h-3.500z"/>'},tick='<span class="dot"><svg viewBox="0 0 24 24"><path d="M5 13l4 4 10-10"/></svg></span>';
const VER=(document.currentScript?.src.match(/v=(\w+)/)||[])[1]||'1',fresh=f=>f+'?v='+VER; // one number in index.html renews every file after an update
let mem={done:{},last:'',at:0,rate:1};try{mem={...mem,...JSON.parse(localStorage.getItem(KEY)||'{}')}}catch(e){}if(!mem.done||typeof mem.done!=='object')mem.done={};if(typeof mem.last!=='string')mem.last='';if(!(mem.at>=0))mem.at=0;if(![1,1.2,1.4,.8].includes(mem.rate))mem.rate=1;
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(mem))}catch(e){}};
// another tab of the site finished a topic: keep its ticks, or the next save here would wipe them
addEventListener('storage',e=>{if(e.key===KEY&&e.newValue)try{Object.assign(mem.done,JSON.parse(e.newValue).done);if(Book.chapters.length)drawToc()}catch(x){}});
let hurry=false,route='',ch=null,sec=null,P=[],cur=-1,run=0,state='idle',own=false,sound=true,rate=+mem.rate||1,mpc=Voice.MS()/rate,heard=0,sub=0,tm=[],query='',hold=false;
// ---------- routes: #home, #ch1, #ch1-wall ----------
const secs=c=>c.sections,key=(c,s)=>`${c.id}-${s[0]}`,isDone=k=>!!mem.done[k];
const find=r=>{const[a,b]=r.split('-'),c=Book.chapters.find(c=>c.id===a);if(!c)return null;return{c,s:secs(c).find(s=>s[0]===b)||secs(c)[0]}};
const near=d=>{const L=Book.chapters.filter(c=>!c.read===!ch.read).flatMap(c=>secs(c).map(s=>({c,s}))),i=L.findIndex(x=>x.c===ch&&x.s===sec);return L[i+d]};
async function go(r,o={}){
 r=r||'home';document.querySelectorAll('dialog[open]').forEach(d=>d.close());const f=find(r);route=f?key(f.c,f.s):'home';if(location.hash.slice(1)!==route){if(o.fix)try{history.replaceState(history.state,'','#'+route)}catch(e){location.hash=route}else location.hash=route} // fix: a short or unknown address is corrected in place, so Back still leaves it
 halt();P=[];cur=-1;hurry=false;toc(false);if(!f){ch=sec=null;home();return}
 ch=f.c;sec=f.s;if(!Book.data[ch.id]){$('#main').innerHTML=`<p class="msg">${BI('กำลังเปิดบทเรียน','Opening the lesson')}</p>`;try{await load(ch)}catch(e){hurry=false;if(route===key(f.c,f.s)){$('#bar').hidden=true;$('#main').innerHTML=`<p class="msg">${BI('เปิดบทนี้ไม่ได้ เช็กอินเทอร์เน็ตแล้วลองอีกครั้ง','This chapter could not open. Check the internet connection and try again')}<button type="button">${BI('ลองอีกครั้ง','Try again')}</button></p>`;$('.msg button').onclick=()=>go(route,o)}return}if(route!==key(f.c,f.s))return}
 topic(o);
}
// a chapter with read:1 is a plain reading page (appendix): no voice, no pictures, and it is never the "continue" lesson
const nm=c=>c.read?`Appendix ${c.no}`:`${BI('บทที่','Chapter')} ${c.no}`;
const nmText=c=>`${BI('บทที่','chapter')} ${c.no}`;
const load=c=>new Promise((ok,no)=>{const s=document.createElement('script');s.src=fresh(c.file);s.onload=()=>Book.data[c.id]?ok():no();s.onerror=no;document.body.append(s)});
addEventListener('hashchange',()=>{const r=location.hash.slice(1)||'home';if(r!==route)go(r,{fix:1})});
// ---------- contents ----------
const item=c=>s=>{const k=key(c,s);return`<li><a href="#${k}" class="${isDone(k)?'done':''}" ${k===route?'aria-current="page"':''}>${tick}<span>${esc(s[1])}</span></a></li>`};
// a long chapter can set groups:{first topic id:"group name"}; each group folds, and the one being studied is open
const items=(c,q)=>{let gr='';const has=t=>String(t).toLowerCase().includes(q),whole=q&&(has(c.title)||(c.has||[]).some(has)||q===String(c.no)||q===nmText(c)),L=secs(c).filter(s=>{gr=c.groups?.[s[0]]||gr;return!q||whole||has(s[1])||gr&&has(gr)});if(!c.groups||q)return L.map(item(c)).join('');
 const g=[];L.forEach(s=>{if(c.groups[s[0]]||!g.length)g.push({n:c.groups[s[0]]||'',s:[]});g.at(-1).s.push(s)});const now=Math.max(0,g.findIndex(x=>x.s.some(s=>key(c,s)===(route==='home'?mem.last:route))));
 return g.map((x,i)=>`<li class="grp"><details ${i===now?'open':''}><summary>${esc(x.n)}<small>${x.s.filter(s=>isDone(key(c,s))).length}/${x.s.length}</small></summary><ol class="secs">${x.s.map(item(c)).join('')}</ol></details></li>`).join('')};
// ---------- PDF summary of a chapter (c.pdf in list.js) ----------
// Inside Claude a page saves files only through the downloads capability; on any other site the link itself downloads.
const DL='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11M7 10.500l5 5 5-5M5 20h14"/></svg>',pdfOf=c=>Lang.en&&PDFEN?c.pdf.replace('pdf/','pdf/en/'):c.pdf,pdfName=c=>`Pocket Sx ${c.read?'Appendix ':''}${c.no} ${c.title}${Lang.en&&PDFEN?' - English':''}.pdf`.replace(/–/g,'-').replace(/[^A-Za-z0-9ก-๙ ._-]/g,'');
const pdfBtn=(c,long)=>c.pdf?`<a class="pdf${long?' long':''}" href="${esc(pdfOf(c))}" download="${esc(pdfName(c))}" data-pdf="${c.id}" aria-label="${BI('ดาวน์โหลด PDF','Download PDF')} ${esc(c.title)}">${DL}<span>${long?BI('PDF สรุปบทนี้','PDF of this chapter'):'PDF'}</span></a>`:'';
const files=window.claude?.use?window.claude.use('downloads').catch(()=>null):null;
document.addEventListener('click',async e=>{const a=e.target.closest('a[data-pdf]');if(!a)return;if(!files)return;e.preventDefault();if(a.dataset.busy)return;
 const c=Book.chapters.find(c=>c.id===a.dataset.pdf),t=a.querySelector('span'),was=t.textContent,say=(m,ms)=>{t.textContent=m;setTimeout(()=>{t.textContent=was;delete a.dataset.busy;a.removeAttribute('aria-busy')},ms)};
 a.dataset.busy=1;a.setAttribute('aria-busy','true');t.textContent=BI('รอสักครู่','Please wait');
 try{const[d,r]=await Promise.all([files,fetch(pdfOf(c))]);if(!d||!r.ok)throw{code:d?'fetch':'unavailable'};await d.save({filename:pdfName(c),data:await r.blob()});say(BI('บันทึกแล้ว','Saved'),2500)}
 catch(x){x?.code==='declined'?say(was,0):say(x?.code==='host_unavailable'?BI('เปิดใน browser ก่อน','Open in a browser first'):BI('ลองใหม่','Try again'),3500)}});
const pct=c=>Math.round(secs(c).filter(s=>isDone(key(c,s))).length/secs(c).length*100);
const drawToc=()=>{$('#toc').innerHTML=Book.chapters.map(c=>c.read?`<a class="allch" href="#${key(c,secs(c)[0])}" ${c===ch?'aria-current="page"':''}>${nm(c)}: ${esc(c.title)}</a>`:`<details ${c===ch||Book.chapters.length===1?'open':''}><summary>${c.no}. ${esc(c.title)}</summary><ol class="secs">${items(c)}</ol></details>`).join('')+`<a class="allch" href="#home">${BI('ดูบททั้งหมด','See all chapters')}</a>`;$('#toc [aria-current]')?.scrollIntoView({block:'nearest'})};
const toc=o=>{const t=$('#toc'),was=t.classList.contains('open');t.classList.toggle('open',o);$('#veil').hidden=!o;$('#menu').setAttribute('aria-expanded',o);if(o)(t.querySelector('[aria-current]')||t.querySelector('summary'))?.focus();else if(was)$('#menu').focus()};
$('#lg').onclick=()=>setLang(Lang.en?'th':'en');
$('#menu').onclick=()=>toc(!$('#toc').classList.contains('open'));$('#veil').onclick=()=>toc(false);
addEventListener('keydown',e=>{if(e.key==='Escape'&&$('#toc').classList.contains('open')){e.preventDefault();toc(false)}});
document.addEventListener('click',e=>{const a=e.target.closest('a[href^="#"]');if(!a||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;e.preventDefault();go(a.getAttribute('href').slice(1),{play:a.dataset.play!=null})});
// ---------- home ----------
const row=(c,q)=>{
 if(!c.sections)return q&&![c.title,...c.has||[]].some(t=>t.toLowerCase().includes(q))?'':`<div class="wait">${c.pic?`<span class="face"><img src="img/${esc(c.pic)}.webp" alt="" width="60" height="60" loading="lazy"><span class="no">${esc(c.no)}</span></span>`:`<span>${esc(c.no)}</span>`}${esc(c.title)}</div>`;
 if(c.read)return q&&!(nm(c)+' '+c.title+' '+(c.words||'')).toLowerCase().includes(q)?'':`<div class="cw"><a class="chap app" href="#${key(c,secs(c)[0])}"><span class="face"><span class="no">${esc(c.no)}</span></span><span><b lang="en">${esc(c.title)}</b><small>${BI('หน้าสรุป','Summary page')}</small></span></a>${pdfBtn(c)}</div>`;
 const li=items(c,q);if(q&&!li)return'';return`<div class="cw"><details class="chap" ${q?'open':''}><summary><span class="face">${c.pic?`<img src="img/${esc(c.pic)}.webp" alt="" width="60" height="60">`:''}<span class="no${String(c.no).length>3?" rng":""}">${c.no}</span></span><span><b lang="en">${esc(c.title)}</b><small>${secs(c).length} ${BI('หัวข้อ','topics')}<span class="pct" role="img" aria-label="${BI('เรียนแล้ว','Completed')} ${pct(c)}%"><i style="width:${pct(c)}%"></i></span></small></span></summary><ol class="secs">${li}</ol></details>${pdfBtn(c)}</div>`};
const total=l=>l.reduce((n,c)=>n+(c.has?c.has.length:+c.no?1:0),0);
const chapList=q=>Book.parts.map(p=>{const b=p.chapters.map(c=>row(c,q)).join('');return b&&(p.fold?`<details class="fold" ${q?'open':''}><summary><h3 class="part">${esc(p.part)}</h3><small>${esc(p.fold)}</small></summary>${b}</details>`:`<h3 class="part">${esc(p.part)}</h3>${b}`)}).join('')||`<p class="msg">${BI('ไม่เจอหัวข้อนี้ ลองคำอื่น','Nothing found. Try another word')}</p>`;
// the box that chooses the language: the contents and any open chapter are read again in the new one
const langBox=()=>`<label class="lang"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3.500 6 3.500 9s-.5 6-3.500 9c-3-3-3.500-6-3.500-9S9 6 12 3z"/></svg><span>${BI('ภาษา','Language')}</span><select id="lang"><option value="th" lang="th" ${Lang.en?'':'selected'}>ภาษาไทย</option><option value="en" lang="en" ${Lang.en?'selected':''}>English</option></select><svg class="dn" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9.500l6 6 6-6"/></svg></label>`;
// the button in the top bar does the same on every page. The reader stays at the same sentence or row, folded lists stay open, and a voice that was reading goes on in the new language
let back=null;
const SPOTS='.hero h1,#chaps .cw,#chaps .part,.topic h1,.lec span,.qa details,.read h2,.gen li,.drug,.turn';
function keep(){
 const r=route,y=scrollY,box=document.activeElement?.id==='lang',E=$$(SPOTS,$('#main')),D=$$('#main details'),open=D.map(d=>d.open),i=cur,on=!!P[i]?.classList.contains('on'),talk=state==='speaking';
 const s=stage(),top=Math.max($('#top').getBoundingClientRect().bottom,s&&!WIDE.matches?s.getBoundingClientRect().bottom:0),seen=e=>{const b=e.getBoundingClientRect();return b.top>=top-4&&b.top<innerHeight-60};
 const a=on&&seen(P[i])?P[i]:E.find(seen),k=E.indexOf(a),at=a?.getBoundingClientRect().top;
 return()=>{if(route!==r)return;const N=$$('#main details');if(N.length===D.length)N.forEach((d,j)=>d.open=open[j]);
  if(on&&P[i]&&!talk)mark(i,true);
  const F=$$(SPOTS,$('#main'));scrollTo({top:y&&k>=0&&F.length===E.length?scrollY+F[k].getBoundingClientRect().top-at:y,behavior:'instant'});
  if(box)$('#lang')?.focus({preventScroll:true});if(talk&&P[i])play(i)}}
function setLang(v){if(back)return;back=keep();halt();Lang.set(v);icon();Voice.relang();mpc=Voice.MS()/rate;query='';Book.data={};const s=document.createElement('script');s.src=fresh('chapters/list.js');s.onerror=()=>{Lang.set(v==='en'?'th':'en');Voice.relang();App.start()};document.body.append(s)}
function home(){
 const f=mem.last&&find(mem.last),c0=Book.chapters[0];document.title='Pocket Sx';$('#where').textContent='';$('#bar').hidden=true;
 $('#main').innerHTML=`<section class="hero"><div><h1>Pocket Sx</h1><a class="go" data-play href="#${f?mem.last:key(c0,secs(c0)[0])}"><svg viewBox="0 0 24 24">${ICON.play}</svg>${f?`${BI('เรียนต่อ','Continue')}: ${esc(f.s[1])}`:`${BI('เริ่มบทที่','Start chapter')} ${c0.no}`}</a>${langBox()}</div>${Draw.cover()}</section>
 <section class="list"><h2>${BI('บทเรียน','Lessons')}</h2><p class="count">${((a,b)=>BI(`เปิดแล้ว ${a} จาก ${b} บท`,`${a} of ${b} chapters open`))(total(Book.chapters),total(Book.parts.flatMap(p=>p.chapters)))}</p><input type="search" id="find" placeholder="${BI('ค้นหาบทหรือหัวข้อ','Search chapters or topics')}" aria-label="${BI('ค้นหาบทหรือหัวข้อ','Search chapters or topics')}"><div id="chaps">${chapList(query)}</div><p class="cred">${BI(`ภาพกายวิภาคสร้างจากโมเดล 3 มิติ <a href="https://www.z-anatomy.com">Z-Anatomy</a> (<a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>) และ BodyParts3D © The Database Center for Life Science (<a href="https://creativecommons.org/licenses/by-sa/2.1/jp/deed.en">CC BY-SA 2.1 Japan</a>) ปรับสี ตัดส่วน และเพิ่มเส้นกับป้ายแล้ว ใช้ต่อได้ตามสัญญาเดียวกัน`,`Anatomy pictures are made from the 3D models <a href="https://www.z-anatomy.com">Z-Anatomy</a> (<a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>) and BodyParts3D © The Database Center for Life Science (<a href="https://creativecommons.org/licenses/by-sa/2.1/jp/deed.en">CC BY-SA 2.1 Japan</a>), recolored and cut, with lines and labels added. They may be reused under the same license`)}</p></section>`;
 const i=$('#find');i.value=query;i.oninput=()=>{query=i.value.trim().toLowerCase();$('#chaps').innerHTML=chapList(query)};
 $('#lang').onchange=e=>setLang(e.target.value);
 drawToc();if(!hold)scrollTo(0,0);
}
// ---------- one topic ----------
// lecture text: "{view:part|view:part}words spoken while pointing there{view:part}next words"
const pieces=t=>t.split(/(?=\{)/).map(s=>{const m=s.match(/^\{([^}]*)\}([\s\S]*)$/);return`<span data-c="${m?m[1]:''}">${esc(m?m[2]:s)}</span>`}).join('');
const lines=t=>String(t||'').split('|').filter(Boolean).map(x=>`<span>${esc(x)}</span>`).join('');
function reading(){
 const D=Book.data[ch.id],pv=near(-1),nx=near(1),link=(x,w,cl)=>x?`<a href="#${key(x.c,x.s)}" class="${cl}"><small>${w}</small>${nm(x.c)}: ${esc(x.c.title)}</a>`:'';
 document.title=`${ch.title} | Pocket Sx`;$('#where').textContent=`${nm(ch)}  ${ch.title}`;P=[];cur=-1;$('#bar').hidden=true;
 $('#main').innerHTML=`<article class="topic read"><p class="crumb"><span>${nm(ch)}${sec[2]?` · ${BI('หน้า','page')} ${esc(sec[2])}`:''}</span>${pdfBtn(ch,1)}</p><h1>${esc(ch.title)}</h1><nav class="jump" aria-label="${BI('ไปที่กลุ่มยา','Go to a drug group')}">${D.read.map((g,i)=>`<button data-i="${i}">${esc(g.h)}</button>`).join('')}</nav>
 ${D.read.map(g=>`<section><h2 tabindex="-1">${esc(g.h)}</h2>${g.p?`<ul class="gen">${g.p.map(t=>`<li>${esc(t)}</li>`).join('')}</ul>`:''}${(g.n||[]).map(t=>`<p class="nt">${esc(t)}</p>`).join('')}
 <div class="drugs ${/^(ขนาดยา|Dos)/.test(g.head[0])?"dose":""}"><div class="dh" aria-hidden="true"><span></span>${g.head.map(h=>`<span>${esc(h)}</span>`).join('')}</div>${g.rows.map(([a,b,c,d,n])=>`<div class="drug"><h3>${esc(a)}${b?`<small>${esc(b)}</small>`:''}</h3>${[c,d].map((t,i)=>t?`<div class="c${i}"><small>${esc(g.head[i])}</small>${lines(t)}${i===1&&n?`<p class="nt">${esc(n)}</p>`:''}</div>`:i&&n?`<div class="c1"><p class="nt">${esc(n)}</p></div>`:'').join('')}</div>`).join('')}</div></section>`).join('')}
 ${D.refs?`<h2 class="rf">${BI('อ่านเพิ่ม','Further reading')}</h2><ul class="refs">${D.refs.map(([t,u])=>`<li><a href="${esc(u)}">${esc(t)}</a></li>`).join('')}</ul>`:''}<nav class="turn" aria-label="${BI('เปลี่ยนหน้า','Change page')}">${link(pv,BI('ก่อนหน้า','Previous'),'bk')}${link(nx,BI('ถัดไป','Next'),'fw')||`<a href="#home" class="fw"><small>${BI('จบแล้ว','Finished')}</small>${BI('กลับหน้ารวมบท','Back to all chapters')}</a>`}</nav></article>`;
 $$('.jump button').forEach(b=>b.onclick=()=>{const h=$$('.read section h2')[+b.dataset.i];h.focus({preventScroll:true});h.scrollIntoView({behavior:calm?'auto':'smooth',block:'start'})});
 scrollTo(0,0);drawToc();
}
function topic(o){
 if(hurry){o={...o,play:true};hurry=false}
 if(ch.read)return reading();
 const D=Book.data[ch.id],T=D.topics[sec[0]]||{},n=secs(ch).indexOf(sec),pv=near(-1),nx=near(1);
 document.title=`${sec[1]} | Pocket Sx`;$('#where').textContent=`${nm(ch)}  ${ch.title}`;
 const text=(T.text||[]).map(([k,t])=>`<p class="${k}">${pieces(t)}</p>`).join(''),cr=(T.views||[]).map(v=>D.credits?.[v]).filter(Boolean).map(c=>`<p class="cred">${esc(c)}</p>`).join('');
 const link=(x,w,cl)=>x?`<a href="#${key(x.c,x.s)}" class="${cl}"><small>${w}</small>${x.c!==ch?`${nm(x.c)} `:''}${esc(x.s[1])}</a>`:'';
 $('#main').innerHTML=`<article class="topic"><p class="crumb"><span>${BI(`หัวข้อ ${n+1} จาก ${secs(ch).length}`,`Topic ${n+1} of ${secs(ch).length}`)}${sec[2]?` · ${BI('หน้า','page')} ${esc(sec[2])}`:''}</span>${pdfBtn(ch,1)}</p><h1>${esc(sec[1])}</h1>
 ${T.views?`<div class="pics"><div class="stage" style="--r:${Draw.ratio(T,D)}"></div><div class="lec">${text}${cr}</div></div>`:text?`<div class="lec" style="margin-top:14px">${text}</div>`:''}
 ${T.recall?`<div class="qa">${T.recall.map(([q,a])=>`<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</div>`:''}${T.refs?`<h2 style="font-size:19px;margin-top:32px">${BI('อ่านเพิ่ม','Further reading')}</h2><ul class="refs" style="margin-top:8px">${T.refs.map(([t,u])=>`<li><a href="${esc(u)}">${esc(t)}</a></li>`).join('')}</ul>`:''}
 <nav class="turn" aria-label="${BI('เปลี่ยนหัวข้อ','Change topic')}">${link(pv,BI('ก่อนหน้า','Previous'),'bk')}${link(nx,BI('ถัดไป','Next'),'fw')||`<a href="#home" class="fw"><small>${BI('จบแล้ว','Finished')}</small>${BI('กลับหน้ารวมบท','Back to all chapters')}</a>`}</nav></article>`;
 if(T.views)Stage.build($('.stage'),T,D);
 P=text?[$('.topic h1'),...$$('.lec span')]:[];P.forEach((p,i)=>p.onclick=()=>state==='idle'?mark(i,true):play(i));
 const at=o.at??(route===mem.last?Math.min(mem.at||0,P.length-1):0);mem.last=route;mem.at=Math.max(0,at);if(!text)mem.done[route]=1;save();
 $('#bar').hidden=!P.length;$('#seek').max=Math.max(1,P.length-1);$('#seek').value=0;cur=-1;$$('.topic h1,.lec span').forEach(e=>e.classList.remove('on'));scrollTo(0,0);drawToc();
 if(P.length){if(at>0&&!o.play){cur=at;$('#seek').value=at}tell();if(o.play)play(Math.max(0,at))}
}
// ---------- player ----------
const say=i=>{if(i)return P[i].textContent.replace(/\s+/g,' ').trim();const n=secs(ch).indexOf(sec);return n?BI(`ต่อไปหัวข้อเรื่อง ${sec[1]}`,`Next topic: ${sec[1]}`):BI(`บทที่ ${ch.no} ${ch.title} เริ่มจากหัวข้อเรื่อง ${sec[1]}`,`Chapter ${ch.no}. ${ch.title}. We start with: ${sec[1]}`)};
// a chapter with audio:"audio/NN" has recordings (NN/topic id.mp3) and their times (NN.json: {topic id:{h:hash of the words, t:[[start,end], ...]}}); if the words have changed since, the live voice reads the topic
const hash=t=>{let h=2166136261;for(const c of t){h=Math.imul(h^c.codePointAt(0),16777619)}return(h>>>0).toString(36)},times={};
const aud=()=>ch&&(Lang.en?ch.audioEn:ch.audio);
const recOf=async()=>{if(!aud())return null;const T=await(times[aud()]??=fetch(aud()+'.json').then(r=>r.ok?r.json():null).catch(()=>null)),r=T?.[sec[0]];return r&&r.t.length===P.length&&r.h===hash(P.map((p,i)=>say(i)).join('\n'))?r.t:null};
const cues=i=>(P[i].dataset.c||'').split('|'),stage=()=>$('.stage'),WIDE=matchMedia('(min-width:860px),(orientation:landscape) and (max-height:500px) and (min-width:560px)'); // picture beside the words: same rule as in app.css
const show=(i,k)=>{sub=k;const s=stage();if(s)Stage.point(s,i?cues(i)[k]:'')};
const tell=m=>$('#now').textContent=(m&&String(m))||(aud()?sec?.[1]||'':own&&!sound?BI('แตะรูปลำโพงเพื่อเปิดเสียง','Tap the speaker to turn on sound'):Voice.kind==='silent'?BI('เครื่องนี้ไม่มีเสียง แตะรูปลำโพงเพื่อดูวิธีแก้','This device has no voice. Tap the speaker for help'):sec?sec[1]:'');
function mark(i,quiet){
 tm.forEach(clearTimeout);tm=[];P.forEach((p,k)=>p.classList.toggle('on',k===i));cur=i;$('#seek').value=i;mem.at=i;mem.last=route;save();show(i,0);
 if(quiet)cues(i).forEach((c,k)=>k&&tm.push(setTimeout(()=>show(i,k),k*1300)));
 if(!i){scrollTo({top:0,behavior:calm?'auto':'smooth'});return}
 const s=stage(),wide=WIDE.matches,hd=getComputedStyle($('#top')).position==='sticky'?52:0,off=s&&!wide?hd+s.offsetHeight+10:hd+18,r=P[i].getBoundingClientRect(),low=innerHeight-$('#bar').offsetHeight-8;
 const cut=s&&wide&&s.getBoundingClientRect().bottom>low+4&&s.getBoundingClientRect().top>hd+16;if(r.top<off||r.bottom>low||cut){let y=r.top-off-10;if(cut&&r.top>=off)y=Math.min(y,s.getBoundingClientRect().top-hd-12);if(s&&wide)y=Math.min(y,s.parentElement.getBoundingClientRect().bottom-s.offsetHeight-hd-14);scrollTo({top:scrollY+y,behavior:calm?'auto':'smooth'})}
}
const icon=()=>{const p=state==='speaking';$('#pp svg').innerHTML=p?ICON.pause:ICON.play;$('#pp').setAttribute('aria-label',p?BI('หยุดชั่วคราว','Pause'):BI('เล่น','Play'))};
function halt(){run++;tm.forEach(clearTimeout);if(state!=='idle')Voice.stop();state='idle';icon()}
const WHY={rate_limited:BI.l('ฟังไปเยอะแล้ว ระบบขอพักเสียงสักครู่ กดถัดไปเพื่อดูรูปต่อได้','The voice needs a short rest. Press next to keep looking at the pictures'),busy:BI.l('ไมค์กำลังใช้งานอยู่ ปิดก่อนแล้วกดเล่นใหม่','The microphone is in use. Close it and press play again'),no_gesture:BI.l('แตะเล่นอีกครั้ง','Tap play again'),unavailable:BI.l('เสียงไม่ออก แตะรูปลำโพงเพื่อดูวิธีแก้','No sound. Tap the speaker for help'),upstream_error:BI.l('เสียงสะดุด กดเล่นต่อได้','The voice was interrupted. Press play to go on')};
// a page still being opened has no lines yet: play pressed at that moment is remembered (hurry) and starts as soon as the page is there
async function play(i){
 if(!P.length){hurry=true;tell(BI('กำลังเปิดบทเรียน','Opening the lesson'));return}
 const my=++run,here=route,rec=await recOf();if(my!==run)return;if(!rec){if(Voice.kind==='wait')tell(BI('กำลังเตรียมเสียง','Preparing the voice'));await Voice.ready;if(my!==run)return}
 const L=P.slice(i).map((p,k)=>({text:say(i+k),id:String(i+k),gapBeforeMs:i+k===1?600:i+k&&!p.previousElementSibling?350:0,...(rec?{s:rec[i+k][0],e:rec[i+k][1]}:{})}));
 mark(i);tell();
 try{await Voice.speak(L,{rate,src:rec?`${aud()}/${sec[0]}.mp3`:''});if(my!==run)return;mem.done[here]=1;mem.at=0;save();const n=near(1);if(n&&n.c===ch)await go(key(n.c,n.s),{play:!!Book.data[ch.id].topics[n.s[0]]?.text,at:0});else{drawToc();cur=-1;P.forEach(p=>p.classList.remove('on'));tell(BI('จบบทนี้แล้ว','End of the chapter'))}}
 catch(e){if(my!==run)return;state='idle';icon();const c=e?.code;if(c==='not_granted'){Voice.off();await Voice.ready;tell()}else{tell(own&&!sound?'':WHY[c]);if(c==='unavailable'&&Voice.kind!=='claude')DeviceVoice.help()}}
}
const step=d=>{if(!P.length)return;const i=Math.min(P.length-1,Math.max(0,cur<0?0:cur+d));state==='idle'?mark(i,true):play(i)};
$('#prev').onclick=()=>step(-1);$('#next').onclick=()=>step(1);
$('#pp').onclick=()=>state==='paused'?Voice.resume():state==='speaking'?Voice.pause():play(Math.max(0,cur));
$('#seek').onchange=e=>{if(!P.length)return;const i=+e.target.value;state==='idle'?mark(i,true):play(i)};
$('#sp').textContent=rate+'×';$('#sp').onclick=()=>{const r=[1,1.2,1.4,.8],o=rate;rate=r[(r.indexOf(rate)+1)%4];mpc*=o/rate;mem.rate=rate;save();$('#sp').textContent=rate+'×';Voice.setRate(rate)};
Voice.on.state=s=>{state=s;icon()};
Voice.on.line=id=>{const i=+id;if(i>=P.length)return;if(cur>=0&&cur!==i&&heard>800)mpc=(mpc+heard/say(cur).length)/2;heard=0;mark(i)};
// a sentence that names several parts moves the arrow along by the time heard
Voice.on.position=(id,ms,part)=>{if(+id!==cur||!P[cur])return;heard=ms;const c=cues(cur);if(c.length>1){const k=Math.min(c.length-1,Math.floor((part??ms/(say(cur).length*mpc))*c.length));if(k>sub)show(cur,k)}};
Voice.on.sound=v=>{sound=v;tell()};
Voice.on.busy=()=>state!=='idle';
Voice.ready.then(async()=>{const s=$('#slot');s.hidden=false;own=await Voice.button(s);s.hidden=!own;if(own)sound=false;else if(Voice.kind!=='claude')DeviceVoice.button(s,{halt,en:()=>Lang.en});if(sec&&state==='idle')tell()});
return{async start(){hold=!!back;try{await go(location.hash.slice(1)||'home',{fix:1});back?.()}finally{hold=false;back=null}}}
})();
