import {ink, paper, blue, group, range, random, top, front, side, block, body, wash, hatch, box, path, disc, type, line, stipple} from './engraving.js';

export const holes=[[3.5,3.5],[61.5,3.5],[3.5,52.5],[61.5,52.5]];
export const usbY = 56-29.1;
const gold='#d6a954', brass='#9c712e', pcb='#356054', silk='#eee2b5';
const tin='#ddd8c5', graphite='#363634';
const metal=()=>wash(0,0,12,16,'#b7b7a7','#fff8e4','#d4d0bd');
const shadow=(x,y,w,d)=>top(x,y,1.62,()=>box(-.8,0,w+1,d+1.3,.6,'#1926229e',null));

function etch() {
  const rng=random(9823);
  top(0,0,1.6,()=>{
    box(.55,.55,83.9,54.9,2.8,null,'#ded18393',.21);
    for(const [u,v,dx,dy,n] of [[3,10,14,18,9],[8,41,17,-18,7],[36,6,16,12,11],[40,24,18,16,10],
      [35,35,13,15,8],[10,5,16,14,13],[54,26,10,-14,8],[11,47,8,-13,8],[43,9,18,19,6]]) {
      range(n,i=>{
        const x=u+i*.61, y=v+i*.19;
        const k=Math.min(dx,Math.abs(dy))*.6;
        const edges=[[x,y],[x,y+dy*.23],[x+k,y+dy*.23+Math.sign(dy)*k],
          [x+dx,y+dy*.23+Math.sign(dy)*k],[x+dx,y+dy]];
        path(edges,null,'#152e28ae',.48);
        path(edges,null,i%3?'#acaa65':'#e2b874',.18);
        disc(x,y,.31,brass,ink,.1);
      });
    }
    range(230,()=>{
      const x=1.5+rng()*63, y=1.5+rng()*53;
      disc(x,y,.22+rng()*.13,'#18382f',rng()<.5?'#dab363':'#93a685',.14);
    });
    for(const [x,y] of holes) {
      disc(x,y,3,gold,ink,.24);
      disc(x,y,2.7,null,silk,.22);
      range(8,i=>disc(x+Math.cos(i*Math.PI/4)*2.2,y+Math.sin(i*Math.PI/4)*2.2,.29,brass,ink,.12));
      disc(x,y,1.35,'#191c1a',ink,.3);
      disc(x,y+.42,1.04,'#b2a581',null);
    }
    for(const [t,x,y,s] of [['Raspberry Pi 5',34,9,2.6],['HDMI0',25.8,46.8,1.45],['HDMI1',39.2,46.8,1.45],
      ['5V',9,46,1.5],['BAT',17.8,46.5,1.2],['PCIe',4,10,1.3],['FAN',59,10,1.25],['PoE',64,38,1.2],
      ['CAM / DISP 0',53,33.7,1.24],['J8   GPIO',13,8.2,1.4],['U2',17.8,20,1.1],['C17',31.2,41.6,1.1],
      ['IO',56,13,1.3],['J2',4,33,1.42],['C4',39,12,1.2]]) type(t,x,y,s,silk,'center','bold');
    for (const x of [47.8,54.9]) box(x,35.4,5.8,17.8,.6,null,silk,.24);
    box(18,14.5,19.4,19.4,.7,null,silk,.29);
    path('M18 14.5h2.8L18 17.3Z',silk,null);
    range(4,i=>line(1,45+i*.76,4.2,45+i*.76,silk,.34));
  });
}
function passive(x,y,orientation,kind) {
  top(x,y,2,()=>group(0,0,()=>{
    box(-1.19,-.55,2.45,1.48,.21,'#142621',null);
    box(-1.04,-.62,2.08,1.14,.12,tin,ink,.15);
    box(-.62,-.62,1.24,1.14,.06,[graphite,'#b48752','#abac95'][kind],ink,.13);
    line(-.55,-.49,.55,-.49,'#fff6ce99',.18);
  },orientation*Math.PI/2));
}
function packageIC(x,y,w,d,name,sub,silver=false) {
  shadow(x,y,w,d);
  block(x,y,1.6,w,d,1.1,silver?'#234335':graphite,'#1c211f','#1a1d1a');
  if(silver) {
    block(x+.8,y+.8,2.69,w-1.6,d-1.6,1.1,metal(),'#acaa97','#8c8876');
  }
  top(x,y,silver?3.8:2.71,()=>{
    const color=silver?'#464338':'#dcd6b9';
    const p=box(1.32,1.32,w-2.64,d-2.64,.45,null,silver?'#766750':'#b4bcac',.17);
    stipple(p,0,0,w,d,185,silver?'#4e433142':'#c4bb9e3b',.16);
    disc(1.92,1.98,.42,color,null);
    type(name,w/2,d*.43,Math.min(w*1.37/name.length,d*.28),color,'center','bold');
    type(sub,w/2,d*.63,Math.min(w*1.38/sub.length,d*.125),color);
    if(silver) {
      type('ARM',w/2,d*.77,1.55,color);
      line(1.32,d-1.8,w-1.35,d-1.8,'#fffdf5',.24);
      for(let i=0;i<4;i++)line(2.8+i,2,2+i,2.8,'#988b73',.2);
    }
  });
}
function post(x,y) {
  block(x-.37,y-.37,4.1,.74,.74,6.1,'#fff3bb',gold,brass,.19);
  front(x-.31,y+.38,10.05,()=>line(0,0,0,5.9,'#fff0b2',.23));
}
function headers() {
  shadow(7.1,1,50.8,5.08);
  block(7.1,.96,1.6,50.8,5.08,2.54,'#3c3a33','#26251f','#302a22');
  for(const y of [2.23,4.77]) range(20,i=>{
    const x=8.37+i*2.54;
    top(x,y,4.15,()=>box(-1.24,-1.24,2.48,2.48,.46,null,'#151613',.21));
    post(x,y);
  });
  block(62.1,39,1.6,5.08,5.08,2.54,graphite,'#20201d','#181b19');
  range(4,i=>post(63.37+(i%2)*2.54,40.27+Math.floor(i/2)*2.54));
}
function ribbon(x,y,n) {
  shadow(x,y,4.7,n);
  block(x,y,1.6,4.7,n,2.7,tin);
  top(x,y,4.3,()=>{
    range(22,i=>line(.4,1+i*(n-2)/21,4.5,1+i*(n-2)/21,brass,.23));
    box(1.3,-.2,2.5,n+.4,.2,'#34322d',ink,.2);
    line(2.2,.4,2.2,n-.4,'#87857a',.6);
    box(.45,.22,3.8,.92,.12,tin,ink,.23);box(.45,n-1.14,3.8,.92,.12,tin,ink,.23);
  });
}
function socket(x,y,pins) {
  const w=2+pins*1.3;
  block(x,y,1.6,w,4.3,4.8,'#f7edd3','#d2c9b0','#bcb197');
  top(x,y,6.4,()=>{
    box(.7,.43,w-1.4,3.44,.24,'#695c4c');
    range(pins,i=>box(1.45+i*1.3,1.34,.51,1.65,.15,gold,null));
    box(w*.26,3.3,w*.48,1.6,.2,tin);
  });
}
function jack(x,w,isPower) {
  const h=isPower?3.7:3.4;
  shadow(x-w/2,49,w,8);
  block(x-w/2,49,1.6,w,8,h,metal(),'#dddac8','#81796c',.34);
  top(x,49,1.6+h,()=>{
    line(-w*.49,7.2,w*.49,7.2,ink,.27);
    for (const s of [-1,1]) {
      box(s*2-.75,2,1.5,.63,.13,ink,null);
      line(s*2,2.6,s*2,4.7,'#837660',.21);
    }
  });
  front(x,57,1.6+h,()=>{
    if(isPower) box(-4.35,.36,8.7,2.98,1.4,'#24231e',ink,.2);
    else path('M-3.45 .4H3.45V1.86L2.55 3H-2.55L-3.45 1.86Z','#332d28',ink,.2);
    box(-w*.31,h*.48,w*.62,.54,.26,isPower?'#c4bdaf':gold,null);
  });
}
function tower(y,ethernet=false,insert=graphite) {
  const w=ethernet?21.6:17.2, d=ethernet?16.4:14.3, h=ethernet?13.6:15.8;
  const x=88-w, t=y-d/2;
  shadow(x,t,w,d);
  block(x,t,1.6,w,d,h,metal(),'#c6c2af','#ada591',.43);
  top(x,t,h+1.6,()=>{
    const edge=box(.62,.62,w-1.24,d-1.24,.38,null,'#837865',.27);
    hatch(edge,0,0,w,4,.76,'#564f4344',.8,.22);
    line(w-1.5,0,w-1.5,d,ink,.32);
    for(const b of [3,d-3]) {
      group(w-10,b,()=>{
        path('M.1 -1.25H6V1.25H.1l-.6-.52V-.8Z','#a39c88',ink,.21);
        line(.3,-.87,5.3,-.87,'#ede6d2',.48);
        line(1.1,.44,5.5,.44,ink,.19);
      });
    }
    for(const yy of [1,d-2]) box(2,yy,1.65,1,.18,'#514e42',ink,.21);
    line(0,1.6,0,d-1.6,'#fff6d6',.51);
    if(ethernet) type('10/100/1000',7,d/2,1.62,'#726850');
  });
  front(x,t+d,h+1.6,()=>{
    const p=box(.55,.5,w-1.1,h-1,.2,null,'#706653',.26);
    hatch(p,0,0,w,h,.95,'#45392f52',-.53);
    for(const v of [2.1,h-2.1]) {
      box(2,v-.56,2.8,1.12,.2,'#635c4e',ink,.18);
      box(w-5,v-.67,3.2,1.34,.25,'#665f55',ink,.19);
      line(w-4.6,v-.2,w-1.95,v-.2,'#dfdcc7',.35);
    }
    path([[w*.45,0],[w*.45,h*.38],[w*.33,h*.38],[w*.33,h*.63],[w*.45,h*.63],[w*.45,h]],null,ink,.24);
    line(w-1.1,0,w-1.1,h,ink,.31);
  });
  side(88,t+d,h+1.6,()=>{
    if(ethernet) {
      path('M2 2.4H14.4V9.8H11.4V12.2H5V9.8H2Z','#272721');
      range(8,i=>line(4.1+i*1.16,2.7,4.1+i*1.16,5.65,gold,.48));
      for(const b of [1.2,12.45]) box(b,10.7,2.65,1.83,.22,b<2?'#868f56':gold);
    } else {
      for(const z of [1.3,9.05]) {
        box(.71,z,12.86,5.55,.46,'#242423',ink,.38);
        box(1.45,z+.53,11.4,2.31,.28,insert,'#b5ac95',.18);
        range(4,i=>line(3.4+i*2.48,z+2.15,3.4+i*2.48,z+2.8,gold,.74));
        line(.75,z+5.29,13.35,z+5.29,paper,.31);
      }
    }
  });
}
export function board() {
  // Slot under the left edge
  block(-.38,21,-2.12,14.5,13.5,2.12,tin,'#88836f','#514738');
  front(-.38,34.5,0,()=>line(.4,1.1,12,1.1,ink,.78));
  body(0,0,0,85,56,1.6,3,wash(5,2,72,47,'#648976',pcb,'#547962'), '#254738',.46);
  front(0,56,1.6,()=>line(3,1.15,82,1.15,'#c1a863',.24));
  etch();
  const gen=random(281);
  for(const [x,y,cols,rows,rot] of [[8,10,5,3,1],[2,28,3,3,0],[8,35,3,4,0],[11,16,4,6,1],
    [19,11,6,2,0],[16,35,2,4,1],[38.5,13,3,5,1],[28,42,6,2,1],[38,32,3,5,0],[44,4,5,2,0],
    [44,26,7,3,1],[57.3,18,3,7,0],[29,45,3,2,0],[61,9,4,2,1],[60,32,3,4,1],[65,12,2,5,1]]) {
    range(cols,i=>range(rows,j=>{
      if(gen()>.17) passive(x+i*(rot?1.64:2.72),y+j*(rot?2.65:1.54),rot,Math.floor(gen()*3));
    }));
  }
  headers();
  socket(56,3.4,4);
  ribbon(1.2,11.6,14.7);
  packageIC(18.9,15.25,17.6,17.6,'BCM2712','BROADCOM',true);
  packageIC(20,35.1,14.9,9.5,'SDRAM','8 GB');
  packageIC(44,13.3,12,12.4,'RP1','I/O');
  packageIC(8,26,7.8,7.8,'DA9091','PMIC');
  for(const y of [37.6,42.7]) {
    block(-.45,y-1.57,1.6,4,3.14,2.7,tin);
    top(1.1,y,4.31,()=>disc(0,0,1,'#64554a',ink,.27));
  }
  for(const x of [48.45,55.55])ribbon(x,36,16);
  jack(11.2,9.8,true);socket(15.62,48.4,2);
  for(const x of [25.8,39.2])jack(x,7.8,false);
  tower(9,false,'#455e7c');
  tower(usbY,false,'#4a4940');
  tower(45.8,true);
}
export const cardOutline='M0 .53L.54 0H4.5V.87H6.43L7.39 0H14.57L15 .44V10.58L14.55 11H4.05L2.78 9.52H.38L0 9.1Z';
export function card() {
  // Reverse side, contact edge on the right. The insertion label is on the back.
  for (const z of [0,-.5,-1]) top(0,0,z,()=>path(cardOutline,'#383534',ink,.21));
  top(0,0,0,cardFace);
}
export function cardFace() {
  path(cardOutline,wash(0,0,11,11,'#59554b','#262726'),ink,.28);
  line(.48,.84,.48,8.74,'#b6b19d',.27);
  box(.96,1.42,6.55,7.49,.4,'#f0dcb4',ink,.14);
  box(.96,1.42,6.55,2.16,.26,'#95432b',null);
  type('microSD',4.24,2.56,1.39,paper,'center','bold');
  type('32',3.72,5.79,3.62,ink,'center','bold');
  type('GB',6.22,6.33,1.39,ink,'center','bold');
  type('HC  I',4.25,7.87,1,blue);
  range(8,i=>{
    const x=(i===2||i===4)?8.22:8.89,y=.58+1.26*i;
    box(x,y,14.79-x,1.03,.18,wash(x,y,14.8,y,'#ac772a','#f0d986','#d99f46'),ink,.1);
    line(x+.51,y+.15,14.48,y+.15,'#fff2bc',.11);
  });
}
