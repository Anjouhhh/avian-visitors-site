import {add, blue, red, ink, paper, disc, path, line, box, paint, hatch, type, group,
  between, mix, plane, range, wash} from './engraving.js';
import {framePose} from './frame-motion.js';
import {face, socket, aperture} from './frame-art.js';
import {cardOutline} from './board.js';
import {smooth,constrain} from './motion.js';

const shades={
  wood:['#80512e','#53341f'], acrylic:['#b7c3bd99','#87a2a066'], mat:['#c0ac83','#9e9071'],
  panel:['#736c58','#393a30'],zero:['#396252','#204438'],storage:['#34322e','#20211f'],
  upper:['#384740','#253127'],lower:['#384740','#253127'],adapter:['#d5c49d','#9d8b66']
};
function sides(part) {
  const {w,h,at,key,depth,u,d,n}=part;
  if(Math.abs(n[0])+Math.abs(n[1])<.01)return;
  const a=w/2,b=h/2;
  const isPrint=key==='upper'||key==='lower';
  const [bright,dark]=shades[key];
  // The cross product of the projection rows points towards the viewer.
  // Use the two planar components even as the assembly turns edge-on.
  const sx=d[0]*n[1]-d[1]*n[0], sy=n[0]*u[1]-n[1]*u[0];
  const radius=isPrint?13:({adapter:4.4,zero:3,panel:2.6,acrylic:1})[key]||0;
  const topRadius=key==='lower'?0:radius,bottomRadius=key==='upper'?0:radius;
  const wall=(x,y,dir,length,top)=>{
    const origin=at(x,y,-depth);
    plane(dir,n,origin,()=>{
      const washEdge=wash(0,0,0,depth,top?bright:dark,bright,top?dark:bright);
      const side=box(0,0,length,depth,0,washEdge,ink,.58);
      if(depth>=3) {
        hatch(side,0,0,length,depth,1.33,'#181c1845',.51,.27);
        line(.5,depth-.85,length-.5,depth-.85,'#ffe1a373',.43);
      }
      if(isPrint||key==='wood')for(let i=1;i<depth;i+=isPrint?.84:1.55)
        line(0,i,length,i+Math.sin(i)*.63,'#201d154f',.22);
      if(key==='panel'){
        line(0,depth*.46,length,depth*.46,'#101f1e',.51);
        line(0,depth*.7,length,depth*.7,'#c2b08c',.41);
      }
      if(key==='adapter'&&dir===d){
        const mid=length/2;
        box(mid-6.9,4.25,13.8,5.5,.39,'#25241e',ink,.38);
        box(mid-6.1,5,12.2,1.78,.22,'#c5b48f',ink,.17);
        range(4,i=>line(mid-4.7+i*3,6,mid-4.7+i*3,7.54,'#dfb55b',.52));
      }
    });
  };
  if(key==='wood'){
    // Two exposed walls of the rebate. Leave the centre open.
    const inset=15;
    wall(sx<0?a-inset:inset-a,-b+inset,d,h-2*inset,false);
    wall(inset-a,sy<0?b-inset:inset-b,u,w-2*inset,false);
  }
  if(key==='storage'){
    // The microSD has a stepped profile. Follow its shoulder, not its bounds.
    for(let i=1;i>=.25;i-=.25){
      plane(d,[-u[0],-u[1]],at(a,-b,-i),()=>path(cardOutline,'#29241f',ink,.19));
    }
    return;
  }
  const r=sy<0?topRadius:bottomRadius;
  wall(sx<0?-a:a,-b+topRadius,d,h-topRadius-bottomRadius,false);
  wall(-a+r,sy<0?-b:b,u,w-2*r,true);
  if(!radius)return;
  // Trim each curved edge at the two silhouette tangents. Square wall
  // ends would stick out from underneath the rounded printed parts.
  const quarter=Math.PI/2,dir=Math.atan2(sy,sx);
  for(let i=-3;i<3;i++) {
    const start=Math.max(i*quarter,dir-quarter),end=Math.min((i+1)*quarter,dir+quarter);
    if(end<=start)continue;
    const angle=(start+end)/2,rad=Math.sin(angle)>0?bottomRadius:topRadius;
    if(!rad)continue;
    const x=Math.sign(Math.cos(angle))*(a-rad),y=Math.sign(Math.sin(angle))*(b-rad);
    const arc=z=>Array.from({length:10},(_,j)=>{
      const phi=mix(start,end,j/9);
      return at(x+Math.cos(phi)*rad,y+Math.sin(phi)*rad,z);
    });
    const edge=arc(0);
    path([...edge,...arc(-depth).reverse()],wash(...edge[0],...edge.at(-1),dark,bright,dark),ink,.34);
    if(isPrint)for(let z=1;z<depth;z+=.84)path(arc(-z),null,'#201d154f',.22);
  }
}
function surface(ctx,p,name) {
  const {u,d,w,h,at,back,depth,scale}=p;
  const img=face(name,scale*Math.min(devicePixelRatio,2),ctx);
  plane(u,d,at(-w/2,-h/2,back?0:-depth),()=>{
    ctx.drawImage(img.tile,img.x,img.y,img.width,img.height);
  });
}
function hitFace({key,w,h,at,u,d,n,depth,center}) {
  const det=u[0]*d[1]-u[1]*d[0], [left,top]=at(-w/2,-h/2);
  const du=(n[0]*d[1]-n[1]*d[0])/det, dv=(n[1]*u[0]-n[0]*u[1])/det;
  return (cx,cy)=>{
    if(key==='storage'&&Math.abs(cx-center[0])<=19&&Math.abs(cy-center[1])<=19)return true;
    // Trace through the depth of the piece as well as the top face. In
    // portrait most of the bottom wooden rail is seen from the side.
    const x=cx-left,y=cy-top,i=(x*d[1]-y*d[0])/det,j=(y*u[0]-x*u[1])/det;
    for(let z=0;z<=depth;z++) {
      const a=i+du*z,b=j+dv*z;
      if(a<0||b<0||a>w||b>h)continue;
      if(key==='wood'&&Math.min(a,b,w-a,h-b)>15)continue;
      if(key==='mat'&&Math.abs(a-w/2)<aperture[0]/2&&Math.abs(b-h/2)<aperture[1]/2)continue;
      return true;
    }
    return false;
  };
}
function plate(scene,p,focus) {
  const {ctx,hover,frameHits,time}=scene;
  const {key,back,at,u,d,n,depth}=p;
  if(!time&&!scene.selected)frameHits.push([key,hitFace(p)]);
  if(hover===key&&!focus&&!time) {
    ctx.shadowColor='#30241796';ctx.shadowBlur=3;ctx.shadowOffsetY=2;
  }
  if(key==='zero'&&back) {
    // The pin tips travel with the board, towards the socket on the display.
    for(const x of [-12.77,-10.23])range(20,j=>{
      const y=-24.13+j*2.54;
      line(...at(x,y,-10.5),...at(x,y,-1.6),ink,1.17*p.scale);
      line(...at(x,y,-10.4),...at(x,y,-1.6),'#d7b25f',.66*p.scale);
    });
  }
  sides(p);
  if(key==='panel'&&!back)surface(ctx,p,'paper');
  else if(key==='zero'&&!back)surface(ctx,p,'components');
  else if(Math.abs(u[0]*d[1]-u[1]*d[0])>.002)surface(ctx,p,key);
  if(key==='panel'&&back){
    if(focus) {
      ctx.save();ctx.globalAlpha*=focus;
      surface(ctx,p,'section');
      ctx.restore();
    }
    // Give the header its own wall and two rows of sockets.
    const [x,y]=socket;
    plane(n,d,at(x-2.6,y-25.4),()=>box(0,0,6.3,50.8,.3,'#453e32',ink,.5));
    plane(u,n,at(x-2.6,y+25.4),()=>box(0,0,5.2,6.3,.3,'#312f2c',ink,.5));
    plane(u,d,at(x,y,6.3),()=>{
      box(-2.6,-25.4,5.2,50.8,.3,'#51493e',ink,.47);
      for(const dx of [-1.27,1.27])range(20,i=>{
        const dy=-24.13+i*2.54;
        box(dx-.79,dy-.79,1.58,1.58,.19,'#181910','#cfac60',.19);
      });
    });
  }
  if(key==='zero'&&!back) {
    for(const [y,width] of [[12.4,11.4],[41.4,7.7],[54,7.7]]) {
      plane(d,n,at(16,y-32.5-width/2,-depth-2.8),()=>{
        box(0,0,width,2.8,.22,'#b2a991',ink,.21);
        path([[.55,.37],[width-.55,.37],[width-.55,1.66],[width-1.16,2.39],[1.16,2.39],[.55,1.66]],
          '#3c3529',ink,.15);
        line(1.3,1.37,width-1.3,1.37,'#dac59b',.53);
      });
    }
    for(const x of [-12.77,-10.23])range(20,j=>{
      const y=-24.13+j*2.54;
      const a=at(x,y,-2.3),b=at(x,y,-9.5);
      line(...a,...b,ink,p.scale*.96);line(...a,...b,'#dfb257',p.scale*.56);
      disc(...b,p.scale*.33,'#ffedba',null);
    });
  }
}
function plugShape(point,axis,usb,inserted) {
  const angle=Math.atan2(axis[1],axis[0]);
  group(...point,()=>{
    const d=usb?6.9:4.95, length=usb?16:13;
    const w=usb?6:3.4,l=(usb?12:5.4)*(1-inserted);
    if(l>.03) {
      box(-l,-w,l,w*2,.24,wash(-l,-w,-l,w,'#8f8e80','#eeeada','#b7ac8e'),ink,.43);
      if(usb&&l>8)for(const y of [-3,3])box(-7.6,y-1,2.58,2,.14,'#464438',ink,.22);
      if(!usb)for(const y of [-2,2])line(-l,y,-.05,y,'#9c865f',.45);
    }
    box(0,-d+1,length,2*d,1.24,'#9d8966',ink,.51);
    box(0,-d,length,2*d-1,1.34,wash(0,-d,0,d,'#af9a78','#f6ecd6','#e4d6bd'),ink,.43);
    line(1.3,-d+.17,1.3,d-.9,ink,.32);
    path('M4 0H11M7 0L8 -2H10M8 0L9 2H11',null,'#645844',.35);
    disc(11,0,.56,ink,null);disc(10,-2,.37,ink,null);
    range(4,i=>box(length+i*1.34,-2.9+i*.2,1.46,5.9-i*.4,.31,'#e9ddc1',ink,.37));
  },angle,Math.hypot(...axis));
}
function cord(scene,p,focus,external) {
  const {ctx,frameHits,time}=scene;
  const {plugPos,usb,leadScale:s,microAxis:a,usbAxis:b,wire,bend,turn}=p;
  const tail=add(plugPos,a.map(x=>x*18)),end=add(usb,b.map(x=>x*21));
  const span=Math.min(Math.hypot(tail[0]-bend[0],tail[1]-bend[1])*.51,s*42);
  const lead=new Path2D();
  if(!external) {
    lead.moveTo(...tail);
    lead.bezierCurveTo(...add(tail,a.map(x=>x*23)),bend[0]-span*wire*(1-focus),bend[1]-span,...bend);
  }else{
    lead.moveTo(...bend);
    const slack=scene.view.upright?(1-wire)*(1-focus)*(1-p.side):0;
    const arc=add(end,b.map(x=>x*55));
    const curve=between(arc,[end[0]+15*s,bend[1]+5*s],slack);
    lead.bezierCurveTo(bend[0]+span*(wire+slack)*(1-focus),bend[1]+span*(1-slack),...curve,...end);
  }
  const width=Math.max(2.5,s*4.15);
  paint(lead,null,ink,width+1.05);
  paint(lead,null,'#c6b18e',width);
  paint(lead,null,'#f8edd4',width*.64);
  paint(lead,null,'#b19b73',width*.145);
  if(external)plugShape(usb,b,true,smooth(.56,1,turn));
  else plugShape(plugPos,a,false,smooth(.86,1,wire));
  if(!time&&!scene.selected) {
    const tip=external?usb:plugPos;
    frameHits.push(['lead',(x,y)=>{
      ctx.save();ctx.resetTransform();ctx.lineWidth=Math.max(14,width);
      const hit=ctx.isPointInStroke(lead,x,y);
      ctx.restore();
      return hit||Math.hypot(x-tip[0],y-tip[1])<=16;
    }]);
  }
}
function leader(scene,key,origin,x,y) {
  const {ctx,view,labels}=scene;
  const el=labels[key],width=el.offsetWidth;
  const inset=view.small||view.short?17:42;
  x=constrain(x,inset+width/2,view.w-inset-width/2);
  el.style.transform='translate('+Math.round(x-width/2)+'px,'+Math.round(y-22)+'px)';
  const color=scene.hover===key?red:'#514536';
  const pad=view.small?10:14;
  const dx=(origin[0]>x?1:-1),dy=origin[1]>y?1:-1;
  const near=Math.abs(origin[0]-x)<width*.5+7;
  const end=near?[x,y+dy*pad]:[x+dx*(width/2+3),y];
  const mid=near?[end[0],end[1]+dy*7]:[end[0]+dx*9,end[1]];
  ctx.save();
  path([origin,mid,end],null,color,.91);
  disc(...origin,view.small?1.65:2.26,color,paper,.74);
  ctx.restore();
}
function notes(scene,p,dimension) {
  const {parts:a}=p;
  const {w,h,upright,small}=scene.view;
  const label=(key,x,y,s,t)=>leader(scene,key,a[key].at(x,y),s,t);
  const offset=small?12:18;
  if(upright) {
    const side=small?61:108, edge=w-side;
    label('upper',-85,-91,side+(small?33:52),a.upper.center[1]-32*p.scale);
    const lowerY=a.lower.center[1]-4*p.scale-(h<640?11:0);
    const cardY=a.storage.center[1]-7;
    const zeroY=Math.max(a.zero.center[1]+16,cardY+45);
    label('lower',84,8,edge,lowerY);
    label('storage',0,1,side+40,cardY);
    label('zero',-6,6,side+1,zeroY);
    label('adapter',1,-7,edge,Math.max(a.adapter.center[1]-47*p.scale,lowerY+45));
    leader(scene,'lead',p.plugPos,w*.389,a.zero.center[1]+49*p.scale);
    label('panel',-92,27,side-6,Math.max(zeroY+45,a.panel.center[1]-11*p.scale));
    label('mat',88,115,edge,a.mat.center[1]+39*p.scale);
    label('acrylic',-70,127,side-10,a.acrylic.center[1]+7*p.scale);
    label('wood',-87,151,side,a.wood.center[1]+95*p.scale);
    const s=a.panel;
    if(!small)dimension(s.at(105,-148.35),s.at(105,148.35),-offset,'296.7 mm',12,true);
  }else if(scene.view.short){
    label('wood',-97,-151,155,h*.32);
    label('acrylic',-72,123,Math.max(235,w*.36),h-65);
    label('mat',-56,-135,Math.max(239,w*.378),h*.203);
    label('panel',-24,134,w*.53,h-69);
    label('storage',0,0,w*.55,h*.14);
    label('zero',-1,-11,a.zero.center[0],a.storage.center[1]-29);
    label('upper',91,-65,w-52,h*.34);
    label('lower',50,26,w-52,h*.7);
    leader(scene,'lead',p.bend,a.panel.at(105,0)[0]+39,h*.568);
    label('adapter',-8,9,w*.708,h-69);
  }else{
    label('wood',-97,-151,w*.222,h*.239);
    label('acrylic',-72,123,w*.306,h*.862);
    label('mat',-56,-135,w*.385,h*.183);
    label('panel',-24,134,w*.508,h*.828);
    label('storage',0,0,a.storage.center[0]-93,h*.171);
    label('zero',-1,-11,a.zero.center[0]+27,a.storage.center[1]+39);
    label('upper',-100,-53,a.upper.at(-115,0)[0]-79,h*.116);
    label('lower',50,26,w*.862,h*.72);
    leader(scene,'lead',p.bend,(a.panel.at(105,0)[0]+p.bend[0])/2+7,h*.575);
    label('adapter',-8,9,w*.706,h*.813);
    const s=a.panel;
    dimension(s.at(-105,-148.35),s.at(105,-148.35),-14,'210 mm',12);
    dimension(s.at(105,-148.35),s.at(105,148.35),-14,'296.7 mm',12);
  }
}
function measure(scene,p,dimension) {
  const key=scene.selected,part=p.parts[key];
  const {small,upright}=scene.view;
  const font=small?11:13,margin=small?14:22;
  if(key==='lead'){
    type('Micro-USB',p.plugPos[0]+23,p.plugPos[1]-25,font,blue);
    type('USB-A',p.usb[0]+12,p.usb[1]+29,font,blue);return;
  }
  const {at,w,h}=part;
  if(['panel','mat','storage','zero','acrylic'].includes(key)) {
    const a=w/2,b=h/2;
    const dim=(start,end,d,str,flip=false)=>dimension(at(...start),at(...end),d,str,font,flip);
    if(key==='storage') {
      dim([-a,-b],[-a,b],margin,h+' mm');
      dim([a,-b],[-a,-b],margin,w+' mm',true);
    }else if(key==='zero') {
      dim([a,-b],[a,b],margin,h+' mm');
      dim([-a,-b],[a,-b],margin,w+' mm',true);
    }else{
      dim([-a,b],[a,b],margin,w+' mm');
      dim([a,-b],[a,b],-margin,h+' mm');
    }
    if(key==='mat')type('A5',...at(),small?13:18,blue);
    if(key==='panel') {
      const left=at(-a,0)[0];
      for(const [x,y,str] of [[-48,-131,'E-paper'],[socket[0],12,'40 pins'],[21,126,'Flex']]){
        const target=at(x,y), offset=small?6:17;
        const tx=left-offset,ty=target[1]-10;
        path([target,[tx+3,ty]],null,blue,.9);
        disc(...target,1.95,blue,paper,.65);
        type(str,tx,ty-6,font,blue,'right');
      }
    }
  }else{
    const text=({wood:'A4',adapter:'USB-A',upper:'Hanging slot',lower:'Cable channel'})[key];
    if(key==='wood')type(text,...at(),upright?16:20,blue);
    else{
      const point=key==='adapter'?at(23,0,-7):key==='upper'?at(0,-52):at(106,17);
      const y=key==='upper'?at(-w/2,-h/2)[1]-17:
        Math.max(at(w/2,h/2)[1],at(-w/2,h/2,-part.depth)[1])+23;
      const end=[point[0]-14,y];
      path([point,end,add(end,[-16,0])],null,blue,1);
      disc(...point,2.4,blue,paper,.7);type(text,end[0]-22,end[1],font,blue,'right');
    }
  }
}

