"""Test the served page from Chrome, using physical coordinates from the QA plates."""
import json, time
from pathlib import Path
from hashlib import sha256
from look import *
from screens import audit, rng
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
desktop={'lid':(730,170),'board':(670,420),'card':(390,330),'base':(732,646),'mic':(1150,456),'hood':(1160,196),'power':(280,490)}
phone={'lid':(180,198),'board':(160,332),'card':(57,305),'base':(180,436),'mic':(311,270),'hood':(316,150),'power':(126,548)}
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
    assert time.monotonic()-before<2.75
    pg.locator('#pause').tap()
    pg.locator('[data-hours="168"]').tap()
    stats=audit(pg,12)
    print('Reduced motion phone',stats,flush=True)
    assert not stats['spills'] and not stats['collisions']
    pg.locator('.bird span').first.tap()
    expect(pg.locator('#postcard')).to_be_visible()
    pg.locator('#postcard .close').tap()
    pg.locator('#listen').tap()
    pg.wait_for_selector('[data-mode=open]')
    print('PASS reduced motion, fixed pointer view, touch Listen, postcard & Take apart',flush=True)
    pg.close()

def timeline(b):
    pg=new(b,'1280x720')
    rng(pg)
    pg.add_init_script("""window.states=[];window.sounds=0;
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
    pg.wait_for_selector('[data-mode=listening]',timeout=11500)
    events=pg.evaluate('states')
    assert events[:7]==['inserting microSD','connecting microphone','seating board','closing lid','fitting microphone','connecting power','starting station'],events
    assert pg.evaluate('sounds')>=8
    pg.locator('#sound').click()
    pg.locator('#pause').click()
    pg.wait_for_selector('.bird')
    count=pg.locator('.bird').count()
    pg.locator('[data-hours="24"]').click()
    pg.wait_for_function('n=>document.querySelectorAll(".bird").length>n',arg=count)
    day=pg.locator('.bird').count()
    pg.locator('[data-hours="168"]').click()
    pg.wait_for_function('document.querySelectorAll(".bird").length===23')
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
    pg.wait_for_timeout(6100)
    expect(pg.locator('.bird')).to_have_count(0)
    pg.locator('#pause').click()
    pg.wait_for_selector('.bird',timeout=7500)
    assert pg.locator('#record').inner_text()[2]==':'
    pg.wait_for_timeout(450)
    pg.locator('#listen').click()
    pg.wait_for_selector('[data-mode=open]',timeout=11000)
    expect(pg.locator('.bird')).to_have_count(0)
    expect(pg.locator('#status')).to_have_text('station disassembled')
    print('PASS pause six seconds, clear, resume, timed detection, reverse',flush=True)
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
        for test in [input_checks,timeline,field_guide]:
            if not sys.argv[1:] or test.__name__ in sys.argv[1:]:test(b)
        b.close()
    assert not errors,errors
    print('PASS no page errors, console errors, failed or external requests')
