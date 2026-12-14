// Local face coordinates in millimetres. The same engraved surfaces are
// projected onto the moving pieces, their isolated views and the final print.
import {ink, paper, blue, group, range, random, wash, hatch, box, path, paint,
        disc, type, line, stipple, clipped, use} from './engraving.js';
import {cardFace} from './board.js';

const gold='#c8a45f', cream='#eae1bf', green='#31564e', black='#292d29';
const pi=Math.PI;
const metal=()=>wash(0,0,5,11,'#9c9c8c','#fff6de','#c5bfaa','#ede5cb');
export const outer=[231,317.5], boardSize=[296.7,210];
export const aperture=[135.2,191.2];
// Socket centre relative to the panel centre, with the frame hung upright.
export const socket=[-44.4,11.8];
export const outlet=[115.5,132.1];

function ring(w,h,a,b) {
  const cut=new Path2D();
  cut.rect(0,0,w,h);
  cut.rect((w+a)/2,(h-b)/2,-a,b);
  return cut;
}
function rail(length,d,seed) {
  const rand=random(seed);
  const rail=path([[0,0],[length,0],[length-d,d],[d,d]],
    wash(0,0,0,d,'#81512f','#ad7548','#c28c54','#b57841','#87502c'),ink,.6);
  clipped(rail,()=>{
    // Long meandering fibres, with an occasional closed fleck at a knot.
    for(let j=0;j<86;j++) {
      const x=rand()*length-length*.22, y=rand()*d, n=(.06+.63*rand())*length;
      const ripple=rand()*3-1.5;
      path('M'+x+' '+y+' q'+[n*.27,ripple]+' '+[n*.55,0]+' t'+[n*.45,-ripple*.4],
        null,j%3?'#4e2e187d':'#ffe3a583',.08+rand()*.24);
    }
    const x=length*(.22+rand()*.55);
    for(let i=0;i<5;i++) {
      const knot=new Path2D();
      knot.ellipse(x,d*.52,1.6+i*3,.27+i*.47,-.025,0,pi*2);
      paint(knot,i===0?'#60381c96':null,'#5e351279',.23);
    }
    line(0,.85,length,.85,'#efbd78',.85);
    line(0,1.7,length,1.7,'#633b27',.41);
    line(0,d-1.9,length,d-1.9,'#f1c98a',.63);
    line(0,d-1,length,d-1,'#5f3928',.54);
  });
}
function wood() {
  const [w,h]=outer,d=15;
  rail(w,d,99);
  group(w,0,()=>rail(h,d,745),pi/2);
  group(w,h,()=>rail(w,d,12),pi);
  group(0,h,()=>rail(h,d,208),-pi/2);
  box(.2,.2,w-.4,h-.4,.55,null,ink,.8);
  box(d,d,w-2*d,h-2*d,0,null,'#442917',1.2);
}
function glazing() {
  const w=210,h=297;
  const clear=box(0,0,w,h,1,wash(0,0,w,h,'#8ca6b047','#edf6e82e','#b6cbc54a'),'#3c5557',.76);
  box(1.65,1.65,w-3.3,h-3.3,.6,null,'#fffced',1);
  clipped(clear,()=>{
    for(const [x,t] of [[-66,31],[-29,6],[-15,2],[76,19],[103,4],[125,1]]) {
      path([[x,h],[x+t,h],[x+t+148,0],[x+148,0]],'#fffef0a4',null);
      line(x,h,x+148,0,'#73928f60',.5);
    }
    for(let i=0;i<6;i++)line(5,45+4*i,25+i*2,5,'#44647476',.38);
    for(let i=0;i<6;i++)line(w-5,h-45-4*i,w-25-i*2,h-5,'#44647476',.38);
  });
}
function windowMat() {
  const w=210,h=297,[a,b]=aperture;
  const mat=ring(w,h,a,b);
  paint(mat,wash(0,0,160,330,'#fff8e5','#e7dcc3','#f6edd8'),ink,.63);
  stipple(mat,0,0,w,h,22500,'#6c573a33',.47);
  const l=(w-a)/2,t=(h-b)/2;
  box(l-1,t-1,a+2,b+2,.25,null,'#fffbee',1.54);
  line(l,t,l+a,t,'#716552',1.2);
  line(l,t,l,t+b,'#746958',.95);
  box(l-2.2,t-2.2,a+4.4,b+4.4,.5,null,'#9f876374',.45);
  line(l,t,l-2,t-2,ink,.3);line(l+a,t,l+a+2,t-2,ink,.3);
  line(l,t+b,l-2,t+b+2,ink,.3);line(l+a,t+b,l+a+2,t+b+2,ink,.3);
}

