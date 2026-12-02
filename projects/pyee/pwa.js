(()=>{
"use strict";
const $=id=>document.getElementById(id);
const installButton=$("installButton"),offlineStatus=$("offlineStatus"),guideStatus=$("offlineGuideStatus");
let installPrompt=null,cacheReady=false,cacheFailed=false;
const standalone=()=>window.matchMedia("(display-mode: standalone)").matches||window.navigator.standalone===true;
function setStatus(){
const offline=!navigator.onLine;
const label=cacheFailed?(offline?"OFFLINE UNAVAILABLE":"WEB ONLY"):!cacheReady?"CHECKING OFFLINE CACHE":offline?"OFFLINE MODE":"OFFLINE READY";
for(const node of [offlineStatus,guideStatus]){
  if(!node)continue;
  node.textContent=label;
  node.classList.toggle("offline",offline);
  node.classList.toggle("failed",cacheFailed);
}
}
function setUnavailable(){
cacheFailed=true;
for(const node of [offlineStatus,guideStatus]){
  if(!node)continue;
  node.textContent="OFFLINE CACHE UNAVAILABLE";
  node.classList.add("failed");
}
}
window.addEventListener("online",setStatus);
window.addEventListener("offline",setStatus);
setStatus();

if("serviceWorker" in navigator){
  navigator.serviceWorker.register("./sw.js",{scope:"./",updateViaCache:"none"})
    .then(async registration=>{
      await navigator.serviceWorker.ready;
      cacheReady=true;cacheFailed=false;setStatus();
      registration.update().catch(()=>{});
    })
    .catch(setUnavailable);
}else setUnavailable();

if(installButton){
  if(standalone())installButton.hidden=true;
  window.addEventListener("beforeinstallprompt",event=>{
    event.preventDefault();
    installPrompt=event;
    if(!standalone())installButton.hidden=false;
  });
  installButton.addEventListener("click",async()=>{
    if(!installPrompt)return;
    installButton.disabled=true;
    try{
      await installPrompt.prompt();
      const choice=await installPrompt.userChoice;
      if(choice&&choice.outcome==="accepted")installButton.hidden=true;
    }catch(_){}
    installPrompt=null;
    installButton.disabled=false;
  });
  window.addEventListener("appinstalled",()=>{
    installPrompt=null;
    installButton.hidden=true;
  });
}
})();