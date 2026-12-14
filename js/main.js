// Anjou's optional links. Leave a URL empty to hide it.
const CONFIG = {
  PERSONAL_SITE_URL: '',
  OPENMONAR_URL: '',
  OTHER_PROJECTS: [] // {label, url}
};

import {Scene} from './scene.js';
import {duration, beats, constrain, stationEnd, frameStart, smooth} from './motion.js';
import {paperSurface} from './engraving.js';
import {Visitors} from './visitors.js';

const $=selector=>document.querySelector(selector);
const stationParts={
  lid:['Case lid','3D print','142.8 × 68.6 × 22 mm','The lid closes over the board and cable. Its four shallow inlays are printed in a second colour.'],
  board:['Raspberry Pi 5','8 GB','85 × 56 mm  ·  8 GB RAM','The Pi runs BirdNET-Pi and BirdNET. It records the microphone, identifies each call and sends the species name to the collage.'],
  card:['microSD card','32 GB minimum','15 × 11 × 1 mm  ·  32 GB minimum','The card holds Raspberry Pi OS and BirdNET-Pi. It slides into the underside slot, contacts first, with the label facing away from the board.'],
  base:['Case base','3D print','142.8 × 68.6 × 15.4 mm','Four posts support the Pi. The open space at the USB end leaves room for the microphone plug and a notch for its cable.'],
  mic:['USB microphone','Movo M1','Movo M1  ·  USB-A  ·  6 m cable','This omnidirectional lavalier picks up birdsong at the window. Foam softens wind noise. The two wavy marks stand for the rest of the cable.'],
  hood:['Mic mount','Tapered hood','30 × 75 × 31.9 mm','The printed hood holds the microphone close to the window. Its arch leaves the capsule open to sound. The hood is not weatherproof.'],
  power:['Power supply','USB-C','27 W  ·  52 × 52 × 36 mm','The supply powers the Pi through USB-C. It has fixed 17 mm US plug blades and a 1.2 m cable. Its 5.1 V output can deliver 5 A.']
};
const frameParts={
  wood:['Wood frame','Mitred corners','A4 insert · portrait','Four mitred rails form a shallow recess. The inner lip holds the clear sheet, mat and display together.'],
  acrylic:['Acrylic','Clear glazing','Transparent face sheet','The clear sheet sits just inside the wooden lip. The mat behind it keeps the display away from the glazing.'],
  mat:['Window mat','Bevelled edge','A4 sheet · A5 opening','A bevelled paper window hides the edges of the panel and leaves a quiet border around the birds.'],
  panel:['Inky Impression','13.3″ · Spectra 6','13.3″ · 1600 × 1200 px · six colours','The glass and driver board arrive bonded together. The amber flex stays attached. A 40-pin socket connects the Pi on the back.'],
  zero:['Pi Zero 2 W','40-pin header','65 × 30 mm · Raspberry Pi Zero 2 W','The second Pi collects the collage over Wi-Fi and writes it to the display. Its two rows of pins plug straight into the back of the panel.'],
  storage:['microSD','Frame system','15 × 11 × 1 mm','This second card holds Raspberry Pi OS and the frame software. It slides into the short end of the Zero.'],
  upper:['Upper back','3D print','Printed backing · upper section','A recessed keyhole supports the frame on the wall. Two tongues align this larger print with the lower section.'],
  lower:['Lower back','Cable outlet','Printed backing · lower section','The lower section meets the upper one below the Pi. A channel at the edge lets the flat power lead leave the frame.'],
  lead:['Flat cable','Micro-USB','USB-A to Micro-USB','The thin lead runs from the PWR IN socket near the camera connector, through the notch and down to the adapter.'],
  adapter:['USB adapter','Frame power','Low-profile USB power supply','A separate adapter powers the frame. Wi-Fi carries the bird records between the two computers.']
};
const parts={...stationParts,...frameParts};
const compact={wood:'Frame',mat:'Mat',panel:'Display',zero:'Zero 2 W',
  upper:'Top plate',lower:'Lower',lead:'Cable',adapter:'Adapter'};
