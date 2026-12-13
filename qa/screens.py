"""Capture the five requested plates in an actual browser over loopback."""
from look import *
import json, time
from urllib.parse import urlsplit

caps=dict(zip(sizes,[28,23,18,18,12,12]))
def audit(page,cap):
    page.wait_for_function("n=>document.querySelectorAll('.bird').length===n",arg=cap,timeout=7000)
    page.wait_for_timeout(1130)
    # Check *rendered* images at CSS resolution, independently of the placement mask.
    return page.evaluate("""()=>{
      const board=document.createElement('canvas');
      const ctx=board.getContext('2d',{willReadFrequently:true});
      const w=board.width=innerWidth,h=board.height=innerHeight;
      const field=document.querySelector('#birds').getBoundingClientRect();
      const station=document.querySelector('#station').getBoundingClientRect();
      const footer=document.querySelector('footer').getBoundingClientRect();
      const ink=new Int16Array(w*h);
      let collisions=0,spills=0,small=0,caption=0;
      const tiles=[...document.querySelectorAll('.bird')];
      function deposit(i,x,y){
        const addr=y*w+x;
        if(ink[addr]&&ink[addr]!==i)collisions++;
        ink[addr]=i;
        if(x<field.left-1||x>=field.right+1||y<field.top-1||y>=field.bottom+1||
           (x<=station.right&&y>=station.top)||y>=footer.top)spills++;
      }
      const names=[];
      tiles.forEach((button,n)=>{
        const r=button.getBoundingClientRect();
        if(r.width<44||r.height<44)small++;
        const img=button.querySelector('img'), label=button.querySelector('span');
        names.push(button.getAttribute('aria-label'));
        const pos=img.getBoundingClientRect();
        const x=Math.round(pos.x),y=Math.round(pos.y),u=pos.width,v=pos.height;
        ctx.clearRect(0,0,u,v);
        ctx.drawImage(img,0,0,u,v);
        const pix=ctx.getImageData(0,0,u,v).data;
        for(let j=0;j<v;j++)for(let k=0;k<u;k++)if(pix[4*(j*u+k)+3]>2)deposit(n+1,x+k,y+j);
        const l=label.getBoundingClientRect();
        if(label.scrollWidth>label.clientWidth+1||label.scrollHeight>label.clientHeight+1)caption++;
        for(let j=Math.round(l.top);j<Math.round(l.bottom);j++)
          for(let k=Math.round(l.left);k<Math.round(l.right);k++)deposit(n+1,k,j);
      });
      return {tiles:tiles.length,unique:new Set(names).size,collisions,spills,small,caption};
    }""")
def rng(page):
    # Reproduce the art direction checks. The real site does not fix this seed.
    page.add_init_script("""let seed=10777;
      Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
    """)
def collect(browser,size):
    errors,requests,remote,failed=[],[],[],[]
    mobile=size in sizes[3:]
    page=browser.new_page(viewport=viewport(size),has_touch=mobile)
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.on("console",lambda m:errors.append(m.text) if m.type=='error' else None)
    page.on("requestfailed",lambda r:failed.append(r.url))
    def track(req):
        if req.url.startswith(url):requests.append(req.url)
        elif urlsplit(req.url).scheme not in ['blob','data']:remote.append(req.url)
    page.on('request',track)
    rng(page)
    prepare(page)
    page.wait_for_selector('[data-key=board]')
    page.wait_for_timeout(250)
    initial=len(requests)
    assert len([r for r in requests if r.endswith('.png')])==64,requests
    page.context.set_offline(True)
    def press(selector):
        el=page.locator(selector)
        if mobile:el.tap()
        else:el.click()
    shot(page,size,"exploded")
    press('[data-key=board]')
    page.wait_for_timeout(825)
    assert page.evaluate('document.activeElement.id')=='return'
    shot(page,size,'isolated')
    press('#return')
    page.mouse.move(1,1)
    page.wait_for_timeout(760)
    start=time.monotonic()
    press('#listen')
    page.mouse.move(1,1)
    page.get_by_text("seating board",exact=True).wait_for(timeout=5000)
    page.wait_for_timeout(385)
    shot(page,size,'mid-assembly')
    page.wait_for_selector('[data-mode=listening]',timeout=7600)
    elapsed=time.monotonic()-start
    page.wait_for_selector('.bird',timeout=5000)
    page.wait_for_timeout(1250)
    shot(page,size,'assembled')
    press('#pause')
    press('[data-hours="168"]')
    page.mouse.move(1,1)
    result=audit(page,caps[size])
    shot(page,size,'collage')
    result.update(seconds=round(elapsed,2),initial=initial,late=len(requests)-initial,
                  errors=errors,failed=failed,external=remote)
    print(size,result,flush=True)
    page.close()
    return result
if __name__=='__main__':
    with sync_playwright() as p:
        b=connect(p)
        results={name:collect(b,name) for name in sys.argv[1:] or sizes}
        b.close()
    if not sys.argv[1:]:
        Path('qa/screens.json').write_text(json.dumps(results,indent=2))
    for size,r in results.items():
        assert r['tiles']==r['unique']==caps[size] and 6<=r['seconds']<=9.5
        assert not any(r[key] for key in ['errors','external','failed','late','collisions','spills','small','caption']),size