function hole(x,y,r) {
  disc(x,y,r,gold,ink,.26);
  disc(x,y,r*.78,'#655539',cream,.17);
  disc(x,y,r*.54,'#201f1b',ink,.24);
  disc(x,y+.32,r*.37,'#ae9b78',null);
}
function traces(x,y,length,n,rise,dir=1,pitch=.9) {
  range(n,i=>{
    const yy=y+i*pitch, off=i*pitch*.49;
    const points=[[x,yy],[x+dir*(length*.27+off),yy],
      [x+dir*(length*.27+off+Math.abs(rise)),yy+rise],[x+dir*length,yy+rise]];
    path(points,null,'#142c29a0',pitch*.58);
    path(points,null,i%5?'#b9b4788c':gold,pitch*.24);
    disc(x,yy,pitch*.33,gold,ink,.1);
  });
}
function chip(x,y,w,h,label) {
  box(x+.6,y+.9,w,h,.5,'#1b2e28',null);
  for(const side of [x-.7,x+w-.1]) {
    for(let i=1;i<h-.3;i+=.96)box(side,y+i,1,.42,.09,cream,ink,.11);
  }
  box(x,y,w,h,.53,'#373a34',ink,.28);
  box(x+.45,y+.45,w-.9,h-.9,.49,null,'#c3baa2',.14);
  disc(x+1.27,y+1.27,.32,cream,null);
  if(label)type(label,x+w/2,y+h/2,Math.min(2,w*1.37/label.length),cream);
}
function resistors(x,y,n,m,seed) {
  const ran=random(seed);
  range(m,j=>range(n,i=>{
    if(ran()<.2)return;
    const a=x+3.02*i,b=y+1.82*j;
    box(a,b,2.33,1.18,.17,'#d0bd9f',ink,.18);
    box(a+.4,b,1.54,1.18,.12,ran()<.5?'#32312b':'#ab8158',ink,.14);
  }));
}
function contacts(x,y,isSocket) {
  if(isSocket)box(x-2.6,y-25.4,5.2,50.8,.48,'#4e4940',ink,.38);
  for(const u of [-1.27,1.27])range(20,j=>{
    const v=y-24.13+j*2.54;
    if(isSocket) {
      box(x+u-1.09,v-1.09,2.18,2.18,.32,'#292922',ink,.22);
      box(x+u-.62,v-.62,1.24,1.24,.13,gold,ink,.17);
    }
    disc(x+u,v,isSocket?.39:1,isSocket?ink:gold,ink,.15);
    if(!isSocket)disc(x+u,v,.48,'#dcd7bc',ink,.23);
  });
}
function panelBack() {
  const w=210,h=boardSize[0], x=w/2+socket[0], y=h/2+socket[1];
  const board=box(0,0,w,h,2.6,wash(0,0,w,h,'#3d514b','#222e2c','#364440'),ink,.87);
  stipple(board,0,0,w,h,22600,'#eee6ad16',.71);
  box(1.2,1.2,w-2.4,h-2.4,2,null,'#b6b597',.36);
  for(const u of [3,h-3])for(const v of [3,w-3])hole(v,u,2.26);
  // Rear tactile buttons, test pads and a pair of Qw/ST connectors.
  for(let j=0;j<4;j++) {
    const a=28.95+50.7*j;
    box(a-4.1,1,8.2,8,.8,'#bdb08f',ink,.48);
    disc(a,5,2.54,black,cream,.35);
    type('ABCD'[j],a,13,3.1,cream);
    traces(a-3,16,31,3,12,1,.7);
  }
  for(const a of [60,80]) {
    box(a,7,12,6,.3,cream,ink,.44);
    box(a+1,8,10,4,.4,'#7b6b54',ink,.2);
    range(4,i=>line(a+2.5+i*2.2,8,a+2.5+i*2.2,10.6,gold,.76));
  }
  group(0,0,()=>{
    type('INKY',104,51,18,cream,'center','bold','Georgia,serif');
    type('I M P R E S S I O N',105,64,4.9,cream);
    line(62,71,148,71,cream,.39);
    type('13.3″   /   SPECTRA 6',105,78,4.2,cream);
    type('1600 × 1200',105,87,3.1,'#d7be80');
  });
  const rand=random(334);
  for(let i=0;i<140;i++) {
    const a=8+rand()*192,b=96+rand()*120;
    disc(a,b,.57,'#1a2523','#ad9e6d',.22);
  }
  traces(x+4,y-20,100,18,-27);
  traces(x-4,y+3,42,15,24,-1);
  traces(x+6,y+1,127,20,26);
  for(let i=0;i<22;i++) {
    const xx=71+i*.94;
    path([[xx,y+23],[xx,191+i*.38],[xx+31,222+i*.38],[xx+31,244]],null,'#acb18488',.35);
  }
  box(x-6,y-32.5,56,65,3,null,cream,.48);
  box(x-6,y-32.5,30,65,3,null,'#d7c78e',.3);
  for(const u of [x,x+49])for(const v of [y-29,y+29])hole(u,v,2.6);
  contacts(x,y,true);
  type('1',x-6.9,y-24,2.8,cream);
  type('40',x+7,y+24,2.7,cream);
  type('GPIO',x+13,y-19,3.1,cream);
  type('ZERO',x+12,y+3,3.5,cream);
  type('SPI / I²C',x+35,y+12,3,cream);
  for(const [a,b] of [[120,103],[135,218],[147,240],[13,155],[19,201],[62,246]])resistors(a,b,5,4,a);
  chip(127,126,12,9,'U1');chip(168,188,8,9,'U3');
  chip(120,229,11,9,'U2');chip(36,243,9,9,'U4');
  // A bonded flex wraps around the panel edge. It never leaves its socket.
  const flex=box(107,h-38,39,38,1,wash(107,260,146,260,'#aa5521','#e8ac55','#b3682b'),ink,.49);
  hatch(flex,107,h-38,39,38,.99,'#53280e9c',0,.36);
  box(104,h-43,45,10,.65,'#dad2b5',ink,.65);
  range(36,i=>box(106.5+i*1.12,h-42,.78,6,.1,gold,ink,.2));
  box(105,h-37,43,2.97,.36,black,ink,.34);
  box(110,h-13,33,6,.42,'#e2ae6887','#edcd7b',.47);
  type('FPC   01',126,h-10,3,'#552b17');
  for(const a of [38,62,171]) {
    box(a,267,13,9,.44,'#393a35',ink,.5);
    line(a+1,268,a+12,268,cream,.4);
    resistors(a,279,4,3,a);
  }
  type('PIM774',35,287,4,cream);
}
function panelFront() {
  const h=boardSize[0];
  box(0,0,210,h,2,'#253631',ink,.7);
  box(.6,6,208.8,284.7,.67,'#514f43',ink,.4);
  box(3.6,9,202.8,270.4,.3,wash(0,0,200,h,'#f8f2dc','#eee7d4','#f7f2e1'),ink,.38);
  for(const y of [3,h-3])for(const x of [3,207])hole(x,y,2);
}
function section() {
  // Oblique break in the face shows which side of the factory assembly is which.
  panelBack();
  const cut=(y)=>[[0,0],[210,0],[210,y-36],[0,y]];
  path(cut(134),'#191d1b',ink,.5);
  path(cut(131),'#c68742',ink,.5);
  path(cut(129),'#e2d6ae',ink,.44);
  clipped(path(cut(126),null,null),panelFront);
  type('Spectra 6',105,48,11,ink,'center','normal','Georgia,serif');
  type('E-PAPER   /   13.3″',105,63,4.3,blue);
  ['#25231f','#f9f6e5','#caaa44','#a3472f','#376453','#364d78'].forEach((col,i)=>
    disc(72.5+i*13,79,3.9,col,ink,.4));
}

