(()=>{
"use strict";
const canvas=document.getElementById("gameCanvas"),ctx=canvas.getContext("2d",{alpha:false}),$=id=>document.getElementById(id);
if(!ctx){$("statusText").textContent="Canvas rendering is not available.";return;}
const W=1100,H=620,FLOOR=530,G=700,MAX=4,O={x:150,y:427},aIn=$("angleInput"),pIn=$("powerInput");
const rooms=[
{name:"FIRST STALL",tier:"ROOKIE",x:875,rx:55,ry:15,move:0,amp:0,yAmp:0,zones:[],blocks:[]},
{name:"PAPER TOWER",tier:"EASY",x:878,rx:49,ry:14,move:0,amp:0,yAmp:0,zones:[],blocks:[{x:430,y:416,w:104,h:86,t:"rolls"},{x:596,y:466,w:92,h:34,t:"soap"}]},
{name:"LOW CLEARANCE",tier:"TRICKY",x:878,rx:44,ry:13,move:0,amp:0,yAmp:0,zones:[],blocks:[{x:392,y:286,w:178,h:25,t:"shelf"},{x:636,y:416,w:90,h:86,t:"cabinet"}]},
{name:"FAN CLUB",tier:"WINDY",x:875,rx:40,ry:12,move:0,amp:0,yAmp:0,zones:[{x:350,y:160,w:420,h:330,wind:-172,lift:38,phase:.4}],blocks:[{x:510,y:474,w:110,h:30,t:"soap"}]},
{name:"MOVING TARGET",tier:"HARD",x:858,rx:36,ry:11,move:.95,amp:38,yAmp:5,zones:[],blocks:[{x:475,y:318,w:28,h:205,t:"door",moveX:78,rate:1.4},{x:643,y:420,w:72,h:84,t:"cabinet"}]},
{name:"WOBBLE BOWL",tier:"HARD+",x:860,rx:32,ry:10,move:1.35,amp:63,yAmp:18,zones:[],blocks:[{x:390,y:276,w:170,h:23,t:"shelf"},{x:555,y:408,w:112,h:25,t:"beam",moveY:-58,rate:1.7,phase:1.2}]},
{name:"CROSSWIND MAZE",tier:"BRUTAL",x:858,rx:28,ry:9,move:1.6,amp:80,yAmp:23,zones:[{x:310,y:150,w:260,h:350,wind:210,lift:-38,phase:1.1},{x:620,y:185,w:210,h:310,wind:-165,lift:22,phase:2.3}],blocks:[{x:470,y:335,w:25,h:178,t:"pillar",moveY:34,rate:1.3},{x:680,y:282,w:28,h:218,t:"door",moveY:-38,rate:1.1,phase:1.5}]},
{name:"TWIN FANS",tier:"BRUTAL+",x:855,rx:25,ry:8,move:1.85,amp:94,yAmp:27,zones:[{x:285,y:165,w:260,h:330,wind:-260,lift:52,phase:0},{x:570,y:150,w:285,h:345,wind:245,lift:-42,phase:2.1}],blocks:[{x:430,y:420,w:105,h:24,t:"beam",moveY:-65,rate:1.6},{x:654,y:320,w:28,h:194,t:"pillar",moveY:42,rate:1.2,phase:2}]},
{name:"THE MOVING WALL",tier:"INSANE",x:850,rx:22,ry:7,move:2.15,amp:108,yAmp:31,zones:[{x:330,y:175,w:490,h:310,wind:295,lift:28,phase:.7}],blocks:[{x:510,y:280,w:31,h:250,t:"door",moveX:95,rate:1.25,phase:1.7},{x:705,y:385,w:85,h:24,t:"beam",moveY:-44,rate:1.85,phase:.3}]},
{name:"THE FINAL FLUSH",tier:"BOSS",x:846,rx:19,ry:6,move:2.55,amp:122,yAmp:36,zones:[{x:285,y:145,w:570,h:355,wind:-345,lift:-75,phase:1.8},{x:590,y:190,w:245,h:300,wind:205,lift:58,phase:.2}],blocks:[{x:415,y:270,w:31,h:260,t:"door",moveY:54,rate:1.45,phase:1.2},{x:590,y:360,w:132,h:24,t:"beam",moveY:-70,rate:1.9,phase:2.4},{x:755,y:250,w:26,h:260,t:"pillar",moveY:34,rate:1.6,phase:.7}]}
];
const s={room:0,shots:0,score:0,best:0,time:0,drops:[],sprays:[],spray:0,clock:0,aim:false,pointer:null,drag:0,angle:26,power:100,shotAngle:26,shotSpeed:0,shotTime:0,active:false,won:false,over:false,done:false,last:0};
try{s.best=Math.max(0,Number(localStorage.getItem("pyee-best")||0));}catch(_){}
const clamp=(v,l,h)=>Math.max(l,Math.min(h,v)),rand=(l,h)=>l+Math.random()*(h-l),room=()=>rooms[s.room],speed=()=>320+s.power*4.4;
const source=()=>({x:O.x+26,y:O.y-6});
function targetAt(time=s.time){const r=room();return{x:r.x+(r.move?Math.sin(time*r.move)*r.amp:0),y:FLOOR-75+(r.yAmp?Math.sin(time*r.move*.73+.8)*r.yAmp:0),rx:r.rx,ry:r.ry};}
const target=()=>targetAt();
function blocksAt(time=s.time){return room().blocks.map(b=>({...b,x:b.x+(b.moveX?Math.sin(time*(b.rate||1)+(b.phase||0))*b.moveX:0),y:b.y+(b.moveY?Math.sin(time*(b.rate||1)+(b.phase||0))*b.moveY:0)}));}
function windAt(x,y,time){let ax=0,ay=0;for(const z of room().zones){if(x>=z.x&&x<=z.x+z.w&&y>=z.y&&y<=z.y+z.h){const gust=.78+.22*Math.sin(time*3.6+(z.phase||0));ax+=z.wind*gust;ay+=(z.lift||0)*gust;}}return{x:ax,y:ay};}
function say(t,kind=""){$("statusText").textContent=t;$("statusIndicator").className=kind;}
function sync(){s.angle=+aIn.value;s.power=+pIn.value;$("angleOutput").textContent=s.angle+"°";$("powerOutput").textContent=s.power+"%";}
function hud(){
$("levelNumber").textContent=String(s.room+1).padStart(2,"0")+" / 10";
$("levelName").textContent=room().name;$("difficultyLabel").textContent=room().tier;
$("shotsLeft").textContent=String(MAX-s.shots).padStart(2,"0");
$("scoreValue").textContent=String(s.score).padStart(5,"0");$("bestValue").textContent=String(s.best).padStart(5,"0");
$("shotReadout").textContent=s.won?"ROOM CLEARED":s.over?"TANK EMPTY":(MAX-s.shots)+" SHOTS IN THE TANK";
$("fireButton").disabled=s.won||s.over||s.active;$("nextButton").disabled=!s.won||s.done;
$("levelTrack").innerHTML=rooms.map((r,i)=>'<span class="'+(i<s.room?"cleared":i===s.room?"current":"locked")+'" title="Room '+(i+1)+': '+r.name+'"></span>').join("");
}
function reset(){s.shots=0;s.drops=[];s.sprays=[];s.spray=0;s.clock=0;s.aim=false;s.pointer=null;s.drag=0;s.active=false;s.won=false;s.over=false;s.done=false;sync();hud();say("Four shots. Ten stalls. Try to keep your dignity.");}
function next(){if(!s.won||s.done)return;if(s.room===rooms.length-1){s.done=true;say("Ten rooms. One bathroom legend.","good");hud();return;}s.room++;reset();say("Room "+(s.room+1)+": "+room().name+". No easy angles now.");}
function splash(x,y,good=false){for(let i=0;i<(good?38:11);i++){const a=rand(-Math.PI,Math.PI),v=rand(good?55:25,good?235:105);s.sprays.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-(good?80:20),age:0,life:rand(.35,.85),r:rand(1.4,good?4.2:2.8)});}}
function drop(){const o=source(),a=s.shotAngle*Math.PI/180,v=s.shotSpeed;s.drops.push({x:o.x,y:o.y,vx:Math.cos(a)*v+rand(-5,5),vy:-Math.sin(a)*v+rand(-3,3),r:rand(2,4),age:0,tail:[],dead:false});}
function fire(){if(s.won||s.over||s.active||s.shots>=MAX)return;sync();s.shotAngle=s.angle;s.shotSpeed=speed();s.shotTime=s.time;s.shots++;s.spray=.56;s.clock=0;s.active=true;for(let i=0;i<3;i++)drop();say("FULL STREAM. Thread the gap.");hud();}
function pos(e){const r=canvas.getBoundingClientRect();return{x:(e.clientX-r.left)/r.width*W,y:(e.clientY-r.top)/r.height*H};}
function aimAt(p){const dx=O.x-p.x,dy=p.y-O.y;s.drag=Math.hypot(dx,dy);if(dx<1)return;s.angle=clamp(Math.atan2(dy,dx)*180/Math.PI,8,62);s.power=clamp(s.drag/2.25,25,100);aIn.value=Math.round(s.angle);pIn.value=Math.round(s.power);sync();}
canvas.addEventListener("pointerdown",e=>{if(s.won||s.over||s.active)return;const p=pos(e);if(Math.hypot(p.x-O.x,p.y-O.y)>125)return;s.aim=true;s.pointer=p;s.drag=0;try{canvas.setPointerCapture(e.pointerId);}catch(_){}e.preventDefault();});
canvas.addEventListener("pointermove",e=>{if(!s.aim)return;s.pointer=pos(e);aimAt(s.pointer);e.preventDefault();});
canvas.addEventListener("pointerup",e=>{if(!s.aim)return;s.pointer=pos(e);aimAt(s.pointer);const go=s.drag>16;s.aim=false;s.pointer=null;if(go)fire();});
canvas.addEventListener("pointercancel",()=>{s.aim=false;s.pointer=null;});
aIn.addEventListener("input",sync);pIn.addEventListener("input",sync);$("fireButton").addEventListener("click",fire);$("retryButton").addEventListener("click",reset);$("nextButton").addEventListener("click",next);
canvas.addEventListener("keydown",e=>{if(["ArrowUp","ArrowDown","ArrowLeft","ArrowRight","Enter"," "].includes(e.key))e.preventDefault();if(e.key==="ArrowUp")aIn.value=clamp(+aIn.value+1,8,62);if(e.key==="ArrowDown")aIn.value=clamp(+aIn.value-1,8,62);if(e.key==="ArrowRight")pIn.value=clamp(+pIn.value+2,25,100);if(e.key==="ArrowLeft")pIn.value=clamp(+pIn.value-2,25,100);if(e.key==="Enter"||e.key===" ")fire();sync();});
function inside(p,b){return p.x>=b.x&&p.x<=b.x+b.w&&p.y>=b.y&&p.y<=b.y+b.h;}
function hitsTarget(p,t){const dx=(p.x-t.x)/(t.rx+4),dy=(p.y-t.y)/(t.ry+4);return p.vy>0&&p.y>=t.y-t.ry-3&&p.y<=t.y+t.ry+7&&dx*dx+dy*dy<=1;}
function update(dt){
s.time+=dt;
if(s.spray>0&&!s.won){s.spray=Math.max(0,s.spray-dt);s.clock+=dt;while(s.clock>=.024){s.clock-=.024;drop();}}
const liveBlocks=blocksAt(s.time);
for(const p of s.drops){
if(p.dead)continue;p.age+=dt;
const w=windAt(p.x,p.y,s.time);p.vx+=w.x*dt;p.vy+=(G+w.y)*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;
if(p.tail.length>5)p.tail.shift();p.tail.push({x:p.x,y:p.y});
const t=targetAt(s.time);
if(hitsTarget(p,t)){
s.won=true;s.active=false;s.spray=0;s.drops=[];s.score+=100+Math.max(0,(MAX-s.shots)*45)+Math.max(0,10-s.room)*8;
if(s.score>s.best){s.best=s.score;try{localStorage.setItem("pyee-best",s.best);}catch(_){}}
splash(t.x,t.y,true);say("CLEAN HIT. Somehow, impeccable aim.","good");hud();break;
}
let blocked=false;for(const b of liveBlocks)if(inside(p,b)){blocked=true;splash(p.x,p.y);break;}
if(blocked||p.y>FLOOR-5||p.x>W+20||p.x< -20||p.y>H+20||p.age>2.4)p.dead=true;
}
s.drops=s.drops.filter(p=>!p.dead);
for(const q of s.sprays){q.age+=dt;q.vy+=420*dt;q.x+=q.vx*dt;q.y+=q.vy*dt;}
s.sprays=s.sprays.filter(q=>q.age<q.life&&q.y<H+20);
if(s.active&&s.spray<=0&&s.drops.length===0&&!s.won){
s.active=false;if(s.shots>=MAX){s.over=true;say("Tank empty. The toilet wins this round.","bad");}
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
const bob=Math.sin(s.time*2.4)*1.25;ctx.save();ctx.translate(0,bob);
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
for(let i=0;i<5;i++){const y=z.y+35+i*58,d=(s.time*55+i*67+(z.phase||0)*20)%95;ctx.beginPath();ctx.moveTo(z.x+d,y);ctx.lineTo(z.x+d+48,y);ctx.stroke();}
ctx.restore();
}
}
function arc(){
if(s.won||s.over||s.active)return;
const o=source(),a=s.angle*Math.PI/180,v=speed();let x=o.x,y=o.y,vx=Math.cos(a)*v,vy=-Math.sin(a)*v,elapsed=0;
ctx.save();ctx.fillStyle="#f5cc55";ctx.globalAlpha=s.aim?.9:.42;
for(let n=0;n<25;n++){
for(let k=0;k<3;k++){const dt=.025,w=windAt(x,y,s.time+elapsed);vx+=w.x*dt;vy+=(G+w.y)*dt;x+=vx*dt;y+=vy*dt;elapsed+=dt;}
if(y>FLOOR||x>W||x<0)break;
ctx.beginPath();ctx.arc(x,y,Math.max(1.05,2.4-n*.055),0,Math.PI*2);ctx.fill();
if(blocksAt(s.time+elapsed).some(b=>inside({x,y},b)))break;
}
if(s.aim&&s.pointer){ctx.globalAlpha=.75;ctx.setLineDash([5,5]);ctx.beginPath();ctx.moveTo(o.x,o.y);ctx.lineTo(s.pointer.x,s.pointer.y);ctx.stroke();}
ctx.restore();
}
function stream(){
if(!s.active||s.drops.length===0)return;
const age=s.drops.reduce((oldest,p)=>Math.max(oldest,p.age),0);if(age<=.012)return;
const o=source(),step=1/180,points=[{x:o.x,y:o.y}];let x=o.x,y=o.y,vx=Math.cos(s.shotAngle*Math.PI/180)*s.shotSpeed,vy=-Math.sin(s.shotAngle*Math.PI/180)*s.shotSpeed;
for(let elapsed=0;elapsed<age;elapsed+=step){
const tm=s.shotTime+elapsed,w=windAt(x,y,tm);vx+=w.x*step;vy+=(G+w.y)*step;x+=vx*step;y+=vy*step;
const t=targetAt(tm),hit=vy>0&&y>=t.y-t.ry-3&&y<=t.y+t.ry+7&&Math.pow((x-t.x)/(t.rx+5),2)+Math.pow((y-t.y)/(t.ry+5),2)<=1;
if(hit||blocksAt(tm).some(b=>inside({x,y},b))||y>FLOOR-5||x>W+12)break;
const progress=elapsed/Math.max(age,.01),wobble=Math.sin(elapsed*44+s.time*15)*(.42+progress*.72);points.push({x,y:y+wobble});
}
if(points.length<2)return;
const path=()=>{ctx.beginPath();ctx.moveTo(points[0].x,points[0].y);for(let i=1;i<points.length;i++)ctx.lineTo(points[i].x,points[i].y);};
ctx.save();ctx.lineCap="round";ctx.lineJoin="round";const fade=clamp((points.length-1)/10,0,1);
ctx.globalAlpha=.68*fade;path();ctx.strokeStyle="#d99827";ctx.lineWidth=13;ctx.stroke();
ctx.globalAlpha=.96*fade;path();const liquid=ctx.createLinearGradient(o.x,o.y-5,points[points.length-1].x,points[points.length-1].y);liquid.addColorStop(0,"#fff0a0");liquid.addColorStop(.28,"#f4cf55");liquid.addColorStop(.72,"#e9b638");liquid.addColorStop(1,"#ffe88b");ctx.strokeStyle=liquid;ctx.lineWidth=7.2;ctx.stroke();
ctx.globalAlpha=.82*fade;path();ctx.strokeStyle="#fff4bd";ctx.lineWidth=2.1;ctx.stroke();
ctx.globalAlpha=.52*fade;ctx.setLineDash([8,15]);ctx.lineDashOffset=-s.time*110;path();ctx.strokeStyle="#fff9d5";ctx.lineWidth=1.25;ctx.stroke();ctx.restore();
}
function effects(){
for(const p of s.drops){ctx.save();if(p.tail.length>1){ctx.beginPath();ctx.moveTo(p.tail[0].x,p.tail[0].y);for(let i=1;i<p.tail.length;i++)ctx.lineTo(p.tail[i].x,p.tail[i].y);ctx.strokeStyle="#f1c64e70";ctx.lineWidth=2;ctx.stroke();}const g=ctx.createRadialGradient(p.x-1,p.y-1,.3,p.x,p.y,p.r*2.5);g.addColorStop(0,"#fff4bd");g.addColorStop(.35,"#f5d65e");g.addColorStop(1,"#dc9f23");ctx.fillStyle=g;ctx.beginPath();ctx.ellipse(p.x,p.y,p.r*.8,p.r*1.35,-.18,0,Math.PI*2);ctx.fill();ctx.restore();}
for(const q of s.sprays){ctx.save();ctx.globalAlpha=clamp(1-q.age/q.life,0,1);ctx.fillStyle="#f3d35d";ctx.beginPath();ctx.arc(q.x,q.y,q.r*clamp(1-q.age/q.life,0,1),0,Math.PI*2);ctx.fill();ctx.restore();}
}
function overlay(){
if(!s.won&&!s.over&&!s.done)return;
ctx.fillStyle="#080d0dc9";ctx.fillRect(0,0,W,H);ctx.textAlign="center";ctx.fillStyle=s.over?"#f08b6d":"#f5d36a";ctx.font="800 43px 'Unbounded',sans-serif";ctx.fillText(s.done?"CAMPAIGN COMPLETE":s.won?"ROOM CLEARED":"OUT OF JUICE",W/2,H/2-21);
ctx.fillStyle="#d4ddd5";ctx.font="11px monospace";ctx.fillText(s.done?"TEN STALLS. ONE BATHROOM LEGEND.":s.won?"A CLEAN LANDING. ROOM "+(s.room+1)+" CLEARED.":"THE TANK IS EMPTY. RESET AND REPLAN.",W/2,H/2+18);
ctx.fillStyle="#9eaaa1";ctx.font="9px monospace";ctx.fillText(s.done?"YOU HAVE EARNED THE GOLDEN FLUSH":s.won?"NEXT ROOM IS EVEN LESS FORGIVING":"FOUR SHOTS. NO REFUNDS.",W/2,H/2+47);
}
function draw(){
background();obstacles();human();stream();toilet();arc();effects();
const t=target();ctx.fillStyle="#c8d5cc";ctx.font="700 8px monospace";ctx.fillText("TARGET / "+String(s.room+1).padStart(2,"0"),t.x-39,FLOOR-238);
if(room().zones.length){ctx.fillStyle="#9de2d8";ctx.fillText("AIR DISTURBANCE",472,170);}
ctx.fillStyle="#c2c8bf";ctx.font="700 8px monospace";ctx.fillText("HUMAN / PLAYER 01",O.x-35,302);overlay();
}
function frame(now){if(!s.last)s.last=now;const dt=Math.min(.033,Math.max(0,(now-s.last)/1000));s.last=now;if(!document.hidden)update(dt);draw();requestAnimationFrame(frame);}
sync();hud();draw();document.addEventListener("visibilitychange",()=>{s.last=0;});requestAnimationFrame(frame);
})();