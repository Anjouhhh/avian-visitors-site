import {random} from './engraving.js';

const TAU=Math.PI*2;
const paper=document.createElement('canvas').getContext('2d',{willReadFrequently:true});
const previews=new WeakMap();
async function thumbnail(pose) {
  if(!previews.has(pose)) {
    // The mask is the 148 px resize of the source PNG, made by Chrome in
    // tools/birds.py, so every web copy packs the same collage.
    const {w,h,mask}=pose,r=148/Math.max(w,h);
    previews.set(pose,pose.source.decode().then(async ()=>({
      preview:await createImageBitmap(mask.sheet,mask.x,mask.y,Math.round(w*r),Math.round(h*r)),aspect:w/h})));
  }
  return previews.get(pose);
}

// Break at a space or after a hyphen. Reserve exactly the typeset area
// under the print, including long names like Grey-capped Pygmy Woodpecker.
function caption(name,size,limit) {
  paper.font=size+'px '+getComputedStyle(document.body).fontFamily;
  const width=s=>Math.ceil(paper.measureText(s).width);
  let lines=[name];
  if(width(name)>limit) {
    const pairs=Array.from(name.matchAll(/[ -]/g),m=>
      [name.slice(0,m.index+1).trim(),name.slice(m.index+1)]);
    const score=pair=>Math.max(...pair.map(width));
    if(pairs.length) lines=pairs.sort((a,b)=>score(a)-score(b))[0];
  }
  return {lines,width:Math.max(...lines.map(width))+3,height:lines.length*(size+1)};
}

// The mask includes both printed pixels and a reserved caption. Use a
// sparse list of addresses so a clash usually exits on the first few rows.
function stencil(item,diameter,font,unit,stride,variation) {
  const {preview,aspect}=item.bitmap;
  const cell=n=>Math.ceil(n/unit);
  const captionBox=font?caption(item.species.common_name,font,Math.max(56,diameter*1.04)):{width:0,height:0};
  const w=cell(Math.min(diameter*1.22,diameter*.84*aspect)*variation);
  const h=Math.round(w/aspect);
  const cw=cell(captionBox.width),ch=cell(captionBox.height);
  const width=Math.max(w,cw),height=h+ch+1;
  const imageX=Math.floor((width-w)/2),nameX=Math.floor((width-cw)/2);
  paper.canvas.width=w;paper.canvas.height=h;
  paper.imageSmoothingQuality='high';
  paper.drawImage(preview,0,0,w,h);
  const rgba=paper.getImageData(0,0,w,h).data;
  const solid=[];
  for(let y=0;y<h;y++) for(let x=0;x<w;x++)
    if(rgba[(y*w+x)*4+3]>0)solid.push(y*stride+imageX+x);
  const area=solid.length;
  for(let y=h+1;y<height;y++)for(let x=0;x<cw;x++)solid.push(y*stride+nameX+x);
  return {item,w,h,width,height,cw,ch,imageX,nameX,captionBox,font,solid,area};
}

function pack(entries,seed,W,H,size,font,unit) {
  const field=new Uint8Array(W*H), tried=new Uint8Array(W*H), placed=[];
  const rng=random(seed);
  let mass=0,sumX=0,sumY=0;
  for(const item of entries) {
    const s=stencil(item,size,font,unit,W,.87+rng()*.17);
    const {width,height,solid,area}=s;
    // Probe a spread of the mask first: a clash is usually found within a
    // few addresses. The order does not change which places are free.
    const probe=[];
    for(let k=0;k<16;k++)for(let i=k;i<solid.length;i+=16)probe.push(solid[i]);
    // Neighbouring steps of a ring often round to the same cell. The field
    // does not change during one search, so a cell needs only one test.
    tried.fill(0);
    const free=(x,y)=>{
      if(x<1||y<1||x+width>=W||y+height>=H)return false;
      const start=y*W+x;
      if(tried[start])return false;
      tried[start]=1;
      for(const address of probe)if(field[start+address])return false;
      return true;
    };
    // Rings are centred between the centre of mass and the page centre.
    // A seeded starting angle breaks ties within each ring.
    const cx=(mass?sumX/mass*.32+W*.34:W/2)-width/2;
    const cy=(mass?sumY/mass*.32+H*.34:H/2)-height/2;
    const first=rng()*TAU;
    // A ring farther out than the farthest in-bounds place, plus one cell
    // for rounding, has no place to test, so the search ends there.
    const right=W-width-1,bottom=H-height-1;
    const reach=Math.min(Math.hypot(W,H)*.67,
      1+Math.hypot(Math.max(Math.abs(cx-1),Math.abs(right-cx)),Math.max(Math.abs(cy-1),Math.abs(bottom-cy))));
    let x,y,found=false;
    search: for(let radius=0;radius<=reach;radius++) {
      const steps=Math.max(1,Math.ceil(radius*TAU));
      for(let i=0;i<steps;i++){
        const theta=first+TAU*i/steps;
        x=Math.round(cx+Math.cos(theta)*radius);
        y=Math.round(cy+Math.sin(theta)*radius);
        if(free(x,y)){found=true;break search}
      }
    }
    if(!found)return null;
    for(const address of solid) {
      const n=y*W+x+address;
      field.fill(1,n-W-1,n-W+2);field.fill(1,n-1,n+2);field.fill(1,n+W-1,n+W+2);
    }
    sumX+=area*(x+width/2);sumY+=area*(y+height/2);mass+=area;
    placed.push({...s,x,y});
  }
  return placed;
}

