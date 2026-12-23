// The device's own voice. The same file is used by Pocket MEQ, Pocket Sx and Pocket OSCE: fix it once, copy it to all three.
// What it takes care of (each of these made the sites silent before):
// - Safari may not list its Thai voice although it can speak Thai, so on Apple and Android devices Thai is tried by language alone.
// - iPhone and iPad drop speech that does not start inside a tap, without any error, so the first taps open the way for it.
// - iPhone and iPad mute speech in silent mode while every event still arrives as if it was heard. Sound from an <audio> element is not muted,
//   and while one plays the speech is heard too: a clip of silence is started inside the tap, before the first word, and loops while reading.
// - Safari drops a phrase said right after cancel(), and one phrase that never ends blocks all later ones, so a phrase with no sign of life is cleared and said again.
// Words in English letters are read by the English voice and the rest by the Thai voice, back and forth inside one line (see: two voices in one line).
// - A browser may go on talking after the reader has left the page or reloaded it, so leaving the page stops the voice (see: leaving).
// - From iOS 27 the speech and the page's own sound share one channel, and the one that starts last silences the other while the page is told nothing
//   (WebKit bug 218815). So the clip of silence is only ever started while nothing is being said, and the next phrase waits until it is up.
// - Speech can die in the middle of a phrase. The device reports each word it reaches: when the words stop coming the phrase is said again from that word,
//   and if that does not help the reading stops with a message. The arrow never walks on without a voice.
// - A long text can be cut off and a paused one may not resume, so lines are read in short pieces and a held piece starts again.
const DeviceVoice=(()=>{
const S=self.speechSynthesis||null,U=self.SpeechSynthesisUtterance||null,A=navigator.userAgent||'',now=()=>performance.now(),can=!!(S&&U);
const ios=/iP(hone|ad|od)/.test(A)||/Macintosh/.test(A)&&navigator.maxTouchPoints>1,android=/Android/.test(A),mac=/Macintosh/.test(A)&&!ios,safari=mac&&!/Chrome|Chromium|Edg|Firefox/.test(A);
const GAP=260; // ms a browser needs after cancel() before it listens again
const all=()=>{try{return can?[...S.getVoices()||[]]:[]}catch(e){return[]}},code=v=>(v.lang||'').replace('_','-').toLowerCase(),score=v=>(/natural|neural|premium|enhanced|siri/i.test(v.name)?4:0)+(/google|microsoft|samantha|ava|allison|aria|jenny/i.test(v.name)?2:0)+(code(v)==='en-us'?1:0)-(/eloquence/i.test(v.voiceURI||'')?3:0);
const list=l=>all().filter(v=>code(v)===l||code(v).startsWith(l+'-')).sort((a,b)=>score(b)-score(a)),pick=l=>list(l)[0]||null;
let fails=0,open=false,taps=0,cutAt=-1e9,first=null,firstAt=0,watch=[];
const tellAll=()=>watch.forEach(f=>{try{f()}catch(e){}});
if(can)try{S.addEventListener?S.addEventListener('voiceschanged',tellAll):S.onvoiceschanged=tellAll}catch(e){}
// can this device be asked to read this language? (after two failed readings in a row: no, until the sound test works)
const usable=l=>can&&fails<2&&(!!pick(l)||!all().length||ios||android||safari);
const listed=async l=>{for(let i=0;i<20&&!usable(l)&&can;i++)await new Promise(r=>setTimeout(r,100))};
const cancel=()=>{first=null;try{S.cancel()}catch(e){}cutAt=now()};
// a sound made here, as a WAV file: f(t) = level from -1 to 1 at t seconds
const wav=(sec,f)=>{const R=8000,n=Math.round(R*sec),b=new Uint8Array(44+n),d=new DataView(b.buffer),w=(o,t)=>[...t].forEach((c,i)=>b[o+i]=c.charCodeAt(0));
 w(0,'RIFF');d.setUint32(4,36+n,true);w(8,'WAVEfmt ');d.setUint32(16,16,true);d.setUint16(20,1,true);d.setUint16(22,1,true);d.setUint32(24,R,true);d.setUint32(28,R,true);d.setUint16(32,1,true);d.setUint16(34,8,true);w(36,'data');d.setUint32(40,n,true);
 for(let i=0;i<n;i++)b[44+i]=128+Math.round(127*f(i/R));const a=new Audio(URL.createObjectURL(new Blob([b],{type:'audio/wav'})));a.preload='auto';a.setAttribute('playsinline','');return a};
const play=a=>{try{return a.play()?.catch?.(()=>{})}catch(e){}};
// iPhone and iPad: be heard in silent mode. It must not be muted or turned down, or the device does not count it as playing
// loud() starts it and gives a promise while it is still starting, or null when it is up. The device pauses it when speech takes the channel:
// pause() in answer keeps the device from starting it again by itself in the middle of a phrase.
let calm=null,calmT=0,calmUp=null,barred=false; // barred = the device refused to start it outside a tap
const reads=[],reading=()=>reads.some(f=>f());
const loud=()=>{if(!ios)return null;clearTimeout(calmT);try{const a=navigator.audioSession;if(a&&a.type!=='playback')a.type='playback'}catch(e){}
 if(!calm){calm=wav(1,()=>0);calm.loop=true;calm.addEventListener('pause',()=>{if(reading())try{calm.pause()}catch(e){}})}
 if(!calm.paused)return calmUp;let r;try{r=calm.play()}catch(e){}
 const p=calmUp=Promise.resolve(r).then(()=>{barred=false},()=>{barred=true}).then(()=>{if(calmUp===p)calmUp=null});return p};
const rest=ms=>{if(calm){clearTimeout(calmT);calmT=setTimeout(()=>{if(!reading())calm.pause()},ms)}};
// Inside a tap that can start the reading: open the way for the voice with a phrase without volume. It is left to end by itself, the first real phrase queues behind it.
const unlock=e=>{if(!can)return;const a=e.target?.closest?.('a[href],#menu,#toc,#aa');if(a&&a.dataset.play==null||reading()&&!barred)return;loud();rest(9000);
 if(open||taps>1||first||reading())return;taps++;try{const u=first=new U('ก');firstAt=now();u.lang='th-TH';u.volume=0;u.rate=1.5;u.onend=u.onerror=()=>{if(first===u)first=null};S.speak(u)}catch(e){}};
['click','keydown'].forEach(n=>addEventListener(n,unlock,{capture:true,passive:true}));
// rough speaking weight of a text: Thai vowel and tone marks take no time, digits and capitals take more
const wt=t=>{let n=0;for(const c of t)n+=/[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E]/.test(c)?.15:/[\u0E00-\u0E7F]/.test(c)?1:/[0-9]/.test(c)?3:/[A-Z]/.test(c)?1.9:/[a-z]/.test(c)?.8:.5;return n};
const cut=t=>{const T=t.match(/\S+\s*/g)||[],C=[];let b='';
 const put=()=>{if(b.trim())C.push(b.trim());b=''};
 T.forEach((w,i)=>{b+=w;const n=T[i+1];if(n&&(b.length>75&&/[\u0E00-\u0E7F]\s*$/.test(b)&&/^[\u0E00-\u0E7F]/.test(n)||b.length>90&&/[.,;:?!]\s*$/.test(b)||b.length>170))put()});put();return C};
// ---------- two voices in one line ----------
// Abbreviations said as a word, and how to write them for the English voice. Every other abbreviation is spelled: CBC = C B C.
const WORD=Object.fromEntries(`HELLP help|NSAID en-said|NSAIDs en-saids|AIDS aids|COVID covid|SPIKES spikes|GATHER gather|LEEP leep|PALM palm|COEIN coin|LODCRAFTS lodcrafts|LODCRAFT lodcraft|BISAP bye-sap|SIRS sirs|PEP pep|PrEP prep|GINA jeena|FIGO feego|TORCH torch|NURSE nurse|SNOOP snoop|FAST fast|eFAST E fast|FIT fit|RICE rice|CAGE cage|SOAP soap|OSCE oskee|MART mart|DASH dash|GRACE grace|TIMI timmy|FABER faber|CHAT chat|BRCA bracka|BRCA1 bracka 1|BRCA2 bracka 2|BRCAPRO bracka pro|DMARD dee-mard|DMARDs dee-mards|COX cox|ANCA anka|CABG cabbage|HOCM hokum|TACE tase|GERD gerd|STEMI stemmy|NSTEMI en-stemmy|PET pet|SPECT spect|HIT hit|TIPS tips|VATS vats|MAP map|MELD meld|BRAF bee-raff|KRAS kay-rass|NRAS en-rass|RAS rass|POEM poem|TAP tap|TEP tep|TIVA teeva|MAC mack|LIMA leema|RIMA reema|NASH nash|MASH mash|CURB curb|DRESS dress|SCORTEN score-ten|ERAS ee-rass|PEEP peep|CPAP see-pap|BiPAP bye-pap|HIDA hyda|DOTATATE dota-tate|TAVR taver|TURP turp|SOFA sofa|qSOFA Q sofa|AMPLE ample|COOL cool|FRIENDS friends|STITCH stitch|BEST best|MAGIC magic|MALT malt|GIST jist|MIST mist|MIST2 mist 2|HIPEC high-peck|TEVAR tee-var|EVAR ee-var|SAPPHIRE sapphire|ZEUS zeus|AESOP aesop|ROBODOC robo-doc|CREST crest|CROSS cross|FLOT flot|FOLFOX fol-fox|FOLFIRINOX fol-fear-in-ox|CAPEOX cape-ox|PARP parp|PASH pash|POSSUM possum|PAIR pair|POLE pole|POTTER potter|PECARN pee-carn|LRINEC L rin-eck|LAMA lama|LABA lah-bah|GABA gabba|ELISA eliza|ECMO eck-mo|EBUS ee-bus|DOAC doe-ack|DOACs doe-acks|SAAG sag|SIBO see-bo|SAGES sages|SCFE skiffy|SNARE snare|STEP step|STOP stop|BANG bang|SAFE safe|TRAM tram|DIEP deep|VACTERL vack-terl|WAGR wagger|PICC pick|PiCCO picko|PUMA puma|PUVA poova|REBOA ree-bow-ah|RIF riff|ROSC rosk|ROBOT robot|MARS mars|MEWS muse|NEWS news|NOTES notes|NOMI no-me|NEST nest|NELSON nelson|MUDPILES mud-piles|LIFT lift|APACHE apache|AMUSE amuse|ADAURA ah-daura|ASCO as-co|ASIA asia|ATRA atra|ARNI arnie|BASIL basil|CHOP chop|KDIGO K dee-go|KEYNOTE keynote|EULAR you-lar|EPISOD episode|HBIG H big|RADS rads|BI-RADS bye-rads|TI-RADS tie-rads|LI-RADS lie-rads|NASCET nas-set|MATTERHORN matterhorn|RESCUEicp rescue I C P|RACE race|PRETEXT pretext|PREPIC pre-pick|PAPR paper|SADI saddy|SARS sars|TAR tar|TEMS tems|TOPS tops|TRICC trick|TRIP trip|TWIST twist|WEB web|CHA2DS2 chads 2|VASc vask|SLICC slick|LASIK lay-sick|UNICEF unicef|HEADSS heads|HSIL H sill|LSIL L sill|ASCUS ask-us|NAAT nat|IGRA igra|MoCA moka|HELPERR helper|FISH fish|PALB2 pal B 2|CHEK2 check 2|PTEN P ten|CKIT C kit|QuantiFERON quantiferon|BPaLM B palm|MenACWY men A C W Y|MenB men B|ALL A L L|TEN ten|NET net|NETT net|RASS rass|RET ret|SPINK1 spink 1|COUGH cough|DOT dot|ACE ace|APGAR apgar|PICO pico|CUSA koosa|NSQIP N S quip|MBSAQIP M B S A quip|ACOSOG A-co-sog|POP pop|REAL real|AAA triple A|AAAs triple A|HbA1c hemoglobin A 1 C|Hb hemoglobin|Hct hematocrit|DNase D N ace|dsDNA double-stranded D N A|VIPoma vipoma|SMART smart|LAST last|SCORE score|STRASS strass|TEP tep|GALT galt|CLAD clad|MIBG M I B G|SOLID solid|DAPT dapt|TRALI trolley|Roux-en-Y roo on Y|DCISionRT decision R T|MySurgeryRisk my surgery risk|vs versus|OK okay|ScvO2 S C V O 2|PbtO2 P B T O 2|AComA A com A|PComA P com A|mTOR M tor`.split('|').map(x=>{const i=x.indexOf(' ');return[x.slice(0,i),x.slice(i+1)]}));
const wordRe=new RegExp(`(?<![A-Za-z0-9])(${Object.keys(WORD).sort((a,b)=>b.length-a.length).join('|')})(?![A-Za-z0-9])`,'g');
const unitEn={mg:'milligrams',mcg:'micrograms',g:'grams',kg:'kilograms',mL:'milliliters',L:'liters',dL:'deciliters',cm:'centimeters',mm:'millimeters',mmHg:'millimeters of mercury',cmH2O:'centimeters of water',mEq:'milliequivalents',mmol:'millimoles',kcal:'kilocalories',Gy:'gray',cGy:'centigray',kHz:'kilohertz',Hz:'hertz',J:'joules',Fr:'French',IU:'international units',U:'units',ng:'nanograms',min:'minutes',h:'hours',hr:'hours',d:'day'};
const unitTh={mg:'มิลลิกรัม',mcg:'ไมโครกรัม',g:'กรัม',kg:'กิโลกรัม',mL:'มิลลิลิตร',L:'ลิตร',dL:'เดซิลิตร',cm:'เซนติเมตร',mm:'มิลลิเมตร',m:'เมตร',mmHg:'มิลลิเมตรปรอท',cmH2O:'เซนติเมตรน้ำ',mEq:'มิลลิอิควิวาเลนต์',mmol:'มิลลิโมล',kcal:'กิโลแคลอรี',Gy:'เกรย์',cGy:'เซนติเกรย์',kHz:'กิโลเฮิรตซ์',Hz:'เฮิรตซ์',Fr:'เฟรนช์',F:'เฟรนช์',G:'เกจ',IU:'ไอยู',U:'ยูนิต',unit:'ยูนิต',units:'ยูนิต',joule:'จูล',joules:'จูล',watt:'วัตต์',W:'วัตต์',V:'โวลต์',ng:'นาโนกรัม',min:'นาที',h:'ชั่วโมง',hr:'ชั่วโมง'};
const alt=o=>Object.keys(o).sort((a,b)=>b.length-a.length).join('|');
const numTh=new RegExp(`(?<![A-Za-z0-9.,-])(\\d[\\d,.]*)\\s?(${alt(unitTh)})(?![A-Za-z0-9²-])((?:/(?:kg|dL|mL|L|min|hr|h|d|cm)(?![A-Za-z0-9]))*)`,'g'),numEn=new RegExp(`(\\d)\\s?(${alt(unitEn)})(?![A-Za-z0-9²-])((?:/(?:kg|dL|mL|L|min|hr|h|d)(?![A-Za-z0-9]))*)`,'g');
const one=u=>unitEn[u].replace(/s\b/,'');
// Roman numerals: II, III, VI and up always; I, IV, V and X only where a number is expected (stage IV, not IV fluid)
const ROM={I:1,II:2,III:3,IV:4,V:5,VI:6,VII:7,VIII:8,IX:9,X:10,XI:11,XII:12},HEAD='[Ss]tages?|[Gg]rades?|[Tt]ypes?|[Cc]lass|[Zz]ones?|[Ll]evels?|[Ff]actor|[Pp]hase|[Cc]ategory|[Gg]roup|[Dd]egree|[Ss]egments?|[Nn]erves?|pouch|CN|Clark|Mark|Billroth|Chiari|Bethesda|PRETEXT|Forrest|Child|ASA|NYHA|Factor|Siewert|Bormann|[Ll]eads?';
const roman=s=>{s=s.replace(/(?<![A-Za-z0-9])(VIII|VII|VI|III|II|IX|XII|XI)([A-Ea-e]?\d?)(?![A-Za-z0-9])/g,(m,r,x)=>`\u0001${ROM[r]}${x}`);
 const a=new RegExp(`((?:(?:${HEAD})\\s+|(?:ระยะ|ระดับ|ชนิด|เลาะ|นับเป็น|เส้น)\\s*|\u0001\\d+[A-Ea-e]?\\d?\\s*(?:,|[-–/]|ถึง|และ|กับ|หรือ|or|to|and)\\s*))(IV|I|V|X)([A-Ea-e]?)(?![A-Za-z0-9'’/-])`,'g'),b=/(?<![A-Za-z0-9])(IV|I|V|X)(?=\s*(?:,|[-–]|ถึง|และ|กับ|หรือ|or|to|and)\s*\u0001)/g;
 for(let i=0;i<3;i++)s=s.replace(a,(m,h,r,x)=>`${h}\u0001${ROM[r]}${x}`);
 return s.replace(b,(m,r)=>`\u0001${ROM[r]}`).replace(/(แบบ\s*)(I|V)(?=\s|$)/g,(m,h,r)=>h+ROM[r]).replace(/(เป็น\s*)(IV|V)(?=\s*$)/,(m,h,r)=>h+ROM[r]).replace(/\u0001/g,'')};
const spell=w=>w.replace(/s$/,'').toUpperCase().replace(/\d+|[A-Z]/g,'$& ').trim();
// English words for the English voice
const eng=t=>t.replace(numEn,(m,d,u,p)=>`${d} ${unitEn[u]}${p.split('/').slice(1).map(x=>' per '+one(x)).join('')}`).replace(/(\d)\s?%/g,'$1 percent').replace(/\b(\d{2,3})\/(\d{2,3})\b/g,'$1 over $2')
 .replace(wordRe,(m,w)=>`\u0002${WORD[w].replace(/ /g,'\u0003').replace(/-/g,'\u0004')}\u0002`)
 .replace(/\u0002[^\u0002]*\u0002|[A-Za-z0-9]+/g,w=>w[0]==='\u0002'?w.slice(1,-1):/^\d+$|^[A-Z]$|^[A-Za-z]?[a-z]+$|[A-Z][a-z]{2,}/.test(w)?w:/^(?=.*[A-Z])[A-Za-z0-9]+$/.test(w)?spell(w):w)
 .replace(/(?<![A-Za-z])([A-Z]):([A-Z])(?![A-Za-z])/g,'$1 to $2').replace(/([A-Z0-9])-(?=[A-Za-z0-9])/g,'$1 ').replace(/([A-Za-z0-9])\/(?=[A-Za-z0-9])/g,'$1 ').replace(/\u0003/g,' ').replace(/\u0004/g,'-').replace(/\s+/g,' ').trim();
const LAT='A-Za-zÀ-ÖØ-öø-ÿ',latin=new RegExp(`[${LAT}]`),headNum=new RegExp(`(?:^|[^A-Za-z])(?:${HEAD}|MEN|CA|CIN|HER|COVID|[Tt]risomy|[Cc]hromosome|[Tt]ier|[Ss]tep|[Oo]mega|[Vv]itamin [A-Z]|[Pp]rotein|[Ii]nterleukin)[\\s-]*$`);
// a line -> [{l:'th'|'en', t}]. Numbers and measures belong to the Thai voice, unless they are part of an English name: type 2, CD4, 5-FU
const parts=(t,l)=>{t=roman(t);if(l==='en')return[{l,t:eng(t)}];
 t=t.replace(numTh,(m,d,u,p)=>/^[VW]$/.test(u)&&d.length<2?m:`${d} ${unitTh[u]}${p.split('/').slice(1).map(x=>' ต่อ'+(unitTh[x]||'วัน')).join('')} `).replace(/(\d)\s?%/g,'$1 เปอร์เซ็นต์').replace(/(?<![\d/])(\d{2,3})\/(\d{2,3})(?![\d/])/g,'$1 ทับ $2').replace(/(\d)\+(?=\s|$)/g,'$1 บวก');
 const R=[],add=(l,x)=>{const p=R[R.length-1];p&&p.l===l?p.t+=x:R.push({l,t:x})};
 const K=t.match(new RegExp(`(?:\\d[\\d,.]*-?)?[${LAT}][${LAT}0-9'’.]*(?:[-/:][${LAT}0-9][${LAT}0-9'’.]*)*|[\\u0E00-\\u0E7F]+|[^${LAT}\\u0E00-\\u0E7F]+?(?=\\d[\\d,.]*-?[${LAT}])|[^${LAT}\\u0E00-\\u0E7F]+`,'g'))||[];
 K.forEach((x,i)=>{if(latin.test(x))return add('en',x);if(/[\u0E00-\u0E7F]/.test(x))return add('th',x);
  const p=R[R.length-1],n=K[i+1],pe=p?.l==='en',ne=n&&latin.test(n);if(!/\d/.test(x))return p?p.t+=x:n?add(ne?'en':'th',x):0;
  if(pe&&(ne||headNum.test(p.t+' ')&&/^[\s-]*\d/.test(x)))return add('en',x);add('th',x)});
 return R.map(r=>({l:r.l,t:r.l==='en'?eng(r.t):r.t.replace(/\s+/g,' ').trim()})).filter(r=>/[\p{L}\d]/u.test(r.t))};
let two=true,enBad=0; // two = false after the English voice stayed silent: the Thai voice reads the rest of the topic, and everything after the second time
const pieces=(t,l)=>{const C=[];let at=0;(two&&(l==='en'||usable('en'))?parts(t,l):[{l,t}]).forEach(r=>cut(r.t).forEach(x=>{const w=wt(x);C.push({t:x,l:r.l,w,at});at+=w}));C.w=at||1;return C};
// ---------- leaving ----------
const holds=[];
addEventListener('pagehide',()=>{holds.forEach(f=>f());if(can&&(S.speaking||S.pending))cancel();clearTimeout(calmT);calm?.pause()});
// make(on): speak(lines,{rate}) resolves when the lines end. A line = {text, id, lang:'th'|'en', gapBeforeMs}. on: state(name), line(id), position(id, ms, share read).
// It rejects with {code}: stopped, no_gesture, or unavailable (no sound could be started).
const make=on=>{let job=null,rate=1,per={th:88,en:75},tk=0,heard=false,mute=false,told=false;const known={},steps={}; // per = ms per unit of wt() for each voice, learned while reading (known = learned at least once); mute = this browser does not report the start of a phrase, told = it does;
 // steps = how each voice reports its words: n = how many, max = the longest wait between two (ms), fine = also inside Thai text without spaces
 const end=(c,reason)=>{const j=job;if(!j)return;job=null;j.n++;clearInterval(tk);clearTimeout(j.t);if(S.speaking||S.pending)cancel();rest(c==='stopped'&&reason==='replaced'?9000:2500);if(c==='unavailable')fails++;if(c&&c!=='stopped')enBad=Math.max(0,enBad-1);on.state('idle');c?j.no({code:c,reason:reason||c}):j.ok();if(c==='unavailable')tellAll()};
 const later=(f,ms)=>{const j=job;clearTimeout(j.t);j.t=setTimeout(()=>job===j&&!j.held&&f(),ms)};
 const next=()=>{const j=job,l=j.L[j.i++];if(!l)return end();j.id=l.id;j.lang=l.lang==='en'?'en':'th';j.C=pieces(l.text,j.lang);j.k=0;j.sum=0;j.tries=j.cuts=0;
  const go=()=>{on.line(l.id);on.state('speaking');talk()};j.go=go;j.i>1&&l.gapBeforeMs?later(go,l.gapBeforeMs/rate):go()};
 const talk=()=>{const j=job,c=j.C[j.k];j.go=talk;if(!c)return next();
  j.u=null;const w=cutAt+GAP-now();if(w>0)return later(talk,w);
  if(ios&&j.up!==j.n){ // one sound at a time: the opening phrase of the tap ends, the clip of silence is up, and then the phrase
   if(first){if(now()-firstAt<900)return later(talk,50);cancel();return later(talk,GAP)}
   const p=loud(),n=j.n,ok=()=>{if(job===j&&j.n===n&&j.up!==n&&!j.held){j.up=n;later(talk,60)}};if(p){p.then(ok);return later(ok,600)}}
  // first the best voice, then the language alone, then any other voice of the language
  const V=list(c.l),v=j.tries===2?null:j.tries>2?V[1]||V[0]:V[0],u=j.u=new U(c.t),n=++j.n,mine=()=>job===j&&j.n===n&&!j.held; // j.u keeps the phrase alive: a collected one never reports its end
  u.lang=v?v.lang.replace('_','-'):c.l==='en'?'en-US':'th-TH';if(v)u.voice=v;u.rate=rate;j.live=false;j.from=j.sign=now();j.gone=j.out=0;j.b=-1;j.far=v&&v.localService===false;
  const live=()=>{if(mine()&&!j.live){j.live=true;j.from=j.sign=now();open=true}};
  // j.b = where the word being said begins, j.sign = when the device last told of a word
  u.onstart=()=>{live();if(mine()){mute=false;told=true}};
  u.onboundary=e=>{live();if(!mine())return;const i=e.charIndex,s=steps[c.l]??={n:0,max:0,fine:0};if(!(i>=j.b&&i<c.t.length))return;
   if(i>j.b&&j.b>=0){s.n++;s.max=Math.max(s.max,now()-j.sign);if(/[\u0E00-\u0E7F]/.test(c.t[i-1]))s.fine++}j.b=i;j.sign=now()};u.onend=()=>mine()&&over();
  u.onerror=e=>{if(!mine())return;const x=e.error;if(x==='not-allowed')end('no_gesture');else if((x==='interrupted'||x==='canceled')&&j.live)hold();else again()};
  if(ios)clearTimeout(calmT);try{if(S.paused)S.resume();S.speak(u)}catch(e){again()}};
 // no sound came: say the piece again, a little later each time. Without j.u beat() leaves it alone until it is really said again
 const again=dead=>{const j=job,c=j.C[j.k];j.n++;j.u=null;cancel();if(j.tries>=2&&c.l==='en'&&j.lang==='th'){two=false;enBad++;c.l='th';j.tries=0}if(++j.tries<=(heard?2:3))return later(talk,GAP+200*j.tries);fail(dead)};
 // the piece cannot be said: go past it once. Stop when the next one fails too or when the voice does not even start (dead), so that the arrow does not walk on in silence
 const fail=dead=>{const j=job;if(!heard)return end('unavailable');if(++j.bad>1||dead){heard=false;return end('upstream_error')}j.k++;j.tries=j.cuts=0;j.go=talk;later(talk,GAP)};
 // what is left to say of a piece after the last word the device told of
 const left=(j,c)=>j.b>0?wt(c.t.slice(j.b)):c.w;
 // the sound was taken away in the middle of a piece: say it again from the word that was reached
 const lost=()=>{const j=job,c=j.C[j.k];j.n++;j.u=null;cancel();if(++j.cuts>3)return fail();
  if(j.b>0){const w=left(j,c);j.sum+=j.sign-j.from;c.t=c.t.slice(j.b);c.at+=c.w-w;c.w=w}j.go=talk;later(talk,GAP+150*j.cuts)};
 const over=()=>{const j=job,c=j.C[j.k],ms=now()-j.from,want=c.w*per[c.l]/rate;
  if(want>1200&&ms<want*.12)return again(); // it ended at once: nothing was said
  if(want>1200&&known[c.l]&&(j.b>0?ms<want*.5&&left(j,c)>c.w*.5:!j.cuts&&ms<want*.3))return lost(); // it ended with most of the words unsaid
  j.n++;if(j.live||ms>want*.3){heard=true;open=true;fails=j.bad=0}j.tries=j.cuts=0;if(j.live&&c.w>25){known[c.l]=1;per[c.l]=Math.min(220,Math.max(40,per[c.l]*.6+ms*rate/c.w*.4))}
  j.sum+=ms;j.k++;j.go=talk;talk()};
 const hold=()=>{const j=job;if(!j||j.held)return;j.held=true;j.n++;j.u=null;clearTimeout(j.t);cancel();rest(600);on.state('paused')};
 const beat=()=>{const j=job;if(!j||j.held||!j.C[j.k]||!j.u||j.go!==talk)return;const c=j.C[j.k],ms=now()-j.from,want=c.w*per[c.l]/rate;
  if(!j.live){if(S.speaking&&!told&&(mute||j.tries>0&&ms>1500)){mute=true;j.live=true}else if(ms>(S.speaking?j.far?6000:2500:1300))again(true);return}
  if(!S.speaking&&!S.pending){if(++j.gone>8)return over()}else j.gone=0;
  if(S.paused){if(++j.out>4)return lost()}else j.out=0; // this page never pauses the voice, so the device did
  const w=left(j,c),need=w*per[c.l]/rate,since=now()-j.sign;
  // too long without a word: at most what is left to say, and much sooner on a device that has been telling of every word
  const s=steps[c.l],unit=per[c.l]/rate,word=s&&j.b>=0?wt(s.fine?c.t.slice(j.b,j.b+14):c.t.slice(j.b).match(/^\S*/)[0])*unit:0;
  if(since>Math.min(need*(known[c.l]?1.8:3)+3000,s&&s.n>3&&known[c.l]&&j.b>=0?Math.max(2500,s.max*2.5,word*2+1500):1/0)){mute=false;return lost()}
  on.position(j.id,j.sum+ms,(c.at+c.w-w+w*Math.min(1,since/need))/j.C.w)};
 holds.push(hold);reads.push(()=>!!job&&!job.held);
 return{speak(L,o){const busy=!!job;if(busy)end('stopped','replaced');rate=o?.rate||1;two=enBad<2;return new Promise((ok,no)=>{job={L,i:0,n:0,k:0,bad:0,C:[],ok,no,held:false};tk=setInterval(beat,100);on.state('speaking');next()})},
  pause:hold,resume(){const j=job;if(j?.held){j.held=false;on.state('speaking');later(j.go||next,60)}},stop(){end('stopped','stopped')},
  setRate(r){rate=r;const j=job;if(j&&!j.held&&j.u&&j.go===talk){j.n++;j.u=null;cancel();later(talk,GAP)}}}};
// ---------- the speaker button: a sound test, and what to do when nothing is heard ----------
const HELP={ios:[['ปิดโหมดเงียบ (สวิตช์ข้างเครื่อง ปุ่มแอ็คชั่น หรือในศูนย์ควบคุม)','Turn off silent mode (side switch, Action button or Control Centre)'],['กดปุ่มเพิ่มเสียงตอนที่กำลังอ่าน และดูว่าไม่ได้ต่อหูฟังหรือลำโพงบลูทูธอยู่','Press volume up while it reads, and check that no Bluetooth headphones are connected'],['ถ้าเปิดจากในแอพอื่น เช่น LINE ให้เปิดลิงก์นี้ใน Safari','If this page is open inside another app, such as LINE, open the link in Safari'],['ถ้ายังเงียบ ไปที่ การตั้งค่า > การช่วยการเข้าถึง > หัวข้อการอ่านและพูด > เสียง > ไทย แล้วดาวน์โหลดเสียง','Still silent: Settings > Accessibility > the reading and speech section > Voices > Thai, and download a voice']],
mac:[['ไปที่ การตั้งค่าระบบ > การช่วยการเข้าถึง > หัวข้อการอ่านและพูด แล้วเพิ่มเสียงไทย Kanya','System Settings > Accessibility > the reading and speech section, and add the Thai voice Kanya'],['เพิ่มเสียงเครื่อง และดูว่าเสียงไม่ได้ออกที่หูฟังหรือจออื่น','Turn the volume up, and check that sound is not going to headphones or another display'],['ดูที่แท็บว่ามีรูปลำโพงถูกปิดอยู่ไหม ถ้ามีให้กดเปิด','If the tab shows a muted speaker, click it']],
android:[['ค้นคำว่า "อ่านออกเสียงข้อความ" ในการตั้งค่า แล้วติดตั้งข้อมูลเสียงภาษาไทย','Search Settings for "Text-to-speech" and install Thai voice data'],['เพิ่มเสียงสื่อ (Media) ไม่ใช่เสียงเรียกเข้า','Turn up the media volume, not the ringtone'],['เปิดลิงก์นี้ใน Chrome','Open this link in Chrome']],
other:[['เปิดลิงก์นี้ใน Edge ซึ่งมีเสียงไทยมาให้ หรือเพิ่มเสียงพูดภาษาไทยในการตั้งค่าของเครื่อง','Open this link in Edge, which has Thai voices, or add a Thai speech voice in the device settings'],['เพิ่มเสียงเครื่อง และดูว่าแท็บนี้ไม่ได้ถูกปิดเสียง','Turn the volume up, and check that this tab is not muted']]};
let box=null,opt=null,chime=null;
const T=(t,e)=>opt?.en?.()?e:t;
const say=(m,c='')=>{const e=box.querySelector('.dv-r');e.textContent=m;e.dataset.c=c};
const draw=()=>{const l=opt.en?.()?'en':'th',v=pick(l);box.innerHTML=`<h2>${T('ไม่ได้ยินเสียง?','No sound?')}</h2><button type="button" class="dv-t">${T('ทดสอบเสียง','Test the sound')}</button><p class="dv-r" role="status"></p><p class="dv-k">${T('ได้ยินแค่ติ๊ง = ติดที่เสียงอ่าน ดูข้อ 1<br>ไม่ได้ยินเลย = ติดที่ระดับเสียงหรือบลูทูธ ดูข้อ 2','Only the chime: the voice is blocked, see 1<br>Nothing at all: volume or Bluetooth, see 2')}</p><ol>${HELP[ios?'ios':android?'android':mac?'mac':'other'].map(h=>`<li>${T(...h)}</li>`).join('')}</ol><p class="dv-i">${T('เสียงที่ใช้','Voice')}: ${v?v.name.replace(/[<&]/g,'')+' '+v.lang+(l==='th'?' + '+(pick('en')?.name||'en-US').replace(/[<&]/g,''):''):!can?T('เบราว์เซอร์นี้ไม่มีระบบอ่านออกเสียง','this browser cannot speak'):T('ไม่พบในรายชื่อ','not in the list')+` (${all().length})`} · ${ios?'iOS':android?'Android':mac?'Mac':'PC'} · v5</p><button type="button" class="dv-x">${T('ปิด','Close')}</button>`;
 box.querySelector('.dv-x').onclick=()=>box.close();
 box.querySelector('.dv-t').onclick=async()=>{fails=0;opt.halt?.();say(T('กำลังเล่น...','Playing...'));chime??=wav(.7,t=>.6*Math.exp(-5*t)*Math.sin(2*Math.PI*(t<.18?880:1175)*t));chime.currentTime=0;play(chime);await new Promise(r=>setTimeout(r,900));if(!box.open)return;
  try{await test.speak([{id:0,lang:l,text:T('ทดสอบเสียงไทยสลับกับ English voice test ได้ยินทั้งสองเสียงไหม','Sound test. One, two, three. Can you hear this?')}],{rate:1});say(T('เล่นจบแล้ว ควรได้ยินเสียงติ๊ง แล้วตามด้วยเสียงคนพูด','Finished. You should have heard a chime, then a voice'),'ok');tellAll()}
  catch(e){if(e?.code!=='stopped')say(T('เสียงคนพูดเล่นไม่ได้ ลองทำตามข้อด้านล่าง','The voice did not play. Try the steps below'),'no')}}};
const test=can?make({state(){},line(){},position(){}}):{speak:()=>Promise.reject({code:'unavailable'}),stop(){}};
const help=()=>{if(!opt)return;if(!box){const s=document.createElement('style');s.textContent='.dv{border:0;border-radius:18px;padding:20px;width:min(400px,calc(100vw - 32px));max-height:calc(100dvh - 32px);overflow:auto;background:#fff;color:#21191d;font:16px/1.5 "IBM Plex Sans Thai","IBM Plex Sans Thai Looped",sans-serif;color-scheme:light}.dv::backdrop{background:#0009}.dv h2{font-size:21px;line-height:1.3;margin:0 0 12px}.dv button{font:inherit;font-weight:600;width:100%;min-height:48px;border:0;border-radius:12px;cursor:pointer;color:#21191d}.dv .dv-t{background:#ffd23f}.dv .dv-x{background:#eee9eb}.dv-r{margin:8px 0 0;min-height:1.5em;font-weight:600}.dv-r[data-c=ok]{color:#17653c}.dv-r[data-c=no]{color:#b0152a}.dv-k{margin:4px 0 0;font-size:14.5px;color:#64585e}.dv ol{margin:8px 0 12px;padding-left:1.3em}.dv li{margin:0 0 8px}.dv-i{margin:0 0 12px;font-size:13.5px;color:#64585e}';document.head.append(s);box=document.createElement('dialog');box.className='dv';box.onclick=e=>{if(e.target===box)box.close()};box.addEventListener('close',()=>test.stop());document.body.append(box)}
 if(box.open)return;draw();box.showModal()};
// button(after,{halt,en}): puts the speaker button behind an element of the player. halt() stops the reading, en() = is the page in English
const button=(after,o={})=>{opt=o;if(document.getElementById('dv'))return;const b=document.createElement('button');b.id='dv';b.type='button';b.className='ic';b.setAttribute('aria-label','ทดสอบเสียง');b.innerHTML='<svg viewBox="0 0 24 24"><path d="M4 9.5v5h3.5L12 18V6L7.5 9.5zM15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11"/></svg>';b.onclick=help;after.after(b)};
return{can,usable,listed,pick,all,make,help,button,parts,wt,watch:f=>watch.push(f),get fails(){return fails}}})();
