"""Test the served page from Chrome, using physical coordinates from the QA plates."""
import json, time
from pathlib import Path
from hashlib import sha256
from look import *
from screens import audit, rng, labels, painted
from playwright.sync_api import expect

manifest=json.loads(Path("assets/birds/manifest.json").read_text("utf-8"))
species=manifest['species']
assert len(species)==32
files=[p for s in species for p in s['poses']]
assert len(files)==64
for pose in files:
    data=(Path('assets/birds')/pose['file']).read_bytes()
    assert sha256(data).hexdigest()==pose['sha256']
print('PASS all 64 manifest hashes and 32 entries')
# The page reads the web copies (tools/birds.py): same birds, same order, sizes of the PNGs.
web=json.loads(Path("assets/birds/web/birds.json").read_text("utf-8"))
assert [(s['common_name'],s['scientific_name']) for s in web['species']]==[(s['common_name'],s['scientific_name']) for s in species]
for pose,copy in zip(files,[p for s in web['species'] for p in s['poses']]):
    png=(Path('assets/birds')/pose['file']).read_bytes()
    assert (copy['id'],copy['file'])==(pose['id'],Path(pose['file']).stem)
    assert (copy['w'],copy['h'])==(int.from_bytes(png[16:20],'big'),int.from_bytes(png[20:24],'big'))
    assert (Path('assets/birds/web')/(copy['file']+'.avif')).stat().st_size>0
print('PASS web copies match the manifest')
desktop={'lid':(730,170),'board':(670,420),'card':(390,330),'base':(732,646),'mic':(1150,456),'hood':(1160,196),'power':(280,490)}
phone={'lid':(180,198),'board':(160,332),'card':(57,305),'base':(180,436),'mic':(311,270),'hood':(316,150),'power':(126,548)}
# Fixed points read off the two exploded frame plates, not the JS hit regions.
frame_desktop={'wood':(350,507),'acrylic':(489,459),'mat':(592,391),'panel':(839,482),
               'zero':(1006,403),'storage':(1008,290),'upper':(1270,240),'lower':(1264,535),
               'lead':(1069,542),'adapter':(1035,646)}
frame_phone={'wood':(138,571),'acrylic':(153,492),'mat':(149,454),'panel':(180,359),
             'zero':(161,258),'storage':(182,235),'upper':(205,140),'lower':(152,199),
             'lead':(204,273),'adapter':(271,278)}
errors=[]
def new(b,size,**options):
    pg=b.new_page(viewport=viewport(size),**options)
    pg.on("pageerror",lambda e:errors.append(str(e)))
    pg.on("console",lambda m:errors.append(m.text) if m.type=="error" else None)
    pg.on('requestfailed',lambda r:errors.append('Failed '+r.url))
    pg.on('request',lambda r:errors.append('Unexpected '+r.url) if not r.url.startswith((url,'blob:','data:')) else None)
    return pg
def detail(pg,key):
    expect(pg.locator('body')).to_have_attribute('data-mode','detail')
    expected=pg.locator('[data-key='+key+']').get_attribute('aria-label').removeprefix('Inspect ')
    expect(pg.locator('#part-name')).to_have_text(expected)
    expect(pg.locator('#return')).to_be_focused()
def ready(pg,key):
    expect(pg.locator('body')).to_have_attribute('data-mode','open')
    expect(pg.locator('[data-key='+key+']')).to_be_focused()
