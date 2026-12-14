"""Where QA pages render. Every QA script launches its browser through connect().

AVIAN_BACKEND=gpu (default)  Chrome for Testing, pinned to this Playwright's build, in new headless
                             mode on Windows with ANGLE on D3D11. From WSL the Playwright driver
                             runs as Windows node.exe over stdio interop: no window, no port to open.
                             Fast QA only: GPU 2D canvas output differs between runs (D3D11: about
                             200 pixels a frame; D3D11on12: 1-3 pixels, but 70% slower), so
                             pixel-perfect acceptance and perf numbers use the software backend.
AVIAN_BACKEND=software       Playwright's bundled headless shell with SwiftShader, the renderer of
                             the v1 measurements. Only an explicit choice; gpu never falls back to it.

A launch fails unless the environment is the one asked for: the pinned browser version, WebGL on
the expected adapter (AVIAN_GPU, default 'RTX 4060'), chrome://gpu reporting canvas, compositing and
rasterization hardware accelerated, and the site's fonts installed. ENV records what was found;
results carry ENV['id'] so captures from different renderers are never compared.

  python qa/backend.py setup   copy this Playwright driver to Windows and install its Chromium
  python qa/backend.py check   launch once and print the environment
"""
import json, os, platform, re, shutil, subprocess, sys
from pathlib import Path
import playwright
from playwright._repo_version import version as PLAYWRIGHT
import playwright._impl._transport as transport

BACKEND=os.environ.get('AVIAN_BACKEND','gpu')
ADAPTER=os.environ.get('AVIAN_GPU','RTX 4060')
DRIVER=Path(playwright.__file__).parent/'driver'/'package'
PINNED=next(b['browserVersion'] for b in json.loads((DRIVER/'browsers.json').read_text())['browsers'] if b['name']=='chromium')
WSL=sys.platform=='linux' and 'microsoft' in platform.release().lower()
# Each font against a generic of another kind: Chrome's own monospace on Windows is Consolas.
FONTS={'Baskerville Old Face':'monospace','Consolas':'serif','Georgia':'monospace'}
ACCELERATED=['Canvas','Compositing','Rasterization','WebGL']
ENV={}

def windows(*cmd):
    """Run a Windows command from WSL; /mnt/c avoids cmd.exe's complaint about a UNC working folder."""
    return subprocess.run(['cmd.exe','/c',*cmd],capture_output=True,text=True,cwd='/mnt/c').stdout.strip()

def windows_driver():
    """(node.exe as a WSL path, cli.js as a Windows path) of this Playwright build's copy on Windows."""
    home=windows('echo','%LOCALAPPDATA%')
    node=windows('where','node').splitlines()
    if not node:raise RuntimeError('the gpu backend needs Node.js on Windows (node.exe on PATH)')
    wsl=lambda p:subprocess.run(['wslpath','-u',p],capture_output=True,text=True).stdout.strip()
    folder=f'{home}\\avian-qa\\playwright-{PLAYWRIGHT}'
    return wsl(node[0]),folder,wsl(folder)

if BACKEND=='gpu' and WSL:
    NODE,FOLDER,_=windows_driver()
    transport.compute_driver_executable=lambda:(NODE,FOLDER+'\\cli.js')

PROBE="""async fonts=>{
  const g=document.createElement('canvas').getContext('webgl'),x=g&&g.getExtension('WEBGL_debug_renderer_info');
  const c=document.createElement('canvas').getContext('2d'),w=f=>{c.font='40px '+f;return c.measureText('Avian Visitors 0123 Wg').width};
  return {renderer:x?g.getParameter(x.UNMASKED_RENDERER_WEBGL):null,
          fonts:Object.fromEntries(Object.entries(fonts).map(([f,generic])=>[f,w(`"${f}",${generic}`)!==w(generic)]))}}"""
FEATURES="""()=>{const t=document.querySelector('info-view')?.shadowRoot?.textContent||'';
  const i=t.indexOf('Graphics Feature Status'),j=t.indexOf('Version Information');return i>=0&&j>i&&t.slice(i,j)}"""

def inspect(b):
    page=b.new_page()
    found=page.evaluate(PROBE,FONTS)
    features={}
    if BACKEND=='gpu':   # the headless shell has no chrome://gpu
        page.goto('chrome://gpu')
        status=page.wait_for_function(FEATURES,timeout=15000).json_value()
        features={k:v.strip() for k,v in re.findall(r'\*\s*([\w ]+?):\s*([^*]+)',status)}
    page.close()
    renderer=found['renderer'] or ''
    env={'backend':BACKEND,'browser':b.version,'playwright':PLAYWRIGHT,'renderer':renderer,
         'features':{k:features.get(k) for k in ACCELERATED},'fonts':found['fonts'],
         'host':platform.platform()}
    slug=re.sub(r'[^a-z0-9]+','-',(re.search(r'(RTX \w+|SwiftShader|llvmpipe)',renderer) or [renderer])[0].lower())
    api=re.search(r'Direct3D11on12|D3D11|Vulkan|OpenGL',renderer)
    env['id']='-'.join(filter(None,[BACKEND,b.version,slug,api and api[0].lower()]))
    return env

def connect(p):
    """Launch the browser of AVIAN_BACKEND, or fail saying what is wrong with the environment."""
    if BACKEND=='gpu':
        if sys.platform!='win32' and not WSL:raise RuntimeError('the gpu backend renders on Windows: run from Windows or WSL')
        b=p.chromium.launch(channel='chromium',headless=True,args=['--use-angle=d3d11','--enable-gpu-rasterization'])
    elif BACKEND=='software':
        b=p.chromium.launch(headless=True)
    else:raise RuntimeError(f'AVIAN_BACKEND must be gpu or software, not {BACKEND!r}')
    env=inspect(b);problems=[]
    if env['browser']!=PINNED:problems.append(f"browser {env['browser']}, pinned {PINNED}")
    if BACKEND=='gpu':
        if ADAPTER not in env['renderer']:problems.append(f"renderer {env['renderer']!r}, want {ADAPTER}")
        problems+=[f'{k}: {v}' for k,v in env['features'].items() if not (v or '').startswith('Hardware accelerated')]
    elif 'SwiftShader' not in env['renderer']:problems.append(f"renderer {env['renderer']!r}, want SwiftShader")
    # On Linux the software backend finds the fonts through XDG_DATA_HOME/fonts.
    problems+=[f'font missing: {f}' for f,ok in env['fonts'].items() if not ok]
    if problems:
        b.close();raise RuntimeError(f'{BACKEND} backend not as pinned: '+'; '.join(problems))
    ENV.clear();ENV.update(env)
    return b

def setup():
    """Copy this Playwright build's driver to Windows and install the Chromium it pins."""
    node,folder,target=windows_driver()
    if not Path(target,'cli.js').exists():shutil.copytree(DRIVER,target)
    subprocess.run([node,folder+'\\cli.js','install','chromium'],check=True,cwd='/mnt/c')

if __name__=='__main__':
    if sys.argv[1:]==['setup']:setup()
    else:
        from playwright.sync_api import sync_playwright
        with sync_playwright() as p:
            connect(p).close()
        print(json.dumps(ENV,indent=1,ensure_ascii=False))
