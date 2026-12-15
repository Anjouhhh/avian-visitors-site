"""Check both engineering drawings, assembly and field guide in offline Chrome."""
from look import *
import json, time
from urllib.parse import urlsplit

caps=dict(zip(sizes,[28,23,18,18,12,12]))

def labels(page):
    # Evaluate the actual click boxes after fonts, transformed leaders and media queries.
    return page.evaluate("""()=>{
      const buttons=[...document.querySelectorAll('.part:not([hidden]),#plates button,#listen,#sound,#about')];
      const rects=buttons.map(b=>b.getBoundingClientRect()), issues=[];
      rects.forEach((r,i)=>{
        const button=buttons[i], id=button.getAttribute('aria-label')||button.textContent.trim();
        if(r.width<43.99||r.height<43.99||r.top<0||r.left<0||r.bottom>innerHeight||r.right>innerWidth)
          issues.push([id,'out of bounds or too small']);
        if(!button.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)))
          issues.push([id,'occluded']);
        rects.slice(i+1).forEach((s,k)=>{
          const dx=Math.min(r.right,s.right)-Math.max(r.left,s.left);
          const dy=Math.min(r.bottom,s.bottom)-Math.max(r.top,s.top);
          if(dx>1&&dy>1)issues.push([id,buttons[k+i+1].textContent.trim(),Math.ceil(dx),Math.ceil(dy)]);
        });
      });
      return issues;
    }""")

def painted(page):
    return page.locator('#impression').evaluate("""canvas=>{
      const {width:w,height:h}=canvas, copy=document.createElement('canvas');
      copy.width=w;copy.height=h;
      const ctx=copy.getContext('2d',{willReadFrequently:true});
      ctx.drawImage(canvas,0,0);
      const ink=ctx.getImageData(0,0,w,h).data;
      // Ignore the title. Require real ink below it and a clean edge at the mat.
      let count=0,edge=0;
      for(let y=142;y<h;y++)for(let x=0;x<w;x++){
        if(!ink[(y*w+x)*4+3])continue;
        count++;
        if(x===0||x===w-1||y===h-1)edge++;
      }
      return count>2000&&!edge;
    }""")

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
    assert len([r for r in requests if '/assets/birds/' in r and r.endswith(('.png','.avif'))])==64,requests
    page.context.set_offline(True)
    def press(selector):
        el=page.locator(selector)
        if mobile:el.tap()
        else:el.click()
    boxes=labels(page)
    shot(page,size,"exploded")
    press('[data-key=board]')
    page.wait_for_timeout(825)
    assert page.evaluate('document.activeElement.id')=='return'
    shot(page,size,'isolated')
    press('#return')
    page.mouse.move(1,1)
    page.wait_for_timeout(760)
    press('[data-sheet=frame]')
    page.mouse.move(1,1)
    page.wait_for_timeout(370)
    assert page.locator('.part:visible').count()==10
    boxes+=labels(page)
    shot(page,size,'frame')
    press('[data-key=panel]')
    page.wait_for_timeout(825)
    assert page.locator('#part-name').inner_text()=='Inky Impression'
    shot(page,size,'section')
    press('#return')
    page.wait_for_timeout(760)
    press('[data-sheet=station]')
    page.mouse.move(1,1)
    page.wait_for_timeout(335)
    start=time.monotonic()
    press('#listen')
    page.mouse.move(1,1)
    page.get_by_text("seating board",exact=True).wait_for(timeout=5000)
    page.wait_for_timeout(385)
    shot(page,size,'mid-assembly')
    for stage,state in [('connecting 40 pins','connecting'),('routing micro-USB','routing'),
                        ('powering the frame','backing')]:
        page.get_by_text(stage,exact=True).wait_for(timeout=14000)
        page.wait_for_timeout(310 if state!='backing' else 70)
        shot(page,size,state)
    page.wait_for_selector('[data-mode=listening]',timeout=5000)
    elapsed=time.monotonic()-start
    page.wait_for_selector('.bird',state='attached',timeout=5000)
    page.wait_for_timeout(1050)
    assert painted(page),size
    assert page.locator('#print').is_hidden()
    shot(page,size,'assembled')
    press('#pause')
    press('#enlarge')
    press('[data-hours="168"]')
    page.mouse.move(1,1)
    result=audit(page,caps[size])
    shot(page,size,'collage')
    assert painted(page),size
    tile=page.locator('.bird').first
    name=tile.get_attribute('aria-label')
    if mobile:tile.locator('span').tap()
    else:tile.locator('span').click()
    page.wait_for_selector('#postcard[open]')
    assert page.locator('#bird-name').inner_text()==name
    page.mouse.move(1,1)
    page.wait_for_timeout(460)
    shot(page,size,'postcard')
    result.update(seconds=round(elapsed,2),initial=initial,late=len(requests)-initial,
                  labels=boxes,errors=errors,failed=failed,external=remote)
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
        assert r['tiles']==r['unique']==caps[size] and 18<=r['seconds']<=20.5
        assert not any(r[key] for key in ['labels','errors','external','failed','late','collisions','spills','small','caption']),size
