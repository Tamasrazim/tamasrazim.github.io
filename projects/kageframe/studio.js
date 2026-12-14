import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

const canvas = document.getElementById("stage");
const loading = document.getElementById("stageLoading");
const statusNode = document.getElementById("stageStatus");
const sceneReadout = document.getElementById("sceneReadout");
const fpsReadout = document.getElementById("fpsReadout");
const modelStatus = document.getElementById("modelStatus");
const modelMetric = document.getElementById("modelMetric");
const timeline = document.getElementById("timeline");
const timeReadout = document.getElementById("timeReadout");
const powerInput = document.getElementById("power");
const powerValue = document.getElementById("powerValue");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x09080e);
scene.fog = new THREE.FogExp2(0x09080e, 0.045);
const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 80);
camera.position.set(4.4, 3.2, 7.4);
const renderer = new THREE.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:"high-performance"});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1,1.6));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;

const hemi = new THREE.HemisphereLight(0xb8a8d8,0x19131e,2.0);
scene.add(hemi);
const key = new THREE.DirectionalLight(0xffe5ed,3.2);
key.position.set(4,7,4);key.castShadow=true;key.shadow.mapSize.set(1024,1024);key.shadow.camera.left=-5;key.shadow.camera.right=5;key.shadow.camera.top=6;key.shadow.camera.bottom=-4;scene.add(key);
const rim = new THREE.PointLight(0x8b63ff,32,12,2);rim.position.set(-3,3,-2);scene.add(rim);
const redRim = new THREE.PointLight(0xff365e,18,10,2);redRim.position.set(3,2,-3);scene.add(redRim);

const floor = new THREE.Mesh(new THREE.CircleGeometry(8,64),new THREE.MeshStandardMaterial({color:0x15121b,roughness:.82,metalness:.15}));
floor.rotation.x=-Math.PI/2;floor.position.y=-.055;floor.receiveShadow=true;scene.add(floor);
const grid = new THREE.GridHelper(18,36,0x40324e,0x211d29);grid.position.y=-.045;scene.add(grid);
const platform = new THREE.Mesh(new THREE.CylinderGeometry(1.75,1.92,.13,64),new THREE.MeshStandardMaterial({color:0x17131f,metalness:.45,roughness:.45}));
platform.position.y=.015;platform.receiveShadow=true;platform.castShadow=true;scene.add(platform);
const platformRing = new THREE.Mesh(new THREE.TorusGeometry(1.79,.012,6,100),new THREE.MeshBasicMaterial({color:0x8b70b7,transparent:true,opacity:.7}));
platformRing.rotation.x=Math.PI/2;platformRing.position.y=.09;scene.add(platformRing);

const stageRoot = new THREE.Group();scene.add(stageRoot);
const clock = new THREE.Clock();
const state = {time:0,idleTime:0,sequencePreview:false,playing:false,sequenceStart:0,selectedSpell:"lightning",power:.72,model:null,mixer:null,clipAction:null,external:false,drag:false,lastX:0,lastY:0,yaw:.35,pitch:.12,distance:8.2,shake:0,shakePower:0,spellPulse:0,recording:false,frameCount:0,fpsTime:0,fps:0,soundEnabled:true,audio:null,mediaRecorder:null,recordChunks:[]};
const effects = [];
const tempV = new THREE.Vector3();