const labels={}, reduced=matchMedia('(prefers-reduced-motion: reduce)');
const station=$('#station'), listen=$('#listen'), status=$('#status');
const setMode=value=>{document.body.dataset.mode=value};
const catalog=key=>key in frameParts?frameParts:stationParts;
const number=key=>String(Object.keys(catalog(key)).indexOf(key)+1).padStart(2,'0');
const onFrame=()=>document.body.dataset.plate==='frame';
const idleMessage=()=>onFrame()?'frame disassembled':'station disassembled';
for(const [key,[name,hint]] of Object.entries(parts)) {
  const button=labels[key]=document.createElement('button');
  button.className='part';button.dataset.key=key;button.dataset.hint=hint;
  button.hidden=key in frameParts;
  button.innerHTML='<b>'+number(key)+'</b><span>'+name+'</span>';
  if(compact[key])button.lastChild.dataset.short=compact[key];
  button.setAttribute('aria-label','Inspect '+name);
  button.addEventListener('click',()=>inspect(key));
  button.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')hover(key)});
  button.addEventListener('pointerleave',()=>hover(null));
  button.addEventListener('focus',()=>{if(button.matches(':focus-visible'))hover(key)});
  button.addEventListener('blur',()=>hover(null));
  $('#parts').append(button);
  const item=document.createElement('li');
  item.textContent=({lid:'Printed case lid',base:'Printed case base',board:'Raspberry Pi 5, 8 GB',mic:'Movo M1 USB lavalier and clip',card:'microSD card, 32 GB or more',power:'27 W USB-C supply, US plug',
    wood:'A4 wooden frame',acrylic:'Clear acrylic sheet',mat:'Mat with A5 opening',panel:'13.3″ Inky Impression, Spectra 6',zero:'Raspberry Pi Zero 2 W with headers',storage:'Frame microSD card',lead:'Flat Micro-USB cable'})[key]||name;
  $(key in frameParts?'#frame-inventory':'#inventory').append(item);
}
for(const {label,url} of [
  {label:"Anjou's site",url:CONFIG.PERSONAL_SITE_URL},
  {label:"OpenMonar",url:CONFIG.OPENMONAR_URL},...CONFIG.OTHER_PROJECTS
]) {
  if(!url)continue;
  const link=document.createElement('a');
  link.textContent=label;link.href=url;$('#links').append(link);
}
let audio=null, sound=false;
function fx(paper=false) {
  if(!sound || !audio)return;
  const t=audio.currentTime, gain=audio.createGain(), length=paper?.21:.064;
  const buffer=audio.createBuffer(1,Math.round(audio.sampleRate*length),audio.sampleRate);
  const data=buffer.getChannelData(0);
  for(let i=0;i<data.length;i++)data[i]=(Math.random()*2-1)*(paper?.65+Math.sin(i*.004)*.33:1);
  const source=audio.createBufferSource(),filter=audio.createBiquadFilter();
  source.buffer=buffer;
  filter.type='bandpass';filter.frequency.value=paper?3400:860;
  filter.Q.value=paper?.5:3;
  gain.gain.setValueAtTime(.0001,t);
  gain.gain.linearRampToValueAtTime(paper?.038:.21,t+(paper?.05:.003));
  gain.gain.exponentialRampToValueAtTime(.0001,t+length);
  source.connect(filter).connect(gain).connect(audio.destination);source.start();
}
$('#sound').onclick=()=>{
  if(!audio && window.AudioContext) audio=new AudioContext();
  if(!audio)return;
  audio.resume();sound=!sound;
  $('#sound').setAttribute('aria-pressed',String(sound));
  $('#sound span').textContent=sound?'Sound on':'Sound off';fx();
};

const scene=new Scene($('#plate'),labels);
const visitors=new Visitors(()=>fx(true),paused=>{
  scene.paused=paused;status.textContent=paused?'listening paused':'listening · simulated';
  invalidate();
});
let redraw=true, last=0, travel=null, queued=false, rested=false, interval=1000/60, waveTimer;
// The loop runs only while something moves. Every change of scene state
// outside frame() goes through wake(), hover() or invalidate().
function wake(){if(!queued){queued=true;requestAnimationFrame(frame)}}
function invalidate(){redraw=true;wake()}
function hover(key){scene.setHover(key);wake()}
const sheets=document.querySelectorAll('[data-sheet]');
function selectPlate(tab) {
  if(travel||scene.inspecting||scene.time||tab.getAttribute('aria-pressed')==='true')return;
  document.body.dataset.plate=tab.dataset.sheet;
  for(const button of sheets)button.setAttribute('aria-pressed',String(button===tab));
  for(const [key,label] of Object.entries(labels))label.hidden=(key in frameParts)!==onFrame();
  $('#parts').setAttribute('aria-label',onFrame()?'Explore the e-ink frame':'Explore the station parts');
  status.textContent=idleMessage();
  scene.changePlate(onFrame());
  fx(true);invalidate();
}
for(const tab of sheets)tab.onclick=()=>selectPlate(tab);
if(location.hash==='#frame')selectPlate($('[data-sheet=frame]'));
scene.reduced=reduced.matches;
paperSurface($('#paper'));
reduced.onchange=()=>{
  scene.reduced=reduced.matches;
  scene.pan=scene.pointer=[0,0];invalidate();
};
let pendingResize;
window.addEventListener('resize',()=>{
  scene.resize();invalidate();
  clearTimeout(pendingResize);
  pendingResize=setTimeout(()=>{
    paperSurface($('#paper'));
    if(visitors.active)visitors.resize(scene.view);
  },95);
});

