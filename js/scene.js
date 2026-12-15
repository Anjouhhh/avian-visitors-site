import {blue, red, paper, between, project, add, group, path, line, disc, type, hatch, use, mix} from './engraving.js';
import {layout, pose, smooth, constrain, stationEnd, frameStart} from './motion.js';
import {frameLayout} from './frame-motion.js';
import {drawFrame} from './frame.js';
import {board, card, holes} from './board.js';
import {tray, lid, lip, origin, brick, hoodBack, hoodFace} from './case.js';
import {tongue, plugA, plugC, capsule, powerCord, micCord, insideCord, powerEnd, wireEnd} from './leads.js';

const sources={
  base:[tray,-82,-49,165,88],rail:[lip,-76,-20,128,56],
  board:[board,-32,-38,111,91],lid:[lid,-82,-57,165,96],card:[card,-7,-2,22,14],
  plugA:[plugA,-6,-9,33,23],plugC:[plugC,-18,-6,26,23],
  mic:[capsule,-11,-20,25,47],hood:[hoodBack,-24,-47,49,92],arch:[hoodFace,-24,-47,49,92],
  power:[brick,-36,-40,72,82]
};
// Rasterize reusable vector layers at or above their display resolution.
// Keep alpha maps for hit testing, so an invisible corner never steals a click.
const cache=new Map();
function trace(f,t) {
  return Math.sin(f*83-t)*Math.sin(f*27+t*.51)*Math.sin(Math.PI*f)*15 + Math.sin(f*162+t)*2;
}
function print(name,resolution) {
  const [draw,x,y,w,h]=sources[name];
  let item=cache.get(name);
  if(item && item.res>=resolution) return item;
  const res=Math.min(64,Math.ceil(Math.max(6,resolution)));
  const tile=document.createElement('canvas');
  tile.width=w*res;tile.height=h*res;
  const pen=tile.getContext('2d');
  pen.scale(res,res);pen.translate(-x,-y);use(pen);draw();
  const sample=document.createElement('canvas');sample.width=w*2;sample.height=h*2;
  const mask=sample.getContext('2d');
  mask.drawImage(tile,0,0,w*2,h*2);
  item={tile,x,y,w,h,res,alpha:mask.getImageData(0,0,w*2,h*2).data};
  cache.set(name,item);return item;
}

