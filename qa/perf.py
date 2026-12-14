"""Measure transfer, offline readiness and main-thread cost with CDP.

  python qa/perf.py [--runs 3] [--out perf.json] [--only h1,h3,s1,s3] [--profile]
                    [--viewport 1440x900] [--dpr 1]

H1  bytes on the wire (encodedDataLength) until the network goes quiet after
    load, with the cache disabled. By then every illustration is in memory.
H2  seconds from navigation start (timeOrigin) until the illustration library
    resolves, under 20 Mbps down / 40 ms RTT. Since perf-10x the page marks it
    ('birds-ready'). v1.1.0 has no mark: its library resolves on the last
    illustration onload, which is used instead. Also reported: the last response
    finishing, from the document request (the phase 1 baseline's H2).
H3  main-thread busy time over 10 s, untouched, open state: station and #frame.
    busy_ms is wall time of main-thread tasks (Performance.getMetrics
    TaskDuration); cpu_ms is the same in thread CPU time, steadier on a busy host.
S1  per-frame main-thread time during the station assembly: all top-level
    tasks between the start of one rendering frame and the next (p50/p95/max),
    between marks set just before the click and just after listening starts.
    Also reported: the rAF callbacks alone and the interval between frames.
S3  as H3, 2 s after the assembly ends, while listening.
Every run pins the viewport and DPR (default 1440x900 at 1), reduced motion off, Asia/Shanghai time zone,
en-GB locale, the wall clock (Date starts at 2026-05-12 15:30 local and runs
in real time) and Math.random. Each value is the median of --runs. --profile adds JS self-time and trace
event hotspots (idle, assembly, listening); it is not used for the numbers.
Set AVIAN_CHANNEL=shell for Playwright's bundled headless shell (no Chrome installed).
"""
from look import *
import argparse, json, os, platform, statistics, time

VIEW={'width':1440,'height':900}; DPR=1
DOWN=20e6/8; RTT=40; QUIET=3.0; WINDOW=10.0
SEED="""(()=>{let s=0x9e3779b9;Math.random=()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);
t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}})()"""
# Cross-check for H2: when the last illustration fires onload inside the page.
ONLOAD="""(()=>{const d=Object.getOwnPropertyDescriptor(HTMLImageElement.prototype,'src');window.__birds=[];
Object.defineProperty(HTMLImageElement.prototype,'src',{...d,set(v){if(String(v).includes('assets/birds/'))
this.addEventListener('load',()=>__birds.push(performance.now()),{once:true});d.set.call(this,v)}})})()"""
START_MS=1778571000000   # 2026-05-12T07:30:00Z, 15:30 in Shanghai, birds active
CLOCK="""(()=>{const R=Date,off=%d-R.now();class D extends R{constructor(...a){super(...(a.length?a:[R.now()+off]))}
static now(){return R.now()+off}};window.Date=D})()"""%START_MS
TRACE=['devtools.timeline','disabled-by-default-devtools.timeline','toplevel','blink.user_timing']
PROFILE_TRACE=TRACE+['v8.execute']

def browser(p):
    channel=os.environ.get('AVIAN_CHANNEL','chrome')
    return p.chromium.launch(channel=None if channel=='shell' else channel,headless=True)

def open_page(b):
    ctx=b.new_context(viewport=VIEW,device_scale_factor=DPR,reduced_motion='no-preference',
                      timezone_id='Asia/Shanghai',locale='en-GB')
    ctx.add_init_script(SEED);ctx.add_init_script(CLOCK)
    page=ctx.new_page()
    page.on('pageerror',lambda e:print('ERROR',e,flush=True))
    return page,ctx.new_cdp_session(page)

def throttle(cdp):
    rule={'latency':RTT,'downloadThroughput':DOWN,'uploadThroughput':-1}
    try:cdp.send('Network.emulateNetworkConditions',{'offline':False,**rule})
    except Exception:
        cdp.send('Network.emulateNetworkConditionsByRule',
                 {'offline':False,'matchedNetworkConditions':[{'urlPattern':'',**rule}]})

class Wire:
    """Every http request of one page, from CDP Network events."""
    def __init__(self,cdp):
        self.sent,self.done,self.failed,self.touched={},{},[],time.monotonic()
        cdp.on('Network.requestWillBeSent',self.send)
        cdp.on('Network.loadingFinished',self.finish)
        cdp.on('Network.loadingFailed',self.fail)
    def send(self,e):
        if e['request']['url'].startswith('http'):self.sent[e['requestId']]=(e['timestamp'],e['request']['url']);self.touched=time.monotonic()
    def fail(self,e):
        self.failed.append(e['requestId']);self.touched=time.monotonic()
    def finish(self,e):
        if e['requestId'] in self.sent:self.done[e['requestId']]=(e['timestamp'],e['encodedDataLength']);self.touched=time.monotonic()
    def busy(self):return any(r not in self.done and r not in self.failed for r in self.sent)
    def last(self):return max([t for t,_ in self.done.values()],default=0)

