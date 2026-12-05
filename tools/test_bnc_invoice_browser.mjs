// What this does: Exercises Net Payable editing in a real Chromium page, including the live sheet and CSV export.
import fs from "node:fs";
import path from "node:path";
import http from "node:http";
import { createRequire } from "node:module";

const require=createRequire(import.meta.url);
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||"playwright");
const root=process.cwd();
const mime={".html":"text/html; charset=utf-8",".js":"text/javascript; charset=utf-8",".css":"text/css; charset=utf-8",".svg":"image/svg+xml",".webmanifest":"application/manifest+json",".jpg":"image/jpeg",".png":"image/png"};
const server=http.createServer((request,response)=>{
  const pathname=decodeURIComponent(new URL(request.url,"http://127.0.0.1").pathname);
  const filename=path.resolve(root,"."+pathname);
  if(filename!==root&&!filename.startsWith(root+path.sep)){response.writeHead(403).end();return;}
  const file=pathname.endsWith("/")?path.join(filename,"index.html"):filename;
  fs.readFile(file,(error,data)=>{
    if(error){response.writeHead(404).end("Not found");return;}
    response.writeHead(200,{"content-type":mime[path.extname(file)]||"application/octet-stream","cache-control":"no-store"});
    response.end(data);
  });
});
const listen=()=>new Promise(resolve=>server.listen(4173,"127.0.0.1",resolve));
const close=()=>new Promise(resolve=>server.close(resolve));
const assert=(condition,message)=>{if(!condition)throw new Error(message);console.log("PASS",message);};

let browser;
try{
  await listen();
  browser=await chromium.launch({headless:true,args:["--no-sandbox"]});
  const context=await browser.newContext({acceptDownloads:true,serviceWorkers:"block"});
  const page=await context.newPage();
  const pageErrors=[];
  page.on("pageerror",error=>pageErrors.push(error.message));
  await page.route("**/cdn.jsdelivr.net/**",route=>route.fulfill({status:200,contentType:"application/javascript",body:""}));
  await page.route("**/projects/bncagrocare/assets/botanical-motion.js*",route=>route.fulfill({status:200,contentType:"application/javascript",body:""}));
  await page.addInitScript(()=>{
    const nativeAdd=EventTarget.prototype.addEventListener;
    EventTarget.prototype.addEventListener=function(type,listener,options){
      if(this instanceof HTMLInputElement&&this.id==="payableMetric"){
        window.__fieldListeners=window.__fieldListeners||[];
        window.__fieldListeners.push({type,name:listener&&listener.name||typeof listener});
      }
      return nativeAdd.call(this,type,listener,options);
    };
  });
  await page.goto("http://127.0.0.1:4173/projects/bncagrocare/invoice/",{waitUntil:"load"});
  const payable=page.locator("#payableMetric");
  await payable.waitFor({state:"visible"});
  assert(await payable.getAttribute("type")==="text","Net Payable is a text editor with decimal keyboard support");

  await page.evaluate(()=>{
    window.__payableEvents=[];
    document.addEventListener("input",event=>{if(event.target&&event.target.id==="payableMetric")window.__payableEvents.push({type:"input",value:event.target.value});},true);
    document.addEventListener("change",event=>{if(event.target&&event.target.id==="payableMetric")window.__payableEvents.push({type:"change",value:event.target.value});},true);
  });
  await payable.fill("48000.50");
  const payableDebug=await page.evaluate(errors=>({
    input:{value:document.querySelector("#payableMetric")?.value,type:document.querySelector("#payableMetric")?.type,active:document.activeElement?.id},
    preview:document.querySelector("#netPayablePreview")?.textContent,
    words:document.querySelector("#netPayableWordsPreview")?.textContent,
    saved:localStorage.getItem("bnc-agrocare-invoice-current-v2"),
    status:document.querySelector("#status")?.textContent,
    events:window.__payableEvents,
    scripts:Array.from(document.scripts).map(script=>script.src).filter(Boolean),
    readyState:document.readyState,
    pageErrors:errors,
    fieldListeners:window.__fieldListeners||[]
  }),pageErrors);
  console.log("PAYABLE DEBUG",JSON.stringify(payableDebug));
  assert((payableDebug.preview||"").includes("48,000.50"),"typing a manual amount updates the live invoice sheet immediately");
  assert((await page.locator("#netPayableWordsPreview").textContent()).includes("Forty Eight Thousand One Taka Only"),"typing a manual amount updates the live amount-in-words cell");
  const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem("bnc-agrocare-invoice-current-v2")||"null"));
  assert(Number(saved?.netPayable)===48000.5,"the edited amount is persisted to the current local draft");

  await payable.fill("");
  assert((await page.locator("#netPayablePreview").textContent()).includes("0.00"),"clearing the editor restores the calculated invoice total");
  assert((await page.locator("#netPayableWordsPreview").textContent()).includes("Zero Taka Only"),"clearing the editor restores calculated amount-in-words");

  await payable.fill("48000.50");
  const downloadPromise=page.waitForEvent("download");
  await page.locator("#csvBtn").click();
  const download=await downloadPromise;
  const downloadPath=await download.path();
  assert(!!downloadPath,"CSV export produces a downloadable file");
  const csv=fs.readFileSync(downloadPath,"utf8");
  assert(csv.includes("48000.50")&&csv.includes("Forty Eight Thousand One Taka Only"),"CSV export contains the same manual Net Payable value and words");
  assert(pageErrors.length===0,"invoice page runs without JavaScript errors");
  await context.close();
}catch(error){
  console.error(error);
  process.exitCode=1;
}finally{
  if(browser)await browser.close();
  await close();
}
