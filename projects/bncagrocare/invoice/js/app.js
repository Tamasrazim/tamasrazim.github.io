// What this does: Manages BNC invoice fields, editable line items, local drafts, totals, print, CSV and XLSX export.
(function(){
"use strict";
var products=window.BNC_PRODUCTS||[];
var $=function(selector,root){return (root||document).querySelector(selector);};
var $$=function(selector,root){return Array.prototype.slice.call((root||document).querySelectorAll(selector));};
var CURRENT_KEY="bnc-agrocare-invoice-current-v2",HISTORY_KEY="bnc-agrocare-invoice-history-v2",ROW_LIMIT=100,statusTimer=null,deferredInstallPrompt=null;
function today(){var d=new Date();return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");}
function blankItem(){return {name:"",pack:"",qty:"",rate:""};}
function freshState(number){return {ref:"X2",invoiceNo:number||"0002",date:today(),commission:"0",netPayable:null,trader:"",buyer:"",address:"",mobile:"",items:[blankItem(),blankItem(),blankItem()]};}
var state=freshState();
function esc(value){return String(value==null?"":value).replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c];});}
function n(value){var number=Number(value);return Number.isFinite(number)&&number>0?number:0;}
function currency(value){return "৳"+n(value).toLocaleString("en-BD",{minimumFractionDigits:2,maximumFractionDigits:2});}
function fileSafe(value){return String(value||"invoice").trim().replace(/[^a-z0-9_-]+/gi,"-").replace(/^-+|-+$/g,"")||"invoice";}
function hasItem(item){return !!(String(item.name||"").trim()||String(item.pack||"").trim()||String(item.qty||"").trim()||String(item.rate||"").trim());}
function calc(){var items=state.items.map(function(item){return {name:String(item.name||"").trim(),pack:String(item.pack||"").trim(),qty:n(item.qty),rate:n(item.rate),amount:n(item.qty)*n(item.rate)};});var subtotal=items.reduce(function(sum,item){return sum+item.amount;},0);var commissionPct=Math.min(100,n(state.commission));var commission=subtotal*commissionPct/100;var cartons=items.reduce(function(sum,item){return sum+item.qty;},0);var calculatedPayable=Math.max(0,subtotal-commission);var payable=state.netPayable==null||String(state.netPayable).trim()===""?calculatedPayable:n(state.netPayable);return {items:items,subtotal:subtotal,commissionPct:commissionPct,commission:commission,payable:payable,cartons:cartons};}
function amountWords(value){var total=Math.floor(n(value)+0.5);var ones=["Zero","One","Two","Three","Four","Five","Six","Seven","Eight","Nine","Ten","Eleven","Twelve","Thirteen","Fourteen","Fifteen","Sixteen","Seventeen","Eighteen","Nineteen"];var tens=["","","Twenty","Thirty","Forty","Fifty","Sixty","Seventy","Eighty","Ninety"];function word(num){if(num<20)return ones[num];if(num<100)return tens[Math.floor(num/10)]+(num%10?" "+ones[num%10]:"");if(num<1000)return ones[Math.floor(num/100)]+" Hundred"+(num%100?" "+word(num%100):"");if(num<100000)return word(Math.floor(num/1000))+" Thousand"+(num%1000?" "+word(num%1000):"");if(num<10000000)return word(Math.floor(num/100000))+" Lakh"+(num%100000?" "+word(num%100000):"");return word(Math.floor(num/10000000))+" Crore"+(num%10000000?" "+word(num%10000000):"");}return word(total)+" Taka Only";}
function showStatus(message){var el=$("#status");if(!el)return;el.textContent=message;clearTimeout(statusTimer);statusTimer=setTimeout(function(){el.textContent="Local draft ready";},2800);}
function saveCurrent(){try{localStorage.setItem(CURRENT_KEY,JSON.stringify(state));}catch(error){showStatus("Browser storage is unavailable");}}
function readHistory(){try{var value=JSON.parse(localStorage.getItem(HISTORY_KEY)||"[]");return Array.isArray(value)?value:[];}catch(error){return [];}}
function writeHistory(list){try{localStorage.setItem(HISTORY_KEY,JSON.stringify(list.slice(0,40)));return true;}catch(error){showStatus("Could not save draft on this device");return false;}}
function syncFields(){$$("[data-field]").forEach(function(input){input.value=state[input.dataset.field]==null?"":state[input.dataset.field];});}
function updateProductList(){var dl=$("#product-list");if(dl)dl.innerHTML=products.map(function(p){return '<option value="'+esc(p.name)+'">'+esc(p.code)+'</option>';}).join("");}