// The original v16 backing is split 70 mm below its centre, across the
// two alignment tongues. The relief on the lower print is original artwork.
function backing(upper) {
  const h=upper?228.75:88.75,w=231;
  const d=upper?
    'M0 13A13 13 0 0 1 13 0H218A13 13 0 0 1 231 13V228.75H213.3V243L211 246.75H207V228.75H24V246.75H20L17.7 243V228.75H0Z':
    'M0 0H17.7V18H24V0H207V18H213.3V0H231V59H219V65.2H231V75.75A13 13 0 0 1 218 88.75H13A13 13 0 0 1 0 75.75Z';
  const plate=path(d,wash(0,0,w,h,'#64716c','#455550','#586763'),ink,.81);
  clipped(plate,()=>{
    hatch(plate,-2,0,w+5,h+20,1.57,'#26332db3',.58,.29);
    hatch(plate,-2,0,w+5,h+20,4.71,'#f9e5b45c',.58,.22);
    stipple(plate,0,0,w,h,w*h*.22,'#141e2059',.61);
    const y=upper?6.8:-15;
    box(6.8,y,w-13.6,h+8.2,10.5,null,'#243832',1.33);
    box(7.7,y+.9,w-15.4,h+6.4,10.3,null,'#bbbd9c',.6);
    for(const a of [10.5,220.5])line(a,upper?17:2,a,upper?h:h-17,'#25312dd4',.32);
    path('M0 0H231V'+h+'H0Z',null,'#20261f',1.17);
    if(upper) {
      group(w/2,56,()=>{
        const hole='M-2.5 8.8V0a2.5 2.5 0 0 1 5 0V8.8a5 5 0 1 1-5 0Z';
        disc(0,7,14.1,null,'#cccea573',.52);
        path(hole,'#202721','#d8cea5',1.12);
        line(-1.4,1,-1.4,9,'#6a765e',.62);
        type('↑',0,-15,8,cream);
      });
      for(const x of [17.7,207]) {
        box(x,228.75,6.3,18,.3,'#36423c',ink,.76);
        range(6,i=>line(x+.44,231+2.47*i,x+5.8,231+2.47*i,'#aaad8d',.39));
      }
    }else{
      box(215,58,19,8,.92,'#222822',ink,.6);
      line(215,57.7,231,57.7,'#bac09f',.73);
      group(115,48,()=>{
        type('AVIAN VISITORS',0,-6,9.3,'#232f29','center','normal','Georgia,serif');
        type('AVIAN VISITORS',0,-5.43,9.3,'#92a28f','center','normal','Georgia,serif');
        type('II   /   B I R D P I C',0,6,3.65,'#acb49b');
        for(const side of [-1,1])line(48*side,-6,61*side,-6,'#8e9a83',.42);
      });
    }
  });
  line(0,upper?h:0,231,upper?h:0,'#24241d',.91);
}
function zero(rear) {
  const board=box(0,0,30,65,3,wash(0,0,29,62,'#557c62',green,'#48715e'),ink,.27);
  stipple(board,0,0,30,65,1300,'#c8b86e50',.2);
  box(.48,.48,29.04,64.04,2.7,null,'#a5b78b',.14);
  for(let j=0;j<6;j++)traces(6,6.7+8.61*j,19,9,j%2?3.6:-3.6,1,.44);
  for(const x of [3.5,26.5])for(const y of [3.5,61.5])hole(x,y,2.82);
  contacts(3.5,32.5,!rear);
  if(rear) {
    box(9,1.5,11.85,11.5,.5,null,cream,.25);
    range(8,i=>disc(10+i*1.32,10.7,.47,gold,ink,.1));
    resistors(12,18,4,2,66);
    resistors(6.7,39,4,4,74);
    resistors(20,54,3,3,73);
    group(14,31,()=>{
      type('Raspberry Pi',0,-2,2.05,cream);
      type('ZERO  2  W',0,1.64,2.06,cream);
    },-pi/2);
    for(const y of [12.4,41.4,54]){
      for(const x of [24.4,28])for(const b of [-2.34,2.34])box(x,y+b,1.47,.87,.28,'#dccfb4',ink,.17);
    }
  }else{
    resistors(6.9,15.5,5,3,62);
    resistors(7.1,35,6,2,77);
    resistors(7,55,5,2,22);
    chip(8.5,22,11.8,11.8,'');
    chip(12,41,8.2,9.6,'');
    // The component face is viewed from the opposite side of the PCB.
    const marking=(x,y,draw)=>group(x,y,c=>{c.scale(-1,1);draw()},-pi/2);
    marking(14.4,28,()=>{
      type('RP3A0',0,-1.3,1.9,cream);
      type('AU / 512M',0,1.65,1.05,cream);
    });
    marking(9.5,46,()=>type('ZERO 2 W',0,0,1.35,cream));
    box(8,.31,13,13,.56,metal(),ink,.24);
    for(const x of [9,18])box(x,.6,1.9,4.1,.21,'#4a4841',ink,.17);
    box(11.35,4.2,6.29,8,.18,'#c6beab',ink,.19);
    range(8,j=>line(10+j*1.3,10.2,10+j*1.3,13,gold,.49));
    box(6.8,60.35,16.4,4.4,.26,'#ddd8c4',ink,.29);
    range(18,i=>line(7.7+i*.85,61.2,7.7+i*.85,64,gold,.28));
    box(7,63.2,15.83,1.4,.14,black,ink,.21);
    for(const [u,v,text] of [[21.77,12.4,'HDMI'],[23.8,41.4,'USB'],[23.8,54,'PWR IN']]){
      marking(u-1.27,v,()=>type(text,0,0,1.46,cream));
    }
  }
  for(const [v,length,w] of [[12.4,10,11.4],[41.4,6.24,7.7],[54,6.24,7.7]]) {
    const x=rear?29:31-length;
    box(x,v-w/2,31-x,w,.36,metal(),ink,.27);
    line(30.25,v-w*.45,30.25,v+w*.45,ink,.24);
    if(!rear)for(const a of [-1.8,1.8])box(27,v+a-.51,1.78,1,.22,black,ink,.18);
  }
}
function adapter() {
  for(const y of [12,24.7]){
    box(-16,y-2.1,17,4.2,.55,metal(),ink,.37);
    disc(-12.8,y,.88,'#948669',ink,.24);
    line(-15,y-1.37,0,y-1.37,paper,.34);
  }
  const unit=box(0,0,46,37,4.4,wash(0,0,43,37,'#fff8e4','#e4d9be','#cdbf9f'),ink,.52);
  stipple(unit,0,0,46,37,1450,'#5b493928',.24);
  box(1.2,1.2,43.6,34.6,3.8,null,'#fffce6',.55);
  line(6,.46,6,36.47,'#8d805f',.47);
  type('5 V',24,13,5.3,'#534c3b','center','normal','Georgia,serif');
  type('USB  POWER',24,20,2.77,'#6b6049');
  box(16,25,16,1,.14,'#77694a',null);
  range(4,i=>line(16,28+i,30-i*1.5,28+i,'#7c7059',.26));
}