function material(color,roughness=.5,metalness=.05){return new THREE.MeshStandardMaterial({color,roughness,metalness});}
function capsuleBetween(parent,a,b,radius,mat){const start=new THREE.Vector3(...a),end=new THREE.Vector3(...b),delta=end.clone().sub(start);const mesh=new THREE.Mesh(new THREE.CylinderGeometry(radius,radius,delta.length(),10),mat);mesh.position.copy(start).add(end).multiplyScalar(.5);mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize());mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);const joint=new THREE.Mesh(new THREE.SphereGeometry(radius,12,10),mat);joint.position.copy(start);joint.castShadow=true;parent.add(joint);return mesh;}
function makeLimb(parent,upper,lower,radius,mat){const pivot=new THREE.Group();pivot.position.set(...upper);parent.add(pivot);const len=new THREE.Vector3(...lower).distanceTo(new THREE.Vector3(...upper));const limb=new THREE.Mesh(new THREE.CylinderGeometry(radius*.78,radius,len,12),mat);limb.position.y=-len/2;limb.castShadow=true;pivot.add(limb);const joint=new THREE.Mesh(new THREE.SphereGeometry(radius*1.08,14,12),mat);joint.position.y=-len;joint.castShadow=true;pivot.add(joint);return pivot;}
function makeFighter(){
 const root=new THREE.Group();root.name="KageframeProceduralFighter";
 const ink=material(0x17141f,.7),cloth=material(0x25202e,.85),dark=material(0x0b0a10,.82),skin=material(0xe4b7a7,.7),hair=material(0x17131f,.42,.18),accent=material(0x9b78dc,.35,.45),eye=material(0x17101c,.3),metal=material(0x777184,.3,.8);
 const hips=new THREE.Group();hips.position.y=1.02;root.add(hips);
 const pelvis=new THREE.Mesh(new THREE.BoxGeometry(.56,.35,.34),cloth);pelvis.castShadow=true;hips.add(pelvis);
 const torso=new THREE.Group();torso.position.y=.18;hips.add(torso);
 const chest=new THREE.Mesh(new THREE.CapsuleGeometry(.34,.56,5,12),cloth);chest.scale.set(1,.92,.72);chest.castShadow=true;torso.add(chest);
 const chestPlate=new THREE.Mesh(new THREE.BoxGeometry(.48,.52,.055),ink);chestPlate.position.set(0,.04,.25);chestPlate.rotation.z=-.05;torso.add(chestPlate);
 const collar=new THREE.Mesh(new THREE.TorusGeometry(.22,.055,8,24),dark);collar.position.set(0,.37,.02);collar.rotation.x=Math.PI/2;torso.add(collar);
 const sash=new THREE.Mesh(new THREE.BoxGeometry(.62,.075,.39),accent);sash.position.set(0,-.19,.02);sash.rotation.z=-.07;torso.add(sash);
 const neck=new THREE.Mesh(new THREE.CylinderGeometry(.095,.11,.2,12),skin);neck.position.y=.56;torso.add(neck);
 const headPivot=new THREE.Group();headPivot.position.set(0,.76,.02);torso.add(headPivot);
 const face=new THREE.Mesh(new THREE.SphereGeometry(.235,24,20),skin);face.scale.set(.84,1.12,.8);face.castShadow=true;headPivot.add(face);
 const jaw=new THREE.Mesh(new THREE.SphereGeometry(.17,20,16),skin);jaw.position.set(0,-.11,.04);jaw.scale.set(.9,.7,.82);headPivot.add(jaw);
 const hairCap=new THREE.Mesh(new THREE.SphereGeometry(.25,20,16),hair);hairCap.position.set(0,.11,-.015);hairCap.scale.set(1.02,.72,.96);headPivot.add(hairCap);
 for(let i=0;i<9;i++){const a=(i/8)*Math.PI-.18;const spike=new THREE.Mesh(new THREE.ConeGeometry(.085,.31,7),hair);spike.position.set(Math.sin(a)*.19,.19+Math.cos(a)*.05,.015);spike.rotation.z=-Math.sin(a)*.55;spike.rotation.x=-.22;headPivot.add(spike);}
 for(const x of [-.085,.085]){const eyeMesh=new THREE.Mesh(new THREE.SphereGeometry(.035,12,10),eye);eyeMesh.position.set(x,.015,.185);eyeMesh.scale.set(1.25,.48,.5);headPivot.add(eyeMesh);const glint=new THREE.Mesh(new THREE.SphereGeometry(.009,8,8),material(0xffffff));glint.position.set(x-.008,.022,.202);headPivot.add(glint);}
 const browMat=material(0x30202a);for(const x of [-.09,.09]){const brow=new THREE.Mesh(new THREE.BoxGeometry(.09,.018,.025),browMat);brow.position.set(x,.075,.19);brow.rotation.z=x>0?.12:-.12;headPivot.add(brow);}
 const scarf=new THREE.Mesh(new THREE.ConeGeometry(.18,.85,8),accent);scarf.position.set(-.32,.3,-.13);scarf.rotation.z=-1.2;scarf.rotation.x=-.5;torso.add(scarf);
 const armL=makeLimb(torso,[-.38,.33,0],[-.43,-.13,.02],.105,cloth);
 const armR=makeLimb(torso,[.38,.33,0],[.44,-.13,.02],.105,cloth);
 const foreL=makeLimb(armL,[0,-.42,0],[.08,-.39,.08],.075,ink);
 const foreR=makeLimb(armR,[0,-.42,0],[-.08,-.39,.08],.075,ink);
 const handL=new THREE.Mesh(new THREE.SphereGeometry(.085,12,10),skin);handL.position.set(.08,-.82,.08);armL.add(handL);
 const handR=new THREE.Mesh(new THREE.SphereGeometry(.085,12,10),skin);handR.position.set(-.08,-.82,.08);armR.add(handR);
 const legL=makeLimb(hips,[-.17,-.12,0],[-.2,-.58,.01],.14,dark);
 const legR=makeLimb(hips,[.17,-.12,0],[.2,-.58,.01],.14,dark);
 const shinL=makeLimb(legL,[0,-.54,0],[0,-.49,.02],.105,cloth);
 const shinR=makeLimb(legR,[0,-.54,0],[0,-.49,.02],.105,cloth);
 const bootMat=material(0x09080c,.55,.15);
 for(const x of [-.2,.2]){const boot=new THREE.Mesh(new THREE.BoxGeometry(.25,.16,.39),bootMat);boot.position.set(x,-1.02,.08);boot.castShadow=true;hips.add(boot);}
 const shoulderL=new THREE.Mesh(new THREE.SphereGeometry(.16,14,12),ink);shoulderL.position.set(-.39,.33,0);torso.add(shoulderL);
 const shoulderR=shoulderL.clone();shoulderR.position.x=.39;torso.add(shoulderR);
 const belt=new THREE.Mesh(new THREE.TorusGeometry(.29,.035,7,32),metal);belt.position.y=-.16;belt.rotation.x=Math.PI/2;hips.add(belt);
 const weapon=new THREE.Group();weapon.position.set(.0,-.78,.06);armR.add(weapon);
 const grip=new THREE.Mesh(new THREE.CylinderGeometry(.025,.025,.38,8),dark);grip.position.y=-.05;weapon.add(grip);
 const guard=new THREE.Mesh(new THREE.BoxGeometry(.24,.035,.07),metal);guard.position.y=.15;weapon.add(guard);
 const blade=new THREE.Mesh(new THREE.BoxGeometry(.045,.92,.025),material(0xcbd2e5,.22,.85));blade.position.y=.62;blade.castShadow=true;weapon.add(blade);
 const bladeGlow=new THREE.Mesh(new THREE.BoxGeometry(.012,.88,.034),new THREE.MeshBasicMaterial({color:0xb6a2ff}));bladeGlow.position.set(0,.62,.02);weapon.add(bladeGlow);
 root.userData={hips,torso,headPivot,armL,armR,foreL,foreR,legL,legR,shinL,shinR,weapon,baseY:0};
 root.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});
 return root;
}

