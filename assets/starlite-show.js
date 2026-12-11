// All positions are in the register's own coordinate system. The camera and
// token sample the same clock as the host's abortable launch session.
const clamp=t=>Math.max(0,Math.min(1,t));
const ease=t=>{t=clamp(t);return t*t*(3-2*t)};
const mix=(a,b,t)=>a+(b-a)*t;
const DURATION=2.46;
const CONTACT=1.49, CREDIT=1.84;

export function coinPath(t,{reducedMotion=false,radius=.052}={}){
  if(reducedMotion)return {position:[0,0,0],rotation:[0,0,0],visible:false};
  const rise=ease((t-.42)/.46),turn=ease((t-1.01)/.47),inset=clamp((t-CONTACT)/.304);
  // Keep the rim outside the lip until the full thickness is aligned.
  const depth=radius+.033;
  return {
    position:[(-.125+.021*rise)*(1-turn),(-.23+.246*rise)*(1-turn)+.013*Math.sin(Math.PI*turn),
      mix(.16,depth,turn)-inset*inset*(depth+radius+.016)],
    rotation:[(.38-.46*rise)*(1-turn),mix(-.77+.58*rise,Math.PI/2,turn),(-.66+.61*rise)*(1-turn)],
    visible:t>.42&&t<1.795
  };
}

export function createShow({T,world,makeToken,audio,reduced}){
  const {camera,scene}=world;
  const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
  let shot=0,elapsed=0,focused=null,prevPos=v(),prevRot=new T.Quaternion(),lastFov=70;
  // The two narrow sources are mounted to the shot, above the slot. Keeping
  // them in the scene avoids recompiling materials in the middle of a launch.
  const key=new T.PointLight(0xffdf9c,0,.71,2),rim=new T.PointLight(0x70ddff,0,.74,2);
  scene.add(key,rim);
  function lens(degrees){
    if(camera.fov!==degrees){camera.fov=degrees;camera.updateProjectionMatrix()}
  }
  function reset(){
    focused?.tokenMount?.parent.userData.setCredit?.(false);
    shot=elapsed=key.intensity=rim.intensity=0;focused=null;lens(70);
  }
  function focus(index,approach){
    const anchor=world.anchors.find(a=>a.gameIndex===index);
    prevPos.copy(camera.position);prevRot.copy(camera.quaternion);lastFov=camera.fov;
    reset();focused=anchor;
    shot=approach||reduced()?1:0;
  }
  function compose(anchor){
    if(!anchor||!anchor.screen||anchor!==focused){
      const wide=2*Math.atan(.652/camera.aspect)*180/Math.PI;
      lens(Math.min(112,Math.max(70,wide)));return
    }
    const {screen,tokenMount}=anchor;
    const aspect=camera.aspect,crt=screen.center.clone();
    const distance=Math.max(screen.height/.58,screen.width/(aspect*.79))*.5/Math.tan(21*Math.PI/180);
    const pos=crt.clone().addScaledVector(screen.normal,distance);
    // Look squarely at the tube so the course buttons work even on narrow phones.
    const aim=crt.clone().addScaledVector(screen.up,-.013);
    const a=ease(shot);
    let fov=mix(lastFov,42,a);
    if(elapsed&&tokenMount&&!reduced()){
      const mount=tokenMount.parent;
      mount.updateWorldMatrix(true,false);
      const local=(x,y,z)=>v(x,y,z).add(v(...tokenMount.position)).applyMatrix4(mount.matrixWorld);
      const travel=ease(elapsed/.58)*(1-ease((elapsed-2.095)/.365));
      const retreat=Math.max(1.09,1.29/aspect);
      const drift=ease((elapsed-.68)/.99);
      // Viewing the mouth obliquely keeps the edge of the disc visible as it enters.
      pos.lerp(local((-.166-.067*drift)*retreat,.052*retreat,(.426-.024*drift)*retreat),travel);
      aim.lerp(local(.033+.027*drift,-.006,.02),travel);
      fov=mix(fov,38,travel);
      key.position.copy(local(-.092,.158,.261));rim.position.copy(local(.192,.052,.23));
      key.intensity=travel*.42;rim.intensity=travel*(elapsed>CREDIT?.38:.19);
    }
    camera.position.copy(pos);camera.lookAt(aim);
    if(a<1){camera.position.lerp(prevPos,1-a);camera.quaternion.slerp(prevRot,1-a)}
    lens(fov);
  }
  function token(anchor){
    const mount=anchor.tokenMount;
    let last=0;
    function setTime(t,opt){
      if(!opt.reducedMotion){
        if(last<.52&&t>=.52)audio.lift();
        if(last<CONTACT&&t>=CONTACT)audio.contact();
        if(last<1.765&&t>=1.765)audio.drop();
      }
      const when=opt.reducedMotion?.045:CREDIT;
      if(last<when&&t>=when){mount.parent.userData.setCredit(true);audio.ready()}
      last=t;elapsed=t;
      return coinPath(t,opt);
    }
    const entry=makeToken({THREE:T,parent:mount.parent,mount,duration:DURATION,reducedDuration:.38,
      reducedMotion:reduced,sample:setTime,onStart:()=>{shot=1;last=0;elapsed=0;audio.press()},
      onState:e=>{if(['idle','cancelled','error','disposed'].includes(e.phase)){
        last=elapsed=key.intensity=rim.intensity=0;mount.parent.userData.setCredit(false);
      }}});
    return entry;
  }
  return {focus,reset,compose,token,advance(dt){const moving=shot<1;shot=Math.min(1,shot+dt/.49);return moving},get accepted(){return elapsed>=(reduced()?.045:CREDIT)}};
}

