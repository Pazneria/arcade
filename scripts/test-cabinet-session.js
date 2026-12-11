const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const load=file=>import('data:text/javascript;base64,'+Buffer.from(fs.readFileSync(path.join(root,file),'utf8')).toString('base64'));
class Surface {
  constructor(){this.listeners=new Map();this.children=[];this.attrs={};this.style={};this.dataset={};}
  addEventListener(type,fn){if(!this.listeners.has(type))this.listeners.set(type,new Set());this.listeners.get(type).add(fn);}
  removeEventListener(type,fn){this.listeners.get(type)?.delete(fn);}
  emit(type,event={}){for(const fn of [...this.listeners.get(type)||[]])fn({currentTarget:this,...event});}
  append(child){this.children.push(child);child.parent=this;}
  remove(){this.parent.children=this.parent.children.filter(c=>c!==this);}
  setAttribute(name,value){this.attrs[name]=value;}
  focus(){this.doc.activeElement=this;}
}
async function run(){
  const {createCabinetGame,placeCabinetScreen}=await load('assets/arcade-cabinet.js');
  const {createCabinetSession}=await load('assets/arcade-session.js');
  const {createEntrySession}=await load('assets/token-entry/entry-session.js');
  const {screenProjection}=await load('assets/arcade-screen-projection.js');
  const flush=async()=>{for(let i=0;i<8;i++)await Promise.resolve();};
  const url={id:'racegpt',name:'RaceGPT',url:'https://pazneria.github.io/racegpt/'};
  function fixture(){
    const view=new Surface(),host=new Surface(),back=new Surface(),doc={defaultView:view,baseURI:'https://pazneria.github.io/arcade/',hidden:false,hasFocus:()=>true,activeElement:null};
    doc.createElement=()=>{const frame=new Surface();frame.doc=doc;frame.contentWindow=new Surface();frame.messages=[];frame.contentWindow.postMessage=(data,origin)=>frame.messages.push({data,origin});return frame;};back.doc=doc;
    const timers=new Map(),states=[],events=[];let timer=0;
    const game=createCabinetGame({host,document:doc,onState:s=>states.push(s),onEscape(){events.push('back');session.cancel();}},{setTimer:fn=>{timers.set(++timer,fn);return timer;},clearTimer:id=>timers.delete(id)});
    const token=createEntrySession();
    const session=createCabinetSession({game,tokenFor:()=>token,onStart:()=>{events.push('start');back.focus();},onReady:()=>events.push('ready'),onError:()=>events.push('error')});
    return {host,back,doc,view,game,token,session,states,events,timers};
  }
  for(const order of ['document-first','token-first']){
    const h=fixture(),launch=h.session.start(url),frame=h.host.children[0];
    assert.equal(h.session.start(url),launch,'Repeated Start shares one current launch');assert.equal(h.host.children.length,1);assert(frame.inert);
    if(order==='document-first'){frame.emit('load');await flush();assert(frame.inert);assert.equal(h.game.phase,'prepared');h.token.update(.92);}
    else{h.token.update(.92);await flush();assert(frame.inert);assert.equal(h.token.state.phase,'waiting');frame.emit('load');}
    assert.equal(await launch,true);assert.equal(h.game.phase,'loaded');assert.equal(frame.inert,false);assert.equal(h.doc.activeElement,frame);assert.deepEqual(h.events,['start','ready']);
    h.session.cancel();assert.equal(h.host.children.length,0);assert.equal(h.timers.size,0);
  }
  {
    const h=fixture(),signal=new AbortController(),launch=h.session.start(url,{signal:signal.signal});const old=h.host.children[0];
    signal.abort();old.emit('load');h.token.update(1);assert.equal(await launch,false);assert.deepEqual(h.events,['start']);assert.equal(h.host.children.length,0);
    const fresh=h.session.start(url),frame=h.host.children[0];old.emit('load');frame.emit('load');h.token.update(.92);assert.equal(await fresh,true);assert.equal(frame.src,url.url);h.session.cancel();
  }
  {
    const h=fixture(),launch=h.session.start(url);h.host.children[0].emit('error');assert.equal(await launch,false);assert.deepEqual(h.events,['start','error']);assert.equal(h.host.children.length,0);assert.equal(h.timers.size,0);
    const retry=h.session.start(url),frame=h.host.children[0];frame.emit('load');h.token.update(.92);assert.equal(await retry,true);h.session.cancel();
  }
  {
    const h=fixture(),launch=h.session.start(url),frame=h.host.children[0];const other=new Surface();other.doc=h.doc;other.focus();
    frame.emit('load');h.token.update(.92);await launch;assert.equal(h.doc.activeElement,other,'Late completion preserves explicit focus movement');h.session.cancel();
  }
  {
    const h=fixture(),launch=h.session.start(url),frame=h.host.children[0];
    assert.equal(frame.src,url.url);assert.equal(frame.name,'starlite-arcade');
    const reply=(type,overrides={})=>h.view.emit('message',{origin:new URL(url.url).origin,
      source:frame.contentWindow,data:{type:'racegpt:riviera:'+type},...overrides});
    reply('exit');reply('ready');frame.emit('load');h.token.update(.92);
    assert.equal(await launch,true);assert.equal(frame.messages.length,0);
    frame.contentWindow.emit('keydown',{code:'Escape'});
    frame.contentWindow.emit('keyup',{code:'Escape'});
    reply('exit',{origin:'https://wrong.example'});reply('exit',{source:{}});
    assert.equal(h.host.children.length,1,'Riviera owns pause and only the active frame may exit');
    reply('exit');assert.equal(h.host.children.length,0);assert.deepEqual(h.events,['start','ready','back']);
    assert.equal(h.view.listeners.get('message').size,0);
    const again=h.session.start(url),fresh=h.host.children[0];fresh.emit('load');h.token.update(.92);
    assert.equal(await again,true);reply('exit');assert.equal(h.host.children[0],fresh);
    h.session.cancel();
  }
  const quad=[{x:120,y:90},{x:380,y:110},{x:90,y:350},{x:410,y:390}],map=screenProjection(quad,800,600),surface=new Surface();
  assert(map);assert.equal(map.uv(0,0),null);assert.equal(screenProjection([{x:0,y:0},{x:0,y:0},{x:0,y:0},{x:0,y:0}]),null);
  for(let u=.05;u<1;u+=.1)for(let v=.05;v<1;v+=.1){const p=map.point(u,v),uv=map.uv(p.x,p.y);assert(Math.abs(uv.u-u)<1e-9&&Math.abs(uv.v-v)<1e-9);}
  placeCabinetScreen(surface,{quad,aspect:4/3},screenProjection);assert.equal(surface.dataset.screenProjected,'true');assert.equal(surface.style.transform,map.css);
  console.log('Cabinet CPU session checks passed: barrier orders, clean Riviera URL, pause, source/origin checks, repeats, cancel/stale loads, errors/retry, focus and projective targeting.');
}
run().catch(error=>{console.error(error);process.exitCode=1;});
