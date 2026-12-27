'use strict';
let canvas=document.getElementById('scene');const gl=canvas.getContext('webgl2',{antialias:false,alpha:false,powerPreference:'high-performance'});
const TAU=6.28318530718,reduced=matchMedia('(prefers-reduced-motion: reduce)').matches,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),lerp=(a,b,t)=>a+(b-a)*t;
let seed=94497;function rnd(){seed=seed*16807%2147483647;return(seed-1)/2147483646}
const vec=(x=0,y=0,z=0)=>[x,y,z],add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]),mul=(a,s)=>a.map(v=>v*s),mix=(a,b,t)=>a.map((v,i)=>lerp(v,b[i],t)),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],len=a=>Math.hypot(...a),norm=a=>mul(a,1/(len(a)||1));
function rot(p,rx,ry,rz){let[x,y,z]=p,c=Math.cos(rx),s=Math.sin(rx);[y,z]=[y*c-z*s,y*s+z*c];c=Math.cos(ry);s=Math.sin(ry);[x,z]=[x*c+z*s,z*c-x*s];c=Math.cos(rz);s=Math.sin(rz);return[x*c-y*s,x*s+y*c,z]}
const warm=[[.94,.29,.038],[.85,.047,.17],[.70,.065,.29],[1.,.48,.10],[.40,.085,.70],[.14,.20,.70]];
const silk=[.22,.075,.44],silkWarm=[.55,.09,.23];
const meshes=[],links=[],spiders=[],wirePaths=[],webverts=[],maxTravel=15750;
const WORLD_PERIOD=maxTravel,periodicShift=(x,eyeX)=>Math.round((eyeX-x)/WORLD_PERIOD)*WORLD_PERIOD,shiftPoint=(p,d)=>[p[0]+d,p[1],p[2]],wrapPosition=x=>x-WORLD_PERIOD*Math.floor(x/WORLD_PERIOD);
function vertex(out,p,n,c,kind,phase){out.push(...p,...n,...c,kind,phase)}
function tube(out,a,b,ra,rb,col,kind=1,phase=0,steps=6){let axis=norm(sub(b,a));if(len(sub(b,a))<.001)return;let u=norm(cross(axis,Math.abs(axis[1])>.94?[1,0,0]:[0,1,0])),v=cross(axis,u);for(let i=0;i<steps;i++){let angle=i*TAU/steps,next=(i+1)*TAU/steps,n1=add(mul(u,Math.cos(angle)),mul(v,Math.sin(angle))),n2=add(mul(u,Math.cos(next)),mul(v,Math.sin(next))),p1=add(a,mul(n1,ra)),p2=add(a,mul(n2,ra)),p3=add(b,mul(n1,rb)),p4=add(b,mul(n2,rb));vertex(out,p1,n1,col,kind,phase);vertex(out,p2,n2,col,kind,phase);vertex(out,p3,n1,col,kind,phase+.32);vertex(out,p2,n2,col,kind,phase);vertex(out,p4,n2,col,kind,phase+.32);vertex(out,p3,n1,col,kind,phase+.32)}}
function pathTube(out,points,rad,col,phase,kind=1,steps=6){if(out===webverts){const center=points[Math.floor(points.length/2)];if(kind===1)rad*=center[2]>250?1.34:center[2]<-1000?1.13:1.27;else if(kind===8)rad*=1.09;wirePaths.push({points,rad,col,phase,kind,center});}for(let i=1;i<points.length;i++)tube(out,points[i-1],points[i],rad,rad,col,kind,phase+i*.55,steps)}
function sphere(out,center,side,fw,up,r,color,kind=0,mark=false,detail=10){function sample(a,b){let q=[Math.cos(a)*Math.sin(b),Math.sin(a)*Math.sin(b),Math.cos(b)];let p=add(center,add(add(mul(side,q[0]*r[0]),mul(fw,q[1]*r[1])),mul(up,q[2]*r[2])));let n=norm(add(add(mul(side,q[0]/r[0]),mul(fw,q[1]/r[1])),mul(up,q[2]/r[2])));let c=color;if(mark&&q[2]>.15&&Math.abs(q[0])<.23+.14*Math.cos(q[1]*9)&&Math.abs(q[1])<.86)c=[.65,.035,.055];return[p,n,c]}for(let i=0;i<detail;i++)for(let j=0;j<detail*2;j++){let a=j*TAU/(detail*2),b=i*Math.PI/detail,a2=(j+1)*TAU/(detail*2),b2=(i+1)*Math.PI/detail;let pts=[sample(a,b),sample(a2,b),sample(a,b2),sample(a2,b2)];for(let k of [0,1,2,1,3,2])vertex(out,...pts[k],kind,0)}}
function projectionRing(w){return Math.min(w.grid[0].length-1,w.primary?4:(w.center[2]>280?2:w.center[2]<-1200?5:4))}
function createWeb(center,radius,rx,ry,rz,spokes,rings,palette,primary,phase){
 const meshStart=webverts.length/11;let nodes=[],edges=[],angles=Array.from({length:spokes},(_,i)=>i*TAU/spokes+.14*Math.sin(i*2.12+phase)+.065*Math.cos(i*4.1+phase));
 function node(p){const n={p,edges:[]};nodes.push(n);return n}
 let hub=node(center),normal=rot([0,0,1],rx,ry,rz),grid=[];
 for(let i=0;i<spokes;i++){grid[i]=[];for(let j=0;j<rings;j++){
  let f=.055+.945*Math.pow((j+1)/rings,1.26),a=angles[i]+Math.sin(j*.43+i*.72+phase)*.086,r=radius*f*(1+.15*Math.sin(i*2.9+j*.36+phase)+.045*Math.cos(j*1.7+i));
  let z=radius*(.13*Math.sin(i*1.35+j*.41+phase)+.045*Math.cos(j*1.47+i*.72))*f;
  grid[i][j]=node(add(center,rot([Math.cos(a)*r,Math.sin(a)*r,z],rx,ry,rz)))
 }}
 function edge(a,b,pts,thick,col,kind=1){let lengths=[0];for(let i=1;i<pts.length;i++)lengths.push(lengths[i-1]+len(sub(pts[i],pts[i-1])));let e={a,b,pts,lengths,length:lengths.at(-1),normal};a.edges.push(e);b.edges.push(e);edges.push(e);links.push(e);pathTube(webverts,pts,thick,col,phase+rnd()*8,kind,primary?5:3);return e}
 const opening=projectionRing({center,grid,primary});
 for(let i=0;i<spokes;i++)for(let j=0;j<rings;j++){
  let a=j?grid[i][j-1]:hub,b=grid[i][j],c=grid[(i+1)%spokes][j],col=palette[(i+j)%palette.length];
  // Large open cells are bounded by load-bearing radial strands; interior art is not covered by a grid.
  if(j>opening){
   let mid=add(mix(a.p,b.p,.5),mul(normal,Math.sin(i+j*2.7+phase)*radius*.009));
   edge(a,b,[a.p,mid,b.p],(primary?3.0:1.25)*(1+.8*rnd()),col);
  }
  if(j>=opening){
   let m=mix(mix(b.p,c.p,.5),center,.10+.06*Math.sin(i+j+phase)),points=[];
   for(let k=0;k<=3;k++){let t=k/3,u=1-t;points.push(add(add(mul(b.p,u*u),mul(m,2*u*t)),mul(c.p,t*t)))}
   edge(b,c,points,(primary?1.55:.72)*(1+.6*rnd()),palette[(i+j+1)%palette.length]);
   // Smaller irregular spider-silk threads share real junctions with the structural web.
   if(j>opening&&((i+j)%3!==0)){
    let q=grid[(i+1)%spokes][j-1].p;let mid=add(mix(b.p,q,.5),mul(normal,radius*.013*Math.sin(i*j+phase)));
    pathTube(webverts,[b.p,mid,q],primary?.41:.29,i%3===0?silkWarm:silk,phase+j,8,3);
    if(primary&&j===rings-1&&i%2===0){
     let p0=mix(a.p,b.p,.36),p1=mix(grid[(i+1)%spokes][j-1].p,c.p,.5);
     let m0=add(mix(p0,p1,.5),mul(normal,radius*.014));pathTube(webverts,[p0,m0,p1],.44,silkWarm,phase+i,8,3);
    }
   }
  }
 }
 meshes.push({center,radius,grid,nodes,edges,normal,primary,phase,start:meshStart,count:webverts.length/11-meshStart});return meshes.at(-1);
}
const prim=[];
for(let i=0;i<15;i++){
 let center=[i*1050-120,Math.sin(i*2.4)*120,130*Math.sin(i*1.9)],r=615+rnd()*200,rx=.22*Math.sin(i*3.1+.3),ry=.32*Math.cos(i*2.4+.5),rz=rnd()*.65;
 let pal=i%3===1?[warm[1],warm[2],warm[0],warm[1]]:[warm[0],warm[3],warm[1],warm[0]];
 let w=createWeb(center,r,rx,ry,rz,8+Math.floor(rnd()*3),9,pal,true,i*.7);prim.push(w);
 createWeb([center[0]+480,center[1]+310,-680-rnd()*500],400+rnd()*350,.4,.6,rnd(),10,8,[warm[4],warm[5],warm[1]],false,i*1.8);
 createWeb([center[0]+250,center[1]-380,-440-rnd()*290],430+rnd()*250,-.45,-.25,rnd(),11,8,[warm[1],warm[4],warm[5]],false,i*1.3);
 // The closer strands make a luminous foreground structure, not just a planar network.
 if(i%2===0)createWeb([center[0]+470,center[1]-140,440],430+rnd()*170,.49,-.4,.5,9,6,[warm[0],warm[1],warm[3]],false,i*1.4);
 // Near-camera strands skim the upper and lower frame instead of blocking the projections.
 if(i%3===0)createWeb([center[0]+600,i%2===0?365:-370,735],290+rnd()*95,.52,-.47,.35,8,5,[warm[3],warm[0],warm[1]],false,i*2.1);
 if(i%4===1)createWeb([center[0]-220,-390,660],245+rnd()*90,-.55,.46,.72,8,5,[warm[1],warm[4],warm[0]],false,i*2.7);
 // Large, distant reality cells occupy gaps between the brighter foreground portals.
 if(i%2===0)createWeb([center[0]+560,520,-1650-rnd()*230],850+rnd()*140,.32,-.45,.33,12,9,[warm[4],warm[5],warm[2],warm[1]],false,i*3.13);
 if(i%3===1)createWeb([center[0]-410,-530,-1450-rnd()*330],780+rnd()*180,-.36,.46,-.26,11,9,[warm[1],warm[4],warm[5]],false,i*2.3);


}
// Cross-layer cords: every cell has several physical attachments to its neighbours.
const connectorStart=webverts.length/11,connectorMeshes=[];
function joinWebs(a,b,idx,strong){
 const start=webverts.length/11;
 for(let j=0;j<(strong?5:3);j++){
  let p=a.grid[(j*2+idx)%a.grid.length].at(-1).p,q=b.grid[(j*3+idx+2)%b.grid.length].at(-1).p,points=[];
  const span=len(sub(p,q)),sag=clamp(span*.13,22,210)*(j%2?1:-1),depth=clamp(span*.09,10,115);
  for(let k=0;k<=5;k++){let t=k/5,r=mix(p,q,t);r[1]+=Math.sin(t*Math.PI)*sag;r[2]+=Math.sin(t*Math.PI)*depth*(j%2?1:-1);points.push(r)}
  const col=strong?warm[(idx+j)%4]:j===0?warm[2]:silk;
  pathTube(webverts,points,strong?(j===0?4.0:1.8):j===0?1.4:.52,col,idx+j,strong||j===0?1:8,4);
  if(strong&&j<2){
   let fine=points.map((v,k)=>add(v,mul([.4,.8,.2],Math.sin(k/5*Math.PI)*(j?7:4))));
   pathTube(webverts,fine,.65,silkWarm,idx+j,8,3);
  }
  if(j===0){
   const mid=points[2],anchor=a.grid[(idx+3)%a.grid.length].at(-2).p;pathTube(webverts,[anchor,mix(anchor,mid,.5),mid],.52,silkWarm,idx,8,3);
  }
 }
 connectorMeshes.push({center:mix(a.center,b.center,.5),radius:len(sub(a.center,b.center))*.5+Math.max(a.radius,b.radius),start,count:webverts.length/11-start});
}
for(let i=0;i<prim.length-1;i++)joinWebs(prim[i],prim[i+1],i,true);
// The last mesh is physically woven into the next copy of the first mesh.
const wrapFirst={...prim[0],center:shiftPoint(prim[0].center,WORLD_PERIOD),grid:prim[0].grid.map(row=>row.map(n=>({...n,p:shiftPoint(n.p,WORLD_PERIOD)})))};
joinWebs(prim.at(-1),wrapFirst,prim.length-1,true);
for(let i=0;i<meshes.length;i++){
 let a=meshes[i];if(a.primary)continue;
 let near=prim.slice().sort((b,c)=>len(sub(a.center,b.center))-len(sub(a.center,c.center)));
 joinWebs(a,near[0],i,false);
 let other=meshes.filter(b=>b!==a&&!b.primary&&Math.abs(b.center[0]-a.center[0])<1500).sort((b,c)=>len(sub(a.center,b.center))-len(sub(a.center,c.center)))[0];
 if(other&&meshes.indexOf(other)>i)joinWebs(a,other,i+1,false);
 if(i%3===0)joinWebs(a,near[1],i+2,false);
}
// Large outer skeins curve toward the viewer to establish a true spatial scale.
function outerSkein(a,b,i,sign){
 const extreme=(w)=>w.grid.map(g=>g.at(-1).p).sort((u,v)=>sign*(v[1]-u[1]))[0];
 const p=extreme(a),q=extreme(b),start=webverts.length/11,pts=[];
 for(let k=0;k<=12;k++){const t=k/12,arch=Math.sin(t*Math.PI),v=mix(p,q,t);v[1]+=sign*(36+20*Math.sin(i))*arch;v[2]+=arch*(510+75*Math.sin(i*2+sign));pts.push(v)}
 const col=sign>0?warm[3]:warm[1];pathTube(webverts,pts,4.6,col,i*.9+sign,1,7);
 const fiber=pts.map((v,k)=>add(v,[0,sign*Math.sin(k/12*Math.PI)*5,Math.sin(k/12*Math.PI)*4]));pathTube(webverts,fiber,.84,sign>0?silkWarm:silk,i*.9,8,4);
 connectorMeshes.push({center:mix(a.center,b.center,.5),radius:len(sub(a.center,b.center))*.5+Math.max(a.radius,b.radius),start,count:webverts.length/11-start});
}
for(let i=0;i<prim.length;i++){const b=i===prim.length-1?wrapFirst:prim[i+1];outerSkein(prim[i],b,i,1);if(i%2===0)outerSkein(prim[i],b,i,-1)}
const connectorEnd=webverts.length/11;

