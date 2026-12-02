(function(root){
"use strict";
const levels=[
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
if(typeof module==="object"&&module.exports) module.exports=levels;
else root.PYEE_LEVELS=levels;
})(typeof globalThis!=="undefined"?globalThis:this);