function disposeObject(obj){obj.traverse(child=>{if(child.geometry)child.geometry.dispose();if(child.material){const mats=Array.isArray(child.material)?child.material:[child.material];mats.forEach(m=>m.dispose());}});}
function installModel(object,animations=[]){
 if(state.model){stageRoot.remove(state.model);disposeObject(state.model);}
 state.model=object;state.external=object.userData.external===true;state.mixer=null;state.clipAction=null;
 object.position.set(0,0,0);object.scale.setScalar(1);stageRoot.add(object);
 if(animations.length){state.mixer=new THREE.AnimationMixer(object);state.clipAction=state.mixer.clipAction(animations[0]);state.clipAction.play();modelStatus.textContent="Loaded "+animations.length+" animation clip(s). First clip is playing; the fight controls still trigger the stage effects.";modelMetric.textContent="GLB / "+animations.length+" CLIPS";}
 else if(state.external){modelStatus.textContent="Model loaded. No embedded animation clips were found; import a rigged animated GLB for skeletal motion.";modelMetric.textContent="CUSTOM GLB";}
 else{modelMetric.textContent="BUILT-IN";}
 const box=new THREE.Box3().setFromObject(object);const size=box.getSize(new THREE.Vector3());const center=box.getCenter(new THREE.Vector3());object.position.x-=center.x;object.position.z-=center.z;object.position.y-=box.min.y;
 const height=Math.max(size.y,.1);object.scale.setScalar(2.85/height);
}
const defaultFighter=makeFighter();installModel(defaultFighter);

