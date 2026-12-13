import {ink, paper, group, range, random, project, top, front, side, body, edge, wash, path, line, disc, box, paint, clipped, hatch, stipple, type} from './engraving.js';
import {holes} from './board.js';

export const origin=[-61.4,-29.3];
const H=15.4, W=142.8, D=68.6, R=7.6;
const wall=['#a28c68','#dec699','#d4b987','#b59a6e','#a68a61','#bfab84'];
const bone=()=>wash(5,0,120,70,'#f9eed0','#e2d2af','#f4e5c6');
const lacquer=['#414947','#6b7b77','#667570','#45504d','#3d4a47','#56625f'];
const openings=[[-50.2,17.5],[-35.6,10],[-22.2,10],[59,7]];

function feather(i) {
  // Four flush plates. The vane is carved with paired ranks of negative strokes.
  const shapes=[
    'M0 17Q-1 15 -3.8 12Q-8.5 3 -5 -8Q-2 -17 1.5 -20Q6 -12 5.7 -4L4.2 -2L5.6 -3Q6 9 0 17Z',
    'M0 17Q-6 14 -7 8L-5 9L-7 6C-10 -7 0 -15 3 -20C5 -18 9 -2 6 6Q4 14 0 17Z',
    'M0 17C-4 14 -10 -1 -5 -11Q-4 -16 0 -20Q4 -17 6 -5L4 -5.2L6.3 -4.5Q10 6 0 17Z',
    'M0 17Q-5 13 -6 5Q-7 -11 -2 -20Q-1 -20 4 -13C10 -1 7 9 0 17Z'
  ];
  const p=path(shapes[i],wash(0,-20,0,16,'#273936','#3f5655','#2a3736'),ink,.28);
  const rnd=random(500+i);
  clipped(p,()=>{
    for(let j=-15;j<21;j+=1.05) {
      for(const s of [-1,1]) {
        const x=s*(9+rnd()*1.5);
        if(j < -9 && i===1)continue;
        const d='M0 '+j+'q'+x*.67+' -3.6 '+x+' '+(-8-rnd()*3);
        path(d,null,'#e6d5ae',rnd()>.89?.81:.32);
      }
    }
    for(let k=0;k<5;k++) {
      const y=k*4-4;
      if(i===3 || (i===2 && k<3)) {
        for(const s of [-1,1]) disc(s*(k%2?3:4),y,1.22,'#f3e2bc',ink,.23);
      }
    }
    stipple(p,-8,-20,16,40,260,'#fff6df72',.23);
  });
  path('M0 21Q-1 1 .6 -16Q-.24 12 .67 21Z','#f2dfb0',ink,.22);
}

function cutouts(lid) {
  for(const [x,w] of openings) {
    const h=x===59?4.8:5.2;
    front(x-w/2,34.3,lid?h:H,c=>{
      const depth=lid?h+.7:4.6;
      c.save();
      c.globalCompositeOperation='destination-out';
      box(0,lid?0:-.51,w,depth,lid?[1.2,1.2,0,0]:[0,0,1,1],'black',null);
      c.restore();
      if(lid) {
        path([[0,h],[0,.95],[.85,0],[w-.82,0],[w,.83],[w,h]],null,ink,.52);
        path([[0,.95],[w-1,.95],[w-1,h],[w,h],[w,.83],[w-.82,0],[.85,0]],'#726349',ink,.22);
        line(-.5,1,-.5,h,'#e7d2aa',.32);
      } else {
        box(.8,-.4,w-1.3,4.4,.6,'#45463c',null);
        path([[0,0],[0,3.36],[.79,4.2],[w-.82,4.2],[w,3.36],[w,0]],null,ink,.55);
        path([[0,0],[0,3.36],[.79,4.2],[w-.82,4.2],[w,3.36],[1.26,3.4],[1.26,0]],'#a9ae99',ink,.27);
      }
    });
  }
}