def settle(page,wire,limit=240):
    """Wait for load, then until nothing has been in flight for QUIET seconds."""
    page.wait_for_load_state('load',timeout=limit*1000)
    start=time.monotonic()
    while time.monotonic()-start<limit:
        page.wait_for_timeout(250)
        if not wire.busy() and wire.done and time.monotonic()-wire.touched>=QUIET:return
    raise TimeoutError('network never went quiet')

def transfer(b):
    page,cdp=open_page(b);page.add_init_script(ONLOAD)
    cdp.send('Network.enable');cdp.send('Network.setCacheDisabled',{'cacheDisabled':True});throttle(cdp)
    wire=Wire(cdp)
    page.goto(url,wait_until='commit')
    settle(page,wire)
    first=min(t for t,_ in wire.sent.values())
    kinds={}
    for rid,(t,size) in wire.done.items():
        u=wire.sent.get(rid,(0,''))[1]
        if not u:continue
        k='illustration' if '/assets/birds/' in u and not u.endswith('.json') else u.rsplit('.',1)[-1].split('?')[0] if '.' in u.rsplit('/',1)[-1] else 'html'
        kinds[k]=kinds.get(k,0)+size
    nav=page.evaluate("JSON.stringify(performance.getEntriesByType('navigation')[0])")
    onload=page.evaluate("__birds")
    mark=page.evaluate("performance.getEntriesByName('birds-ready')[0]?.startTime??null")
    ready=mark if mark is not None else max(onload,default=0)
    out={'h1_bytes':sum(s for _,s in wire.done.values()),'h2_seconds':round(ready/1000,3),
         'h2_signal':'birds-ready mark' if mark is not None else 'last illustration onload',
         'last_response_seconds':round(wire.last()-first,3),
         'requests':len(wire.sent),'illustrations':sum('/assets/birds/' in u and not u.endswith('.json') for _,u in wire.sent.values()),
         'failed':[wire.sent[r][1] for r in wire.failed if r in wire.sent],'bytes_by_kind':kinds,'load_event_seconds':round(json.loads(nav)['loadEventEnd']/1000,3),
         'illustration_onloads':len(onload),'last_illustration_onload_seconds':round(max(onload,default=0)/1000,3)}
    page.context.close()
    assert not out['failed'] and out['illustrations']>=64,out
    return out

def metrics(cdp):
    return {m['name']:m['value'] for m in cdp.send('Performance.getMetrics')['metrics']}

def busy(page,cdp,seconds=WINDOW):
    cpu=page.context.new_cdp_session(page);cpu.send('Performance.enable',{'timeDomain':'threadTicks'})
    a,c=metrics(cdp),metrics(cpu);page.wait_for_timeout(seconds*1000);z,y=metrics(cdp),metrics(cpu)
    span=z['Timestamp']-a['Timestamp']
    d={k:round((z[k]-a[k])*1000,1) for k in ['TaskDuration','ScriptDuration','LayoutDuration','RecalcStyleDuration']}
    return {'busy_ms':d['TaskDuration'],'busy_pct':round(d['TaskDuration']/10/span,2),
            'cpu_ms':round((y['TaskDuration']-c['TaskDuration'])*1000,1),'script_ms':d['ScriptDuration'],
            'layout_ms':d['LayoutDuration'],'style_ms':d['RecalcStyleDuration'],'window_s':round(span,2)}

def ready(b,where=''):
    page,cdp=open_page(b)
    cdp.send('Network.enable');wire=Wire(cdp);cdp.send('Performance.enable')
    page.goto(url+where,wait_until='commit');settle(page,wire)
    page.wait_for_timeout(1000)
    assert page.locator('body').get_attribute('data-mode')=='open'
    assert page.locator('body').get_attribute('data-plate')==('frame' if where=='#frame' else 'station')
    return page,cdp

def idle(b,where):
    page,cdp=ready(b,where);out=busy(page,cdp);page.context.close();return out

def assemble(page):
    page.locator('#listen').click()
    page.wait_for_selector('body[data-mode=listening]',timeout=60000)

