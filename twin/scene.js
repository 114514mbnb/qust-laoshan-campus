import * as T from 'three';
import dem from '../data/terrain.json';

const maps={};
export async function load(){
 await Promise.all(['kloofendal_48d_partly_cloudy_puresky','asphalt_02','aerial_grass_rock','grass_path_2'].map(async key=>{
 const t=maps[key]=await new T.TextureLoader().loadAsync(IMAGES[key]);
 t.colorSpace=T.SRGBColorSpace;
 if(key.startsWith('kloof')){const c=canvas(t.image.width,t.image.height);
   c.drawImage(t.image,0,0);
   const haze=c.createLinearGradient(0,t.image.height*.402,0,t.image.height*.485);
   haze.addColorStop(0,'#c8d7e400');haze.addColorStop(1,'#c8d7e4');
   c.fillStyle=haze;c.fillRect(0,0,c.canvas.width,c.canvas.height);
   maps.sky=texture(c);maps.sky.mapping=T.EquirectangularReflectionMapping;}
 else {t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=8}
 }));
}
const {cols,rows,step,west,north,dm}=dem;
const width=(cols-1)*step, depth=(rows-1)*step, mid=west+width/2;
const by=k=>DATA.features.filter(f=>f.kind===k);
const buildings=by('building').filter(f=>f.inside);
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
let seed=226;
const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
const sample=a=>a[Math.floor(rand()*a.length)];
const floor=17;
export function elevation(x,y){
  const a=clamp((x-west)/step,0,cols-1.00001), b=clamp((north-y)/step,0,rows-1.00001);
  const i=Math.floor(a)+Math.floor(b)*cols, u=a%1,v=b%1;
  // Same diagonal as PlaneGeometry, including the half-cells on the edges.
  return (u+v<=1 ? dm[i]*(1-u-v)+dm[i+1]*u+dm[i+cols]*v :
    dm[i+1+cols]*(u+v-1)+dm[i+1]*(1-v)+dm[i+cols]*(1-u))/10;
}
const canvas=(w,h)=>{
  const c=document.createElement('canvas');c.width=w;c.height=h;return c.getContext('2d');
};
function texture(ctx){
  const t=new T.CanvasTexture(ctx.canvas); t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t;
}
function line(p){
  const d=new Path2D();p.forEach(([x,y],i)=>i?d.lineTo(x,y):d.moveTo(x,y));return d;
}
const shapes=new Map(DATA.features.map(f=>[f,line(f.p)]));
const streets=by('road').map(f=>[shapes.get(f),({primary:13,trunk:14,secondary:10,tertiary:9,unclassified:8,steps:2.5,path:2.5,footway:3})[f.sub]||5.5,f]);
const areas=['sports','track','infield','paved','garden','square','pitch','fountain'];
function plantings(){
  const m=canvas(width,depth);
  m.translate(-west,north);m.scale(1,-1);m.lineJoin=m.lineCap='round';
  function mask(f,col,w){
    m.fillStyle=m.strokeStyle=col;m.fill(shapes.get(f));
    if(w){m.lineWidth=w;m.stroke(shapes.get(f))}
  }
  m.fillStyle='#222';m.fillRect(west,-north,width,depth);
  mask(by('camp')[0],'#666');
  for(const f of by('wood'))mask(f,'#fff');
  for(const f of by('garden'))mask(f,'#999');
  for(const [p,w] of streets){m.strokeStyle='#aaa';m.lineWidth=w+16;m.stroke(p)}
  for(const kind of [...areas.filter(k=>k!=='garden'),'building','gate_context','gate'])
    for(const f of by(kind))mask(f,'#000',9);
  for(const [p,w] of streets){m.strokeStyle='#000';m.lineWidth=w+7;m.stroke(p)}
  const img=m.getImageData(0,0,width,depth).data, trees=[];
  for(let sy=7;sy<depth-6;sy+=8)for(let sx=7;sx<width-6;sx+=8){
    const u=sx+rand()*7-3,v=sy+rand()*7-3,t=img[4*(Math.round(u)+width*Math.round(v))];
    const x=u+west,y=north-v;
    const prob=t>220?.61+.22*Math.cos(x*.053)*Math.sin(y*.045):t>140?.57:t>70?.31:.18;
    if(!t||rand()>prob||u<6||v<6||u>width-6||v>depth-6)continue;
    const pine=rand()<(t>220?.26:.08),r=(t>220?4.7:3.5)*(rand()*.75+.65);
    trees.push({x,y,r,pine,h:r*(pine?3.7:2.65),tone:sample(pine?['#428471','#387560','#548f72']:['#80aa65','#76aa78','#629965','#95b86b','#579277','#689f70','#94ba79'])});
  }
  return trees;
}
function surface(trees,drawTrees,iso,drawBuildings){
  const c=canvas(width*3,depth*3);
  c.scale(3,-3);c.translate(-west,-north);c.lineJoin=c.lineCap='round';
  function stroke(p,col,w){c.strokeStyle=col;c.lineWidth=w;c.stroke(p)}
  function fill(p,col){c.fillStyle=col;c.fill(p)}
  const paint=(k,col)=>by(k).forEach(f=>fill(shapes.get(f),col));
  c.fillStyle='#929261';c.fillRect(west,-north,width,depth);
  paint('camp','#889750');paint('wood','#566733');
  if(iso)for(const [h,p] of DATA.contours)stroke(line(p),h%25?'#34654646':'#2d674966',h%25?.75:1.25);
  const colors={sports:'#e9d4b2',track:'#cb6753',infield:'#8db869',square:'#efe2c7',paved:'#bec8c3',garden:'#a4c681',fountain:'#53b9c7'};
  for(const [type,color] of Object.entries(colors))paint(type,color);
  // Concentric track markings follow the archived outer and inner edges.
  const track=shapes.get(by('track')[0]);
  c.save();c.clip(track);
  for(let k=5;k>=1;k--){stroke(track,'#ffe3cd9a',k*2.5);stroke(track,'#ca6652',k*2.5-.65)}
  c.restore();paint('infield','#8db869');
  for(const f of by('pitch')){
    const p=shapes.get(f), foot=f.sub==='soccer';
    fill(p,foot?'#67a869':f.sub==='basketball'?'#db8b69':f.sub==='tennis'?'#439999':'#e3be8c');
    c.save();c.clip(p);c.translate(...f.center);
    c.strokeStyle='#fff9e8';c.lineWidth=.65;
    const ring=(x,y,r)=>{c.beginPath();c.arc(x,y,r,0,7);c.stroke()};
    if(foot){
      c.fillStyle='#ffffff20';for(let i=-55;i<55;i+=20)c.fillRect(-40,i,80,10);
      c.strokeRect(-30,-49,60,98);c.strokeRect(-30,-49,60,49);ring(0,0,9);
      for(const s of [-1,1]){c.strokeRect(-19,s*49,38,-s*15);c.strokeRect(-9,s*49,18,-s*5)}
    }else if(['tennis','basketball'].includes(f.sub)){
      const n=f.sub==='tennis'?2:5;
      for(let i=0;i<n;i++)for(const y of [-15,15]){
        const x=(i-(n-1)*.5)*17;
        c.strokeRect(x-7.5,y-13,15,26);c.strokeRect(x-7.5,y,15,13);
        if(n===2)c.strokeRect(x-5,y-7,10,14);
        else {ring(x,y,2);for(const s of [-1,1])c.strokeRect(x-2,y+s*13,4,-s*5)}
      }
    }
    c.restore();
  }
  for(const [p,w] of streets)stroke(p,'#a4ae9780',w+3);
  for(const [p,w] of streets)stroke(p,'#bcb6a8',w+1.5);
  for(const [p,w,f] of streets)if(w>=5)stroke(p,f.inside?'#66676a':'#58595c',w-.65);
  c.setLineDash([5,4]);
  for(const [p,w] of streets)if(w>=8)stroke(p,'#fff1cc',.28);
  if(iso)stroke(shapes.get(by('camp')[0]),'#12796cc4',1.65);c.setLineDash([]);
  if(drawBuildings)for(const f of by('building').filter(f=>f.raise)){
    const p=shapes.get(f);stroke(p,'#53523518',13);stroke(p,'#314e4130',7);stroke(p,'#243b3045',3);
  }
  if(drawTrees){
    const shade=canvas(64,64),g=shade.createRadialGradient(32,32,0,32,32,32);
    g.addColorStop(0,'#234d37ab');g.addColorStop(1,'#28443300');shade.fillStyle=g;shade.fillRect(0,0,64,64);
    for(const {x,y,r} of trees)c.drawImage(shade.canvas,x-r*1.6,y-r*1.6,r*3.2,r*3.2);
  }
  return texture(c);
}
function facade(glass){
  const c=canvas(1024,1024);
 for(let i=0;i<64;i++){c.save();c.translate(i%8*128,Math.floor(i/8)*128);
  function rect(col,x,y,w,h){c.fillStyle=col;c.fillRect(x,y,w,h)}
  rect(glass?'#e6e0d5':'#cfab89',0,0,128,128);
  rect('#dddac9',0,112,128,8);rect('#fffdf4',0,120,128,8);
  const x=glass?0:20,w=128-2*x;
  rect('#416372',x,15,w,glass?94:74);
  const grad=c.createLinearGradient(0,20,0,105);
 grad.addColorStop(0,'#1d2c34');grad.addColorStop(.18,'#5c7887');grad.addColorStop(1,'#192832');
 rect(grad,x+2,20,w-4,glass?87:66);
 rect('rgba(0,9,18,'+rand()*.45+')',x+2,20,w-4,glass?87:66);
 if(rand()<.56)rect('#dfd5bb69',x+3,21,w/2-5,rand()*58);
 rect('#151b2244',0,0,128,9);rect('#40382e66',x-3,glass?110:90,w+6,5);
 rect('#eee7d7',x-3,glass?108:88,w+6,3);
  rect('#d9e0d8',61,15,5,90);rect('#eae6da',x,43,w,4);
  if(glass)rect('#faf3e4',0,12,8,98);
  c.restore()}
 const map=texture(c);map.repeat.set(.125,.125);map.wrapS=map.wrapT=T.RepeatWrapping;return map;
}
const heights={'图书馆':32,'弘毅楼':23,'明德楼':25,'北苑餐厅':14,'南苑餐厅':15,'艺术中心':14,
 '南9舍':37,'南10舍':37,'后勤管理处':33,'北1公寓':32,'北5公寓':32,'北9舍':31,'综合服务楼':25,'北苑取件柜':2.6,'小黄房':3};
