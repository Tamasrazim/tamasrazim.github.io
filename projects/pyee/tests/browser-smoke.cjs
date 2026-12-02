"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");
const root=path.resolve(__dirname,"..");
const elementIds=[
"gameCanvas","statusText","statusIndicator","levelNumber","levelName","difficultyLabel","shotsLeft","scoreValue","bestValue",
"roomRecord","levelTrack","shotReadout","fireButton","nextButton","retryButton","pauseButton","soundButton","angleInput","powerInput",
"angleOutput","powerOutput","gameOverlay","overlayPrimary","overlaySecondary","overlayTertiary","overlayKicker","overlayTitle","overlayText"
];
const elements=new Map();
class ElementMock{
 constructor(id){this.id=id;this.value=id==="angleInput"?"26":id==="powerInput"?"100":"";this.textContent="";this.disabled=false;this.hidden=false;this.attributes={};this.handlers={};this.className="";}
 addEventListener(type,fn){(this.handlers[type]??=[]).push(fn);}
 dispatch(type,event={}){if(this.disabled||this.hidden)return;for(const fn of this.handlers[type]||[])fn({preventDefault(){},...event});}
 click(){this.dispatch("click");}
 setAttribute(name,value){this.attributes[name]=String(value);}
 focus(){document.activeElement=this;}
 querySelectorAll(selector){
  if(selector==='button:not([hidden]),a[href]')return [elements.get("overlayPrimary"),elements.get("overlaySecondary"),elements.get("overlayTertiary")].filter(e=>e&&!e.hidden&&!e.disabled);
  return [];
 }
 getBoundingClientRect(){return{left:0,top:0,width:1100,height:620};}
 setPointerCapture(){}
 getContext(){return context2d;}
}
const gradient={addColorStop(){}};
const context2d=new Proxy({},{
 get(target,key){if(key==="createLinearGradient"||key==="createRadialGradient")return()=>gradient;if(key in target)return target[key];return()=>{};},
 set(target,key,value){target[key]=value;return true;}
});
for(const id of elementIds)elements.set(id,new ElementMock(id));
const canvas=elements.get("gameCanvas");
canvas.width=1100;canvas.height=620;
const document={
 hidden:false,activeElement:null,
 getElementById(id){if(!elements.has(id))elements.set(id,new ElementMock(id));return elements.get(id);},
 addEventListener(type,fn){(this.handlers??={})[type]=fn;},
 handlers:{}
};
const storage=new Map();
const localStorage={getItem(key){return storage.has(key)?storage.get(key):null;},setItem(key,value){storage.set(key,String(value));},removeItem(key){storage.delete(key);}};
const frames=[];
const sandbox={document,localStorage,requestAnimationFrame(fn){frames.push(fn);return frames.length;},console,setTimeout(){return 1;},clearTimeout(){}};
sandbox.window=sandbox;
sandbox.matchMedia=()=>({matches:false});
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(path.join(root,"core.js"),"utf8"),sandbox,{filename:"core.js"});
vm.runInContext(fs.readFileSync(path.join(root,"levels.js"),"utf8"),sandbox,{filename:"levels.js"});
vm.runInContext(fs.readFileSync(path.join(root,"game.js"),"utf8"),sandbox,{filename:"game.js"});
const get=id=>elements.get(id);
assert.equal(get("gameOverlay").hidden,false,"first launch opens the campaign menu");
assert.equal(get("overlayTitle").textContent,"PYEE!","menu title renders");
assert.equal(get("overlayPrimary").textContent,"START CAMPAIGN","fresh save offers a new campaign");
get("overlaySecondary").click();
assert.equal(get("overlayTitle").textContent,"HOW TO PLAY","help opens from the first-run menu");
get("overlayPrimary").click();
assert.equal(get("overlayTitle").textContent,"PYEE!","help returns to the menu");
get("overlayPrimary").click();
assert.equal(get("gameOverlay").hidden,true,"starting a campaign closes the menu");
assert.equal(get("pauseButton").hidden,false,"pause control appears during gameplay");
get("angleInput").value="41";
get("angleInput").dispatch("input");
assert.equal(get("angleOutput").textContent,"41°","angle slider updates the visible value");
get("fireButton").click();
assert.equal(get("shotReadout").textContent,"3 SHOTS IN THE TANK","launch consumes exactly one of four attempts");
get("pauseButton").click();
assert.equal(get("overlayTitle").textContent,"PAUSED","pause opens the pause menu");
assert.equal(get("gameOverlay").hidden,false,"paused overlay is visible");
get("overlayPrimary").click();
assert.equal(get("gameOverlay").hidden,true,"resume closes the overlay");
get("soundButton").click();
assert.equal(get("soundButton").textContent,"SOUND OFF","sound preference toggles");
const save=JSON.parse(storage.get("pyee-save-v1"));
assert.equal(save.schema,1,"save data carries a schema version");
assert.equal(save.sound,false,"sound preference is persisted locally");
assert.equal(frames.length,1,"the game schedules one render loop");
const corrupt={...save,unlocked:2,resumeRoom:8,score:"Infinity"};
const normal=sandbox.PYEE_CORE.normalizeSave(corrupt);
assert.equal(normal.resumeRoom,2,"malformed checkpoint cannot bypass unlocked rooms");
assert.equal(normal.score,0,"malformed non-finite score is rejected");
assert.equal(normal.completed,false,"malformed progress cannot mark campaign complete");
console.log("PYEE browser smoke test passed: menu, help, start, aim controls, launch, pause/resume and local save.");
