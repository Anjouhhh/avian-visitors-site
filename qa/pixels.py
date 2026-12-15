"""Freeze time and chance, capture what the code paints, and compare.

  python qa/pixels.py capture DIR      canvases, layout and screenshots at fixed moments
  python qa/pixels.py compare A B      every canvas pixel and layout entry must match
  python qa/pixels.py ssim OLD NEW [--sheet out.png] [--out ssim.json]
                                       illustrations of two checkouts as each page shows them
                                       (web copies when present), paired by manifest order,
                                       at the widths they are shown and DPR 1/2/3

Capture runs with a paused fake clock (Playwright clock: Date, timers, rAF, performance.now)
and a seeded Math.random, so two captures of one commit are identical. Image loading
and decoding stay real; each step waits for the network and decoding to finish.
The browser and renderer come from qa/backend.py (AVIAN_BACKEND, default gpu).
"""
from look import *
import argparse, base64, hashlib, json, os
from datetime import datetime, timedelta, timezone
from pathlib import Path

from perf import SEED, git
START=datetime(2026,5,12,7,30,tzinfo=timezone.utc)   # 15:30 in Shanghai, birds active
SIZES=[('1440x900',1),('390x844',2)]
# Each step: (label, action, ms of fake time to run). Labels are nominal: every
# capture also runs 48 ms to flush frames, the same in every run.
STATION=[('open',None,600),('asm-01000','listen',1000),('asm-04000',None,3000),('asm-08000',None,4000),
         ('asm-12000',None,4000),('asm-16000',None,4000),('listening',None,4000),('arrival',None,6500)]
FRAME=[('open',None,600),('asm-00400','listen',400),('asm-03000',None,2600),('asm-10000',None,7000),
       ('listening',None,10000),('arrival',None,6500)]
WIDTHS=[148,258,430]; DPRS=[1,2,3]; PAPER='#f2eadb'

browser=connect

def calm(page):
    """Let real loads and decodes finish, then flush one frame of fake time."""
    page.wait_for_load_state('networkidle')
    page.wait_for_timeout(700)
    page.clock.run_for(48)   # three frames on the 16 ms grid
    page.wait_for_timeout(200)

def snapshot(page,folder,label):
    canvases=page.evaluate("""()=>[...document.querySelectorAll('canvas[id]')].map(c=>
      [c.id,c.width,c.height,c.width&&c.height?c.toDataURL('image/png'):''])""")
    for cid,w,h,data in canvases:
        if data:(folder/f'{label}.{cid}.png').write_bytes(base64.b64decode(data.split(',',1)[1]))
    layout=page.evaluate("""()=>({
      body:{...document.body.dataset},
      status:document.querySelector('#status')?.textContent,
      record:document.querySelector('#record')?.textContent,
      name:document.querySelector('#name')?.textContent,
      canvases:[...document.querySelectorAll('canvas[id]')].map(c=>[c.id,c.width,c.height]),
      // Layout boxes, not transformed rects: CSS animations run on real time, not the fake clock.
      birds:[...document.querySelectorAll('.bird')].map(b=>[b.textContent.trim(),b.offsetLeft,b.offsetTop,b.offsetWidth,b.offsetHeight]),
      parts:[...document.querySelectorAll('.part:not([hidden])')].map(b=>[b.dataset.key,b.style.transform,b.offsetWidth,b.offsetHeight])})""")
    (folder/f'{label}.layout.json').write_text(json.dumps(layout,indent=1,ensure_ascii=False),encoding='utf-8')
    page.screenshot(path=str(folder/f'{label}.screen.png'),animations='disabled',caret='hide')

def env_id(folder):
    meta=json.loads((Path(folder)/'capture.meta.json').read_text(encoding='utf-8'))
    return meta.get('env',{}).get('id') or 'legacy-'+meta.get('channel','?'), meta

def source():
    """Hash of the page as served: every tracked file outside qa/, as it is on disk now."""
    h=hashlib.sha256()
    for name in sorted(git('ls-files','--',':!qa').splitlines()):
        if Path(name).is_file():h.update(name.encode()+b'\0'+Path(name).read_bytes())
    return h.hexdigest()[:16]