// Holographic realities use the supplied reference's comic artwork, projected
// as individually animated triangular panes anchored to the actual web nodes.
const projectionArt=new Image(),detailArt=new Image();projectionArt.src='multiverse-art.webp';detailArt.src='canon-reference-detail.webp';
const atlasWidth=1920,atlasHeight=1362, sources=[projectionArt,detailArt];
// Exact vertices of the supplied comic panel wedges; no rectangular cropping or heavy recoloring.
const referencePanels=[
 {image:0,hub:[319,518],rim:[[393,188],[650,343],[631,685],[283,803],[97,650],[39,375]],wedges:[0,1,2,3,4,5]},
 {image:1,hub:[297,246],rim:[[340,13],[503,132],[526,250],[401,433],[132,458],[16,289],[120,81]],wedges:[0,1,3,4,5,6]},
 {image:0,hub:[1221,619],rim:[[1166,488],[1308,529],[1351,642],[1254,724],[1150,720],[1086,622],[1093,552]],wedges:[0,1,2,3,4,5,6]}
];
function sourceTriangle(panel,k){let n=panel.rim.length,i=panel.wedges[k%panel.wedges.length],a=panel.rim[i],b=panel.rim[(i+1)%n];return [panel.hub,a,b].map(p=>mix(p,[panel.hub[0]*.45+(a[0]+b[0])*.275,panel.hub[1]*.45+(a[1]+b[1])*.275],.018))}
function atlasUV(point,im){return [point[0]/atlasWidth,(point[1]+(im?808:0))/atlasHeight]}
const portals=[],portalVerts=[];
function addWorldProjection(w,index,mode=0){
 const ring=projectionRing(w),sides=w.grid.length;
 const points=w.grid.map(g=>g[ring].p);
 const center=w.center,offset=mul(w.normal,-2.1),first=portalVerts.length/9,triangles=[],start=webverts.length/11;
 // Use high-resolution source art in most cells, with alternate full panels for distant realities.
 const panel=referencePanels[index%5===1?1:(w.center[2]<-1200&&index%5===4?2:0)];
 for(let k=0;k<sides;k++){
  const a=points[k],b=points[(k+1)%sides],phase=index*.81+k*.54;
  const src=sourceTriangle(panel,(panel.wedges.length-1-(k%panel.wedges.length)+2)%panel.wedges.length);[src[1],src[2]]=[src[2],src[1]];const uv=src.map(p=>atlasUV(p,panel.image));
  const positions=[center,a,b].map(p=>add(p,offset));
  const local=[[.5,.97],[.03,.03],[.97,.03]];
  positions.forEach((p,j)=>portalVerts.push(...p,...uv[j],...local[j],0,phase));
  triangles.push({positions,src,image:panel.image,phase});
  const rimColor=w.primary?warm[3]:warm[2],ribColor=w.primary?warm[0]:warm[2];
  pathTube(webverts,[a,b],w.primary?2.4:1.55,rimColor,phase,1,5);
  pathTube(webverts,[center,a],w.primary?1.5:1.0,ribColor,phase,1,4);
 }
 portals.push({center,radius:w.radius,first,count:portalVerts.length/9-first,triangles,mode:0,index,theme:index%6,frameStart:start,frameCount:webverts.length/11-start});
}
prim.forEach((w,i)=>addWorldProjection(w,i,0));
meshes.filter(w=>!w.primary&&w.center[2]<600).forEach((w,i)=>{if(w.center[2]>280){if(i%3===0)addWorldProjection(w,15+i,0)}else addWorldProjection(w,31+i,0)});


