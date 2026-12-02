(()=>{
"use strict";const $=id=>document.getElementById(id),installButton=$("installButton"),offlineStatus=$("offlineStatus"),guideStatus=$("offlineGuideStatus");
let installPrompt=null,cacheReady=false,cacheFailed=false;
const standalone=()=>window.matchMedia("(display-mode: standalone)").matches||window.navigator.standalone===true;
function setStatus(){const off=!navigator.onLine,label=cacheFailed?(off?"OFFLINE UNAVAILABLE":"WEB ONLY"):!cacheReady?"CHECKING OFFLINE CACHE":off?"OFFLINE MODE":"OFFLINE READY";for(const n of [offlineStatus,guideStatus])if(n){n.textContent=label;n.classList.toggle("offline",off);n.classList.toggle("failed",cacheFailed);}}
function setUnavailable(){cacheFailed=true;for(const n of [offlineStatus,guideStatus])if(n){n.textContent="OFFLINE CACHE UNAVAILABLE";n.classList.add("failed");}}
window.addEventListener("online",setStatus);window.addEventListener("offline",setStatus);setStatus();
window.PYEE_PWA_READY=(async()=>{if(!("serviceWorker" in navigator))throw new Error("Service workers unavailable");const registration=await navigator.serviceWorker.register("./sw.js",{scope:"./",updateViaCache:"none"});await registration.update().catch(()=>{});const installing=registration.installing;
if(installing&&installing.state!=="activated")await new Promise(resolve=>{const done=()=>{if(installing.state==="activated"||installing.state==="redundant"){installing.removeEventListener("statechange",done);resolve();}};installing.addEventListener("statechange",done);done();});
await navigator.serviceWorker.ready;if(!navigator.serviceWorker.controller)await new Promise(resolve=>navigator.serviceWorker.addEventListener("controllerchange",resolve,{once:true}));cacheReady=true;cacheFailed=false;setStatus();return registration;
})().catch(error=>{setUnavailable();throw error;});
if(installButton){if(standalone())installButton.hidden=true;window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();installPrompt=e;if(!standalone())installButton.hidden=false;});installButton.addEventListener("click",async()=>{if(!installPrompt)return;installButton.disabled=true;try{await installPrompt.prompt();const c=await installPrompt.userChoice;if(c&&c.outcome==="accepted")installButton.hidden=true;}catch(_){}installPrompt=null;installButton.disabled=false;});window.addEventListener("appinstalled",()=>{installPrompt=null;installButton.hidden=true;});}
})();