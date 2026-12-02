(()=>{
"use strict";
const canvas=document.getElementById("gameCanvas"),ctx=canvas.getContext("2d",{alpha:false}),$=id=>document.getElementById(id);
if(!ctx){$("statusText").textContent="Canvas rendering is not available.";return;}
const W=1100,H=620,FLOOR=530,G=700,MAX=4,O={x:150,y:427},aIn=$("angleInput"),pIn=$("powerInput");
const rooms=window.PYEE_LEVELS,CORE=window.PYEE_CORE;
if(!Array.isArray(rooms)||rooms.length!==10||!CORE){$("statusText").textContent="PYEE could not load its game data. Refresh to try again.";return;}
const SAVE_KEY="pyee-save-v1";
function finite(value,fallback=0){const number=Number(value);return Number.isFinite(number)?number:fallback;}
function safeScore(value){return Math.max(0,Math.min(Number.MAX_SAFE_INTEGER,Math.floor(finite(value))));}
function readSave(){
try{
const value=JSON.parse(localStorage.getItem(SAVE_KEY)||"null");
if(!value||value.schema!==1)return null;
const unlocked=CORE.clamp(Math.floor(finite(value.unlocked)),0,9);
return{unlocked,resumeRoom:CORE.clamp(Math.floor(finite(value.resumeRoom)),0,unlocked),completed:value.completed===true&&unlocked===9,score:safeScore(value.score),best:safeScore(value.best),bestByRoom:Array.from({length:10},(_,i)=>safeScore(value.bestByRoom?.[i])),stars:Array.from({length:10},(_,i)=>CORE.clamp(Math.floor(finite(value.stars?.[i])),0,3)),sound:value.sound!==false};
}catch(_){return null;}
}

const stored=readSave();
const s={room:stored?stored.resumeRoom:0,shots:0,score:stored?stored.score:0,best:stored?stored.best:0,bestByRoom:stored?stored.bestByRoom:Array(10).fill(0),stars:stored?stored.stars:Array(10).fill(0),unlocked:stored?stored.unlocked:0,resumeRoom:stored?stored.resumeRoom:0,completed:stored?stored.completed:false,time:0,drops:[],sprays:[],spray:0,clock:0,aim:false,pointer:null,drag:0,angle:26,power:100,shotAngle:26,shotSpeed:0,shotTime:0,active:false,won:false,over:false,done:false,screen:"menu",sound:stored?stored.sound:true,last:0};
const clamp=CORE.clamp,rand=(l,h)=>l+Math.random()*(h-l),room=()=>rooms[s.room],speed=()=>CORE.constants.baseSpeed+s.power*CORE.constants.powerSpeed,reducedMotion=!!(window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches);
const source=()=>({x:O.x+24,y:O.y+10});
const targetAt=(time=s.time)=>CORE.targetAt(room(),time,FLOOR),target=()=>targetAt();
const blocksAt=(time=s.time)=>CORE.blocksAt(room(),time),windAt=(x,y,time)=>CORE.windAt(room(),x,y,time),inside=CORE.inside,hitsTarget=CORE.hitsTarget;
let audioContext=null,accumulator=0;
function persist(){try{localStorage.setItem(SAVE_KEY,JSON.stringify({schema:1,unlocked:s.unlocked,resumeRoom:s.resumeRoom,completed:s.completed,score:s.score,best:s.best,bestByRoom:s.bestByRoom,stars:s.stars,sound:s.sound}));}catch(_){}}
function tone(from,to,duration=.14,type="sine",volume=.045){if(!s.sound)return;try{const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return;if(!audioContext)audioContext=new Audio();if(audioContext.state==="suspended")audioContext.resume();const osc=audioContext.createOscillator(),gain=audioContext.createGain(),now=audioContext.currentTime;osc.type=type;osc.frequency.setValueAtTime(from,now);osc.frequency.exponentialRampToValueAtTime(Math.max(1,to),now+duration);gain.gain.setValueAtTime(volume,now);gain.gain.exponentialRampToValueAtTime(.0001,now+duration);osc.connect(gain);gain.connect(audioContext.destination);osc.start(now);osc.stop(now+duration);}catch(_){}}
function soundEffect(kind){if(kind==="launch")tone(230,520,.12,"triangle",.035);else if(kind==="clear"){tone(420,840,.22,"sine",.055);setTimeout(()=>tone(620,1120,.28,"sine",.045),110);}else if(kind==="fail")tone(210,85,.28,"sawtooth",.022);else if(kind==="tap")tone(320,380,.055,"sine",.02);}
function say(t,kind=""){$("statusText").textContent=t;$("statusIndicator").className=kind;}
function sync(){s.angle=+aIn.value;s.power=+pIn.value;$("angleOutput").textContent=s.angle+"°";$("powerOutput").textContent=s.power+"%";}
function hud(){
$("levelNumber").textContent=String(s.room+1).padStart(2,"0")+" / 10";
$("levelName").textContent=room().name;$("difficultyLabel").textContent=room().tier;
$("shotsLeft").textContent=String(MAX-s.shots).padStart(2,"0");
$("scoreValue").textContent=String(s.score).padStart(5,"0");$("bestValue").textContent=String(s.best).padStart(5,"0");
$("shotReadout").textContent=s.won?"ROOM CLEARED":s.over?"TANK EMPTY":(MAX-s.shots)+" SHOTS IN THE TANK";
$("fireButton").disabled=s.screen!=="playing"||s.won||s.over||s.active;$("nextButton").disabled=!s.won||s.done;
$("pauseButton").hidden=s.screen!=="playing";$("soundButton").textContent=s.sound?"SOUND ON":"SOUND OFF";$("soundButton").setAttribute("aria-pressed",String(s.sound));
aIn.disabled=pIn.disabled=s.screen!=="playing";$("retryButton").disabled=s.screen!=="over"&&s.screen!=="won";
$("roomRecord").textContent="ROOM PB "+String(s.bestByRoom[s.room]||0).padStart(4,"0")+" / "+(s.stars[s.room]||0)+" OF 3 STARS";
$("levelTrack").innerHTML=rooms.map((r,i)=>{
const status=i<s.room?"cleared":i===s.room?"current":"locked";
return '<span class="'+status+'" role="img" aria-label="Room '+(i+1)+': '+r.name+' — '+(s.stars[i]||0)+' stars — '+status+'"></span>';
}).join("");
}

function hideOverlay(){$("gameOverlay").hidden=true;try{canvas.focus({preventScroll:true});}catch(_){canvas.focus();}}
function showOverlay(mode,returnTo="menu"){
s.overlayMode=mode;s.helpReturn=returnTo;
const primary=$("overlayPrimary"),secondary=$("overlaySecondary"),tertiary=$("overlayTertiary");
let c;
if(mode==="menu"){
const progress=s.unlocked>0||s.resumeRoom>0||s.score>0;
c={kicker:"TEN-ROOM PHYSICS CAMPAIGN",title:"PYEE!",body:"One human. Four shots per room. Ten bathrooms designed by someone who clearly has a problem.",primary:progress?"CONTINUE":"START CAMPAIGN",secondary:progress?"NEW CAMPAIGN":"HOW TO PLAY",tertiary:progress?"HOW TO PLAY":null};
}else if(mode==="paused")c={kicker:"TAKE A BREATHER",title:"PAUSED",body:"The fans are still waiting. Your dignity can wait too.",primary:"RESUME",secondary:"RESTART ROOM",tertiary:"MAIN MENU"};
else if(mode==="help")c={kicker:"FIELD MANUAL",title:"HOW TO PLAY",body:"Drag back from the character and release. The farther you pull, the more power you add. Adjust angle and power with the sliders. Four shots per room. Read the dotted arc, watch moving barriers and use the wind to your advantage. Land inside the bowl to clear the room. One shot earns three stars.",primary:"GOT IT",secondary:null,tertiary:null};
else if(mode==="failed")c={kicker:"ROUND OVER",title:"OUT OF JUICE",body:"Four shots used. Study the route, change the angle and give that room another go.",primary:"RETRY ROOM",secondary:"MAIN MENU",tertiary:null};
else if(mode==="won")c={kicker:"ROOM CLEARED",title:"CLEAN HIT!",body:"Room "+(s.room+1)+" cleared in "+s.shots+" shot"+(s.shots===1?"":"s")+". "+CORE.starsForClear(s.shots)+" stars earned. The next bathroom is worse.",primary:"NEXT ROOM",secondary:"REPLAY ROOM",tertiary:"MAIN MENU"};
else c={kicker:"CAMPAIGN COMPLETE",title:"GOLDEN FLUSH",body:"All ten rooms cleared. You are now legally too good at this.",primary:"PLAY AGAIN",secondary:"MAIN MENU",tertiary:null};
$("overlayKicker").textContent=c.kicker;$("overlayTitle").textContent=c.title;$("overlayText").textContent=c.body;
primary.textContent=c.primary;secondary.textContent=c.secondary||"";secondary.hidden=!c.secondary;
tertiary.textContent=c.tertiary||"";tertiary.hidden=!c.tertiary;$("gameOverlay").hidden=false;try{primary.focus({preventScroll:true});}catch(_){primary.focus();}
}
function reset(){
s.shots=0;s.drops=[];s.sprays=[];s.spray=0;s.clock=0;s.time=0;s.aim=false;s.pointer=null;s.drag=0;
s.active=false;s.won=false;s.over=false;s.done=false;s.screen="playing";accumulator=0;
hideOverlay();sync();hud();say("Four shots. Ten rooms. Keep your dignity.");
}
function toMenu(){s.screen="menu";s.active=false;s.spray=0;s.aim=false;s.drops=[];accumulator=0;showOverlay("menu");hud();}
function newCampaign(){s.room=0;s.score=0;s.unlocked=0;s.resumeRoom=0;s.completed=false;persist();reset();}
function continueCampaign(){if(s.completed){s.screen="done";showOverlay("done");hud();return;}s.room=clamp(s.resumeRoom,0,s.unlocked);reset();}
function pause(){if(s.screen!=="playing")return;s.screen="paused";accumulator=0;showOverlay("paused");hud();}
function next(){
if(!s.won||s.done)return;
if(s.room===rooms.length-1){s.done=true;s.screen="done";persist();showOverlay("done");say("Ten rooms. One bathroom legend.","good");hud();return;}
s.room++;s.resumeRoom=s.room;persist();reset();say("Room "+(s.room+1)+": "+room().name+". No easy angles now.");
}
function handleOverlay(action){
soundEffect("tap");
switch(s.overlayMode){
case"menu":
if(action==="primary")((s.unlocked>0||s.resumeRoom>0||s.score>0)?continueCampaign():newCampaign());
else if(action==="secondary"&&s.unlocked>0)newCampaign();
else if(action==="secondary"||action==="tertiary")showOverlay("help","menu");
break;
case"help":showOverlay(s.helpReturn||"menu");break;
case"paused":
if(action==="primary"){s.screen="playing";hideOverlay();s.last=0;hud();}
else if(action==="secondary")reset();else if(action==="tertiary")toMenu();
break;
case"failed":if(action==="primary")reset();else if(action==="secondary")toMenu();break;
case"won":if(action==="primary")next();else if(action==="secondary")reset();else if(action==="tertiary")toMenu();break;
case"done":if(action==="primary")newCampaign();else if(action==="secondary")toMenu();break;
}
}
$("overlayPrimary").addEventListener("click",()=>handleOverlay("primary"));
$("overlaySecondary").addEventListener("click",()=>handleOverlay("secondary"));
$("overlayTertiary").addEventListener("click",()=>handleOverlay("tertiary"));
function splash(x,y,good=false){if(reducedMotion)return;for(let i=0;i<(good?38:11);i++){const a=rand(-Math.PI,Math.PI),v=rand(good?55:25,good?235:105);s.sprays.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-(good?80:20),age:0,life:rand(.35,.85),r:rand(1.4,good?4.2:2.8)});}}
function drop(){const o=source(),a=s.shotAngle*Math.PI/180,v=s.shotSpeed;s.drops.push({x:o.x,y:o.y,vx:Math.cos(a)*v,vy:-Math.sin(a)*v,r:rand(2,4),age:0,tail:[],dead:false});}
function fire(){if(s.screen!=="playing"||s.won||s.over||s.active||s.shots>=MAX)return;sync();s.shotAngle=s.angle;s.shotSpeed=speed();s.shotTime=s.time;s.shots++;s.spray=.56;s.clock=0;s.active=true;for(let i=0;i<3;i++)drop();soundEffect("launch");say("FULL STREAM. Thread the gap.");hud();}
function pos(e){const r=canvas.getBoundingClientRect();return{x:(e.clientX-r.left)/r.width*W,y:(e.clientY-r.top)/r.height*H};}
function aimAt(p){const dx=O.x-p.x,dy=p.y-O.y;s.drag=Math.hypot(dx,dy);if(dx<1)return;s.angle=clamp(Math.atan2(dy,dx)*180/Math.PI,8,62);s.power=clamp(s.drag/2.25,25,100);aIn.value=Math.round(s.angle);pIn.value=Math.round(s.power);sync();}
canvas.addEventListener("pointerdown",e=>{if(s.screen!=="playing"||s.won||s.over||s.active)return;const p=pos(e);if(Math.hypot(p.x-O.x,p.y-O.y)>125)return;s.aim=true;s.pointer=p;s.drag=0;try{canvas.setPointerCapture(e.pointerId);}catch(_){}e.preventDefault();});
canvas.addEventListener("pointermove",e=>{if(!s.aim)return;s.pointer=pos(e);aimAt(s.pointer);e.preventDefault();});
canvas.addEventListener("pointerup",e=>{if(!s.aim)return;s.pointer=pos(e);aimAt(s.pointer);const go=s.drag>16;s.aim=false;s.pointer=null;if(go)fire();});
canvas.addEventListener("pointercancel",()=>{s.aim=false;s.pointer=null;});
aIn.addEventListener("input",sync);pIn.addEventListener("input",sync);$("fireButton").addEventListener("click",fire);$("retryButton").addEventListener("click",reset);$("nextButton").addEventListener("click",next);
canvas.addEventListener("keydown",e=>{if(["ArrowUp","ArrowDown","ArrowLeft","ArrowRight","Enter"," "].includes(e.key))e.preventDefault();if(e.key==="ArrowUp")aIn.value=clamp(+aIn.value+1,8,62);if(e.key==="ArrowDown")aIn.value=clamp(+aIn.value-1,8,62);if(e.key==="ArrowRight")pIn.value=clamp(+pIn.value+2,25,100);if(e.key==="ArrowLeft")pIn.value=clamp(+pIn.value-2,25,100);if(e.key==="Enter"||e.key===" ")fire();sync();});
function update(dt){
s.time+=dt;
if(s.spray>0&&!s.won){s.spray=Math.max(0,s.spray-dt);s.clock+=dt;while(s.clock>=.024){s.clock-=.024;drop();}}
const liveBlocks=blocksAt(s.time);
for(const p of s.drops){
if(p.dead)continue;p.age+=dt;
const next=CORE.stepProjectile(p,room(),s.time,dt,G);p.x=next.x;p.y=next.y;p.vx=next.vx;p.vy=next.vy;
if(p.tail.length>5)p.tail.shift();p.tail.push({x:p.x,y:p.y});
const t=targetAt(s.time);
if(hitsTarget(p,t)){
s.won=true;s.active=false;s.spray=0;s.drops=[];s.done=s.room===rooms.length-1;s.completed=s.done;s.screen=s.done?"done":"won";const earned=CORE.scoreForClear(s.shots,s.room);s.score+=earned;s.stars[s.room]=Math.max(s.stars[s.room],CORE.starsForClear(s.shots));s.bestByRoom[s.room]=Math.max(s.bestByRoom[s.room],earned);s.unlocked=Math.max(s.unlocked,Math.min(9,s.room+1));s.resumeRoom=Math.min(9,s.room+1);if(s.score>s.best)s.best=s.score;persist();soundEffect("clear");splash(t.x,t.y,true);showOverlay(s.done?"done":"won");say("CLEAN HIT. Somehow, impeccable aim.","good");hud();break;
}
let blocked=false;for(const b of liveBlocks)if(inside(p,b)){blocked=true;splash(p.x,p.y);break;}
if(blocked||p.y>FLOOR-5||p.x>W+20||p.x< -20||p.y>H+20||p.age>2.4)p.dead=true;
}
s.drops=s.drops.filter(p=>!p.dead);
for(const q of s.sprays){q.age+=dt;q.vy+=420*dt;q.x+=q.vx*dt;q.y+=q.vy*dt;}
s.sprays=s.sprays.filter(q=>q.age<q.life&&q.y<H+20);
if(s.active&&s.spray<=0&&s.drops.length===0&&!s.won){
s.active=false;if(s.shots>=MAX){s.over=true;s.screen="over";soundEffect("fail");showOverlay("failed");say("Tank empty. The toilet wins this round.","bad");}
else say("Missed. The room gets less forgiving from here.","bad");hud();
}
}
function box(x,y,w,h,r,fill,stroke){ctx.beginPath();ctx.roundRect(x,y,w,h,r);if(fill){ctx.fillStyle=fill;ctx.fill();}if(stroke){ctx.strokeStyle=stroke;ctx.stroke();}}
function background(){
const g=ctx.createLinearGradient(0,0,0,FLOOR);g.addColorStop(0,"#182126");g.addColorStop(.65,"#263034");g.addColorStop(1,"#323a38");ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
ctx.save();ctx.globalAlpha=.25;ctx.strokeStyle="#a9b7ad";for(let y=0;y<FLOOR;y+=76){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(W,y);ctx.stroke();}for(let x=0;x<W;x+=108){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,FLOOR);ctx.stroke();}ctx.restore();
const light=ctx.createRadialGradient(720,70,10,720,70,570);light.addColorStop(0,"#f4dfaa18");light.addColorStop(1,"#f4dfaa00");ctx.fillStyle=light;ctx.fillRect(0,0,W,FLOOR);
ctx.fillStyle="#171d1e";ctx.fillRect(0,FLOOR,W,H-FLOOR);ctx.strokeStyle="#53605b";ctx.globalAlpha=.5;for(let x=0;x<W;x+=110){ctx.beginPath();ctx.moveTo(x,FLOOR);ctx.lineTo(x-55,H);ctx.stroke();}for(let y=FLOOR+30;y<H;y+=34){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(W,y);ctx.stroke();}ctx.globalAlpha=1;
}
function human(){
const bob=reducedMotion?0:Math.sin(s.time*2.4)*1.25;ctx.save();ctx.translate(0,bob);
ctx.fillStyle="#00000066";ctx.beginPath();ctx.ellipse(139,FLOOR-2,43,9,0,0,Math.PI*2);ctx.fill();
ctx.lineCap="round";ctx.lineJoin="round";
ctx.strokeStyle="#252e30";ctx.lineWidth=19;ctx.beginPath();ctx.moveTo(133,431);ctx.lineTo(126,482);ctx.lineTo(121,514);ctx.stroke();ctx.beginPath();ctx.moveTo(151,431);ctx.lineTo(160,482);ctx.lineTo(166,514);ctx.stroke();
ctx.fillStyle="#111719";ctx.beginPath();ctx.moveTo(106,514);ctx.quadraticCurveTo(116,508,130,514);ctx.lineTo(137,522);ctx.quadraticCurveTo(132,529,108,527);ctx.quadraticCurveTo(101,523,106,514);ctx.fill();ctx.beginPath();ctx.moveTo(153,514);ctx.quadraticCurveTo(165,508,175,516);ctx.lineTo(183,524);ctx.quadraticCurveTo(178,530,155,527);ctx.quadraticCurveTo(149,523,153,514);ctx.fill();
ctx.fillStyle="#52645d";ctx.beginPath();ctx.moveTo(119,373);ctx.quadraticCurveTo(127,360,141,360);ctx.quadraticCurveTo(157,359,166,374);ctx.lineTo(172,431);ctx.quadraticCurveTo(145,442,117,431);ctx.closePath();ctx.fill();
ctx.strokeStyle="#829187";ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(126,378);ctx.lineTo(133,405);ctx.lineTo(128,430);ctx.stroke();
ctx.strokeStyle="#293235";ctx.lineWidth=15;ctx.beginPath();ctx.moveTo(121,379);ctx.lineTo(110,405);ctx.lineTo(116,423);ctx.stroke();
ctx.strokeStyle="#52645d";ctx.lineWidth=14;ctx.beginPath();ctx.moveTo(160,378);ctx.lineTo(173,398);ctx.lineTo(166,415);ctx.stroke();
ctx.fillStyle="#d4a17d";ctx.beginPath();ctx.arc(116,425,7,0,Math.PI*2);ctx.fill();ctx.beginPath();ctx.arc(166,417,7,0,Math.PI*2);ctx.fill();
ctx.fillStyle="#273136";ctx.beginPath();ctx.moveTo(119,423);ctx.quadraticCurveTo(145,430,169,422);ctx.lineTo(174,465);ctx.quadraticCurveTo(174,482,164,488);ctx.lineTo(145,483);ctx.lineTo(135,488);ctx.lineTo(119,480);ctx.closePath();ctx.fill();
ctx.strokeStyle="#8b9b8e";ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(120,430);ctx.quadraticCurveTo(145,437,169,429);ctx.stroke();
ctx.strokeStyle="#b7a56e";ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(121,430);ctx.lineTo(168,430);ctx.stroke();box(141,426,9,8,2,"#d4bd7c","#e6d59f");
ctx.strokeStyle="#8f9c91";ctx.lineWidth=1.2;ctx.beginPath();ctx.moveTo(154,435);ctx.lineTo(157,452);ctx.stroke();
ctx.fillStyle="#d5a27e";ctx.fillRect(134,352,15,16);
ctx.fillStyle="#d9a681";ctx.beginPath();ctx.ellipse(140,334,22,26,-.1,0,Math.PI*2);ctx.fill();
ctx.fillStyle="#382d29";ctx.beginPath();ctx.moveTo(119,333);ctx.quadraticCurveTo(116,305,141,306);ctx.quadraticCurveTo(163,307,164,328);ctx.lineTo(157,323);ctx.lineTo(151,314);ctx.quadraticCurveTo(137,326,120,324);ctx.closePath();ctx.fill();
ctx.fillStyle="#e5b592";ctx.beginPath();ctx.ellipse(159,339,7,5,.2,0,Math.PI*2);ctx.fill();
ctx.fillStyle="#9b6d54";ctx.beginPath();ctx.ellipse(122,338,4,7,0,0,Math.PI*2);ctx.fill();
ctx.fillStyle="#272724";ctx.beginPath();ctx.arc(151,331,2.3,0,Math.PI*2);ctx.fill();ctx.strokeStyle="#49362e";ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(147,324);ctx.lineTo(156,323);ctx.stroke();
ctx.strokeStyle="#8c5547";ctx.lineWidth=1.6;ctx.beginPath();if(s.won){ctx.arc(154,344,5,.15,1.35);}else{ctx.moveTo(151,346);ctx.lineTo(157,346);}ctx.stroke();
ctx.fillStyle="#d8a37d";ctx.beginPath();ctx.ellipse(176,421,5,6,.1,0,Math.PI*2);ctx.fill();ctx.restore();
}
function toilet(){
const t=target(),x=t.x,y=t.y,tx=x+37,ty=y-210;ctx.save();
ctx.fillStyle="#00000055";ctx.beginPath();ctx.ellipse(x+3,FLOOR-2,104,13,0,0,Math.PI*2);ctx.fill();
const tank=ctx.createLinearGradient(tx,ty,tx+96,ty+20);tank.addColorStop(0,"#aeb9b8");tank.addColorStop(.24,"#f6f8f3");tank.addColorStop(.7,"#d4ddda");tank.addColorStop(1,"#879492");box(tx,ty,90,137,12,tank,"#f7f8f2");box(tx+11,ty+12,68,7,3,"#ffffff80");
const bowl=ctx.createLinearGradient(x-44,y+18,x+50,FLOOR);bowl.addColorStop(0,"#aeb9b6");bowl.addColorStop(.2,"#f7f8f3");bowl.addColorStop(.7,"#d7dfdc");bowl.addColorStop(1,"#8b9995");
ctx.beginPath();ctx.moveTo(x-73,y+3);ctx.bezierCurveTo(x-68,y+36,x-63,FLOOR-32,x-40,FLOOR-12);ctx.quadraticCurveTo(x,FLOOR+8,x+46,FLOOR-12);ctx.bezierCurveTo(x+64,FLOOR-37,x+71,y+35,x+73,y+3);ctx.closePath();ctx.fillStyle=bowl;ctx.fill();ctx.strokeStyle="#f5f8f1";ctx.lineWidth=3;ctx.stroke();
ctx.beginPath();ctx.ellipse(x,y+2,78,23,0,0,Math.PI*2);ctx.fillStyle="#f5f7f2";ctx.fill();ctx.strokeStyle="#899692";ctx.lineWidth=2;ctx.stroke();
ctx.beginPath();ctx.ellipse(x,y,t.rx,t.ry,0,0,Math.PI*2);const water=ctx.createLinearGradient(0,y-t.ry,0,y+t.ry);water.addColorStop(0,"#203d3a");water.addColorStop(.5,"#54c8bd");water.addColorStop(1,"#1b7772");ctx.fillStyle=water;ctx.fill();ctx.strokeStyle="#778783";ctx.stroke();
ctx.globalAlpha=.6;ctx.strokeStyle="#d8f7ec";ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(x-t.rx*.55,y);ctx.lineTo(x+t.rx*.55,y);ctx.stroke();ctx.restore();
}
function obstacles(){
for(const b of blocksAt()){
ctx.save();ctx.fillStyle="#00000045";ctx.fillRect(b.x+6,b.y+b.h-1,b.w,7);
if(b.t==="rolls"){
for(let i=0;i<3;i++){const x=b.x+i*35;ctx.beginPath();ctx.ellipse(x+17,b.y+18,18,19,0,0,Math.PI*2);ctx.fillStyle="#edf0e8";ctx.fill();ctx.strokeStyle="#929f99";ctx.stroke();ctx.beginPath();ctx.ellipse(x+17,b.y+18,6,7,0,0,Math.PI*2);ctx.fillStyle="#6c7974";ctx.fill();ctx.fillStyle="#c4cec8";ctx.fillRect(x,b.y+35,34,42);}
}else if(b.t==="shelf"||b.t==="beam"){
box(b.x,b.y,b.w,b.h,5,"#806d4e","#c1a16a");ctx.fillStyle="#d4b67b";ctx.fillRect(b.x+6,b.y+4,b.w-12,3);
}else if(b.t==="cabinet"||b.t==="door"||b.t==="pillar"){
const g=ctx.createLinearGradient(b.x,b.y,b.x+b.w,b.y);g.addColorStop(0,"#52625d");g.addColorStop(.5,"#a8b3aa");g.addColorStop(1,"#4b5853");box(b.x,b.y,b.w,b.h,b.t==="door"?3:5,g,"#c1cbc0");if(b.t!=="cabinet"){ctx.fillStyle="#d4ad55";ctx.fillRect(b.x+3,b.y+5,Math.max(3,b.w-6),4);}
}else{
box(b.x,b.y,b.w,b.h,7,"#b5a27f","#e0d2b0");ctx.fillStyle="#f2dfb0";ctx.beginPath();ctx.arc(b.x+b.w/2,b.y+7,3,0,Math.PI*2);ctx.fill();
}
ctx.restore();
}
for(const z of room().zones){
ctx.save();ctx.globalAlpha=.13;ctx.fillStyle="#8ddad0";ctx.fillRect(z.x,z.y,z.w,z.h);ctx.globalAlpha=.58;ctx.strokeStyle="#b4eee3";ctx.setLineDash([5,9]);
for(let i=0;i<5;i++){const y=z.y+35+i*58,d=((reducedMotion?0:s.time*55)+i*67+(z.phase||0)*20)%95;ctx.beginPath();ctx.moveTo(z.x+d,y);ctx.lineTo(z.x+d+48,y);ctx.stroke();}
ctx.restore();
}
}
function arc(){
if(s.won||s.over||s.active)return;
const o=source(),angle=s.angle*Math.PI/180,step=CORE.constants.fixedStep;
let point={x:o.x,y:o.y,vx:Math.cos(angle)*speed(),vy:-Math.sin(angle)*speed()},elapsed=0;
ctx.save();ctx.fillStyle="#f5cc55";ctx.globalAlpha=s.aim?.9:.42;
for(let n=0;n<25;n++){
for(let k=0;k<9;k++){elapsed+=step;point=CORE.stepProjectile(point,room(),s.time+elapsed,step,G);}
if(point.y>FLOOR||point.x>W||point.x<0)break;
const predictedTarget=targetAt(s.time+elapsed);
ctx.beginPath();ctx.arc(point.x,point.y,Math.max(1.05,2.4-n*.055),0,Math.PI*2);ctx.fill();
if(hitsTarget(point,predictedTarget)||blocksAt(s.time+elapsed).some(b=>inside(point,b)))break;
}
if(s.aim&&s.pointer){ctx.globalAlpha=.75;ctx.setLineDash([5,5]);ctx.beginPath();ctx.moveTo(o.x,o.y);ctx.lineTo(s.pointer.x,s.pointer.y);ctx.stroke();}
ctx.restore();
}