// Travelling energy traces follow connected physical strands, not screen-space decorative trails.
const energyPaths=wirePaths.filter((w,i)=>w.kind===1&&w.rad>3.6&&len(sub(w.points[0],w.points.at(-1)))>120&&i%5===0).map((w,i)=>{let lengths=[0];for(let j=1;j<w.points.length;j++)lengths.push(lengths[j-1]+len(sub(w.points[j],w.points[j-1])));return {...w,lengths,total:lengths.at(-1),offset:(i*.6180339)%1,speed:65+(i%7)*12}});
function energyAt(w,t,trail=0){let u=((w.offset+(reduced?0:t*w.speed/w.total)-trail)%1+1)%1,d=u*w.total,j=1;while(j<w.lengths.length-1&&w.lengths[j]<d)j++;return mix(w.points[j-1],w.points[j],(d-w.lengths[j-1])/(w.lengths[j]-w.lengths[j-1]||1))}
// The traversable energy bridge is a real continuous surface in world space.
const bridgeY=-270,bridgeBack=238,bridgeFront=496,heroZ=390,bridgeStart=-1800,bridgeEnd=maxTravel+2100;
function quad(out,a,b,c,d,n,col,kind=3,phase=0){for(let v of [a,b,c,a,c,d])vertex(out,v,n,col,kind,phase)}
let heroX=0,heroYaw=.2,heroStride=0,heroClock=0,heroPrevious=null;
function updateHero(dt,t){heroX=travel+(W/H>1.25?105:20);heroStride=0;heroClock+=dt;heroYaw=lerp(heroYaw,.10+(reduced?0:Math.sin(t*.38)*.10),1-Math.exp(-5*Math.max(dt,.015)))}
function heroGeometry(out,t){
 const scale=1.04,body=[heroX,bridgeY,heroZ],right=[Math.cos(heroYaw),0,-Math.sin(heroYaw)],up=[0,1,0],front=[Math.sin(heroYaw),0,Math.cos(heroYaw)];
 const move=reduced?0:heroStride,phase=heroClock,bob=reduced?0:.40*Math.sin(t*2);
 const local=(x,y,z)=>add(body,add(add(mul(right,x*scale),mul(up,y*scale)),mul(front,z*scale)));
 const dark=[.009,.012,.027],navy=[.014,.023,.058],red=[.78,.013,.026],scarlet=[1.,.025,.037],eye=[.94,.96,1.];
 function ell(x,y,z,rx,ry,rz,c,kind=4,detail=9){sphere(out,local(x,y,z),right,up,front,[rx*scale,ry*scale,rz*scale],c,kind,false,detail)}
 function limb(a,b,r1,r2,col=dark){tube(out,local(...a),local(...b),r1*scale,r2*scale,col,4,0,10)}
 function meshTriangle(a,b,c,col,kind=4){let n=front;for(let v of [a,b,c])vertex(out,local(...v),n,col,kind,0)}
 // Low-contrast contact shadow and grounded footprint, without any rails or platform structure.
 for(let j=0;j<28;j++){let a=j*TAU/28,b=(j+1)*TAU/28;for(let v of [[0,.10,0],[Math.cos(a)*25,.10,Math.sin(a)*15],[Math.cos(b)*25,.10,Math.sin(b)*15]])vertex(out,local(...v),up,[.014,.009,.027],7,0)}
 // Fitted black suit, athletic tapered torso, pelvis and separate hooded head.
 const pelvisY=81+bob,waistY=101+bob,chestY=127+bob,shoulderY=141+bob,headY=166+bob;
 ell(0,pelvisY,0,12.6,12.5,8.7,navy,4,10);
 limb([0,pelvisY,0],[0,waistY,0],12.2,10.5,navy);
 ell(0,waistY,0,12,14,8.7,dark,4,10);
 ell(0,chestY,0,19.2,24.2,10.5,navy,4,12);
 ell(0,shoulderY-1,0,19.0,9,9.7,dark,4,10);
 limb([0,146+bob,0],[0,154+bob,0],5.9,6.4,dark);
 ell(0,headY,0,11.9,15.5,10.7,dark,4,13);
 // Scarlet mask seams and large white almond eye lenses on a curved mask.
 for(let sign of [-1,1]){
  let outer=[sign*10.0,headY+4.2,7.3],inner=[sign*1.3,headY-2.0,10.8],upper=[sign*6.7,headY+4.9,10.0],lower=[sign*6.2,headY-4.5,9.6];
  meshTriangle(outer,upper,inner,red);meshTriangle(outer,inner,lower,red);
  let q1=[sign*8.5,headY+3.0,8.3],q2=[sign*6.3,headY+3.7,10.5],q3=[sign*2.1,headY-1.7,11.2],q4=[sign*6.2,headY-3.0,10.2];
  meshTriangle(q1,q2,q3,eye,5);meshTriangle(q1,q3,q4,eye,5);
  const a=[sign*1.8,headY+11.7,6.9],b=[sign*7.8,headY+9.5,8.6],c=[sign*10.9,headY+1.2,5.5];limb(a,b,.44,.44,red);limb(b,c,.44,.38,red);
 }
 // Original red spider-shaped chest motif, built as actual geometric suit detail.
 const motifZ=10.45;ell(0,chestY+1,motifZ,2.2,5.6,.75,scarlet,4,7);
 for(let k of [-1,1]){
  for(let j=0;j<4;j++){let y=chestY+4-j*3.3,dy=[7,3.4,-3,-7.0][j],start=[k*1.5,y,motifZ],mid=[k*(5.5+j*.65),y+dy*.8,9.8],end=[k*(10.0+j*.7),y+dy*.4,7.8];limb(start,mid,.85,.72,scarlet);limb(mid,end,.72,.45,red)}
 }
 // Both arms and legs use complementary stride phases, with grounded feet.
 for(let k of [-1,1]){
  const a=phase+(k===1?Math.PI:0),swing=Math.sin(a)*move,stepLift=Math.max(0,Math.sin(a+.8))*12*move;
  const hip=[k*7.0,pelvisY-3,0],knee=[k*8.1,41+bob*.3,swing*11+stepLift*.18],ankle=[k*8.6,8+stepLift,swing*20];
  limb(hip,knee,7.9,5.4,navy);ell(...knee,5.5,5.6,5.3,dark,4,8);limb(knee,ankle,5.2,3.9,dark);
  ell(k*8.6,4.5+stepLift,swing*20+4,4.7,4.2,8.9,navy,4,8);
  // Red soles, boot detailing and glove cuffs.
  ell(k*8.6,1.1+stepLift,swing*20+4.4,4.8,1.0,8.8,red,4,7);
  const armBob=reduced?0:Math.sin(t*1.8)*1.4;
  let shoulder=[k*18.0,shoulderY-2,0],elbow=[k*(23.8+Math.abs(swing)*1.5),113+bob,-swing*12],wrist=[k*21.2,91+bob+armBob,-swing*20+3];
  ell(...shoulder,6.0,6.9,6.2,red,4,10);limb(shoulder,elbow,6.0,4.1,dark);ell(...elbow,4.1,4.4,4.3,navy,4,7);limb(elbow,wrist,4.1,3.0,navy);
  ell(wrist[0],wrist[1]-4.0,wrist[2],3.5,5.9,3.2,red,4,8);
  limb([k*11.0,shoulderY+5,5],[k*18,shoulderY+3,4.6],2.0,3.0,red);limb([k*18,shoulderY+3,4.6],[k*20,shoulderY-2,5.1],3.0,1.8,scarlet);
  limb([wrist[0],wrist[1]+4,wrist[2]],[wrist[0],wrist[1]-1,wrist[2]],3.1,3.0,red);
 }
}


const realityStyles=[
 {sky:[.024,.045,.16],building:[.04,.055,.12],accent:[.86,.18,.08],density:24,seed:11},
 {sky:[.32,.145,.31],building:[.20,.145,.28],accent:[1.,.29,.62],density:20,seed:22},
 {sky:[.023,.015,.16],building:[.055,.026,.14],accent:[.16,.55,1.],density:32,seed:33},
 {sky:[.29,.115,.065],building:[.18,.085,.035],accent:[1.,.56,.15],density:23,seed:44},
 {sky:[.065,.065,.092],building:[.075,.075,.10],accent:[.50,.53,.68],density:20,seed:55},
 {sky:[.115,.055,.155],building:[.065,.035,.095],accent:[.52,.85,.11],density:27,seed:66}
];
let reality=null,phase='web',transitionTime=0,returnTravel=0,lastView=null,sceneBlend=0;
function enterReality(p){if(phase!=='web'||!p)return;reality=p;phase='enter';transitionTime=0;returnTravel=travel;lastInput=performance.now()}
function exitReality(){if(phase==='inside'){phase='exit';transitionTime=0}}
function polyHit(x,y,points){let sign=0;for(let i=0;i<3;i++){let a=points[i],b=points[(i+1)%3],z=(b[0]-a[0])*(y-a[1])-(b[1]-a[1])*(x-a[0]);if(Math.abs(z)<.0001)continue;if(sign&&Math.sign(z)!==sign)return false;sign=Math.sign(z)}return true}
function hitProjection(x,y){
 if(!lastView||phase!=='web')return null;
 const rect=canvas.getBoundingClientRect(),sx=(x-rect.left)/rect.width*2-1,sy=1-(y-rect.top)/rect.height*2,{eye,angle}=lastView,cy=Math.cos(angle[0]),ss=Math.sin(angle[0]),cp=Math.cos(angle[1]),sp=Math.sin(angle[1]);
 function project(p){let q=sub(p,eye);q=[q[0]*cy+q[2]*ss,q[1],q[2]*cy-q[0]*ss];q=[q[0],q[1]*cp-q[2]*sp,q[2]*cp+q[1]*sp];let z=-q[2];return z<25?null:[q[0]*1.62/(W/H)/z,q[1]*1.62/z,z]}
 let best=null,depth=Infinity;for(let p of portals){const shift=periodicShift(p.center[0],eye[0]),center=shiftPoint(p.center,shift);if(Math.abs(center[0]-eye[0])>p.radius+2000)continue;for(let tri of p.triangles){let pts=tri.positions.map(v=>project(shiftPoint(v,shift)));if(pts.some(v=>!v)||!polyHit(sx,sy,pts))continue;let z=(pts[0][2]+pts[1][2]+pts[2][2])/3;if(z<depth){depth=z;best={...p,center,shift}}}}return best
}
function box(out,x,y,z,w,h,d,col,kind=6,phase=0){
 let a=x-w/2,b=x+w/2,c=z-d/2,e=z+d/2,t=y+h;
 quad(out,[a,y,e],[b,y,e],[b,t,e],[a,t,e],[0,0,1],col,kind,phase);quad(out,[b,y,c],[a,y,c],[a,t,c],[b,t,c],[0,0,-1],col,kind,phase);
 quad(out,[a,y,c],[a,y,e],[a,t,e],[a,t,c],[-1,0,0],col,kind,phase);quad(out,[b,y,e],[b,y,c],[b,t,c],[b,t,e],[1,0,0],col,kind,phase);
 quad(out,[a,t,e],[b,t,e],[b,t,c],[a,t,c],[0,1,0],col,kind,phase);
}
function makeReality(i){
 const st=realityStyles[i],out=[];let seed=st.seed;const rand=()=>((seed=seed*16807%2147483647)-1)/2147483646;
 // Multiple rows of city geometry; each dimension has a distinct silhouette and palette.
 for(let row=0;row<5;row++){let z=-180-row*440;for(let k=0;k<st.density;k++){let x=(k-st.density/2)*126+rand()*55,w=65+rand()*80,d=110+rand()*160,h=135+rand()*(i===2?815:i===3?340:590),base=-550;let shade=.65+rand()*.75,col=st.building.map(v=>v*shade);
 if(i===4){h=280+rand()*400;w=90+rand()*45}
 box(out,x,base,z,w,h,d,col,6,rand()*11);
 if(i===2&&rand()>.35){box(out,x,base+h,z,w*.48,75+rand()*200,d*.65,col.map(v=>v*.8),6,rand()*5);tube(out,[x,base+h+40,z],[x,base+h+175,z],1.2,.4,st.accent,1,rand()*8,5)}
 if(i===4&&rand()>.55){box(out,x,base+h,z,w*.66,45,d*.7,col,6,rand()*8);box(out,x,base+h+45,z,w*.34,32,d*.42,col,6,rand()*8)}
 if(i===3&&rand()>.55){sphere(out,[x,base+h,z],[1,0,0],[0,0,1],[0,1,0],[w*.42,24,d*.37],col,6,false,5)}
 if(i===5&&rand()>.6){tube(out,[x-w*.45,base+h-12,z+d*.5],[x+w*.45,base+h-12,z+d*.5],1.6,1.6,st.accent,1,rand()*8,5)}
 }}
 // The same plain rooftop surface supports the standing Miles figure.
 
 // An illuminated return gate sits beside him: a real geometric opening, no text or button.
 const cx=-320,cy=-62,cz=390,r=102,points=Array.from({length:6},(_,k)=>[cx+r*Math.cos(k*TAU/6+Math.PI/6),cy+r*Math.sin(k*TAU/6+Math.PI/6),cz]);
 for(let k=0;k<6;k++){tube(out,points[k],points[(k+1)%6],4.0,4.0,[1,.12,.035],1,k,8);let a=mix(points[k],[cx,cy,cz],.12),b=mix(points[(k+1)%6],[cx,cy,cz],.12);tube(out,a,b,1.6,1.6,st.accent,1,k*.7,6)}
 return out
}
const realityMeshes=realityStyles.map((_,i)=>makeReality(i));

