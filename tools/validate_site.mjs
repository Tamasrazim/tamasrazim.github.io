// What this does: Checks the website's pages and linked assets for broken references and other structural mistakes.

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import os from 'node:os';
import vm from 'node:vm';


const ROOT=process.cwd();
const must=(ok,msg)=>{if(!ok)throw new Error(msg);console.log('PASS',msg)};
const read=p=>fs.readFileSync(path.join(ROOT,p),'utf8');
const exists=p=>fs.existsSync(path.join(ROOT,p));
const stripRef=ref=>ref.split('#')[0].split('?')[0];

function checkLocalRefs(file){
  const html=read(file);
  const re=/(?:href|src)\s*=\s*["']([^"']+)["']/gi;
  let m;
  while((m=re.exec(html))){
    const ref=m[1];
    if(!ref||ref.startsWith('#')||/^(?:https?:|mailto:|tel:|data:|blob:|javascript:)/i.test(ref)) continue;
    const clean=stripRef(ref);
    if(!clean) continue;
    let target=clean.startsWith('/')
      ? path.resolve(ROOT,clean.replace(/^\/+/,'' ))
      : path.resolve(ROOT,path.dirname(file),clean);
    if(clean==='/'||clean.endsWith('/')) target=path.join(target,'index.html');
    must(fs.existsSync(target),file+' → '+ref+' resolves');
  }
  // DOM ids belong to actual markup, not JavaScript strings/comments.
  const markup=html
    .replace(/<!--[\s\S]*?-->/g,'')
    .replace(/<script(?:\s[^>]*)?>[\s\S]*?<\/script>/gi,'');
  const ids=[...markup.matchAll(/\bid=["']([^"']+)["']/gi)].map(x=>x[1]);
  const dup=ids.filter((id,i)=>ids.indexOf(id)!==i);
  must(!dup.length,file+' has no duplicate DOM ids');
}

function checkScript(file){
  execFileSync(process.execPath,['--check',path.join(ROOT,file)],{stdio:'inherit'});
  console.log('PASS',file+' JavaScript parses');
}
function checkInlineScripts(file){
  const html=read(file);
  const matches=[...html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/gi)]
    .filter(m=>! /\btype\s*=\s*["']application\/ld\+json["']/i.test(m[1]))
    .map(m=>m[2]);
  must(matches.length>0,file+' contains an inline script');
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'code-eps-'));
  try{
    matches.forEach((code,i)=>{
      const temp=path.join(dir,'inline-'+i+'.mjs');
      fs.writeFileSync(temp,code,'utf8');
      execFileSync(process.execPath,['--check',temp],{stdio:'inherit'});
    });
    console.log('PASS',file+' inline JavaScript parses');
  }finally{
    fs.rmSync(dir,{recursive:true,force:true});
  }
}

const htmlFiles=[
  'index.html',
  'work/index.html',
  'about/index.html',
  'approach/index.html',
  'projects/index.html',
  'KYNESTRA/download.html',
  'projects/kynestra/index.html',
  'projects/kynestra/download/index.html',
  'projects/asset-vault/index.html',
  'projects/trilyva/index.html',
  'projects/kageframe/index.html',
  'asset-vault/index.html',
  'projects/code-motion/index.html',
  'projects/trilyva/renderer/index.html',
  'projects/bncagrocare/index.html',
  'projects/bncagrocare/field/index.html',
  'projects/bncagrocare/catalog/index.html',
  'projects/bncagrocare/invoice/index.html',
  'projects/repo-token-meter/index.html',
  'projects/repo-token-meter/workspace/index.html',
  'projects/code-to-eps/index.html',
  'projects/code-to-eps/workspace/index.html',
  'projects/code-to-svg/index.html',
  'projects/code-to-svg/workspace/index.html',
  'projects/format-forge/index.html',
  'projects/format-forge/workspace/index.html',
  'projects/tunrun/index.html',
  'projects/webedyts/index.html',
  'projects/qalyvyron/index.html',
  'projects/phasebreak/index.html',
  'projects/hollow-texture-lab/index.html',
  'projects/razim-fps/index.html',
  'projects/razim-fps/download.html',
  'projects/neo/index.html',
  'projects/neo/download/index.html',
  'experiments/collastation-25d/index.html',
  'experiments/homepage-25d/index.html',
];
for(const file of htmlFiles) must(exists(file),file+' exists');
for(const file of htmlFiles) checkLocalRefs(file);

checkInlineScripts('projects/code-to-eps/workspace/index.html');

