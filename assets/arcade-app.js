import {buildArcadeCatalog} from './arcade-catalog.js?v=rain-post-1';
import {createDeadCircuitWindow} from './dead-circuit-window.js?v=dc-field-20261101-1';
import {readReturnState,writeReturnState,clearReturnState,navigateAfterDispose} from './arcade-navigation.js';
import {createLoadingScreen} from './arcade-loading.js';
import {createCabinetGame,placeCabinetScreen} from './arcade-cabinet.js';
import {screenProjection} from './arcade-screen-projection.js';
import {createCabinetMenu} from './arcade-menu.js';
import {createTokenEntry} from './token-entry/token-entry.js?v=starlite-2';
import {createShow,createArcadeAudio} from './starlite-show.js';
import {createCabinetSession} from './arcade-session.js';
import {isCabinetMode,exitOnOutsidePress,canCaptureOnExit} from './arcade-interaction.js';
import {createApprovedCabinetArt} from './cabinet-menu/approved-art.js';

const $=id=>document.getElementById(id);
const games=buildArcadeCatalog(location,window.ArcadeCodexLinks);
const controls=$('controls'),directory=$('mobile-fallback'),actions=$('cabinet-actions'),status=$('load-status');
const loading=createLoadingScreen({root:$('scene-loading'),status,steps:[...document.querySelectorAll('.loading-steps li')]});
let controller=null,failed=false,mode='loading',selected=-1,loadPromise=null,generation=0,pending=null,pendingSceneFocus=false;
let navigationObserver=null;
let screenMap=null,cabinetMenu=null,approvedArt=null;
let show=null,externalToken=null,credit=false;
const audio=createArcadeAudio();
const tokens=new Map();
function caption(text){const el=$('coin-caption');if(el.textContent!==text)el.textContent=text}
function syncDock(){
  const game=games[selected];if(!game)return;
  const external=game.id==='dead-circuit';
  $('machine-name').textContent=game.comingSoon?game.name:credit?'Credit 01':external&&deadCircuitWindow.active?'Playing in new tab':'Free play';
  $('coin-label').textContent=game.comingSoon?'Coming soon':external&&deadCircuitWindow.active?'Return to game':external&&credit?'Press start':'Insert coin';
  $('coin-button').disabled=!!game.comingSoon;
  $('coin-button').setAttribute('aria-label',$('coin-label').textContent+' · '+game.name);
}
function cancelExternal(){
  externalToken?.cancel('back');externalToken?.reset();externalToken=null;credit=false;
}
function launchExternal(game){
  if(credit||deadCircuitWindow.active||!tokens.has(selected)){
    cancelExternal();deadCircuitWindow.open(game);syncDock();return;
  }
  const owned=externalToken=tokens.get(selected);
  showMode('inserting');focusCabinetCancel();startPresentation();
  owned.start({preload:Promise.resolve(true)}).then(()=>{
    if(externalToken!==owned||mode!=='inserting')return;
    owned.reset();credit=true;showMode('inspect');syncDeadCircuitStatus();
    $('coin-button').focus({preventScroll:true});startPresentation();
  }).catch(e=>{if(e.name!=='AbortError'&&externalToken===owned){cancelExternal();showMode('inspect');syncDeadCircuitStatus()}});
}
const tokenFactories=new Map();
const directoryButtons=[];
const deadCircuitWindow=createDeadCircuitWindow({
  onPark:()=>{controller?.pause();controller?.stopPresentation?.();},
  onStatus:syncDeadCircuitStatus,
  onReturn:()=>{if(mode==='inspect'&&games[selected]?.id==='dead-circuit'){startPresentation();$('cabinet-play').focus({preventScroll:true});}},
});
function syncDeadCircuitStatus(phase=deadCircuitWindow.status){
  if(games[selected]?.id!=='dead-circuit')return;
  const open=deadCircuitWindow.active;
  $('cabinet-play').textContent=open?'Return to game':credit?'Start in new tab':'Insert coin';syncDock();
  $('cabinet-play').setAttribute('aria-label',open?'Return to Dead Circuit game tab':'Play Dead Circuit (opens in a new tab)');
  $('cabinet-lifecycle-status').hidden=phase==='idle';
  $('cabinet-lifecycle-status').textContent=phase==='blocked'?'Your browser blocked the new tab. Opening the game here.':open?'Dead Circuit is open in its own tab. Play returns to that run.':'';
}
const cabinetGame=createCabinetGame({host:$('game-frame'),onEscape:()=>returnToScene(),onMenu:returnToCabinetMenu,onState:showGameOpening});
const cabinetSession=createCabinetSession({game:cabinetGame,tokenFor:()=>{if(!tokens.has(selected)&&tokenFactories.has(selected))tokens.set(selected,tokenFactories.get(selected)());return tokens.get(selected);},
  onStart:()=>{showMode('inserting');focusCabinetCancel();startPresentation();},
  onReady:attempt=>{controller?.stopPresentation?.();cabinetMenu?.ready(attempt.requestId);showMode('play');setGameExpanded(true);},
  onError:(error,attempt)=>{cabinetMenu?.error(attempt.requestId,error);showMode('inspect');$('cabinet-lifecycle-status').hidden=false;$('cabinet-lifecycle-status').textContent='This game could not be opened. Try Start again, or return to the aisle.';updateRecovery('error');startPresentation();cabinetMenu?.enabled?cabinetMenu.focus():$('cabinet-play').focus();},
});
const handoff=window.pazneriaRoomHandoff;
let freshHandoff=!!(handoff?.active&&handoff.room==='arcade'&&handoff.camera==='default-entry-v1'),handoffWait=null,handoffObserver=null;
const handoffTargets=['scene-container','site-nav','controls','cabinet-actions','mobile-fallback','touch-controls'].map($);
function updateNavigationInset() {
  const bottom=Math.ceil($('site-nav').getBoundingClientRect().bottom);
  document.documentElement.style.setProperty('--site-nav-bottom',bottom+'px');
}
function observeNavigation() {
  updateNavigationInset();
  if(!navigationObserver&&typeof ResizeObserver==='function'){
    navigationObserver=new ResizeObserver(updateNavigationInset);navigationObserver.observe($('site-nav'));
  }
}
function releaseNavigation() {navigationObserver?.disconnect();navigationObserver=null;}
function setGameExpanded(expanded) {
  document.body.dataset.gameExpanded=String(expanded);
}
function focusCabinetCancel(){if(cabinetMenu?.enabled)cabinetMenu.focus();else $('cabinet-screen-back').focus({preventScroll:true});}
function updateRecovery(phase=cabinetGame.phase) {
  const recovery=!cabinetMenu?.enabled&&['inspect','inserting'].includes(mode)&&['delayed','error'].includes(phase);
  $('cabinet-recovery').hidden=!recovery;$('game-retry').hidden=!recovery;
}
function showGameOpening(phase) {
  const visible=['opening','delayed','error'].includes(phase),game=games[selected];
  $('game-opening').hidden=!visible;$('game-retry').hidden=!['delayed','error'].includes(phase);
  $('game-frame').setAttribute('aria-busy',String(['opening','delayed'].includes(phase)));
  $('game-load-message').textContent=phase==='opening'?`Opening ${game?.name||'game'}…`
    :phase==='delayed'?'This game is taking longer to open. Keep waiting, try again, or open it full page.'
    :phase==='error'?'This game could not be opened. Try again, or open it full page.':'';
  if(mode==='inserting'){
    $('cabinet-lifecycle-status').hidden=false;
    $('cabinet-lifecycle-status').textContent=phase==='delayed'?'The game is taking longer to open. Keep waiting, try again, or return to the aisle.':phase==='error'?'The game could not be opened.':phase==='prepared'?'Token accepted. Opening the game.':`Inserting token · opening ${game?.name||'game'}`;
  }
  updateRecovery(phase);
}
function layoutScreen(rect){
  screenMap=placeCabinetScreen(actions,rect,screenProjection);
  placeCabinetScreen($('cabinet-game'),rect,screenProjection);
}
function startPresentation(){
  if(games[selected]?.id==='dead-circuit'&&deadCircuitWindow.active)return;
  let repaint=true;
  controller?.present?.((dt,time)=>{
    const moving=show?.advance(dt);
    cabinetMenu?.update(dt,time);
    const token=tokens.get(selected),changed=token?.update(dt);
    if(mode==='inserting'){
      const waiting=cabinetGame.phase==='delayed';
      caption(waiting?'Still loading · Esc to cancel':show?.accepted?'Credit 01  ·  Ready':'Inserting coin');
    }
    // The game picker is a DOM plane. Repaint the 3D room only when the
    // camera or coin moves, or when entering the cabinet from another mode.
    const draw=repaint||moving||changed;
    repaint=false;return !!draw;
  });
}
function cancelLaunch(){cabinetSession.cancel();if(mode==='inserting'){showMode('inspect');startPresentation();cabinetMenu?.focus();}}
function returnToCabinetMenu(){if(!controller)return;cabinetMenu?.cancel();controller.pause();show?.focus(selected,true);showMode('inspect');cabinetMenu?.focus();startPresentation();}
function syncHandoff() {
  const covered=!!(handoff?.active&&handoff.room==='arcade');
  handoffTargets.forEach(element=>{element.inert=covered||(element===$('site-nav')&&element.hidden);});
  if(covered)return;
  handoffObserver?.disconnect();handoffObserver=null;
  const wait=handoffWait;handoffWait=null;wait?.resolve(wait.token===generation&&mode==='loading'&&!!controller);
}
if(freshHandoff){handoffObserver=new MutationObserver(syncHandoff);handoffObserver.observe(document.documentElement,{attributes:true,attributeFilter:['data-room-handoff']});syncHandoff();}
function cancelHandoff() {
  freshHandoff=false;handoff?.fail();syncHandoff();
}
function revealHandoff(token) {
  if(!handoff?.active)return Promise.resolve(token===generation&&mode==='loading'&&!!controller);
  return new Promise(resolve=>{handoffWait={resolve,token};handoff.ready();syncHandoff();});
}
function storage() {try{return sessionStorage;}catch{return null;}}
const readState=()=>readReturnState(storage(),{cabinetCount:games.length});
function save(index) {writeReturnState(storage(),index,{cabinetCount:games.length});}
function showMode(next) {
  if(!['inserting','inspect'].includes(next)){cancelExternal();show?.reset()}
  if(next==='inserting')caption('Inserting coin');
  if(next==='inspect')syncDock();
  audio.room(['explore','inspect'].includes(next));
  $('deck').hidden=!['explore','inspect','inserting','paused'].includes(next);
  if(!['play','inserting'].includes(next)){setGameExpanded(false);cabinetSession.cancel();}
  if(!['inspect','inserting'].includes(next))controller?.stopPresentation?.();
  mode=next;document.body.dataset.mode=next;controls.hidden=next!=='help';directory.hidden=next!=='directory';actions.hidden=next!=='inspect'&&next!=='inserting';
  $('cabinet-menu').hidden=false;$('cabinet-game').hidden=!['play','inserting'].includes(next);
  $('site-nav').hidden=!['help','directory'].includes(next);$('site-nav').inert=$('site-nav').hidden;
  $('cabinet-lifecycle-status').hidden=next!=='inserting';updateRecovery();
  $('scene-container').setAttribute('aria-busy',String(next==='loading'));
  $('reticle').hidden=next!=='explore';$('target-hint').hidden=true;
  $('touch-controls').hidden=next!=='explore'||!(matchMedia('(pointer: coarse)').matches||innerWidth<768);
  directoryButtons.forEach(button=>{button.hidden=!controller||failed;});
}
function showHelp() {if(mode==='loading')dispose();controller?.pause();loading.hide();showMode('help');$('close-controls').focus();}
function openDirectory() {
  if(mode==='loading')dispose();controller?.pause();loading.hide();showMode('directory');$('return-to-3d').hidden=failed;
  if(!failed)$('directory-message').textContent=controller?'Choose a cabinet to drop in a free coin. Launch opens a game directly in a new tab.':'Open a game in a new tab, or return to the 3D arcade.';
  updateNavigationInset();window.scrollTo(0,0);$('directory-title').tabIndex=-1;$('directory-title').focus({preventScroll:true});
}
function releasePending() {const owned=pending;pending=null;owned?.world?.dispose();owned?.renderer.dispose();owned?.renderer.forceContextLoss();}
function dispose({leaving=false}={}) {cancelExternal();show?.reset();show=null;audio.room(false);if(leaving)releaseNavigation();generation++;pendingSceneFocus=false;cabinetSession.cancel();cabinetMenu?.dispose();cabinetMenu=null;tokens.forEach(token=>token.dispose());tokens.clear();tokenFactories.clear();cancelHandoff();loading.cancel();controller?.dispose();controller=null;releasePending();loadPromise=null;}
async function navigate(url,index=null) {
  if(index!==null)save(index);else clearReturnState(storage());
  loading.begin();status.textContent='Leaving Arcade';showMode('loading');
  await navigateAfterDispose(url,{dispose:()=>dispose({leaving:true}),navigate:destination=>location.assign(destination)});
}
function inspect(index,focus=true,{approach=true}={}) {
  if(!controller)return;
  cabinetSession.cancel();
  cancelExternal();if(focus)audio.choose();
  selected=(index+games.length)%games.length;const game=games[selected];show?.focus(selected,approach);controller.focusGame(selected,{approach});if(!controller)return;showMode('inspect');
  $('cabinet-title').textContent=game.name;$('cabinet-description').textContent=game.description;$('coming-soon').hidden=!game.comingSoon;
  actions.dataset.game=game.id||'';
  $('screen-art').style.backgroundImage='url("'+game.thumbnail+'")';
  $('cabinet-play').textContent='Play';
  if(game.id==='dead-circuit'&&!tokens.has(selected)&&tokenFactories.has(selected))tokens.set(selected,tokenFactories.get(selected)());
  $('cabinet-screen-back').textContent=game.id==='dead-circuit'?'Back to aisle':'Back';
  let fieldNote=$('dead-circuit-cabinet-note');
  if(game.id==='dead-circuit'&&!fieldNote){
    fieldNote=document.createElement('div');fieldNote.id='dead-circuit-cabinet-note';
    fieldNote.innerHTML='<span class="dc-field-label">SONOMA PLAZA / FIELD 01</span><div class="dc-field-facts"><span><b>10:00</b> HOLD OUT</span><span><b>ONE RUN</b> MAKE IT COUNT</span></div><p>Keyboard + mouse · Single player<br>Opens in its own game tab.</p>';
    $('cabinet-native').append(fieldNote);
  }
  if(fieldNote)fieldNote.hidden=game.id!=='dead-circuit';
  for(const [id,url,label] of [['cabinet-play',game.comingSoon?null:game.url,`Play ${game.name}`],['cabinet-guide',game.guideUrl,`Open ${game.name} guide`]]) {
    const link=$(id);link.hidden=!url;link.setAttribute('aria-label',label);if(url)link.href=url;else link.removeAttribute('href');
  }
  cabinetMenu?.mount(game);actions.dataset.craftMenu=String(!!cabinetMenu?.enabled);cabinetMenu?.update(0,0);updateRecovery();startPresentation();
  if(game.id==='dead-circuit'){syncDeadCircuitStatus();$('cabinet-description').textContent='A town gone quiet. A horde closing in. Keep moving, build your kit, and outlast the streets.';}
  if(focus){if(cabinetMenu?.enabled)cabinetMenu.focus();else (game.comingSoon?$('cabinet-screen-back'):$('cabinet-play')).focus();}
}
function playCabinet(selection=null,attempt=null) {
  if(!controller||mode!=='inspect'||games[selected]?.comingSoon)return;
  audio.arm();
  if(cabinetMenu?.enabled&&!attempt){cabinetMenu.start();return;}
  controller.pause();save(selected);const game=games[selected];
  if(game.id==='dead-circuit'){launchExternal(game);return;}
  const launch=selection&&game.name==='RaceGPT'?{...game,url:cabinetMenu.launchUrl(game.url,selection),nativeBridge:'racegpt-v1'}:game;
  $('game-full-page').href=launch.url;$('game-full-page').setAttribute('aria-label',`Open ${game.name} full page`);
  cabinetSession.start(launch,{signal:attempt?.signal,requestId:attempt?.id});
}
function showFailure() {failed=true;dispose();loading.hide();showMode('directory');$('return-to-3d').hidden=true;$('retry-loading').hidden=false;$('directory-message').textContent='The 3D arcade is unavailable. Retry loading or choose a game below.';}
async function initialize() {
  if(controller)return controller;if(loadPromise)return loadPromise;const token=++generation;
  const defaultEntry=freshHandoff;freshHandoff=false;
  loadPromise=(async()=>{
    loading.begin();
    try {
      if(!await loading.stage(0,'Loading engine')||token!==generation)return null;
      approvedArt??=createApprovedCabinetArt();
      const [THREE,{createArcadeScene},{createArcadeController}]=await Promise.all([import('./vendor/three.module.js'),import('./arcade-scene.js?v=starlite-2'),import('./arcade-controller.js?v=starlite-2'),approvedArt.ready]);
      if(token!==generation)return null;
      if(!await loading.stage(1,'Building scene')||token!==generation)return null;
      const renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance',stencil:false});pending={renderer,world:null};
      renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.3;
      const world=createArcadeScene(THREE,renderer,games);pending.world=world;
      if(!await loading.stage(2,'Preparing graphics')||token!==generation)return null;
      for(const texture of world.textures)renderer.initTexture(texture);renderer.compile(world.scene,world.camera);
      // The controller owns cleanup from this point, including failed first render.
      const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
      show=createShow({T:THREE,world,makeToken:createTokenEntry,audio,reduced:()=>reducedMotion.matches});
      pending=null;
      controller=createArcadeController(THREE,renderer,world,{
        container:$('scene-container'),onTarget:anchor=>{const hint=$('target-hint');hint.hidden=!anchor;if(anchor)hint.textContent=anchor.kind==='home'?'E / tap · Home / Exit':`E / tap · ${games[anchor.gameIndex].name}`;},
        onInspect:index=>inspect(index,true,{approach:false}),onHome:()=>navigate('/'),onPause:reason=>{if(mode==='explore'){if(reason==='help'||reason==='unlock')showHelp();else showMode('paused');}else if(mode==='inserting')returnToScene();},onResume:()=>{if(mode==='paused')startExplore();},onFailure:showFailure,
        onScreenLayout:layoutScreen,composeCamera:anchor=>show?.compose(anchor)
      });

      for(const anchor of world.anchors||[])if(anchor.kind==='game'&&anchor.tokenMount)tokenFactories.set(anchor.gameIndex,()=>show.token(anchor));
      cabinetMenu=createCabinetMenu({canvas:$('cabinet-display'),hotspots:$('cabinet-hotspots'),native:$('cabinet-native'),onStart:playCabinet,onBack:returnToScene,onCancel:cancelLaunch,art:approvedArt});
      if(!await loading.stage(3,'Opening Arcade')||token!==generation)return null;
      $('return-to-3d').hidden=false;$('retry-loading').hidden=true;
      if(defaultEntry){
        // Texture upload/compile and the controller's successful default-pose
        // first render are complete. Hold input through the shared cover fade.
        loading.hide();if(!await revealHandoff(token))return null;startExplore(true);
      }else{
        if(mode==='loading') {const state=readState();if(state)inspect(state.cabinetIndex,false);else startExplore();}
        if(!controller)return null;loading.finish();
      }
      return controller;
    } catch(error) {
      if(token!==generation)return null;
      console.warn('Unable to initialize the arcade.',error);showFailure();return null;
    } finally {if(token===generation)loadPromise=null;}
  })();return loadPromise;
}
function startExplore(focus=false,{capture=false,freeLook}={}) {
  if(!controller)return;pendingSceneFocus||=focus;controller.resume(freeLook===undefined?undefined:{freeLook});
  showMode(controller.active?'explore':'paused');
  if(controller.active&&capture)controller.capture();
  if(controller.active&&pendingSceneFocus){pendingSceneFocus=false;$('scene-container').querySelector('canvas')?.focus({preventScroll:true});}
}
function returnToScene(event) {
  cancelExternal();show?.reset();
  cabinetSession.cancel();cabinetMenu?.cancel();
  if(controller){
    controller.returnToAisle?.();
    if(controller){
      // Removing a focused child document can leave Chrome's top document
      // unfocused. Restore its canvas focus before the focus-gated resume.
      if(!document.hidden)$('scene-container').querySelector('canvas')?.focus({preventScroll:true});
      startExplore(true,{freeLook:true,capture:canCaptureOnExit(event)});
    }
  }else if(failed)openDirectory();else {showMode('loading');initialize();}
}
for(const [index,game] of games.entries()) {
  const card=document.createElement('article');card.className='fallback-card';card.style.setProperty('--poster','url("'+game.thumbnail+'")');const title=document.createElement('h2');title.textContent=game.name;
  const description=document.createElement('p');description.textContent=game.description;const links=document.createElement('div');links.className='actions fallback-card-actions';
  const view=document.createElement('button');view.type='button';view.textContent='View cabinet';view.hidden=true;view.setAttribute('aria-label',`View ${game.name} cabinet`);view.addEventListener('click',()=>{if(controller)inspect(index);});directoryButtons.push(view);links.append(view);
  for(const [url,label,accessible] of [[game.comingSoon?null:game.url,'Launch',`Launch ${game.name} (opens in new tab)`],[game.guideUrl,'Guide',`Open ${game.name} guide (opens in new tab)`]]) {
    if(!url)continue;const link=document.createElement('a');link.href=url;link.target='_blank';link.rel='noopener';link.textContent=label;link.setAttribute('aria-label',accessible);link.addEventListener('click',event=>{save(index);controller?.pause();if(game.id==='dead-circuit'&&label==='Launch'&&event.button===0&&!event.ctrlKey&&!event.metaKey&&!event.shiftKey&&!event.altKey){event.preventDefault();deadCircuitWindow.open(game);}});links.append(link);
  }
  if(game.comingSoon){const label=document.createElement('span');label.textContent='Coming soon';links.append(label);}card.append(title,description,links);$('fallback-grid').append(card);
}
function deckSwitch(open){
  if(mode==='inspect'||mode==='inserting'){show?.reset();controller?.returnToAisle();cabinetMenu?.cancel()}
  open();
}
$('deck-games').addEventListener('click',()=>deckSwitch(openDirectory));
$('deck-help').addEventListener('click',()=>deckSwitch(showHelp));
$('aisle').addEventListener('click',()=>returnToScene());
$('sound').addEventListener('click',()=>{const muted=audio.toggle();$('sound').setAttribute('aria-pressed',String(muted));$('sound').setAttribute('aria-label',muted?'Enable arcade sound':'Mute arcade sound')});
$('coin-button').addEventListener('click',()=>playCabinet());
$('prev-machine').addEventListener('click',()=>{if(mode==='inspect')inspect(selected-1)});
$('next-machine').addEventListener('click',()=>{if(mode==='inspect')inspect(selected+1)});
window.addEventListener('keydown',e=>{
  if(e.defaultPrevented||e.ctrlKey||e.metaKey||e.altKey||e.repeat)return;
  if(e.code==='KeyG'&&mode==='explore'){e.preventDefault();openDirectory()}
  if(mode!=='inspect')return;
  if(e.code==='KeyI'||(e.code==='Enter'&&e.target===document.body)){e.preventDefault();playCabinet()}
  if(!cabinetMenu?.enabled&&['ArrowLeft','ArrowRight'].includes(e.code)){e.preventDefault();inspect(selected+(e.code==='ArrowRight'?1:-1))}
});
$('open-games').addEventListener('click',openDirectory);$('controls-games').addEventListener('click',openDirectory);$('open-controls').addEventListener('click',showHelp);$('close-controls').addEventListener('click',returnToScene);
$('return-to-3d').addEventListener('click',returnToScene);$('retry-loading').addEventListener('click',()=>{loading.begin();status.textContent='Retrying Arcade';showMode('loading');dispose({leaving:true});location.reload();});
$('cabinet-screen-back').addEventListener('click',returnToScene);
$('game-retry').addEventListener('click',()=>{if(mode==='inserting'&&cabinetGame.phase==='delayed')cancelLaunch();if(mode==='inspect')playCabinet();});
$('cabinet-play').addEventListener('click',e=>{if(e.button!==0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;e.preventDefault();playCabinet();});
actions.addEventListener('pointermove',e=>{if(!cabinetMenu?.enabled||!['inspect','inserting'].includes(mode))return;const point=screenMap?.uv(e.clientX,e.clientY);if(point)cabinetMenu.pointer({...point,type:'move'});});
actions.addEventListener('pointerleave',()=>cabinetMenu?.pointer({u:0,v:0,type:'leave'}));
document.addEventListener('pointerdown',event=>exitOnOutsidePress(event,{
  interacting:!!controller&&isCabinetMode(mode),
  contains:e=>$('deck').contains?.(e.target)||actions.contains?.(e.target)||$('cabinet-game').contains?.(e.target)||!!screenMap?.uv(e.clientX,e.clientY)||!!controller?.containsCabinet?.(e.clientX,e.clientY),
  exit:returnToScene,
}),true);
for(const id of ['cabinet-guide','game-full-page'])$(id).addEventListener('click',e=>{if(e.button!==0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;e.preventDefault();navigate(e.currentTarget.href,selected);});
for(const link of document.querySelectorAll('#site-nav a,#mobile-fallback > .actions a'))link.addEventListener('click',e=>{if(e.button!==0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;e.preventDefault();navigate(e.currentTarget.href);});
for(const [id,direction] of [['touch-forward',1],['touch-backward',-1]]) {
  const button=$(id);button.addEventListener('pointerdown',e=>{if(!controller||mode!=='explore')return;e.preventDefault();button.setPointerCapture(e.pointerId);controller.setTouchMove(direction);});
  for(const event of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(event,()=>controller?.setTouchMove(0));
}
window.addEventListener('keydown',e=>{if(e.code==='Escape'&&['loading','inspect','inserting','play','help'].includes(mode)){e.preventDefault();if(!e.repeat){if(mode==='loading')showHelp();else returnToScene(e);}}else if(['inspect','inserting'].includes(mode)&&actions.contains?.(e.target))cabinetMenu?.key(e);});window.addEventListener('pagehide',()=>dispose({leaving:true}));
window.addEventListener('pageshow',e=>{if(e.persisted){observeNavigation();failed=false;showMode('loading');initialize();}});
function resumeVisible() {if(mode==='paused'&&!document.hidden&&document.hasFocus())startExplore();}
window.addEventListener('focus',()=>{resumeVisible();if(mode==='inspect')startPresentation();});document.addEventListener('visibilitychange',()=>{if(document.hidden&&['play','inserting'].includes(mode))returnToScene();else if(!document.hidden&&mode==='inspect')startPresentation();resumeVisible();});
window.addEventListener('resize',()=>{updateNavigationInset();$('touch-controls').hidden=mode!=='explore'||!(matchMedia('(pointer: coarse)').matches||innerWidth<768);});setGameExpanded(false);observeNavigation();initialize();
