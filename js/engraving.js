// Cabinet of pen, wash and orthographic drawing tools. Model units are mm.
export const ink = '#2a2520', blue = '#2f4b6e', red = '#b83f29', paper = '#f3ebd9';
export const X = [.8525,.274], Y = [-.5227,.447], Z = [0,-.851];
export function project(x,y,z=0) {
  return [x*X[0]+y*Y[0],x*X[1]+y*Y[1]+z*Z[1]];
}
export const mix = (a,b,t) => a + (b-a)*t;
export const between = (a,b,t) => a.map((x,i)=>mix(x,b[i],t));
export const add = (a,b) => [a[0]+b[0],a[1]+b[1]];
export const range = (n, draw) => { for(let i=0;i<n;i++) draw(i); };
export function random(seed) {
  return () => {
    seed = Math.imul(48271, seed) >>> 0;
    seed ^= seed >>> 13;
    return (seed >>> 0)/4294967296;
  };
}

let c;
export function use(ctx) {
  c = ctx;
  c.lineJoin='round';
  c.lineCap='round';
}
export function wash(x,y,u,v,...colors) {
  const g=c.createLinearGradient(x,y,u,v);
  colors.forEach((s,i)=>g.addColorStop(i/(colors.length-1),s));
  return g;
}
export function group(x,y,draw,rotation=0,scale=1) {
  c.save(); c.translate(x,y); c.rotate(rotation); c.scale(scale,scale); draw(c); c.restore();
}
export function plane(a,b,origin,draw) {
  c.save(); c.transform(...a,...b,...origin); draw(c); c.restore();
}
export const top = (x,y,z,draw) => plane(X,Y,project(x,y,z),draw);
export const front = (x,y,z,draw) => plane(X,[0,.851],project(x,y,z),draw);
export const side = (x,y,z,draw) => plane([-Y[0],-Y[1]],[0,.851],project(x,y,z),draw);
export function paint(p,fill,stroke=ink,w=.34) {
  if(fill) {c.fillStyle=fill;c.fill(p)}
  if(stroke && w>0) {c.strokeStyle=stroke;c.lineWidth=w;c.stroke(p)}
  return p;
}
export function path(d,...style) {
  if(typeof d==='string') return paint(new Path2D(d),...style);
  const p=new Path2D();
  d.forEach(([x,y],i)=>i?p.lineTo(x,y):p.moveTo(x,y));
  if(style[0]) p.closePath();
  return paint(p,...style);
}
export function line(x,y,u,v,color=ink,w=.22) {
  path([[x,y],[u,v]],null,color,w);
}
export function box(x,y,w,h,r,...style) {
  const p=new Path2D();p.roundRect(x,y,w,h,r);return paint(p,...style);
}
export function disc(x,y,r,...style) {
  const p=new Path2D();p.arc(x,y,r,0,Math.PI*2);return paint(p,...style);
}
export function type(str,x,y,size,color=ink,align='center',weight='normal',face='Consolas, monospace') {
  // Draw at a larger em to retain the counters on small projected lettering.
  group(x,y,()=>{
    c.font=weight+' '+size*20+'px '+face;
    c.textAlign=align; c.textBaseline='middle'; c.fillStyle=color; c.fillText(str,0,0);
  },0,.05);
}
export function clipped(p,draw) {c.save();c.clip(p);draw(c);c.restore()}
export function hatch(p,x,y,w,h,spacing=.8,color='#34281950',slant=.6,width=.14) {
  clipped(p,()=>{
    const s=h*slant;
    for(let u=x-Math.max(0,s);u<x+w-Math.min(0,s);u+=spacing)
      line(u,y,u+s,y+h,color,width);
  });
}
export function stipple(p,x,y,w,h,n,color='#3c311c3f',size=.24) {
  const rnd=random(751);
  clipped(p,()=>{
    c.fillStyle=color;
    range(n,()=>{
      const d=size*(.24+rnd());
      c.fillRect(x+rnd()*w,y+rnd()*h,d,d*(.45+rnd()));
    });
  });
}