export function lid() {
  body(-71.4,-34.3,0,W,D,22,R,bone(),wall,.56,.44);
  for(const z of [.7,1.44,20.83])paint(edge(-71.4,-34.3,W,D,R,z),null,z<1?ink:'#f9efd5',.31);
  front(-62,34.3,17,()=>{
    range(3,i=>line(0,i*.53,122,i*.53,'#fcf2d441',.23));
  });
  cutouts(true);
  top(-71.4,-34.3,22,()=>{
    const p=box(1,1,W-2,D-2,R-.7,null,'#9f865f',.3);
    box(1.62,1.62,W-3.24,D-3.24,R-1,null,'#fff2d5',.63);
    box(2.4,2.4,W-4.8,D-4.8,R-1.38,null,'#99795277',.23);
    hatch(p,0,0,W,D,1.1,'#8871493d',.5,.14);
    stipple(p,0,0,W,D,4800,'#4d391b42',.34);
    stipple(p,0,0,W,D,2000,'#fffae9aa',.46);
    range(4,i=>group(29.4+i*28,34.3,()=>feather(i),[.28,.15,-.1,-.26][i]));
  });
}
export function tray() {
  body(-71.4,-34.3,0,W,D,H,R,'#b0b3a0',lacquer,.55,.43);
  paint(edge(-71.4,-34.3,W,D,R,1.15),null,'#222c2a',.36);
  // Rim and recessed floor
  top(0,0,H,()=>{
    box(-70.5,-33.4,W-1.8,D-1.8,R-.6,null,'#efe4bf',.44);
    const p=box(-68.6,-31.5,137.2,63,5.3,wash(-10,-31,3,31,'#414a43','#74796b','#929584'),ink,.57);
    clipped(p,()=>{
      range(30,i=>box(-68.6+i*.41,-31.5+i*.65,137.2,63,5.3,null,'#302b2288',.21));
      const floor=box(-59.4,-15.8,137.2,63,5.3,wash(-10,-15,30,36,'#858774','#c5bf9e'),ink,.4);
      hatch(floor,-60,-16,140,60,.89,'#48382240',-.45,.14);
      box(-58.2,-14.7,134.6,60.3,4.2,null,'#e6d6ac',.43);
      stipple(floor,-60,-17,145,66,2400);
    });
  });
  for(const [a,b] of holes) {
    const x=a+origin[0],y=b+origin[1];
    top(x,y,2.4,()=>{
      disc(1,1,5.6,'#3d392e55',null);
      disc(0,0,4.5,'#737969',ink,.4);
    });
    body(x-3.53,y-3.53,2.5,7.06,7.06,9.5,3.53,'#d6d2ad',lacquer,.34,.7);
    top(x,y,12,()=>{
      disc(0,0,2.24,'#c29852',ink,.36);
      disc(0,0,1.34,'#383933',ink,.22);
      line(-.64,1,.64,1,'#fae0a0',.2);
    });
  }
  // The pegs at the rounded ends receive the lid.
  for(const x of [-65,65])for(const y of [-28,28]) {
    top(x,y,H,()=>{
      disc(0,0,3.1,'#8c9482',ink,.41);
      disc(0,0,2.4,'#e2d6a8',ink,.24);
      disc(0,0,1.58,'#3b3931',ink,.21);
    });
  }
}
export function lip() {
  // Foreground rail occludes the board edge as it lowers.
  front(-63.8,34.3,H,()=>{
    box(0,0,127.6,14,0,wash(0,0,127.6,0,'#6b7b77','#667570'),null);
    range(32,i=>line(0,i*.43,127.6,i*.43,'#30282072',.15));
    line(0,0,127.6,0,ink,.7);
  });
  cutouts(false);
}