function stream(){
if(!s.active||s.drops.length===0)return;
const age=s.drops.reduce((oldest,p)=>Math.max(oldest,p.age),0),step=CORE.constants.fixedStep;
if(age<=step)return;
const o=source(),angle=s.shotAngle*Math.PI/180,points=[{x:o.x,y:o.y}];
let point={x:o.x,y:o.y,vx:Math.cos(angle)*s.shotSpeed,vy:-Math.sin(angle)*s.shotSpeed},elapsed=0,tick=0;
while(elapsed+step*.5<age){
elapsed+=step;tick++;
point=CORE.stepProjectile(point,room(),s.shotTime+elapsed,step,G);
const t=targetAt(s.shotTime+elapsed);
if(hitsTarget(point,t)||blocksAt(s.shotTime+elapsed).some(b=>inside(point,b))||point.y>FLOOR-5||point.x>W+12)break;
if(tick%2===0){
const progress=elapsed/Math.max(age,.01),wobble=reducedMotion?0:Math.sin(elapsed*44+s.time*15)*(.42+progress*.72);
points.push({x:point.x,y:point.y+wobble});
}
}
if(points.length<2)return;
const path=()=>{ctx.beginPath();ctx.moveTo(points[0].x,points[0].y);for(let i=1;i<points.length;i++)ctx.lineTo(points[i].x,points[i].y);};
ctx.save();ctx.lineCap="round";ctx.lineJoin="round";const fade=clamp((points.length-1)/5,0,1);
ctx.globalAlpha=.68*fade;path();ctx.strokeStyle="#d99827";ctx.lineWidth=13;ctx.stroke();
ctx.globalAlpha=.96*fade;path();const liquid=ctx.createLinearGradient(o.x,o.y-5,points[points.length-1].x,points[points.length-1].y);liquid.addColorStop(0,"#fff0a0");liquid.addColorStop(.28,"#f4cf55");liquid.addColorStop(.72,"#e9b638");liquid.addColorStop(1,"#ffe88b");ctx.strokeStyle=liquid;ctx.lineWidth=7.2;ctx.stroke();
ctx.globalAlpha=.82*fade;path();ctx.strokeStyle="#fff4bd";ctx.lineWidth=2.1;ctx.stroke();
ctx.globalAlpha=.52*fade;ctx.setLineDash([8,15]);ctx.lineDashOffset=reducedMotion?0:-s.time*110;path();ctx.strokeStyle="#fff9d5";ctx.lineWidth=1.25;ctx.stroke();ctx.restore();
}