export const surfaces={
  wood:[231,317.5,wood],acrylic:[210,297,glazing],mat:[210,297,windowMat],
  panel:[210,296.7,panelBack],paper:[210,296.7,panelFront],section:[210,296.7,section],
  upper:[231,228.75,()=>backing(true)],lower:[231,88.75,()=>backing(false)],
  zero:[30,65,()=>zero(true)],components:[30,65,()=>zero(false)],
  storage:[11,15,()=>group(11,0,cardFace,pi/2)],
  adapter:[46,37,adapter]
};
const textures=new Map();
export function face(name,scale,ctx) {
  const [w,h,engrave]=surfaces[name];
  const density=Math.min(Math.ceil(2240/Math.max(w,h)),Math.ceil(Math.max(4,scale)));
  if(textures.get(name)?.density>=density)return textures.get(name);
  const tile=document.createElement('canvas');
  const extra=name==='upper'?19:0, x=name==='adapter'?-17:0;
  const width=w-x+2,height=h+extra+2;
  tile.width=Math.ceil(width*density);tile.height=Math.ceil(height*density);
  const pen=tile.getContext('2d');
  pen.scale(tile.width/width,tile.height/height);pen.translate(1-x,1);
  use(pen);engrave();use(ctx);
  const face={tile,x:x-1,y:-1,width,height,density};
  textures.set(name,face);
  return face;
}