class Tracer:
    """A trace bracketed by perf-a and perf-z marks, which also identify the page's main thread."""
    def __init__(self,cdp,categories=TRACE):
        self.cdp,self.events,self.complete,self.categories=cdp,[],None,categories
        cdp.on('Tracing.dataCollected',lambda e:self.events.extend(e['value']))
        cdp.on('Tracing.tracingComplete',lambda e:setattr(self,'complete',e))
    def start(self,page):
        self.cdp.send('Tracing.start',{'transferMode':'ReportEvents',
            'traceConfig':{'includedCategories':self.categories,'recordMode':'recordAsMuchAsPossible'}})
        page.evaluate("performance.mark('perf-a')")
    def stop(self,page):
        page.evaluate("performance.mark('perf-z')")
        self.cdp.send('Tracing.end')
        for _ in range(300):
            if self.complete:break
            page.wait_for_timeout(100)
        assert self.complete and not self.complete.get('dataLossOccurred'),'trace incomplete or lost data'
        marks={e['name']:e for e in self.events if e.get('name') in ('perf-a','perf-z')}
        a,z=marks['perf-a'],marks['perf-z']
        self.window=(a['ts'],z['ts'])
        self.pid,self.tid=a['pid'],a['tid']
        return [e for e in self.events if (e['pid'],e.get('tid'))==(self.pid,self.tid) and e.get('ph')=='X' and 'dur' in e]
    def frame_starts(self):
        """Start of each rendering frame in the window; one per frame however many rAF callbacks run."""
        lo,hi=self.window
        mine=[e for e in self.events if e.get('pid')==self.pid and lo<=e.get('ts',0)<=hi]
        starts=sorted({e['ts'] for e in mine if e.get('name')=='AnimationFrame' and e.get('ph')=='b'})
        return starts or sorted(e['ts'] for e in mine if e.get('name')=='FireAnimationFrame')

def per_frame(events,starts):
    """Main-thread busy ms in each [frame i, frame i+1), from the union of top-level tasks."""
    spans=sorted((e['ts'],e['ts']+e['dur']) for e in events if e['name'] in ('RunTask','ThreadControllerImpl::RunTask'))
    merged=[]
    for a,b in spans:
        if merged and a<=merged[-1][1]:merged[-1][1]=max(merged[-1][1],b)
        else:merged.append([a,b])
    out=[];j=0
    for lo,hi in zip(starts,starts[1:]):
        while j<len(merged) and merged[j][1]<=lo:j+=1
        k,total=j,0
        while k<len(merged) and merged[k][0]<hi:
            total+=min(hi,merged[k][1])-max(lo,merged[k][0]);k+=1
        out.append(total/1000)
    return out

def percentile(values,q):
    values=sorted(values);return values[min(len(values)-1,int(round(q*(len(values)-1))))]

def frames(b):
    page,cdp=ready(b);tracer=Tracer(cdp)
    tracer.start(page);a=metrics(cdp)
    assemble(page)
    z=metrics(cdp);events=tracer.stop(page)
    lo,hi=tracer.window
    starts=tracer.frame_starts()
    rafs=[e['dur']/1000 for e in events if e['name']=='FireAnimationFrame' and lo<=e['ts']<=hi]
    assert len(starts)>10 and rafs,'no animation frames traced'
    work=per_frame(events,starts+[hi])
    gaps=[(b-a)/1000 for a,b in zip(starts,starts[1:])]
    span=(hi-lo)/1e6
    r=lambda v:round(v,3)
    out={'frames':len(starts),'fps':round(len(starts)/span,1),
         'frame_busy_p50_ms':r(percentile(work,.5)),'frame_busy_p95_ms':r(percentile(work,.95)),'frame_busy_max_ms':r(max(work)),
         'raf_p50_ms':r(percentile(rafs,.5)),'raf_p95_ms':r(percentile(rafs,.95)),'raf_max_ms':r(max(rafs)),
         'interval_p50_ms':r(percentile(gaps,.5)),'interval_p95_ms':r(percentile(gaps,.95)),'over_16_7ms':sum(w>16.7 for w in work),
         'busy_ms':round((z['TaskDuration']-a['TaskDuration'])*1000,1),'span_s':round(span,2)}
    page.context.close();return out

def listening(b):
    page,cdp=ready(b);assemble(page);page.wait_for_timeout(2000)
    out=busy(page,cdp);page.context.close();return out

