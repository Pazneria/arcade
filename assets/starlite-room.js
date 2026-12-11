// Fixtures share the room's static batching, texture registry and coordinate system.
// The aisle inlay is a single world-space shader, including its recessed lighting.
export function dressRoom({THREE:T,scene,renderer,camera,root,mesh,box,cyl,tex,cnv,M,TX,rng,glowMat,anchors}) {
  const PI=Math.PI,rand=rng(613), steel=M.darkMetal;
  const solid=col=>new T.MeshBasicMaterial({color:col,toneMapped:false});
  const amber=solid(0xffd083),pink=solid(0xff448b),ice=solid(0x47ecff),white=solid(0xfff2d2);
  const inks=[pink,ice],washes=[glowMat(0xff1166,.64),glowMat(0x10bcff,.68)];
  const make=(w,h,fn)=>{const c=cnv(w,h);fn(c.getContext('2d'));return tex(c,{aniso:8})};
  const luminous=(map,cut=false)=>new T.MeshBasicMaterial({map,toneMapped:false,transparent:!cut,depthWrite:cut,alphaTest:.001});
  function star(g,x,y,r,n=4,inner=.24,theta=-PI/2){
    g.beginPath();
    for(let i=0;i<n*2;i++){
      const a=theta+PI*i/n,d=r*(i%2?inner:1);
      g.lineTo(x+Math.cos(a)*d,y+Math.sin(a)*d);
    }
    g.closePath();
  }
  function neon(g,draw,color,size=22){
    g.save();g.shadowColor=color;g.shadowBlur=size;draw();draw();g.shadowBlur=size*.36;draw();g.restore();
  }
  // Hanging, double-sided porcelain and neon sign. Lit on both approaches.
  const sign=make(2048,640,g=>{
    g.lineJoin='round';g.lineCap='round';g.textAlign='center';
    const path=(inset=0)=>{
      g.beginPath();
      for(const [x,y] of [[85,145],[745,145],[910,73],[1138,73],[1303,145],[1963,145],[1850,386],[1525,386],[1421,485],[627,485],[523,386],[198,386]])g.lineTo(x+(x<1024?inset:-inset),y+(y<280?inset:-inset));g.closePath();
    };
    path();g.fillStyle='#120c27';g.fill();g.lineWidth=15;g.strokeStyle='#29173f';g.stroke();
    path(5);g.strokeStyle='#ff3c88';g.lineWidth=9;neon(g,()=>g.stroke(),'#ff1262',44);
    g.strokeStyle='#ffe1da';g.lineWidth=3;g.stroke();
    path(24);g.lineWidth=3;g.strokeStyle='#885179';g.stroke();
    for(const d of [-1,1]){
      g.save();g.translate(1024,0);g.scale(d,1);
      for(let k=0;k<3;k++){
        g.fillStyle=['#ffbd63','#ff765d','#ff4086'][k];g.beginPath();
        const x=877-k*28,y=187+k*52;
        g.moveTo(x,y);g.lineTo(x-11,y+25);g.lineTo(679,y+25);g.lineTo(694,y);g.closePath();neon(g,()=>g.fill(),g.fillStyle,13);
      }
      for(let i=0;i<10;i++){g.fillStyle='#fff0b3';g.beginPath();g.arc(350+26*i,342,4.6,0,2*PI);neon(g,()=>g.fill(),'#ff9024',11)}
      g.restore();
    }
    g.save();g.translate(1024,0);g.transform(1,0,-.205,1,50,0);
    g.font='1000 226px "Arial Black", Arial, sans-serif';g.scale(1.12,1);
    const label='STARLITE', grad=g.createLinearGradient(0,165,0,331);
    for(const [h,c] of [[0,'#fff5bd'],[.38,'#fff9ea'],[.52,'#ffb47d'],[1,'#ff357c']])grad.addColorStop(h,c);
    g.strokeStyle='#2e0b36';g.lineWidth=25;g.strokeText(label,0,350,1120);
    g.strokeStyle='#ff2458';g.lineWidth=10;g.strokeText(label,0,344,1120);
    g.fillStyle=grad;neon(g,()=>g.fillText(label,0,329,1120),'#ff2154',27);
    g.restore();
    g.fillStyle='#a4faff';g.font='900 98px "Arial Black", Arial, sans-serif';
    neon(g,()=>g.fillText('A R C A D E',1024,454,690),'#00cbff',26);
    g.fillStyle='#fff8d8';star(g,1024,92,86,5,.45);g.strokeStyle='#ef8034';g.lineWidth=13;
    neon(g,()=>g.stroke(),'#ff6c00',32);g.fill();star(g,1024,92,46,5,.45);g.fillStyle='#ff9939';g.fill();
    for(const x of [451,1597]){star(g,x,174,32);g.fillStyle='#fff6c5';neon(g,()=>g.fill(),'#ff4080',26)}
  });
  const sm=luminous(sign);
  for(const side of [1,-1]){
    mesh(new T.PlaneGeometry(2.98,.932),sm,root,0,2.475,-3.32+.026*side,0,side===1?0:PI);
  }
  box(2.3,.30,.045,steel,root,0,2.53,-3.32);
  for(const x of [-.94,.94]){cyl(.012,.012,.37,10,M.alu,root,x,2.82,-3.32);box(.08,.035,.09,steel,root,x,2.966,-3.32)}
  // Recessed canopy. Gradient tubes and pools use local additive light sheets
  // instead of a separate point light for every fixture.
  const sky=make(1024,2048,g=>{
    const bg=g.createLinearGradient(0,0,1024,0);
    bg.addColorStop(0,'#27133f');bg.addColorStop(.5,'#090723');bg.addColorStop(1,'#101c42');g.fillStyle=bg;g.fillRect(0,0,1024,2048);
    for(let j=0;j<1180;j++){
      const x=rand()*1024,y=rand()*2048,r=rand()**5;
      g.fillStyle=['#fff0cd','#86ceff','#ffb2db'][j%3];g.globalAlpha=.22+rand()*.72;
      if(j%21===0){star(g,x,y,4+rand()*8);neon(g,()=>g.fill(),'#66aeff',8)}
      else{g.beginPath();g.arc(x,y,.45+r*1.65,0,2*PI);g.fill()}
    }
    g.globalAlpha=1;
  });
  mesh(new T.PlaneGeometry(4.02,10.93),luminous(sky,true),root,0,2.988,-5.5,PI/2);
  for(const [i,side] of [[0,-1],[1,1]]){
    const col=inks[i],wash=washes[i];
    for(const x of [1.74,2.03,3.24]){
      box(.112,.064,10.92,steel,root,x*side,2.949,-5.5);
      box(.032,.019,10.9,col,root,x*side,2.911,-5.5);
      box(.008,.02,10.9,white,root,(x-.025)*side,2.91,-5.5);
      mesh(new T.PlaneGeometry(.87,15),wash,root,x*side,2.89,-5.5,PI/2);
    }
    for(let j=0;j<13;j++){
      const z=-.55-j*.812;
      box(.88,.034,.095,steel,root,side*2.635,2.95,z);
      box(.76,.013,.026,j%3===0?white:col,root,side*2.635,2.926,z);
      mesh(new T.PlaneGeometry(1.57,.62),wash,root,side*2.635,2.9,z,PI/2);
    }
    for(const z of (i?[-.86,-5.15,-8.36,-10.32]:[-1.52,-3.02,-5.55,-6.81,-9.8])){
      box(.08,2.78,.15,steel,root,side*3.54,1.395,z);
      for(const off of [-.051,.051])box(.018,2.61,.015,col,root,side*3.491,1.39,z+off);
      for(const y of [.24,2.54])box(.024,.046,.154,M.gold,root,side*3.488,y,z);
      mesh(new T.PlaneGeometry(1.38,4.2),wash,root,side*3.47,1.41,z,0,-side*PI/2);
    }
    // Racing stripes along the kick rails. Stop at the exits.
    for(const [z,len] of (i?[[-1.11,2.14],[-8.29,5.32]]:[[-5.5,10.88]])){
      for(const h of [.13,.175])box(.018,.014,len,col,root,side*3.55,h,z);
    }
  }
  for(const a of anchors.filter(a=>a.screen)){
    const c=a.cabinetRoot,w=c.userData.W,d=c.userData.D,idx=a.gameIndex;
    const tint=[0xff7043,0xc678ff,0x32e8ff,0xff3f94,0x7665ff,0xffc144,0xff4c24][idx];
    const trim=solid(tint),z=d*.5-(w===.64?.112:w===.74?.04:0);
    box(w*.85,.014,.01,trim,c,0,.07,z+.005);
    const spill=glowMat(tint,.57);
    mesh(new T.PlaneGeometry(w*2,1.58),spill,c,0,.006,z+.09,-PI/2);
    // Each bank casts a second pool above the cabinet crown.
    mesh(new T.PlaneGeometry(w*2.42,1.68),spill,c,0,2.89,0,PI/2);
    const width=w===.64?.54:w===.74?.67:.83;
    for(const sx of [-1,1]){
      box(.007,.589,.009,trim,c,sx*width*.5,.43,z-.013);
      for(let j=0;j<3;j++)box(.034,.007,.01,amber,c,sx*(width*.5-.022),.17+j*.025,z-.007);
    }
  }
  const glow=glowMat(0xff335c,.26);
  mesh(new T.PlaneGeometry(4.5,1.86),glow,root,0,2.52,-3.21);
  const floor=polishedFloor(T,renderer,scene,camera);
  return floor;
}

