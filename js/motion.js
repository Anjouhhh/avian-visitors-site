import {project, mix, between, add} from './engraving.js';
import {origin} from './case.js';
import {usbY} from './board.js';
import {powerEnd, wireEnd} from './leads.js';

export const stationEnd=8.15;
const stationBeats=[
  [.12,1.14,'inserting microSD'],
  [1.19,2.32,'connecting microphone'],
  [2.37,3.77,'seating board'],
  [3.81,5.00,'closing lid'],
  [5.05,5.97,'fitting microphone'],
  [6.03,6.98,'connecting power'],
  [7.01,stationEnd,'starting station']
];
export const frameStart=stationEnd+.88;
// Each operation has its own reversible interval, in seconds on Plate II.
export const frameBeats=[
  [.12,1.00,'seating the acrylic','lifting the acrylic'],
  [1.03,1.84,'fitting the window mat','lifting the window mat'],
  [1.88,2.91,'seating the display','lifting the display'],
  [2.97,3.70,'inserting frame microSD','removing frame microSD'],
  [3.77,4.81,'connecting 40 pins','releasing 40 pins'],
  [4.87,5.89,'routing micro-USB','unrouting micro-USB'],
  [5.92,7.13,'joining the back plates','lifting the back plates'],
  [7.16,8.37,'powering the frame','disconnecting power'],
  [8.40,9.20,'syncing the print','clearing the print']
];
export const beats=[...stationBeats,
  [stationEnd,frameStart,'moving to the frame','returning to station'],
  ...frameBeats.map(([a,b,...captions])=>[a+frameStart,b+frameStart,...captions])
];
export const duration=beats.at(-1)[1];
export const constrain=(n,a=0,b=1)=>Math.max(a,Math.min(b,n));
export function smooth(a,b,x) {
  const t=constrain((x-a)/(b-a));
  return t*t*(3-2*t);
}
function mechanism(i,t,reduced) {
  const [a,b]=stationBeats[i];
  if(reduced || i===6)return smooth(a,b,t);
  const travel=smooth(a,b-(b-a)*.14,t);
  const settle=Math.sin(Math.PI*constrain((t-a)/(b-a)*5-4));
  return travel+[.013,.009,.006,.003,.009,.012][i]*settle;
}
export function layout(w,h) {
  const upright=w/h<1.02, small=w<620 && upright;
  const short=!upright&&h<560;
  const margin=small?16:38;
  const s=upright ? Math.min((w-2*margin)/242,(h-(small?225:277))/374) :
    short?Math.min((w-225)/373,(h-130)/259):Math.min((w-152)/365,h/288);
  const spread=upright?0:constrain((w/s-396)*.24,0,44);
  const y=upright ? ((small?102:111)+h-(small?132:179)+s*134)/2 :
    short?h*.5+s*78:h*.771;
  const home=[short?(w+172)/2:w*(upright?.493:w<1140?.522:.511),y];
  const finalScale=upright?Math.min((w-2*margin)/202,(h-(small?190:150))/427):
    Math.min((w-206)/311,h/288);
  const final=[upright?w*.457:w*.525, upright?(small?83:98)+finalScale*102:Math.max(h*.313,91+finalScale*58)];
  return {w,h,home,y,s,finalScale,final,upright,small,short,spread};
}

// All component origins are expressed in the same projected millimetres.
// Each plug has shared endpoints with its socket and its flexible cable.
export function pose(view,time,reduced,hover,parallax) {
  const {upright:u, spread, home, s, final, finalScale}=view;
  const [insert,connect,lower,close,tuck,power,push]=stationBeats.map((_,i)=>mechanism(i,time,reduced));
  const shift=smooth(3.01,5.99,time), follow=smooth(3.83,6.94,time);
  const k=(1-smooth(0,.33,time))*(reduced?0:1);
  const offset=(key,factor)=>[parallax[0]*factor*k, (parallax[1]*factor-hover[key]*2.15)*k];
  const scale=mix(s,finalScale,follow)*(1-.105*follow*(1-push));
  const center=between(home,final,follow);
  const base=offset('base',.24);
  const boardZ=mix(u?89:95,12,lower);
  const board=add(project(...origin,boardZ),offset('board',.85));
  const lid=add(project(0,0,mix(u?192:180,15.4,close)),offset('lid',1.44));
  const slot=add(board,project(-.38,27.75,-1));
  const cardGap=mix(u?35:55+spread*.47,-13.12,insert);
  const card=add(add(slot,project(-15-cardGap,-5.5,.49)),offset('card',1.11));
  const usb=add(board,project(88,usbY,5.61));
  const aGap=mix(u?24:51,0,connect);
  const a=add(add(usb,project(aGap+12*(1-connect),0)),offset('mic',1));
  const powerPort=add(board,project(11.2,57,3.45));
  const cGap=mix(u?44:37,0,power);
  const c=add(add(powerPort,project(0,cGap+6.7*(1-power)+3.4*power)),offset('power',.7));
  const notch=project(59,34.3,17);
  const plugTail=add(a,wireEnd);
  const exit=between(plugTail,notch,smooth(2.21,3.66,time));
  const powerUnit=add(between(u?[-39,78]:[-131-spread*.7,-59],u?[-40,64]:[-116,-14],shift),offset('power',.7));
  const coil=add(between(u?[86,31]:[123+spread,-17],u?[46,60]:[78,49],shift),offset('mic',1));
  const hoodRest=u?[102,-54]:[113,mix(-16,-30,smooth(1140,1270,view.w))];
  const cradle=between(u?[103,-208]:[122+spread,-144],hoodRest,shift);
  const hood=add(cradle,offset('hood',1.29));
  const mic=add(add(cradle,[-5.7,mix(u?80:75,9.5,tuck)]),offset('mic',1));
  return {time, insert,connect,lower,close,tuck,power,push,shift,follow,scale,center,
    base,board,lid,slot,card,usb,aGap,a,powerPort,cGap,c,notch,plugTail,exit,powerUnit,coil,hood,mic,
    powerTail:add(c,powerEnd),upright:u};
}
