"""Derive the web copies of the bird illustrations from the source PNGs.

  uv run --with pillow==13.0.0 --with playwright python tools/birds.py [--only TEXT] [--target 0.982] [--jobs 8]

Run from the repository root with Playwright's Chromium installed (AVIAN_CHANNEL=shell for the
bundled headless shell). The source PNGs in assets/birds/illustrations/ stay unchanged: they are
the CC BY-NC-SA 4.0 originals (© Anjouhhh, AvianVisitors-China) and the manifest still lists them.

illustrations/NAME.avif  Each PNG at its own size, AV1 4:4:4 (Pillow's libavif + aom, speed 3).
                         The quality is the lowest whose SSIM against the PNG, at 430 CSS px and
                         DPR 3 on paper, reaches --target. That is the hardest case of
                         `qa/pixels.py ssim`, which checks every width and DPR afterwards.
previews.webp            The 148 px collage stencils, lossless, 8 x 8 cells of 148 x 148 in
                         manifest order. Chrome makes each one from the PNG exactly as v1.1.0
                         does at run time (createImageBitmap, resizeQuality high). Only the alpha
                         is kept, so the collage packs the same shapes whatever the AVIF holds.
birds.json               The chosen quality, size and SSIM per file, for the next run to compare.
"""
import sys, os, io, json, base64, argparse
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent.parent/'qa'))
from look import sync_playwright, url
from pixels import SSIM, PAPER
from PIL import Image
import PIL

BIRDS=Path('assets/birds'); CELL=148; COLUMNS=8
SPEED=3; SUBSAMPLING='4:4:4'

def poses():
    m=json.loads((BIRDS/'manifest.json').read_text(encoding='utf-8'))
    return [pose['file'] for s in m['species'] for pose in s['poses']]

def data(kind,raw):return f'data:image/{kind};base64,'+base64.b64encode(raw).decode()

def avif(png,quality):
    buf=io.BytesIO()
    Image.open(png).convert('RGBA').save(buf,'AVIF',quality=quality,subsampling=SUBSAMPLING,speed=SPEED,max_threads=1)
    return buf.getvalue()

def encode(page,file,target,lo=20,hi=95):
    png=BIRDS/file;source=data('png',png.read_bytes());tried={}
    def score(q):
        if q not in tried:
            raw=avif(png,q);tried[q]=(raw,page.evaluate(SSIM,[source,data('avif',raw),430,3,PAPER])['ssim'])
        return tried[q][1]
    while lo<hi:   # the lowest quality that reaches the target
        mid=(lo+hi)//2
        if score(mid)>=target:hi=mid
        else:lo=mid+1
    raw,s=tried[lo] if lo in tried else (avif(png,lo),score(lo))
    png.with_suffix('.avif').write_bytes(raw)
    return {'file':file,'quality':lo,'png_bytes':png.stat().st_size,'avif_bytes':len(raw),'ssim_430_3':round(s,5)}

PREVIEW="""async src=>{const img=new Image();img.src=src;await img.decode();
  const w=img.width,h=img.height,r=148/Math.max(w,h);
  const bm=await createImageBitmap(img,{resizeWidth:Math.round(w*r),resizeHeight:Math.round(h*r),resizeQuality:'high'});
  const c=new OffscreenCanvas(bm.width,bm.height).getContext('2d');c.drawImage(bm,0,0);
  const d=c.getImageData(0,0,bm.width,bm.height).data,a=[];for(let k=3;k<d.length;k+=4)a.push(d[k]);
  return [bm.width,bm.height,a]}"""
CROP="""async ([src,cells])=>{const img=new Image();img.src=src;await img.decode();const out=[];
  for(const [x,y,w,h] of cells){const bm=await createImageBitmap(img,x,y,w,h);
    const c=new OffscreenCanvas(w,h).getContext('2d');c.drawImage(bm,0,0);
    const d=c.getImageData(0,0,w,h).data,a=[];for(let k=3;k<d.length;k+=4)a.push(d[k]);out.push(a)}
  return out}"""

def previews(page,files):
    sheet=Image.new('RGBA',(CELL*COLUMNS,CELL*((len(files)+COLUMNS-1)//COLUMNS)),(0,0,0,0))
    made=[];cells=[]
    for i,file in enumerate(files):
        w,h,alpha=page.evaluate(PREVIEW,url+str(BIRDS/file))
        x,y=CELL*(i%COLUMNS),CELL*(i//COLUMNS)
        tile=Image.new('RGBA',(w,h),(0,0,0,0));tile.putalpha(Image.frombytes('L',(w,h),bytes(alpha)))
        sheet.paste(tile,(x,y));made.append(alpha);cells.append([x,y,w,h])
    buf=io.BytesIO();sheet.save(buf,'WEBP',lossless=True,quality=100,method=6);raw=buf.getvalue()
    # Read the sheet back the way the site does: crop, draw, read the alpha.
    back=page.evaluate(CROP,[data('webp',raw),cells])
    assert back==made,'the stored stencils differ from the ones Chrome made'
    (BIRDS/'previews.webp').write_bytes(raw)
    return len(raw)

def launch(p):
    channel=os.environ.get('AVIAN_CHANNEL','chrome')
    return p.chromium.launch(channel=None if channel=='shell' else channel,headless=True)

def work(job):
    files,target=job;rows=[]
    with sync_playwright() as p:
        br=launch(p)
        for file in files:
            page=br.new_page()   # a fresh page per bird keeps the renderer's memory small
            rows.append(encode(page,file,target));page.close();print(json.dumps(rows[-1]),flush=True)
        br.close()
    return rows

if __name__=='__main__':
    ap=argparse.ArgumentParser();ap.add_argument('--only');ap.add_argument('--target',type=float,default=.982)
    ap.add_argument('--jobs',type=int,default=os.cpu_count());ap.add_argument('--skip-previews',action='store_true')
    args=ap.parse_args()
    files=poses();log=BIRDS/'birds.json'
    old={r['file']:r for r in json.loads(log.read_text())['files']} if log.exists() else {}
    todo=[f for f in files if not args.only or args.only in f]
    import multiprocessing
    # One thread per encode keeps the AV1 output the same on every machine; run birds in parallel.
    with multiprocessing.get_context('spawn').Pool(args.jobs) as pool:
        done={r['file']:r for rows in pool.map(work,[(todo[k::args.jobs],args.target) for k in range(args.jobs)]) for r in rows}
    rows=[done.get(f) or old[f] for f in files]
    with sync_playwright() as p:
        br=launch(p);page=br.new_page();page.goto(url+'README.md')
        sheet=None if args.skip_previews else previews(page,files)
        out={'pillow':PIL.__version__,'speed':SPEED,'subsampling':SUBSAMPLING,'target':args.target,
             'browser':br.version,'previews_bytes':sheet,'avif_bytes':sum(r['avif_bytes'] for r in rows),
             'png_bytes':sum(r['png_bytes'] for r in rows),'files':rows}
        br.close()
    log.write_text(json.dumps(out,indent=1)+'\n',encoding='utf-8')
    print({k:v for k,v in out.items() if k!='files'})
