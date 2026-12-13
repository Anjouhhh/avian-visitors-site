"""Disconnect on the browser's load event, before any UI actions."""
from look import *
import time
with sync_playwright() as p:
    b=connect(p)
    for iteration in range(int(sys.argv[1]) if len(sys.argv)>1 else 1):
        pg=b.new_page(reduced_motion='reduce')
        errors=[]
        pg.on("requestfailed",lambda r:errors.append((r.url,r.failure)))
        pg.on("pageerror",lambda e:errors.append(str(e)))
        pg.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
        t=time.monotonic()
        pg.goto(url,wait_until='load')
        pg.context.set_offline(True)
        load=time.monotonic()-t
        pg.wait_for_timeout(550)
        timings=pg.evaluate("""()=>{
          const load=performance.getEntriesByType('navigation')[0].loadEventEnd;
          const req=performance.getEntriesByType('resource').filter(r=>r.name.startsWith('http'));
          return {load,files:req.length,after:req.filter(r=>r.startTime>load).map(r=>r.name),latest:Math.max(...req.map(r=>r.responseEnd))};
        }""")
        print('Load',round(load,2),'seconds',timings,'errors',len(errors),errors[:2],flush=True)
        assert not errors and not timings['after']
        pg.locator('#listen').click()
        pg.wait_for_selector('.bird',timeout=5000)
        pg.locator('[data-hours="168"]').click()
        pg.wait_for_function("document.querySelectorAll('.bird').length===23",timeout=5000)
        pg.locator('.bird').first.focus()
        pg.keyboard.press('Enter')
        pg.wait_for_selector('#postcard[open]')
        assert pg.locator('#portraits img').count()==2 and not errors,errors
        print('PASS full week and both poses while offline',flush=True)
        pg.close()
    b.close()
