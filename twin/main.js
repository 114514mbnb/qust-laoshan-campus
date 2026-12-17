import * as T from 'three';
import {build,elevation,load} from './scene.js';

const $=s=>document.getElementById(s);
const glyphs={
  cube:'M12 2 3 7v10l9 5 9-5V7zM3 7l9 5 9-5m-9 5v10',
  layers:'m12 3 10 5-10 5L2 8zM2 12l10 5 10-5M2 16l10 5 10-5',
  top:'M8 3H3v5m13-5h5v5M3 16v5h5m8 0h5v-5M7 7h10v10H7z',
  search:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0m-2 5 6 6',
  close:'m6 6 12 12M6 18 18 6',plus:'M5 12h14M12 5v14',minus:'M5 12h14',
  full:'M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5',
  info:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 11v5M12 7.5v.1',
  mouse:'M5 9a7 7 0 0 1 14 0v6a7 7 0 0 1-14 0zM12 6v4',
  home:'M12 2v4m0 12v4M2 12h4m12 0h4M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  orbit:'M7 6C4 7 2 9 2 12s4 6 10 6 10-3 10-6-2-5-6-6M7 3v6H2M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0'
};
for(const el of document.querySelectorAll('[data-i]')){
  el.insertAdjacentHTML('afterbegin','<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+glyphs[el.dataset.i]+'"/></svg>');
  if(el.title)el.setAttribute('aria-label',el.title);
}
const cv=$('map');
async function start(){
  await load();
  const renderer=new T.WebGLRenderer({canvas:cv,alpha:true,antialias:true});
  const model=build(renderer), {scene,ground,arch,woods}=model;
  const cam=new T.PerspectiveCamera(55,1,.28,6300), ray=new T.Raycaster();
  const camp=DATA.features.filter(f=>f.inside);
  const places=camp.filter(f=>f.kind==='building'?f.group===f.id:f.kind==='gate'||(f.name&&['square','sports','pitch'].includes(f.kind)));
  const priority=['图书馆','弘毅楼','体育场','北苑餐厅','南苑餐厅','明德楼','D3 · 机电','北9舍','南10舍','北门','东2门','南门','西门'];
  places.sort((a,b)=>rank(a)-rank(b));
  function rank(f){const i=priority.indexOf(f.short||f.name);return i<0?99:i}
  const find=id=>places.find(f=>f.id===id);
  const center=f=>{
    if(f.kind==='sports')return camp.find(g=>g.kind==='infield').center;
    const items=arch.groups.get(f.id);
    return items?[0,1].map(k=>items.reduce((s,{f})=>s+f.center[k],0)/items.length):f.center;
  };
  const names={building:'楼宇',gate:'校门',sports:'场地',pitch:'场地',square:'广场'};
  const layers={bld:true,trees:true,labels:false,gates:false,iso:false};
  const D=Math.PI/180,clamp=T.MathUtils.clamp;
  let W,H,s,fit,selected=null,mult=1,view='entry',spin=false,flight=null,dirty=true;
  let state={x:24,y:45,z:0,a:-24*D,e:39*D,k:1};
  function preset(id){
    const portrait=W/H<.96;
    const overview={x:24,y:45+35*(mult-1.6),z:0,a:(portrait?-12:-24)*D,e:(portrait?54:39)*D,k:1};
    switch(id){
      case 'entry':return {x:224,y:52,z:122,a:-.64,e:.286,k:Math.min(W*.95,H)/(fit*(portrait?420:289))};
      case 'south':return {x:0,y:52,z:263,a:-9*D,e:52*D,k:portrait?1.45:1.68};
      case 'north':return {x:99,y:68,z:-345,a:12*D,e:50*D,k:portrait?1.7:2};
      case 'east':return {x:398,y:65,z:11,a:55*D,e:45*D,k:portrait?2:2.28};
      case 'top':return {...overview,a:0,e:90*D,k:Math.min((W-36)/1200,(H-208)/1104)/fit};
      default:return overview;
    }
  }
  const groundH=(x,z)=>(elevation(x,-z)-17)*mult;
  const height=f=>layers.bld&&f.top?f.top:groundH(f.center[0],-f.center[1]);
  function resize(){
    W=innerWidth;H=innerHeight;
    const wide=W/H>=.96;
    fit=Math.min((W-(wide?90:20))/(wide?1546:1405),(H-(wide?168:190))/(wide?1035:1235));
    fit=Math.max(fit,.12);
    renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.setSize(W,H,false);
    if(view&&!flight)state=preset(view);
    dirty=true;
  }
  let fly=false,walking=false;
  const keys=new Set(),eye=new T.Vector3();
  function mode(on){
    if(on===fly)return;
    manual();walking=false;fly=on;keys.clear();
    if(on){
      deselect();eye.copy(cam.position);
      if(Math.abs(eye.x)>568||Math.abs(eye.z)>543||eye.y>330){
        eye.set(state.x,groundH(state.x,state.z)+70,state.z);state.e=.35;
      }
    }else{
      const r=95;
      state.e=clamp(state.e,.32,1.57);
      state.k=H/(2*Math.tan(cam.fov*D/2)*fit*r);
      const target=eye.clone().addScaledVector(new T.Vector3().setFromSphericalCoords(1,Math.PI/2-state.e,state.a),-r);
      Object.assign(state,{x:target.x,y:Math.max(groundH(target.x,target.z),target.y),z:target.z});
    }
    document.body.classList.toggle('fly',on);
    $('fly').textContent=on?'退出漫游':'自由漫游';
  }
  $('fly').onclick=()=>mode(!fly);
  window.addEventListener('blur',()=>keys.clear());
  window.addEventListener('keyup',e=>keys.delete(e.code));
  for(const b of document.querySelectorAll('[data-key]')){
    b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);keys.add(b.dataset.key)};
    b.onlostpointercapture=()=>keys.delete(b.dataset.key);
  }
  $('walk').onclick=()=>{
    walking=!walking;
    if(walking){
      let best=Infinity,position;
      for(const f of camp.filter(f=>f.kind==='road')){
        for(let i=1;i<f.p.length;i++){
          const [x,y]=f.p[i-1],dx=f.p[i][0]-x,dy=f.p[i][1]-y;
          const t=clamp(((eye.x-x)*dx+(-eye.z-y)*dy)/(dx*dx+dy*dy||1),0,1);
          const X=x+t*dx,Z=-y-t*dy,d=Math.hypot(X-eye.x,Z-eye.z);
          if(d<best&&Math.abs(X)<560&&Math.abs(Z)<540&&model.clearance(X,Z)<0){
            best=d;position=[X,Z,Math.atan2(-dx,dy)];
          }
        }
      }
      if(position)[eye.x,eye.z,state.a]=position;
      state.e=.04;
    }else eye.y+=20;
    dirty=true;
  };
  function advance(dt){
    const axis=(a,b)=>Number(keys.has('Key'+a))-Number(keys.has('Key'+b));
    if(axis('E','Q'))walking=false;
    const v=dt*(keys.has('ShiftLeft')?.095:walking?.004:.023),a=state.a;
    const f=axis('W','S'),r=axis('D','A');
    eye.x+=v*(r*Math.cos(a)-f*Math.sin(a));eye.z-=v*(r*Math.sin(a)+f*Math.cos(a));eye.y+=v*axis('E','Q');
    dirty=true;
  }
  function apply(){
    const {x,y,z,a,e,k}=state;s=fit*k;
    document.body.classList.toggle('zoomed',true);
    cam.aspect=W/H;
    cam.fov=fly?69:55;
    const dist=H/(2*s*Math.tan(cam.fov*D/2));
    cam.near=fly?.18:Math.max(.25,dist/500);
    scene.fog.density=Math.min(.00112,.55/dist);
    if(fly){
      scene.fog.density=.00112;
      eye.x=clamp(eye.x,-565,613);eye.z=clamp(eye.z,-542,542);const roof=model.clearance(eye.x,eye.z);
      if(walking&&roof>0){eye.x=cam.position.x;eye.z=cam.position.z}
      const limit=groundH(eye.x,eye.z)+1.7;
      eye.y=walking?limit:clamp(eye.y,Math.max(limit,roof),460);
      $('walk').textContent=walking?'升空':'落地';
      cam.position.copy(eye);cam.rotation.set(-e,a,0,'YXZ');
    }else{
    cam.position.setFromSphericalCoords(dist,Math.max(.000001,Math.PI/2-e),a).add(new T.Vector3(x,y,z));
    cam.lookAt(x,y,z);
    }
    cam.updateProjectionMatrix();cam.updateMatrixWorld();
    $('north').style.transform='rotate('+(-a)+'rad)';
    const length=[1,2,5,10,20,50,100,200,500,1000].filter(v=>v*s<=(W<700?69:102)).pop()||1;
    $('scale').style.width=length*s+'px';
    if($('scale').textContent!==length+' m')$('scale').innerHTML='<span>'+length+' m</span>';
  }
  function project(x,y,z){
    const p=new T.Vector3(x,y,z).project(cam);
    return [(p.x+1)*W/2,(1-p.y)*H/2];
  }
  const labels=places.map(f=>{
    const el=document.createElement('button');
    el.className='tag'+(rank(f)<5?' key':'')+(f.kind==='gate'?' gate':'');
    el.textContent=(f.short||f.name)+(f.historical?' · 历史':'');el.title=f.name;
    el.onclick=()=>focus(f);$('tags').append(el);
    return {f,el,point:f.kind==='sports'?center(f):f.anchor||f.center};
  });
  function layout(){
    const taken=[],mobile=W<700;
    for(const {f,el,point:[x,y]} of (selected?[...labels].sort((a,b)=>Number(b.f===selected)-Number(a.f===selected)):labels)){
      const chosen=f===selected;
      const gate=f.kind==='gate';
      let show=gate?layers.gates:layers.labels&&(f.kind!=='building'||layers.bld);
      if(!chosen && state.k<1.32 && rank(f)>=(mobile?5:11))show=false;
      if(!show){el.hidden=true;continue}
      if(!chosen && state.k<1.9 && rank(f)>=99 && mobile)show=false;
      if(new T.Vector3(x,height(f),-y).project(cam).z>1){el.hidden=true;continue}
      const [u,v]=project(x,height(f),-y);
      const w=el.textContent.length*(mobile?11:12)+19,h=mobile?23:26;
      const left=Math.round(u-w/2),top=Math.round(v-17-h);
      if(left<3||left+w>W-3||top<3||top+h>H-5)show=false;
      if(!chosen && ((left<(mobile?230:312)&&top<(mobile?115:148))||
        (left+w>W-210&&top<80)||(left+w>W-90&&(top<170||top>H-220))||
        (selected&&left<336&&top>H-268)||(top>H-112&&Math.abs(u-W/2)<(mobile?190:280))||
        taken.some(([a,b,c,d])=>left<a+c+7&&left+w>a-7&&top<b+d+11&&top+h+11>b)))show=false;
      if(show){
        taken.push([left,top,w,h]);el.classList.toggle('chosen',chosen);
        el.style.transform='translate('+Math.round(u)+'px,'+top+'px) translateX(-50%)';
      }
      el.hidden=!show;
    }
  }
  let last=0;
  function frame(now){
    const dt=Math.min(80,now-last);last=now;
    if(fly&&keys.size)advance(dt);
    if(flight){
      const t=clamp((now-flight.time)/flight.ms,0,1),f=t*t*(3-2*t);
      for(const k of Object.keys(state))state[k]=T.MathUtils.lerp(flight.from[k],flight.to[k],f);
      if(t>=1)flight=null;
      dirty=true;
    }
    if(spin){state.a+=dt*.00013;dirty=true}
    if(dirty){
      apply();renderer.render(scene,cam);if(!fly)layout();dirty=false;
    }
    requestAnimationFrame(frame);
  }
  function rotate(on){
    spin=on;$('orbit').setAttribute('aria-pressed',on);
    $('orbit').title=on?'暂停环绕':'自动环绕';$('orbit').setAttribute('aria-label',$('orbit').title);
  }
  function active(id){
    view=id;
    for(const b of document.querySelectorAll('nav button'))b.setAttribute('aria-pressed',b.dataset.view===id);
  }
  function manual(){
    if(spin)rotate(false);flight=null;if(view)active(null);
    $('tip').hidden=true;dirty=true;
  }
  function move(to,id){
    mode(false);manual();active(id);
    to.a=state.a+Math.atan2(Math.sin(to.a-state.a),Math.cos(to.a-state.a));
    flight={from:{...state},to,time:performance.now(),ms:matchMedia('(prefers-reduced-motion: reduce)').matches?1:600};
  }
  function deselect(){
    model.highlight(null);selected=null;$('detail').hidden=true;dirty=true;
  }
  function focus(f){
    mode(false);hidePanels();$('query').blur();selected=f;
    if(f.group&&!layers.bld)toggle('bld');
    if(f.kind==='gate'&&!layers.gates)toggle('gates');
    model.highlight(f.id);
    const [x,y]=center(f);
    const h=arch.groups.get(f.id)?.[0].h;
    $('name').textContent=f.name;
    $('desc').textContent=(f.detail?f.detail+'\n':'')+(f.review?f.review+'\n':'')+
      '参考高程约 '+Math.round(elevation(x,y))+' m'+(h?'　示意楼高 '+h+' m':'');
    $('detail').hidden=false;
    const k=Math.min(11,Math.min(W*.64,H*.5)/(fit*(f.kind==='sports'?265:f.area>5500?235:159)));
    move({x,y:groundH(x,-y)+(h||0)*.5,z:-y,a:state.a,e:30*D,k},null);
  }
  function go(id){
    mode(false);hidePanels();deselect();input.value='';$('clear').hidden=true;document.querySelector('kbd').hidden=false;move(preset(id),id);
  }
  for(const b of document.querySelectorAll('nav button'))b.onclick=()=>go(b.dataset.view);
  $('home').onclick=()=>go('home');$('dismiss').onclick=deselect;
  $('north').onclick=()=>move({...state,a:0},null);
  $('orbit').onclick=()=>{
    if(spin){rotate(false);return}
    manual();rotate(true);
  };
  $('full').onclick=async()=>{
    if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();
  };
  if(!document.fullscreenEnabled)$('full').hidden=true;
  function hidePanels(){
    $('results').hidden=$('panel').hidden=$('about').hidden=true;
    $('info').setAttribute('aria-expanded',false);$('layers').setAttribute('aria-expanded',false);
  }
  document.querySelectorAll('[data-close]').forEach(b=>b.onclick=hidePanels);
  for(const [button,id] of [['layers','panel'],['info','about']]){
    $(button).onclick=()=>{
      const open=$(id).hidden;hidePanels();$(id).hidden=!open;$(button).setAttribute('aria-expanded',open);
    };
  }
  function toggle(key){
    const on=layers[key]=!layers[key];
    $('opt-'+key).setAttribute('aria-pressed',on);
    if(key==='bld')arch.group.visible=arch.near.visible=on;
    if(key==='trees')woods.group.visible=on;
    if(key==='trees'||key==='iso'||key==='bld')model.redraw(layers.iso);
    if(!on&&((key==='bld'&&selected?.group)||(key==='gates'&&selected?.kind==='gate')))deselect();
    renderer.shadowMap.needsUpdate=dirty=true;
  }
  for(const [key,label] of Object.entries({bld:'建筑模型',trees:'植被',labels:'地点名称',gates:'校门与通道',iso:'等高线 · 5 m'})){
    const b=document.createElement('button');b.innerHTML=label+'<b></b>';b.id='opt-'+key;
    b.setAttribute('aria-pressed',layers[key]);b.onclick=()=>toggle(key);$('options').append(b);
  }
  $('factor').oninput=e=>{
    const old=mult;mult=+e.target.value;
    $('ratio').textContent=mult.toFixed(1)+'×';model.raise(mult);
    const delta=(elevation(state.x,-state.z)-17)*(mult-old);
    state.y+=delta;
    if(flight){flight.from.y+=delta;flight.to.y+=delta}
    dirty=true;
  };
  const input=$('query');
  function search(){
    hidePanels();
    const q=input.value.trim().toLowerCase(),list=$('results');list.hidden=false;
    $('clear').hidden=!q;document.querySelector('kbd').hidden=!!q;
    list.replaceChildren();
    const items=places.filter(f=>[f.name,f.short,f.alias].join(' ').toLowerCase().includes(q));
    if(q)items.sort((a,b)=>Number(b.name.toLowerCase()===q)-Number(a.name.toLowerCase()===q));
    const title=document.createElement('p');title.textContent=q?(items.length?'找到 '+items.length+' 个地点':'未找到地点，试试楼名或别名'):'校园地点 · '+items.length;
    list.append(title);
    for(const f of items){
      const b=document.createElement('button');b.textContent=f.name;
      const kind=document.createElement('small');kind.textContent=f.historical?'历史位置':names[f.kind];b.append(kind);
      b.onclick=()=>focus(f);list.append(b);
    }
    list.scrollTop=0;
  }
  input.oninput=input.onfocus=search;input.onclick=search;
  input.onkeydown=e=>{if(e.key==='Enter')$('results').querySelector('button')?.click()};
  $('clear').onclick=()=>{input.value='';input.focus();search()};
  document.addEventListener('pointerdown',e=>{
    if(!e.target.closest('#lookup,.dialog,#actions'))hidePanels();
  });
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'){mode(false);hidePanels();input.blur();deselect();rotate(false);return}
    if(e.target===input||e.ctrlKey||e.metaKey||e.altKey)return;
    if(e.code==='KeyG'&&fly&&!e.repeat)$('walk').click();
    if(e.code==='KeyF'&&!e.repeat)mode(!fly);
    if(/^Key[WASDQE]$/.test(e.code)||e.code==='ShiftLeft'){
      if(!fly&&e.code!=='ShiftLeft')mode(true);
      if(fly)keys.add(e.code);
    }
    if(e.key==='/'){e.preventDefault();input.focus()}
    if(e.key.toLowerCase()==='r')go('home');
    if(['+','=','-'].includes(e.key))zoom(e.key==='-'?.8:1.25);
  });


  function at(px,py){
    ray.setFromCamera({x:px/W*2-1,y:1-py/H*2},cam);
    return ray.intersectObject(ground,false)[0]?.point;
  }
  function hit(px,py){
    const point=at(px,py);
    if(!layers.bld)return {point};
    const obj=ray.intersectObjects(arch.meshes,false)[0];
    return {point,f:obj&&(!point||obj.distance<ray.ray.origin.distanceTo(point)+.1)?find(obj.object.userData.id):null};
  }
  function pan(dx,dy){
    const {a,e,k}=state, vx=-dx/(fit*k),vz=-dy/(fit*k*Math.sin(e));
    state.x=clamp(state.x+vx*Math.cos(a)+vz*Math.sin(a),-600,655);
    state.z=clamp(state.z-vx*Math.sin(a)+vz*Math.cos(a),-595,595);
  }
  function zoom(factor,x=W/2,y=H/2){
    if(fly){eye.addScaledVector(cam.getWorldDirection(new T.Vector3()),Math.log(factor)*38);dirty=true;return}
    manual();apply();
    const old=state.k,point=at(x,y);
    state.k=clamp(old*factor,.52,65);
    if(point){
      const ratio=old/state.k;
      for(const k of ['x','y','z'])state[k]=T.MathUtils.lerp(point[k],state[k],ratio);
      state.x=clamp(state.x,-590,630);state.z=clamp(state.z,-560,560);state.y=clamp(state.y,0,300);
    }
  }
  $('plus').onclick=()=>zoom(1.3);$('minus').onclick=()=>zoom(1/1.3);
  cv.onwheel=e=>{
    e.preventDefault();zoom(Math.exp(-clamp(e.deltaY*(e.deltaMode?24:1),-150,150)*.00185),e.clientX,e.clientY);
  };
  cv.oncontextmenu=e=>e.preventDefault();
  const pointers=new Map();
  let down=null,dragged=false,hover=null;
  function gesture(){
    const [a,b]=pointers.values();
    return b?[(a[0]+b[0])/2,(a[1]+b[1])/2,Math.hypot(b[0]-a[0],b[1]-a[1])]:[...a,0];
  }
  cv.onpointerdown=e=>{
    pointers.set(e.pointerId,[e.clientX,e.clientY]);cv.setPointerCapture(e.pointerId);
    down=gesture();dragged=pointers.size>1;
    if(spin)rotate(false);
    $('tip').hidden=true;cv.style.cursor='grabbing';
  };
  function showHover(e){
    if(fly||pointers.size||spin||flight)return;
    const {point,f}=hit(e.clientX,e.clientY);
    $('alt').textContent=point?'参考高程 '+Math.round(elevation(point.x,-point.z))+' m':'';
    cv.style.cursor=f?'pointer':'grab';
    const tip=$('tip');tip.hidden=!f;
    if(f){tip.textContent=f.name;tip.style.left=Math.min(W-220,e.clientX+15)+'px';tip.style.top=e.clientY-44+'px'}
  }
  cv.onpointerleave=()=>{$('tip').hidden=true;$('alt').textContent='';cancelAnimationFrame(hover)};
  cv.onpointermove=e=>{
    if(!pointers.has(e.pointerId)){
      if(e.pointerType==='mouse'){
        cancelAnimationFrame(hover);hover=requestAnimationFrame(()=>showHover(e));
      }
      return;
    }
    const prev=gesture();pointers.set(e.pointerId,[e.clientX,e.clientY]);
    const [x,y,d]=gesture(),dx=x-prev[0],dy=y-prev[1];
    if(!dragged&&Math.hypot(x-down[0],y-down[1])<3)return;
    dragged=true;manual();
    if(fly){
      if(d&&prev[2])zoom(d/prev[2]);
      state.a-=dx*.004;state.e=clamp(state.e-dy*.0045,-1.48,1.54);return;
    }
    if(d||e.buttons!==1||e.shiftKey||e.ctrlKey){
      if(prev[2]>2&&d>2)zoom(d/prev[2],x,y);
      pan(dx,dy);
    }else{
      state.a-=dx*.0065;
      state.e=clamp(state.e+dy*.0065,10*D,90*D);
    }
  };
  cv.onpointerup=e=>{
    pointers.delete(e.pointerId);cv.style.cursor='grab';
    if(!fly&&!dragged&&e.button===0){
      const {f}=hit(e.clientX,e.clientY);
      if(f)focus(f);else deselect();
    }
  };
  cv.onpointercancel=e=>{pointers.delete(e.pointerId);dragged=true;cv.style.cursor='grab'};
  cv.ondblclick=e=>{if(fly||!hit(e.clientX,e.clientY).f)zoom(1.7,e.clientX,e.clientY)};
  window.addEventListener('resize',resize);resize();frame(performance.now());
  $('load').hidden=true;
}
start().catch(error=>{
  $('load').textContent='无法载入三维地形，请使用支持 WebGL 2 的浏览器并开启硬件加速。';
  throw error;
});