// Project from a reflected eye. Reuse the last view-projection between refreshes
// so the reflected fixtures stay anchored to the tiles when the player moves.
function polishedFloor(T,renderer,scene,camera){
  const mirror=camera.clone(),direction=new T.Vector3(),projection=new T.Matrix4();
  const target=new T.WebGLRenderTarget(512,288,{depthBuffer:true,generateMipmaps:false});
  const uniforms={ reflected:{value:target.texture},projector:{value:projection},t:{value:0} };
  const mat=new T.ShaderMaterial({uniforms,toneMapped:false,
    vertexShader:`
      uniform mat4 projector;
      varying vec4 fromMirror;varying vec3 world;
      void main(){
        vec4 w=modelMatrix*vec4(position,1.);
        world=w.xyz;fromMirror=projector*w;
        gl_Position=projectionMatrix*viewMatrix*w;
      }`,
    fragmentShader:`
      varying vec4 fromMirror;varying vec3 world;
      uniform sampler2D reflected;
      uniform float t;
      float rand(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
      float trace(float d,float w){float a=max(.0002,fwidth(d));return 1.-smoothstep(w-a,w+a,abs(d));}
      float neon(float d){return trace(d,.009)+.18*exp(-18.*abs(d))+.16*exp(-66.*abs(d));}
      void main(){
        vec2 p=world.xz;
        vec2 tile=vec2(p.x,p.y+.15)/.62+.5;
        float grain=rand(floor(p*480.)),tint=rand(floor(tile)*19.);
        vec2 seam=abs(fract(tile)-.5);
        float edge=trace(.5-max(seam.x,seam.y),.0046);
        vec2 uv=fromMirror.xy/fromMirror.w*.5+.5;
        float k=clamp(1.-abs(normalize(cameraPosition-world).y),.0,1.);
        float blur=.0013+.002*k+.001*tint;
        uv+=vec2(grain-.5,rand(floor(p*100.))-.5)*vec2(.0015,.003);
        vec3 r=texture2D(reflected,uv).rgb*.2;
        for(int i=0;i<8;i++){
          float a=2.39996*float(i);
          vec2 o=vec2(cos(a),sin(a)*2.)*blur*sqrt(1.+float(i));
          r+=texture2D(reflected,uv+o).rgb*.10;
        }
        vec3 col=vec3(.005,.0035,.015)*(.58+tint*.48+grain*.23);
        col+=r*(.10+.29*k*k)*(.88+grain*.15);
        col=mix(col,vec3(.001,.0008,.003),edge*.9);
        vec3 lane=mix(vec3(1.,.023,.19),vec3(.013,.6,1.),step(0.,p.x));
        float x=abs(p.x),z=p.y+4.94;
        float off=max(abs(z)-2.64,0.);
        float rail=length(vec2(x,off));
        float a=max(max(-z-4.1,z-4.1),0.);
        float dash=fract((z+t*.42)*.88);
        float light=neon(rail-1.35)*.83+neon(rail-1.29)*.24;
        light+=trace(x-1.46,.018)*step(abs(z),2.59)*smoothstep(.81,.9,dash);
        col+=lane*light;
        col+=lane*.026*exp(-2.1*abs(x-2.39));
        // A brass compass set flush in the middle of the aisle.
        vec2 q=vec2(p.x,p.y+3.9);float h=length(q);
        float ang=atan(q.x,q.y);
        float spokes=length(q)*(.69+.52*abs(sin(ang*2.)));
        float emblem=trace(h-.65,.005)+trace(h-.70,.006);
        emblem+=.48*trace(h-.576,.004)*step(.4,cos(ang*40.));
        emblem+=trace(spokes-.307,.008)+.3*trace(spokes-.245,.005);
        col+=vec3(.53,.225,.047)*emblem;
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`});
  const sheet=new T.Mesh(new T.PlaneGeometry(9.9,11),mat);
  sheet.rotation.x=-Math.PI/2;sheet.position.set(1.35,.001,-5.5);scene.add(sheet);
  let last=-10,lastAspect=0;
  function update(t){
    uniforms.t.value=t;
    if(!renderer.setRenderTarget||camera.fov<60)return;
    const changed=lastAspect!==camera.aspect;
    if(!changed&&t>=last&&t-last<1/26)return;
    if(changed){
      lastAspect=camera.aspect;
      const w=Math.min(640,Math.max(200,Math.round(324*camera.aspect)));
      target.setSize(w,Math.min(560,Math.round(w/camera.aspect)));
    }
    last=t;
    mirror.position.copy(camera.position);mirror.position.y*=-1;
    camera.getWorldDirection(direction);direction.y*=-1;
    mirror.up.set(0,-1,0);mirror.lookAt(direction.add(mirror.position));
    mirror.aspect=camera.aspect;mirror.fov=camera.fov+6;mirror.updateProjectionMatrix();mirror.updateMatrixWorld();
    projection.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse);
    const prior=renderer.getRenderTarget();
    sheet.visible=false;
    try{renderer.setRenderTarget(target);renderer.render(scene,mirror)}
    finally{renderer.setRenderTarget(prior);sheet.visible=true}
  }
  return {update,dispose:()=>target.dispose()};
}

