// What this does: Exercises the real invoice editor in Chromium from line-item edits through manual Net Payable, preview, persistence and CSV export.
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
  await page.goto("http://127.0.0.1:4173/projects/bncagrocare/invoice/",{waitUntil:"load"});
  const payable=page.locator("#payableMetric");
  await payable.waitFor({state:"visible"});
  assert(await payable.getAttribute("type")==="text","Net Payable is a decimal text editor");
  assert((await page.locator("#status").textContent()).includes("Local draft ready"),"invoice boot completes and reports ready");

  await page.locator('[data-row="0"] [data-item="qty"]').fill("2");
  await page.locator('[data-row="0"] [data-item="rate"]').fill("5000");
  assert((await page.locator("#subtotalMetric").textContent()).includes("10,000.00"),"line-item input events recalculate the subtotal");

  await payable.fill("48000.50");
  assert((await page.locator("#netPayablePreview").textContent()).includes("48,000.50"),"typing a manual amount updates the live invoice sheet immediately");
  assert((await page.locator("#netPayableWordsPreview").textContent()).includes("Forty Eight Thousand One Taka Only"),"typing a manual amount updates amount-in-words immediately");
  const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem("bnc-agrocare-invoice-current-v2")||"null"));
  assert(Number(saved?.netPayable)===48000.5&&saved?.items?.[0]?.qty==="2"&&saved?.items?.[0]?.rate==="5000","manual payable and line items persist to the current draft");

  await payable.fill("");
  assert((await page.locator("#netPayablePreview").textContent()).includes("10,000.00"),"clearing Net Payable restores the calculated total");
  assert((await page.locator("#netPayableWordsPreview").textContent()).includes("Ten Thousand Taka Only"),"clearing Net Payable restores calculated amount-in-words");

  await payable.fill("48000.50");
  const downloadPromise=page.waitForEvent("download");
  await page.locator("#csvBtn").click();
  const download=await downloadPromise;
  const downloadPath=await download.path();
  assert(!!downloadPath,"CSV export produces a downloadable file");
  const csv=fs.readFileSync(downloadPath,"utf8");
  assert(csv.includes("48000.50")&&csv.includes("Forty Eight Thousand One Taka Only"),"CSV export contains the manual amount and matching words");
  assert(pageErrors.length===0,"invoice page runs without JavaScript errors");
  await context.close();
}catch(error){
  console.error(error);
  process.exitCode=1;
}finally{
  if(browser)await browser.close();
  await close();
}
