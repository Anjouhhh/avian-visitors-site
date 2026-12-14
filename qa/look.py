import os, sys, threading, http.server
from pathlib import Path
from playwright.sync_api import sync_playwright

sizes=['1440x900','1280x720','1024x768','768x1024','390x844','360x740']
class Local(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
host=http.server.ThreadingHTTPServer(('127.0.0.1',0),Local)
threading.Thread(target=host.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{host.server_port}/'
def connect(p):
    channel=os.environ.get('AVIAN_CHANNEL','chrome')
    return p.chromium.launch(channel=None if channel=='shell' else channel,headless=True)
def prepare(page):
    page.on('pageerror',lambda exc:print('ERROR',exc))
    page.on('console',lambda m: print(m.type,m.text) if m.type in ['error','warning'] else None)
    page.goto(url,wait_until="networkidle")
def viewport(name):
    w,h=map(int,name.split("x"))
    return {'width':w,'height':h}
def shot(page,size,which):
    page.screenshot(path=f"qa/{size}-{which}.png",timeout=10000)
if __name__=='__main__':
    with sync_playwright() as p:
        b=connect(p)
        page=b.new_page()
        prepare(page)
        for size in sys.argv[1:] or sizes:
            page.set_viewport_size(viewport(size))
            page.wait_for_timeout(360)
            shot(page,size,'exploded')
            print(size,flush=True)
        b.close()