export function drawFrame(scene,t,slide,dimension) {
  const {ctx,hover,selected}=scene,focus=smooth(0,1,scene.open);
  const p=framePose(scene,t,slide,focus),a=p.parts;
  const guide=(start,end,...keys)=>{
    if(focus>=1||Math.hypot(start[0]-end[0],start[1]-end[1])<3||t>7.12)return;
    const hot=keys.includes(hover);
    ctx.save();ctx.globalAlpha=(1-focus)*(hot?1:.78);
    ctx.setLineDash(hot?[3,4]:[1.7,4]);
    line(...start,...end,hot?red:'#a54c33',hot?1.72:1.02);
    ctx.restore();
  };
  const draw=(key,render)=>{
    ctx.save();
    if(selected&&selected!==key)ctx.globalAlpha=1-focus*.949;
    if(render)render();else plate(scene,a[key],selected===key?focus:0);
    ctx.restore();
  };
  const hide=selected&&focus>0?selected:null;
  const show=(key,render)=>{if(key!==hide)draw(key,render)};
  const cable=ext=>show('lead',()=>cord(scene,p,0,ext));
  const pins=(x,y)=>guide(a.panel.at(socket[0]+x,socket[1]+y,6.3),
    a.zero.at(-11.5+x,y,-10.5),'zero','panel');
  if(p.back) {
    const stack=['wood','acrylic','mat','panel'];
    for(const [i,key] of stack.entries()){
      show(key);
      if(i===3)break;
      for(const x of [-101,101])for(const y of [-144,144])
        guide(a[key].at(x,y,key==='wood'?-24:0),a[stack[i+1]].at(x,y),key,stack[i+1]);
    }
    if(p.plug<1){pins(-1.27,-24.13);pins(1.27,24.13)}
    if(p.insert<.9)guide(a.storage.at(0,7.5),a.zero.at(0,-32.5),'storage','zero');
    show('storage');show('zero');
    if(p.wire<1)guide(p.port,p.plugPos,'zero','lead');
    if(p.seat<1)cable(false);
    if(p.seat<1) {
      for(const x of [-105,105]){
        guide(a.upper.at(x,-104),a.panel.at(x,-144),'panel','upper');
        guide(a.lower.at(x,34),a.panel.at(x,144),'panel','lower');
      }
      for(const x of [-95,95])guide(a.upper.at(x,131),a.lower.at(x,-27),'upper','lower');
      guide(a.lower.at(111,17.7),p.bend,'lead','lower');
    }
    show('upper');show('lower');
    if(p.side>0){cable(true);show('adapter')}
    else{show('adapter');cable(true)}
  }else{
    // The wood lip and bevel surround the same panel after the half turn.
    cable(true);show('adapter');
    for(const key of ['upper','lower','panel','mat'])show(key);
    ctx.save();ctx.globalAlpha=mix(1,.17,smooth(.45,1,p.turn));show('acrylic');ctx.restore();
    show('wood');
  }
  if(hide==='lead')draw('lead',()=>{cord(scene,p,focus,false);cord(scene,p,focus,true)});
  else if(hide)draw(hide);
  if(p.turn===1&&p.sync<1&&!scene.reduced) {
    const [w,h]=aperture.map(n=>n*p.scale);
    const [x,y]=scene.view.frame.center;
    const f=1-p.sync;
    box(x-w/2,y-h/2,w,h,0,wash(x,y-h/2,x,y+h/2,'#b0a88542','#9679490d'),null);
    if(f>0)box(x-w/2,y-h/2+h*f,w,1,0,'#6448324d',null);
  }
  const alpha=scene.labels.panel.hidden?0:(1-smooth(.01,.39,t))*(1-smooth(.05,.42,focus))*smooth(.87,1,slide);
  scene.scaleMark.style.opacity=alpha;
  if(alpha>0) {
    scene.scaleMark.style.width=p.scale*100+'px';
    ctx.save();ctx.globalAlpha=alpha;notes(scene,p,dimension);ctx.restore();
  }
  if(focus>.76) {
    ctx.save();ctx.globalAlpha=smooth(.76,1,focus);measure(scene,p,dimension);ctx.restore();
  }
}