function makeCircle(color,opacity=.8){const group=new THREE.Group();const mat=new THREE.MeshBasicMaterial({color,transparent:true,opacity,side:THREE.DoubleSide,depthWrite:false});const outer=new THREE.Mesh(new THREE.TorusGeometry(1,.012,6,96),mat);outer.rotation.x=Math.PI/2;group.add(outer);const inner=new THREE.Mesh(new THREE.TorusGeometry(.72,.006,4,80),mat.clone());inner.rotation.x=Math.PI/2;group.add(inner);for(let i=0;i<12;i++){const mark=new THREE.Mesh(new THREE.BoxGeometry(.025,.012,.18),mat.clone());const a=i*Math.PI/6;mark.position.set(Math.cos(a)*.86,.008,Math.sin(a)*.86);mark.rotation.y=-a;group.add(mark);}return group;}
const spellCircle=makeCircle(0xa78bfa,.75);spellCircle.position.y=.12;spellCircle.visible=true;
const effectsRoot=new THREE.Group();scene.add(effectsRoot);
function addEffect(object,duration,update){effectsRoot.add(object);effects.push({object,life:0,duration,update});}
function makeBurst(color,count=36,spread=1.2,speed=2.2){
 count=Math.max(8,Math.round(count*(.55+state.power*.75)));speed*=.7+state.power*.65;
 const group=new THREE.Group();const particles=[];
 for(let i=0;i<count;i++){const mesh=new THREE.Mesh(new THREE.IcosahedronGeometry(.025+Math.random()*.035,0),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.95}));mesh.position.set((Math.random()-.5)*.18,(Math.random()-.5)*.18,(Math.random()-.5)*.18);group.add(mesh);const d=new THREE.Vector3(Math.random()-.5,Math.random()-.15,Math.random()-.5).normalize();particles.push({mesh,velocity:d.multiplyScalar(speed*(.45+Math.random()*.8)),spin:(Math.random()-.5)*8});}
 addEffect(group,1.15,(e,dt)=>{for(const p of particles){p.mesh.position.addScaledVector(p.velocity,dt);p.velocity.y-=2.8*dt;p.mesh.rotation.x+=p.spin*dt;p.mesh.scale.multiplyScalar(Math.max(.1,1-dt*1.6));}group.scale.setScalar(1+e.life*.2);});
}
function makeShockwave(color=0xbca6ff){
 const ring=new THREE.Mesh(new THREE.TorusGeometry(.5,.035,8,64),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.95,depthWrite:false}));ring.rotation.x=Math.PI/2;ring.position.set(0,.15,.25);addEffect(ring,.8,(e)=>{const t=e.life/e.duration;ring.scale.setScalar(.5+t*(3.2+state.power*2.5));ring.material.opacity=1-t;ring.position.y=.15+t*.25;});
}
function makeLightning(color=0xc6b5ff){
 const group=new THREE.Group();const lines=[];
 for(let branch=0;branch<7;branch++){const pts=[];let x=(Math.random()-.5)*1.3,z=(Math.random()-.5)*.5;pts.push(new THREE.Vector3(x,2.6,z));for(let i=1;i<8;i++){x+=(Math.random()-.5)*.42;z+=(Math.random()-.5)*.3;pts.push(new THREE.Vector3(x,2.6-i*.34,z));}const geo=new THREE.BufferGeometry().setFromPoints(pts);const line=new THREE.Line(geo,new THREE.LineBasicMaterial({color,transparent:true,opacity:.9}));group.add(line);lines.push(line);}
 addEffect(group,.42,(e)=>{const t=e.life/e.duration;group.children.forEach((line,i)=>line.material.opacity=(1-t)*(Math.sin(e.life*80+i)*.25+.7));});
}
function castSpell(){
 const colorMap={lightning:0xbda9ff,fire:0xff5a38,arcane:0x75d8ff,void:0x9a5aff};
 const color=colorMap[state.selectedSpell]||0xbda9ff;
 const sigil=spellCircle.clone();sigil.position.y=.12;sigil.scale.setScalar(.45);sigil.children.forEach(child=>child.material.color.setHex(color));
 addEffect(sigil,1.8,(e)=>{const t=e.life/e.duration;e.object.scale.setScalar(.45+t*(1.1+state.power*.9));e.object.rotation.y=t*5;e.object.children.forEach(c=>c.material.opacity=.85*(1-t));});
 if(state.selectedSpell==="lightning"){makeLightning(color);makeBurst(color,48,1.2,3.2);}
 if(state.selectedSpell==="fire"){makeBurst(color,70,1.5,2.5);makeShockwave(color);}
 if(state.selectedSpell==="arcane"){makeBurst(color,55,1.4,2.0);makeShockwave(color);}
 if(state.selectedSpell==="void"){makeBurst(color,45,1.1,1.8);makeShockwave(color);}
 state.shake=.45;state.shakePower=.13;state.spellPulse=1;
 playSound("magic");
}
function swordClash(){
 makeLightning(0xffd5df);makeBurst(0xffd5df,38,1.1,3.8);makeShockwave(0xff8da2);state.shake=.35;state.shakePower=.12;playSound("slash");setTimeout(()=>playSound("impact"),120);
}
function hitImpact(){makeBurst(0xffa0b2,54,1.3,3.6);makeShockwave(0xff5c79);state.shake=.32;state.shakePower=.16;playSound("impact");}

