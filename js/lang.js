// The site has two languages: Thai (with English medical terms) and English. BI('ไทย','English') gives the words of the language in use.
// Words drawn inside pictures are English in both languages.
// Every visit opens in English. Thai chosen from the box stays until the site is left: a refresh or Back keeps it, coming in again starts in English.
const Lang=(()=>{const K='pocketsx:lang';let en=true;
 try{localStorage.removeItem(K);if(/reload|back_forward/.test(performance.getEntriesByType('navigation')[0]?.type))en=sessionStorage.getItem(K)!=='th';else sessionStorage.removeItem(K)}catch(e){}
 const html=()=>{document.documentElement.lang=en?'en':'th';document.querySelectorAll('[data-th]').forEach(e=>e.setAttribute('aria-label',en?e.dataset.en:e.dataset.th))};
 return{get en(){return en},html,set(v){en=v==='en';try{sessionStorage.setItem(K,en?'en':'th')}catch(e){}html()}}})();
const BI=(t,e)=>Lang.en?e:t;
BI.l=(t,e)=>({toString:()=>Lang.en?e:t}); // read each time it is shown
Lang.html();
