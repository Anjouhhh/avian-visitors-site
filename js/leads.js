import {ink, paint, paper, group, range, top, front, block, body, wash, path, line, disc, box, clipped, hatch, stipple, type, project, add, mix} from './engraving.js';

const rubber = ['#373632','#535047','#41413e','#292a28','#272725','#45443f'];
const ivory = ['#9e8969','#ebdabc','#e0cea4','#9c8a69','#998564','#cdbd99'];
export function tongue(usbA, inserted) {
  const l=(usbA?12:6.7)*(1-inserted);
  if(l<.05)return;
  const plate=wash(0,0,8,8,'#aba791','#eee7d1','#c7bfa6');
  if(usbA) {
    block(-l,-6,-2.25,l,12,4.5,plate,'#afa693','#ada691',.39);
    top(0,0,2.25,()=>{
      if(l>7) for(const y of [-3,3])box(-6.7,y-1,2.9,2,.16,'#464438',ink,.24);
      line(-l,0,0,0,'#615748',.21);
    });
    front(0,6,2.25,()=>{
      if(l>5) box(-4.7,1.3,2,1.4,.14,'#756952',ink,.22);
      line(-l+.15,.4,-.26,.4,paper,.26);
    });
  }else {
    block(-4.15,-l,-1.24,8.3,l,2.48,plate,'#b1ac99','#777466',.33);
    top(0,0,1.24,()=>{
      for(const x of [-3.45,3.45])line(x,-l,x,0,'#665b47',.24);
    });
  }
}
export function plugA() {
  body(0,-7.3,-3.55,19.6,14.6,7.1,1.62,'#4c4b45',rubber,.4);
  top(0,0,3.56,()=>{
    line(1.2,-6.9,1.2,6.9,ink,.46);
    box(3.1,-5.4,12.7,10.8,1.9,'#373733','#868174',.26);
    // Raised USB trident
    path('M13 0H5 M9 0L7 -2.49H5 M11 0L9 2.49H7',null,'#b5ad91',.47);
    disc(13,0,.85,'#b5ad91',null);disc(5,-2.49,.57,'#b5ad91',null);
    box(6.3,1.84,1.32,1.3,0,'#b5ad91',null);
    path('M4 0L6 -1V1Z','#b5ad91',null);
  });
  front(0,7.3,3.55,()=>{
    line(1.2,0,1.2,7.1,ink,.54);
    range(6,i=>line(5+i*1.79,1.25,5+i*1.79,5.81,'#827b69',.34));
  });
  range(6,i=>{
    const r=3.12-i*.29;
    block(19.6+1.44*i,-r,-r,1.54,r*2,r*2,'#545349','#383633','#242521',.36);
  });
}
export function plugC() {
  body(-6,0,-3.5,12,19,7,1.6,'#f4ecd7',ivory,.4);
  top(0,0,3.51,()=>{
    line(-5.8,1.5,5.8,1.5,'#776b56',.3);
    box(-5.1,2.42,10.2,14.6,1.41,null,'#938871',.21);
    group(0,10,()=>type('USB-C',0,0,2.14,'#695f4b'),-Math.PI/2);
  });
  for(let i=0;i<4;i++) {
    const r=3.4-i*.46;
    block(-r,19+1.25*i,-r,2*r,1.35,2*r,'#e5dcc5','#aca28e','#8d8166',.33);
  }
}
export function capsule() {
  // Aluminium spring clip and hinge
  const clip=path('M1 3L4.5 1L7.3 3L6 9L11.5 17L10.4 18L6 15L5 23L3.4 24L2 22Z',
    wash(2,6,8,7,'#696051','#d2cbb4','#625a49'),ink,.42);
  hatch(clip,0,0,12,23,1.3,'#1c1b1870');
  path('M4 4L5.2 6L7.8 1L9.5 2L6.4 10L5.4 16L5 23H4',null,ink,.53);
  disc(5.82,10,1.94,'#b0ab97',ink,.47);disc(5.82,10,.81,ink,null);
  box(-4,0,8,17.2,2.2,wash(-4,0,4,0,'#302c26','#69665d','#282723'),ink,.52);
  box(-3.1,16.55,6.2,2.43,.69,'#615950',ink,.47);
  for(let i=0;i<5;i++)box(-2.2+i*.17,19+i*1.12,4.4-i*.34,1.25,.46,'#474137',ink,.38);
  line(-2.4,8,-2.4,15.8,'#c4bda6',.44);
  line(-3.9,13.8,3.83,13.8,ink,.72);
  // Foam has a porous, broken highlight and a softer, stippled edge.
  const foam=path('M-8.1 -2C-9.8 -13 -6.3 -17 -.72 -17.1C6.34 -17.57 9.24 -11.63 8.36 -4Q8.69 7.2 1.21 7.7Q-8.56 8.14 -8.1 -2Z',
    wash(-8,-14,7,3,'#645e50','#403d36','#292824'),ink,.51);
  stipple(foam,-9,-18,18,26,1100,'#decba670',.46);
  stipple(foam,-9,-18,18,26,660,'#211f1ccf',.66);
  clipped(foam,()=>stipple(foam,-7,-16,8,14,200,'#eee5c560',.49));
}
export const wireEnd = project(28.2,0);
export const powerEnd=project(0,24);
const sheath=(d,pale=false)=>{
  const w=pale?3.96:2.58;
  path(d,null,ink,w);
  path(d,null,pale?'#d9c9a7':'#534f45',w-.98);
  group(-.16,-.36,()=>path(d,null,pale?'#fff4d6':'#a39b83',pale?.96:.39));
};
export function powerCord(brick,end,portrait) {
  if(portrait){
    const p=add(brick,project(-26,9,0));
    const a=add(p,[-7,-2.25]);
    sheath('M'+a+' C'+add(a,[-30,-10])+' '+add(end,[-28,24])+' '+end,true);
    group(...p,()=>{
      range(6,i=>{
        const r=4-i*.37;
        block(-1.4*i-1.3,-r,-r,1.52,r*2,r*2,'#ede3ca','#bdaf94','#807763',.29);
      });
    });
    return;
  }
  const p=add(brick,project(26,0,-7));
  const s=add(p,[7,2.25]), t=end;
  const q=Math.max(p[1]+28,t[1]+20);
  const mid=s[0]+11;
  const d='M'+s+' C'+add(s,[32,9])+' '+[mid+23,q]+' '+[mid,q]+' S'+add(t,[-23,20])+' '+t;
  sheath(d,true);
  // Re-stroke just the crossing, leaving the bend continuous.
  clipped(box(t[0]-21,t[1]-3,26,q-t[1]-5,0,null,null),()=>{
    sheath('M'+[mid,q]+' C'+[mid-23,q]+' '+add(t,[-23,20])+' '+t,true);
  });
  group(...p,()=>{
    range(6,i=>{
      const r=4-i*.37;
      block(i*1.4,-r,-r,1.52,r*2,r*2,'#ede3ca','#bdaf94','#807763',.29);
    });
  });
}
function tangent(lower) {
  const angle=mix(.31,2.45,lower);
  return [Math.cos(angle)*16,Math.sin(angle)*16];
}
export function insideCord(end,exit,lower) {
  const k=Math.min(1,Math.hypot(end[0]-exit[0],end[1]-exit[1])/11);
  const approach=tangent(lower).map(n=>-n*k*.56);
  sheath('M'+end+' C'+add(end,[12*k,4*k])+' '+add(exit,approach)+' '+exit);
}
export function micCord(start,coil,mic,relax,lower,portrait) {
  // Draw one continuous route. The slack is taken up by spreading the turns.
  const [cx,cy]=coil, rx=(portrait?19:28)+4*relax, ry=rx*.52;
  const angle=.24;
  const point=(x,y)=>[cx+x*Math.cos(angle)-y*Math.sin(angle),cy+x*Math.sin(angle)+y*Math.cos(angle)];
  const a=point(-rx*.56,ry*.85+5.7), end=add(mic,[0,23.7]);
  const handle=tangent(lower);
  sheath('M'+start+' C'+add(start,handle)+' '+add(a,[-20,-9])+' '+a);
  group(cx,cy,()=>{
    for(let i=0;i<5;i++) {
      const oval=new Path2D();
      oval.ellipse(Math.sin(i*6)*2,5.8-2.95*i,rx-i*.34,ry-i*.32,i*.034,0,Math.PI*2);
      const w=2.66;
      paintWire(oval,w);
    }
    group(3,-ry-3,()=>{
      const band=box(-3,-5.2,6,17.2,1.2,'#75674a',ink,.52);
      hatch(band,-3,-6,7,19,.73,'#cbbb8f',.43,.22);
      line(-2.16,-4,-2.16,10,ink,.29);line(2,-4,2,11,ink,.29);
    },-.05);
    // Paired undulating marks denote the omitted metres.
    group(-4,ry-1,()=>{
      range(2,i=>group(i*3.6,0,()=>{
        const d='M-1.5 -10 C-6 -3 5 2 0 10';
        path(d,null,paper,3.16);path(d,null,ink,.68);
      }));
    },.28);
  },angle);
  const b=point(rx-1,-4);
  const out=Math.max(b[0]+5,end[0]+4);
  sheath('M'+b+' C'+[out+17,b[1]-7]+' '+add(end,[0,21])+' '+end);
}
function paintWire(p,w) {
  paint(p,null,ink,w);paint(p,null,'#49463d',w-1.03);
  group(-.16,-.4,()=>paint(p,null,'#b7ab8e',.38));
}