function ensureAudio(){
 if(state.audio)return state.audio;
 const AudioContextClass=window.AudioContext||window.webkitAudioContext;
 if(!AudioContextClass)return null;
 const ctx=new AudioContextClass();const master=ctx.createGain();master.gain.value=.68;master.connect(ctx.destination);
 const recordDest=ctx.createMediaStreamDestination();master.connect(recordDest);
 state.audio={ctx,master,recordDest,noise:null};
 const buffer=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate);const data=buffer.getChannelData(0);for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;state.audio.noise=buffer;
 return state.audio;
}
function playSound(type){
 if(!state.soundEnabled)return;
 const audio=ensureAudio();if(!audio)return;const ctx=audio.ctx;if(ctx.state==="suspended")ctx.resume();
 const now=ctx.currentTime;
 const osc=(freq,endFreq,duration,wave,gain,delay=0)=>{const o=ctx.createOscillator(),g=ctx.createGain();o.type=wave;o.frequency.setValueAtTime(freq,now+delay);o.frequency.exponentialRampToValueAtTime(Math.max(20,endFreq),now+delay+duration);g.gain.setValueAtTime(.0001,now+delay);g.gain.exponentialRampToValueAtTime(gain,now+delay+.012);g.gain.exponentialRampToValueAtTime(.0001,now+delay+duration);o.connect(g);g.connect(audio.master);o.start(now+delay);o.stop(now+delay+duration+.03);};
 const noise=(duration,frequency,q,gain,delay=0)=>{const src=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),g=ctx.createGain();src.buffer=audio.noise;filter.type="lowpass";filter.frequency.setValueAtTime(frequency,now+delay);filter.Q.value=q;g.gain.setValueAtTime(gain,now+delay);g.gain.exponentialRampToValueAtTime(.0001,now+delay+duration);src.connect(filter);filter.connect(g);g.connect(audio.master);src.start(now+delay);src.stop(now+delay+duration);};
 if(type==="slash"){noise(.24,6800,1,.28);osc(560,75,.22,"sawtooth",.18);osc(110,42,.18,"sine",.2,.02);}
 if(type==="impact"){noise(.42,900,1.2,.48);osc(95,28,.38,"sine",.42);osc(220,55,.12,"triangle",.15);}
 if(type==="magic"){osc(110,680,.65,"sine",.2);osc(220,930,.8,"triangle",.11,.04);osc(55,165,.72,"sawtooth",.08,.08);noise(.45,3400,2,.1,.12);}
}
function updateFighter(t){
 if(!state.model||state.external)return;
 const u=state.model.userData;if(!u.hips)return;
 const idle=Math.sin(t*2.2),breath=Math.sin(t*2.8);
 u.hips.position.y=1.02+breath*.025;u.torso.rotation.z=idle*.025;u.torso.rotation.x=Math.sin(t*1.4)*.025;
 u.headPivot.rotation.y=Math.sin(t*1.1)*.08;u.headPivot.rotation.x=Math.sin(t*1.7)*.025;
 u.armL.rotation.x=-.28+Math.sin(t*2.1)*.06;u.armL.rotation.z=.13+Math.sin(t*1.7)*.05;
 u.armR.rotation.x=-.42+Math.sin(t*1.8+.8)*.07;u.armR.rotation.z=-.18+Math.sin(t*1.9)*.05;
 u.legL.rotation.x=Math.sin(t*1.9)*.025;u.legR.rotation.x=-Math.sin(t*1.9)*.025;
 if(state.sequencePreview){
  const p=Math.min(1,Math.max(0,(state.time-state.sequenceStart)/8));
  const attack=Math.max(0,Math.min(1,(p-.22)/.16));
  const recovery=Math.max(0,Math.min(1,(p-.58)/.18));
  u.hips.position.z=-attack*.9+recovery*.9;
  u.torso.rotation.y=-attack*.7+recovery*.45;
  u.torso.rotation.x=-attack*.22;
  u.armR.rotation.x=-.4-attack*2.1+recovery*.9;
  u.armR.rotation.z=-.2-attack*.8;
  u.armL.rotation.x=-.2+attack*1.1;
  u.legR.rotation.x=-attack*.9+recovery*.3;
  u.legL.rotation.x=attack*.45;
  if(state.playing&&p>.36&&p<.42&&!state.sequenceSlash){state.sequenceSlash=true;swordClash();}
  if(state.playing&&p>.63&&p<.69&&!state.sequenceSpell){state.sequenceSpell=true;castSpell();}
  if(state.playing&&p>.82&&p<.88&&!state.sequenceImpact){state.sequenceImpact=true;hitImpact();}
 }
}
function updateEffects(dt){for(let i=effects.length-1;i>=0;i--){const e=effects[i];e.life+=dt;e.update(e,dt);if(e.life>=e.duration){effectsRoot.remove(e.object);disposeObject(e.object);effects.splice(i,1);}}}
function updateCamera(dt){
 const target=new THREE.Vector3(0,1.25,0);const cp=Math.max(-.3,Math.min(.8,state.pitch));camera.position.set(target.x+Math.sin(state.yaw)*Math.cos(cp)*state.distance,target.y+Math.sin(cp)*state.distance,target.z+Math.cos(state.yaw)*Math.cos(cp)*state.distance);
 if(state.shake>0){state.shake=Math.max(0,state.shake-dt);const n=state.shakePower*(state.shake/.45);camera.position.x+=(Math.random()-.5)*n;camera.position.y+=(Math.random()-.5)*n;camera.position.z+=(Math.random()-.5)*n;}
 camera.lookAt(target);
}
function resize(){const w=canvas.clientWidth||800,h=canvas.clientHeight||500;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();}
new ResizeObserver(resize).observe(canvas.parentElement);resize();

