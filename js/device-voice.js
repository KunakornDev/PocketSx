// The device's own voice. The same file is used by Pocket MEQ, Pocket Sx and Pocket OSCE: fix it once, copy it to all three.
// What it takes care of (each of these made the sites silent before):
// - Safari may not list its Thai voice although it can speak Thai, so on Apple and Android devices Thai is tried by language alone.
// - iPhone and iPad drop speech that does not start inside a tap, without any error, so the first taps open the way for it.
// - Safari drops a phrase said right after cancel(), and one phrase that never ends blocks all later ones, so a phrase with no sign of life is cleared and said again.
// - A long text can be cut off and a paused one may not resume, so lines are read in short pieces and a held piece starts again.
const DeviceVoice=(()=>{
const S=self.speechSynthesis||null,U=self.SpeechSynthesisUtterance||null,A=navigator.userAgent||'',now=()=>performance.now(),can=!!(S&&U);
const ios=/iP(hone|ad|od)/.test(A)||/Macintosh/.test(A)&&navigator.maxTouchPoints>1,android=/Android/.test(A),mac=/Macintosh/.test(A)&&!ios,safari=mac&&!/Chrome|Chromium|Edg|Firefox/.test(A);
const GAP=260; // ms a browser needs after cancel() before it listens again
const all=()=>{try{return can?[...S.getVoices()||[]]:[]}catch(e){return[]}},code=v=>(v.lang||'').replace('_','-').toLowerCase(),score=v=>(/natural|neural|premium|enhanced|siri/i.test(v.name)?4:0)+(/google|microsoft|samantha/i.test(v.name)?2:0)+(code(v)==='en-us'?1:0)-(/eloquence/i.test(v.voiceURI||'')?3:0);
const list=l=>all().filter(v=>code(v)===l||code(v).startsWith(l+'-')).sort((a,b)=>score(b)-score(a)),pick=l=>list(l)[0]||null;
let fails=0,open=false,taps=0,cutAt=-1e9,first=null,watch=[];
const tellAll=()=>watch.forEach(f=>{try{f()}catch(e){}});
if(can)try{S.addEventListener?S.addEventListener('voiceschanged',tellAll):S.onvoiceschanged=tellAll}catch(e){}
// can this device be asked to read this language? (after two failed readings in a row: no, until the sound test works)
const usable=l=>can&&fails<2&&(!!pick(l)||!all().length||ios||android||safari);
const listed=async l=>{for(let i=0;i<20&&!usable(l)&&can;i++)await new Promise(r=>setTimeout(r,100))};
const cancel=()=>{first=null;try{S.cancel()}catch(e){}cutAt=now()};
// inside a tap: a phrase without volume opens the way for the voice, and is taken back at once
const unlock=()=>{if(!can||open||taps>1||S.speaking&&!first)return;taps++;try{const u=first=new U('ก');u.lang='th-TH';u.volume=0;S.speak(u);setTimeout(()=>{if(first===u)cancel()},60)}catch(e){}};
['click','keydown'].forEach(n=>addEventListener(n,unlock,{capture:true,passive:true}));
// rough speaking weight of a text: Thai vowel and tone marks take no time, digits and capitals take more
const wt=t=>{let n=0;for(const c of t)n+=/[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E]/.test(c)?.15:/[\u0E00-\u0E7F]/.test(c)?1:/[0-9]/.test(c)?3:/[A-Z]/.test(c)?1.9:/[a-z]/.test(c)?.8:.5;return n};
const cut=t=>{const T=t.match(/\S+\s*/g)||[],C=[];let b='',at=0;
 const put=()=>{if(b.trim()){const w=wt(b);C.push({t:b.trim(),w,at});at+=w}b=''};
 T.forEach((w,i)=>{b+=w;const n=T[i+1];if(n&&(b.length>75&&/[\u0E00-\u0E7F]\s*$/.test(b)&&/^[\u0E00-\u0E7F]/.test(n)||b.length>90&&/[.,;:?!]\s*$/.test(b)||b.length>170))put()});put();C.w=at||1;return C};
// make(on): speak(lines,{rate}) resolves when the lines end. A line = {text, id, lang:'th'|'en', gapBeforeMs}. on: state(name), line(id), position(id, ms, share read).
// It rejects with {code}: stopped, no_gesture, or unavailable (no sound could be started).
const make=on=>{let job=null,rate=1,per=88,tk=0,heard=false,mute=false; // per = ms per unit of wt(), learned while reading; mute = this browser does not report the start of a phrase
 const end=(c,reason)=>{const j=job;if(!j)return;job=null;j.n++;clearInterval(tk);clearTimeout(j.t);if(S.speaking||S.pending||first)cancel();if(c==='unavailable')fails++;on.state('idle');c?j.no({code:c,reason:reason||c}):j.ok();if(c==='unavailable')tellAll()};
 const later=(f,ms)=>{const j=job;clearTimeout(j.t);j.t=setTimeout(()=>job===j&&!j.held&&f(),ms)};
 const next=()=>{const j=job,l=j.L[j.i++];if(!l)return end();j.id=l.id;j.lang=l.lang==='en'?'en':'th';j.C=cut(l.text);j.k=0;j.sum=0;j.tries=0;
  const go=()=>{on.line(l.id);on.state('speaking');talk()};j.go=go;j.i>1&&l.gapBeforeMs?later(go,l.gapBeforeMs/rate):go()};
 const talk=()=>{const j=job,c=j.C[j.k];j.go=talk;if(!c)return next();
  if(first)cancel();const w=cutAt+GAP-now();if(w>0){j.u=null;return later(talk,w)}
  // first the best voice, then the language alone, then any other voice of the language
  const V=list(j.lang),v=j.tries===2?null:j.tries>2?V[1]||V[0]:V[0],u=j.u=new U(c.t),n=++j.n,mine=()=>job===j&&j.n===n&&!j.held; // j.u keeps the phrase alive: a collected one never reports its end
  u.lang=v?v.lang.replace('_','-'):j.lang==='en'?'en-US':'th-TH';if(v)u.voice=v;u.rate=rate;j.live=false;j.from=now();j.gone=0;j.far=v&&v.localService===false;
  const live=()=>{if(mine()&&!j.live){j.live=true;j.from=now();open=true}};
  u.onstart=()=>{live();if(mine())mute=false};u.onboundary=live;u.onend=()=>mine()&&over();
  u.onerror=e=>{if(!mine())return;const x=e.error;if(x==='not-allowed')end('no_gesture');else if((x==='interrupted'||x==='canceled')&&j.live)hold();else again()};
  try{if(S.paused)S.resume();S.speak(u)}catch(e){again()}};
 // no sound came: say the piece again, a little later each time
 const again=()=>{const j=job;j.n++;cancel();if(++j.tries<=3)return later(talk,GAP+200*j.tries);if(!heard)return end('unavailable');j.k++;j.tries=0;j.go=talk;later(talk,GAP)};
 const over=()=>{const j=job,c=j.C[j.k],ms=now()-j.from,want=c.w*per/rate;j.n++;
  if(want>1200&&ms<want*.12)return again(); // it ended at once: nothing was said
  heard=true;open=true;fails=0;j.tries=0;if(j.live&&c.w>25)per=Math.min(220,Math.max(40,per*.6+ms*rate/c.w*.4));
  j.sum+=ms;j.k++;j.go=talk;talk()};
 const hold=()=>{const j=job;if(!j||j.held)return;j.held=true;j.n++;clearTimeout(j.t);cancel();on.state('paused')};
 const beat=()=>{const j=job;if(!j||j.held||!j.C[j.k]||!j.u||j.go!==talk)return;const c=j.C[j.k],ms=now()-j.from,want=c.w*per/rate;
  if(!j.live){if(S.speaking&&(mute||j.tries>0&&ms>1500)){mute=true;j.live=true}else if(ms>(S.speaking?j.far?6000:2500:1300))again();return}
  if(!S.speaking&&!S.pending){if(++j.gone>8)return over()}else j.gone=0;
  if(ms>want*3+8000){j.n++;cancel();j.sum+=ms;j.k++;j.go=talk;return talk()}
  on.position(j.id,j.sum+ms,(c.at+c.w*Math.min(1,ms/want))/j.C.w)};
 return{speak(L,o){const busy=!!job;if(busy)end('stopped','replaced');rate=o?.rate||1;return new Promise((ok,no)=>{job={L,i:0,n:0,k:0,C:[],ok,no,held:false};tk=setInterval(beat,100);on.state('speaking');next()})},
  pause:hold,resume(){const j=job;if(j?.held){j.held=false;on.state('speaking');later(j.go||next,60)}},stop(){end('stopped','stopped')},
  setRate(r){rate=r;const j=job;if(j&&!j.held&&j.u&&j.go===talk){j.n++;cancel();later(talk,GAP)}}}};
// ---------- the speaker button: a sound test, and what to do when nothing is heard ----------
const HELP={ios:[['ปิดโหมดเงียบ (สวิตช์ข้างเครื่อง ปุ่มแอ็คชั่น หรือในศูนย์ควบคุม) เสียงอ่านของเว็บจะเงียบตามโหมดนี้','Turn off silent mode (side switch, Action button or Control Centre). It also silences the reading voice'],['กดปุ่มเพิ่มเสียงตอนที่กำลังอ่าน และดูว่าไม่ได้ต่อหูฟังหรือลำโพงบลูทูธอยู่','Press volume up while it reads, and check that no Bluetooth headphones are connected'],['ถ้าเปิดจากในแอพอื่น เช่น LINE ให้เปิดลิงก์นี้ใน Safari','If this page is open inside another app, such as LINE, open the link in Safari'],['ถ้ายังเงียบ ไปที่ การตั้งค่า > การช่วยการเข้าถึง > หัวข้อการอ่านและพูด > เสียง > ไทย แล้วดาวน์โหลดเสียง','Still silent: Settings > Accessibility > the reading and speech section > Voices > Thai, and download a voice']],
mac:[['เพิ่มเสียงเครื่อง และดูว่าเสียงไม่ได้ออกที่หูฟังหรือจออื่น','Turn the volume up, and check that sound is not going to headphones or another display'],['ดูที่แท็บว่ามีรูปลำโพงถูกปิดอยู่ไหม ถ้ามีให้กดเปิด','If the tab shows a muted speaker, click it'],['ถ้ายังเงียบ ไปที่ การตั้งค่าระบบ > การช่วยการเข้าถึง > หัวข้อการอ่านและพูด แล้วเพิ่มเสียงไทย Kanya','Still silent: System Settings > Accessibility > the reading and speech section, and add the Thai voice Kanya']],
android:[['เพิ่มเสียงสื่อ (Media) ไม่ใช่เสียงเรียกเข้า','Turn up the media volume, not the ringtone'],['เปิดลิงก์นี้ใน Chrome','Open this link in Chrome'],['ถ้ายังเงียบ ค้นคำว่า "อ่านออกเสียงข้อความ" ในการตั้งค่า แล้วติดตั้งข้อมูลเสียงภาษาไทย','Still silent: search Settings for "Text-to-speech" and install Thai voice data']],
other:[['เพิ่มเสียงเครื่อง และดูว่าแท็บนี้ไม่ได้ถูกปิดเสียง','Turn the volume up, and check that this tab is not muted'],['เปิดลิงก์นี้ใน Edge ซึ่งมีเสียงไทยมาให้ หรือเพิ่มเสียงพูดภาษาไทยในการตั้งค่าของเครื่อง','Open this link in Edge, which has Thai voices, or add a Thai speech voice in the device settings']]};
let box=null,opt=null;
const T=(t,e)=>opt?.en?.()?e:t;
const say=(m,c='')=>{const e=box.querySelector('.dv-r');e.textContent=m;e.dataset.c=c};
const draw=()=>{const l=opt.en?.()?'en':'th',v=pick(l);box.innerHTML=`<h2>${T('ไม่ได้ยินเสียง?','No sound?')}</h2><button type="button" class="dv-t">${T('ทดสอบเสียง','Test the sound')}</button><p class="dv-r" role="status"></p><ol>${HELP[ios?'ios':android?'android':mac?'mac':'other'].map(h=>`<li>${T(...h)}</li>`).join('')}</ol><p class="dv-i">${T('เสียงที่ใช้','Voice')}: ${v?v.name.replace(/[<&]/g,'')+' '+v.lang:!can?T('เบราว์เซอร์นี้ไม่มีระบบอ่านออกเสียง','this browser cannot speak'):T('ไม่พบในรายชื่อ','not in the list')+` (${all().length})`}</p><button type="button" class="dv-x">${T('ปิด','Close')}</button>`;
 box.querySelector('.dv-x').onclick=()=>box.close();
 box.querySelector('.dv-t').onclick=async()=>{fails=0;opt.halt?.();say(T('กำลังเล่น...','Playing...'));
  try{await test.speak([{id:0,lang:l,text:T('ทดสอบเสียง หนึ่ง สอง สาม ได้ยินไหม','Sound test. One, two, three. Can you hear this?')}],{rate:1});say(T('เล่นจบแล้ว ถ้าไม่ได้ยิน ให้ทำตามข้อด้านล่าง','Finished. If you heard nothing, follow the steps below'),'ok');tellAll()}
  catch(e){if(e?.code!=='stopped')say(T('เครื่องไม่ยอมเล่นเสียง ลองทำตามข้อด้านล่าง','The device did not play it. Try the steps below'),'no')}}};
const test=can?make({state(){},line(){},position(){}}):{speak:()=>Promise.reject({code:'unavailable'}),stop(){}};
const help=()=>{if(!opt)return;if(!box){const s=document.createElement('style');s.textContent='.dv{border:0;border-radius:18px;padding:20px;width:min(400px,calc(100vw - 32px));max-height:calc(100dvh - 32px);overflow:auto;background:#fff;color:#21191d;font:16px/1.5 "IBM Plex Sans Thai","IBM Plex Sans Thai Looped",sans-serif;color-scheme:light}.dv::backdrop{background:#0009}.dv h2{font-size:21px;line-height:1.3;margin:0 0 12px}.dv button{font:inherit;font-weight:600;width:100%;min-height:48px;border:0;border-radius:12px;cursor:pointer;color:#21191d}.dv .dv-t{background:#ffd23f}.dv .dv-x{background:#eee9eb}.dv-r{margin:8px 0 0;min-height:1.5em;font-weight:600}.dv-r[data-c=ok]{color:#17653c}.dv-r[data-c=no]{color:#b0152a}.dv ol{margin:8px 0 12px;padding-left:1.3em}.dv li{margin:0 0 8px}.dv-i{margin:0 0 12px;font-size:13.5px;color:#64585e}';document.head.append(s);box=document.createElement('dialog');box.className='dv';box.onclick=e=>{if(e.target===box)box.close()};box.addEventListener('close',()=>test.stop());document.body.append(box)}
 if(box.open)return;draw();box.showModal()};
// button(after,{halt,en}): puts the speaker button behind an element of the player. halt() stops the reading, en() = is the page in English
const button=(after,o={})=>{opt=o;if(document.getElementById('dv'))return;const b=document.createElement('button');b.id='dv';b.type='button';b.className='ic';b.setAttribute('aria-label','ทดสอบเสียง');b.innerHTML='<svg viewBox="0 0 24 24"><path d="M4 9.5v5h3.5L12 18V6L7.5 9.5zM15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11"/></svg>';b.onclick=help;after.after(b)};
return{can,usable,listed,pick,all,make,help,button,cut,wt,watch:f=>watch.push(f),get fails(){return fails}}})();
