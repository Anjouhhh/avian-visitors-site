import {between, mix, add} from './engraving.js';
import {constrain, frameBeats, smooth} from './motion.js';
import {surfaces, socket, outlet} from './frame-art.js';

const rad=Math.PI/180;
const move=(o,a,k)=>[o[0]+a[0]*k,o[1]+a[1]*k];

// Right, down, and out of the back of the frame. Rotate the entire stack
// on the same axes, including the pins, cable exit and registration lines.
function axes(yaw,pitch,roll,scale) {
  const c=Math.cos(yaw*rad),s=Math.sin(yaw*rad),b=Math.sin(pitch*rad);
  const i=Math.cos(roll*rad)*scale,j=Math.sin(roll*rad)*scale,v=Math.cos(pitch*rad);
  const u=[i*c,i*s*b+j*v], d=[-j*c,i*v-j*s*b], n=[s*scale,-c*b*scale];
  return {u,d,n,scale,back:c>=0};
}

export function frameLayout(v) {
  const {w,h,small,upright,short}=v;
  const top=small?107:upright?115:short?67:Math.max(102,w*.072);
  const bottom=h-(small?198:upright?231:short?58:86);
  const height=upright?Math.min((bottom-top)*.74,(w-100)*1.36):Math.min(bottom-top,w*.59);
  const scale=height/317.5;
  const center=[w*(small?.535:upright?.5:.675),bottom-height/2];
  const left=center[0]-115.5*scale;
  const stationScale=upright?
    Math.min((w-100)/278,(bottom-height-top-16)/207):
    Math.min((left-(short?254:w<1140?165:198))/321,h/363);
  const stationCenter=upright?[w*.53,top+stationScale*94]:
    [left-173*stationScale, h*.401];
  const edge=small?22:upright?46:Math.max(45,w*.052);
  const field=[upright?edge:short?265:Math.max(320,w*.244),top+57,w-edge,bottom];
  return {center,scale,stationCenter,stationScale,field};
}

function placement(key,center,basis,depth) {
  const [w,h]=surfaces[key];
  const {u,d,n,scale,back}=basis;
  const at=(x=0,y=0,z=0)=>move(move(move(center,u,x),d,y),n,z);
  return {key,center,u,d,n,w,h,scale,depth,back,at};
}

function detailView(v,key) {
  const {w,h,upright,small}=v;
  const l=upright?20:Math.min(160,w*.16),r=upright?w-20:w*.65;
  const top=small?111:100;
  const bottom=upright?h-(small?262:335):h-99;
  const [width,height]=key==='lead'?[150,102]:key==='zero'?[73,44]:
    key==='storage'?[19,15]:key==='adapter'?[78,62]:surfaces[key];
  const scale=Math.min((r-l-36)/(width+height*.15),(bottom-top-33)/(height+width*.19));
  return {center:[(l+r)/2,(top+bottom)/2],scale};
}