// Short inharmonic partials model the ringing brass and the damped steel cash box.
// Every cue is driven by a physical event. No autoplay or downloaded audio.
export function createArcadeAudio(){
  let ac,out,quiet=false,bed,playing=false;
  function arm(){
    if(quiet)return;
    try{
      if(!ac){
        const Context=window.AudioContext||window.webkitAudioContext;if(!Context)return;
        ac=new Context();out=ac.createGain();out.gain.value=.39;out.connect(ac.destination);
        bed=ac.createGain();bed.gain.value=playing?.016:0;bed.connect(out);
        for(const f of [55,82.41,110.3,164.81,220.3]){
          const oscillator=ac.createOscillator();oscillator.frequency.value=f;oscillator.connect(bed);oscillator.start();
        }
      }
      if(ac.state==='suspended')ac.resume().catch(()=>{});
    }catch{ac=null}
  }
  function tone(freq,volume,decay,delay=0,wave='sine',end=freq,attack=.001){
    if(!ac||quiet)return;
    const now=ac.currentTime+delay,osc=ac.createOscillator(),gain=ac.createGain();
    osc.type=wave;osc.frequency.setValueAtTime(freq,now);osc.frequency.exponentialRampToValueAtTime(end,now+decay);
    gain.gain.setValueAtTime(.0001,now);gain.gain.linearRampToValueAtTime(volume,now+attack);
    gain.gain.exponentialRampToValueAtTime(.0001,now+decay);
    osc.connect(gain);gain.connect(out);osc.start(now);osc.stop(now+decay+.01);
    osc.onended=()=>{osc.disconnect();gain.disconnect()};
  }
  function metal(f,amp,delay,len){
    [.94,1.36,2.13,2.78,3.29].forEach((m,i)=>tone(f*m,amp/(1+i*.72),len/(1+i*.32),delay));
  }
  function press(){tone(265,.3,.115,0,'triangle',58);tone(1500,.079,.038,.008,'square',430)}
  function room(open){playing=open;if(ac&&bed)bed.gain.setTargetAtTime(open?.016:0,ac.currentTime,.12)}
  return {arm,room,press,
    toggle(){quiet=!quiet;if(!quiet)arm();if(ac)out.gain.setTargetAtTime(quiet?0:.39,ac.currentTime,.01);if(!quiet)press();return quiet},
    choose(){arm();tone(386,.13,.16,0,'triangle',415);tone(771,.09,.19,.038,'triangle')},
    lift(){metal(1740,.14,0,.51);metal(1928,.083,.057,.34)},
    contact(){metal(1137,.163,0,.21);tone(377,.21,.088,0,'triangle',194)},
    drop(){for(const [t,f,a] of [[0,970,.17],[.057,1553,.115],[.098,1130,.07],[.125,802,.044]]){
      metal(f,a,t,.14);tone(193,a*1.4,.09,t,'triangle',86);
    }},
    ready(){for(const [i,f] of [659.25,987.77,1318.51].entries())tone(f,.153,.38,i*.065,'triangle',f,.006)}
  };
}
