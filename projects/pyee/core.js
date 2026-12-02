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
function stepProjectile(point,room,time,dt,gravity=700){const wind=windAt(room,point.x,point.y,time),vx=point.vx+wind.x*dt,vy=point.vy+(gravity+wind.y)*dt;return{x:point.x+vx*dt,y:point.y+vy*dt,vx,vy};}
function scoreForClear(shotsUsed,roomIndex){return 100+Math.max(0,(4-shotsUsed)*45)+Math.max(0,10-roomIndex)*8;}
function starsForClear(shotsUsed){return shotsUsed===1?3:shotsUsed===2?2:1;}
return Object.freeze({clamp,targetAt,blocksAt,windAt,inside,hitsTarget,stepProjectile,scoreForClear,starsForClear,constants:Object.freeze({worldWidth:1100,worldHeight:620,floor:530,gravity:700,fixedStep:1/120,maxShots:4,baseSpeed:320,powerSpeed:4.4,angleMin:8,angleMax:62,powerMin:25,powerMax:100})});
});