function inspect(key) {
  if(travel||scene.time)return;
  const previous=scene.selected;
  if(key===previous&&scene.inspecting)key=null;
  if(!key&&!scene.inspecting)return;
  scene.inspecting=!!key;
  if(key) {
    scene.selected=key;
    const [name,,spec,copy]=parts[key];
    $('#part-id').textContent=(onFrame()?'II':'I')+' · Part '+number(key)+' / '+String(Object.keys(catalog(key)).length).padStart(2,'0');
    $('#part-name').textContent=name;$('#spec').textContent=spec;$('#description').textContent=copy;
  }
  hover(null);
  setMode(key?'detail':'open');
  $('#parts').inert=station.inert=!!key;
  $('#detail').inert=!key;
  $('#detail').setAttribute('aria-hidden',String(!key));
  if(key)$('#return').focus({preventScroll:true});
  else {
    labels[previous].focus({preventScroll:true});
    if(!scene.open)scene.selected=null;
  }
  fx(true);invalidate();
}
scene.canvas.onclick=e=>{
  if(travel||scene.time)return;
  inspect(scene.inspecting?null:scene.locate(e.clientX,e.clientY));
};
$('#return').onclick=()=>inspect(null);
window.addEventListener('keydown',e=>{
  if(e.key!=='Escape'||$('dialog[open]'))return;
  if(visitors.zoomed)visitors.zoom(false);
  else inspect(null);
});
window.addEventListener('pointermove',e=>{
  if(travel||scene.time||scene.inspecting||e.pointerType!=='mouse')return;
  if(!scene.reduced)scene.pointer=[(e.clientX/innerWidth-.5)*3.3,(e.clientY/innerHeight-.5)*2.8];
  if(e.target===scene.canvas)scene.setHover(scene.locate(e.clientX,e.clientY));
  wake();
});
scene.canvas.onpointerleave=()=>hover(null);

$('#about').onclick=()=>{$('#about-page').showModal();fx(true)};
for(const dialog of document.querySelectorAll('dialog')) {
  const close=()=>{
    if(dialog.classList.contains('closing'))return;
    dialog.classList.add('closing');
    setTimeout(()=>{dialog.close();dialog.classList.remove('closing')},reduced.matches?0:211);
    fx(true);
  };
  dialog.querySelector('.close').onclick=close;
  dialog.addEventListener('cancel',e=>{e.preventDefault();close()});
  dialog.addEventListener('click',e=>{
    const r=dialog.getBoundingClientRect();
    if(e.target===dialog&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))close();
  });
}
listen.onclick=()=>{
  if(travel||scene.inspecting)return;
  const forward=scene.time===0;
  if(!forward)visitors.stop();
  scene.setHover(null);scene.pointer=[0,0];scene.paused=false;
  const lead=onFrame()&&!reduced.matches?.68:0;
  travel={forward,start:performance.now(),lead,length:reduced.matches?1850:(duration+lead)*1000};
  listen.disabled=true;listen.className='busy';
  listen.querySelector('span').textContent=forward?'Assembling':'Taking apart';
  $('#parts').inert=true;
  scene.selected=null;scene.open=0;
  setMode('moving');fx(true);wake();
};
function animate(now) {
  const prev=scene.time, {forward,start,length,lead}=travel;
  const t=constrain((now-start)/length);
  const cursor=(forward?t:1-t)*(duration+lead)-lead;
  scene.time=Math.max(0,cursor);
  scene.page=cursor<0?smooth(0,lead,-cursor):smooth(stationEnd,frameStart,scene.time);
  if(scene.reduced)scene.page=Number(scene.page>=.5);
  for(const [,end] of beats)if((prev<end)!==(scene.time<end))fx();
  const stage=beats.find(([,end])=>end>scene.time);
  const message=cursor<0?(forward?'moving to station':'returning to frame'):
    forward?stage?.[2]:stage?.[3]||'taking station apart';
  const title=scene.page>=.5?'II · E-ink frame':'I · Window station';
  if($('#name').textContent!==title)$('#name').textContent=title;
  if(message&&status.textContent!==message)status.textContent=message;
  listen.style.setProperty('--progress',100*t+'%');
  if(t<1)return;
  travel=null;
  setMode(forward?'listening':'open');
  listen.className=forward?'back':'';
  listen.querySelector('span').textContent=forward?'Take apart':'Listen';
  listen.disabled=false;
  $('#parts').inert=forward;
  if(forward){
    $('#name').textContent='Window station';
    visitors.start(scene.view);
  }else{
    scene.changePlate(onFrame());
    status.textContent=idleMessage();
  }
  listen.focus({preventScroll:true});
}
function frame(now) {
  queued=false;
  // After a rest, step one ordinary frame, as if the loop had kept running.
  if(!rested&&last)interval=now-last;
  const dt=Math.min((rested?interval:now-last)/1000,.1);
  last=now;
  if(travel){animate(now);redraw=true}
  const moving=scene.step(dt);
  const waving=!scene.reduced&&!scene.paused&&visitors.active;
  if(moving||redraw){
    scene.render(now);redraw=false;
  }else if(waving&&now-scene.traceAt>36){
    scene.wave(now);
  }
  // While listening only the wave changes, on the first frame more than
  // 36 ms after the last trace. Sleep until then instead of every frame.
  rested=!(travel||moving);
  if(!rested)wake();
  else if(waving){
    clearTimeout(waveTimer);
    waveTimer=setTimeout(wake,scene.traceAt+36-performance.now());
  }
}
wake();