// The frame, lit throat and readout stay on the cabinet between plays. The
// separately animated brass escutcheon registers exactly over the dark opening.
export function fitRegister({THREE:T,box,mesh,cyl,cnv,tex,M,g}){
  const PI=Math.PI,light=new T.MeshBasicMaterial({color:0xff5727,toneMapped:false});
  light.name="slot-"+g.uuid; // independently addressable accept lamps
  const glass=new T.MeshBasicMaterial({color:0x030309,toneMapped:false});
  const plate=new T.MeshStandardMaterial({color:0x313546,metalness:.52,roughness:.36});
  const lip=new T.MeshStandardMaterial({color:0xe6a45e,metalness:.68,roughness:.27});
  box(.343,.355,.02,M.black,g,0,0,.009);
  box(.333,.345,.009,lip,g,0,0,.021);
  box(.324,.336,.008,plate,g,0,0,.027);
  box(.132,.225,.011,M.darkMetal,g,-.076,.027,.036);
  box(.114,.211,.011,light,g,-.076,.027,.042);
  box(.098,.201,.009,M.alu,g,-.076,.027,.048);
  box(.013,.123,.003,glass,g,-.076,.027,.054);
  // Recessed printed glass with two resting states, rasterized only on change.
  const canvas=cnv(512,768),ctx=canvas.getContext('2d'),map=tex(canvas,{aniso:8});
  const panel=new T.MeshBasicMaterial({map,toneMapped:false});
  box(.155,.229,.014,M.black,g,.068,.025,.036);
  mesh(new T.PlaneGeometry(.144,.216),panel,g,.068,.025,.0435);
  box(.239,.044,.009,M.black,g,0,-.119,.036);
  box(.215,.02,.008,glass,g,0,-.117,.042);
  box(.22,.004,.013,lip,g,0,-.131,.048);
  for(const x of [-.147,.147])for(const y of [-.151,.151]){
    cyl(.006,.006,.004,12,M.alu,g,x,y,.032,PI/2);
    box(.008,.001,.001,M.black,g,x,y,.0342,0,0,.4);
  }
  let prev;
  g.userData.setCredit=accepted=>{
    if(prev===accepted)return;
    prev=accepted;
    const col=accepted?'#5affc9':'#ff8245',burn=accepted?'#06af8f':'#ff4200';
    light.color.set(accepted?0x2dffbe:0xff5123);
    ctx.fillStyle='#0d0b16';ctx.fillRect(0,0,512,768);
    ctx.textAlign='center';ctx.shadowBlur=0;ctx.lineWidth=4;ctx.strokeStyle='#674754';
    ctx.strokeRect(13,13,486,742);ctx.strokeRect(21,21,470,726);
    ctx.font='italic 1000 60px "Arial Black",Arial,sans-serif';ctx.fillStyle='#ffde96';
    ctx.fillText('STARLITE',256,105,405);ctx.fillRect(55,131,402,4);
    ctx.font='bold 50px Consolas,monospace';ctx.fillStyle='#ffdfae';ctx.fillText('C R E D I T',256,211,397);
    ctx.shadowColor=burn;ctx.shadowBlur=25;
    const digits=['abcdef',accepted?'bc':'abcdef'];
    for(let h=0;h<2;h++){
      const x=86+h*191,y=256,w=145;
      for(const [id,px,py,vertical] of [['a',0,0],['b',w,0,1],['c',w,126,1],['d',0,252],['e',0,126,1],['f',0,0,1],['g',0,126]]){
        ctx.fillStyle=digits[h].includes(id)?col:'#321b24';
        ctx.save();ctx.translate(x+px,y+py);if(vertical)ctx.rotate(PI/2);
        const l=vertical?126:w;ctx.beginPath();
        for(const [u,v] of [[5,0],[21,-15],[l-21,-15],[l-5,0],[l-21,15],[21,15]])ctx.lineTo(u,v);
        ctx.closePath();ctx.fill();ctx.restore();
      }
    }
    ctx.shadowBlur=0;ctx.fillStyle=col;ctx.fillRect(48,569,416,125);
    ctx.fillStyle='#160e18';ctx.font='1000 60px "Arial Black",Arial,sans-serif';
    ctx.fillText(accepted?'READY':'◀ COIN',256,654,364);
    map.needsUpdate=true;
  };
  g.userData.setCredit(false);
}