def input_checks(b):
    pg=new(b,sizes[0])
    prepare(pg)
    pg.context.set_offline(True)
    # Real on-canvas selections and re-clicks. Include the 15 x 11 card.
    for key,(x,y) in desktop.items():
        pg.mouse.move(x,y)
        pg.wait_for_function("k=>document.querySelector('.part.hover')?.dataset.key===k",arg=key,timeout=1800)
        pg.wait_for_timeout(195)
        pg.mouse.click(x,y)
        detail(pg,key)
        pg.wait_for_timeout(675)
        pg.mouse.click(545,440)
        ready(pg,key)
        pg.wait_for_timeout(650)
    print('PASS mouse hover & click, enlarged view and second click x 7',flush=True)
    pg.emulate_media(reduced_motion='reduce')
    pg.mouse.move(1,1)
    pg.locator('#about').focus()
    for i,key in enumerate(desktop):
        pg.keyboard.press('Tab')
        label=pg.locator('[data-key='+key+']')
        expect(label).to_be_focused()
        assert label.evaluate("el=>getComputedStyle(el).outlineStyle")!='none'
        pg.keyboard.press('Enter' if i%2 else 'Space')
        detail(pg,key)
        pg.keyboard.press('Escape')
        ready(pg,key)
    print('PASS keyboard Tab, focus ring, Space/Enter & Escape x 7',flush=True)
    pg.locator('#about').click()
    expect(pg.locator('#about-page')).to_be_visible()
    assert pg.locator('#inventory li').count()==7
    assert pg.locator('#frame-inventory li').count()==10
    assert pg.locator('#links a').count()==5
    assert pg.locator('footer').inner_text()=='Based on Avian Visitors by Teddy Warner, a project built on BirdNET-Pi. Bird illustrations © Anjouhhh (AvianVisitors-China). Licensed CC BY-NC-SA 4.0, non-commercial.'
    assert pg.locator('footer a').count()==5
    pg.keyboard.press('Escape')
    expect(pg.locator('#about-page')).not_to_be_visible()
    pg.close()
    pg=new(b,sizes[-1],has_touch=True,is_mobile=True,reduced_motion='reduce')
    prepare(pg)
    pg.context.set_offline(True)
    for key,(x,y) in phone.items():
        pg.touchscreen.tap(x,y)
        detail(pg,key)
        pg.wait_for_timeout(100)
        pg.locator('#return').tap()
        ready(pg,key)
        pg.wait_for_timeout(90)
    print('PASS Chrome touch x 7, About dialog, parts, credit text & link counts',flush=True)
    # A stable canvas fingerprint while the mouse crosses the page confirms
    # reduced motion suppresses pointer parallax.
    pg.mouse.move(15,15)
    pg.wait_for_timeout(200)
    first=pg.locator('#plate').evaluate('el=>el.toDataURL()')
    pg.mouse.move(324,623)
    pg.wait_for_timeout(240)
    assert pg.locator('#plate').evaluate('el=>el.toDataURL()')==first
    before=time.monotonic()
    pg.locator('#listen').tap()
    pg.wait_for_selector('[data-mode=listening]')
    assert time.monotonic()-before<3.4
    pg.locator('#pause').tap()
    pg.locator('#enlarge').tap()
    pg.locator('[data-hours="168"]').tap()
    stats=audit(pg,12)
    print('Reduced motion phone',stats,flush=True)
    assert not stats['spills'] and not stats['collisions']
    for label in pg.locator('.bird span').all():
        name=label.inner_text().replace('\n',' ')
        label.tap(timeout=2000)
        expect(pg.locator('#postcard')).to_be_visible()
        assert pg.locator('#bird-name').inner_text().replace(' ','')==name.replace(' ',''),name
        pg.locator('#postcard .close').tap()
        expect(pg.locator('#postcard')).to_be_hidden()
    pg.locator('#listen').tap()
    pg.wait_for_selector('[data-mode=open]')
    print('PASS reduced motion, fixed pointer view, touch Listen, postcard & Take apart',flush=True)
    pg.close()