var productPickerInput=null,productPickerMatches=[],productPickerActiveIndex=0;
function positionProductPicker(input){
  var picker=$("#productPicker");
  if(!picker||!input)return;
  var rect=input.getBoundingClientRect(),vw=window.innerWidth,vh=window.innerHeight;
  var width=Math.min(Math.max(296,rect.width+90),vw-24),height=Math.min(360,vh-24);
  var left=Math.max(12,Math.min(rect.left,vw-width-12)),top=rect.bottom+8;
  if(vh-rect.bottom<190&&rect.top>height+20)top=rect.top-height-8;
  top=Math.max(12,Math.min(top,vh-height-12));
  picker.style.width=width+"px";picker.style.height=height+"px";picker.style.left=left+"px";picker.style.top=top+"px";
}
function hideProductPicker(){
  var picker=$("#productPicker");if(picker)picker.hidden=true;
  if(productPickerInput)productPickerInput.setAttribute("aria-expanded","false");
  productPickerInput=null;productPickerMatches=[];productPickerActiveIndex=0;
}
function renderProductPicker(input,query){
  var picker=$("#productPicker"),list=$("#productPickerList"),count=$("#productPickerCount");
  if(!picker||!list||!input)return;
  productPickerInput=input;
  var q=String(query||"").trim().toLowerCase();
  productPickerMatches=products.filter(function(product){
    return !q||product.name.toLowerCase().includes(q)||String(product.code).toLowerCase().includes(q)||(product.packs||[]).some(function(pack){return pack.toLowerCase().includes(q);});
  }).slice(0,10);
  productPickerActiveIndex=0;list.replaceChildren();
  productPickerMatches.forEach(function(product,index){
    var option=document.createElement("button");
    option.type="button";option.className="product-picker-option"+(index===0?" is-active":"");
    option.setAttribute("role","option");option.setAttribute("aria-selected",index===0?"true":"false");
    option.setAttribute("aria-label",product.name+", code "+product.code);
    option.innerHTML='<span class="product-picker-code">'+esc(product.code)+'</span><span class="product-picker-copy"><strong>'+esc(product.name)+'</strong><small>'+product.packs.length+' pack'+(product.packs.length===1?"":"s")+' · '+esc(product.packs.slice(0,2).join(" · "))+'</small></span><span class="product-picker-arrow" aria-hidden="true">↗</span>';
    option.addEventListener("pointerdown",function(event){event.preventDefault();chooseProductFromPicker(product,input);});
    list.append(option);
  });
  if(count)count.textContent=productPickerMatches.length+" PRODUCT"+(productPickerMatches.length===1?"":"S");
  picker.hidden=productPickerMatches.length===0;input.setAttribute("aria-expanded",picker.hidden?"false":"true");
  if(!picker.hidden)positionProductPicker(input);
}
function chooseProductFromPicker(product,input){
  var field=input||productPickerInput;if(!field)return;
  var tr=field.closest("tr[data-row]");if(!tr)return;
  var index=Number(tr.dataset.row),item=state.items[index];if(!item)return;
  item.name=product.name;
  if(!item.pack||!(product.packs||[]).includes(item.pack))item.pack=(product.packs||[])[0]||"";
  field.value=product.name;field.classList.remove("product-picked");void field.offsetWidth;field.classList.add("product-picked");
  var packList=$("#pack-list-"+index),packInput=tr.querySelector('[data-item="pack"]');
  if(packList)packList.innerHTML=(product.packs||[]).map(function(pack){return '<option value="'+esc(pack)+'"></option>';}).join("");
  if(packInput)packInput.value=item.pack;
  hideProductPicker();renderSummary();renderPreview();saveCurrent();
}
function moveProductPickerSelection(step){
  if(!productPickerMatches.length)return;
  productPickerActiveIndex=(productPickerActiveIndex+step+productPickerMatches.length)%productPickerMatches.length;
  var options=$("#productPickerList .product-picker-option");
  options.forEach(function(option,index){option.classList.toggle("is-active",index===productPickerActiveIndex);option.setAttribute("aria-selected",index===productPickerActiveIndex?"true":"false");});
  var active=options[productPickerActiveIndex];if(active)active.scrollIntoView({block:"nearest"});
}
function renderItems(){state.items=state.items.slice(0,ROW_LIMIT);if(!state.items.length)state.items.push(blankItem());var body=$("#itemsBody");body.innerHTML=state.items.map(function(item,index){var amount=n(item.qty)*n(item.rate);var product=products.find(function(p){return p.name===item.name;});var options=(product?product.packs:[]).map(function(pack){return '<option value="'+esc(pack)+'"></option>';}).join("");return '<tr data-row="'+index+'"><td>'+(index+1)+'</td><td><input data-item="name" type="text" data-product-picker="true" role="combobox" aria-haspopup="listbox" aria-expanded="false" aria-controls="productPickerList" autocomplete="off" value="'+esc(item.name)+'" placeholder="Product name" aria-label="Product '+(index+1)+' name"><datalist id="pack-list-'+index+'">'+options+'</datalist></td><td><input data-item="pack" type="text" list="pack-list-'+index+'" autocomplete="off" value="'+esc(item.pack)+'" placeholder="Pack format" aria-label="Product '+(index+1)+' pack size"></td><td><input data-item="qty" type="number" min="0" step="1" inputmode="numeric" value="'+esc(item.qty)+'" placeholder="0" aria-label="Product '+(index+1)+' cartons"></td><td><input data-item="rate" type="number" min="0" step="0.01" inputmode="decimal" value="'+esc(item.rate)+'" placeholder="0.00" aria-label="Product '+(index+1)+' rate per carton"></td><td class="amount-cell" data-amount="'+index+'">'+currency(amount)+'</td><td><button type="button" class="remove-row" data-remove="'+index+'" aria-label="Remove product '+(index+1)+'" '+(state.items.length<=1?"disabled":"")+'>×</button></td></tr>';}).join("");$("#addBtn").disabled=state.items.length>=ROW_LIMIT;renderSummary();renderPreview();}
function renderSummary(){var totals=calc();$("#cartonsTotal").textContent=totals.cartons.toLocaleString("en-BD",{maximumFractionDigits:2});$("#subtotalMetric").textContent=currency(totals.subtotal);var payableInput=$("#payableMetric");if(payableInput&&document.activeElement!==payableInput)payableInput.value=totals.payable.toFixed(2);state.items.forEach(function(item,index){var out=$('[data-amount="'+index+'"]');if(out)out.textContent=currency(n(item.qty)*n(item.rate));});}
function paperField(label,value){return '<div class="paper-field"><small>'+esc(label)+'</small><strong>'+esc(value||"—")+'</strong></div>';}
function renderPreview(){
var totals=calc(),items=totals.items;
function td(value,cls,span){return '<td'+(span?' colspan="'+span+'"':'')+(cls?' class="'+cls+'"':'')+'>'+esc(value==null?'':value)+'</td>';}
function amount(value){return currency(value);}
function itemCells(item,serial,withSerial){item=item||blankItem();var live=hasItem(item),qty=live?n(item.qty):'',rate=live?n(item.rate):'',sum=live?n(item.qty)*n(item.rate):'';return td(withSerial?serial:'','sheet-sl')+td(live?item.name:'','sheet-product')+td(live?item.pack:'','sheet-pack')+td(qty,'sheet-num')+td(live?amount(rate):'','sheet-num')+td(live?amount(sum):'','sheet-num sheet-amount');}
var rows='';
var previewRowCount=Math.max(4,Math.ceil(items.length/2));
rows+='<tr class="sheet-title"><td colspan="12">BNC AgroCare</td></tr>';
rows+='<tr class="sheet-subtitle"><td colspan="12">Registered Office: Kajolgouri, Khorna, Shajahanpur, Bogura.</td></tr>';
rows+='<tr class="sheet-subtitle"><td colspan="12">Mobile: 01718-306103, 01724-358341</td></tr>';
rows+='<tr class="sheet-ref">'+td('Ref:','',2)+td(state.ref,'',10)+'</tr>';
rows+='<tr class="sheet-invoice">'+td('No','sheet-label')+td(state.invoiceNo,'sheet-value')+'<td colspan="6" class="sheet-invoice-title">Invoice</td><td colspan="4" class="sheet-date">Invoice Date: '+esc(state.date||'')+'</td></tr>';
rows+='<tr class="sheet-buyer"><td colspan="2">Traders / Dealer:</td><td colspan="4">'+esc(state.trader)+'</td><td colspan="2">Representative:</td><td colspan="4">Name: Md Rezaul Karim</td></tr>';
rows+='<tr class="sheet-buyer"><td colspan="2">Buyer Name:</td><td colspan="4">'+esc(state.buyer)+'</td><td colspan="2"></td><td colspan="4">Officer, BNC AgroCare · Area Manager</td></tr>';
rows+='<tr class="sheet-buyer sheet-buyer-address"><td colspan="2">Buyer Address:</td><td colspan="4">'+esc(state.address)+'</td><td colspan="2"></td><td colspan="4">Mobile: 01718-306103</td></tr>';
rows+='<tr class="sheet-buyer"><td colspan="2">Mobile:</td><td colspan="4">'+esc(state.mobile)+'</td><td colspan="6"></td></tr>';
rows+='<tr class="sheet-gap"><td colspan="12"></td></tr>';
rows+='<tr class="sheet-columns">'+['SL','Product Name','Pack Size','Cartons','Rate / Carton','Amount (Tk.)','SL','Product Name','Pack Size','Cartons','Rate / Carton','Amount (Tk.)'].map(function(v){return td(v,'sheet-colhead');}).join('')+'</tr>';
for(var i=0;i<previewRowCount;i++){var left=items[i]||blankItem(),right=items[i+previewRowCount]||blankItem();rows+='<tr class="sheet-item">'+itemCells(left,String(i+1).padStart(2,'0'),true)+itemCells(right,String(i+previewRowCount+1).padStart(2,'0'),false)+'</tr>';}

rows+='<tr class="sheet-summary">'+td('')+'<td colspan="2">Total Cartons</td>'+td(totals.cartons.toLocaleString("en-BD",{maximumFractionDigits:2}),'sheet-num')+td('')+td('')+td('')+td('')+'<td colspan="3">Total Amount (Tk.)</td>'+td(amount(totals.subtotal),'sheet-num sheet-amount')+'</tr>';
rows+='<tr class="sheet-summary"><td></td><td colspan="10">Commission (%)</td>'+td(totals.commissionPct.toLocaleString("en-BD",{maximumFractionDigits:2})+'%','sheet-num sheet-amount')+'</tr>';
rows+='<tr class="sheet-summary sheet-total"><td></td><td colspan="10">Net Payable</td><td id="netPayablePreview" class="sheet-num sheet-amount">'+esc(amount(totals.payable))+'</td></tr>';
rows+='<tr class="sheet-words"><td></td><td colspan="2">Total Amount (in words):</td><td id="netPayableWordsPreview" colspan="8">'+esc(amountWords(totals.payable))+'</td><td></td></tr>';
rows+='<tr class="sheet-spacer"><td colspan="12"></td></tr>';
rows+='<tr class="sheet-disclaimer"><td colspan="12">\u0987\u09a8\u09ad\u09df\u09c7\u099c \u0995\u09c3\u09a4 \u09aa\u09a8\u09cd\u09af \u09ab\u09bf\u09b0\u09ce \u09a8\u09c7\u0993\u09df\u09be \u09b9\u09df \u09a8\u09be /</td></tr>';
rows+='<tr class="sheet-signline"><td colspan="6">\u2026\u2026\u2026\u2026\u2026\u2026\u2026\u2026\u2026\u2026\u2026\u2026\u2026\u2026\u2026\u2026\u2026\u2026\u2026\u2026\u2026\u2026</td><td colspan="6">........................................................</td></tr>';
rows+='<tr class="sheet-signature"><td colspan="6">Customer Signature</td><td colspan="6">Authorized Signature</td></tr>';

var widths=[2.13,10.25,9.25,3.38,6.5,7.88,2.13,10.25,9.88,3.13,8.38,9.88],sum=widths.reduce(function(a,b){return a+b;},0);
$("#paper").innerHTML='<table class="invoice-sheet" aria-label="BNC AgroCare original invoice sheet"><colgroup>'+widths.map(function(w){return '<col style="width:'+(w/sum*100)+'%;">';}).join('')+'</colgroup><tbody>'+rows+'</tbody></table>';
$("#previewState").textContent="ORIGINAL LAYOUT";
}
function updatePreview(){renderSummary();renderPreview();saveCurrent();}
function syncNetPayablePreview(){
  var totals=calc();
  var amountCell=$("#paper .sheet-total .sheet-amount");
  var wordsCell=$('#paper .sheet-words td[colspan="8"]');
  if(amountCell)amountCell.textContent=currency(totals.payable);
  if(wordsCell)wordsCell.textContent=amountWords(totals.payable);
}
// Keep payable preview updates delegated so input continues working if editor markup is replaced.\nfunction handleNetPayableInput(event){
  var input=event.target;
  if(!input||input.id!=="payableMetric")return;
  var raw=String(input.value==null?"":input.value).trim();
  state.netPayable=raw===""?null:String(Math.max(0,n(raw)));
  var totals=calc();
  var amountCell=document.getElementById("netPayablePreview");
  var wordsCell=document.getElementById("netPayableWordsPreview");
  if(amountCell)amountCell.textContent=currency(totals.payable);
  if(wordsCell)wordsCell.textContent=amountWords(totals.payable);
  saveCurrent();
}
function renderHistory(){var host=$("#history");var list=readHistory();if(!list.length){host.innerHTML='<div class="history-empty">No saved invoices yet. Use “Save draft” to keep an invoice on this device.</div>';return;}host.innerHTML=list.map(function(entry){return '<div class="history-row"><button type="button" class="history-info" data-load="'+esc(entry.id)+'"><strong>'+esc(entry.invoiceNo||"Untitled invoice")+' · '+esc(entry.buyer||"No buyer entered")+'</strong><small>'+esc(entry.date||"No date")+' · '+esc(entry.savedAt||"")+'</small></button><span class="history-total">'+currency(entry.payable)+'</span><button type="button" class="history-delete" data-delete="'+esc(entry.id)+'" aria-label="Delete saved invoice '+esc(entry.invoiceNo||"")+'">×</button></div>';}).join("");}
function snapshot(){return JSON.parse(JSON.stringify(state));}
function saveDraft(){var list=readHistory();var id=state._id||("bnc-"+Date.now()+"-"+Math.random().toString(36).slice(2,7));state._id=id;var totals=calc();var entry={id:id,invoiceNo:state.invoiceNo,buyer:state.buyer,date:state.date,savedAt:new Date().toLocaleString(),payable:totals.payable,data:snapshot()};list=[entry].concat(list.filter(function(old){return old.id!==id;}));if(writeHistory(list)){saveCurrent();renderHistory();showStatus("Draft saved on this device");}}
function loadDraft(id){var entry=readHistory().find(function(item){return item.id===id;});if(!entry||!entry.data)return;state=entry.data;normalizeState();syncFields();renderItems();renderSummary();renderPreview();saveCurrent();showStatus("Draft loaded");}
function normalizeState(){state.items=Array.isArray(state.items)?state.items.slice(0,ROW_LIMIT):[];if(!state.items.length)state.items=[blankItem()];state.items=state.items.map(function(item){return {name:String(item.name||""),pack:String(item.pack||""),qty:item.qty==null?"":String(item.qty),rate:item.rate==null?"":String(item.rate)};});state.commission=String(Math.min(100,n(state.commission)));state.netPayable=state.netPayable==null||String(state.netPayable).trim()===""?null:String(Math.max(0,n(state.netPayable)));if(!state.date)state.date=today();["ref","invoiceNo","trader","buyer","address","mobile"].forEach(function(key){state[key]=String(state[key]||"");});}
function newInvoice(){var raw=String(state.invoiceNo||"0000");var match=raw.match(/^(.*?)(\d+)$/);var next=match?match[1]+String(Number(match[2])+1).padStart(match[2].length,"0"):"0001";if(!window.confirm("Start a new invoice? Save your current work first if you need to keep it."))return;state=freshState(next);syncFields();renderItems();renderSummary();renderPreview();saveCurrent();showStatus("New invoice ready");}
function downloadBlob(blob,name){var url=URL.createObjectURL(blob);var a=document.createElement("a");a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(url);},1200);}
function csvCell(value){var v=String(value==null?"":value);return '"'+v.replace(/"/g,'""')+'"';}
function downloadCSV(){var totals=calc();var rows=[["BNC AgroCare Invoice"],["Invoice number",state.invoiceNo],["Reference",state.ref],["Date",state.date],["Traders / Dealer",state.trader],["Buyer",state.buyer],["Address",state.address],["Mobile",state.mobile],[],["SL","Product name","Pack size","Cartons","Rate per carton","Amount (Tk.)"]];totals.items.filter(hasItem).forEach(function(item,index){rows.push([index+1,item.name,item.pack,item.qty,item.rate,item.amount.toFixed(2)]);});rows.push([],["","","","","Subtotal",totals.subtotal.toFixed(2)],["","","","","Commission ("+totals.commissionPct+"%)",totals.commission.toFixed(2)],["","","","","Net payable",totals.payable.toFixed(2)],["Amount in words",amountWords(totals.payable)]);var csv="\ufeff"+rows.map(function(row){return row.map(csvCell).join(",");}).join("\r\n");downloadBlob(new Blob([csv],{type:"text/csv;charset=utf-8;"}),fileSafe(state.invoiceNo)+".csv");showStatus("CSV downloaded");}
async function downloadXLSX(){
var button=$("#xlsxBtn");if(!window.ExcelJS){showStatus("XLSX library unavailable; use CSV or print");return;}
button.disabled=true;button.textContent="Preparing XLSX…";
try{
var totals=calc(),items=totals.items,wb=new ExcelJS.Workbook();
wb.creator="BNC AgroCare";wb.subject="Sales invoice";wb.title="BNC AgroCare Invoice "+state.invoiceNo;wb.created=new Date();
var ws=wb.addWorksheet("Invoice",{pageSetup:{paperSize:9,orientation:"portrait",fitToPage:true,fitToWidth:1,fitToHeight:0,margins:{left:.35,right:.35,top:.5,bottom:.5,header:.2,footer:.2}}});
ws.columns=[2.13,10.25,9.25,3.38,6.5,7.88,2.13,10.25,9.88,3.13,8.38,9.88].map(function(width){return {width:width};});
function set(addr,value){ws.getCell(addr).value=value;}function merge(ref,value){ws.mergeCells(ref);set(ref.split(':')[0],value);}
merge("A1:L1","BNC AgroCare");merge("A2:L2","Registered Office: Kajolgouri, Khorna, Shajahanpur, Bogura.");merge("A3:L3","Mobile: 01718-306103, 01724-358341");merge("A4:B4","Ref:");merge("C4:L4",state.ref);
set("A5","Invoice No.:");set("B5",state.invoiceNo);merge("C5:H5","INVOICE");merge("I5:L5","Invoice Date: "+(state.date||""));
merge("A6:B6","Traders / Dealer:");merge("C6:F6",state.trader);merge("G6:H6","Representative:");merge("I6:L6","Name: Md Rezaul Karim");
merge("A7:B7","Buyer Name:");merge("C7:F7",state.buyer);merge("G7:H7","");merge("I7:L7","Officer, BNC AgroCare · Area Manager");
merge("A8:B8","Buyer Address:");merge("C8:F8",state.address);merge("G8:H8","");merge("I8:L8","Mobile: 01718-306103");merge("A9:B9","Buyer Mobile:");merge("C9:F9",state.mobile);merge("G9:L9","");
var count=Math.max(4,Math.ceil(items.length/2)),head=11,first=12,last=first+count-1;
["SL","Product Name","Pack Size","Cartons","Rate / Carton","Amount (Tk.)","SL","Product Name","Pack Size","Cartons","Rate / Carton","Amount (Tk.)"].forEach(function(v,i){set(ws.getRow(head).getCell(i+1).address,v);});
for(var i=0;i<count;i++){var l=items[i]||blankItem(),r=items[i+count]||blankItem(),row=first+i,lv=hasItem(l),rv=hasItem(r);
[String(i+1).padStart(2,"0"),lv?l.name:"",lv?l.pack:"",lv?n(l.qty):"",lv?n(l.rate):"",null,String(i+count+1).padStart(2,"0"),rv?r.name:"",rv?r.pack:"",rv?n(r.qty):"",rv?n(r.rate):"",null].forEach(function(v,j){set(ws.getRow(row).getCell(j+1).address,v);});
set("F"+row,{formula:'IF(B'+row+'="","",D'+row+'*E'+row+')',result:lv?n(l.qty)*n(l.rate):""});set("L"+row,{formula:'IF(H'+row+'="","",J'+row+'*K'+row+')',result:rv?n(r.qty)*n(r.rate):""});ws.getRow(row).height=18;}
var tr=last+1,cr=tr+1,net=cr+1,words=net+1,disc=words+2,sign=disc+1,sig=sign+1,contact=sig;

merge("B"+tr+":C"+tr,"Total Cartons");set("D"+tr,{formula:"SUM(D"+first+":D"+last+")+SUM(J"+first+":J"+last+")",result:totals.cartons});merge("I"+tr+":K"+tr,"Total Amount (Tk.)");set("L"+tr,{formula:"SUM(F"+first+":F"+last+")+SUM(L"+first+":L"+last+")",result:totals.subtotal});
merge("B"+cr+":K"+cr,"Commission (%)");set("L"+cr,totals.commissionPct);merge("B"+net+":K"+net,"Net Payable");set("L"+net,state.netPayable==null?{formula:"L"+tr+"*(1-L"+cr+"/100)",result:totals.payable}:totals.payable);
merge("B"+words+":C"+words,"Amount in words:");merge("D"+words+":K"+words,amountWords(totals.payable));merge("A"+disc+":L"+disc,"\u0987\u09a8\u09ad\u09df\u09c7\u099c \u0995\u09c3\u09a4 \u09aa\u09a8\u09cd\u09af \u09ab\u09bf\u09b0\u09ce \u09a8\u09c7\u0993\u09df\u09be \u09b9\u09df \u09a8\u09be /");
merge("A"+sign+":F"+sign,"........................................................");merge("G"+sign+":L"+sign,"........................................................");merge("A"+sig+":F"+sig,"Buyer Signature");merge("G"+sig+":L"+sig,"Authorized Signature");
for(var rr=1;rr<=contact;rr++){ws.getRow(rr).eachCell({includeEmpty:true},function(cell){cell.font=Object.assign({name:"Arial",size:9,color:{argb:"FF111111"}},cell.font||{});cell.alignment=Object.assign({vertical:"middle",horizontal:"left",wrapText:true},cell.alignment||{});});}
ws.getRow(1).height=24;ws.getRow(2).height=16;ws.getRow(3).height=14;ws.getRow(4).height=18;ws.getRow(5).height=20;ws.getCell("A1").font={name:"Arial",size:15,bold:true};ws.getCell("A1").alignment={vertical:"middle",horizontal:"left"};
["A2","A3","A"+contact].forEach(function(a){ws.getCell(a).font={name:"Arial",size:8};});ws.getCell("C5").font={name:"Arial",size:12,bold:true};ws.getCell("C5").alignment={vertical:"middle",horizontal:"center"};ws.getCell("I5").font={name:"Arial",size:9,bold:true};
function box(cell){cell.border={top:{style:"thin",color:{argb:"FF777777"}},bottom:{style:"thin",color:{argb:"FF777777"}},left:{style:"thin",color:{argb:"FF777777"}},right:{style:"thin",color:{argb:"FF777777"}}};}
ws.getRow(head).eachCell({includeEmpty:true},function(cell){cell.font={name:"Arial",size:8,bold:true};cell.alignment={vertical:"middle",horizontal:"center",wrapText:true};box(cell);});
for(var row=first;row<=last;row++){ws.getRow(row).eachCell({includeEmpty:true},function(cell,col){box(cell);cell.font={name:"Arial",size:8};cell.alignment={vertical:"middle",horizontal:([4,5,6,10,11,12].includes(col)?"right":"left"),wrapText:true};if([6,12].includes(col))cell.numFmt='"৳"#,##0.00';});}
[tr,cr,net].forEach(function(row){ws.getRow(row).eachCell({includeEmpty:true},function(cell){box(cell);cell.font={name:"Arial",size:9};cell.alignment={vertical:"middle",horizontal:"left",wrapText:true};});});
ws.getCell("D"+tr).numFmt="0.##";ws.getCell("L"+tr).numFmt='"৳"#,##0.00';ws.getCell("L"+cr).numFmt='0.##"%"';ws.getCell("L"+net).numFmt='"৳"#,##0.00';ws.getCell("B"+net).font={name:"Arial",size:9,bold:true};ws.getCell("L"+net).font={name:"Arial",size:9,bold:true};
["A"+disc,"A"+contact].forEach(function(a){ws.getCell(a).font={name:"Arial",size:8};});["A"+sign,"G"+sign].forEach(function(a){ws.getCell(a).font={name:"Arial",size:8};});["A"+sig,"G"+sig].forEach(function(a){ws.getCell(a).font={name:"Arial",size:8,bold:true};});
ws.getCell("A"+disc).alignment={vertical:"middle",horizontal:"center",wrapText:true};ws.getCell("G"+sign).alignment={vertical:"middle",horizontal:"right",wrapText:true};ws.getCell("G"+sig).alignment={vertical:"middle",horizontal:"right",wrapText:true};
var buffer=await wb.xlsx.writeBuffer();downloadBlob(new Blob([buffer],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"}),fileSafe(state.invoiceNo)+".xlsx");showStatus("XLSX downloaded");
}catch(error){console.error(error);showStatus("XLSX export failed; use CSV or print");}
finally{button.disabled=false;button.textContent="Download XLSX";}
}
function onItemChange(event){var target=event.target;if(!target||!target.dataset||!target.dataset.item)return;var tr=target.closest("tr[data-row]");if(!tr)return;var index=Number(tr.dataset.row);if(!state.items[index])return;var key=target.dataset.item;state.items[index][key]=target.value;if(key==="qty"||key==="rate")state.items[index][key]=target.value===""?"":String(Math.max(0,n(target.value)));if(key==="name"){var product=products.find(function(p){return p.name===target.value;});var item=state.items[index],dl=$("#pack-list-"+index);if(dl)dl.innerHTML=(product?product.packs:[]).map(function(pack){return '<option value="'+esc(pack)+'"></option>';}).join("");if(product&&(!item.pack||item.pack==="")&&product.packs.length)item.pack=product.packs[0];var packInput=$('[data-item="pack"]',tr);if(packInput&&item.pack)packInput.value=item.pack;}renderSummary();renderPreview();saveCurrent();}
function handleFieldChange(event){var input=event.target;if(!input||!input.dataset||!input.dataset.field)return;var key=input.dataset.field;state[key]=key==="commission"?String(Math.min(100,n(input.value))):input.value;renderSummary();renderPreview();saveCurrent();}
function wire(){updateProductList();syncFields();renderItems();renderHistory();$("[data-field]").forEach(function(input){input.addEventListener("input",handleFieldChange);input.addEventListener("change",handleFieldChange);});document.addEventListener("input",handleNetPayableInput,true);document.addEventListener("change",handleNetPayableInput,true);document.addEventListener("keyup",handleNetPayableInput,true);$("#itemsBody").addEventListener("focusin",function(event){var input=event.target.closest("[data-product-picker]");if(input)renderProductPicker(input,input.value);});
$("#itemsBody").addEventListener("click",function(event){var input=event.target.closest("[data-product-picker]");if(input)renderProductPicker(input,input.value);});
$("#itemsBody").addEventListener("keydown",function(event){
  var input=event.target.closest("[data-product-picker]");if(!input)return;
  if(event.key==="ArrowDown"){event.preventDefault();if($("#productPicker").hidden)renderProductPicker(input,input.value);else moveProductPickerSelection(1);}
  else if(event.key==="ArrowUp"){event.preventDefault();if($("#productPicker").hidden)renderProductPicker(input,input.value);else moveProductPickerSelection(-1);}
  else if(event.key==="Enter"&&!$("#productPicker").hidden&&productPickerMatches.length){event.preventDefault();chooseProductFromPicker(productPickerMatches[productPickerActiveIndex]||productPickerMatches[0],input);}
  else if(event.key==="Escape")hideProductPicker();
});
$("#itemsBody").addEventListener("input",onItemChange);$("#itemsBody").addEventListener("change",onItemChange);
$("#itemsBody").addEventListener("input",function(event){var input=event.target.closest("[data-product-picker]");if(input)renderProductPicker(input,input.value);});
document.addEventListener("pointerdown",function(event){if(event.target.closest("#productPicker")||event.target.closest("[data-product-picker]"))return;hideProductPicker();});
window.addEventListener("resize",function(){if(productPickerInput&&!$("#productPicker").hidden)positionProductPicker(productPickerInput);});
window.addEventListener("scroll",function(){if(productPickerInput&&!$("#productPicker").hidden)positionProductPicker(productPickerInput);},true);$("#itemsBody").addEventListener("click",function(event){var remove=event.target.closest("[data-remove]");if(!remove)return;var index=Number(remove.dataset.remove);if(state.items.length<=1)return;state.items.splice(index,1);renderItems();updatePreview();showStatus("Line removed");});$("#addBtn").addEventListener("click",function(){if(state.items.length>=ROW_LIMIT){showStatus("Maximum of "+ROW_LIMIT+" product lines reached");return;}state.items.push(blankItem());renderItems();updatePreview();var input=$('[data-row="'+(state.items.length-1)+'"] [data-item="name"]');if(input)input.focus();showStatus("Product line added");});$("#saveBtn").addEventListener("click",saveDraft);$("#newBtn").addEventListener("click",newInvoice);$("#xlsxBtn").addEventListener("click",downloadXLSX);$("#csvBtn").addEventListener("click",downloadCSV);$("#printBtn").addEventListener("click",function(){renderPreview();window.print();});$("#history").addEventListener("click",function(event){var del=event.target.closest("[data-delete]");if(del){var id=del.dataset.delete;if(!window.confirm("Delete this saved invoice from this device?"))return;writeHistory(readHistory().filter(function(item){return item.id!==id;}));renderHistory();showStatus("Saved invoice deleted");return;}var load=event.target.closest("[data-load]");if(load)loadDraft(load.dataset.load);});window.addEventListener("beforeinstallprompt",function(event){event.preventDefault();deferredInstallPrompt=event;$("#installBtn").hidden=false;});$("#installBtn").addEventListener("click",async function(){if(!deferredInstallPrompt)return;deferredInstallPrompt.prompt();await deferredInstallPrompt.userChoice;deferredInstallPrompt=null;$("#installBtn").hidden=true;});window.addEventListener("afterprint",function(){showStatus("Print dialog closed");});if("serviceWorker" in navigator)navigator.serviceWorker.register("./sw.js?v=14").catch(function(){});}
function boot(){try{var stored=JSON.parse(localStorage.getItem(CURRENT_KEY)||"null");if(stored&&typeof stored==="object"){state=stored;normalizeState();}}catch(error){state=freshState();}var params=new URLSearchParams(window.location.search),queryProduct=params.get("product"),queryPack=params.get("pack");if(queryProduct&&!(state.items||[]).some(hasItem)){state.items[0]=Object.assign(blankItem(),{name:queryProduct,pack:queryPack||""});if(!state.items[0].pack){var match=products.find(function(p){return p.name===queryProduct;});if(match&&match.packs.length)state.items[0].pack=match.packs[0];}}normalizeState();wire();if(params.has("product"))window.history.replaceState(null,"",window.location.pathname);showStatus("Local draft ready");}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",boot,{once:true});else boot();
})();