canvas.addEventListener("pointerdown",e=>{state.drag=true;state.lastX=e.clientX;state.lastY=e.clientY;canvas.setPointerCapture(e.pointerId);});
canvas.addEventListener("pointermove",e=>{if(!state.drag)return;state.yaw-=(e.clientX-state.lastX)*.006;state.pitch+=(e.clientY-state.lastY)*.004;state.lastX=e.clientX;state.lastY=e.clientY;});
canvas.addEventListener("pointerup",()=>state.drag=false);canvas.addEventListener("pointercancel",()=>state.drag=false);
canvas.addEventListener("wheel",e=>{e.preventDefault();state.distance=Math.max(4.5,Math.min(13,state.distance+e.deltaY*.008));},{passive:false});

function setStatus(text){statusNode.textContent=text;sceneReadout.textContent=text;}
function playSequence(){
 state.time=0;state.sequenceStart=0;state.sequencePreview=true;state.playing=true;state.sequenceSlash=false;state.sequenceSpell=false;state.sequenceImpact=false;timeline.value=0;setStatus("SEQUENCE / PLAYING");playSound("magic");
}
document.getElementById("sequenceBtn").addEventListener("click",playSequence);
document.getElementById("slashBtn").addEventListener("click",()=>{swordClash();setStatus("SWORD / CLASH");});
document.getElementById("spellBtn").addEventListener("click",()=>{castSpell();setStatus("ABILITY / "+state.selectedSpell.toUpperCase());});
document.getElementById("resetBtn").addEventListener("click",()=>{state.playing=false;state.sequencePreview=false;state.time=0;timeline.value=0;state.yaw=.35;state.pitch=.12;state.distance=8.2;state.sequenceSlash=state.sequenceSpell=state.sequenceImpact=false;setStatus("SCENE READY");});
timeline.addEventListener("input",()=>{state.playing=false;state.sequencePreview=true;state.time=Number(timeline.value);timeReadout.textContent="00:"+String(Math.floor(state.time)).padStart(2,"0")+" / 00:08";setStatus("TIMELINE / SCRUB");});
document.querySelectorAll("[data-spell]").forEach(button=>button.addEventListener("click",()=>{document.querySelectorAll("[data-spell]").forEach(b=>b.classList.remove("is-selected"));button.classList.add("is-selected");state.selectedSpell=button.dataset.spell;}));
powerInput.addEventListener("input",()=>{state.power=Number(powerInput.value)/100;powerValue.textContent=powerInput.value+"%";});
document.getElementById("soundToggle").addEventListener("click",e=>{state.soundEnabled=!state.soundEnabled;e.currentTarget.classList.toggle("is-on",state.soundEnabled);e.currentTarget.setAttribute("aria-pressed",String(state.soundEnabled));});
document.getElementById("previewSlash").addEventListener("click",()=>playSound("slash"));
document.getElementById("previewImpact").addEventListener("click",()=>playSound("impact"));
document.getElementById("previewMagic").addEventListener("click",()=>playSound("magic"));

