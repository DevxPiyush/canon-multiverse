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
  let w,h, start, attack = null, growing = true, counting = false;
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

  }
  function invade() {
    if(attack!==null) return;
    attack=performance.now();
    window.dispatchEvent(new Event("invasion"));
    screen.style.opacity="1";
    document.body.classList.add("invaded");
    screen.hidden=false;
    requestAnimationFrame(play);
  }
  function apparition(t) {
    art.hidden=false;
    const progress=unit((t-.35)/3.2);
    const zoom=still?1:.84+.26*(1-Math.cos(progress*Math.PI))/2;
    const frame=Math.floor(t*24);
    if(frame===apparition.frame) return;
    apparition.frame=frame;
    const burst=frame%13<4 || t>3.55;
    const force=still?0:burst?1:.45+.42*progress;
    figure.style.setProperty("--zoom",zoom);
    ctx.clearRect(0,0,w,h);
    // Tear bands of the actual portrait independently of the CRT noise.
    for(let i=0;i<rows.length;) {
      const end=Math.min(rows.length,i+1+Math.floor(Math.random()*7));
      const torn=Math.random()<force*.58;
      const dx=(Math.random()-.5)*force*(torn?32:2.5);
      for(;i<end;i++) {
        rows[i].style.translate=dx+"% 0";
        rows[i].classList.toggle("torn",torn);
      }
    }
    for(let i=0;i<95*force;i++){
      ctx.fillStyle=i%4?"#06ff652e":"#000b";
      ctx.fillRect(Math.random()*w,Math.random()*h,Math.random()*w*.42,1+Math.random()**5*h*.024);
    }
    if(!still && t>3.9) {
      const cut=h*.5*unit((t-3.9)/.3);
      ctx.fillStyle="#000";
      ctx.fillRect(0,0,w,cut);
      ctx.fillRect(0,h-cut,w,cut);
    }
  }
  // Slice the lettering into displaced scan lines, with recurring bursts on the final card.
  const plate=document.createElement("canvas");
  const ink=plate.getContext("2d");
  const messages = {
    collision:["REALITIES","ARE COLLIDING"],
    collapse:["THE MULTIVERSE","HAS COLLAPSED"],
    reveal:["IT’S DOOM","WHO DID IT"]
  };
  function warning(t,card="collision") {
    const final=card!=="collision";
    if(plate.width!==w || plate.height!==h || warning.card!==card) {
      warning.card=card;
      const lines=messages[card];
      plate.width=w;plate.height=h;
      ink.textAlign="center";ink.textBaseline="middle";
      const size=Math.min(w*.058,h*.115);
      ink.font="900 "+size+"px monospace";
      ink.fillStyle=final?"#baffcf":"#71ff96";
      ink.shadowBlur=Math.min(32,size*.4);ink.shadowColor="#00ff54";
      ink.fillText(lines[0],w/2,h*.5-size*.68);
      ink.fillText(lines[1],w/2,h*.5+size*.68);
      screen.setAttribute("role","img");
      screen.setAttribute("aria-label",lines.join(" "));
      screen.removeAttribute("aria-hidden");
    }
    const burst=Math.max(0,Math.cos(t*3.7+Math.sin(t*2)))**12;
    const force=still?0:final ? .055+.32*burst+.55*(1-unit(t/1.4)):t>=2?0:.012+.96*(1-unit(t/1.65))+.16*Math.pow(Math.max(0,Math.cos(t*2.6)),30);
    for(let y=0;y<h;) {
      const height=Math.min(h-y,4+Math.floor(Math.random()*h*.042));
      const shift=(Math.random()-.5)*w*force*.35;
      if(final && force && Math.random()<.32) {
        ctx.globalAlpha=.38;
        ctx.drawImage(plate,0,y,w,height,-shift*1.6+w*.008,y,w,height);
        ctx.globalAlpha=1;
      }
      ctx.drawImage(plate,0,y,w,height,shift,y,w,height);
      y+=height;
    }
    if(force) {
      ctx.fillStyle="#000a";
      for(let i=0;i<65;i++)ctx.fillRect(Math.random()*w,Math.random()*h,w*.17,1+force*6);
    }
  }
  function endCard(t) {
    const glow=ctx.createRadialGradient(w/2,h/2,0,w/2,h/2,Math.min(w*.65,h*.85));
    glow.addColorStop(0,"#00411b");
    glow.addColorStop(1,"#000402");
    ctx.fillStyle=glow;
    ctx.fillRect(0,0,w,h);
    if(t<3) warning(t,"collapse");
    else warning(t-3,"reveal");
  }
  const closing=document.getElementById("closing");
  function blackout() {
    screen.hidden=true;
    closing.hidden=false;
    document.getElementById("sound").blur();
    setTimeout(()=>{
      const quote=document.createElement("span");
      const words="God Emperor Doom will return in Secret Wars".split(" ");
      words.forEach((word,index)=>{
        const part=document.createElement("span");
        part.style.setProperty("--word",index);
        part.textContent=word;
        if(index) quote.append(" ");
        quote.append(part);
      });
      closing.append(quote);
    },1000);
  }
  function play(now) {
    if(growing) {
      start ??= now;
      const t=still?4.5:(now-start)/1000;
      if(t>=4.5) {finishTree();return;}
      tree(t);
    } else {
      if(attack===null) return;
      const t=(now-attack)/1000;
      if(t<2.2) {
        ctx.clearRect(0,0,w,h);
        sequence.collision=unit(t/.28);
        sequence.glitch=still?0:.12+.8*(1-unit(t/1.35));
        ctx.fillStyle="#00130788";
        ctx.fillRect(0,0,w,h);
        warning(t);
      } else {
        if(!sequence.offline) {
          document.body.classList.add("revealed");
          scene.hidden=true;
          sequence.offline=true;
          screen.setAttribute("aria-hidden","true");
        }
        if(t<6.4) apparition(t-2.2);
        else {
          art.hidden=true;
          const elapsed=t-6.4;
          if(elapsed>=5.5) return blackout();
          const frame=Math.floor(elapsed*18);
          if(frame!==endCard.frame) {
            endCard.frame=frame;
            endCard(t-6.4);
          }

        }
      }
    }
    treeFrame = requestAnimationFrame(play);
  }
  let treeFrame = requestAnimationFrame(play);
  return {
    collision:0,glitch:0,offline:false,
    get exploring(){return !growing && attack===null;},
    skipTree:finishTree,
    scroll(){
      if(growing) finishTree();
      if(attack!==null)return false;
      if(!counting) {
        counting=true;
        setTimeout(invade,5000);
      }
      return true;
    }
  };
})();
