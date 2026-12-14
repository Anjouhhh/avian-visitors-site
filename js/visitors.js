import {Collage} from './collage.js';
import manifest from '../assets/birds/manifest.json' with {type:'json'};
const root='assets/birds/';
const collection=document.querySelector('#birds');
const printView=document.querySelector('#print');
const enlarge=document.querySelector('#enlarge');
const fold=document.querySelector('#fold');
const record=document.querySelector('#record');
const tools=document.querySelector('.listen-tools');
const windows=[...document.querySelectorAll('[data-hours]')];
const pause=document.querySelector('#pause');
const popup=document.querySelector('#postcard');
const HOUR=3600000;

// Detached sources keep the files available to a disconnected tab. The
// browser counts these reads as part of page load. Only the visible prints
// request a decode. Each pose loads its AVIF web copy, or the source PNG
// where AVIF does not decode. All requests start at once: Pages multiplexes
// them over HTTP/2 and a local server gets the browser's per-host limit.
// previews.webp holds the 148 px collage stencils, eight to a row in
// manifest order (tools/birds.py).
const load=(image,src,fallback)=>new Promise((resolve,reject)=>{
  image.onload=resolve;
  image.onerror=fallback?()=>{image.onerror=reject;image.src=fallback}:reject;
  image.src=src;
});
async function library() {
  const species=manifest.species.map((s,id)=>({...s,id}));
  const poses=species.flatMap(s=>s.poses), sheet=new Image();
  await Promise.all([
    load(sheet,root+'previews.webp').then(()=>poses.forEach((pose,i)=>{
      pose.stencil={sheet,x:148*(i%8),y:148*Math.floor(i/8)};
    }),()=>{}),
    ...poses.map(pose=>{
      const source=pose.source=new Image();
      source.decoding='async';source.fetchPriority='low';
      return load(source,root+pose.file.replace(/\.png$/,'.avif'),root+pose.file);
    })
  ]);
  performance.mark('birds-ready');
  return species;
}
const chance=()=>Math.random();
const pick=list=>list[Math.floor(chance()*list.length)];
const ago=(time)=>new Date(time).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit',second:'2-digit'});

