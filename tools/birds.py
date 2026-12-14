"""Make the web copies of the bird illustrations from the source PNGs. Run from the repository root.

  python tools/birds.py           encode with the qualities in tools/birds-quality.json, then masks
  python tools/birds.py search    find each quality again (Chrome SSIM), save it, then encode
  python tools/birds.py masks     only the collage masks and birds.json

Output, all in assets/birds/web/:
  NAME.avif     each illustration at its source size, at the lowest AVIF quality that keeps SSIM
                >= 0.9805 against the PNG at 148, 258 and 430 CSS px and DPR 1, 2 and 3, the
                check of qa/pixels.py. Smaller copies for DPR 1 score worse, not better: the
                browser resizing an already resized image costs more SSIM than the bytes saved.
  masks.webp    lossless alpha of the 148 px collage previews, eight to a row in manifest order.
                Chrome makes them from the PNGs, as the page did before, so the collage packs the
                same with any copy. Every size the collage can ask for is checked.
  birds.json    names and source sizes the page needs (from manifest.json).

Needs Pillow 11.3+ (AVIF) and Playwright. The search and masks launch Chrome through
qa/backend.py: use AVIAN_BACKEND=software, the renderer of the pixel checks.
"""
import base64, io, json, os, sys
from multiprocessing import Pool
from pathlib import Path
from PIL import Image

ROOT=Path('assets/birds'); WEB=ROOT/'web'; QUALITY=Path('tools/birds-quality.json')
TARGET=0.9805; SPEED=4; CELL=148; ROW=8
sys.path.insert(0,'qa')

def poses():
    m=json.loads((ROOT/'manifest.json').read_text(encoding='utf-8'))
    return m,[p for s in m['species'] for p in s['poses']]

def name(pose):return Path(pose['file']).stem

def avif(path,q):
    im=Image.open(path);out=io.BytesIO()
    im.save(out,'AVIF',quality=q,speed=SPEED,subsampling='4:4:4');return out.getvalue()

def uri(data,kind):return f'data:image/{kind};base64,'+base64.b64encode(data).decode()

page=None
def browser():
    global page
    from pixels import connect, sync_playwright
    page=connect(sync_playwright().start()).new_page()

def lowest(pose):
    """Binary search of the lowest quality that passes every width and DPR."""
    from pixels import SSIM, PAPER, WIDTHS, DPRS
    path=ROOT/pose['file'];png=uri(path.read_bytes(),'png');memo={}
    def score(q):
        if q not in memo:
            data=uri(avif(path,q),'avif')
            memo[q]=min(page.evaluate(SSIM,[png,data,w,d,PAPER])['ssim'] for w in WIDTHS for d in DPRS)
            page.goto('about:blank')
        return memo[q]
    lo,hi=20,95
    assert score(hi)>=TARGET,pose['file']
    while hi-lo>1:
        mid=(lo+hi)//2
        if score(mid)>=TARGET:hi=mid
        else:lo=mid
    print(name(pose),hi,round(score(hi),5),flush=True)
    return name(pose),hi

def search():
    _,items=poses()
    with Pool(int(os.environ.get('PROCS','5')),initializer=browser) as pool:
        found=dict(pool.map(lowest,items))
    QUALITY.write_text(json.dumps({name(p):found[name(p)] for p in items},indent=1)+'\n',encoding='utf-8')

def encode():
    quality=json.loads(QUALITY.read_text(encoding='utf-8'));_,items=poses();WEB.mkdir(parents=True,exist_ok=True)
    for pose in items:(WEB/(name(pose)+'.avif')).write_bytes(avif(ROOT/pose['file'],quality[name(pose)]))
    print('web copies',f"{sum((WEB/(name(p)+'.avif')).stat().st_size for p in items):,}",'bytes')