def frame_checks(b):
    for size,points,touch in [('1440x900',frame_desktop,False),('360x740',frame_phone,True)]:
        pg=new(b,size,has_touch=touch,is_mobile=touch,device_scale_factor=2 if touch else 1,
               reduced_motion='reduce')
        pg.add_init_script("""window.invalidCaptions=[];
          const put=CanvasRenderingContext2D.prototype.fillText;
          CanvasRenderingContext2D.prototype.fillText=function(text,...args){
            if(text==null||/undefined|NaN/.test(String(text)))invalidCaptions.push(String(text));
            return put.call(this,text,...args);
          }""")
        prepare(pg)
        pg.context.set_offline(True)
        pg.locator('[data-sheet=frame]').click()
        expect(pg.locator('.part:visible')).to_have_count(10)
        pg.wait_for_timeout(120)
        for index,(key,(x,y)) in enumerate(points.items(),1):
            if touch:
                pg.touchscreen.tap(x,y)
            else:
                pg.mouse.move(x,y)
                expect(pg.locator('.part.hover')).to_have_attribute('data-key',key,timeout=1500)
                pg.mouse.click(x,y)
            detail(pg,key)
            expect(pg.locator('#part-id')).to_have_text(f'II · Part {index:02} / 10')
            pg.wait_for_timeout(90)
            if touch:
                pg.locator('#return').tap()
            else:
                pg.mouse.click(500,420)
            ready(pg,key)
            pg.wait_for_timeout(100)
        assert not pg.evaluate('invalidCaptions'),pg.evaluate('invalidCaptions')
        if not touch:
            pg.locator('#about').focus()
            for i,key in enumerate(points):
                pg.keyboard.press('Tab')
                label=pg.locator('[data-key='+key+']')
                expect(label).to_be_focused()
                assert label.evaluate("el=>getComputedStyle(el).outlineStyle")!='none'
                pg.keyboard.press('Space' if i%2 else 'Enter')
                detail(pg,key)
                pg.keyboard.press('Escape')
                ready(pg,key)
        pg.locator('[data-sheet=station]').click()
        expect(pg.locator('.part:visible')).to_have_count(7)
        pg.locator('[data-sheet=frame]').click()
        pg.locator('#listen').click()
        pg.wait_for_selector('[data-mode=listening]')
        pg.locator('#enlarge').focus()
        pg.keyboard.press('Enter')
        expect(pg.locator('#fold')).to_be_focused()
        pg.keyboard.press('Escape')
        expect(pg.locator('#enlarge')).to_be_focused()
        pg.locator('#listen').click()
        pg.wait_for_selector('[data-mode=open]')
        expect(pg.locator('#status')).to_have_text('frame disassembled')
        expect(pg.locator('#enlarge')).to_be_hidden()
        expect(pg.locator('.part:visible')).to_have_count(10)
        print('PASS',size,'10 frame parts, plate switch, print focus, return to Plate II',flush=True)
        pg.close()

