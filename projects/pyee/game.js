(()=>{
"use strict";
const canvas=document.getElementById("gameCanvas"),ctx=canvas.getContext("2d",{alpha:false}),$=id=>document.getElementById(id);
if(!ctx){$("statusText").textContent="Canvas rendering is not available.";return;}
const W=1100,H=620,FLOOR=530,G=700,MAX=5,O={x:158,y:385},aIn=$("angleInput"),pIn=$("powerInput");
const rooms=[
{name:"THE WARM-UP",x:875,move:0,wind:0,zone:null,blocks:[]},
{name:"PAPER TOWER",x:880,move:0,wind:0,zone:null,blocks:[{x:455,y:420,w:112,h:82,t:"rolls"},{x:575,y:468,w:85,h:34,t:"soap"}]},
{name:"THE NARROW WINDOW",x:885,move:0,wind:0,zone:null,blocks:[{x:420,y:278,w:150,h:24,t:"shelf"},{x:625,y:420,w:92,h:82,t:"cabinet"}]},
{name:"FAN CLUB",x:875,move:0,wind:-145,zone:{x:390,y:185,w:330,h:300},blocks:[{x:510,y:475,w:100,h:28,t:"soap"}]},
{name:"MOVING TARGET",x:870,move:.92,amp:42,wind:0,zone:null,blocks:[{x:550,y:380,w:86,h:122,t:"cabinet"}]},
{name:"THE FINAL FLUSH",x:895,move:0,wind:0,zone:null,blocks:[{x:410,y:285,w:155,h:24,t:"shelf"},{x:670,y:418,w:94,h:84,t:"rolls"}]}
];
const s={room:0,shots:0,score:0,best:0,time:0,drops:[],sprays:[],spray:0,clock:0,aim:false,pointer:null,drag:0,angle:22,power:100,shotAngle:22,shotSpeed:0,active:false,won:false,over:false,done:false,last:0};
try{s.best=Math.max(0,Number(localStorage.getItem("pyee-best")||0));}catch(_){}
const clamp=(v,l,h)=>Math.max(l,Math.min(h,v)),rand=(l,h)=>l+Math.random()*(h-l),room=()=>rooms[s.room],speed=()=>350+s.power*4.1,target=()=>({x:room().x+(room().move?Math.sin(s.time*room().move)*room().amp:0),y:FLOOR-75});
function say(t,kind=""){ $("statusText").textContent=t;$("statusIndicator").className=kind;}
function sync(){s.angle=+aIn.value;s.power=+pIn.value;$("angleOutput").textContent=s.angle+"°";$("powerOutput").textContent=s.power+"%";}
function hud(){$("levelNumber").textContent=String(s.room+1).padStart(2,"0")+" / 06";$("levelName").textContent=room().name;$("shotsLeft").textContent=String(MAX-s.shots).padStart(2,"0");$("scoreValue").textContent=String(s.score).padStart(5,"0");$("bestValue").textContent=String(s.best).padStart(5,"0");$("shotReadout").textContent=s.won?"ROOM CLEARED":s.over?"TANK EMPTY":(MAX-s.shots)+" SHOTS IN THE TANK";$("fireButton").disabled=s.won||s.over||s.active;$("nextButton").disabled=!s.won||s.done;}
function reset(){s.shots=0;s.drops=[];s.sprays=[];s.spray=0;s.clock=0;s.aim=false;s.pointer=null;s.drag=0;s.active=false;s.won=false;s.over=false;s.done=false;sync();hud();say("Pull back from the gold nozzle, then release.");}
function next(){if(!s.won||s.done)return;if(s.room===rooms.length-1){s.done=true;say("Six rooms. One perfect aim. Bathroom champion.","good");hud();return;}s.room++;reset();say("Round "+(s.room+1)+": "+room().name+". Read the room.");}
function splash(x,y,good=false){for(let i=0;i<(good?34:10);i++){const a=rand(-Math.PI,Math.PI),v=rand(good?55:25,good?230:105);s.sprays.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-(good?80:20),age:0,life:rand(.35,.8),r:rand(1.4,good?4:2.8)});}}
function drop(){const a=s.shotAngle*Math.PI/180,v=s.shotSpeed;s.drops.push({x:O.x+19,y:O.y-8,vx:Math.cos(a)*v+rand(-5,5),vy:-Math.sin(a)*v+rand(-3,3),r:rand(2,4),age:0,tail:[],dead:false});}
function fire(){if(s.won||s.over||s.active)return;if(s.shots>=MAX)return;sync();s.shotAngle=s.angle;s.shotSpeed=speed();s.shots++;s.spray=.56;s.clock=0;s.active=true;for(let i=0;i<3;i++)drop();say("FULL STREAM! Keep it on target.");hud();}
function pos(e){const r=canvas.getBoundingClientRect();return{x:(e.clientX-r.left)/r.width*W,y:(e.clientY-r.top)/r.height*H};}
function aimAt(p){const dx=O.x-p.x,dy=p.y-O.y;s.drag=Math.hypot(dx,dy);if(dx<1)return;s.angle=clamp(Math.atan2(dy,dx)*180/Math.PI,8,55);s.power=clamp(s.drag/2.25,25,100);aIn.value=Math.round(s.angle);pIn.value=Math.round(s.power);sync();}
canvas.addEventListener("pointerdown",e=>{if(s.won||s.over||s.active)return;const p=pos(e);if(Math.hypot(p.x-O.x,p.y-O.y)>115)return;s.aim=true;s.pointer=p;s.drag=0;try{canvas.setPointerCapture(e.pointerId);}catch(_){}e.preventDefault();});
canvas.addEventListener("pointermove",e=>{if(!s.aim)return;s.pointer=pos(e);aimAt(s.pointer);e.preventDefault();});
canvas.addEventListener("pointerup",e=>{if(!s.aim)return;s.pointer=pos(e);aimAt(s.pointer);const go=s.drag>16;s.aim=false;s.pointer=null;if(go)fire();});
canvas.addEventListener("pointercancel",()=>{s.aim=false;s.pointer=null;});
aIn.addEventListener("input",sync);pIn.addEventListener("input",sync);$("fireButton").addEventListener("click",fire);$("retryButton").addEventListener("click",reset);$("nextButton").addEventListener("click",next);
canvas.addEventListener("keydown",e=>{if(["ArrowUp","ArrowDown","ArrowLeft","ArrowRight","Enter"," "].includes(e.key))e.preventDefault();if(e.key==="ArrowUp")aIn.value=clamp(+aIn.value+1,8,55);if(e.key==="ArrowDown")aIn.value=clamp(+aIn.value-1,8,55);if(e.key==="ArrowRight")pIn.value=clamp(+pIn.value+2,25,100);if(e.key==="ArrowLeft")pIn.value=clamp(+pIn.value-2,25,100);if(e.key==="Enter"||e.key===" ")fire();sync();});
function inside(p,b){return p.x>=b.x&&p.x<=b.x+b.w&&p.y>=b.y&&p.y<=b.y+b.h;}
function update(dt){
s.time+=dt;if(s.spray>0&&!s.won){s.spray-=dt;s.clock+=dt;while(s.clock>.024){s.clock-=.024;drop();}}
const t=target(),z=room().zone;
for(const p of s.drops){if(p.dead)continue;p.age+=dt;if(z&&p.x>=z.x&&p.x<=z.x+z.w&&p.y>=z.y&&p.y<=z.y+z.h)p.vx+=room().wind*dt;p.vy+=G*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;if(p.tail.length>5)p.tail.shift();p.tail.push({x:p.x,y:p.y});
const dx=p.x-t.x,dy=p.y-t.y;
if(p.vy>0&&p.y>=t.y-5&&p.y<=t.y+17&&Math.abs(dx)<57&&dx*dx/2916+dy*dy/225<=1.2){s.won=true;s.active=false;s.spray=0;s.drops=[];s.score+=100+Math.max(0,(MAX-s.shots)*30);if(s.score>s.best){s.best=s.score;try{localStorage.setItem("pyee-best",s.best);}catch(_){}}splash(t.x,t.y,true);say("CLEAN HIT! Round cleared. Nearly professional.","good");hud();break;}
let blocked=false;for(const b of room().blocks)if(inside(p,b)){blocked=true;splash(p.x,p.y);break;}
if(blocked||(Math.abs(dx)<76&&p.y>t.y+12&&p.y<FLOOR-5)||p.y>FLOOR-5||p.x>W+20||p.x< -20||p.y>H+20)p.dead=true;}
s.drops=s.drops.filter(p=>!p.dead);for(const q of s.sprays){q.age+=dt;q.vy+=420*dt;q.x+=q.vx*dt;q.y+=q.vy*dt;}s.sprays=s.sprays.filter(q=>q.age<q.life&&q.y<H+20);
if(s.active&&s.spray<=0&&s.drops.length===0&&!s.won){s.active=false;if(s.shots>=MAX){s.over=true;say("Tank empty. Reset the round and try a different arc.","bad");}else say("Not quite. Change the angle or power and try again.","bad");hud();}
}
function box(x,y,w,h,r,fill,stroke){ctx.beginPath();ctx.roundRect(x,y,w,h,r);if(fill){ctx.fillStyle=fill;ctx.fill();}if(stroke){ctx.strokeStyle=stroke;ctx.stroke();}}
function background(){const g=ctx.createLinearGradient(0,0,0,FLOOR);g.addColorStop(0,"#182126");g.addColorStop(.65,"#263034");g.addColorStop(1,"#323a38");ctx.fillStyle=g;ctx.fillRect(0,0,W,H);ctx.save();ctx.globalAlpha=.25;ctx.strokeStyle="#a9b7ad";for(let y=0;y<FLOOR;y+=76){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(W,y);ctx.stroke();}for(let x=0;x<W;x+=108){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,FLOOR);ctx.stroke();}ctx.restore();const light=ctx.createRadialGradient(720,70,10,720,70,570);light.addColorStop(0,"#f4dfaa18");light.addColorStop(1,"#f4dfaa00");ctx.fillStyle=light;ctx.fillRect(0,0,W,FLOOR);ctx.fillStyle="#171d1e";ctx.fillRect(0,FLOOR,W,H-FLOOR);ctx.strokeStyle="#53605b";ctx.globalAlpha=.5;for(let x=0;x<W;x+=110){ctx.beginPath();ctx.moveTo(x,FLOOR);ctx.lineTo(x-55,H);ctx.stroke();}for(let y=FLOOR+30;y<H;y+=34){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(W,y);ctx.stroke();}ctx.globalAlpha=1;}
function toilet(){const t=target(),x=t.x,y=t.y,tx=x+37,ty=FLOOR-210;ctx.save();ctx.fillStyle="#00000055";ctx.beginPath();ctx.ellipse(x+3,FLOOR-2,104,13,0,0,Math.PI*2);ctx.fill();const tank=ctx.createLinearGradient(tx,ty,tx+96,ty+20);tank.addColorStop(0,"#aeb9b8");tank.addColorStop(.24,"#f6f8f3");tank.addColorStop(.7,"#d4ddda");tank.addColorStop(1,"#879492");box(tx,ty,90,137,12,tank,"#f7f8f2");box(tx+11,ty+12,68,7,3,"#ffffff80");const bowl=ctx.createLinearGradient(x-44,y+18,x+50,FLOOR);bowl.addColorStop(0,"#aeb9b6");bowl.addColorStop(.2,"#f7f8f3");bowl.addColorStop(.7,"#d7dfdc");bowl.addColorStop(1,"#8b9995");ctx.beginPath();ctx.moveTo(x-73,y+3);ctx.bezierCurveTo(x-68,y+36,x-63,FLOOR-32,x-40,FLOOR-12);ctx.quadraticCurveTo(x,FLOOR+8,x+46,FLOOR-12);ctx.bezierCurveTo(x+64,FLOOR-37,x+71,y+35,x+73,y+3);ctx.closePath();ctx.fillStyle=bowl;ctx.fill();ctx.strokeStyle="#f5f8f1";ctx.lineWidth=3;ctx.stroke();ctx.beginPath();ctx.ellipse(x,y+2,78,23,0,0,Math.PI*2);ctx.fillStyle="#f5f7f2";ctx.fill();ctx.strokeStyle="#899692";ctx.lineWidth=2;ctx.stroke();ctx.beginPath();ctx.ellipse(x,y,56,14,0,0,Math.PI*2);const water=ctx.createLinearGradient(0,y-14,0,y+14);water.addColorStop(0,"#203d3a");water.addColorStop(.5,"#54c8bd");water.addColorStop(1,"#1b7772");ctx.fillStyle=water;ctx.fill();ctx.strokeStyle="#778783";ctx.stroke();ctx.restore();}
function obstacles(){for(const b of room().blocks){ctx.save();ctx.fillStyle="#00000045";ctx.fillRect(b.x+6,b.y+b.h-1,b.w,7);if(b.t==="rolls"){for(let i=0;i<3;i++){const x=b.x+i*35;ctx.beginPath();ctx.ellipse(x+17,b.y+18,18,19,0,0,Math.PI*2);ctx.fillStyle="#edf0e8";ctx.fill();ctx.strokeStyle="#929f99";ctx.stroke();ctx.beginPath();ctx.ellipse(x+17,b.y+18,6,7,0,0,Math.PI*2);ctx.fillStyle="#6c7974";ctx.fill();ctx.fillStyle="#c4cec8";ctx.fillRect(x,b.y+35,34,42);}}else if(b.t==="shelf"){box(b.x,b.y,b.w,b.h,5,"#806d4e","#c1a16a");ctx.fillStyle="#d4b67b";ctx.fillRect(b.x+6,b.y+4,b.w-12,3);}else if(b.t==="cabinet"){const g=ctx.createLinearGradient(b.x,b.y,b.x+b.w,b.y);g.addColorStop(0,"#63716c");g.addColorStop(.5,"#a8b3aa");g.addColorStop(1,"#59665f");box(b.x,b.y,b.w,b.h,5,g,"#c1cbc0");}else box(b.x,b.y,b.w,b.h,7,"#b5a27f","#e0d2b0");ctx.restore();}const z=room().zone;if(z){ctx.save();ctx.globalAlpha=.15;ctx.fillStyle="#8ddad0";ctx.fillRect(z.x,z.y,z.w,z.h);ctx.globalAlpha=.65;ctx.strokeStyle="#b4eee3";ctx.setLineDash([5,9]);for(let i=0;i<4;i++){const y=z.y+46+i*54,d=(s.time*45+i*55)%80;ctx.beginPath();ctx.moveTo(z.x+d,y);ctx.lineTo(z.x+d+45,y);ctx.stroke();}ctx.restore();}}
function nozzle(){ctx.save();ctx.fillStyle="#00000055";ctx.beginPath();ctx.ellipse(O.x-15,FLOOR-1,62,10,0,0,Math.PI*2);ctx.fill();box(O.x-55,FLOOR-21,80,19,5,"#48534f","#8c9990");const m=ctx.createLinearGradient(O.x-15,O.y-34,O.x+10,O.y+18);m.addColorStop(0,"#d1d8d0");m.addColorStop(.45,"#596762");m.addColorStop(1,"#a9b4ac");ctx.lineWidth=15;ctx.lineCap="round";ctx.strokeStyle=m;ctx.beginPath();ctx.moveTo(O.x-20,O.y+60);ctx.lineTo(O.x-2,O.y+23);ctx.lineTo(O.x,O.y+2);ctx.stroke();ctx.lineWidth=7;ctx.strokeStyle="#e2bd4e";ctx.beginPath();ctx.moveTo(O.x,O.y+2);ctx.lineTo(O.x+18,O.y-7);ctx.stroke();ctx.beginPath();ctx.arc(O.x+19,O.y-8,7,0,Math.PI*2);ctx.fillStyle="#f6d969";ctx.fill();ctx.restore();}
function arc(){if(s.won||s.over||s.active)return;const a=s.angle*Math.PI/180,v=speed();ctx.save();ctx.fillStyle="#f5cc55";ctx.globalAlpha=s.aim?.9:.48;for(let t=.08;t<1.7;t+=.075){const x=O.x+Math.cos(a)*v*t,y=O.y-Math.sin(a)*v*t+.5*G*t*t;if(y>FLOOR||x>W)break;ctx.beginPath();ctx.arc(x,y,Math.max(1.1,2.3-t*.65),0,Math.PI*2);ctx.fill();}if(s.aim&&s.pointer){ctx.globalAlpha=.75;ctx.setLineDash([5,5]);ctx.beginPath();ctx.moveTo(O.x+19,O.y-8);ctx.lineTo(s.pointer.x,s.pointer.y);ctx.stroke();}ctx.restore();}
function stream(){
if(!s.active||s.drops.length===0)return;
const age=s.drops.reduce((oldest,p)=>Math.max(oldest,p.age),0);
if(age<=0.012)return;
const step=1/180,points=[{x:O.x+19,y:O.y-8}];
let x=O.x+19,y=O.y-8,vx=Math.cos(s.shotAngle*Math.PI/180)*s.shotSpeed,vy=-Math.sin(s.shotAngle*Math.PI/180)*s.shotSpeed;
const z=room().zone,t=target();
for(let elapsed=0;elapsed<age;elapsed+=step){
if(z&&x>=z.x&&x<=z.x+z.w&&y>=z.y&&y<=z.y+z.h)vx+=room().wind*step;
vy+=G*step;x+=vx*step;y+=vy*step;
const hitBlock=room().blocks.some(b=>x>=b.x&&x<=b.x+b.w&&y>=b.y&&y<=b.y+b.h);
const hitBowl=Math.abs(x-t.x)<57&&y>=t.y-5&&y<=t.y+17;
if(hitBlock||hitBowl||y>FLOOR-5||x>W+12)break;
const progress=elapsed/Math.max(age,0.01);
const wobble=Math.sin(elapsed*44+s.time*15)*(.45+progress*.65);
points.push({x,y:y+wobble});
}
if(points.length<2)return;
const path=()=>{ctx.beginPath();ctx.moveTo(points[0].x,points[0].y);for(let i=1;i<points.length;i++)ctx.lineTo(points[i].x,points[i].y);};
ctx.save();ctx.lineCap="round";ctx.lineJoin="round";
const fade=clamp((points.length-1)/10,0,1);
ctx.globalAlpha=.68*fade;path();ctx.strokeStyle="#d99827";ctx.lineWidth=13;ctx.stroke();
ctx.globalAlpha=.96*fade;path();const liquid=ctx.createLinearGradient(O.x,O.y-5,points[points.length-1].x,points[points.length-1].y);liquid.addColorStop(0,"#fff0a0");liquid.addColorStop(.28,"#f4cf55");liquid.addColorStop(.72,"#e9b638");liquid.addColorStop(1,"#ffe88b");ctx.strokeStyle=liquid;ctx.lineWidth=7.2;ctx.stroke();
ctx.globalAlpha=.82*fade;path();ctx.strokeStyle="#fff4bd";ctx.lineWidth=2.1;ctx.stroke();
ctx.globalAlpha=.52*fade;ctx.setLineDash([8,15]);ctx.lineDashOffset=-s.time*110;path();ctx.strokeStyle="#fff9d5";ctx.lineWidth=1.25;ctx.stroke();
ctx.restore();
}
function effects(){for(const p of s.drops){ctx.save();if(p.tail.length>1){ctx.beginPath();ctx.moveTo(p.tail[0].x,p.tail[0].y);for(let i=1;i<p.tail.length;i++)ctx.lineTo(p.tail[i].x,p.tail[i].y);ctx.strokeStyle="#f1c64e70";ctx.lineWidth=2;ctx.stroke();}const g=ctx.createRadialGradient(p.x-1,p.y-1,.3,p.x,p.y,p.r*2.5);g.addColorStop(0,"#fff4bd");g.addColorStop(.35,"#f5d65e");g.addColorStop(1,"#dc9f23");ctx.fillStyle=g;ctx.beginPath();ctx.ellipse(p.x,p.y,p.r*.8,p.r*1.35,-.18,0,Math.PI*2);ctx.fill();ctx.restore();}for(const q of s.sprays){ctx.globalAlpha=clamp(1-q.age/q.life,0,1);ctx.fillStyle="#f3d35d";ctx.beginPath();ctx.arc(q.x,q.y,q.r*clamp(1-q.age/q.life,0,1),0,Math.PI*2);ctx.fill();ctx.globalAlpha=1;}}
function overlay(){if(!s.won&&!s.over&&!s.done)return;ctx.fillStyle="#080d0dc9";ctx.fillRect(0,0,W,H);ctx.textAlign="center";ctx.fillStyle=s.over?"#f08b6d":"#f5d36a";ctx.font="800 43px 'Unbounded',sans-serif";ctx.fillText(s.done?"CAMPAIGN COMPLETE":s.won?"BULLSEYE!":"OUT OF JUICE",W/2,H/2-21);ctx.fillStyle="#d4ddd5";ctx.font="11px monospace";ctx.fillText(s.done?"ALL SIX ROOMS CLEARED. LEGENDARY AIM.":s.won?"A CLEAN LANDING. ROUND "+(s.room+1)+" CLEARED.":"THE TANK IS EMPTY. GIVE IT ANOTHER GO.",W/2,H/2+18);ctx.fillStyle="#9eaaa1";ctx.font="9px monospace";ctx.fillText(s.done?"REPLAY THIS ROUND OR ENJOY YOUR GLORY":s.won?"USE NEXT ROUND BELOW TO KEEP GOING":"USE RETRY ROUND BELOW TO RESET YOUR SHOTS",W/2,H/2+47);}
function draw(){background();obstacles();stream();toilet();nozzle();arc();effects();const t=target();ctx.fillStyle="#c8d5cc";ctx.font="700 8px monospace";ctx.fillText("TARGET / "+String(s.room+1).padStart(2,"0"),t.x-39,FLOOR-238);if(room().zone){ctx.fillStyle="#9de2d8";ctx.fillText("CROSSWIND",490,170);}overlay();}
function frame(now){if(!s.last)s.last=now;const dt=Math.min(.033,Math.max(0,(now-s.last)/1000));s.last=now;if(!document.hidden)update(dt);draw();requestAnimationFrame(frame);}
sync();hud();draw();document.addEventListener("visibilitychange",()=>{s.last=0;});requestAnimationFrame(frame);
})();