function planLabels(v,p) {
  const {spread:f}=v;
  const tight=v.small&&v.h<712;
  // The leaders and the artwork use the same part origins, including lift.
  if(v.upright) return {
    lid:[add(p.lid,[-32,-33]),tight?-59:-43,-231],
    board:[add(p.board,[28,5]),tight?34:0,-122],
    card:[add(p.card,[3,2]),-85,-141],
    base:[[-17,11],tight?-34:-13,39],
    power:[add(p.powerUnit,[19,13]),35,tight?96:94],
    hood:[add(p.hood,[-8,-21]),tight?37:27,-241],
    mic:[add(p.coil,[3,7]),tight?(v.w-v.home[0]-50)/v.s:64,tight?65:62]
  };
  if(v.short) {
    const px=(x,y)=>[(x-v.home[0])/v.s,(y-v.home[1])/v.s];
    const left=v.home[0]-78*v.s;
    return {
      lid:[add(p.lid,[-51,-27]),...px(left-29,50)],
      board:[add(p.board,[12,-1]),...px(left-56,96)],
      card:[add(p.card,[1,1]),...px(left-170,97)],
      base:[[55,7],99,29],
      power:[add(p.powerUnit,[14,12]),...px(Math.max(253,v.home[0]-127*v.s),v.home[1]+50*v.s)],
      hood:[add(p.hood,[-8,-21]),...px(v.w-73,v.home[1]-165*v.s)],
      mic:[add(p.mic,[-5,0]),...px(v.w-86,v.home[1]-67*v.s)]
    };
  }
  return {
    lid:[add(p.lid,[-51,-27]),-109,-188],
    board:[add(p.board,[12,-1]),-101,-152],
    card:[add(p.card,[1,1]),-138-f*.44,-129],
    base:[[55,7],98,24],
    power:[add(p.powerUnit,[14,12]),-93-f*.47,3],
    hood:[add(p.hood,[-10,-19]),82+f,-191],
    mic:v.w<1140?[add(p.mic,[-5,0]),86+f,-91]:[add(p.mic,[6,2]),169+f,-81]
  };
}
function dimension(a,b,dist,label,fontSize,flip=false) {
  const theta=Math.atan2(b[1]-a[1],b[0]-a[0]);
  const length=Math.hypot(b[0]-a[0],b[1]-a[1]);
  group(...a,c=>{
    const sign=Math.sign(dist);
    for(const x of [0,length]) {
      line(x,sign*2,x,dist+3*sign,blue,.69);
      line(x-2,dist+3,x+2,dist-3,blue,1);
    }
    line(0,dist,length,dist,blue,.83);
    if(!label)return;
    group(length/2,dist+sign*(fontSize*.73+1),()=>{
      c.font=fontSize+'px Consolas,monospace';
      c.textAlign='center';c.textBaseline='middle';
      c.strokeStyle=paper;c.lineWidth=3.3;c.strokeText(label,0,0);
      c.fillStyle=blue;c.fillText(label,0,0);
    },flip?Math.PI:0);
  },theta);
}
const focusAreas={
  board:[21,21,106,70], lid:[0,-9,164,91],base:[0,-6,164,86],card:[3.6,5,22,15],
  hood:[0,0,53,95],power:[11,12,128,130],mic:[0,0,122,118]
};
function focusPose(key,p,v) {
  let [x,y,w,h]=focusAreas[key];
  const anchor=key==='power'?p.powerUnit:p[key];
  let center=add(anchor,[x,y]);
  if(key==='power')center=between(p.powerUnit,p.c,.42);
  if(key==='mic') {
    w=p.coil[0]-p.a[0]+62;h=p.coil[1]-p.mic[1]+61;
    center=[(p.a[0]+p.coil[0]+(v.upright?16:37))/2,(p.coil[1]+p.mic[1]+7)/2];
  }
  if(v.upright && key==='power') {
    w=117; h=129;center=add(p.powerUnit,[-16,-24]);
  }
  const wide=!v.upright, margin=wide?0:20;
  const left=wide?Math.min(144,v.w*.15):margin;
  const right=wide?v.w*.664:v.w-margin;
  const upper=wide?83:v.small?110:98;
  const lower=wide?v.h-92:v.h-(v.small?251:327);
  const scale=Math.min((right-left-(wide?81:40))/w,(lower-upper-(wide?84:46))/h);
  const target=[(left+right)/2,(upper+lower)/2];
  return {scale,center:target.map((n,i)=>n-center[i]*scale)};
}

