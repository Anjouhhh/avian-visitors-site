// Anjou's optional links. Leave a URL empty to hide it.
const CONFIG = {
  PERSONAL_SITE_URL: '',
  OPENMONAR_URL: '',
  OTHER_PROJECTS: [] // {label, url}
};

import {Scene} from './scene.js';
import {duration, beats, constrain} from './motion.js';
import {paperSurface} from './engraving.js';
import {Visitors} from './visitors.js';

const $=selector=>document.querySelector(selector);
const parts={
  lid:['Case lid','3D print','142.8 × 68.6 × 22 mm','The lid closes over the board and cable. Its four shallow inlays are printed in a second colour.'],
  board:['Raspberry Pi 5','8 GB','85 × 56 mm  ·  8 GB RAM','The Pi runs BirdNET-Pi and BirdNET. It records the microphone, identifies each call and sends the species name to the collage.'],
  card:['microSD card','32 GB minimum','15 × 11 × 1 mm  ·  32 GB minimum','The card holds Raspberry Pi OS and BirdNET-Pi. It slides into the underside slot, contacts first, with the label facing away from the board.'],
  base:['Case base','3D print','142.8 × 68.6 × 15.4 mm','Four posts support the Pi. The open space at the USB end leaves room for the microphone plug and a notch for its cable.'],
  mic:['USB microphone','Movo M1','Movo M1  ·  USB-A  ·  6 m cable','This omnidirectional lavalier picks up birdsong at the window. Foam softens wind noise. The two wavy marks stand for the rest of the cable.'],
  hood:['Mic mount','Tapered hood','30 × 75 × 31.9 mm','The printed hood holds the microphone close to the window. Its arch leaves the capsule open to sound. The hood is not weatherproof.'],
  power:['Power supply','USB-C','27 W  ·  52 × 52 × 36 mm','The supply powers the Pi through USB-C. It has fixed 17 mm US plug blades and a 1.2 m cable. Its 5.1 V output can deliver 5 A.']
};
const labels={}, reduced=matchMedia('(prefers-reduced-motion: reduce)');
const station=$('#station'), listen=$('#listen'), status=$('#status');
const setMode=value=>{document.body.dataset.mode=value};
const number=key=>String(Object.keys(parts).indexOf(key)+1).padStart(2,'0');
for(const [key,[name,hint]] of Object.entries(parts)) {
  const button=labels[key]=document.createElement('button');
  button.className='part';button.dataset.key=key;button.dataset.hint=hint;
  button.innerHTML='<b>'+number(key)+'</b>'+name;
  button.setAttribute('aria-label','Inspect '+name);
  button.addEventListener('click',()=>inspect(key));
  button.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')scene.setHover(key)});
  button.addEventListener('pointerleave',()=>scene.setHover(null));
  button.addEventListener('focus',()=>{if(button.matches(':focus-visible'))scene.setHover(key)});
  button.addEventListener('blur',()=>scene.setHover(null));
  $('#parts').append(button);
  const item=document.createElement('li');
  item.textContent=({lid:'Printed case lid',base:'Printed case base',board:'Raspberry Pi 5, 8 GB',mic:'Movo M1 USB lavalier and clip',card:'microSD card, 32 GB or more',power:'27 W USB-C supply, US plug'})[key]||name;
  $('#inventory').append(item);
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
  redraw=true;
});
let redraw=true, last=0, travel=null;
scene.reduced=reduced.matches;
paperSurface($('#paper'));
reduced.onchange=()=>{
  scene.reduced=reduced.matches;
  scene.pan=scene.pointer=[0,0];redraw=true;
};
let pendingResize;
window.addEventListener('resize',()=>{
  scene.resize();redraw=true;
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
    $('#part-id').textContent='Part '+number(key)+' / 07';
    $('#part-name').textContent=name;$('#spec').textContent=spec;$('#description').textContent=copy;
  }
  scene.setHover(null);
  setMode(key?'detail':'open');
  $('#parts').inert=station.inert=!!key;
  $('#detail').inert=!key;
  $('#detail').setAttribute('aria-hidden',String(!key));
  if(key)$('#return').focus({preventScroll:true});
  else {
    labels[previous].focus({preventScroll:true});
    if(!scene.open)scene.selected=null;
  }
  fx(true);redraw=true;
}
scene.canvas.onclick=e=>{
  if(travel||scene.time)return;
  inspect(scene.inspecting?null:scene.locate(e.clientX,e.clientY));
};
$('#return').onclick=()=>inspect(null);
window.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!$('dialog[open]'))inspect(null);
});
window.addEventListener('pointermove',e=>{
  if(travel||scene.time||scene.inspecting||e.pointerType!=='mouse')return;
  if(!scene.reduced)scene.pointer=[(e.clientX/innerWidth-.5)*3.3,(e.clientY/innerHeight-.5)*2.8];
  if(e.target===scene.canvas)scene.setHover(scene.locate(e.clientX,e.clientY));
});
scene.canvas.onpointerleave=()=>scene.setHover(null);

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
  travel={forward,start:performance.now(),length:reduced.matches?1100:duration*1000};
  listen.disabled=true;listen.className='busy';
  listen.querySelector('span').textContent=forward?'Assembling':'Taking apart';
  $('#parts').inert=true;
  setMode('moving');fx(true);
};
function animate(now) {
  const prev=scene.time, {forward,start,length}=travel;
  const t=constrain((now-start)/length);
  scene.time=(forward?t:1-t)*duration;
  for(const [,end] of beats)if((prev<end)!==(scene.time<end))fx();
  const stage=beats.find(([,end])=>end>scene.time);
  const message=forward?stage?.[2]:'taking station apart';
  if(message&&status.textContent!==message)status.textContent=message;
  listen.style.setProperty('--progress',100*t+'%');
  if(t<1)return;
  travel=null;
  setMode(forward?'listening':'open');
  listen.className=forward?'back':'';
  listen.querySelector('span').textContent=forward?'Take apart':'Listen';
  listen.disabled=false;
  $('#parts').inert=forward;
  if(forward)visitors.start(scene.view);
  else status.textContent='station disassembled';
}
function frame(now) {
  const dt=Math.min((now-last)/1000,.1);
  last=now;
  if(travel){animate(now);redraw=true}
  if(scene.step(dt)||redraw){
    scene.render(now);redraw=false;
  }else if(!scene.reduced&&!scene.paused&&visitors.active&&now-scene.traceAt>36){
    scene.wave(now);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
