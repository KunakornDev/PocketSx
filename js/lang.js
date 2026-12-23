// The site has two languages: Thai (with English medical terms) and English. BI('ไทย','English') gives the words of the language in use.
// Words drawn inside pictures are English in both languages.
const Lang=(()=>{const K='pocketsx:lang';let en=false;try{en=localStorage.getItem(K)==='en'}catch(e){}
 const html=()=>{document.documentElement.lang=en?'en':'th';document.querySelectorAll('[data-th]').forEach(e=>e.setAttribute('aria-label',en?e.dataset.en:e.dataset.th))};
 return{get en(){return en},html,set(v){en=v==='en';try{localStorage.setItem(K,en?'en':'th')}catch(e){}html()}}})();
const BI=(t,e)=>Lang.en?e:t;
BI.l=(t,e)=>({toString:()=>Lang.en?e:t}); // read each time it is shown
Lang.html();
