// Native controls and a single game document on the scene's screen anchor.
// Games retain their own routes and storage. No game code or rendering lives here.
export function createCabinetGame({host,onEscape,onState=()=>{},document:doc=globalThis.document}, {
  setTimer=(callback,ms)=>setTimeout(callback,ms),clearTimer=id=>clearTimeout(id),slowAfterMs=10000,
}={}) {
  const view=doc.defaultView||globalThis.window;
  let frame=null,removeKeys=null,removeMessages=null,rivieraReady=false,timer=0,phase='idle',openingFocus=null,releaseAllowed=true,documentLoaded=false,readyResolve=null,readyReject=null;
  function state(next) {if(next===phase)return;phase=next;onState(next);}
  function clearWait() {if(timer)clearTimer(timer);timer=0;}
  function clearKeys() {
    const remove=removeKeys;removeKeys=null;
    try{remove?.();}catch{/* A game may have navigated its WindowProxy cross-origin. */}
  }
  function stop() {
    clearWait();clearKeys();removeMessages?.();removeMessages=null;rivieraReady=false;state('idle');openingFocus=null;documentLoaded=false;
    readyResolve?.(false);readyResolve=null;readyReject=null;
    if(!frame)return;
    const owned=frame;frame=null;owned.removeEventListener('load',loaded);owned.removeEventListener('error',failed);
    try{owned.src='about:blank';}finally{owned.remove();}
  }
  function loaded(event) {
    if(!frame||(event?.currentTarget&&event.currentTarget!==frame))return;
    documentLoaded=true;
    prepared();
  }
  function prepared(){
    if(!frame||!documentLoaded)return;
    clearWait();readyResolve?.(true);readyResolve=null;readyReject=null;
    if(!releaseAllowed){state('prepared');return;}
    release();
  }
  function release(){
    if(!frame||!documentLoaded)return false;
    const owned=frame;releaseAllowed=true;clearWait();clearKeys();
    owned.inert=false;owned.tabIndex=0;state('loaded');
    if(frame!==owned)return false;
    try {
      const child=frame?.contentWindow;
      const escape=event=>{if(rivieraReady||event.code!=='Escape')return;event.preventDefault();event.stopImmediatePropagation();if(!event.repeat)onEscape();};
      child?.addEventListener('keydown',escape,true);
      // Some games consume Escape at an earlier window capture listener. The
      // release still returns to the aisle; stopping the frame removes both.
      child?.addEventListener('keyup',escape,true);
      removeKeys=()=>{child?.removeEventListener('keydown',escape,true);child?.removeEventListener('keyup',escape,true);};
    }catch{/* Cross-origin local game ports use the persistent Back button. */}
    // A document load is not a promise that its game engine is ready. Give it
    // focus only if opening did not move the user to another host control.
    if(!doc.hidden&&doc.hasFocus?.()!==false&&doc.activeElement===openingFocus)owned.focus();
    openingFocus=null;
    return true;
  }
  function failed(event) {
    if(!frame||(event?.currentTarget&&event.currentTarget!==frame))return;
    clearWait();const error=new Error('The game document could not be opened.');
    readyReject?.(error);readyResolve=null;readyReject=null;state('error');
  }
  function waitFor(owned){clearWait();timer=setTimer(()=>{if(frame!==owned||phase==='loaded')return;timer=0;state('delayed');},slowAfterMs);}
  let ready=Promise.resolve(false);
  function start(game,{deferFocus=false}={}) {
    stop();if(game.comingSoon||!game.url)return false;
    let url;try{url=new URL(game.url,doc.baseURI);}catch{return false;}
    if(!['http:','https:'].includes(url.protocol))return false;
    releaseAllowed=!deferFocus;documentLoaded=false;ready=new Promise((resolve,reject)=>{readyResolve=resolve;readyReject=reject;});
    // Consumers may attach after start; avoid an unhandled rejection on an
    // immediate document error while retaining rejection for the barrier.
    ready.catch(()=>{});
    frame=doc.createElement('iframe');frame.title=game.name+' game';frame.inert=true;frame.tabIndex=-1;
    if(game.id==='racegpt'&&view?.addEventListener){
      // Until Riviera takes over Escape, the normal exit still works during startup.
      frame.name='starlite-arcade';
      const message=event=>{
        if(!frame||event.origin!==url.origin||event.source!==frame.contentWindow)return;
        if(event.data?.type==='racegpt:riviera:ready')rivieraReady=true;
        if(event.data?.type==='racegpt:riviera:exit'&&phase==='loaded')onEscape();
      };
      view.addEventListener('message',message);
      removeMessages=()=>view.removeEventListener('message',message);
    }
    frame.setAttribute('allow','fullscreen');frame.setAttribute('allowfullscreen','');
    frame.addEventListener('load',loaded);frame.addEventListener('error',failed);frame.src=url.href;host.append(frame);
    const owned=frame;state('opening');openingFocus=doc.activeElement;
    waitFor(owned);
    return true;
  }
  return {start,stop,release,get ready(){return ready;},get active(){return !!frame;},get phase(){return phase;}};
}

export function placeCabinetScreen(element,rect,projection=null) {
  if(rect?.quad){
    const map=projection?.(rect.quad,800,800/rect.aspect);
    element.dataset.screenAligned=String(!!map);element.dataset.screenProjected=String(!!map);
    element.style.left='0px';element.style.top='0px';element.style.width=map?map.width+'px':'';element.style.height=map?map.height+'px':'';
    element.style.transform=map?.css||'';element.style.transformOrigin='0 0';
    return map;
  }
  const aligned=rect&&[rect.left,rect.top,rect.width,rect.height].every(Number.isFinite)&&rect.width>70&&rect.height>70;
  element.dataset.screenAligned=String(!!aligned);element.dataset.screenProjected='false';element.style.transform='';
  for(const key of ['left','top','width','height'])element.style[key]=aligned?rect[key]+'px':'';
}