const mat=(color,props={})=>new T.MeshLambertMaterial({color,...props});
const boxGeo=new T.BoxGeometry(1,1,1);
function addMesh(parent,geo,material,shadow=true){
  const mesh=new T.Mesh(geo,material);
  mesh.castShadow=mesh.receiveShadow=shadow;parent.add(mesh);return mesh;
}
function brick(parent,material,x,y,h,w,d,t,angle=0){
  const m=addMesh(parent,boxGeo,material);m.position.set(x,h,-y);m.scale.set(w,t,d);m.rotation.y=angle;
  return m;
}
function architecture(root){
  const meshes=[], groups=new Map(),wallMaps=[facade(false),facade(true)];
  const tiles=canvas(256,256);
  tiles.fillStyle='#ffffff';tiles.fillRect(0,0,256,256);
  tiles.fillStyle='#e2e6e5';tiles.fillRect(0,0,4,256);tiles.fillRect(0,0,256,4);
  tiles.globalAlpha=.24;tiles.drawImage(maps.asphalt_02.image,0,0,256,256);
  const tileMap=texture(tiles);
  tileMap.wrapS=tileMap.wrapT=T.RepeatWrapping;
  tileMap.repeat.set(1/7,1/7);
  const trim=mat('#fffdf1'), equipment=mat('#d2d6ca'), glass=mat('#649ca7');
  const group=new T.Group(), near=new T.Group();root.add(group,near);
  for(const f of by('building')){
    if(!f.p.every(([x,y])=>x>west&&x<west+width&&Math.abs(y)<north))continue;
    const pts=f.p.slice(0,-1), [x,y]=f.center;
    const major=['图书馆','弘毅楼','明德楼'].includes(f.short);
    const h=f.inside?(heights[f.short]||(/舍|公寓/.test(f.short)?19:21)):10;
    const holder=new T.Group();(f.inside?group:near).add(holder);
    const poly=new T.Shape(pts.map(([x,y])=>new T.Vector2(x,y)));
    const roofGeo=new T.ShapeGeometry(poly).rotateX(-Math.PI/2);
    const roofMat=mat(!f.inside?'#a0998b':major?'#a4a49c':f.id==='Q-ZH'?'#ebc498':'#aea698',{map:f.inside?tileMap:null});
    const roof=addMesh(holder,roofGeo,roofMat);
    const wallMat=mat(f.inside?'#ffffff':'#b3aca1',{side:T.DoubleSide,map:wallMaps[+major]});
    const pos=[],uv=[],edges=[],samples=[elevation(x,y)];
    for(let i=0;i<pts.length;i++){
      const [a,b]=pts[i], [c,d]=pts[(i+1)%pts.length];
      const len=Math.hypot(c-a,d-b),angle=Math.atan2(d-b,c-a);
      for(let t=0;t<1;t+=5/len)samples.push(elevation(a+t*(c-a),b+t*(d-b)));
      edges.push({a,b,c,d,len,angle});
    }
    const low=Math.min(...samples),high=Math.max(...samples);
    const wallGeo=new T.BufferGeometry();
    const wall=addMesh(holder,wallGeo,wallMat);
    if(f.inside){
      // A concave footprint's centroid may be in its courtyard. Anchor its pin over a roof triangle.
      if(!roofTest.isPointInPath(shapes.get(f),x,y)){
        const indices=roofGeo.index.array, p=roofGeo.attributes.position;
        let score=Infinity;
        for(let i=0;i<indices.length;i+=3){
          const ids=[indices[i],indices[i+1],indices[i+2]];
          const u=ids.reduce((sum,j)=>sum+p.getX(j),0)/3;
          const v=ids.reduce((sum,j)=>sum-p.getZ(j),0)/3;
          const dist=Math.hypot(u-x,v-y);
          if(dist<score){score=dist;f.anchor=[u,v]}
        }
      }
      const id=f.group;roof.userData.id=wall.userData.id=id;meshes.push(wall,roof);
      if(!groups.has(id))groups.set(id,[]);
      groups.get(id).push({f,holder,roofMat,wallMat,baseColor:roofMat.color.clone(),h});
    }
    // Edge parapets and service boxes are illustrative, not surveyed roof details.
    if(f.inside&&h>4){
      for(const {a,b,c,d,len,angle} of edges){
        brick(holder,trim,(a+c)/2,(b+d)/2,.45,len+.15,.68,1,angle);
        if(major&&len>6){
          for(let j=0;j<len;j+=4)brick(holder,trim,a+j*Math.cos(angle),b+j*Math.sin(angle),-h/2,.38,1,h,angle);
          for(let j=4.1;j<h;j+=4.1)brick(holder,trim,(a+c)/2,(b+d)/2,-j,len,1.3,.24,angle);
        }
        if(len>23){
          const dx=Math.cos(angle),dy=Math.sin(angle);
          const side=T.ShapeUtils.isClockWise(poly.getPoints())?-1:1, cx=(a+c)/2-side*dy*4,cy=(b+d)/2+side*dx*4;
          const span=Math.min(len*.54,major?30:12);
          if([-1,1].every(sign=>[2,-2].every(off=>roofTest.isPointInPath(shapes.get(f),cx+sign*dx*span/2-dy*off,cy+sign*dy*span/2+dx*off)))){
            brick(holder,trim,cx,cy,.6,span,4,1.2,angle);
            brick(holder,major?glass:equipment,cx,cy,1.4,span-.7,3.3,.55,angle);
          }
        }
      }
    }
    f.raise=mult=>{
      f.top=(low*.26+high*.74-floor)*mult+h;
      holder.position.y=f.top;
      const drop=f.top-(low-floor)*mult+3;
      pos.length=uv.length=0;
      for(const {a,b,c,d,len} of edges){
        pos.push(a,0,-b,c,0,-d,c,-drop,-d, a,0,-b,c,-drop,-d,a,-drop,-b);
        const u=Math.max(1,Math.round(len/(major?3.35:3.8))),v=drop/(major?4.1:3.35);
        uv.push(0,0,u,0,u,-v,0,0,u,-v,0,-v);
      }
      updateAttribute(wallGeo,'position',pos,3);updateAttribute(wallGeo,'uv',uv,2);
      wallGeo.computeVertexNormals();wallGeo.computeBoundingSphere();
    };
  }
  return {group,near,groups,meshes};
}
const roofTest=canvas(1,1);
function updateAttribute(geo,name,arr,size){
  if(!geo.attributes[name])geo.setAttribute(name,new T.Float32BufferAttribute(arr,size));
  else {geo.attributes[name].array.set(arr);geo.attributes[name].needsUpdate=true}
}


