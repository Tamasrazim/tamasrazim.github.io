(function(root,factory){
"use strict";
const api=factory();
if(typeof module==="object"&&module.exports) module.exports=api;
else root.PYEE_CORE=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
"use strict";
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
function targetAt(room,time,floor=530){return{x:room.x+(room.move?Math.sin(time*room.move)*room.amp:0),y:floor-75+(room.yAmp?Math.sin(time*room.move*.73+.8)*room.yAmp:0),rx:room.rx,ry:room.ry};}
function blocksAt(room,time){return room.blocks.map(b=>({...b,x:b.x+(b.moveX?Math.sin(time*(b.rate||1)+(b.phase||0))*b.moveX:0),y:b.y+(b.moveY?Math.sin(time*(b.rate||1)+(b.phase||0))*b.moveY:0)}));}
function windAt(room,x,y,time){let ax=0,ay=0;for(const z of room.zones){if(x>=z.x&&x<=z.x+z.w&&y>=z.y&&y<=z.y+z.h){const gust=.78+.22*Math.sin(time*3.6+(z.phase||0));ax+=z.wind*gust;ay+=(z.lift||0)*gust;}}return{x:ax,y:ay};}
function inside(point,block){return point.x>=block.x&&point.x<=block.x+block.w&&point.y>=block.y&&point.y<=block.y+block.h;}
function hitsTarget(point,target){const dx=(point.x-target.x)/(target.rx+4),dy=(point.y-target.y)/(target.ry+4);return point.vy>0&&point.y>=target.y-target.ry-3&&point.y<=target.y+target.ry+7&&dx*dx+dy*dy<=1;}
function sweptHitsTarget(previous,current,target){
if(current.vy<=0)return false;
const rx=target.rx+4,ry=target.ry+4,x=(previous.x-target.x)/rx,y=(previous.y-target.y)/ry;
const dx=(current.x-previous.x)/rx,dy=(current.y-previous.y)/ry,a=dx*dx+dy*dy,c=x*x+y*y-1;
if(c<=0)return true;
if(a===0)return false;
const b=2*(x*dx+y*dy),discriminant=b*b-4*a*c;
if(discriminant<0)return false;
const root=Math.sqrt(discriminant),entry=(-b-root)/(2*a),exit=(-b+root)/(2*a);
return exit>=0&&entry<=1;
}
function stepProjectile(point,room,time,dt,gravity=700){const wind=windAt(room,point.x,point.y,time),vx=point.vx+wind.x*dt,vy=point.vy+(gravity+wind.y)*dt;return{x:point.x+vx*dt,y:point.y+vy*dt,vx,vy};}
function scoreForClear(shotsUsed,roomIndex){return 100+Math.max(0,(4-shotsUsed)*45)+Math.max(0,10-roomIndex)*8;}
function starsForClear(shotsUsed){return shotsUsed===1?3:shotsUsed===2?2:1;}
function defaultSave(){return{schema:1,unlocked:0,resumeRoom:0,completed:false,score:0,best:0,bestByRoom:Array(10).fill(0),stars:Array(10).fill(0),sound:true};}
function safeInteger(value,fallback=0){const number=Number(value);return Number.isFinite(number)?Math.max(0,Math.min(Number.MAX_SAFE_INTEGER,Math.floor(number))):fallback;}
function normalizeSave(value){
const save=defaultSave();
if(!value||value.schema!==1)return save;
save.unlocked=clamp(safeInteger(value.unlocked),0,9);
save.resumeRoom=clamp(safeInteger(value.resumeRoom),0,save.unlocked);
save.completed=value.completed===true&&save.unlocked===9;
save.score=safeInteger(value.score);
save.best=safeInteger(value.best);
save.bestByRoom=Array.from({length:10},(_,i)=>safeInteger(value.bestByRoom&&value.bestByRoom[i]));
save.stars=Array.from({length:10},(_,i)=>clamp(safeInteger(value.stars&&value.stars[i]),0,3));
save.sound=value.sound!==false;
return save;
}
function startNewCampaign(value){const save=normalizeSave(value);save.unlocked=0;save.resumeRoom=0;save.completed=false;save.score=0;return save;}
function recordRoomClear(value,roomIndex,shotsUsed){
const save=normalizeSave(value),index=clamp(safeInteger(roomIndex),0,9),shots=clamp(safeInteger(shotsUsed,4),1,4);
const earned=scoreForClear(shots,index),stars=starsForClear(shots);
save.score=safeInteger(save.score+earned);
save.best=Math.max(save.best,save.score);
save.bestByRoom[index]=Math.max(save.bestByRoom[index],earned);
save.stars[index]=Math.max(save.stars[index],stars);
save.unlocked=Math.max(save.unlocked,Math.min(9,index+1));
save.resumeRoom=Math.min(9,index+1);
save.completed=index===9;
return{progress:save,scoreEarned:earned,starsEarned:stars};
}
return Object.freeze({clamp,targetAt,blocksAt,windAt,inside,hitsTarget,sweptHitsTarget,stepProjectile,scoreForClear,starsForClear,defaultSave,normalizeSave,startNewCampaign,recordRoomClear,constants:Object.freeze({worldWidth:1100,worldHeight:620,floor:530,gravity:700,fixedStep:1/120,maxShots:4,baseSpeed:320,powerSpeed:4.4,angleMin:8,angleMax:62,powerMin:25,powerMax:100})});
});