function effects(){
for(const p of s.drops){ctx.save();if(p.tail.length>1){ctx.beginPath();ctx.moveTo(p.tail[0].x,p.tail[0].y);for(let i=1;i<p.tail.length;i++)ctx.lineTo(p.tail[i].x,p.tail[i].y);ctx.strokeStyle="#f1c64e70";ctx.lineWidth=2;ctx.stroke();}const g=ctx.createRadialGradient(p.x-1,p.y-1,.3,p.x,p.y,p.r*2.5);g.addColorStop(0,"#fff4bd");g.addColorStop(.35,"#f5d65e");g.addColorStop(1,"#dc9f23");ctx.fillStyle=g;ctx.beginPath();ctx.ellipse(p.x,p.y,p.r*.8,p.r*1.35,-.18,0,Math.PI*2);ctx.fill();ctx.restore();}
for(const q of s.sprays){ctx.save();ctx.globalAlpha=clamp(1-q.age/q.life,0,1);ctx.fillStyle="#f3d35d";ctx.beginPath();ctx.arc(q.x,q.y,q.r*clamp(1-q.age/q.life,0,1),0,Math.PI*2);ctx.fill();ctx.restore();}
}
function overlay(){}
function draw(){
background();obstacles();human();stream();toilet();arc();effects();
const t=target();ctx.fillStyle="#c8d5cc";ctx.font="700 8px monospace";ctx.fillText("TARGET / "+String(s.room+1).padStart(2,"0"),t.x-39,FLOOR-238);
if(room().zones.length){ctx.fillStyle="#9de2d8";ctx.fillText("AIR DISTURBANCE",472,170);}
ctx.fillStyle="#c2c8bf";ctx.font="700 8px monospace";ctx.fillText("HUMAN / PLAYER 01",O.x-35,302);overlay();
}
function frame(now){
if(!s.last)s.last=now;
const elapsed=clamp((now-s.last)/1000,0,.1);s.last=now;
if(!document.hidden&&s.screen==="playing"){
accumulator=Math.min(.1,accumulator+elapsed);let steps=0;
while(accumulator>=CORE.constants.fixedStep&&steps<12&&s.screen==="playing"){update(CORE.constants.fixedStep);accumulator-=CORE.constants.fixedStep;steps++;}
if(steps===12)accumulator=0;
}else accumulator=0;
draw();requestAnimationFrame(frame);
}
$("pauseButton").addEventListener("click",pause);
$("soundButton").addEventListener("click",()=>{s.sound=!s.sound;persist();hud();soundEffect("tap");});
$("retryButton").addEventListener("click",()=>{if(s.screen==="over"||s.screen==="won")reset();});
$("nextButton").addEventListener("click",next);
document.addEventListener("keydown",e=>{
if(!$("gameOverlay").hidden&&e.key==="Tab"){
const focusable=Array.from($("gameOverlay").querySelectorAll("button:not([hidden]),a[href]")).filter(el=>!el.disabled);
if(focusable.length){const first=focusable[0],last=focusable[focusable.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}}
}
if(e.key==="Escape"){e.preventDefault();if(s.screen==="playing")pause();else if(s.screen==="paused"){s.screen="playing";hideOverlay();s.last=0;hud();}}
});
sync();hud();say("Ready when you are. Ten rooms. Four shots each.");showOverlay("menu");draw();
document.addEventListener("visibilitychange",()=>{s.last=0;if(document.hidden&&s.screen==="playing")pause();});
requestAnimationFrame(frame);
})();