document.getElementById("modelInput").addEventListener("change",async e=>{
 const file=e.target.files&&e.target.files[0];if(!file)return;
 if(!file.name.toLowerCase().endsWith(".glb")){modelStatus.textContent="Please choose a binary .glb file. External .gltf texture references are not bundled by this single-file importer.";return;}
 modelStatus.textContent="Loading "+file.name+"…";setStatus("MODEL / LOADING");
 try{const url=URL.createObjectURL(file);const gltf=await new GLTFLoader().loadAsync(url);gltf.scene.userData.external=true;installModel(gltf.scene,gltf.animations||[]);URL.revokeObjectURL(url);modelStatus.textContent="Loaded "+file.name+". "+((gltf.animations||[]).length?"Embedded animation is playing.":"No embedded clips found.");setStatus("CUSTOM MODEL / READY");}
 catch(err){console.error(err);modelStatus.textContent="Could not load this GLB: "+(err.message||"unknown error");setStatus("MODEL / ERROR");}
});

document.getElementById("recordBtn").addEventListener("click",()=>{
 if(state.recording){state.mediaRecorder.stop();return;}
 if(!canvas.captureStream||!window.MediaRecorder){modelStatus.textContent="Realtime WebM recording is not supported in this browser.";return;}
 const audio=ensureAudio();const videoStream=canvas.captureStream(60);const tracks=[...videoStream.getVideoTracks()];
 if(audio){audio.recordDest.stream.getAudioTracks().forEach(t=>tracks.push(t));if(audio.ctx.state==="suspended")audio.ctx.resume();}
 const stream=new MediaStream(tracks);const mime=["video/webm;codecs=vp9,opus","video/webm;codecs=vp8,opus","video/webm"].find(t=>MediaRecorder.isTypeSupported(t));
 try{state.recordChunks=[];state.mediaRecorder=new MediaRecorder(stream,mime?{mimeType:mime,videoBitsPerSecond:12000000}:undefined);state.mediaRecorder.ondataavailable=e=>{if(e.data.size)state.recordChunks.push(e.data);};state.mediaRecorder.onstop=()=>{const blob=new Blob(state.recordChunks,{type:state.mediaRecorder.mimeType||"video/webm"});const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download="kageframe-capture-"+Date.now()+".webm";a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);stream.getTracks().forEach(t=>t.stop());state.recording=false;document.getElementById("recordBtn").classList.remove("is-recording");document.getElementById("recordBtn").textContent="● RECORD WEBM";setStatus("CAPTURE SAVED");};state.mediaRecorder.start(250);state.recording=true;document.getElementById("recordBtn").classList.add("is-recording");document.getElementById("recordBtn").textContent="■ STOP RECORDING";setStatus("RECORDING / WEBM");}
 catch(err){modelStatus.textContent="Recording failed: "+err.message;stream.getTracks().forEach(t=>t.stop());}
});