function printLayout(entries,view,seed,extend=false) {
  const [l,t,r,b]=view.field;
  const compact=view.small||view.short;
  const unit=compact?2:3;
  const width=r-l-(extend?19:0),height=extend?Math.max(400,b-t,entries.length*10500/width):b-t;
  const W=Math.floor(width/unit),H=Math.floor(height/unit);
  const font=compact?10:view.w>1300?14:13;
  let size=Math.min(height*.82,Math.sqrt(width*height/entries.length)*1.06,compact?124:258);
  // Reflow all impressions at a common smaller scale when the next
  // wing cannot fit. Always include the entire selected set.
  for(let attempt=0;attempt<17;attempt++) {
    if(!extend&&compact&&size<48)return null;
    const text=Math.max(compact?10:11,font-Math.floor(attempt/3));
    const fit=pack(entries,seed,W,H,size,text,unit);
    if(fit)return {fit,unit,W,extend};
    size*=.925;
  }
  return null;
}
// Keep the small print free of tiny captions. It uses the exact same
// species, poses and order as the accessible, labelled enlargement.
function impression(canvas,prints,seed) {
  const ctx=canvas.getContext('2d');
  const {width:w,height:h}=canvas;
  ctx.clearRect(0,0,w,h);
  if(!prints.length)return;
  const unit=7,cols=108,rows=137;
  let fit,size=Math.min(506,Math.sqrt(cols*rows/prints.length)*unit*1.13);
  for(let attempt=0;attempt<20&&!fit;attempt++){
    fit=pack(prints,seed,cols,rows,size,0,unit);size*=.91;
  }
  if(!fit)return;
  ctx.save();
  ctx.fillStyle='#403728';ctx.textAlign='center';ctx.font='italic 61px Georgia,serif';
  ctx.fillText('Avian Visitors',w/2,82);
  ctx.fillStyle='#a4422c';ctx.fillRect(w/2-6,109,12,12);
  ctx.fillStyle='#655639';
  for(const x of [w/2-119,w/2+26])ctx.fillRect(x,114,93,2);
  ctx.imageSmoothingQuality='high';
  for(const item of fit) {
    const {x,y,imageX,w:iw,h:ih,item:entry}=item;
    ctx.drawImage(entry.pose.source,(w-cols*unit)/2+(x+imageX)*unit,
      142+y*unit,iw*unit,ih*unit);
  }
  ctx.restore();
}
function capacity({w,small,short,upright}) {
  return small||short?12:upright?18:w>=1400?28:w>=1180?23:18;
}
export class Collage {
  constructor(container,open) {
    this.container=container;this.open=open;
    this.paper=document.querySelector('#impression');
    this.tiles=new Map();this.order=[];this.version=0;
    // A transparent wing corner must not steal the neighbouring bird.
    container.addEventListener('click',event=>{
      const tile=event.target.closest('.bird');
      if(!event.detail&&tile){this.open(tile.entry);return}
      if(!this.layout?.fit.length)return;
      const {left,top}=container.getBoundingClientRect();
      const {unit,W,fit}=this.layout;
      const x=Math.floor((event.clientX-left)/unit),y=Math.floor((event.clientY-top+container.scrollTop)/unit);
      const hit=fit.find(s=>x>=s.x&&x<s.x+s.width&&y>=s.y&&y<s.y+s.height&&
        s.solid.includes((y-s.y)*W+x-s.x));
      if(hit||tile)this.open(hit?.item||tile.entry);
    });
  }
  reset() {
    this.version++;this.tiles.clear();this.order=[];this.container.replaceChildren();
    this.layout={fit:[]};
    impression(this.paper,[]);
    this.paper.classList.remove('refresh');
    document.querySelector('#empty').hidden=false;
  }
  async arrange(entries,view,seed,newcomer) {
    const version=++this.version;
    const cap=capacity(view);
    const chosen=entries.slice(0,cap);
    if(!chosen.length){this.reset();return}
    const original=this.tiles.get(newcomer?.id);
    if(original) {
      original.classList.remove('pulse');
      void original.offsetWidth;
      original.classList.add('pulse');
      setTimeout(()=>original.classList.remove('pulse'),970);
    }
    // Recency selects the set. First occurrence decides its stable print order.
    const ids=new Set(chosen.map(e=>e.species.id));
    // Keep a slot for temporarily hidden species, including across a
    // desktop -> phone -> desktop round trip where the cap changes.
    for(const {species} of chosen.slice().reverse())
      if(!this.order.includes(species.id))this.order.push(species.id);
    const order=this.order.filter(id=>ids.has(id));
    const prints=await Promise.all(order.map(async id=>{
      const entry=chosen.find(e=>e.species.id===id);
      const bitmap=await thumbnail(entry.pose);
      let tile=this.tiles.get(id);
      if(!tile) {
        tile=document.createElement('button');tile.className='bird';
        tile.setAttribute('aria-label',entry.species.common_name);
        const art=entry.pose.source.cloneNode();art.alt='';art.loading='lazy';
        await art.decode();
        tile.append(art,document.createElement('span'));
      }
      return {...entry,bitmap,tile};
    }));
    if(version!==this.version)return;
    const change=this.layout?.fit.map(s=>s.item.species.id).join(',')!==order.join(',');
    if(change) {
      impression(this.paper,prints,seed);
      this.paper.classList.remove('refresh');
      void this.paper.offsetWidth;
      this.paper.classList.add('refresh');
    }
    // A short landscape phone may need a taller sheet for readable captions.
    // Always draw the framed print, even when the enlargement needs scrolling.
    // A visitor already on the print leaves the prints and their order as
    // they were. The same prints, view and seed pack the same cells.
    const kept=!change&&this.layout.view===view&&this.layout.seed===seed;
    const layout=kept?{...this.layout,fit:this.layout.fit.map((s,i)=>({...s,item:prints[i]}))}:
      printLayout(prints,view,seed)||printLayout(prints,view,seed,true);
    if(!layout)return;
    this.container.classList.toggle('extended',layout.extend);
    if(!layout.extend)this.container.scrollTop=0;
    document.querySelector('#empty').hidden=true;
    this.layout={...layout,view,seed};
    const {fit,unit}=layout;
    for(const [id,tile] of this.tiles) {
      if(!ids.has(id)){tile.remove();this.tiles.delete(id)}
    }
    for(const {item,w,h,x,y,width,height,nameX,cw,imageX,captionBox,font} of fit) {
      const {tile,species}=item;
      tile.entry=item;
      const [img,label]=tile.children;
      const point=n=>n*unit+'px';
      const extraX=Math.max(0,44-width*unit)/2,extraY=Math.max(0,44-height*unit)/2;
      Object.assign(tile.style,{left:x*unit-extraX+'px',top:y*unit-extraY+'px',width:point(width),height:point(height)});
      Object.assign(img.style,{left:imageX*unit+extraX+'px',top:extraY+'px',width:point(w),height:point(h)});
      label.textContent=captionBox.lines.join('\n');
      Object.assign(label.style,{left:nameX*unit+extraX+'px',top:(h+1)*unit+extraY+'px',width:point(cw),fontSize:font+'px',lineHeight:font+1+'px'});
      if(!this.tiles.has(species.id)) {
        this.tiles.set(species.id,tile);this.container.append(tile);
      }
    }
  }
}