def capture(out):
    """Resumable and cached: a finished sequence leaves a .done marker and is kept while the page
    (source hash) and the renderer stay the same. A folder of another page or renderer is refused."""
    out=Path(out);out.mkdir(parents=True,exist_ok=True)
    with sync_playwright() as p:
        b=browser(p)
        meta={'env':dict(ENV),'commit':git('rev-parse','HEAD'),'source':source(),'start':START.isoformat()}
        if (out/'capture.meta.json').exists():
            had,old=env_id(out)
            if (had,old.get('source'))!=(ENV['id'],meta['source']):
                raise SystemExit(f"{out} holds page {old.get('source')} on {had}, not {meta['source']} on {ENV['id']}")
        (out/'capture.meta.json').write_text(json.dumps(meta,indent=1),encoding='utf-8')
        for size,dpr in SIZES:
            for plate,steps in [('station',STATION),('frame',FRAME)]:
                done=out/f'{size}@{dpr}.{plate}.done'
                if done.exists():print('kept',done.stem,flush=True);continue
                ctx=b.new_context(viewport=viewport(size),device_scale_factor=dpr,
                                  timezone_id='Asia/Shanghai',locale='en-GB',reduced_motion='no-preference')
                ctx.add_init_script(SEED)
                page=ctx.new_page()
                page.on('pageerror',lambda e:print('ERROR',e,flush=True))
                page.clock.install(time=START);page.clock.pause_at(START+timedelta(seconds=1))
                page.goto(url+('#frame' if plate=='frame' else ''),wait_until='load')
                calm(page)
                for label,action,ms in steps:
                    if action=='listen':
                        # The fake rAF fires on multiples of 16 ms of performance.now, whose origin
                        # drifts by a few ms between runs. Start the animation on that grid.
                        page.clock.run_for(16-int(page.evaluate('performance.now()'))%16)
                        page.locator('#listen').click()
                    page.clock.run_for(ms);calm(page)
                    snapshot(page,out,f'{size}@{dpr}.{plate}.{label}')
                    print(size,dpr,plate,label,page.locator('body').get_attribute('data-mode'),flush=True)
                ctx.close();done.write_text('')
        b.close()

COMPARE="""async ([a,b])=>{
  const load=src=>new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=no;i.src=src});
  const [x,y]=await Promise.all([load(a),load(b)]);
  if(x.width!==y.width||x.height!==y.height)return {size:[x.width,x.height,y.width,y.height]};
  const read=i=>{const c=new OffscreenCanvas(i.width,i.height).getContext('2d',{willReadFrequently:true});   // CPU canvas: exact on any backend
    c.drawImage(i,0,0);return c.getImageData(0,0,i.width,i.height).data};
  const p=read(x),q=read(y);let diff=0,worst=0;
  for(let k=0;k<p.length;k+=4){let d=0;for(let c=0;c<4;c++)d=Math.max(d,Math.abs(p[k+c]-q[k+c]));
    if(d){diff++;worst=Math.max(worst,d)}}
  return {pixels:p.length/4,diff,worst};
}"""

def uri(path):return 'data:image/png;base64,'+base64.b64encode(Path(path).read_bytes()).decode()

def compare(a,b):
    a,b=Path(a),Path(b);bad=0
    ea,eb=env_id(a)[0],env_id(b)[0]
    if ea!=eb:print('FAIL captures from different renderers:',ea,'vs',eb);return 1
    if not ea.startswith('software'):
        print('NOTE gpu captures are fast QA: GPU canvas pixels can differ between runs.',
              'Pixel-perfect acceptance compares AVIAN_BACKEND=software captures.')
    kept=lambda d:{f.name for f in d.iterdir() if f.name.endswith(('.png','.layout.json'))}
    names=sorted(kept(a)|kept(b))
    assert names,'nothing to compare'
    with sync_playwright() as p:
        br=browser(p);page=br.new_page()
        for name in names:
            if not (a/name).exists() or not (b/name).exists():print('MISSING',name);bad+=1;continue
            if name.endswith('.layout.json'):
                same=json.loads((a/name).read_text(encoding='utf-8'))==json.loads((b/name).read_text(encoding='utf-8'))
                print('same  ' if same else 'DIFFER',name);bad+=not same;continue
            r=page.evaluate(COMPARE,[uri(a/name),uri(b/name)])
            screen=name.endswith('.screen.png')
            ok=r.get('diff')==0
            print('same  ' if ok else ('differ' if screen else 'DIFFER'),name,r)
            bad+=(not ok) and not screen   # screenshots are for people; canvases and layout decide
        br.close()
    print('FAIL' if bad else 'PASS',bad,'canvas or layout differences')
    return bad