PREVIEW="""async src=>{
  // The same resize collage.js made before the masks existed.
  const img=new Image();img.src=src;await img.decode();
  const w=img.width,h=img.height,r=148/Math.max(w,h);
  const bitmap=await createImageBitmap(img,{resizeWidth:Math.round(w*r),resizeHeight:Math.round(h*r),resizeQuality:'high'});
  const c=new OffscreenCanvas(bitmap.width,bitmap.height).getContext('2d',{willReadFrequently:true});
  c.drawImage(bitmap,0,0);
  const rgba=c.getImageData(0,0,bitmap.width,bitmap.height).data;let alpha='';
  for(let i=3;i<rgba.length;i+=4)alpha+=String.fromCharCode(rgba[i]);
  window.previews=(window.previews||[]).concat([bitmap]);
  return {w,h,pw:bitmap.width,ph:bitmap.height,alpha:btoa(alpha)}}"""
# A stencil is the alpha > 0 cells of the preview drawn at w x h (collage.js). Compare the stored
# mask with the preview it replaces at every width the collage and the framed print can use.
VERIFY="""async ([src,cells])=>{
  const sheet=new Image();sheet.src=src;await sheet.decode();
  const paper=new OffscreenCanvas(1,1).getContext('2d',{willReadFrequently:true});
  const solid=(bitmap,w,h)=>{paper.canvas.width=w;paper.canvas.height=h;paper.imageSmoothingQuality='high';
    paper.drawImage(bitmap,0,0,w,h);const d=paper.getImageData(0,0,w,h).data;
    let out='';for(let i=3;i<d.length;i+=4)out+=d[i]>0?'1':'0';return out};
  let checked=0;const bad=[];
  for(const [i,x,y,pw,ph,aspect] of cells){
    const stored=await createImageBitmap(sheet,x,y,pw,ph);
    for(let w=4;w<=200;w++){const h=Math.round(w/aspect);if(h<1)continue;
      checked++;if(solid(window.previews[i],w,h)!==solid(stored,w,h))bad.push([i,w,h])}}
  return {checked,failures:bad.length,bad:bad.slice(0,20)}}"""

def masks():
    from look import url
    from pixels import connect, sync_playwright
    manifest,items=poses();WEB.mkdir(parents=True,exist_ok=True)
    sheet=Image.new('RGBA',(CELL*ROW,CELL*-(-len(items)//ROW)),(0,0,0,0));cells=[];sizes=[]
    with sync_playwright() as p:
        # A same-origin document, so canvases with the illustrations stay readable.
        page=connect(p).new_page();page.goto(url+'assets/seal.svg')
        for i,pose in enumerate(items):
            r=page.evaluate(PREVIEW,url+'assets/birds/'+pose['file'])
            alpha=Image.frombytes('L',(r['pw'],r['ph']),base64.b64decode(r['alpha']))
            x,y=CELL*(i%ROW),CELL*(i//ROW)
            sheet.paste(Image.merge('RGBA',[Image.new('L',alpha.size,0)]*3+[alpha]),(x,y))
            cells.append([i,x,y,r['pw'],r['ph'],r['w']/r['h']]);sizes.append((r['w'],r['h']))
        sheet.save(WEB/'masks.webp','WEBP',lossless=True,quality=100,method=6,exact=True)
        check=page.evaluate(VERIFY,[url+'assets/birds/web/masks.webp',cells])
        print('masks.webp',f"{(WEB/'masks.webp').stat().st_size:,}",'bytes; stencils compared:',check)
        assert not check['failures'],check
    dims=iter(sizes)
    birds={'species':[{'common_name':s['common_name'],'scientific_name':s['scientific_name'],
        'poses':[dict(id=p['id'],file=name(p),**dict(zip('wh',next(dims)))) for p in s['poses']]}
        for s in manifest['species']]}
    (WEB/'birds.json').write_text(json.dumps(birds,separators=(',',':'),ensure_ascii=False)+'\n',encoding='utf-8')

if __name__=='__main__':
    mode=sys.argv[1] if len(sys.argv)>1 else 'encode'
    if mode=='search':search()
    if mode in ('search','encode'):encode()
    masks()