export function brick() {
  // The fixed blades project out from the near 52 mm square face.
  body(-26,-18,-26,52,36,52,5.4,metalWhite(),['#a89578','#eee3c9','#e6dbbd','#bbae91','#ac9f85','#d1bfa2'],.53);
  top(-26,-18,26,()=>{
    const p=box(1,1,50,34,4.6,null,'#fff7de',.58);
    stipple(p,0,0,52,36,1200,'#8371553d',.33);
    box(1.7,1.6,48.6,32.8,4,null,'#776b516b',.29);
    line(1,28,51,28,'#80755b',.38);
    line(1,28.6,51,28.6,'#fff4d6',.53);
  });
  front(-21,18,26,()=>{
    const p=box(0,1,42,50,2.5,null,'#947e5c',.36);
    hatch(p,0,0,42,52,1.26,'#3b301620',-.18,.13);
    box(.57,1.59,40.86,48.76,2.15,null,'#fff7dd',.54);
    box(5.5,5.65,31,19,1.76,'#efe4c8','#725f42',.32);
    type('27W',21,32,6.8,'#50493a','center','bold');
    type('USB-C   POWER SUPPLY',21,37.6,2,'#5d5645');
    type('5.1 V   5 A   ·   PD',21,41.2,1.7,'#655d4e');
    line(9,44,33,44,'#83745c',.28);
    range(6,i=>line(11+i*3.78,46,12.6+i*3.78,46,'#76644f',.65));
  });
  side(26,13,26,()=>{
    const p=box(0,0,26,52,0,null,null);
    hatch(p,0,0,26,52,.9,'#473a2733',-.35);
    line(3,0,3,52,ink,.39);
    line(3.6,0,3.6,52,'#fbf2d2',.48);
    range(4,i=>line(20+i,1,20+i,50,'#fff3d449',.44));
  });
  for(const x of [-6.35,6.35]) {
    front(x,18,15.5,()=>box(-1.44,-.73,2.88,7.95,.5,'#5d5547'));
    side(x+.76,35,15.5,()=>{
      box(0,0,17,6.35,.75,wash(0,0,17,5,'#aaa48f','#e2dec8','#757567'),ink,.4);
      disc(3.3,3.17,1.32,'#4d493d',ink,.3);
      line(0,5.93,16.8,5.93,'#686254',.31);
    });
    top(x-.76,18,15.5,()=>box(0,0,1.52,17,.28,paper,ink,.34));
    front(x-.76,35,15.5,()=>box(0,0,1.52,6.35,.48,'#ddd5ba',ink,.3));
  }
}
function metalWhite(){return wash(0,0,52,36,'#f5eedb','#fff9e9','#e5dabe')}

// The 75 mm axis of the hood is vertical. The open front is drawn separately
// so the microphone can slip between it and the inner lining.
export function hoodBack() {
  const crown=[[-15,-15.95,37.5],[15,-15.95,37.5],[15,6,31],[-15,6,31]];
  path(crown.map(p=>project(...p)),bone(),ink,.55);
  const flank=path([[15,-15.95,37.5],[15,-15.95,-37.5],[15,15.95,-37.5],[15,6,31]].map(p=>project(...p)),
    wash(3,-23,20,34,'#8e7955','#c6ac7a'),ink,.49);
  clipped(flank,()=>{
    side(15,16,39,()=>{
      for(let i=0;i<78;i+=.53) line(0,i,32,i,'#3e342864',.16);
      for(let i=-2;i<13;i++) line(i*3.2,0,i*3.2+16,79,'#45372547',.22);
    });
  });
  path([[-15,6,31],[15,6,31],[15,15.95,-37.5],[-15,15.95,-37.5]].map(p=>project(...p)),
    wash(-20,-20,6,40,'#39372a','#62533b','#a28b63'),ink,.52);
  for(let i=1;i<21;i++)line(...project(-14,-15.95+i,37.5-i*.296),...project(14,-15.95+i,37.5-i*.296),'#695a3e55',.2);
  for(let i=1;i<18;i++) line(...project(-14+i*1.35,6,31),...project(-14+i*1.35,15.9,-37.5),'#231e1844',.19);
}
export function hoodFace() {
  // A sloping face with a continuous arch, open at the cable end.
  const a=project(-15,6,31),b=project(-15,15.95,-37.5);
  group(...a,c=>{
    c.transform(.8525,.274,(b[0]-a[0])/68.5,(b[1]-a[1])/68.5,0,0);
    const arch='M4.1 68.5V29A10.9 10.9 0 0 1 25.9 29V68.5';
    path(arch+'H23.35V30A9.38 9.38 0 0 0 4.59 30L4.59 68.5Z','#907b5a',ink,.35);
    const p=path(arch+'H30V0H0V68.5Z',wash(0,0,6,70,'#f4e1bc','#d1b786','#ead4a6'),ink,.51);
    clipped(p,()=>{
      for(let i=.6;i<70;i+=.54)line(0,i,30,i,'#5d472952',.14);
      range(14,i=>line(i*3-6,0,i*3+4,70,'#3d311636',.15));
      path('M3.2 68V29A11.8 11.8 0 0 1 26.8 29V68',null,'#fff3d5',.68);
      box(1,1,28,68,.43,null,'#8a724f',.31);
    });
    for(const x of [5,25]) {
      disc(x,6.15,1.32,'#d2c8ac',ink,.34);line(x-.7,6.83,x+.7,5.47,ink,.33);
    }
  });
}