def hotspots(b):
    """Where idle, assembly and listening time goes: JS self time and trace events."""
    def run(label,where,act):
        page,cdp=ready(b,where);tracer=Tracer(cdp,PROFILE_TRACE)
        cdp.send('Profiler.enable');cdp.send('Profiler.setSamplingInterval',{'interval':200})
        if label=='listening':assemble(page);page.wait_for_timeout(2000)
        cdp.send('Profiler.start');tracer.start(page)
        act(page)
        profile=cdp.send('Profiler.stop')['profile'];events=tracer.stop(page);page.context.close()
        nodes={n['id']:n['callFrame'] for n in profile['nodes']};self_ms={}
        # timeDeltas[i] is the gap before samples[i], so sample i lasts timeDeltas[i+1].
        for sid,dt in zip(profile['samples'],profile['timeDeltas'][1:]):
            f=nodes[sid];k=f"{f['functionName'] or '(anonymous)'} {f['url'].rsplit('/',1)[-1]}:{f['lineNumber']+1}" if f['url'] else f['functionName']
            self_ms[k]=self_ms.get(k,0)+dt/1000
        for k in ['(idle)','(program)','(root)']:self_ms.pop(k,None)
        totals={}
        for e in events:totals[e['name']]=totals.get(e['name'],0)+e['dur']/1000
        top=lambda d,n:[[k,round(v,1)] for k,v in sorted(d.items(),key=lambda kv:-kv[1])[:n]]
        return {'js_self_ms':top(self_ms,12),'trace_inclusive_ms':top(totals,15)}
    wait=lambda page:page.wait_for_timeout(WINDOW*1000)
    return {'idle_station':run('idle','',wait),'idle_frame':run('idle','#frame',wait),
            'assembly':run('assembly','',assemble),'listening':run('listening','',wait)}

def git(*args):
    import subprocess
    try:return subprocess.run(['git',*args],capture_output=True,text=True).stdout.strip()
    except OSError:return None

TASKS={'h1':lambda b:transfer(b),'h3':lambda b:{'station':idle(b,''),'frame':idle(b,'#frame')},
       's1':frames,'s3':listening}

def median(runs):
    """Median of every number across runs, keeping the structure of the first."""
    head=runs[0]
    if isinstance(head,dict):
        keys=list(dict.fromkeys(k for r in runs for k in r))
        return {k:median([r.get(k,0) for r in runs]) for k in keys}
    if isinstance(head,(int,float)) and not isinstance(head,bool):return statistics.median(runs)
    return head

if __name__=='__main__':
    ap=argparse.ArgumentParser()
    ap.add_argument('--runs',type=int,default=3);ap.add_argument('--out')
    ap.add_argument('--only',default='h1,h3,s1,s3');ap.add_argument('--profile',action='store_true')
    ap.add_argument('--viewport',default='1440x900');ap.add_argument('--dpr',type=float,default=1)
    args=ap.parse_args()
    VIEW=viewport(args.viewport);DPR=args.dpr
    result={'when':time.strftime('%Y-%m-%dT%H:%M:%S%z'),'platform':platform.platform(),'cpu':platform.processor() or os.cpu_count(),
            'channel':os.environ.get('AVIAN_CHANNEL','chrome'),'commit':git('rev-parse','HEAD'),
            'dirty':bool(git('status','--porcelain','--untracked-files=no')),
            'throttle':{'down_mbps':20,'rtt_ms':RTT},'viewport':VIEW,'dpr':DPR,'runs':args.runs,'median':{},'samples':{}}
    with sync_playwright() as p:
        b=browser(p);result['browser']=b.version
        probe=b.new_page();result['gpu']=probe.evaluate("""()=>{const g=document.createElement('canvas').getContext('webgl');
          const x=g&&g.getExtension('WEBGL_debug_renderer_info');return x?g.getParameter(x.UNMASKED_RENDERER_WEBGL):null}""")
        result['refresh_hz']=probe.evaluate("""()=>new Promise(ok=>{const t=[];const f=n=>{t.push(n);
          t.length<61?requestAnimationFrame(f):ok(Math.round(60000/(t[60]-t[0])))};requestAnimationFrame(f)})""");probe.close()
        for task in args.only.split(','):
            samples=[]
            for i in range(args.runs):
                samples.append(TASKS[task](b));print(task,i+1,json.dumps(samples[-1]),flush=True)
            result['samples'][task]=samples;result['median'][task]=median(samples)
        if args.profile:result['hotspots']=hotspots(b)
        b.close()
    text=json.dumps(result,indent=1,ensure_ascii=False)
    if args.out:
        with open(args.out,'w',encoding='utf-8') as f:f.write(text)
    print(json.dumps(result['median'],indent=1))