def timeline(b):
    pg=new(b,'1280x720')
    rng(pg)
    pg.add_init_script("""window.states=[];window.sounds=0;window.printSources=[];
      // Record the images actually sent to the framed canvas. Compare these
      // with the independent DOM images in the labelled enlargement.
      const ctx=CanvasRenderingContext2D.prototype,draw=ctx.drawImage,clear=ctx.clearRect;
      ctx.drawImage=function(img,...a){
        if(this.canvas.id==='impression')printSources.push(img.src);
        return draw.call(this,img,...a);
      };
      ctx.clearRect=function(...a){
        if(this.canvas.id==='impression')printSources.length=0;
        return clear.apply(this,a);
      };
      const play=AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start=function(...a){window.sounds++;return play.apply(this,a)};
      document.addEventListener('DOMContentLoaded',()=>{
        new MutationObserver(()=>window.states.push(document.querySelector('#status').textContent))
          .observe(document.querySelector('#status'),{childList:true});
      });""")
    prepare(pg)
    pg.context.set_offline(True)
    assert pg.evaluate('sounds')==0
    expect(pg.locator('#sound')).to_have_attribute('aria-pressed','false')
    pg.locator('#sound').click()
    pg.locator('#listen').dblclick(delay=40)
    pg.wait_for_selector('[data-mode=listening]',timeout=22500)
    events=pg.evaluate('states')
    assert events[:7]==['inserting microSD','connecting microphone','seating board','closing lid','fitting microphone','connecting power','starting station'],events
    assert events[7:17]==['moving to the frame','seating the acrylic','fitting the window mat',
        'seating the display','inserting frame microSD','connecting 40 pins','routing micro-USB',
        'joining the back plates','powering the frame','syncing the print'],events
    assert pg.evaluate('sounds')>=18
    pg.locator('#sound').click()
    pg.locator('#pause').click()
    expect(pg.locator('[data-hours="24"]')).to_have_attribute('aria-pressed','true')
    expect(pg.locator('#print')).to_be_hidden()
    pg.locator('#enlarge').click()
    pg.wait_for_selector('.bird')
    def compare_print():
        sources,images=pg.evaluate("""()=>[printSources,[...document.querySelectorAll('.bird img')].map(el=>el.src)]""")
        assert sources and sorted(sources)==sorted(images),(sources,images)
    day=pg.locator('.bird').count()
    compare_print()
    pg.locator('[data-hours="1"]').click()
    pg.wait_for_function('n=>document.querySelectorAll(".bird").length<n',arg=day)
    count=pg.locator('.bird').count()
    compare_print()
    pg.locator('[data-hours="168"]').click()
    pg.wait_for_function('document.querySelectorAll(".bird").length===23')
    compare_print()
    assert count<day<=23
    print('PASS Listen double press, ordered assembly, sound sources, windows',count,day,23,flush=True)
    before=pg.evaluate("[...document.querySelectorAll('.bird')].map(n=>[n.ariaLabel,n.style.left,n.style.top])")
    for size,n in [('1440x900',28),('360x740',12)]:
        pg.set_viewport_size(viewport(size))
        pg.wait_for_function("n=>document.querySelectorAll('.bird').length===n",arg=n)
    pg.set_viewport_size(viewport('1280x720'))
    pg.wait_for_function("document.querySelectorAll('.bird').length===23")
    assert sorted(before)==sorted(pg.evaluate("[...document.querySelectorAll('.bird')].map(n=>[n.ariaLabel,n.style.left,n.style.top])"))
    print('PASS same collage positions after resize round trip',flush=True)
    pg.locator('#clear').click()
    expect(pg.locator('.bird')).to_have_count(0)
    expect(pg.locator('#empty')).to_be_visible()
    assert pg.evaluate("""!document.querySelector('#impression').getContext('2d')
        .getImageData(0,0,800,1132).data.some(v=>v)""")
    pg.wait_for_timeout(6100)
    expect(pg.locator('.bird')).to_have_count(0)
    pg.locator('#pause').click()
    pg.wait_for_selector('.bird',timeout=7500)
    assert pg.locator('#record').inner_text()[2]==':'
    pg.wait_for_timeout(450)
    pg.locator('#fold').click()
    expect(pg.locator('#enlarge')).to_be_focused()
    pg.locator('#listen').click()
    pg.wait_for_selector('[data-mode=open]',timeout=22500)
    reverse=pg.evaluate('states')
    removal=[
        'clearing the print','disconnecting power','lifting the back plates','unrouting micro-USB',
        'releasing 40 pins','removing frame microSD','lifting the display','lifting the window mat',
        'lifting the acrylic','returning to station']
    assert [s for s in reverse if s in removal]==removal,reverse
    expect(pg.locator('.bird')).to_have_count(0)
    expect(pg.locator('#status')).to_have_text('station disassembled')
    print('PASS pause six seconds, clear, resume, timed detection, reverse',flush=True)
    pg.close()