checkScript('experiments/collastation-25d/scene.js');
const collastationHtml=read('experiments/collastation-25d/index.html');
const collastationCss=read('experiments/collastation-25d/scene.css');
const collastationJs=read('experiments/collastation-25d/scene.js');
const collastationMap=JSON.parse(read('experiments/collastation-25d/star-map.json'));
must(collastationHtml.includes('id="sourceArtwork"')&&collastationHtml.includes('id="constellationCanvas"'),'Collastation scene keeps the original artwork and mapped-point canvas');
must(collastationHtml.includes('./scene.css')&&collastationHtml.includes('./scene.js')&&collastationJs.includes('fetch("./star-map.json"'),'Collastation route loads its local stylesheet, renderer, and star map');
must(collastationMap.count===425&&collastationMap.stars.length===425,'Collastation preserves all 425 mapped star points');
must(collastationMap.brightCount===39&&collastationMap.stars.filter(star=>star.bright).length===39,'Collastation preserves the 39 original bright nodes');
must(collastationMap.stars.every(star=>Number.isFinite(star.x)&&Number.isFinite(star.y)&&star.x>=0&&star.x<=100&&star.y>=0&&star.y<=100),'Collastation star coordinates remain normalized and valid');
must(collastationJs.includes('prefers-reduced-motion: reduce')&&collastationJs.includes('IntersectionObserver')&&collastationJs.includes('visibilitychange'),'Collastation pauses for reduced motion, offscreen state, and hidden documents');
must(collastationJs.includes('FRAME_INTERVAL = 1000 / 30')&&collastationJs.includes('MAX_DPR = 1.5'),'Collastation caps animation cadence and canvas pixel ratio');
must(collastationJs.includes('(candidate.x - star.x) / 100')&&collastationJs.includes('const maxNeighbors = 2'),'Collastation builds bounded edges between nearby bright nodes using normalized coordinates');
must(collastationJs.includes('window.addEventListener("scroll", scheduleScrollDepth')&&collastationJs.includes('--art-scroll-y'),'Collastation adds subtle scroll response across independent depth planes');
must(collastationJs.includes('const mappedPoints = state.stars.map')&&collastationJs.includes('Math.exp(-nearest / (tile * 2.65))'),'Collastation pixel density follows the mapped subject points');
must(collastationCss.includes('transform-style: preserve-3d')&&collastationCss.includes('overflow: clip'),'Collastation keeps its nested depth planes in a 3D-preserving clipped scene');
must(collastationHtml.includes('JetBrains+Mono')&&collastationHtml.includes('Unbounded'),'Collastation loads the shared Tamasrazim interface and display fonts');
must(collastationCss.includes('translate(-50%, -50%) !important'),'Collastation keeps its artwork centered under reduced motion');
must(!/getContext\(["']webgl2?["']\)/i.test(collastationJs)&&!collastationJs.includes('THREE.'),'Collastation uses layered 2D rendering rather than a 3D engine');
must(collastationCss.includes('@media (max-width: 560px)')&&collastationCss.includes('@media (prefers-reduced-motion: reduce)'),'Collastation includes mobile and reduced-motion styling');
must(read('README.md').includes('experiments/collastation-25d/'),'Root documentation links to the Collastation experiment');

checkScript('assets/js/depth-world.js');
checkScript('experiments/homepage-25d/scene.js');
const home25dHtml=read('experiments/homepage-25d/index.html');
const home25dCss=read('experiments/homepage-25d/scene.css');
const home25dJs=read('experiments/homepage-25d/scene.js');
must(home25dHtml.includes('id="depthStage"')&&home25dHtml.includes('id="heroTitle"'),'Homepage concept includes its layered hero and heading');
must(home25dHtml.includes('id="work"')&&home25dHtml.includes('id="about"')&&home25dHtml.includes('id="approach"')&&home25dHtml.includes('id="contact"'),'Homepage concept includes the main content sections');
must(!/<img\b/i.test(home25dHtml)&&!home25dHtml.includes('Tamanna'),'Homepage concept avoids portrait imagery and personal-story material');
must(home25dHtml.includes('/projects/trilyva/')&&home25dHtml.includes('/projects/neo/')&&home25dHtml.includes('/projects/tunrun/'),'Homepage concept links to existing project routes');
must(home25dCss.includes('perspective: 1350px')&&home25dCss.includes('transform-style: preserve-3d'),'Homepage concept composes the hero from 2.5D flat layers');
must(home25dCss.includes('@media (max-width: 680px)')&&home25dCss.includes('@media (prefers-reduced-motion: reduce)'),'Homepage concept includes mobile and reduced-motion styling');
must(home25dJs.includes('IntersectionObserver')&&home25dJs.includes('visibilitychange')&&home25dJs.includes('prefers-reduced-motion'),'Homepage concept respects visibility and motion preferences');
must(!/getContext\(["']webgl2?["']\)/i.test(home25dJs)&&!home25dJs.includes('THREE.'),'Homepage concept uses DOM/CSS depth planes instead of a 3D engine');
must(read('README.md').includes('experiments/homepage-25d/'),'Root documentation links to the homepage 2.5D concept');

const codeEps=read('projects/code-to-eps/workspace/index.html');
must(codeEps.includes('id="allSvgBtn"'),'CODE-EPS exposes Export All SVG');
must(codeEps.includes('async function exportAllSvg()'),'CODE-EPS has the SVG batch exporter');
must(codeEps.includes('const batchSize=50;'),'CODE-EPS batches exports in groups of 50');
must(codeEps.includes('function validateEps('),'CODE-EPS validates EPS before writing');
const epsFnStart=codeEps.indexOf('function generateEps(scene){');
const epsFnEnd=codeEps.indexOf('function uniqueBatchName(',epsFnStart);
const epsFn=epsFnStart>=0&&epsFnEnd>epsFnStart?codeEps.slice(epsFnStart,epsFnEnd):'';
for(const banned of ['arc','rlineto','findfont','concat']) must(!new RegExp('\\b'+banned+'\\b').test(epsFn),'CODE-EPS serializer has no '+banned+' operator');
must(codeEps.includes('function runEpsSelfTests()'),'CODE-EPS includes EPS self-tests');
must(codeEps.includes('window.CODE_EPS_V2=Object.freeze('),'CODE-EPS exposes the consolidated v2 engine API');
must(codeEps.includes('id="epsProfile"'),'CODE-EPS exposes EPS target profile selection');
must(codeEps.includes('value="shutterstock10"'),'CODE-EPS defaults to Shutterstock Illustrator 10 RGB');
must(codeEps.includes('function stockScaleForBounds('),'CODE-EPS has 4–25 MP artwork normalization');
must(codeEps.includes('function strokeToFillPolygons('),'CODE-EPS expands strokes to vector fills');
must(codeEps.includes('%%DocumentProcessColors: RGB'),'CODE-EPS emits RGB-only process color declaration');
must(codeEps.includes('%%AI8_CreatorVersion:'),'CODE-EPS emits Illustrator legacy compatibility marker');
must(codeEps.includes('100*1024*1024'),'CODE-EPS enforces the 100 MB EPS limit');
for(const retired of [
  'projects/code-to-eps/eps-engine-v2.js',
  'projects/code-to-eps/vector-scene-bridge-v2.js',
  'projects/code-to-eps/svg-export-all-v2.js',
  'projects/code-to-eps/svg-folder-export-v2.js',
  'projects/code-to-eps/svg-export-ui-hook-v2.js'
]) must(!exists(retired),retired+' is retired and not part of the canonical single-file engine');

for(const file of [
  'assets/js/boot.js',
  'assets/js/site.js',
  'assets/js/motion-core.js',
  'projects/pyee/game3d.js',
  'projects/pyee/scene-core.js',
  'projects/pyee/levels3d.js',
  'projects/pyee/pwa.js',
  'projects/pyee/sw.js',
  'projects/trilyva/renderer/media-stack.js',
  'projects/kageframe/studio.js',
  'asset-vault/js/app.js',
  'projects/bncagrocare/invoice/js/app.js'
]) checkScript(file);

for(const file of [
  'projects/trilyva/renderer/manifest.webmanifest',
  'asset-vault/manifest.webmanifest',
  'projects/bncagrocare/invoice/manifest.webmanifest',
  'projects/pyee/manifest.webmanifest'
]){
  JSON.parse(read(file));
  console.log('PASS',file+' is valid JSON');
}

const site=read('index.html');
const siteJs=read('assets/js/homepage-v6.js');
const siteCss=read('assets/css/homepage-v6.css');
must(site.includes('<body class="home-v2">')&&site.includes('class="v3-hero v3-shell"')&&site.includes('class="v3-section v3-shell v3-about"'),'homepage retains the restored v2 identity-led layout');
must(site.includes('site-redesign.css?v=20261121-tamanna-id1')&&site.includes('site-redesign.js?v=20261121-tamanna-id1'),'homepage loads the restored site redesign stylesheet and interaction engine');
must(!site.includes('homepage-v5.css')&&!site.includes('homepage-v5.js')&&!site.includes('homepage-v4.css')&&!site.includes('kinetic-story.css')&&!site.includes('homepage-v4.js'),'homepage does not load retired design systems');
must(site.includes('id="field"')&&site.includes('id="kineticStage"')&&site.includes('class="id-card tilt reveal"')&&site.includes('class="id-constellation"'),'homepage contains its animated hero, identity card, and constellation image');
must(site.includes('id="secretReveal"')&&site.includes('id="secretNode"'),'homepage retains the hidden footer story');
must(site.includes('id="work"')&&site.includes('id="about"')&&site.includes('id="elsewhere"')&&site.includes('id="contact"'),'homepage retains all primary section anchors');
const singlePageIds=[...site.matchAll(/\bid="([^"]+)"/g)].map(match=>match[1]);
must(['project-directory','work','about','about-details','approach','elsewhere','licences','contact'].every(id=>singlePageIds.filter(value=>value===id).length===1),'single-page sections have unique anchor IDs');
const depthWorldCss=read('assets/css/depth-world.css');
const depthWorldJs=read('assets/js/depth-world.js');
must(site.includes('id="depthWorld"')&&site.includes('id="depthCanvas"')&&site.includes('id="depthReadout"'),'homepage includes the 3D camera world, canvas and scroll-axis readout');
must(site.includes('depth-world.css?v=20261214-3d-world1')&&site.includes('depth-world.js?v=20261214-3d-world1'),'homepage loads the local 3D world stylesheet and runtime');
must(depthWorldJs.includes('function rotatePoint(')&&depthWorldJs.includes('function projectPoint(')&&depthWorldJs.includes('function drawScene('),'3D world includes local perspective projection and scene rendering');
must(depthWorldJs.includes('prefers-reduced-motion')&&depthWorldJs.includes('visibilitychange'),'3D world respects reduced motion and pauses when the document is hidden');
must(depthWorldCss.includes('preserve-3d')&&depthWorldCss.includes('perspective:')&&depthWorldCss.includes('rotateX(var(--depth-tilt'),'3D page uses perspective, preserve-3D panels and scroll-driven rotation');
must(depthWorldCss.includes('@media (max-width: 900px)')&&depthWorldCss.includes('@media (max-width: 560px)'),'3D world includes tablet and phone layouts');
must(depthWorldCss.includes('@media (prefers-reduced-motion: reduce)'),'3D world includes reduced-motion styling');
const schemaOpen='<script type="application/ld+json">',schemaStart=site.indexOf(schemaOpen),schemaEnd=site.indexOf('</script>',schemaStart);
must(schemaStart>=0&&schemaEnd>schemaStart,'homepage contains JSON-LD schema');
const rootSchema=JSON.parse(site.slice(schemaStart+schemaOpen.length,schemaEnd));
must(rootSchema['@context']==='https://schema.org'&&Array.isArray(rootSchema['@graph']),'homepage schema graph parses');
must(rootSchema['@graph'].some(n=>n['@type']==='Person'&&n['@id']==='https://tamasrazim.github.io/#person'),'schema identifies person');
must(rootSchema['@graph'].filter(n=>n['@type']==='SoftwareApplication') .length===20,'schema includes twenty documented software applications');
must(rootSchema['@graph'].some(n=>n['@id']==='https://tamasrazim.github.io/projects/trilyva/renderer/#application'&&n.name==='TRILYVA Renderer'),'schema identifies renderer as a separate tool route');
must(rootSchema['@graph'].some(n=>n['@id']==='https://tamasrazim.github.io/#trilyva'&&n.url==='https://tamasrazim.github.io/projects/trilyva/'),'TRILYVA schema points to the project overview, not the renderer');
must(rootSchema['@graph'].some(n=>n['@type']==='SoftwareApplication'&&n.name==='KYNESTRA'&&/Windows/.test(n.operatingSystem)),'schema identifies KYNESTRA as Windows desktop software');
must(rootSchema['@graph'].some(n=>n['@type']==='SoftwareApplication'&&n.name==='QALYVYRON'&&n.url==='https://tamasrazim.github.io/projects/qalyvyron/'),'schema identifies the QALYVYRON desktop 3D studio');
must(rootSchema['@graph'].some(n=>n['@type']==='VideoGame'&&n.name==='NEO')&&rootSchema['@graph'].some(n=>n['@type']==='VideoGame'&&n.name==='TUNRUN'),'schema identifies native game projects separately');
must(rootSchema['@graph'].some(n=>n['@type']==='Organization'&&n['@id']==='https://tamasrazim.github.io/projects/bncagrocare/#organization'),'schema defines the BNC AgroCare organization referenced by its project page');
const knownSchemaIds=new Set(rootSchema['@graph'].map(n=>n['@id']));
const rootPerson=rootSchema['@graph'].find(n=>n['@type']==='Person');
must(rootPerson.subjectOf.every(ref=>knownSchemaIds.has(ref['@id'])),'person schema references defined project entities');
must(!site.includes('BOGURA')&&!site.includes('BANGLADESH'),'homepage omits unwanted location text');
must((site.match(/<article\b[^>]*class="[^"]*\bv3-project-card\b[^"]*"/g)||[]) .length===13,'homepage presents thirteen curated project cards');
must(!site.includes('PRO_TOOL_MANIFEST'),'homepage omits the generated micro-tool catalogue');
for(const ref of [
  'href="/projects/trilyva/"','href="/projects/asset-vault/"','href="/projects/bncagrocare/"',
  'href="/projects/bncagrocare/invoice/"','href="/projects/repo-token-meter/"',
  'href="/projects/code-to-eps/"','href="/projects/code-to-svg/"','href="/projects/webedyts/"',
  'href="/projects/qalyvyron/"','href="/projects/kageframe/"'
]) must(site.includes(ref),'homepage exposes '+ref);
must(!site.includes('href="/projects/trilyva/renderer/">Open workspace'),'homepage does not send the TRILYVA card straight to the renderer');
const visibleHomeMarkup=schemaStart>=0&&schemaEnd>schemaStart?site.slice(0,schemaStart)+site.slice(schemaEnd+'</script>'.length):site;
must(!visibleHomeMarkup.includes('github.com/Tamasrazim/tamasrazim.github.io/tree/main/')&&!visibleHomeMarkup.includes('Source files ')&&!visibleHomeMarkup.includes('SVG source ')&&!visibleHomeMarkup.includes('EPS source '),'homepage omits direct source links in visible markup');
must(site.includes('href="/projects/tunrun/"')&&!site.includes('href="https://github.com/Tamasrazim/TUNRUN"'),'homepage links to TUNRUN project page');
must(site.includes("I'm Robiul Rumman Razim. I use Tamasrazim online.")&&site.includes('I build software across native Windows applications, games, browser tools, and creative work.'),'homepage introduction identifies the person and accurately scopes the work');
must(!site.includes('work on TUNRUN, a C++ game')&&!site.includes('TUNRUN, a C++ game in development'),'homepage metadata and About copy stay focused on the person');
must(!site.includes('tamasrazim.dev'),'homepage does not claim a .dev domain');
must(!site.includes('ProfessionalService')&&!site.includes('13650456762875223511'),'homepage schema avoids unsupported business-profile claims');
must(siteCss.includes('prefers-reduced-motion:reduce'),'homepage stylesheet respects reduced-motion preferences');
must(siteJs.includes('function drawOrbital(')&&siteJs.includes('function rotatePoint(')&&siteJs.includes('function projectPoint('),'homepage constructs a perspective-projected three-dimensional orbital sculpture');
must(siteJs.includes('function criticalSpring(state,target,omega,dt)')&&siteJs.includes('Math.exp(-omega*dt)'),'homepage camera response uses an analytically integrated critically damped spring');
must(siteJs.includes('setPointerCapture')&&siteJs.includes('pointer.dragYaw')&&siteJs.includes('pointer.dragPitch'),'homepage sculpture supports pointer-driven camera and drag interaction');
must(siteJs.includes('reduceQuery.addEventListener("change"')&&siteJs.includes('setReducedMotion(true)'),'homepage motion respects runtime reduced-motion changes');
must(siteJs.includes('requestAnimationFrame(tick)')&&siteJs.includes('document.hidden'),'homepage animation is frame-driven and checks page visibility');
must(siteJs.includes('menu.getAttribute("aria-expanded")')&&siteJs.includes('e.key==="Escape"')&&siteJs.includes('menu.focus()'),'homepage navigation supports Escape and focus restoration');
must(siteCss.includes('@media(max-width:900px)')&&siteCss.includes('@media(max-width:560px)'),'homepage layout has tablet and phone breakpoints');
for(const [label,anchor] of [['Projects','project-directory'],['Work','work'],['About','about'],['Approach','approach'],['Elsewhere','elsewhere'],['Licences','licences']]) {
  must(site.includes('href="#'+anchor+'"'),'main header links to the '+label+' section');
}
const legacySections={projects:'project-directory',work:'work',about:'about',approach:'approach',elsewere:'elsewhere',licences:'licences'};
for(const [page,anchor] of Object.entries(legacySections)) {
  const pageHtml=read(page+'/index.html');
  const target='/#'+anchor;
  must(pageHtml.includes('rel="canonical" href="https://tamasrazim.github.io'+target+'"'),'legacy '+page+' URL has the canonical single-page destination');
  must(pageHtml.includes('http-equiv="refresh" content="0;url='+target+'"')&&pageHtml.includes('window.location.replace("'+target+'")'),'legacy '+page+' URL redirects to the matching homepage section');
}
// The former navigation pages now redirect to sections within the root document.
const hub=site;
must(hub.includes('id="project-directory"'),'project directory is embedded in the single homepage');
must(!hub.includes('PRO_TOOL_MANIFEST')&&!hub.includes('tool-suite-health-console/'),'project directory omits generated catalogue');
must((hub.match(/class="pi-card v3-index-card"/g)||[]).length===23,'single-page project directory has twenty-three curated cards');
const hubCategories=[...hub.matchAll(/<article\b[^>]*class="[^"]*\bpi-card\b[^"]*"[^>]*data-category="([^"]+)"/g)].map(match=>match[1]);
const hubFilters=new Set([...hub.matchAll(/data-filter="([^"]+)"/g)].map(match=>match[1]));
must(hubCategories.every(category=>hubFilters.has(category)),'every project category has a matching filter control');

const sitemap=read('sitemap.xml');
const sitemapUrls=new Set([...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match=>match[1].trim()));
for(const route of ['/', '/projects/phasebreak/', '/projects/hollow-texture-lab/', '/projects/trss-sample-recorder/', '/projects/trss/', '/projects/pyee/','/projects/kageframe/']) {
  must(sitemapUrls.has('https://tamasrazim.github.io'+route),'sitemap includes '+route);
}
for(const route of ['/work/','/about/','/approach/','/projects/','/elsewere/','/licences/']) {
  must(!sitemapUrls.has('https://tamasrazim.github.io'+route),'sitemap omits consolidated navigation route '+route);
}
must(!sitemapUrls.has('https://tamasrazim.github.io/renderer/')&&!sitemapUrls.has('https://tamasrazim.github.io/projects/code-motion/'),'sitemap excludes legacy redirect-only routes');
must(read('renderer/index.html').includes('location.replace("../projects/trilyva/renderer/"+location.search+location.hash)'),'legacy renderer route redirects directly to the canonical workspace and preserves query/hash');

for(const removedPage of ['projects/trilyva/niko-and-the-clockwork-bird.html','projects/trilyva/the-last-star-train.html']) must(!exists(removedPage),removedPage+' removed');

const readme=read('README.md');
const readmeSiteRoutes=[...readme.matchAll(/https:\/\/tamasrazim\.github\.io(\/[^)\s]*)?/g)].map(match=>match[1]||'/');
for(const route of readmeSiteRoutes) {
  const clean=route.split('#')[0].split('?')[0]||'/';
  let target=path.resolve(ROOT,clean.replace(/^\/+/, ''));
  if(clean==='/'||clean.endsWith('/')) target=path.join(target,'index.html');
  must(fs.existsSync(target),'README website route '+route+' resolves');
}

const hubSchemas=[...hub.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)].map(match=>JSON.parse(match[1]));
const hubSchema=hubSchemas.find(schema=>schema['@type']==='CollectionPage');
must(Boolean(hubSchema),'single-page project directory exposes CollectionPage schema');
const hubItems=hubSchema&&hubSchema.mainEntity&&hubSchema.mainEntity.itemListElement||[];
must(hubSchema&&hubSchema.url==='https://tamasrazim.github.io/#project-directory'&&hubItems.length===23,'project directory schema describes twenty-three curated projects at the homepage anchor');
must(hubItems.every(item=>knownSchemaIds.has(item.item&&item.item['@id'])),'project directory items reference defined project entities');

const pyeePage=read('projects/pyee/index.html');
const pyeeGame=read('projects/pyee/game3d.js');
const pyeeScene=read('projects/pyee/scene-core.js');
const pyeeLevels=read('projects/pyee/levels3d.js');
must(pyeePage.includes('id="threeStage"')&&pyeePage.includes('type="module" src="./game3d.js"'),'PYEE launches its 3D scene as an ES module');
must(pyeeGame.includes('new THREE.WebGLRenderer')&&pyeeGame.includes('PerspectiveCamera')&&pyeeGame.includes('TubeGeometry'),'PYEE uses a perspective WebGL renderer and 3D stream geometry');
must(pyeeGame.includes('requestPointerLock')&&pyeeGame.includes('movementX')&&pyeeGame.includes('KeyW'),'PYEE has keyboard movement and mouse-look controls');
must(pyeeScene.includes('function stepPlayer(')&&pyeeScene.includes('function hitsBowl(')&&pyeeScene.includes('function streamPath('),'PYEE has portable 3D movement and stream physics');
must(pyeeLevels.includes('THE FINAL FLUSH')&&pyeeLevels.includes('CROSSWIND MAZE'),'PYEE defines the 3D ten-room campaign');
must(pyeePage.includes('WASD')&&pyeePage.includes('MOUSE')&&pyeePage.includes('mobileMove'),'PYEE documents keyboard, mouse and touch controls');
// Run project-specific regression tests only when that project changed in this
// push/PR. Shared site validation still checks PYEE's files and routes above.
const validationBase=process.env.SITE_VALIDATION_BASE_SHA||process.env.GITHUB_BASE_SHA||'';
let pyeeChanged=true;
if(/^[0-9a-f]{40}$/i.test(validationBase)&&!/^0{40}$/.test(validationBase)){
  const changed=execFileSync('git',['diff','--name-only',validationBase,'HEAD'],{encoding:'utf8'}).split(/\r?\n/);
  pyeeChanged=changed.some(file=>file.startsWith('projects/pyee/'));
}
if(pyeeChanged){
  execFileSync(process.execPath,[path.join(ROOT,'projects/pyee/tests/core.test.cjs')]);
  execFileSync(process.execPath,[path.join(ROOT,'projects/pyee/tests/scene-core.test.cjs')]);
  execFileSync(process.execPath,[path.join(ROOT,'projects/pyee/tests/browser-smoke.cjs')]);
  execFileSync(process.execPath,[path.join(ROOT,'projects/pyee/tests/pwa.test.cjs')]);
}else{
  console.log('SKIP PYEE project tests: no projects/pyee/ files changed in this push/PR');
}
const recorderPage=read('projects/trss-sample-recorder/index.html');
must(recorderPage.includes('TrSS Sample')&&recorderPage.includes('120-second')&&recorderPage.includes('23 MiB'),'TrSS Sample Recorder page documents warm-up and bounded JSON chunks');
const trssProjectPage=read('projects/trss/index.html');
must(trssProjectPage.includes('IN DEVELOPMENT')&&trssProjectPage.includes('NATIVE RR PIPELINE / CI VERIFIED')&&trssProjectPage.includes('20-CHANNEL MODEL INPUT')&&trssProjectPage.includes('Arc B580'),'TrSS page documents the native reconstruction milestone and hardware target');
must(trssProjectPage.includes('TrSSRRProcessLatestFrameV1')&&trssProjectPage.includes('synchronous')&&trssProjectPage.includes('physical Arc B580'),'TrSS page explains the cooperative frame boundary and validation limits');
must(!trssProjectPage.includes('aria-valuenow="75"'),'TrSS page does not display the retired percentage estimate');
for(const ref of ['href="/projects/trilyva/"','href="/projects/asset-vault/"','href="/projects/bncagrocare/"','href="/projects/bncagrocare/invoice/"','href="/projects/repo-token-meter/"','href="/projects/code-to-eps/"','href="/projects/webedyts/"','href="/projects/qalyvyron/"','href="/projects/trss-sample-recorder/"','href="/projects/trss/"'])must(hub.includes(ref),'project directory exposes '+ref);
must(!hub.includes('href="/projects/trilyva/renderer/">Open workspace'),'project directory links to the TRILYVA overview first');
must(!hub.includes('github.com/Tamasrazim/tamasrazim.github.io/tree/main/')&&!hub.includes('Source files ')&&!hub.includes('SVG source ')&&!hub.includes('EPS source '),'project directory omits direct source links');
must(hub.includes('href="/projects/tunrun/"')&&!hub.includes('href="https://github.com/Tamasrazim/TUNRUN"'),'project directory links to TUNRUN project page');
const tunrunPage=read('projects/tunrun/index.html');
must(tunrunPage.includes("TUNRUN")&&tunrunPage.includes("Four generated aperture gates")&&tunrunPage.includes("Aether Shards")&&tunrunPage.includes("Singularity Cores")&&tunrunPage.includes("profile v3")&&tunrunPage.includes("Rival Run"),'TUNRUN page documents implemented systems, resources, persistence and future modes');
const trilyvaPage=read('projects/trilyva/index.html');
must(trilyvaPage.includes('Open TRILYVA workspace')&&trilyvaPage.includes('deterministic'),'TRILYVA project page describes the frame model and links to the renderer');
must(read('projects/code-motion/index.html').includes('location.replace(target)'),'legacy TRILYVA URL performs a clean replace redirect');
const trilyvaRenderer=read('projects/trilyva/renderer/index.html');
must(!/sample-lumi-lost-firefly|sample-niko-clockwork-bird|data-act="queueAdd"|data-act="startRender"/i.test(trilyvaRenderer),'TRILYVA excludes cartoon samples and redundant render buttons');
must(trilyvaRenderer.includes('data-act="render"')&&trilyvaRenderer.includes('renderAll: function () { openRenderAllLibrary(); }')&&!trilyvaRenderer.includes('openDotMeshFolderPicker')&&!trilyvaRenderer.includes('renderAllDotMesh:')&&!trilyvaRenderer.includes('exportDotMesh50:')&&!trilyvaRenderer.includes('CATALOG CSV'),'TRILYVA keeps standard full-library rendering and removes the dedicated Dot Mesh exporter and CSV action');
const trilyvaPrismData=read('projects/trilyva/renderer/library/prism-data.js');
const trilyvaRendererSw=read('projects/trilyva/renderer/sw.js');
must(exists('projects/code-to-eps/prism-library.json'),'the shared Prism dataset exists at its canonical local path');
must(exists('projects/trilyva/renderer/library/prism-library.json'),'TRILYVA bundles the Prism dataset next to its renderer modules');
must(read('projects/trilyva/renderer/library/prism-library.json')===read('projects/code-to-eps/prism-library.json'),'the renderer-local Prism data stays identical to the canonical dataset');
must(trilyvaRenderer.includes("const PRISM_LIBRARY_URL='./library/prism-library.json'")&&trilyvaRenderer.includes("const TRILYVA_PRISM_LIBRARY_URL='./library/prism-library.json'"),'both TRILYVA Prism loaders use the self-contained local dataset');
must(trilyvaPrismData.includes('./prism-library.json')&&trilyvaPrismData.includes('export default data;'),'the protected Prism module loads and exports its sibling JSON data');
must(/const CACHE = 'tamasrazim-trilyva-pwa-v\d+(?:-[a-z0-9-]+)?'/.test(trilyvaRendererSw)&&trilyvaRendererSw.includes("'./library/prism-library.json'"),'TRILYVA offline cache uses a versioned cache and includes the local Prism dataset');
const kynestraBuild=read('KYNESTRA/desktop/tauri/build.rs');
must(kynestraBuild.includes('manifest_dir.join("../../../projects/trilyva/renderer")')&&kynestraBuild.includes('fn copy_directory'),'KYNESTRA packages the full canonical renderer runtime with its local dependencies');
const trilyvaMediaStack=read('projects/trilyva/renderer/media-stack.js');
const kynestraMediaStack=read('KYNESTRA/modules/c2m/renderer/media-stack.js');
must(!trilyvaMediaStack.includes('FLOWER BATCH')&&!trilyvaMediaStack.includes('installBatchLink')&&!kynestraMediaStack.includes('FLOWER BATCH')&&!kynestraMediaStack.includes('installBatchLink'),'renderer does not inject the removed Flower Batch tab');
const neoPage=read('projects/neo/index.html');
must(neoPage.includes('"name": "NEO"')&&neoPage.includes('100 deterministic floors'),'NEO has its own canonical project page and branding');
must(neoPage.includes('href="/projects/neo/download/">Download NEO'),'NEO project page links to the clean download route');
const neoDownloadPage=read('projects/neo/download/index.html');
must(neoDownloadPage.includes('releases/latest/download/NEO-Setup.exe')&&neoDownloadPage.includes('releases/latest/download/NEO-Portable.zip'),'NEO download page links to the latest installer and portable package');
must(neoDownloadPage.includes('Download NEO Setup')&&neoDownloadPage.includes('Portable ZIP')&&neoDownloadPage.includes('Windows x64'),'NEO download page has clear professional download actions and platform details');
must(!neoDownloadPage.includes('/projects/razim-fps/')&&!neoDownloadPage.includes('download.html'),'canonical NEO download page hides the old implementation path and .html extension');
must(read('projects/kynestra/index.html').includes('NATIVE SOFTWARE / WINDOWS X64 / ALPHA')&&read('projects/kynestra/index.html').includes('Download KYNESTRA'),'KYNESTRA has a dedicated project overview page');
must(read('projects/kynestra/download/index.html').includes('releases/latest/download/KYNESTRA-setup.exe')&&!read('projects/kynestra/download/index.html').includes('download.html'),'KYNESTRA has a clean download route and installer link');
must(read('KYNESTRA/download.html').includes('location.replace("/projects/kynestra/download/")'),'legacy KYNESTRA download URL redirects');
must(read('projects/asset-vault/index.html').includes('href="/asset-vault/"'),'Stock Asset Vault project page links to its workspace');
must(read('projects/bncagrocare/index.html').includes('href="/projects/bncagrocare/catalog/"')&&read('projects/bncagrocare/index.html').includes('href="/projects/bncagrocare/invoice/"'),'BNC Agro Care project page links to catalogue and invoice workspaces');
for(const slug of ['format-forge','repo-token-meter','code-to-svg','code-to-eps']) must(read('projects/'+slug+'/index.html').includes('/workspace/'),'project overview links to its separate workspace: '+slug);
must(read('projects/razim-fps/index.html').includes('location.replace("/projects/neo/")'),'old game URL redirects to the canonical NEO page');
must(read('projects/razim-fps/download.html').includes('location.replace("/projects/neo/download/")'),'old download.html URL redirects to the clean NEO download route');
must(!hub.includes('href="../renderer/"'),'project directory has no retired renderer link');


const webedytsPage=read('projects/webedyts/index.html');
must(webedytsPage.includes('WEBEDYTS')&&webedytsPage.includes('I\'m not publishing a download yet.'),'WEBEDYTS has a dedicated pre-release product page');
must(webedytsPage.includes('Downloads are not available yet.')&&!webedytsPage.includes('releases/latest/download/WEBEDYTS'),'WEBEDYTS does not advertise unpublished release assets');
must(webedytsPage.includes('not a screenshot')&&webedytsPage.includes('current editor source')&&webedytsPage.includes('w-select-pass')&&webedytsPage.includes('w-cursor-flow'),'WEBEDYTS labels conceptual UI art and editor-source status honestly');

const qalyvyronPage=read('projects/qalyvyron/index.html');
must(qalyvyronPage.includes('QALYVYRON')&&qalyvyronPage.includes('not yet a complete replacement for Blender'),'QALYVYRON has a dedicated page with honest development status');
must(qalyvyronPage.includes('Focus Selected')&&qalyvyronPage.toLowerCase().includes('offline png')&&qalyvyronPage.toLowerCase().includes("what isn't done yet"),'QALYVYRON page distinguishes current functionality from unfinished systems');
must(qalyvyronPage.includes('selectable mesh-edge lines')&&qalyvyronPage.includes('closed edge loop'),'QALYVYRON page documents tested mesh-edge selection and edge-loop face creation');
must(qalyvyronPage.includes('Subdivide Edge')&&qalyvyronPage.includes('midpoint vertex'),'QALYVYRON page documents tested edge subdivision and midpoint vertex insertion');
must(qalyvyronPage.includes('Current build status')&&qalyvyronPage.includes('temporary test artifact')&&!qalyvyronPage.includes('releases/latest/download/QALYVYRON'),'QALYVYRON states its current build status without advertising an unpublished release');
must(qalyvyronPage.includes('approximately every 30 seconds')&&qalyvyronPage.includes('restore the snapshot'),'QALYVYRON page documents timed local recovery and startup restore');
must(qalyvyronPage.includes('Automated checks passed for the Linux Qt 6 build and CTest suite')&&qalyvyronPage.includes('Windows x64 build, CTest suite')&&qalyvyronPage.includes('edge subdivision'),'QALYVYRON page documents the reported Linux/Windows test coverage and mesh subdivision');
must(qalyvyronPage.includes('disconnected selections')&&qalyvyronPage.includes('consistent face winding'),'QALYVYRON page documents tested edge-loop rejection and orientation handling');

const cinematicIntroCss=read('assets/css/project-cinematic-intro.css');
const cinematicIntroJs=read('assets/js/project-cinematic-intro.js');
execFileSync(process.execPath,['--check',path.join(ROOT,'assets/js/project-cinematic-intro.js')]);
must(cinematicIntroJs.includes('Object.assign(profiles')&&cinematicIntroJs.includes('Escape'),'project cinematic intros retain profiles and a keyboard skip path');
must(!site.includes('data-cinematic-intro="home"')&&!site.includes('project-cinematic-intro.css?v=')&&!site.includes('project-cinematic-intro.js?v='),'homepage no longer loads the identity-card intro overlay');
const hiddenOriginJs=read('assets/js/hidden-origin.js');
must(hiddenOriginJs.includes('function alignOriginPaths()')&&hiddenOriginJs.includes("pathFrom(leftName, ['hoFlowA', 'hoFlowCoreA']")&&hiddenOriginJs.includes("pathFrom(rightName, ['hoFlowB', 'hoFlowCoreB']"),'hidden-origin flow paths align dynamically to the Razim and Tamanna text');
must(site.includes('id="hoFlowA"')&&site.includes('id="hoFlowB"')&&site.includes('id="hoFlowCoreA"')&&site.includes('id="hoFlowCoreB"'),'hidden-origin SVG flow paths expose alignment targets');
must(site.includes('<body class="home-v2">')&&site.includes('class="v3-hero v3-shell"')&&site.includes('class="v3-about-grid"'),'homepage uses the restored hero, selected-work, and about sections');
must(rootSchema['@graph'].some(n=>n['@type']==='SoftwareApplication'&&n.name==='KEYRUN — Typing Lesson')&&hub.includes('href="/projects/typing-lesson/"'),'KEYRUN remains documented in the person schema and project directory');
must(site.includes('id="secretNode"')&&site.includes('id="secretReveal"'),'homepage still exposes the hidden-origin trigger and dialog');
must(site.includes('class="id-card tilt reveal"')&&site.includes('id="idAlias"')&&site.includes('class="id-constellation"'),'homepage retains the identity card and its constellation artwork');
const identityCss=read('assets/css/site.css');
const constellationFieldStart=site.indexOf('<span class="id-star-field" aria-hidden="true">');
const constellationFieldEnd=site.indexOf('</span>',constellationFieldStart);
const constellationStarMarkup=constellationFieldStart>=0&&constellationFieldEnd>constellationFieldStart?site.slice(constellationFieldStart,constellationFieldEnd):'';
const constellationStars=(constellationStarMarkup.match(/<i class="id-star/g)||[]).length;
must(constellationStars===425,'identity card maps 425 detected star points across the constellation artwork');
must(constellationStarMarkup&&constellationStarMarkup.includes('--x:64.673%;--y:33.493%')&&constellationStarMarkup.includes('--x:64.673%;--y:46.651%'),'identity-card star glints follow the new vertical constellation chain');
const constellationCoordinates=Array.from(constellationStarMarkup.matchAll(/--x:([\d.]+)%;--y:([\d.]+)%/g),match=>[Number(match[1]),Number(match[2])]);
must(constellationCoordinates.length===425&&constellationCoordinates.every(([x,y])=>x>=0&&x<=100&&y>=0&&y<=100),'all detected identity-card stars use valid normalized image coordinates');
must(identityCss.includes('transform-origin:right center')&&identityCss.includes('translate3d(-1.745%,.6%,0)'),'identity-card star field stays aligned with the right-aligned square image during drift');
must(identityCss.includes('@keyframes idStarPulse')&&identityCss.includes('@keyframes idBrightPulse')&&identityCss.includes('@keyframes idBrightGlint'),'constellation points use separate soft twinkle and bright-node glint animations');
must(identityCss.includes('idConstellationDrift 22s')&&identityCss.includes('idStarFieldDrift 22s'),'constellation artwork and mapped star field share the slower coordinated drift cycle');
must(identityCss.includes('.id-star-field,.id-star,.id-star-bright::before,.id-star-bright::after{animation:none!important}'),'reduced-motion mode disables all constellation star animation');
must(identityCss.includes('.id-star-bright::before')&&identityCss.includes('.id-star-bright::after'),'bright constellation nodes retain four-point star glints');
must(!site.includes('project-cinematic-intro.css?v=')&&!site.includes('project-cinematic-intro.js?v='),'homepage does not load the project-page intro overlay');
const cinematicProjectKeys=['tunrun','webedyts','qalyvyron','trilyva','neo','code-to-svg','code-to-eps','format-forge','asset-vault','kynestra','bncagrocare','repo-token-meter'];
must(cinematicProjectKeys.every(key=>cinematicIntroJs.includes(key+': {')||cinematicIntroJs.includes('"'+key+'": {')),'cinematic intro has a dedicated animation profile for every featured project');
must(cinematicIntroCss.includes('prefers-reduced-motion:reduce')&&cinematicIntroCss.includes('.pci-project--tunrun')&&cinematicIntroCss.includes('.pci-project--webedyts')&&cinematicIntroCss.includes('.pci-project--qalyvyron')&&cinematicIntroCss.includes('.pci-project--trilyva'),'cinematic intro has reduced-motion handling and project-specific themes');
for (const [projectKey,pagePath] of [
  ['tunrun','projects/tunrun/index.html'],
  ['webedyts','projects/webedyts/index.html'],
  ['qalyvyron','projects/qalyvyron/index.html'],
  ['trilyva','projects/trilyva/index.html'],
  ['neo','projects/neo/index.html'],
  ['code-to-svg','projects/code-to-svg/index.html'],
  ['code-to-eps','projects/code-to-eps/index.html'],
  ['format-forge','projects/format-forge/index.html'],
  ['asset-vault','projects/asset-vault/index.html'],
  ['kynestra','projects/kynestra/index.html'],
  ['repo-token-meter','projects/repo-token-meter/index.html']
]) {
  const page=read(pagePath);
  must(page.includes('data-cinematic-intro="'+projectKey+'"')&&page.includes('/assets/css/project-cinematic-intro.css?v=20261013-7')&&page.includes('/assets/js/project-cinematic-intro.js?v=20261013-7'),projectKey.toUpperCase()+' project overview loads its cinematic intro');
}


// Scan every top-level route so each page declares its intended experience.
// Some have a cinematic intro, PHASEBREAK is a standalone page, and two old URLs redirect.
const legacyProjectRedirects = new Set([
  'projects/code-motion/index.html',
  'projects/razim-fps/index.html'
]);
const cinematicProjectPages = new Set([
  'projects/tunrun/index.html',
  'projects/webedyts/index.html',
  'projects/qalyvyron/index.html',
  'projects/trilyva/index.html',
  'projects/neo/index.html',
  'projects/code-to-svg/index.html',
  'projects/code-to-eps/index.html',
  'projects/format-forge/index.html',
  'projects/asset-vault/index.html',
  'projects/kynestra/index.html',
  'projects/repo-token-meter/index.html'
]);
const standaloneProjectPages = new Set([
  'projects/phasebreak/index.html',
  'projects/hollow-texture-lab/index.html',
  'projects/fracture/index.html',
  'projects/pyee/index.html',
  'projects/soryvyn/index.html',
  'projects/trss-sample-recorder/index.html',
  'projects/trss/index.html',
  'projects/bteb-fast-results/index.html',
  'projects/splytie/index.html',
  'projects/typing-lesson/index.html',
  'projects/vectyz/index.html',
  'projects/thrilyva/index.html',
  'projects/kageframe/index.html'
]);
const customExperienceProjectPages = new Set([
  'projects/bncagrocare/index.html'
]);
const topLevelProjectIndexes = fs.readdirSync(path.join(ROOT,'projects'),{withFileTypes:true})
  .filter(entry=>entry.isDirectory())
  .map(entry=>path.join('projects',entry.name,'index.html').split(path.sep).join('/'))
  .filter(exists)
  .sort();
must(topLevelProjectIndexes.length===cinematicProjectPages.size+standaloneProjectPages.size+legacyProjectRedirects.size+customExperienceProjectPages.size,
  'every top-level project route has a registered experience or an explicit legacy redirect');
for(const pagePath of topLevelProjectIndexes) {
  const page=read(pagePath);
  const introMatch=page.match(/\bdata-cinematic-intro=["']([^"']+)["']/);
  if(introMatch) {
    must(cinematicProjectKeys.includes(introMatch[1]),pagePath+' uses a registered cinematic profile');
    must(cinematicProjectPages.has(pagePath),pagePath+' is part of the cinematic regression suite');
    must(page.includes('/assets/css/project-cinematic-intro.css?v=20261013-7')&&page.includes('/assets/js/project-cinematic-intro.js?v=20261013-7'),
      pagePath+' loads the matching cinematic intro assets');
  } else if(standaloneProjectPages.has(pagePath)) {
    must(!page.includes('/assets/js/project-cinematic-intro.js'),pagePath+' remains a direct standalone project page');
  } else if(customExperienceProjectPages.has(pagePath)) {
    const bncExperience=read('projects/bncagrocare/experience/main.js');
    const bncEnvironment=read('projects/bncagrocare/experience/environment.mjs');
    const bncSpecimen=read('projects/bncagrocare/experience/mustard-specimen.mjs');
    must(page.includes('id="world-canvas"')&&page.includes('experience/site.css')&&page.includes('experience/main.js')&&page.includes('experience/trilyva-field-film.js'),
      pagePath+' loads its dedicated Three.js field experience and TRILYVA animation');
    must(bncExperience.includes('new THREE.WebGPURenderer')&&bncExperience.includes('specimen.createMustardFieldAssets(THREE)')&&bncExperience.includes('detail.createMustardField(THREE, world, random, fieldAssets)')&&bncExperience.includes('detail.createGrassField(THREE, world, random)')&&bncExperience.includes('composition: "mustard-field"')&&bncExperience.includes('plantCount: cropField.count'),
      pagePath+' loads the culling-aware metre-authored mustard crop field and natural grass layer');
    must(bncSpecimen.includes('metreAuthored: true')&&bncSpecimen.includes('createMustardSiliqueCutaway')&&bncSpecimen.includes('primaryBranches: profile.primaryBranches'),pagePath+' uses the metre-calibrated botanical specimen module');
    must(bncSpecimen.includes('createMustardFlowerAnatomy')&&bncSpecimen.includes('createMustardSiliqueCutaway')&&bncSpecimen.includes('createMustardFieldAssets'),pagePath+' uses the botanical specimen module with complete flower and fruit anatomy');
    must(bncEnvironment.includes('createAtmosphere')&&bncEnvironment.includes('BNC / Natural Atmospheric Sky')&&bncEnvironment.includes('BNC / Distant Field Edge'),
      pagePath+' includes its natural sky texture, clouds and distant tree line');
    must(bncEnvironment.includes('createTerrain')&&bncEnvironment.includes('createAtmosphere')&&bncEnvironment.includes('BNC / Natural Atmospheric Sky')&&bncEnvironment.includes('BNC / Natural Field Soil'),pagePath+' includes a procedural sky and textured soil base for the single-specimen scene');
    must(bncEnvironment.includes('createGrassGeometry')&&bncEnvironment.includes('roughnessMap')&&bncEnvironment.includes('leavesPerPlant = 6')&&bncEnvironment.includes('maxPrimaryBranches = 4')&&bncEnvironment.includes('secondaryBranchesPerPrimary = 2'),
      pagePath+' combines dense mustard rows with rough PBR soil and varied leaves');
    must(bncEnvironment.includes('specimenAssets.petiole')&&bncEnvironment.includes('petioles.setMatrixAt')&&bncEnvironment.includes('writeRacemeAxis')&&bncEnvironment.includes('writeSegment(flowerPedicels'),pagePath+' connects field leaves, flowers and fruit to real plant nodes and raceme axes');
    must(bncSpecimen.includes('BNC / Secondary Mustard Raceme')&&bncSpecimen.includes('secondaryBranches: profile.primaryBranches * secondaryBranchesPerPrimary'),pagePath+' has a primary/secondary branch hierarchy on its hero mustard specimen');
    must(bncEnvironment.includes('makeCloudTexture')&&bncEnvironment.includes('BNC / Natural Field Soil')&&bncEnvironment.includes('BNC / Distant Field Edge'),
      pagePath+' includes atmospheric clouds, field-floor details and a natural terrain edge');
    must(bncExperience.includes('visibilitychange')&&bncExperience.includes('webglcontextlost')&&bncExperience.includes('prefers-reduced-motion'),
      pagePath+' handles hidden tabs, graphics context loss and reduced motion');
    must(!page.includes('/assets/js/project-cinematic-intro.js'),pagePath+' does not stack the generic project intro over its custom experience');
  } else {
    must(legacyProjectRedirects.has(pagePath),pagePath+' has an intro or an explicitly approved legacy redirect');
    must(/(?:window\.)?location\.replace\(/.test(page),pagePath+' legacy redirect has a client-side destination');
    must(!page.includes('/assets/js/project-cinematic-intro.js'),pagePath+' redirect avoids mounting a cinematic overlay');
  }
}
must([...standaloneProjectPages].every(pagePath=>topLevelProjectIndexes.includes(pagePath)),
  'standalone native project pages remain registered');
must([...legacyProjectRedirects].every(pagePath=>topLevelProjectIndexes.includes(pagePath)),
  'both documented legacy project redirects still exist');


function testCinematicIntroRuntime(projectKey, closeWithEscape=false, closeAutomatically=false, imageInitiallyLoaded=true) {
  const makeClassList=(getName,setName)=>({
    add(...tokens){const next=new Set(String(getName()).split(/\s+/).filter(Boolean));tokens.forEach(token=>next.add(token));setName(Array.from(next).join(' '));},
    remove(...tokens){const next=new Set(String(getName()).split(/\s+/).filter(Boolean));tokens.forEach(token=>next.delete(token));setName(Array.from(next).join(' '));},
    contains(token){return String(getName()).split(/\s+/).includes(token)}
  });
  const storage=new Map();
  const timeouts=[];
  const listeners=new Map();
  const skipHandlers={};
  const headingAttrs=new Set();
  let intro;
  let homeMount=null;
  const homeCardParent={
    children:[],
    insertBefore(node,referenceNode){
      if(node.parentNode&&typeof node.parentNode.removeChild==='function')node.parentNode.removeChild(node);
      const at=this.children.indexOf(referenceNode);
      if(at<0)throw new Error('Expected insertion reference to exist in the ID card parent.');
      this.children.splice(at,0,node);node.parentNode=this;return node;
    },
    removeChild(node){this.children=this.children.filter(child=>child!==node);node.parentNode=null;return node;}
  };
  let homeCard=null;
  const homeImage={complete:imageInitiallyLoaded,naturalWidth:imageInitiallyLoaded?1280:0,handlers:{},addEventListener(type,fn){this.handlers[type]=fn;},removeEventListener(type,fn){if(this.handlers[type]===fn)delete this.handlers[type];}};
  const originalHomeCardClassName='id-card tilt reveal';
  const originalHomeCardStyle='--delay:3';
  const originalHomeCardDataReveal='';
  if(projectKey==='home'){
    const cardAttrs={style:originalHomeCardStyle,'data-reveal':originalHomeCardDataReveal};
    homeCard={
      tagName:'ARTICLE',
      className:originalHomeCardClassName,
      attrs:cardAttrs,
      parentNode:homeCardParent,
      getAttribute(name){return Object.prototype.hasOwnProperty.call(cardAttrs,name)?cardAttrs[name]:null;},
      setAttribute(name,value){cardAttrs[name]=String(value);},
      removeAttribute(name){delete cardAttrs[name];},
      focus(){documentMock.activeElement=homeCard;},
      querySelector(selector){return selector==='.id-constellation'?homeImage:null;}
    };
    homeCard.classList=makeClassList(()=>homeCard.className,value=>{homeCard.className=value;});
    homeCardParent.children.push(homeCard);
  }
  const heading={
    attrs:headingAttrs,
    hasAttribute(name){return headingAttrs.has(name)},
    setAttribute(name,value){headingAttrs.add(name);this[name]=value},
    removeAttribute(name){headingAttrs.delete(name);delete this[name]},
    focus(){documentMock.activeElement=heading},
    addEventListener(){},
  };
  const documentMock={
    activeElement:null,
    createElement(tag){
      const attrs={};
      const skip={
        handlers:skipHandlers,
        addEventListener(type,fn){skipHandlers[type]=fn},
        focus(){documentMock.activeElement=skip},
        setAttribute(name,value){attrs[name]=value}
      };
      const loaderTitle={textContent:'LOADING ORIGINAL CONSTELLATION'};
      const loaderDetail={textContent:'FETCHING JPG'};
      const footerStatus={textContent:'TR / IMAGE PREPARATION'};
      homeMount={
        className:'pci-home-id-mount',
        children:[],
        parentNode:null,
        appendChild(node){
          if(node.parentNode&&typeof node.parentNode.removeChild==='function')node.parentNode.removeChild(node);
          node.parentNode=this;this.children.push(node);return node;
        },
        removeChild(node){this.children=this.children.filter(child=>child!==node);node.parentNode=null;return node;}
      };
      intro={
        tagName:tag.toUpperCase(),
        className:'',
        classList:(()=>{const classes=new Set();return{add(value){classes.add(value)},remove(value){classes.delete(value)},contains(value){return classes.has(value)}}})(),
        attrs,
        parentNode:null,
        innerHTML:'',
        setAttribute(name,value){attrs[name]=value},
        addEventListener(){},
        removeEventListener(){},
        focus(){documentMock.activeElement=intro},
        contains(node){return node===intro||node===skip||node===homeMount||(homeMount&&homeMount.children.includes(node))},
        querySelector(selector){
          if(selector==='.pci-skip')return skip;
          if(selector==='.pci-home-id-mount'&&projectKey==='home')return homeMount;
          if(selector==='.pci-home-loading-label'&&projectKey==='home')return loaderTitle;
          if(selector==='.pci-home-loading-detail'&&projectKey==='home')return loaderDetail;
          if(selector==='.pci-home-bottom-label'&&projectKey==='home')return footerStatus;
          return null;
        }
      };
      intro.skip=skip;
      return intro;
    },
    createComment(text){return{nodeType:8,textContent:text,parentNode:null};},
    querySelector(selector){
      if(selector==='.pci-skip')return intro&&intro.skip;
      if(selector==='main h1')return heading;
      if(selector==='main .id-card'&&projectKey==='home')return homeCard;
      return null;
    },
    addEventListener(type,fn){listeners.set(type,fn)},
    removeEventListener(type){listeners.delete(type)}
  };
  const body={
    classList:(()=>{const classes=new Set();return{add(value){classes.add(value)},remove(value){classes.delete(value)},contains(value){return classes.has(value)}}})(),
    children:[],
    getAttribute(name){return name==='data-cinematic-intro'?projectKey:null},
    appendChild(node){if(node.parentNode&&typeof node.parentNode.removeChild==='function')node.parentNode.removeChild(node);node.parentNode=this;this.children.push(node);return node;},
    removeChild(node){this.children=this.children.filter(child=>child!==node);node.parentNode=null;return node;}
  };
  documentMock.body=body;
  const windowMock={
    sessionStorage:{
      getItem(key){return storage.has(key)?storage.get(key):null},
      setItem(key,value){storage.set(key,value)}
    },
    matchMedia(){return {matches:false}},
    requestAnimationFrame(callback){callback(16)},
    setTimeout(callback,delay){timeouts.push({callback,delay});return timeouts.length},
    clearTimeout(){},
  };
  vm.runInNewContext(cinematicIntroJs,{
    window:windowMock,
    document:documentMock,
    console,
    setTimeout:windowMock.setTimeout,
    clearTimeout:windowMock.clearTimeout
  },{filename:'project-cinematic-intro.js'});
  const expectedTitles={
    home:'TAMASRAZIM',tunrun:'TUNRUN',webedyts:'WEBEDYTS',qalyvyron:'QALYVYRON',trilyva:'TRILYVA',
    neo:'NEO','code-to-svg':'CODE → SVG','code-to-eps':'CODE → EPS',
    'format-forge':'FORMAT FORGE','asset-vault':'STOCK ASSET VAULT',
    kynestra:'KYNESTRA',bncagrocare:'BNC AGROCARE','repo-token-meter':'REPO TOKEN METER'
  };
  if(projectKey==='home'&&!imageInitiallyLoaded){
    must(intro.classList.contains('pci-home-waiting')&&!intro.classList.contains('pci-is-live'),'homepage shows the animated loader before the JPG loads');
    must(intro.innerHTML.includes('pci-home-loading')&&timeouts.some(timer=>timer.delay===12000)&&!timeouts.some(timer=>timer.delay===8500),'homepage loader remains active without starting the 8.5-second reveal timer');
    const onLoad=homeImage.handlers.load;
    must(typeof onLoad==='function','homepage listens for the original JPG load event');
    homeImage.complete=true;homeImage.naturalWidth=1280;onLoad();
    must(!intro.classList.contains('pci-home-waiting')&&intro.classList.contains('pci-is-live')&&timeouts.some(timer=>timer.delay===8500),'homepage begins the full reveal only when the JPG is ready');
  }
  const expectedDuration=projectKey==='home'?8500:4250;
  const sessionKey=projectKey==='home'?'tamasrazim-cinematic-intro-v7:home':'tamasrazim-cinematic-intro-v1:'+projectKey;
  must(body.children.length===1&&intro.innerHTML.includes(expectedTitles[projectKey]),projectKey.toUpperCase()+' intro mounts its own title and layout');
  must(body.classList.contains('pci-lock')&&intro.classList.contains('pci-is-live')&&typeof skipHandlers.click==='function'&&timeouts.some(timer=>timer.delay===expectedDuration),projectKey.toUpperCase()+' intro starts, exposes Skip, locks scrolling, and uses the expected duration');
  if(projectKey==='home'){
    must(homeMount.children[0]===homeCard&&homeCard.parentNode===homeMount&&homeCard.classList.contains('pci-home-built-card'),'homepage intro mounts the exact existing identity-card DOM node');
    must(homeCard.getAttribute('style')===originalHomeCardStyle&&homeCard.getAttribute('data-reveal')===originalHomeCardDataReveal,'homepage ID card retains its native attributes while assembled');
  }
  let escapePrevented=false;
  if(closeAutomatically){
    const autoClose=timeouts.find(timer=>timer.delay===expectedDuration);
    must(!!autoClose&&typeof autoClose.callback==='function',projectKey.toUpperCase()+' schedules its automatic dismissal');
    autoClose.callback();
  } else if(closeWithEscape){
    const keyHandler=listeners.get('keydown');
    must(typeof keyHandler==='function',projectKey.toUpperCase()+' registers its keyboard handler');
    keyHandler({key:'Escape',preventDefault(){escapePrevented=true}});
  } else {
    skipHandlers.click();
  }
  const closeMethod=closeAutomatically?'automatic timeout':closeWithEscape?'Escape':'Skip';
  must(!body.classList.contains('pci-lock')&&intro.classList.contains('pci-is-leaving')&&storage.get(sessionKey)==='shown'&&(!closeWithEscape||escapePrevented),projectKey.toUpperCase()+' '+closeMethod+' closes, restores scrolling, and records the session');
  if(projectKey==='home'){
    must(homeCard.parentNode===homeCardParent&&homeCardParent.children.length===1&&homeCardParent.children[0]===homeCard,'homepage '+closeMethod+' returns the exact same ID card to its original DOM position');
    must(homeCard.className===originalHomeCardClassName&&homeCard.getAttribute('style')===originalHomeCardStyle&&homeCard.getAttribute('data-reveal')===originalHomeCardDataReveal,'homepage '+closeMethod+' restores the ID card original classes and inline attributes');
  }
}
for(const projectKey of cinematicProjectKeys) testCinematicIntroRuntime(projectKey);
for(const projectKey of cinematicProjectKeys) testCinematicIntroRuntime(projectKey,true);
for(const projectKey of cinematicProjectKeys) testCinematicIntroRuntime(projectKey,false,true);
testCinematicIntroRuntime('home');
testCinematicIntroRuntime('home',true);
testCinematicIntroRuntime('home',false,true);
testCinematicIntroRuntime('home',false,false,false);

function testCinematicIntroEarlyExit(projectKey, prefersReducedMotion, alreadyShown) {
  const classes=new Set();
  let children=0;
  const body={
    classList:{add(value){classes.add(value)},remove(value){classes.delete(value)},contains(value){return classes.has(value)}},
    getAttribute(name){return name==='data-cinematic-intro'?projectKey:null},
    appendChild(){children++}
  };
  const windowMock={
    matchMedia(){return {matches:prefersReducedMotion}},
    sessionStorage:{
      getItem(key){const expectedKey=projectKey==='home'?'tamasrazim-cinematic-intro-v7:home':'tamasrazim-cinematic-intro-v1:'+projectKey;return alreadyShown&&key===expectedKey?'shown':null},
      setItem(){}
    }
  };
  const documentMock={body,createElement(){throw new Error('Intro should not create an overlay on this path.')}};
  vm.runInNewContext(cinematicIntroJs,{window:windowMock,document:documentMock},{filename:'project-cinematic-intro-early-exit.js'});
  must(children===0&&!classes.has('pci-lock'),projectKey.toUpperCase()+' '+(prefersReducedMotion?'respects reduced-motion preference':'does not replay after being shown in this tab'));
}
testCinematicIntroEarlyExit('tunrun',true,false);
testCinematicIntroEarlyExit('tunrun',false,true);
testCinematicIntroEarlyExit('home',true,false);
testCinematicIntroEarlyExit('home',false,true);

const iconLibrarySource=read('projects/code-to-eps/workspace/vector-icon-library.js');
execFileSync(process.execPath,['--check',path.join(ROOT,'projects/code-to-eps/workspace/vector-icon-library.js')]);
const iconCtx={window:{}};
vm.runInNewContext(iconLibrarySource,iconCtx,{filename:'vector-icon-library.js'});
const iconLib=iconCtx.window.TAMAS_ICON_LIBRARY;
must(iconLib && iconLib.total===10000,'CODE-EPS icon library contains exactly 10,000 assets');
must(iconLib.families.length===100,'CODE-EPS icon library contains 100 families');
must(iconLib.domains.length===20,'CODE-EPS icon library contains 20 subject domains');
must(iconLib.perFamily===100,'CODE-EPS icon library has 100 variants per family');
must(iconLib.items.length===10000,'CODE-EPS icon item array contains 10,000 records');
const iconIds=new Set(),iconFiles=new Set();
for(const item of iconLib.items){
  must(!iconIds.has(item.id),'CODE-EPS icon IDs are unique: '+item.id); iconIds.add(item.id);
  must(item.title.length<=70,'CODE-EPS icon title <=70 chars: '+item.id);
  must(item.description.length>=150&&item.description.length<=200,'CODE-EPS icon description 150–200 chars: '+item.id);
  must(item.keywords.length>=45&&item.keywords.length<=50,'CODE-EPS icon keyword count 45–50: '+item.id);
  must(item.filename.eps.endsWith('.eps')&&item.filename.svg.endsWith('.svg'),'CODE-EPS icon filenames have EPS/SVG extensions: '+item.id);
  must(!iconFiles.has(item.filename.eps),'CODE-EPS EPS filenames are unique: '+item.filename.eps); iconFiles.add(item.filename.eps);
}
const fakePath=()=>({moveTo(){},lineTo(){},bezierCurveTo(){},closePath(){}});
const fakeVec=new Proxy({},{
  get(target,key){
    if(key==='path') return fn=>{fn(fakePath());return fakeVec};
    return (...args)=>fakeVec;
  }
});
const sampleSet=[0,1,9,10,99,100,999,1000,4999,5000,9999];
iconCtx.TAMAS_ICON_LIBRARY=iconLib;
for(const idx of sampleSet){
  const item=iconLib.items[idx];
  const fn=new Function('v','W','H','TAMAS_ICON_LIBRARY',iconLib.codeFor(item)+'\nreturn renderFrame;');
  const renderFrame=fn(fakeVec,4000,4000,iconLib);
  renderFrame(0,0,60,fakeVec,4000,4000);
}
must(read('projects/code-to-eps/workspace/index.html').includes('./vector-icon-library.js'),'CODE-EPS loads canonical 10K icon library');
must(read('projects/code-to-eps/workspace/index.html').includes('id="iconFamily"'),'CODE-EPS exposes stock icon family selector');
must(read('projects/code-to-eps/workspace/index.html').includes('id="allIconEpsBtn"'),'CODE-EPS exposes 10K icon EPS batch export');
must(read('projects/code-to-eps/workspace/index.html').includes('id="allIconSvgBtn"'),'CODE-EPS exposes 10K icon SVG batch export');
must(read('projects/code-to-eps/workspace/index.html').includes('const batchSize=50'),'CODE-EPS icon batch exporter uses groups of 50');

const routeMenuPages=[
  'projects/trilyva/index.html',
  'projects/neo/index.html',
  'projects/tunrun/index.html',
  'projects/code-to-svg/index.html',
  'projects/code-to-eps/index.html',
  'projects/format-forge/index.html',
  'projects/asset-vault/index.html',
  'projects/kynestra/index.html',
  'projects/repo-token-meter/index.html',
  'projects/webedyts/index.html',
  'projects/qalyvyron/index.html',
  'projects/neo/download/index.html',
  'projects/kynestra/download/index.html',
  'projects/code-to-svg/workspace/index.html',
  'projects/format-forge/workspace/index.html',
  'projects/code-to-eps/workspace/index.html',
  'projects/repo-token-meter/workspace/index.html',
  'asset-vault/index.html'
];
const mainSiteRoutes=['/projects/','/work/','/about/','/approach/','/elsewere/','/licences/'];
const bncLanding=read('projects/bncagrocare/index.html');
for(const route of ['#field','#products','#contact'])
  must(bncLanding.includes('href="'+route+'"'),'BNC landing navigation includes '+route);
must(bncLanding.includes('href="/projects/bncagrocare/invoice/"'),'BNC landing page retains the representative invoice workspace link outside the customer navigation');
for(const file of routeMenuPages){
  const page=read(file);
  const menuStart=page.indexOf('<details class="site-page-menu">');
  const menuEnd=page.indexOf('</details>',menuStart);
  must(menuStart>=0&&menuEnd>menuStart,file+' has the compact main-site route menu');
  const menuHtml=page.slice(menuStart,menuEnd+'</details>'.length);
  for(const route of mainSiteRoutes) must(menuHtml.includes('href="'+route+'"'),file+' route menu links to '+route);
  must(page.includes('/assets/css/site-navigation.css?v=20261012-1'),file+' loads route-menu styles');
  must(page.includes('/assets/js/site-navigation.js?v=20261012-1'),file+' loads route-menu keyboard and dismissal behavior');
}

console.log('Global site validation complete.');

must(siteCss.includes('.v6-hero-scene{position:absolute;z-index:0;'),'homepage places the hero canvas above the dark gradient veil');
must(siteCss.includes('#projectCanvas{position:absolute;z-index:0;'),'project spotlight canvas remains visible beneath its lighting overlay');
must(siteJs.includes('time*.32*(r+1)')&&siteJs.includes('time*.22*(r+1)'),'3D orbital rings rotate at an observable rate');
must(siteJs.includes('time*.24*(ring.index+1)')&&siteJs.includes('Math.sin(time*2.4)'),'moving highlight arcs and pulsing core provide visible animation cues');