SSIM="""async ([a,b,width,dpr,paper])=>{
  const load=src=>new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=no;i.src=src});
  const [x,y]=await Promise.all([load(a),load(b)]);
  if(Math.abs(x.width/x.height-y.width/y.height)>.01)return {W:0,H:0,ssim:0,aspect:[x.width,x.height,y.width,y.height]};
  const W=Math.round(width*dpr),H=Math.round(W*x.height/x.width);
  const pixels=i=>{const c=new OffscreenCanvas(W,H).getContext('2d',{willReadFrequently:true});
    c.fillStyle=paper;c.fillRect(0,0,W,H);c.imageSmoothingQuality='high';c.drawImage(i,0,0,W,H);
    return c.getImageData(0,0,W,H).data};
  const channel=(d,w)=>{const out=new Float32Array(W*H);
    for(let k=0;k<out.length;k++)out[k]=w[0]*d[4*k]+w[1]*d[4*k+1]+w[2]*d[4*k+2];return out};
  const g=[];let s=0;for(let k=-5;k<=5;k++){g.push(Math.exp(-k*k/4.5));s+=g.at(-1)}
  for(let k=0;k<11;k++)g[k]/=s;
  const blur=v=>{const t=new Float32Array(W*H),o=new Float32Array(W*H);
    for(let y=0;y<H;y++)for(let x=0;x<W;x++){let a=0;for(let k=-5;k<=5;k++){const xx=Math.min(W-1,Math.max(0,x+k));a+=g[k+5]*v[y*W+xx]}t[y*W+x]=a}
    for(let y=0;y<H;y++)for(let x=0;x<W;x++){let a=0;for(let k=-5;k<=5;k++){const yy=Math.min(H-1,Math.max(0,y+k));a+=g[k+5]*t[yy*W+x]}o[y*W+x]=a}
    return o};
  const n=W*H,mul=(u,v)=>{const o=new Float32Array(n);for(let k=0;k<n;k++)o[k]=u[k]*v[k];return o};
  const score=(p,q)=>{
    const mp=blur(p),mq=blur(q),pp=blur(mul(p,p)),qq=blur(mul(q,q)),pq=blur(mul(p,q));
    const C1=(.01*255)**2,C2=(.03*255)**2;let total=0;
    for(let k=0;k<n;k++){const a=mp[k],b=mq[k],va=pp[k]-a*a,vb=qq[k]-b*b,cv=pq[k]-a*b;
      total+=((2*a*b+C1)*(2*cv+C2))/((a*a+b*b+C1)*(va+vb+C2))}
    return total/n};
  // Luma plus each RGB channel, so chroma loss from 4:2:0 encodes also counts. The gate is the minimum.
  const dx=pixels(x),dy=pixels(y),weights={luma:[.299,.587,.114],r:[1,0,0],g:[0,1,0],b:[0,0,1]},parts={};
  for(const [k,w] of Object.entries(weights))parts[k]=score(channel(dx,w),channel(dy,w));
  return {W,H,ssim:Math.min(...Object.values(parts)),parts};
}"""

def poses(root):
    root=Path(root)/'assets'/'birds'
    m=json.loads((root/'manifest.json').read_text(encoding='utf-8'))
    return [(s['common_name'],i,root/pose['file']) for s in m['species'] for i,pose in enumerate(s['poses'])]

def shown(root,path):
    """The file the page shows: its web copy when the checkout has them (tools/birds.py)."""
    web=Path(root)/'assets'/'birds'/'web'
    return web/(path.stem+'.avif') if (web/'birds.json').exists() else path

def mime(path):
    kind={'.png':'png','.webp':'webp','.avif':'avif','.jpg':'jpeg','.jpeg':'jpeg'}[path.suffix.lower()]
    return f'data:image/{kind};base64,'+base64.b64encode(path.read_bytes()).decode()