function spawnSpider(web,i){let e=web.edges[(i*19+7)%web.edges.length];if(!e)return;spiders.push({edge:e,direction:i%2?1:-1,dist:e.length*(.16+rnd()*.65),speed:18+rnd()*25,size:.85+rnd()*.52,phase:rnd()*TAU,web,position:e.pts[0],forward:[1,0,0]})}
for(let i=0;i<prim.length;i++){spawnSpider(prim[i],i);if(i%2===0)spawnSpider(prim[i],i+21)}
meshes.filter(w=>!w.primary&&w.center[2]>-900).forEach((w,i)=>{if(i%4===0)spawnSpider(w,i+42)});
function atEdge(e,d){d=clamp(d,0,e.length);let i=1;while(i<e.lengths.length-1&&e.lengths[i]<d)i++;let f=(d-e.lengths[i-1])/(e.lengths[i]-e.lengths[i-1]||1);return{p:mix(e.pts[i-1],e.pts[i],f),tangent:norm(sub(e.pts[i],e.pts[i-1]))}}
function stepSpiders(dt,t){for(let s of spiders){let e=s.edge;s.dist+=dt*s.speed*s.direction*(.78+.22*Math.sin(t*2+s.phase));if(s.dist>e.length||s.dist<0){let end=s.direction===1?e.b:e.a,opts=end.edges.filter(e2=>e2!==e),next=opts[Math.floor(rnd()*opts.length)]||e;s.edge=next;s.direction=next.a===end?1:-1;s.dist=s.direction===1?0:next.length;e=next}let p=atEdge(e,s.dist);s.position=p.p;let target=mul(p.tangent,s.direction);s.forward=norm(mix(s.forward,target,Math.min(dt*10,1)));if(len(s.forward)<.1)s.forward=target}}
let travel=390,targetTravel=390,pointerX=0,pointerY=0,zoom=0,drag=null,lastInput=0,W=1,H=1,starfield=[],previous=0;
function spiderGeometry(out,s,t){
 let p=s.position,fw=norm(s.forward),up=s.edge.normal;if(dot(up,[0,0,1])<0)up=mul(up,-1);let side=norm(cross(fw,up));up=norm(cross(side,fw));let z=s.size,body=add(p,mul(up,11*z+(reduced?0:Math.sin(t*9+s.phase)*1.1)));
 function local(x,y,h){return add(body,add(add(mul(side,x*z),mul(fw,y*z)),mul(up,h*z)))}
 const shell=[.022,.018,.049],legcol=[.085,.035,.11],joint=[.21,.055,.10];
 sphere(out,local(0,-9,1),side,fw,up,[12*z,16*z,12*z],shell,0,true,10);
 sphere(out,local(0,9,0),side,fw,up,[8*z,10*z,8*z],[.045,.019,.072],0,false,8);
 for(let sideSign of [-1,1])for(let i=0;i<4;i++){
  let phase=t*9+s.phase+i*Math.PI*.87+(sideSign===1?Math.PI:0),stride=reduced?0:Math.sin(phase),lift=reduced?0:Math.max(0,Math.sin(phase+.8))*4.2;
  let along=[18,7,-5,-19][i],spread=[22,29,30,24][i],hip=local(sideSign*6,9-i*4,-1),knee=local(sideSign*spread*.68,along*.6+3+stride*4,4+lift),ankle=local(sideSign*spread*1.18,along+stride*8,-6+lift),tip=local(sideSign*(spread*1.32),along+stride*12,-11+lift);
  tube(out,hip,knee,2.9*z,1.9*z,legcol,0,0,6);sphere(out,knee,side,fw,up,[2.05*z,2.05*z,2.05*z],joint,0,false,4);tube(out,knee,ankle,1.9*z,1.1*z,legcol,0,0,6);tube(out,ankle,tip,1.05*z,.3*z,shell,0,0,5);
  for(let h=1;h<=3;h++){let q=mix(knee,ankle,h/4),hair=add(q,add(mul(up,(1.5+rnd()*.3)*z),mul(side,sideSign*1.7*z)));tube(out,q,hair,.22*z,.05*z,[.20,.08,.12],0,0,3)}
 }
 // Two glinting eyes and smaller secondary eyes reflect the hot thread light.
 for(let a of [-1,1]){sphere(out,local(a*2.8,15,3.1),side,fw,up,[1.6*z,1.9*z,1.5*z],[.63,.075,.095],2,false,5);sphere(out,local(a*5,13,4),side,fw,up,[.8*z,.95*z,.9*z],[.35,.04,.06],2,false,4)}
}
function loopInput(){let last=0;const update=(n)=>{if(phase!=='web'||!Number.isFinite(n))return;targetTravel=n;lastInput=performance.now()};
 canvas.addEventListener('wheel',e=>{e.preventDefault();const d=Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY;update(targetTravel+d*(e.deltaMode===1?30:e.deltaMode===2?innerWidth:1)*.85)},{passive:false});
 canvas.addEventListener('pointerdown',e=>{canvas.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY,at:targetTravel,moved:false};lastInput=performance.now()});
 canvas.addEventListener('pointermove',e=>{pointerX=(e.clientX/innerWidth-.5)*2;pointerY=(e.clientY/innerHeight-.5)*2;if(drag){if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>6)drag.moved=true;if(drag.moved&&phase==='web')update(drag.at-(e.clientX-drag.x)*1.2)}else{canvas.style.cursor=phase==='inside'||hitProjection(e.clientX,e.clientY)?'pointer':'grab'}});
 canvas.addEventListener('pointerup',e=>{if(drag&&!drag.moved){if(phase==='inside')exitReality();else if(phase==='web')enterReality(hitProjection(e.clientX,e.clientY))}drag=null});canvas.addEventListener('pointercancel',()=>drag=null);canvas.addEventListener('pointerleave',()=>{if(!drag){pointerX=0;pointerY=0}});
 window.addEventListener('keydown',e=>{if(e.key==='Escape'){exitReality();return}if(['ArrowRight','ArrowDown','ArrowLeft','ArrowUp','Home','End',' '].includes(e.key)){e.preventDefault();if(e.key==='Home')update(targetTravel-WORLD_PERIOD);else if(e.key==='End')update(targetTravel+WORLD_PERIOD);else update(targetTravel+(['ArrowLeft','ArrowUp'].includes(e.key)?-1:1)*450)}});
 canvas.addEventListener('dblclick',()=>{if(!document.fullscreenElement)canvas.requestFullscreen?.().catch(()=>{});else document.exitFullscreen?.()})
}
loopInput();
function animateCamera(t){let dt=clamp((t-previous)/1000,0,.045);previous=t;if(phase==='web'&&!reduced&&!drag&&t-lastInput>5000)targetTravel+=dt*22;if(phase==='web'){
  travel=lerp(travel,targetTravel,1-Math.exp(-4.6*Math.max(dt,.015)));
  // Rebase every navigation coordinate together; the geometry is periodic and never teleports.
  const offset=travel-wrapPosition(travel);if(Math.abs(offset)>=WORLD_PERIOD*.5){travel-=offset;targetTravel-=offset;if(drag)drag.at-=offset;}
 }transitionTime+=dt;return dt}