export class Visitors {
  constructor(print,update) {
    this.assets=library();
    this.print=print;
    this.update=update;
    this.collage=new Collage(collection,s=>this.show(s));
    enlarge.onclick=()=>this.zoom(true);
    fold.onclick=()=>this.zoom(false);
    pause.onclick=()=>this.setPaused(!this.paused);
    document.querySelector('#clear').onclick=()=>{
      this.log=[];
      record.textContent='';this.refresh();
    };
    for(const button of windows)button.onclick=()=>this.filter(Number(button.dataset.hours));
    popup.addEventListener('close',()=>{this.postcard=null});
  }
  hear(species,time) {
    const pose=species.poses[(species.id+(species.id>>1)+this.seed)%2];
    this.log.push({species,time,pose});
  }
  choose() {
    // 38% of draws use the four common species. The other 62% draw
    // uniformly from the entire book, including these four.
    return pick(chance()<.38?this.common:this.species);
  }
  history(now) {
    // Every species gets a turn across the week. Most calls are in daylight,
    // with a morning peak, a quieter afternoon and a second evening peak.
    const order=this.species.slice();
    for(let i=order.length-1;i>0;i--) {
      const j=Math.floor(chance()*(i+1));
      [order[i],order[j]]=[order[j],order[i]];
    }
    for(let i=0;i<7;i++) {
      const dawn=new Date(now);
      dawn.setDate(dawn.getDate()-i);
      dawn.setHours(6,0,0,0);
      for(let j=0;j<16;j++){
        const t=dawn.getTime()+HOUR*(pick([0,0,1,2,4,6,9,10])+chance());
        this.hear(j<5&&order.length?order.pop():this.choose(),t>now? t-168*HOUR:t);
      }
    }
    for(let i=0;i<3;i++)this.hear(this.common[i],now-(i*17+chance()*12+5)*60000);
    this.log.sort((a,b)=>a.time-b.time);
  }
  async start(view) {
    this.active=true;
    this.place(view);
    record.textContent='';
    tools.hidden=false;enlarge.hidden=false;
    this.species=await this.assets;
    if(!this.active)return;
    this.common=[23,5,17,31].map(i=>this.species[i]);
    this.log=[];
    this.seed=Math.floor(chance()*2147483647);
    this.history(Date.now());
    this.filter(24);this.setPaused(false);
    this.latest();
  }
  latest() {
    const last=this.log.at(-1);
    record.textContent=last?ago(last.time)+' · '+last.species.common_name:'';
  }
  schedule() {
    clearTimeout(this.timer);
    if(!this.active||this.paused)return;
    this.timer=setTimeout(()=>{
      const s=this.choose(), now=Date.now();
      this.log=this.log.filter(entry=>now-entry.time<168*HOUR);
      this.hear(s,now);this.latest();this.refresh(s);this.print();
      this.schedule();
    },3900+chance()*2000);
  }
  setPaused(value) {
    this.paused=value;
    pause.textContent=value?'Resume':'Pause';
    this.update(value);this.schedule();
  }
  filter(hours) {
    this.hours=hours;
    document.querySelector('#print-title em').textContent='· '+({1:'1 hour',24:'24 hours',168:'7 days'})[hours];
    for(const b of windows)b.setAttribute('aria-pressed',String(+b.dataset.hours===hours));
    this.refresh();
  }
  place(view) {
    this.view=view;
    const {scale,center:[x,y]}=view.frame;
    const [l,t,r,b]=view.field;
    Object.assign(enlarge.style,{left:x-115.5*scale+'px',top:y-158.75*scale+'px',
      width:231*scale+'px',height:317.5*scale+'px'});
    Object.assign(printView.style,{left:l+'px',top:t+'px',width:r-l+'px',height:b-t+'px'});
  }
  zoom(open) {
    if(!this.active)return;
    this.zoomed=open;
    document.body.toggleAttribute('data-zoom',open);
    printView.hidden=!open;
    enlarge.setAttribute('aria-expanded',String(open));
    (open?fold:enlarge).focus({preventScroll:true});
    this.print();
  }
  resize(view){this.place(view);this.refresh()}
  refresh(newcomer) {
    if(!this.active||!this.log)return;
    const cutoff=Date.now()-this.hours*HOUR;
    const latest=new Map();
    for(const item of this.log) if(item.time>=cutoff)latest.set(item.species.id,item);
    const recent=Array.from(latest.values()).sort((a,b)=>b.time-a.time);
    this.collage.arrange(recent,this.view,this.seed,newcomer);
  }
  stop() {
    if(this.zoomed)this.zoom(false);
    this.active=false;clearTimeout(this.timer);
    this.postcard=null;
    this.collage.reset();record.textContent='';
    tools.hidden=enlarge.hidden=true;
  }
  async show(entry) {
    const {species,pose}=entry;
    this.postcard=entry;
    document.querySelector('#bird-name').textContent=species.common_name;
    document.querySelector('#scientific').textContent=species.scientific_name;
    const art=document.querySelector('#portraits');
    art.replaceChildren();
    const select=id=>{
      for(const img of art.children)img.hidden=img.dataset.id!==id;
      for(const b of popup.querySelectorAll('[data-pose]')){
        b.setAttribute('aria-pressed',String(b.dataset.pose===id));
        b.onclick=()=>{select(b.dataset.pose);this.print()};
      }
    };
    const pair=await Promise.all(species.poses.map(async p=>{
      const img=p.source.cloneNode();
      img.dataset.id=p.id;img.alt=species.common_name+', '+p.id;
      await img.decode();return img;
    }));
    if(this.postcard!==entry||!this.active)return;
    art.append(...pair);select(pose.id);popup.showModal();this.print();
  }
}