def ssim(old,new,sheet=None,widths=WIDTHS,dprs=DPRS):
    a,b=poses(old),poses(new)
    assert [(n,i) for n,i,_ in a]==[(n,i) for n,i,_ in b],'manifests list different birds'
    rows=[]
    with sync_playwright() as p:
        br=browser(p);page=None
        for (name,i,x),(_,_,y) in zip(a,b):
            if page:page.close()
            page=br.new_page()   # a fresh page per bird keeps the renderer's memory small
            for w in widths:
                for d in dprs:
                    u,v=shown(old,x),shown(new,y)
                    r=page.evaluate(SSIM,[mime(u),mime(v),w,d,PAPER])
                    rows.append({'bird':name,'pose':i,'width':w,'dpr':d,'ssim':round(r['ssim'],5),
                                 'channels':{k:round(v,5) for k,v in r.get('parts',{}).items()},
                                 'old_file':u.name,'new_file':v.name,'old_bytes':u.stat().st_size,'new_bytes':v.stat().st_size})
            print(name,i,min(r['ssim'] for r in rows[-len(widths)*len(dprs):]),flush=True)
        if sheet:side_by_side(page,[(n,i,shown(old,x)) for n,i,x in a],[(n,i,shown(new,y)) for n,i,y in b],rows,sheet)
        br.close()
    worst=min(rows,key=lambda r:r['ssim'])
    summary={'pairs':len(a),'min_ssim':worst['ssim'],'worst':worst,
             'by_width_dpr':{f'{w}@{d}':min(r['ssim'] for r in rows if r['width']==w and r['dpr']==d) for w in widths for d in dprs},
             'old_bytes':sum(shown(old,x).stat().st_size for *_,x in a),'new_bytes':sum(shown(new,y).stat().st_size for *_,y in b),
             'pass_0.98':worst['ssim']>=.98}
    print(json.dumps(summary,indent=1,ensure_ascii=False))
    return summary,rows

def side_by_side(page,a,b,rows,out):
    """The four least similar illustrations at their largest width and DPR 2: old left, new right."""
    w=max(r['width'] for r in rows)
    worst={}
    for r in rows:
        k=(r['bird'],r['pose']);worst[k]=min(worst.get(k,1),r['ssim'])
    picked=sorted(worst,key=worst.get)[:4]
    files={(n,i):(x,y) for (n,i,x),(_,_,y) in zip(a,b)}
    pairs=[[mime(files[k][0]),mime(files[k][1]),f'{k[0]} {k[1]}  SSIM {worst[k]}'] for k in picked]
    data=page.evaluate("""async ([pairs,w,paper])=>{
      const load=src=>new Promise(ok=>{const i=new Image();i.onload=()=>ok(i);i.src=src});
      const first=await load(pairs[0][0]);
      const W=w*2,H=Math.round(W*first.height/first.width),c=new OffscreenCanvas(W*2+12,(H+24)*pairs.length).getContext('2d');
      c.fillStyle=paper;c.fillRect(0,0,c.canvas.width,c.canvas.height);c.imageSmoothingQuality='high';
      c.font='16px sans-serif';
      for(const [k,[a,b,label]] of pairs.entries()){const y=k*(H+24);
        c.drawImage(await load(a),0,y+24,W,H);c.drawImage(await load(b),W+12,y+24,W,H);
        c.fillStyle='#333';c.fillText(label+'  (left: old, right: new, DPR 2)',4,y+18)}
      const blob=await c.canvas.convertToBlob();const r=new FileReader();
      return await new Promise(ok=>{r.onload=()=>ok(r.result);r.readAsDataURL(blob)})}""",[pairs,w,PAPER])
    Path(out).write_bytes(base64.b64decode(data.split(',',1)[1]))

if __name__=='__main__':
    ap=argparse.ArgumentParser()
    ap.add_argument('mode',choices=['capture','compare','ssim']);ap.add_argument('paths',nargs='+')
    ap.add_argument('--sheet');ap.add_argument('--out')
    args=ap.parse_args()
    if args.mode=='capture':capture(args.paths[0])
    elif args.mode=='compare':sys.exit(1 if compare(*args.paths[:2]) else 0)
    else:
        summary,rows=ssim(*args.paths[:2],sheet=args.sheet)
        if args.out:Path(args.out).write_text(json.dumps({'summary':summary,'rows':rows},indent=1,ensure_ascii=False),encoding='utf-8')
        sys.exit(0 if summary['pass_0.98'] else 1)
