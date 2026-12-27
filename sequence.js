"use strict";
const sequence = (() => {
  const screen = document.getElementById("cinema");
  const scene = document.getElementById("scene");
  const art = document.getElementById("apparition");
  const figure = art.querySelector(".doom");
  const rows = [...figure.children];
  const ctx = screen.getContext("2d");
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const unit = n => Math.max(0,Math.min(1,n));
  let w,h, start, attack = null, growing = true, queued = false;
  let seed = 834;
  const random = () => (seed = seed*16807 % 2147483647)/2147483647;
  const branches = [];
  // Children sprout only after the parent tip has reached their joint.
  function grow(x,y,angle,length,width,time,level) {
    const duration = .22 + length*.92;
    const curve = (random()-.5)*.84;
    const points = [[x,y]];
    for(let i=1;i<=18;i++) {
      const a = angle + curve*Math.sin(i*.26) + .07*Math.sin(i*.52+level);
      x += Math.sin(a)*length/18;
      y -= Math.cos(a)*length/18;
      points.push([x,y]);
    }
    branches.push({points,width,time,duration,level});
    if(level===6) return;
    const fork = (side,at,ratio,turn) => grow(...points[at],
      angle*.8+side*turn,length*ratio,width*.63,time+duration*at/18,level+1);
    fork(-1,18,.73+random()*.16,.28+random()*.52);
    fork(1,18,.73+random()*.16,.28+random()*.52);
    if(level<3) fork(level%2 ? 1 : -1,11,.78,1.12);
  }
  grow(.5,1.035,0,.234,.036,0,0);
  const dust = Array.from({length:170},()=>[random(),random(),random()]);
  function resize() {
    const scale = Math.min(devicePixelRatio,1.5);
    w = screen.width = Math.round(innerWidth*scale);
    h = screen.height = Math.round(innerHeight*scale);
  }
  resize();
  addEventListener("resize",resize);
  function tree(t) {
    const zoom = still ? 0 : unit((t-3.05)/1.45)**3;
    const bg = ctx.createRadialGradient(w*.5,h*.53,0,w*.5,h*.53,w*.68);
    bg.addColorStop(0,"#39122e"); bg.addColorStop(.55,"#14091d"); bg.addColorStop(1,"#030209");
    ctx.fillStyle=bg; ctx.fillRect(0,0,w,h);
    ctx.save();
    ctx.translate(w*.5,h*.51);
    const scale = 1+zoom*11;
    ctx.scale(Math.min(w*1.23,h*1.5)*scale,h*scale);
    ctx.translate(-.5,-.51);
    ctx.lineCap="round";
    ctx.lineJoin="round";
    for(const b of branches) {
      const f = unit((t-b.time)/b.duration)*18;
      if(!f) continue;
      ctx.beginPath();
      ctx.moveTo(...b.points[0]);
      for(let j=1;j<=f;j++) ctx.lineTo(...b.points[j]);
      const i = Math.min(17,Math.floor(f));
      const tip = b.points[i].map((v,k)=>v+(b.points[i+1][k]-v)*(f-i));
      ctx.lineTo(...tip);
      ctx.shadowColor=b.level<4?"#ff4785":"#ff9638";
      ctx.shadowBlur=14;
      ctx.strokeStyle=b.level<4?"#ff93bf":"#ffbc78";
      ctx.lineWidth=b.width*.64;
      ctx.stroke();
      ctx.shadowBlur=0;
      ctx.strokeStyle="#fff2cf";
      ctx.lineWidth=b.width*.27;
      ctx.stroke();
      if(f<18) {
        ctx.fillStyle="#fff6db";ctx.beginPath();ctx.arc(...tip,.003,0,Math.PI*2);ctx.fill();
      }
    }
    ctx.restore();
    for(const [x,y,r] of dust) {
      ctx.fillStyle="rgba(255,184,114,"+r*.8+")";
      ctx.fillRect(w*x,h*((y+1-t*.024*r)%1),r*3,r*3);
    }
    screen.style.opacity=1-unit((t-3.55)/.88);
    scene.style.transform=still?"":"scale("+(1.26-.26*unit((t-3.42)/1.08))+")";
  }
  function finishTree() {
    if(!growing) return;
    growing=false;
    cancelAnimationFrame(treeFrame);
    screen.hidden=true;
    screen.style.opacity="";
    scene.style.transform="";
    if(queued) setTimeout(invade,750);
  }
  function invade() {
    if(attack!==null) return;
    attack=performance.now();
    document.body.classList.add("invaded");
    screen.hidden=false;
    requestAnimationFrame(play);
  }
  function apparition(t) {
    art.hidden=false;
    const force=still?0:Math.max(.1,1-unit(t/.7),unit((t-1.85)/1.25));
    const collapse=still?0:unit((t-3.05)/.38)**2;
    art.style.opacity=unit(t/.26);
    art.style.transform='scaleY('+(1-collapse)+')';
    figure.style.scale=still?"1":String(.86+t*.103);
    const frame=Math.floor(t*18);
    if(frame===apparition.frame) return;
    apparition.frame=frame;
    const offset=(Math.random()-.5)*force*5;
    let dx=0;
    for(let i=0;i<rows.length;i++){
      if(i%5===0) dx=Math.random()<.38 ? (Math.random()-.5)*force*37 : offset;
      rows[i].style.translate=(dx+(Math.random()-.5)*force*2)+"% 0";
    }
  }
  // Slice the lettering into displaced scan lines, then let it settle.
  const plate=document.createElement("canvas");
  const ink=plate.getContext("2d");
  function warning(t) {
    if(plate.width!==w || plate.height!==h || !warning.ready) {
      warning.ready=true;
      plate.width=w;plate.height=h;
      ink.textAlign="center";ink.textBaseline="middle";
      const size=Math.min(w*.064,h*.115);
      ink.font="900 "+size+"px monospace";
      ink.fillStyle="#c5ffd2";
      ink.shadowBlur=14;ink.shadowColor="#00f764";
      ink.fillText("DOOM HAS INVADED",w/2,h*.5-size*.68);
      ink.fillText("THE MULTIVERSE",w/2,h*.5+size*.68);
      screen.setAttribute("role","img");
      screen.setAttribute("aria-label","Doom has invaded the multiverse");
      screen.removeAttribute("aria-hidden");
    }
    const force=still?0:.012+.96*(1-unit(t/1.65))+.16*Math.pow(Math.max(0,Math.cos(t*2.6)),30);
    for(let y=0;y<h;) {
      const height=Math.min(h-y,4+Math.floor(Math.random()*h*.042));
      const shift=(Math.random()-.5)*w*force*.35;
      ctx.drawImage(plate,0,y,w,height,shift,y,w,height);
      y+=height;
    }
    if(!still) {
      ctx.fillStyle="#000a";
      for(let i=0;i<65;i++)ctx.fillRect(Math.random()*w,Math.random()*h,w*.17,1+force*6);
    }
  }
  let last=0;
  function play(now) {
    if(growing) {
      start ??= now;
      const t=still?4.5:(now-start)/1000;
      if(t>=4.5) {finishTree();return;}
      tree(t);
    } else {
      if(attack===null) return;
      const t=(now-attack)/1000;
      if(t>8 && still && warning.ready && plate.width===w && plate.height===h) {requestAnimationFrame(play);return;}
      if(t>6 && now-last<65) {requestAnimationFrame(play);return;}
      last=now;
      ctx.clearRect(0,0,w,h);
      sequence.green=unit(t/.58);
      sequence.glitch=still?0:Math.max(.09,unit(t/1.35)*unit((2.7-t)/1.1),unit((t-3.2)/1.55));
      if(t>=1.55 && t<4.98) apparition(t-1.55);
      if(t>=4.6) {
        ctx.fillStyle="#000";
        if(t<4.98 && !still) {
          const cut=h*.5*unit((t-4.6)/.38)**2;
          ctx.fillRect(0,0,w,cut);ctx.fillRect(0,h-cut,w,cut);
        } else {
          art.hidden=true;
          scene.hidden=true;
          sequence.offline=true;
          ctx.fillRect(0,0,w,h);
          if(t>=5.95) warning(t-5.95);
        }
      }
      if(!still && (t<4.98 || t>5.95)) {
        const amount=t<4.98?sequence.glitch:1-unit((t-5.95)/1.8);
        for(let i=0;i<110*amount;i++){
          ctx.fillStyle=i%3?"#18ff733b":"#00160888";
          ctx.fillRect(Math.random()*w,Math.random()*h,Math.random()*w*.46,1+Math.random()*4);
        }
      }
    }
    treeFrame = requestAnimationFrame(play);
  }
  let treeFrame = requestAnimationFrame(play);
  return {
    green:0,glitch:0,offline:false,
    get exploring(){return !growing && attack===null;},
    skipTree:finishTree,
    scroll(){
      if(growing){queued=true;return false;}
      if(attack!==null)return false;
      invade();return true;
    }
  };
})();