function fallback(){
 const c=canvas.getContext('2d');if(!c)return;
 const grain=document.createElement('canvas');grain.width=256;grain.height=256;const gc=grain.getContext('2d'),gdata=gc.createImageData(256,256);
 for(let i=0;i<gdata.data.length;i+=4){let n=rnd(),a=Math.floor(14+32*n);gdata.data[i]=n>.48?211:10;gdata.data[i+1]=n>.48?130:8;gdata.data[i+2]=n>.48?240:33;gdata.data[i+3]=a}gc.putImageData(gdata,0,0);
 const floaters=Array.from({length:170},(_,i)=>({x:rnd(),y:rnd(),z:rnd(),phase:rnd()*TAU,s:.55+rnd()*3.0+(i%11===0?3:0),hue:i%3}));
 function size(){W=canvas.clientWidth;H=canvas.clientHeight;canvas.width=W;canvas.height=H}
 new ResizeObserver(size).observe(canvas);size();
 function draw(t){
  const dt=animateCamera(t);stepSpiders(dt,t/1000);if(phase==='enter'&&transitionTime>.45){phase='inside';transitionTime=0}if(phase==='exit'&&transitionTime>.35){phase='web';transitionTime=0;travel=targetTravel=returnTravel;reality=null}const eye=[travel+pointerX*85+(reduced?0:Math.sin(t*.00027)*32),-pointerY*54+(reduced?0:Math.sin(t*.00037)*27),1280+(reduced?0:Math.sin(t*.00022)*44)];lastView={eye,angle:[0,0]};
  const f=H*.81;function project(p,shift=0){let z=eye[2]-p[2];if(z<60)return null;return [W/2+(p[0]+shift-eye[0])*f/z,H/2-(p[1]-eye[1])*f/z,f/z]}
  let bg=c.createRadialGradient(W*.5,H*.5,0,W*.5,H*.5,Math.max(W,H)*.85);bg.addColorStop(0,'#41195e');bg.addColorStop(.38,'#26164d');bg.addColorStop(.75,'#131b40');bg.addColorStop(1,'#050719');c.fillStyle=bg;c.fillRect(0,0,W,H);
  const t0=t*.00015;
  for(let i=0;i<5;i++){let x=W*(.15+i*.23+.10*Math.sin(t0+i*1.6+travel/WORLD_PERIOD*TAU*2)),y=H*(.25+.45*(.5+.5*Math.cos(t0*.5+i*2.4))),r=Math.max(W,H)*(.32+.07*(i%3)),g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,['#ac206b50','#6638c25e','#0d58b852','#d4233f28','#9a1cb24f'][i]);g.addColorStop(.47,['#7c145c32','#3928a12d','#102f8124','#9b173b12','#64188b24'][i]);g.addColorStop(1,'#00000000');c.fillStyle=g;c.fillRect(0,0,W,H)}
  c.save();c.globalAlpha=.33;c.fillStyle=c.createPattern(grain,'repeat');c.fillRect(0,0,W,H);c.restore();
  if(phase==='inside'||phase==='exit'){
   let st=realityStyles[reality.theme],col=st.sky.map(v=>Math.round(v*255)),g=c.createLinearGradient(0,0,0,H);g.addColorStop(0,'rgb('+col.join(',')+')');g.addColorStop(1,'#160d29');c.fillStyle=g;c.fillRect(0,0,W,H);
   for(let row=0;row<4;row++)for(let j=0;j<23;j++){let unit=W/19,x=j*unit-row*unit*.4,w=unit*(.7+.15*Math.sin(j*8+row)),h=H*(.13+.35*(.5+.5*Math.sin(j*4.2+row*3.5+reality.theme))),base=H*(.65+row*.075);c.fillStyle='rgb('+st.building.map(v=>Math.round(v*255*(.65+row*.25))).join(',')+')';c.fillRect(x,base-h,w,h);c.fillStyle='rgba(255,183,100,.5)';for(let yy=base-h+12;yy<base-5;yy+=17)for(let xx=x+8;xx<x+w-4;xx+=14)if(Math.sin(xx*1.7+yy*.67+row)>0.03)c.fillRect(xx,yy,5,7)}
   c.beginPath();for(let i=0;i<6;i++){let a=i*TAU/6+Math.PI/6,x=W*.22+H*.095*Math.cos(a),y=H*.58+H*.095*Math.sin(a);i?c.lineTo(x,y):c.moveTo(x,y)}c.closePath();c.lineWidth=5;c.strokeStyle='#ff6730';c.stroke();
  }else{
   function drawPanel(portal,shift){for(let tri of portal.triangles){let pts=tri.positions.map(p=>project(p,shift));if(pts.some(p=>!p))continue;let xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]),x=Math.min(...xs),y=Math.min(...ys),ww=Math.max(...xs)-x,hh=Math.max(...ys)-y;if(ww<1||hh<1||x+ww<0||x>W)continue;c.save();c.beginPath();pts.forEach((p,i)=>i?c.lineTo(p[0],p[1]):c.moveTo(p[0],p[1]));c.closePath();c.clip();const im=sources[tri.image];if(im.complete&&im.naturalWidth){let [a,b,d]=tri.src,[A,B,D]=pts,ux=b[0]-a[0],uy=b[1]-a[1],vx=d[0]-a[0],vy=d[1]-a[1],det=ux*vy-uy*vx;if(Math.abs(det)>.001){let m=( (B[0]-A[0])*vy-(D[0]-A[0])*uy)/det,n=((D[0]-A[0])*ux-(B[0]-A[0])*vx)/det,o=((B[1]-A[1])*vy-(D[1]-A[1])*uy)/det,q=((D[1]-A[1])*ux-(B[1]-A[1])*vx)/det;c.transform(m,o,n,q,A[0]-m*a[0]-n*a[1],A[1]-o*a[0]-q*a[1]);c.drawImage(im,0,0)}}else{c.fillStyle='#4c193d';c.fillRect(x,y,ww,hh)}c.restore();c.beginPath();pts.forEach((p,i)=>i?c.lineTo(p[0],p[1]):c.moveTo(p[0],p[1]));c.closePath();const rim=c.createLinearGradient(pts[0][0],pts[0][1],pts[1][0]+.01,pts[1][1]+.01);const far=clamp((eye[2]-portal.center[2]-900)/2500,0,1);c.save();c.globalAlpha=1-far*.33;rim.addColorStop(0,'#ff638a');rim.addColorStop(.40,'#ffab4f');rim.addColorStop(.74,'#ffc779');rim.addColorStop(1,'#f6449a');c.strokeStyle='rgba(255,63,106,.11)';c.lineWidth=11;c.stroke();c.strokeStyle='rgba(255,120,48,.20)';c.lineWidth=6;c.stroke();c.strokeStyle=rim;c.lineWidth=2.45-far*.8;c.stroke();c.strokeStyle='rgba(255,237,173,.72)';c.lineWidth=.78;c.stroke();c.restore()}}
   function drawWire(e,shift){let pp=e.points.map(p=>project(p,shift));if(pp.some(p=>!p)||pp.every(p=>p[0]<-80)||pp.every(p=>p[0]>W+80)||pp.every(p=>p[1]<-80)||pp.every(p=>p[1]>H+80))return;
    const sc=pp[0][2],width=Math.max(e.kind===8?.22:.48,e.rad*1.8*sc),a0=pp[0],a1=pp.at(-1),depth=clamp((eye[2]-e.center[2]-850)/2600,0,1);c.save();c.globalAlpha=1-depth*.28;
    const rgb=e.col.map(v=>Math.round(Math.min(1,v*1.18)*255)),dim=e.col.map(v=>Math.round(v*.62*255));const tint=e.col[2]>e.col[0]?['#a666f7','#4b6cfb']:['#ff7543','#ed327c'];
    c.beginPath();pp.forEach((p,i)=>i?c.lineTo(p[0],p[1]):c.moveTo(p[0],p[1]));c.lineCap='round';c.lineJoin='round';
    if(e.kind===1&&width>1.1){c.strokeStyle='rgba('+rgb.join(',')+',.09)';c.lineWidth=width+8.2;c.stroke()}c.strokeStyle='rgba('+rgb.join(',')+','+(e.kind===1?.26:.08)+')';c.lineWidth=width+(e.kind===1?4.5:1.0);c.stroke();
    let g=c.createLinearGradient(a0[0],a0[1],a1[0]+.01,a1[1]+.01),band=.5+.5*Math.sin(t*.0011+e.phase+e.center[0]*.009);g.addColorStop(0,'rgba('+dim.join(',')+',.80)');g.addColorStop(.22,tint[0]);g.addColorStop(.49,'rgba('+rgb.join(',')+',1)');g.addColorStop(.80,tint[1]);g.addColorStop(1,'rgba('+dim.join(',')+',.92)');c.strokeStyle=g;c.lineWidth=width;c.stroke();
    if(e.kind===1&&width>1.75){c.strokeStyle='rgba(255,185,116,'+(.34+band*.31)+')';c.lineWidth=Math.max(.45,width*.24);c.stroke();if(width>2.4){c.setLineDash([Math.max(1,width*.7),Math.max(3,width*1.7)]);c.lineDashOffset=-t*.012-e.phase*4;c.strokeStyle='rgba(255,235,175,.34)';c.lineWidth=.65;c.stroke();c.setLineDash([])}if(width>3&&band>.90){c.fillStyle='rgba(255,180,112,.7)';let j=Math.floor(band*(pp.length-1));c.beginPath();c.arc(pp[j][0],pp[j][1],width*.25,0,TAU);c.fill()}}c.restore();
   }
   const layers=[];
   for(const e of wirePaths){const shift=periodicShift(e.center[0],eye[0]);if(Math.abs(e.center[0]+shift-eye[0])<2450)layers.push({e,shift,z:e.center[2]})}
   for(const portal of portals){const shift=periodicShift(portal.center[0],eye[0]);if(Math.abs(portal.center[0]+shift-eye[0])<portal.radius+2100)layers.push({portal,shift,z:portal.center[2]})}
   layers.sort((a,b)=>a.z-b.z);for(const layer of layers){if(layer.e)drawWire(layer.e,layer.shift);else drawPanel(layer.portal,layer.shift)}
   for(const w of energyPaths){const shift=periodicShift(w.center[0],eye[0]);if(Math.abs(w.center[0]+shift-eye[0])>1900)continue;const q=project(energyAt(w,t/1000),shift);if(!q||q[0]<-30||q[0]>W+30||q[1]<-30||q[1]>H+30)continue;
    const r=Math.max(1.2,w.rad*q[2]*.7),glow=c.createRadialGradient(q[0],q[1],0,q[0],q[1],r*4);glow.addColorStop(0,'rgba(255,246,208,.93)');glow.addColorStop(.24,'rgba(255,165,75,.70)');glow.addColorStop(1,'rgba(255,68,111,0)');c.fillStyle=glow;c.fillRect(q[0]-r*4,q[1]-r*4,r*8,r*8);
   }
   // Shiny drifting bits of reflective material, varying in depth and orientation.
   for(let sh of floaters){let vel=reduced?0:t*.00004*(.35+sh.z),x=((sh.x+vel*.24-travel/WORLD_PERIOD*(1+Math.floor(sh.z*3)))%1+1)%1*W,y=((sh.y+vel*.12)%1)*H+Math.sin(t*.001+sh.phase)*9,r=sh.s*(.5+sh.z),a=sh.phase+t*.00045;let shimmer=.45+.55*Math.abs(Math.sin(a*2));
    c.save();c.translate(x,y);c.rotate(a);c.globalAlpha=shimmer*(.32+sh.z*.43);const glow=['#ffae59','#f549aa','#927bff'][sh.hue];c.shadowColor=glow;c.shadowBlur=4+sh.z*5;c.fillStyle=glow;c.beginPath();c.moveTo(-r,0);c.lineTo(0,-r*.45);c.lineTo(r,0);c.lineTo(0,r*.45);c.closePath();c.fill();c.shadowBlur=0;c.fillStyle='#fff0ce';c.fillRect(-r*.45,-.28,r*.85,.55);c.restore()
   }
   for(const sp of spiders){const shift=periodicShift(sp.position[0],eye[0]);if(Math.abs(sp.position[0]+shift-eye[0])>1450)continue;let pp=project(sp.position,shift);if(!pp||pp[0]<-30||pp[0]>W+30||pp[1]<-30||pp[1]>H+30)continue;let fw=project(add(sp.position,mul(sp.forward,15)),shift);if(!fw)continue;const size=Math.max(2.8,pp[2]*sp.size*15),a=Math.atan2(fw[1]-pp[1],fw[0]-pp[0])+Math.PI/2;
    c.save();c.translate(pp[0],pp[1]);c.rotate(a);c.scale(size/10,size/10);c.lineCap='round';c.lineJoin='round';
    for(let side of [-1,1])for(let j=0;j<4;j++){let stride=reduced?0:Math.sin(t*.009+j*1.6+sp.phase+(side>0?Math.PI:0));c.beginPath();c.moveTo(side*3,4-j*4);c.lineTo(side*(9+j%2*2),2-j*5+stride*3);c.lineTo(side*(14+j%2*3),4-j*6+stride*5);c.lineTo(side*(16+j%2*2),7-j*6+stride*6);c.strokeStyle='#1e112c';c.lineWidth=2.8;c.stroke();c.strokeStyle='#9d4261';c.lineWidth=.65;c.stroke()}
    let body=c.createRadialGradient(-2,1,0,0,3,9);body.addColorStop(0,'#6e344b');body.addColorStop(.36,'#28152e');body.addColorStop(1,'#080c19');c.fillStyle=body;c.beginPath();c.ellipse(0,4,6.2,8.3,0,0,TAU);c.fill();c.beginPath();c.ellipse(0,-5,4.4,5.1,0,0,TAU);c.fill();c.strokeStyle='#a54c65';c.lineWidth=.7;c.beginPath();c.ellipse(0,4,6.2,8.3,0,0,TAU);c.stroke();c.fillStyle='#ff5d48';c.fillRect(-2.2,-8,1.2,1.2);c.fillRect(1,-8,1.2,1.2);c.restore()
   }
  }
  requestAnimationFrame(draw)
 }requestAnimationFrame(draw)
}
if(!gl){fallback()}else{
try{
 const vert=`#version 300 es
 precision highp float;
 layout(location=0)in vec3 aPos;layout(location=1)in vec3 aNormal;layout(location=2)in vec3 aColor;layout(location=3)in float aKind;layout(location=4)in float aPhase;
 uniform vec3 uEye;uniform vec2 uAngle;uniform float uAspect,uTime;out vec3 vNormal,vColor,vPos;out float vKind,vPhase,vDepth;
 void main(){vec3 p=aPos;if((aKind>0.5&&aKind<1.5)||aKind>7.5){p.z+=sin(uTime*.58+aPos.x*.006+aPos.y*.008)*.85;p.y+=sin(uTime*.52+aPos.z*.012+aPos.x*.004)*.35;}vec3 q=p-uEye;float cy=cos(uAngle.x),sy=sin(uAngle.x),cp=cos(uAngle.y),sp=sin(uAngle.y);q=vec3(q.x*cy+q.z*sy,q.y,q.z*cy-q.x*sy);q=vec3(q.x,q.y*cp-q.z*sp,q.z*cp+q.y*sp);float z=-q.z;float f=1.62;gl_Position=vec4(q.x*f/uAspect,q.y*f,1.002*z-30.,z);vNormal=aNormal;vColor=aColor;vKind=aKind;vPhase=aPhase;vDepth=z;vPos=p;}`;
 const frag=`#version 300 es
 precision highp float;in vec3 vNormal,vColor,vPos;in float vKind,vPhase,vDepth;uniform vec3 uEye;uniform float uTime;out vec4 outColor;
 void main(){vec3 n=normalize(vNormal),view=normalize(uEye-vPos),light=normalize(vec3(-.45,.7,.9));float nl=max(dot(n,light),0.),rim=pow(1.-abs(dot(n,view)),2.0),spec=pow(max(dot(n,normalize(light+view)),0.),24.);vec3 col;
 if(vKind>7.5){float fiber=.72+.28*sin(vPos.x*.31+vPos.y*.38+vPos.z*.21);col=vColor*(.70+.45*nl+fiber*.17)+vColor*rim*.32+vec3(.18,.07,.20)*spec*.35;}
 else if(vKind>.5&&vKind<1.5){float surge=pow(max(0.,sin(vPhase+uTime*.65+vPos.x*.006)),17.);float fiber=.74+.26*sin(vPos.x*.65+vPos.y*.78+vPos.z*.46);float hue=.5+.5*sin(vPos.x*.003+vPos.y*.005+vPos.z*.004);vec3 gradient=mix(vec3(1.0,.19,.035),vec3(.83,.045,.45),hue);vec3 core=mix(vColor,gradient,.35);float grain=.9+.10*sin(vPos.x*3.7+vPos.y*4.1+vPos.z*2.6);col=core*(.88+.65*nl+.26*fiber)*grain+core*rim*.25+vec3(.95,.43,.10)*spec*.45+core*surge*.30;}else if(vKind>2.5&&vKind<3.5){float proximity=exp(-abs(vPos.z-390.)*.0022);col=vColor*(.70+nl*.32)+vec3(.06,.022,.065)*proximity;col+=vec3(.16,.045,.070)*pow(max(0.,dot(n,normalize(light+view))),65.)*.13;}else if(vKind>6.5&&vKind<7.5){col=vColor;}else if(vKind>5.5&&vKind<6.5){vec2 uv=vec2(abs(n.z)>.5?vPos.x:vPos.z,vPos.y);vec2 tile=floor(uv/vec2(32.,36.));vec2 q=fract(uv/vec2(32.,36.));float window=step(.23,q.x)*step(q.x,.74)*step(.20,q.y)*step(q.y,.70)*step(.45,fract(sin(dot(tile,vec2(19.27,83.3))+vPhase)*43758.5));float blink=.75+.25*sin(uTime*.65+tile.x*.5+vPhase);col=vColor*(.5+nl*.55)+window*blink*mix(vec3(.95,.50,.16),vec3(.16,.50,1.),step(.55,fract(tile.x*.71+vPhase)))*.58;if(abs(n.y)>.5)col=vColor*(.9+nl*.3);}else if(vKind>3.5){vec3 cool=vec3(.08,.13,.42),hot=vec3(.92,.06,.095);col=vColor*(.92+1.07*nl)+cool*(.10+max(-n.x,0.)*.28)+hot*rim*.32+vec3(.85,.55,.36)*spec*.16;if(vKind>4.5)col=vColor*.83;}else{vec3 red=vec3(.75,.025,.12),blue=vec3(.13,.15,.72);col=vColor*(.52+.9*nl)+red*(rim*.33+max(0.,n.x)*.09)+blue*max(-n.y,0.)*.13+vec3(1.,.42,.17)*spec*.88;if(vKind>1.5)col+=vColor*.55;}
 float farLayer=smoothstep(1150.,3500.,vDepth);
 if(vKind>.5&&vKind<1.5){col=mix(col,col*vec3(.72,.72,1.34)+vec3(.026,.009,.06),farLayer*.68);col*=1.-farLayer*.17;}
 if(vKind>7.5){col=mix(col,col*vec3(.83,.85,1.35),farLayer*.55);}
 float fog=exp(-max(vDepth-750.,0.)*.00013);col=mix(vec3(.023,.021,.108),col,fog);outColor=vec4(col,1.);}`;
 const screenVert=`#version 300 es
 precision highp float;out vec2 vUV;void main(){vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));vUV=p;gl_Position=vec4(p*2.-1.,0.,1.);}`;
 const bgFrag=`#version 300 es
 precision highp float;in vec2 vUV;uniform float uTime,uTravel,uAspect;uniform int uReality;uniform vec3 uAtmos;out vec4 outColor;
 float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
 float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*noise(p);p=p*2.06+vec2(7.4,3.1);a*=.52;}return v;}
 void main(){vec2 uv=vUV;vec2 p=(uv-.5)*vec2(uAspect,1.);float lap=uTravel/15750.*6.2831853;vec2 q=p*2.5+vec2(cos(lap)*.9,sin(lap)*.7+uTime*.015);float neb=fbm(q+vec2(fbm(q+2.),fbm(q-5.))*1.5);float neb2=fbm(q*1.4+4.8);vec3 base=mix(vec3(.012,.013,.085),vec3(.078,.012,.145),uv.y);float veil=smoothstep(.27,.83,neb);base+=vec3(.105,.018,.29)*veil;float crimson=smoothstep(.45,.86,neb2);base+=vec3(.24,.021,.13)*crimson;float blue=smoothstep(.23,.82,fbm(q*1.25-9.));base+=vec3(.008,.035,.15)*blue;float fine=fbm(q*3.5+vec2(neb*2.));base+=vec3(.04,.008,.105)*smoothstep(.53,.76,fine);vec2 grid=floor((uv+vec2(sin(lap)*.10,0.))*vec2(310.,185.));float star=step(.996,hash(grid));vec2 cell=fract((uv+vec2(sin(lap)*.10,0.))*vec2(310.,185.))-.5;star*=exp(-dot(cell,cell)*15.)*(.4+.6*sin(uTime*1.3+hash(grid)*32.)*.5+.3);base+=star*vec3(.36,.22,.62);float dust=noise(uv*vec2(600.,450.)+uTime*.1);base+=dust*.018;if(uReality==1){base=mix(uAtmos*.55,uAtmos*1.65,smoothstep(0.,1.,uv.y))+vec3(.08,.035,.10)*neb;float moon=1.-smoothstep(.12,.13,length(p-vec2(.45,.22)));base+=moon*vec3(.55,.42,.32);base+=star*vec3(.26,.24,.32);}outColor=vec4(base,1.);}`;
 const blurFrag=`#version 300 es
 precision highp float;in vec2 vUV;uniform sampler2D uTex;uniform vec2 uStep;uniform bool uExtract;out vec4 outColor;
 vec3 readCol(vec2 uv){vec3 c=texture(uTex,uv).rgb;if(uExtract){float v=max(max(c.r,c.g),c.b);c*=smoothstep(.49,.95,v);}return c;}
 void main(){vec3 s=readCol(vUV)*.227027;s+=(readCol(vUV+uStep*1.384615)+readCol(vUV-uStep*1.384615))*.316216;s+=(readCol(vUV+uStep*3.230769)+readCol(vUV-uStep*3.230769))*.07027;outColor=vec4(s,1.);}`;
 const finalFrag=`#version 300 es
 precision highp float;in vec2 vUV;uniform sampler2D uTex,uBloom;uniform float uTime,uFade;out vec4 outColor;float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
 void main(){vec2 uv=vUV;vec2 edge=uv-.5;float r=length(edge);vec2 shift=edge*pow(r,1.4)*.0003;vec3 c=vec3(texture(uTex,uv+shift).r,texture(uTex,uv).g,texture(uTex,uv-shift).b);vec3 bloom=texture(uBloom,uv).rgb;c+=bloom*.53;float lum=dot(c,vec3(.2126,.7152,.0722));vec3 shadows=vec3(.013,.007,.055)*(1.-smoothstep(.04,.32,lum));vec3 highlights=vec3(.012,.006,.003)*smoothstep(.40,.98,lum);c=c*vec3(.99,.99,1.015)+shadows+highlights;c=mix(vec3(lum),c,1.09);c=c/(1.+max(c-vec3(.8),vec3(0.))*.24);float vig=1.-.17*pow(length(edge*1.43),1.8);c*=vig;c+=vec3(.008,.006,.01)*(hash(gl_FragCoord.xy+floor(uTime*22.))-.5);c=pow(max(c,0.),vec3(.98,.99,1.0));outColor=vec4(mix(c,vec3(.055,.012,.094),uFade),1.);}`;

 const portalVert=`#version 300 es
 precision highp float;layout(location=0)in vec3 aPos;layout(location=1)in vec2 aUV;layout(location=2)in vec2 aLocal;layout(location=3)in float aMode;layout(location=4)in float aPhase;
 uniform vec3 uEye;uniform vec2 uAngle;uniform float uAspect,uTime;out vec2 vUV,vLocal;out float vMode,vPhase,vDepth;out vec3 vPos;
 void main(){vec3 p=aPos;p.z+=sin(uTime*.58+p.x*.006+p.y*.008)*.85;vec3 q=p-uEye;float cy=cos(uAngle.x),sy=sin(uAngle.x),cp=cos(uAngle.y),sp=sin(uAngle.y);q=vec3(q.x*cy+q.z*sy,q.y,q.z*cy-q.x*sy);q=vec3(q.x,q.y*cp-q.z*sp,q.z*cp+q.y*sp);float z=-q.z;gl_Position=vec4(q.x*1.62/uAspect,q.y*1.62,1.002*z-30.,z);vUV=aUV;vLocal=aLocal;vMode=aMode;vPhase=aPhase;vDepth=z;vPos=p;}`;
 const portalFrag=`#version 300 es
 precision highp float;in vec2 vUV,vLocal;in float vMode,vPhase,vDepth;in vec3 vPos;uniform sampler2D uArt;uniform float uTime;uniform bool uHasArt;out vec4 outColor;
 float hash(vec2 p){return fract(sin(dot(p,vec2(83.17,127.1)))*43758.5453);}
 void main(){
 vec3 image=texture(uArt,vUV).rgb;
 float l=dot(image,vec3(.299,.587,.114));
 vec3 col=mix(vec3(l),image,1.10);
 col=clamp((col-.30)*1.18+.30,0.,1.);
 float exposure=smoothstep(850.,2600.,vDepth);
 col=col*(1.08+exposure*.13)+vec3(.012,.007,.018);
 float scan=.986+.014*sin(vLocal.y*920.+uTime*3.);
 col*=scan;
 float fog=exp(-max(vDepth-900.,0.)*.000023);
 col=mix(vec3(.065,.025,.13),col,fog);
 if(!uHasArt)col=vec3(.13,.026,.17);
 outColor=vec4(col,1.);
 }`;
 const particleVert=`#version 300 es
 precision highp float;layout(location=0)in vec3 aPos;layout(location=1)in float aSeed;uniform vec3 uEye;uniform vec2 uAngle;uniform float uAspect,uTime;out float vAlpha,vSeed;
 void main(){vec3 p=aPos+vec3(sin(uTime*.34+aSeed*5.)*23.,cos(uTime*.27+aSeed*8.)*32.,sin(uTime*.21+aSeed*11.)*12.);vec3 q=p-uEye;float cy=cos(uAngle.x),sy=sin(uAngle.x),cp=cos(uAngle.y),sp=sin(uAngle.y);q=vec3(q.x*cy+q.z*sy,q.y,q.z*cy-q.x*sy);q=vec3(q.x,q.y*cp-q.z*sp,q.z*cp+q.y*sp);float z=-q.z;gl_Position=vec4(q.x*1.62/uAspect,q.y*1.62,1.002*z-30.,z);gl_PointSize=clamp(1.+(aSeed*.8+.3)*3500./max(100.,z),1.,10.);vAlpha=exp(-max(z-300.,0.)*.0005)*(.4+.5*sin(uTime*.7+aSeed*20.)*.5);vSeed=aSeed;}`;
 const particleFrag=`#version 300 es
 precision highp float;in float vAlpha,vSeed;out vec4 outColor;void main(){float d=length(gl_PointCoord-.5);float a=exp(-d*d*18.)*vAlpha;vec2 p=gl_PointCoord-.5;float angle=vSeed*6.28; p=mat2(cos(angle),-sin(angle),sin(angle),cos(angle))*p;float shape=1.-smoothstep(.23,.42,abs(p.x)+abs(p.y)*1.50);vec3 c=mix(vec3(.78,.16,.55),vec3(1.,.66,.25),step(.42,vSeed));c=mix(c,vec3(1.,.90,.72),shape*.75);outColor=vec4(c,max(a*.40,shape*vAlpha*.87));}`;
 function program(v,f){function compile(src,type){let s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s}let p=gl.createProgram();gl.attachShader(p,compile(v,gl.VERTEX_SHADER));gl.attachShader(p,compile(f,gl.FRAGMENT_SHADER));gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));return p}
 const object=program(vert,frag),background=program(screenVert,bgFrag),blur=program(screenVert,blurFrag),combine=program(screenVert,finalFrag),particle=program(particleVert,particleFrag),projection=program(portalVert,portalFrag);
 const vao=gl.createVertexArray(),webBuffer=gl.createBuffer(),spiderBuffer=gl.createBuffer(),particleBuffer=gl.createBuffer(),particleVao=gl.createVertexArray(),empty=gl.createVertexArray(),portalVao=gl.createVertexArray(),portalBuffer=gl.createBuffer();
 gl.bindBuffer(gl.ARRAY_BUFFER,webBuffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(webverts),gl.STATIC_DRAW);const webCount=webverts.length/11;webverts.length=0;const cityBuffers=realityMeshes.map(arr=>{let b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(arr),gl.STATIC_DRAW);return {b,count:arr.length/11}});
 function geometry(buffer){gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);for(let [i,n,o] of [[0,3,0],[1,3,3],[2,3,6],[3,1,9],[4,1,10]]){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,gl.FLOAT,false,44,o*4)}}
 const dust=[];for(let i=0;i<1900;i++)dust.push(rnd()*16500-850,(rnd()-.5)*1900,(rnd()-.6)*2000,rnd());gl.bindVertexArray(particleVao);gl.bindBuffer(gl.ARRAY_BUFFER,particleBuffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(dust),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,16,0);gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,1,gl.FLOAT,false,16,12);

 gl.bindVertexArray(portalVao);gl.bindBuffer(gl.ARRAY_BUFFER,portalBuffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(portalVerts),gl.STATIC_DRAW);
 for(let [i,n,o] of [[0,3,0],[1,2,3],[2,2,5],[3,1,7],[4,1,8]]){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,gl.FLOAT,false,36,o*4)}
 const artTexture=gl.createTexture();let hasArt=false;gl.bindTexture(gl.TEXTURE_2D,artTexture);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([191,44,80,255]));gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
 function uploadArt(){if(!projectionArt.naturalWidth||!detailArt.naturalWidth)return;const atlas=document.createElement('canvas');atlas.width=atlasWidth;atlas.height=atlasHeight;let c=atlas.getContext('2d');c.drawImage(projectionArt,0,0,1920,808);c.drawImage(detailArt,0,808,554,554);gl.bindTexture(gl.TEXTURE_2D,artTexture);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,atlas);hasArt=true}
 projectionArt.addEventListener('load',uploadArt);detailArt.addEventListener('load',uploadArt);if(projectionArt.complete&&detailArt.complete)uploadArt();
 let mainTex,mainFbo,bloom1,bloom2,depth;
 function target(w,h,withDepth){let tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);let fb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);let rb=null;if(withDepth){rb=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,rb);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,w,h);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,rb)}if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Framebuffer unavailable');return{tex,fb,rb,w,h}}
 function release(a){if(!a)return;gl.deleteTexture(a.tex);gl.deleteFramebuffer(a.fb);if(a.rb)gl.deleteRenderbuffer(a.rb)}
 function resize(){let r=Math.min(devicePixelRatio||1,1.5);W=Math.max(2,Math.round(canvas.clientWidth*r));H=Math.max(2,Math.round(canvas.clientHeight*r));canvas.width=W;canvas.height=H;release(mainFbo);release(bloom1);release(bloom2);mainFbo=target(W,H,true);bloom1=target(Math.max(2,W>>2),Math.max(2,H>>2),false);bloom2=target(bloom1.w,bloom1.h,false)}
 new ResizeObserver(resize).observe(canvas);resize();gl.disable(gl.CULL_FACE);gl.clearColor(0,0,0,1);
 const uniforms=new Map();function loc(p,n){let k=n+'_'+[object,background,blur,combine,particle,projection].indexOf(p);if(!uniforms.has(k))uniforms.set(k,gl.getUniformLocation(p,n));return uniforms.get(k)}
 function uf(p,n,x){gl.uniform1f(loc(p,n),x)}function ui(p,n,x){gl.uniform1i(loc(p,n),x)}function u2(p,n,x,y){gl.uniform2f(loc(p,n),x,y)}function u3(p,n,a){gl.uniform3f(loc(p,n),...a)}
 function bindTarget(a){gl.bindFramebuffer(gl.FRAMEBUFFER,a?a.fb:null);gl.viewport(0,0,a?a.w:W,a?a.h:H)}
 function fullscreen(p){gl.useProgram(p);gl.bindVertexArray(empty);gl.drawArrays(gl.TRIANGLES,0,3)}
 function tex(p,name,t,i){gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,t);ui(p,name,i)}
 function common(p,eye,angle,t){gl.useProgram(p);u3(p,'uEye',eye);u2(p,'uAngle',...angle);uf(p,'uTime',t);uf(p,'uAspect',W/H)}
 function render(timestamp){
  const dt=animateCamera(timestamp);stepSpiders(dt,timestamp/1000);let t=reduced?0:timestamp/1000,eye=[travel+pointerX*105+Math.sin(t*.16)*24,Math.sin(t*.23)*38-pointerY*64,1280+Math.sin(t*.16)*56],angle=[pointerX*.058,-pointerY*.047],fade=0;
  if(phase==='enter'){let q=clamp(transitionTime/1.2,0,1),ease=q*q*(3-2*q);eye=mix(eye,[reality.center[0],reality.center[1],reality.center[2]+220],ease);angle=mix(angle,[0,0],ease);fade=clamp((q-.62)/.38,0,1);if(q>=1){phase='inside';transitionTime=0;fade=1}}
  if(phase==='exit'&&transitionTime>=.5){phase='return';transitionTime=0;travel=targetTravel=returnTravel;fade=1}
  if(phase==='return'){fade=1-clamp(transitionTime/.65,0,1);if(transitionTime>=.65){phase='web';reality=null;fade=0}}
  const inside=phase==='inside'||phase==='exit';if(inside){eye=[Math.sin(t*.18)*38+pointerX*25,37-pointerY*18,1120];angle=[pointerX*.022,-.025-pointerY*.012];fade=phase==='exit'?clamp(transitionTime/.5,0,1):1-clamp(transitionTime/.65,0,1)}
  lastView={eye,angle};
  bindTarget(mainFbo);gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  gl.useProgram(background);uf(background,'uTime',t);uf(background,'uTravel',travel);uf(background,'uAspect',W/H);ui(background,'uReality',inside?1:0);u3(background,'uAtmos',inside?realityStyles[reality.theme].sky:[0,0,0]);fullscreen(background);
  gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);
  if(inside){
   common(object,eye,angle,t);let city=cityBuffers[reality.theme];geometry(city.b);gl.drawArrays(gl.TRIANGLES,0,city.count);
   
  }else{
   const base=Math.round(eye[0]/WORLD_PERIOD),tiles=[base-1,base,base+1].map(k=>shiftPoint(eye,-k*WORLD_PERIOD));
   gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.useProgram(projection);tex(projection,'uArt',artTexture,0);ui(projection,'uHasArt',hasArt?1:0);gl.bindVertexArray(portalVao);
   const ordered=portals.slice().sort((a,b)=>a.center[2]-b.center[2]);
   for(const localEye of tiles){common(projection,localEye,angle,t);for(const p of ordered)if(Math.abs(p.center[0]-localEye[0])<p.radius+2600)gl.drawArrays(gl.TRIANGLES,p.first,p.count)}
   gl.disable(gl.BLEND);geometry(webBuffer);
   for(const localEye of tiles){common(object,localEye,angle,t);for(const m of meshes)if(Math.abs(m.center[0]-localEye[0])<m.radius+2600)gl.drawArrays(gl.TRIANGLES,m.start,m.count);
    for(const m of connectorMeshes)if(Math.abs(m.center[0]-localEye[0])<m.radius+2600)gl.drawArrays(gl.TRIANGLES,m.start,m.count);
    for(const p of portals)if(Math.abs(p.center[0]-localEye[0])<p.radius+2600)gl.drawArrays(gl.TRIANGLES,p.frameStart,p.frameCount);}
   for(const localEye of tiles){let crawlers=[];for(const sp of spiders)if(Math.abs(sp.position[0]-localEye[0])<1700)spiderGeometry(crawlers,sp,t);
    for(const w of energyPaths)if(Math.abs(w.center[0]-localEye[0])<1900){let pos=energyAt(w,t),r=w.rad*.66;sphere(crawlers,pos,[1,0,0],[0,1,0],[0,0,1],[r,r,r],[1,.55,.15],2,false,4)}
    if(crawlers.length){common(object,localEye,angle,t);geometry(spiderBuffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(crawlers),gl.DYNAMIC_DRAW);gl.drawArrays(gl.TRIANGLES,0,crawlers.length/11)}}
   gl.depthMask(false);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE);gl.bindVertexArray(particleVao);for(const localEye of tiles)if(localEye[0]>-2800&&localEye[0]<WORLD_PERIOD+2800){common(particle,localEye,angle,t);gl.drawArrays(gl.POINTS,0,dust.length/4)}gl.disable(gl.BLEND);gl.depthMask(true);
  }
  gl.disable(gl.DEPTH_TEST);bindTarget(bloom1);gl.useProgram(blur);tex(blur,'uTex',mainFbo.tex,0);u2(blur,'uStep',3/W,0);ui(blur,'uExtract',1);fullscreen(blur);bindTarget(bloom2);gl.useProgram(blur);tex(blur,'uTex',bloom1.tex,0);u2(blur,'uStep',0,1/bloom1.h);ui(blur,'uExtract',0);fullscreen(blur);
  bindTarget(null);gl.useProgram(combine);tex(combine,'uTex',mainFbo.tex,0);tex(combine,'uBloom',bloom2.tex,1);uf(combine,'uTime',t);uf(combine,'uFade',fade);fullscreen(combine);requestAnimationFrame(render)
 }
 requestAnimationFrame(render);
}catch(error){console.error('3D scene initialization failed',error);const replacement=document.createElement('canvas');replacement.id='scene';replacement.tabIndex=0;replacement.setAttribute('aria-label',canvas.getAttribute('aria-label'));canvas.replaceWith(replacement);canvas=replacement;loopInput();fallback();}
}