export class Scene {
  constructor(canvas,labels) {
    this.canvas=canvas;
    this.trace=document.querySelector('#signal path');
    this.wireless=document.querySelector('#wireless');
    this.ctx=canvas.getContext('2d');
    this.labels=labels;
    this.lift=Object.fromEntries(Object.keys(labels).map(key=>[key,0]));
    this.pointer=[0,0];this.pan=[0,0];
    this.open=0;this.time=0;this.page=0;this.hits=[];this.frameHits=[];
    this.resize();
  }
  resize() {
    const v=this.view=layout(innerWidth,innerHeight);
    v.frame=frameLayout(v);
    v.field=v.frame.field;
    this.dpr=Math.min(devicePixelRatio,2);
    this.canvas.width=v.w*this.dpr;this.canvas.height=v.h*this.dpr;
    this.ctx.imageSmoothingQuality='high';
    this.scaleMark=document.getElementById('scale');
    this.setScale(this.page===1&&this.time===0);
  }
  setScale(frame) {
    const mm=frame?100:40;
    const mark=this.scaleMark;
    mark.setAttribute('aria-label',mm+' millimetre scale');
    mark.querySelector('span:nth-child(2)').textContent=mm/2;
    mark.querySelector('span:last-child').textContent=mm+' mm';
    if(!frame)mark.style.width=(this.view.s*mm)+'px';
  }
  changePlate(frame) {
    this.setHover(null);
    this.selected=null;this.open=0;this.page=+frame;
    this.pointer=this.pan=[0,0];
    this.hits=[];this.frameHits=[];
    this.setScale(frame);
  }
  locate(x,y) {
    if(this.inspecting)return this.selected;
    if(this.page) {
      for(let i=this.frameHits.length-1;i>=0;i--){
        const [key,hit]=this.frameHits[i];
        if(hit(x,y))return key;
      }
      return null;
    }
    for(const {img,pos,key} of this.hits.slice().reverse()){
      const i=(x-pos[0])/this.current.scale, j=(y-pos[1])/this.current.scale;
      if(img) {
        const {alpha,w,h}=img;
        const u=Math.floor((i-img.x)*2),v=Math.floor((j-img.y)*2);
        if(u>=0&&v>=0&&u<w*2&&v<h*2&&alpha[4*(v*w*2+u)+3]>45)return key;
      } else if((i/32)**2+(j/22)**2<=1)return key;
      if(Math.abs(x-pos[0])<=22&&Math.abs(y-pos[1])<=22&&['card','mic'].includes(key))return key;
    }
    if(this.current) {
      const {a,c}=this.current;
      for(const [k,t] of [['mic',a],['power',c]]) {
        const pos=this.xy(add(t,k==='mic'?[9,3]:[-6,5]));
        if(Math.abs(x-pos[0])<22&&Math.abs(y-pos[1])<22)return k;
      }
    }
    return null;
  }
  setHover(key) {
    this.hover=key;
    for (const [id,node] of Object.entries(this.labels))node.classList.toggle('hover',id===key);
    this.canvas.style.cursor=key||this.selected?'pointer':'';
  }
  step(dt) {
    let dirty=false;
    const approach=(x,t,amount)=>{
      if(x===t)return x;
      dirty=true;
      return this.reduced||Math.abs(x-t)<.005?t:mix(x,t,1-Math.exp(-dt*amount));
    };
    this.pan=this.pan.map((x,i)=>approach(x,this.pointer[i],10));
    for(const key in this.lift)this.lift[key]=approach(this.lift[key],+(this.hover===key),18);
    const target=this.inspecting?1:0;
    if(this.open!==target){
      dirty=true;
      this.open=this.reduced?target:constrain(this.open+(target?1:-1)*dt/.53);
      if(!this.open)this.selected=null;
    }
    return dirty;
  }
  xy(a){return add(this.current.center,a.map(x=>x*this.current.scale))}
  render(now) {
    const v=this.view,c=this.ctx;
    use(c);
    c.setTransform(this.dpr,0,0,this.dpr,0,0);c.clearRect(0,0,v.w,v.h);
    // Keep the exploded hit regions through a close transition. A quick
    // second selection must never pick the part that is still zooming out.
    if(!this.selected)this.frameHits=[];
    const t=this.time-frameStart;
    const returnStation=this.reduced?Number(t>7.75):smooth(7.6,8.43,t);
    if(this.page<1||returnStation>0) {
      c.save();
      c.globalAlpha=returnStation||1;
      this.trace.style.opacity=c.globalAlpha;
      this.station(now,returnStation);
      c.restore();
    }else {
      this.trace.removeAttribute('d');this.wireless.removeAttribute('d');
    }
    if(this.page>0)drawFrame(this,Math.max(0,t),this.page,dimension);
  }
  station(now,returnStation) {
    const v=this.view,c=this.ctx,t=Math.min(this.time,stationEnd),focus=smooth(0,1,this.open);
    const p=this.current=pose(v,t,this.reduced,this.lift,this.pan);
    if(returnStation) {
      p.center=add(v.frame.stationCenter,[12*(1-returnStation),0]);
      p.scale=v.frame.stationScale;
    }else p.center=add(p.center,[-v.w*this.page,0]);
    const initial={center:p.center,scale:p.scale};
    if(this.selected) {
      // In portrait details gather the free ends for a closer look.
      if(v.upright&&this.selected==='power') {
        p.c=between(p.c,add(p.powerUnit,[-18,-69]),focus);
        p.powerTail=add(p.c,powerEnd);
      }
      if(v.upright&&this.selected==='mic') {
        p.a=between(p.a,add(p.mic,[-55,14]),focus);
        p.exit=p.plugTail=add(p.a,wireEnd);
        p.coil=between(p.coil,add(p.mic,[-9,63]),focus);
      }
      const target=focusPose(this.selected,p,v);
      p.center=between(p.center,target.center,focus);
      p.scale=mix(p.scale,target.scale,focus);
    }
    const sc=p.scale;
    this.hits=[];
    const stage=(key,draw)=>{
      const inactive=this.selected&&this.selected!==key;
      const {center,scale}=inactive?initial:p;
      c.save();
      c.translate(...center);c.scale(scale,scale);
      if(inactive)c.globalAlpha=1-focus*.943;
      draw();c.restore();
    };
    const stamp=(name,pos,key=name)=>{
      const img=print(name,Math.min(18+(name==='card'?46:0),sc*this.dpr*1.09));
      use(c);
      const {tile,x,y,w,h}=img;
      if(!t)this.hits.push({img,pos:this.xy(pos),key});
      if(this.hover===key && !this.selected && !t) {
        c.save();c.shadowColor='#381b0bd1';c.shadowBlur=1.7*this.dpr;
        c.drawImage(tile,x+pos[0],y+pos[1],w,h);c.restore();
      }
      c.drawImage(tile,x+pos[0],y+pos[1],w,h);
    };
    const guide=(a,b,keys)=>{
      const start=this.xy(a),end=this.xy(b);
      if(focus===1||Math.hypot(start[0]-end[0],start[1]-end[1])<3)return;
      c.save();c.globalAlpha=(1-focus)*(keys.includes(this.hover)?1:.77);
      const hot=keys.includes(this.hover);
      c.setLineDash(hot?[3,4]:[1.7,4]);
      line(...start,...end,hot?'#cf3620':'#a95439',hot?1.84:1.06);c.restore();
    };
    // Restrained contact wash under the physical pieces.
    stage('base',()=>{
      if(!this.selected || this.selected==='base'){
        const p=path([[-76,-1],[-45,-31],[82,8],[49,40]],'#523c2714',null);
        hatch(p,-78,-6,166,49,.96,'#4b371b3a',-.71,.18);
      }
      stamp('base',p.base);
      for(const x of [-65,65])for (const y of [-28,28])
        disc(...project(x,y,15.42),.73,'#201e17',null);
    });
    if(p.close<1)for(const x of [-65,65])for(const y of [-28,28])
      guide(add(p.base,project(x,y,15.4)),add(p.lid,project(x,y)),['base','lid']);
    if(p.lower<1)for(const [x,y] of holes)
      guide(add(p.base,project(x+origin[0],y+origin[1],12)),add(p.board,project(x,y)),['base','board']);
    if(p.insert<.83)guide(add(p.card,project(15,5.5)),p.slot,['card','board']);
    if(p.connect<.86)guide(p.usb,add(p.a,project(-12,0)),['mic','board']);
    const renderers={
      card:()=>stamp('card',p.card),
      board:()=>stamp('board',p.board),
      mic:()=>{
        group(...p.a,()=>tongue(true,constrain(p.connect-p.aGap/12)));
        stamp('plugA',p.a,'mic');
        if(p.plugTail[0]!==p.exit[0])insideCord(p.plugTail,p.exit,p.lower);
        stamp('mic',p.mic);
      },
      hood:()=>stamp('hood',p.hood),
      lid:()=>stamp('lid',p.lid),
      power:()=>{
        stamp('power',p.powerUnit);
        powerCord(p.powerUnit,p.powerTail,p.upright);
        group(...p.c,()=>tongue(false,constrain((3.3*p.power-p.cGap)/6.7)));
        stamp('plugC',p.c,'power');
      }
    };
    // The order models real occlusion. A detail view lifts a single plate
    // out of this stack without cloning or replacing the part.
    const raised=focus>0?this.selected:null;
    const draw=key=>{if(key!==raised)stage(key,renderers[key])};
    draw('card');draw('board');
    if(p.tuck<1)guide(add(p.hood,[-5.7,9.5]),add(p.mic,[0,-15]),['mic','hood']);
    draw('hood');draw('mic');
    if(raised!=='hood')stage('hood',()=>stamp('arch',p.hood,'hood'));
    stage('base',()=>stamp('rail',p.base,'base'));
    draw('lid');
    stage('mic',()=>{
      micCord(p.exit,p.coil,p.mic,p.connect,p.lower,p.upright);
      this.hits.push({pos:this.xy(p.coil),key:'mic'});
    });
    if(p.power<.86)guide(p.powerPort,add(p.c,project(0,-6.7)),['power','board','base']);
    draw('power');
    if(raised&&raised!=='base'){
      stage(raised,renderers[raised]);
      if(raised==='hood')stage('hood',()=>stamp('arch',p.hood,'hood'));
    }
    if(t>6.65)this.light();
    this.wave(now);
    const alpha=this.labels.lid.hidden?0:(1-smooth(.05,.54,t))*(1-smooth(0,.39,focus));
    if(alpha>0) {
      c.save();c.globalAlpha=alpha;
      this.annotations(p,v);c.restore();
    }
    if(focus>.68) {
      c.save();c.globalAlpha=smooth(.68,1,focus);this.measure(p,v);c.restore();
    }
    this.scaleMark.style.opacity=alpha;
  }
  light() {
    const c=this.ctx,p=this.current;
    const a=this.xy(add(p.powerPort,project(7.15,6.6,1.42))),s=p.scale;
    const glow=smooth(6.68,6.97,p.time);
    const ripple=smooth(6.68,7.85,p.time);
    group(...a,()=>{
      c.globalAlpha*=glow;
      const g=c.createRadialGradient(0,0,0,0,0,s*6);
      g.addColorStop(0,'#ffd777');g.addColorStop(1,'#f6a42900');
      disc(0,0,s*6,g,null);disc(0,0,s*.84,'#ffecac','#bd642a',.65);
      if(!this.reduced && ripple<1)disc(0,0,s*32*ripple,null,'rgba(65,76,53,'+(1-ripple)*.47+')',1.15);
    });
  }
  // Keep the mechanical print still during listening. Only this fine
  // line needs to update between visits.
  wave(now) {
    this.traceAt=now;
    const p=this.current;
    if(p.push<.7){
      this.trace.removeAttribute('d');this.wireless.removeAttribute('d');
      return;
    }
    const [x,y]=this.xy(add(p.hood,[23,8]));
    const {frame,upright}=this.view;
    const linking=this.time>=frameStart+8.4;
    const size=constrain((linking?frame.center[0]-frame.scale*115.5-12:this.view.w-48)-x,0,129);
    const phase=this.reduced||this.paused?0:now*.007;
    const d=[];
    if(upright) {
      const start=this.xy(add(p.hood,[10,40]));
      const end=this.xy(add(p.coil,[18,-9]));
      const w=(end[1]-start[1]);
      for(let i=0;i<w;i++)d.push([start[0]+trace(i/w,phase)*(linking?.38:.7),start[1]+i]);
    }else {
      for(let i=0;i<size;i++)d.push([x+i,y+trace(i/size,phase)]);
    }
    this.trace.setAttribute('d',d.length?'M'+d.join('L'):'');
    if(linking) {
      const start=upright?d.at(-1):this.xy(add(p.hood,[21,29]));
      const end=upright?[frame.center[0]+frame.scale*77,frame.center[1]-158.75*frame.scale]:
        [frame.center[0]-115.5*frame.scale,frame.center[1]-24*frame.scale];
      const mid=between(start,end,.5);
      // While listening the link stays still and only its dashes move.
      const link='M'+start+' Q'+[end[0],mid[1]]+' '+end;
      if(this.wireless.getAttribute('d')!==link)this.wireless.setAttribute('d',link);
      this.wireless.style.strokeDashoffset=this.reduced||this.paused?'0':String(-now*.018%6);
    }else this.wireless.removeAttribute('d');
  }
  annotations(p,v) {
    const {w,small,upright}=v;
    const pos=(a,x,y,z=0)=>this.xy(add(a,project(x,y,z)));
    const font=small?10:12;
    dimension(pos(p.board,0,56),pos(p.board,85,56),small?11:17,'85 × 56 mm',font);
    const cardPoint=this.xy(add(p.card,[3.5,5.5]));
    type('15 × 11 mm',cardPoint[0],cardPoint[1]+(small?20:12*p.scale),font,blue);
    const plans=planLabels(v,p);
    for(const [key,[from,x,y]] of Object.entries(plans)) {
      const element=this.labels[key];
      const [left,top]=this.xy([x,y]),width=element.offsetWidth;
      const start=this.xy(from);
      const center=constrain(left,(small?21:45)+width/2,w-width/2-(small?21:45));
      const sign=center>start[0]?1:-1;
      const end=[center-sign*(width/2+3),top];
      element.style.transform='translate('+Math.round(center-width/2)+'px,'+Math.round(top-22)+'px)';
      const bend=constrain(Math.abs(end[0]-start[0])*.31,5,24);
      const color=this.hover===key?red:'#49463a';
      const mid=[end[0]-sign*bend,end[1]];
      if(Math.abs(end[0]-start[0])<23 || (upright&&['lid','board','card','mic','base'].includes(key))) {
        end[0]=center;end[1]+=top<start[1]?12:-12;
        mid[0]=center;mid[1]=end[1]+(top<start[1]?7:-7);
      }
      path([start,mid,end],null,color,.85);
      disc(...start,small?1.72:2.31,color,paper,.69);
    }
  }
  measure(p,v) {
    const key=this.selected;
    const origin=key==='power'?p.powerUnit:p[key];
    const dim=(a,b,txt,d,flip=false)=>dimension(this.xy(add(origin,project(...a))),this.xy(add(origin,project(...b))),d,txt,v.small?11:14,flip);
    const footprint=(x,y,z,w,h)=>{
      dim([x,y+h,z],[x+w,y+h,z],w+' mm',v.small?16:27);
      dim([x,y,z],[x,y+h,z],h+' mm',v.small?13:22,true);
    };
    switch(key) {
      case 'board': footprint(0,0,0,85,56);break;
      case 'base': footprint(-71.4,-34.3,0,142.8,68.6);break;
      case 'lid': footprint(-71.4,-34.3,0,142.8,68.6);break;
      case 'card': footprint(0,0,-1,15,11);break;
      case 'hood':
        dim([15,-15.95,37.5],[15,-15.95,-37.5],'75 mm',-19);
        dim([-15,15.95,-37.5],[15,15.95,-37.5],'30 mm',18);break;
      case 'power':
        dim([-26,18,-26],[26,18,-26],'52 mm',18);
        dim([-26,-18,26],[-26,18,26],'36 mm',20,true);break;
      case 'mic':{
        const start=this.xy(add(p.a,project(-12,-6)));
        const end=this.xy(add(p.a,project(-12,6)));
        dimension(start,end,17,'12 mm',v.small?11:14,true);
        const point=this.xy(add(p.coil,[0,27]));
        type('6 m cable',...point,v.small?11:14,blue);break;
      }
    }
  }
}