def compact_guide(b):
    pg=new(b,'320x568',has_touch=True,is_mobile=True,reduced_motion='reduce')
    rng(pg)
    prepare(pg)
    pg.context.set_offline(True)
    for size in ['320x568','375x667','568x320','667x375','844x390','915x412']:
        pg.set_viewport_size(viewport(size))
        for sheet in ['station','frame']:
            pg.locator('[data-sheet='+sheet+']').tap()
            pg.wait_for_timeout(220)
            issues=labels(pg)
            assert not issues,(size,sheet,issues)
    pg.locator('#listen').tap()
    pg.wait_for_selector('[data-mode=listening]')
    pg.locator('#pause').tap()
    pg.locator('[data-hours="168"]').tap()
    pg.wait_for_function('document.querySelectorAll(".bird").length===12')
    for size in ['320x568','568x320']:
        pg.set_viewport_size(viewport(size))
        pg.wait_for_timeout(430)
        assert painted(pg),size
        pg.locator('#enlarge').tap()
        pg.wait_for_selector('#birds.extended')
        tile=max(pg.locator('.bird').all(),key=lambda el:el.evaluate('el=>el.offsetTop'))
        tile.locator('span').tap()
        expect(pg.locator('#bird-name')).to_have_text(tile.get_attribute('aria-label'))
        assert pg.locator('#birds').evaluate('el=>el.scrollTop>0')
        pg.locator('#postcard .close').tap()
        pg.locator('#fold').tap()
    print('PASS compact controls on six viewports and postcards after portrait / landscape scrolling',flush=True)
    pg.close()

def field_guide(b):
    pg=new(b,'1024x768',reduced_motion='reduce')
    pg.clock.install()
    prepare(pg)
    # Use the actual page controls. Choose successive uniform draws and
    # advance the browser clock past one normal detection interval each time.
    pg.context.set_offline(True)
    pg.locator('#listen').click()
    pg.wait_for_selector('[data-mode=listening]')
    pg.locator('#enlarge').click()
    pg.wait_for_selector('.bird')
    pg.locator('#clear').click()
    pg.clock.pause_at(pg.evaluate('new Date(Date.now()+1800).toISOString()'))
    for i,s in enumerate(species):
        pg.evaluate('i=>{let n=0; Math.random=()=> n++===0?.99:(i+.5)/32}',i)
        pg.clock.fast_forward(6100)
        expect(pg.locator('.bird')).to_have_count(1,timeout=4000)
        bird=pg.locator('.bird')
        assert bird.get_attribute('aria-label')==s['common_name'],(i,bird.get_attribute('aria-label'))
        bird.focus();pg.keyboard.press('Enter')
        expect(pg.locator('#postcard')).to_be_visible()
        assert pg.locator('#scientific').inner_text()==s['scientific_name']
        for pose in s['poses']:
            pg.locator('[data-pose='+pose['id']+']').evaluate('el=>el.click()')
            assert pg.locator('#portraits img:visible').evaluate("im=>im.naturalWidth>0&&im.complete&&im.dataset.id")==pose['id']
        pg.keyboard.press('Escape')
        pg.clock.fast_forward(20)
        expect(pg.locator('#postcard')).not_to_be_visible()
        if i==0:
            pg.evaluate("()=>{let n=0;Math.random=()=>n++===0?.99:.001}")
            pg.clock.fast_forward(6030)
            expect(pg.locator('.bird.pulse')).to_have_count(1)
            expect(bird).to_have_count(1)
        pg.locator('#clear').evaluate("el=>el.click()")
        expect(bird).to_have_count(0)
    print('PASS all 32 species by controlled draws, 64 decoded poses, repeats pulse once, keyboard postcard',flush=True)
    pg.close()

if __name__=='__main__':
    with sync_playwright() as p:
        b=connect(p)
        print('Chrome',b.version,flush=True)
        for test in [input_checks,frame_checks,timeline,field_guide,compact_guide]:
            if not sys.argv[1:] or test.__name__ in sys.argv[1:]:test(b)
        b.close()
    assert not errors,errors
    print('PASS no page errors, console errors, failed or external requests')
