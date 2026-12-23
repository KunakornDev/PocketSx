// a browser too old for device-voice.js (Safari before 16.4) still gets the whole site, without the voice
if(typeof DeviceVoice==='undefined')self.DeviceVoice={can:false,fails:0,usable:()=>false,listed:async()=>{},watch(){},button(){},help(){}};
// One interface over four voices: a recorded sound file when the chapter has one, Claude's voice inside Claude, the device's own Thai or English voice on any other site, or silent timing.
// speak(lines,{rate,src}) resolves when the lines end; events: state(name), line(id), position(id, ms, share of the line heard).
// src: a sound file; each line then carries s and e, its start and end in seconds.
const Voice=(()=>{
const on={state(){},line(){},position(){},sound(){}},MS=()=>Lang.en?62:78; // spoken milliseconds per character, a first guess
let impl=null,now=null,kind='wait',done;const ready=new Promise(r=>done=r);
const set=(k,i)=>{kind=k;impl=i;done()};
// silent: the arrow walks at reading speed
const timer=()=>{let job=null,rate=1,tk=0;
 const end=why=>{const j=job;job=null;clearInterval(tk);on.state('idle');if(j)why?j.no({code:'stopped',reason:why}):j.ok()};
 const next=()=>{const j=job;if(!j)return;const l=j.L[j.i++];if(!l)return end();j.ms=0;j.id=l.id;j.need=Math.max(900,l.text.length*MS());on.line(l.id);on.state(j.held?'paused':'speaking')};
 return{speak(L,o){if(job)end('replaced');rate=o.rate||1;return new Promise((ok,no)=>{const j=job={L,i:0,ok,no,held:false};tk=setInterval(()=>{if(j.held||job!==j)return;j.ms+=100*rate;on.position(j.id,j.ms/rate);if(j.ms>=j.need)next()},100);next()})},
  pause(){if(job){job.held=true;on.state('paused')}},resume(){if(job){job.held=false;on.state('speaking')}},stop(){if(job)end('stopped')},setRate(r){rate=r}}};
// the device's own voice in the language in use: js/device-voice.js
const lang=()=>Lang.en?'en':'th',dev=DeviceVoice.can?DeviceVoice.make({state:n=>on.state(n),line:id=>on.line(id),position:(...a)=>on.position(...a)}):null;
const device=dev&&{...dev,speak:(L,o)=>dev.speak(L.map(l=>({...l,lang:lang()})),o)};
let quiet=false; // reading aloud was turned off for this page
const own=()=>quiet||!DeviceVoice.usable(lang())?set('silent',timer()):set('device',device);
// voices that arrive late, a sound test that worked, or a device that stays silent
DeviceVoice.watch(()=>{if(kind==='wait'||kind==='claude'||on.busy?.())return;if((kind==='device')!==DeviceVoice.usable(lang()))own()});
const recorded=(()=>{let a=null,job=null,tk=0,rate=1,src='',url='';
 const end=why=>{const j=job;if(!j)return;job=null;clearInterval(tk);a.pause();on.state('idle');why?j.no({code:why==='replaced'?'stopped':why,reason:why}):j.ok()};
 const tick=()=>{const j=job;if(!j||a.seeking)return;const t=a.currentTime;while(j.i<j.L.length-1&&t>=j.L[j.i+1].s-.03){j.i++;on.line(j.L[j.i].id)}const l=j.L[j.i];on.position(l.id,Math.max(0,t-l.s)*1000/rate,Math.min(1,Math.max(0,(t-l.s)/(l.e-l.s))));if(t>=j.L[j.L.length-1].e||a.ended)end()};
 // the whole file is fetched first, so any sentence can be reached even where the server cannot send part of a file
 const load=async f=>{if(src===f)return;const b=await fetch(f).then(r=>{if(!r.ok)throw 0;return r.blob()}),u=URL.createObjectURL(b);await new Promise((ok,no)=>{a.onloadedmetadata=ok;a.onerror=no;a.src=u;a.load()});a.onerror=()=>end('upstream_error');if(url)URL.revokeObjectURL(url);url=u;src=f};
 return{speak(L,o){end('replaced');rate=o.rate||1;a??=new Audio();a.pause();return new Promise((ok,no)=>{const j=job={L,i:0,ok,no};
   load(o.src).then(()=>{if(job!==j)return;a.currentTime=L[0].s;a.playbackRate=rate;on.line(L[0].id);return a.play()}).then(()=>{if(job!==j)return;on.state('speaking');clearInterval(tk);tk=setInterval(tick,60)},e=>job===j&&end(e?.name==='NotAllowedError'?'no_gesture':'unavailable'))})},
  pause(){if(job){a.pause();on.state('paused')}},resume(){if(job){a.play().catch(()=>{});on.state('speaking')}},stop(){end('stopped')},setRate(r){rate=r;if(a)a.playbackRate=r}}})();
const claudeVoice=t=>{t.onState(e=>on.state(e.state==='starting'?'speaking':e.state));t.onLine(e=>on.line(e.id));t.onPosition?.(e=>on.position(e.id,e.ms));
 const q=p=>p?.catch?.(()=>{});return{speak:(L,o)=>t.speak(L.map(l=>({...l,language:Lang.en?'en':'th'})),o),pause:()=>q(t.pause()),resume:()=>q(t.resume()),stop:()=>q(t.stop()),setRate:r=>q(t.setRate?.(r)),raw:t}};
(async()=>{
 if(self.claude?.use){const slow=setTimeout(own,9000);let t=null;try{t=await claude.use('tts')}catch(e){}clearTimeout(slow);if(t)return set('claude',claudeVoice(t));if(kind!=='wait')return}
 await DeviceVoice.listed(lang());own()})();
return{on,ready,MS,get kind(){return kind},relang(){if(kind==='device'||kind==='silent')own()},off(){impl?.stop();quiet=true;own()},speak:(L,o)=>(now=o.src?recorded:impl).speak(L,o),pause:()=>now?.pause(),resume:()=>now?.resume(),stop:()=>now?.stop(),setRate:r=>now?.setRate(r),
 async button(slot){const t=impl?.raw;if(!t?.soundButton)return false;try{const own=!!(await t.soundButton(slot,{tone:'dark'}));if(own)t.onSound?.(e=>on.sound(e.on));return own}catch(e){return false}}}})();