let previous=performance.now();
function animate(now){
 requestAnimationFrame(animate);
 const dt=Math.min(.05,(now-previous)/1000||0);previous=now;
 state.idleTime+=dt;if(state.playing)state.time+=dt;
 if(state.playing&&state.time>=8){state.time=8;state.playing=false;setStatus("SEQUENCE / COMPLETE");}
 if(state.mixer)state.mixer.update(dt);
 updateFighter(state.playing||state.sequencePreview?state.time:state.idleTime);updateEffects(dt);updateCamera(dt);
 platformRing.rotation.z+=dt*.08;
 spellCircle.rotation.y+=dt*.18;
 renderer.render(scene,camera);
 state.frameCount++;state.fpsTime+=dt;
 if(state.fpsTime>=.5){state.fps=Math.round(state.frameCount/state.fpsTime);fpsReadout.textContent=state.fps+" FPS";state.frameCount=0;state.fpsTime=0;}
 if(state.playing){timeline.value=state.time;timeReadout.textContent="00:"+String(Math.floor(state.time)).padStart(2,"0")+" / 00:08";}
}
requestAnimationFrame(animate);
loading.classList.add("hidden");
setStatus("SCENE READY");
window.addEventListener("beforeunload",()=>{if(state.mediaRecorder&&state.recording)state.mediaRecorder.stop();if(state.audio)state.audio.ctx.close();renderer.dispose();});