export function framePose(scene,t,slide,focus) {
  const v=scene.view,{w,h,small,upright}=v,final=v.frame;
  const {selected,lift,pan,reduced}=scene;
  const stage=frameBeats.map(([a,b],i)=>{
    if(reduced)return Number(t>(a+b)/2);
    const u=constrain((t-a)/(b-a));
    const contact=smooth(0,.89,u);
    return i>=6?smooth(0,1,u):contact+.008*Math.sin(Math.PI*constrain((u-.89)/.11));
  });
  const [acrylic,mat,panel,insert,plug,wire,close,turn,sync]=stage;
  const beginClose=reduced?close:smooth(5.92,6.43,t);
  const seat=reduced?close:smooth(6.4,7.13,t);
  const tuck=reduced?turn:smooth(7.04,8.4,t);
  const settle=reduced?plug:smooth(2.05,6.63,t);
  const wideScale=v.short?Math.min((w-210)/830,(h-145)/500):Math.min((w-277)/774,(h-199)/552);
  const openScale=upright?Math.min((w-35)/432,(h-(small?242:301))/695):wideScale;
  const left=v.short?216:Math.max(263,w*.219),right=w-(v.short?90:Math.max(56,w*.06));
  const span=upright?1:constrain(((right-left)/openScale-181)/608,.82,1.36);
  // Keep the back covers out of the sight line until the Pi and lead
  // are in place. In portrait the assembly starts nearly horizontal.
  const tilt=upright?seat:settle;
  const yaw=mix(mix(upright?0:48,31,tilt),180,turn);
  const pitch=mix(mix(upright?65:14,23,tilt),0,turn);
  const roll=upright?mix(21,0,settle):0;
  const scale=mix(mix(openScale,Math.min((w-(small?62:206))/(upright?321:391),(h-(small?270:210))/462),settle),final.scale,tuck);
  const basis=axes(yaw,pitch,roll,scale);
  const gaps=upright?[93,79,87,151,139]:[129,115,151,214,209].map(n=>n*span);
  // Moving the loose stack together keeps the object in view as each gap closes.
  const glazingZ=6+gaps[0]*(1-acrylic);
  const matZ=glazingZ+2+gaps[1]*(1-mat);
  const panelZ=matZ+4+gaps[2]*(1-panel);
  const zeroZ=panelZ+10.5+gaps[3]*(1-plug);
  const backZ=zeroZ+13+(gaps[4]+(upright?46:52)*settle)*(1-seat);
  const openCenter=upright?[w*.516,(h+(small?103:105)-(small?145:183))/2]:
    [(left+right)/2,h*.492];
  const center=between(between(openCenter,[w*(upright?.5:.54),h*(upright?.453:.46)],settle),final.center,tuck);
  center[0]+=(1-slide)*w;
  const mid=mix(backZ/2,0,tuck);
  const world=(x,y,z)=>move(move(move(center,basis.u,x),basis.d,y),basis.n,z-mid);
  const parts={};
  const place=(key,point,depth,angles=[yaw,pitch,roll],k=scale)=>{
    let [a,b,r]=angles;
    if(!reduced) {
      const f=(1-smooth(0,.37,t))*(1-focus);
      const gain=(point[1]/h-.5)*-1.47;
      point=add(point,[pan[0]*gain*f,(pan[1]*gain-lift[key]*5)*f]);
    }
    if(selected===key) {
      const target=detailView(v,key);
      point=between(point,target.center,focus);
      k=mix(k,target.scale,focus);
      a=mix(a,key==='zero'?155:key==='adapter'?-27:20,focus);
      b=mix(b,key==='adapter'?32:key==='zero'?38:22,focus);
      r=mix(r,key==='zero'?90:key==='storage'?-90:0,focus);
      if(key==='adapter')point=move(point,axes(a,b,r,k).u,8*focus);
    }
    return parts[key]=placement(key,point,axes(a,b,r,k),depth);
  };
  place('wood',world(0,0,28),28);
  place('acrylic',world(0,0,glazingZ),2);
  place('mat',world(0,0,matZ),2);
  place('panel',world(0,0,panelZ),4);
  const zeroX=socket[0]+11.5,zeroY=socket[1];
  place('zero',world(zeroX,zeroY,zeroZ),1.6);
  const slotY=zeroY-32.5;
  place('storage',world(zeroX,slotY+mix(upright?-51:-62,4.4,insert),zeroZ-1),1);
  const separation=(1-beginClose)*(upright?45:36);
  place('upper',world(0,-44.375-separation*.5,backZ),10);
  place('lower',world(0,114.375+separation*.5,backZ),10);
  const amp=upright?1.3:1.04;
  const brickOpen=upright?world(136,34,zeroZ+8):world(-27,211,zeroZ+23);
  const space=final.center[0]-115.5*final.scale;
  const brickEnd=upright?[small?space*.57+5:space*.61,final.center[1]+final.scale*96]:
    [final.center[0]-final.scale*169,final.center[1]+final.scale*121];
  // In portrait, carry the adapter down the outside edge, keeping the
  // socket, both pin rows and the panel visible throughout insertion.
  const side=upright&&!reduced?smooth(.44,1.65,t)*(1-smooth(4.12,5.62,t)):0;
  const brickScale=mix(openScale*amp*(1-.28*side),upright?Math.min(final.scale*.67,(space-21)/78):final.scale*.84,tuck);
  let brickStage=between(brickOpen,add(center,[scale*(upright?23:98),scale*(upright?231:212)]),settle);
  if(upright&&!reduced) {
    const rightEdge=Math.min(w-(small?15:39)-openScale*29,center[0]+scale*206);
    const bottomEdge=Math.min(h-(small?171:213),world(115.5,158.75,0)[1]+scale*51);
    const across=smooth(.76,1.85,t),down=smooth(1.85,4.22,t);
    const corner=[mix(brickOpen[0],rightEdge,across),mix(brickOpen[1],bottomEdge,down)];
    brickStage=between(corner,brickStage,smooth(4.01,5.58,t));
  }
  const brick=place('adapter',between(brickStage,brickEnd,tuck),14,[-24,33,9-106*side],brickScale);
  const port=world(zeroX+16,zeroY+21.5,zeroZ-3);
  const gap=(upright?49:42)*(1-wire);
  let plugPos=move(port,basis.u,gap);
  let usb=brick.at(23+27*(1-turn),0,-7);
  const free=upright?between(world(111,149,zeroZ+2),add(plugPos,[81*scale,-11*scale]),side):world(38,109,zeroZ+2);
  let bend=between(free,world(...outlet,zeroZ+4),wire);
  if(!reduced&&lift.lead) {
    const rise=[0,-lift.lead*5*(1-smooth(0,.37,t))*(1-focus)];
    plugPos=add(plugPos,rise);bend=add(bend,rise);usb=add(usb,rise);
  }
  let leadScale=scale, microAxis=basis.u, usbAxis=brick.u;
  if(selected==='lead'){
    const goal=detailView(v,'lead'),p=goal.center,s=goal.scale;
    plugPos=between(plugPos,add(p,[-66*s,-24*s]),focus);
    usb=between(usb,add(p,[-56*s,28*s]),focus);
    bend=between(bend,add(p,[59*s,0]),focus);
    leadScale=mix(scale,s,focus);
    microAxis=between(basis.u,[s,.14*s],focus);
    usbAxis=between(brick.u,[s,-.09*s],focus);
  }
  return {parts,scale,port,plugPos,usb,bend,microAxis,usbAxis,leadScale,
    insert,plug,wire,seat,turn,side,sync,back:basis.back};
}