// Rounded extrusion with an uninterrupted curved front edge. The tangencies
// come from the view direction, not a screen-space drop shadow.
export function edge(x,y,w,d,r,z) {
  const p=new Path2D(), m=new DOMMatrix([ ...X,...Y,...project(x,y,z) ]);
  const a=Math.atan2(-Y[0],X[0]);
  p.arc(r,d-r,r,Math.PI-a,Math.PI/2,true);
  p.arc(w-r,d-r,r,Math.PI/2,0,true);
  p.arc(w-r,r,r,0,-a,true);
  const result=new Path2D();result.addPath(p,m);return result;
}
export function body(x,y,z,w,d,h,r,fill,wall,weight=.43,layers=0) {
  const left=project(x+r,y+d-r,z)[0]-r, right=project(x+w-r,y+r,z)[0]+r;
  const bend=project(x+w-r,y+d-r,z)[0];
  const outline=edge(x,y,w,d,r,z+h);
  const shape=new Path2D(outline);
  const a=Math.atan2(-Y[0],X[0]);
  const v=(u,t,angle)=>project(x+u+r*Math.cos(angle),y+t+r*Math.sin(angle),z);
  shape.lineTo(...v(w-r,r,-a));
  for(let i=0;i<=10;i++) shape.lineTo(...v(w-r,r,-a+i*a/10));
  for(let i=0;i<=20;i++) shape.lineTo(...v(w-r,d-r,i*Math.PI/40));
  for(let i=0;i<=10;i++) shape.lineTo(...v(r,d-r,Math.PI/2+(Math.PI/2-a)*i/10));
  shape.closePath();
  let color=wall;
  if(Array.isArray(wall)) {
    const stop=(bend-left)/(right-left);
    color=c.createLinearGradient(left,0,right,0);
    [0,.06,stop-.055,stop+.018,stop+.085,1].forEach((t,i)=>color.addColorStop(Math.min(1,Math.max(0,t)),wall[i]));
  }
  paint(shape,color,ink,weight);
  if(layers) {
    clipped(shape,()=>{
      for(let i=layers;i<h;i+=layers) {
        const q=new Path2D();q.addPath(outline,new DOMMatrix().translate(0,i*.851));
        paint(q,null,Math.round(i/layers)%4===0?'#46351f80':'#3c2b1b56',.115);
      }
      hatch(shape,left,project(x,y,z+h)[1]-1,right-left,100,1.08,'#3e2b1545',-.19,.12);
    });
  }
  top(x,y,z+h,()=>box(0,0,w,d,r,fill,ink,weight*1.38));
  return shape;
}
// Small square-edged components and sheet metal
export function block(x,y,z,w,d,h,fill,near='#b6ab93',end='#847862',width=.25) {
  front(x,y+d,z+h,()=>box(0,0,w,h,.13,near,ink,width));
  side(x+w,y+d,z+h,()=>box(0,0,d,h,.13,end,ink,width));
  top(x,y,z+h,()=>box(0,0,w,d,.18,fill,ink,width*1.15));
}

// Draw the paper once per viewport. Irregular short fibres sit above the ink
// like stray patches of a block that took up less pigment. A 2D canvas on
// screen is copied to the compositor on every frame of the page, so the
// paper is drawn off screen and handed over once as a bitmap.
export function paperSurface(canvas) {
  const scale=Math.min(devicePixelRatio,1.65);
  const w=canvas.width=Math.ceil(innerWidth*scale),h=canvas.height=Math.ceil(innerHeight*scale);
  const sheet=typeof OffscreenCanvas==='function'?new OffscreenCanvas(w,h):canvas;
  const ctx=sheet.getContext('2d'), rand=random(234051);
  const pixels=ctx.createImageData(w,h), data=pixels.data;
  // Value-noise lattices; the per-column cell and fraction are computed once, a row of each field per y.
  const fields=[13,44,170].map(s=>{
    const size=s*scale, cols=Math.ceil(w/size)+2, line=new Float64Array(w);
    const grid=Float64Array.from({length:cols*(Math.ceil(h/size)+2)},()=>rand()-.5);
    const cell=new Int32Array(w), frac=new Float64Array(w);
    for(let x=0;x<w;x++) {const i=x/size;cell[x]=Math.floor(i);frac[x]=i%1}
    return y=>{
      const j=y/size, row=Math.floor(j)*cols, t=j%1;
      for(let x=0;x<w;x++) {
        const k=row+cell[x], f=frac[x];
        line[x]=mix(mix(grid[k],grid[k+1],f),mix(grid[k+cols],grid[k+cols+1],f),t);
      }
      return line;
    };
  });
  const side=new Float64Array(w);
  for(let x=0;x<w;x++) side[x]=Math.min(x,w-x);
  for(let y=0;y<h;y++) {
    const f0=fields[0](y),f1=fields[1](y),f2=fields[2](y), across=Math.min(y,h-y);
    for(let x=0,i=y*w*4;x<w;x++,i+=4) {
      const edge=Math.min(side[x],across)/scale;
      let a=(rand()+rand()-1)*21+f0[x]*6+f1[x]*10+f2[x]*17;
      // The two border terms are exactly zero away from the edge, but their rand() calls still happen.
      const r1=rand(), r2=rand();
      if(edge<23) a-=Math.max(0,1-edge/23)**2*(22+r1*13);
      if(edge<4) a-=Math.max(0,4-edge)*r2*17;
      data[i]=a<0?82:255;data[i+1]=a<0?52:253;data[i+2]=a<0?22:244;data[i+3]=Math.abs(a);
    }
  }
  ctx.putImageData(pixels,0,0);
  ctx.scale(scale,scale);
  range(w*h/scale**2/78,()=>{
    const x=rand()*innerWidth,y=rand()*innerHeight,t=rand()*Math.PI,len=rand()**3*10+1;
    ctx.strokeStyle=rand()<.56?'#784e2021':'#fffef15c';ctx.lineWidth=.2+rand()*.61;
    ctx.beginPath();ctx.moveTo(x,y);
    ctx.quadraticCurveTo(x+Math.cos(t)*len*.52+rand(),y+Math.sin(t)*len*.52-1,x+Math.cos(t)*len,y+Math.sin(t)*len);
    ctx.stroke();
  });
  if(sheet!==canvas)canvas.getContext('bitmaprenderer').transferFromImageBitmap(sheet.transferToImageBitmap());
}