function forest(scene,trees){
  const group=new T.Group();scene.add(group);
  const tmp=new T.Object3D(),parts=[];
  function batch(list,geo,trunk,taper=false){
    let material=mat('#ffffff');
    if(!trunk){
      const ctx=canvas(512,512);
      for(let i=0;i<460;i++){
        let x=rand()*2-1,y=rand()*2-1;
        if(taper?Math.abs(x)>(y+1)*.42:x*x+y*y>.72)continue;
        const bright=.46+.38*rand()-.17*y;
        for(let k=0;k<65;k++){
          const a=rand()*6.28,r=rand()*43,v=(bright+rand()*.32)*220;
          ctx.fillStyle='rgb('+v+','+v+','+v+')';
          ctx.fillRect(256+x*256+r*Math.sin(a),256+y*256+r*Math.cos(a),3+rand()*6,3+rand()*5);
        }
      }
      const map=texture(ctx);
      material=mat('#ffffff',{map,alphaTest:.38,side:T.DoubleSide});
      material.onBeforeCompile=s=>{
        s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal *= faceDirection;');
      };
      const p=[],uv=[],norm=[];
      for(let j=0;j<13;j++){
        const a=j*2.4,cy=j/12*1.3-.65,spread=Math.sqrt(1-cy*cy);
        const radius=taper?.47*(1-cy):.59;
        const cx=Math.sin(a)*spread*radius*.86,cz=-Math.cos(a)*spread*radius*.86;
        for(const [u,v] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]){
          const x=(2*u-1)*Math.cos(a),z=(2*u-1)*Math.sin(a);
          const X=cx+x*radius+Math.sin(a)*(.5-v)*.39,Z=cz+z*radius-Math.cos(a)*(.5-v)*.39;
          p.push(X,cy+(2*v-1)*.47,Z);uv.push(u,v);norm.push(X,.65+cy*.68,Z);
        }
      }
      geo=new T.BufferGeometry();updateAttribute(geo,'position',p,3);updateAttribute(geo,'uv',uv,2);updateAttribute(geo,'normal',norm,3);
    }
    const mesh=new T.InstancedMesh(geo,material,list.length);
    group.add(mesh);mesh.castShadow=!trunk;mesh.receiveShadow=true;
    list.forEach(({tone},i)=>mesh.setColorAt(i,new T.Color(trunk?'#594737':tone).multiply(new T.Color('#efeaa9'))));
    parts.push({list,mesh,trunk});
  }
  batch(trees,new T.CylinderGeometry(.15,.27,1,7),true);
  batch(trees.filter(t=>!t.pine),null,false);
  batch(trees.filter(t=>t.pine),null,false,true);
  function adjust(mult){
    for(const {list,mesh,trunk} of parts){
      list.forEach(({x,y,r,h},i)=>{
        tmp.position.set(x,(elevation(x,y)-floor)*mult+(trunk?h*.19:h*.62),-y);
        tmp.rotation.y=i*123.4;
        if(trunk)tmp.scale.set(1,h*.62,1);else tmp.scale.set(r,h*.425,r*.95);
        tmp.updateMatrix();mesh.setMatrixAt(i,tmp.matrix);
      });
      mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();
    }
  }
  return {group,adjust};
}
function slab(scene){
  const g=new T.PlaneGeometry(width,depth,cols-1,rows-1).rotateX(-Math.PI/2);
  const ground=addMesh(scene,g,mat('#ffffff'));ground.position.x=mid;
  const outline=[];
  for(let i=0;i<cols;i++)outline.push(i);
  for(let j=1;j<rows;j++)outline.push(j*cols+cols-1);
  for(let i=cols-2;i>=0;i--)outline.push((rows-1)*cols+i);
  for(let j=rows-2;j>=0;j--)outline.push(j*cols);
  const faces=['#718e71','#c4ba97','#e5ddbe','#a6b4a4'].map(col=>{
    const geo=new T.BufferGeometry(),obj=addMesh(scene,geo,mat(col,{side:T.DoubleSide}),false);
    obj.position.x=mid;return geo;
  });
  const pt=g.attributes.position;
  function adjust(mult){
    for(let i=0;i<dm.length;i++)pt.setY(i,(dm[i]/10-floor)*mult);
    pt.needsUpdate=true;g.computeVertexNormals();g.computeBoundingSphere();g.computeBoundingBox();
    faces.forEach((geo,k)=>{
      const arr=[];
      const v=(i,j)=>{
        const h=pt.getY(i);
        arr.push(pt.getX(i),[h,h-3,h*.42,0,-4][j],pt.getZ(i));
      };
      for(let n=1;n<outline.length;n++){
        const i=outline[n-1],j=outline[n];
        v(i,k);v(j,k);v(j,k+1);v(i,k);v(j,k+1);v(i,k+1);
      }
      updateAttribute(geo,'position',arr,3);geo.computeVertexNormals();geo.computeBoundingSphere();
    });
  }
  // Soft contact shadow under the cut terrain block, independent of background.
  const ctx=canvas(1024,960);ctx.filter='blur(22px)';ctx.fillStyle='#25433991';ctx.fillRect(70,72,884,816);
  const shadow=addMesh(scene,new T.PlaneGeometry(1390,1300).rotateX(-Math.PI/2),
    new T.MeshBasicMaterial({map:texture(ctx),transparent:true,depthWrite:false}),false);
  shadow.visible=false;
  return {ground,adjust};
}
export function build(renderer){
  const scene=new T.Scene();
  scene.background=maps.sky;
  scene.fog=new T.FogExp2(0xc8d7e4,.00067);
  const sun=new T.DirectionalLight(0xffe4bd,3.25);
  sun.position.set(-710,550,410);sun.castShadow=true;
  Object.assign(sun.shadow.camera,{left:-865,right:865,bottom:-865,top:865,near:100,far:2400});
  sun.shadow.mapSize.set(4096,4096);sun.shadow.bias=-.00006;sun.shadow.normalBias=.64;
  scene.add(sun,new T.HemisphereLight(0xc2ddff,0xa39a88,1.52));
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;
  const base=slab(scene),arch=architecture(scene),trees=plantings(),woods=forest(scene,trees);
  const ground=base.ground;
  const posts=[];
  for(const [,w,f] of streets){
    if(!f.inside||w<5)continue;
    let next=12;
    for(let i=1;i<f.p.length;i++){
      const [x,y]=f.p[i-1],dx=f.p[i][0]-x,dy=f.p[i][1]-y,len=Math.hypot(dx,dy);
      for(;next<len;next+=26){
        const X=x+(dx*next-dy*(w/2+.7))/len,Y=y+(dy*next+dx*(w/2+.7))/len;
        posts.push([X,Y]);
      }
      next-=len;
    }
  }
  const lights=[[new T.CylinderGeometry(.065,.11,5.4,7),2.62,'#444745'],[new T.CylinderGeometry(.38,.23,.21,10),5.28,'#ffefcc'],[new T.ConeGeometry(.46,.19,10),5.48,'#323638']].map(([geo,h,col])=>{
    const mesh=new T.InstancedMesh(geo,mat(col),posts.length);
    mesh.castShadow=true;scene.add(mesh);return [mesh,h];
  });
  function redraw(iso){
    ground.material.map?.dispose();
    ground.material.map=surface(trees,woods.group.visible,iso,arch.group.visible);ground.material.needsUpdate=true;
  }
  function raise(mult){
    for(const [mesh,h] of lights){
      posts.forEach(([x,y],i)=>mesh.setMatrixAt(i,new T.Matrix4().makeTranslation(x,(elevation(x,y)-floor)*mult+h,-y)));
      mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();
    }
    base.adjust(mult);woods.adjust(mult);
    for(const f of by('building'))f.raise?.(mult);
    renderer.shadowMap.needsUpdate=true;
  }
  function highlight(id){
    for(const [key,list] of arch.groups)for(const {wallMat,roofMat,baseColor} of list){
      roofMat.color.copy(baseColor);wallMat.color.set('#ffffff');
      if(key===id){roofMat.color.set('#ffb14c');wallMat.color.set('#ffc470')}
    }
  }
  ground.material.onBeforeCompile=s=>{
    s.uniforms.grass={value:maps.grass_path_2};s.uniforms.road={value:maps.asphalt_02};
    s.fragmentShader='uniform sampler2D grass,road;\n'+s.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec2 m=vMapUv*vec2(1200.,1104.);
      float lawn=smoothstep(.02,.1,diffuseColor.g-diffuseColor.b);
      vec3 a=texture2D(grass,m/9.).rgb;
      vec3 b=texture2D(road,m/5.).rgb;
      diffuseColor.rgb*=mix(.58+b*2.5,.32+2.8*a,lawn);
    `);
  };
  const hills=new T.PlaneGeometry(8200,8200,300,300).rotateX(-Math.PI/2);
  const p=hills.attributes.position;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=-p.getZ(i),d=Math.max(Math.abs(x-mid)-600,Math.abs(y)-552);
    const ridge=86+46*Math.sin(x*.006+y*.003)+32*Math.cos(y*.013)+18*Math.sin(x*.031+y*.021);
    p.setY(i,d<0?-15:elevation(x,y)-19+clamp(d/840,0,1)*ridge);
  }
  hills.computeVertexNormals();maps.aerial_grass_rock.repeat.set(90,90);
  addMesh(scene,hills,mat('#969d7a',{map:maps.aerial_grass_rock}),false);
  redraw(false);raise(1);
  function clearance(x,z){
    let y=-Infinity;
    if(arch.group.visible)for(const f of by('building')){
      if(f.top&&roofTest.isPointInPath(shapes.get(f),x,-z))y=Math.max(y,f.top+2.6);
    }
    return y;
  }
  return {clearance,scene,ground,arch,woods,raise,redraw,highlight};
}
