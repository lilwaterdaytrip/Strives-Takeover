import sys,http.server,threading,functools
import os,tempfile;OUT=os.environ.get('WRLD_OUT',tempfile.gettempdir()).rstrip('/')+'/';CH=os.environ.get('WRLD_CHROME') # WRLD_CHROME=chrome uses the installed Chrome
from playwright.sync_api import sync_playwright
class Q(http.server.SimpleHTTPRequestHandler):
    def __init__(s,*a,**k): super().__init__(*a,directory=__import__('os').path.dirname(__import__('os').path.dirname(__import__('os').path.abspath(__file__))),**k)
    def log_message(s,*a): pass
http.server.ThreadingHTTPServer.request_queue_size=64 # the default of 5 drops connections when several tests run at once
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),Q);threading.Thread(target=srv.serve_forever,daemon=True).start()
U=f'http://127.0.0.1:{srv.server_port}/'
with sync_playwright() as p:
    b=p.chromium.launch(channel=CH)
    for w,h in((1280,860),(390,844)):
        pg=b.new_page(viewport={'width':w,'height':h});pg.on('console',lambda m:m.type=='error' and print('ERR',m.text[:160]));pg.on('pageerror',lambda e:print('PE',e))
        for r in ('home','eras','era-goodbye','people','person-nick-mira','song-lucid-dreams'):
            pg.goto(U+'#'+r);pg.reload();pg.wait_for_timeout(500)
            o=pg.evaluate("[document.documentElement.scrollWidth-innerWidth,document.querySelectorAll('*').length]")
            print(w,r,o);pg.screenshot(path=OUT+f's-{r}-{w}.png')
    pg=b.new_page(viewport={'width':1280,'height':860});pg.goto(U);pg.wait_for_timeout(400)
    c=pg.context.new_cdp_session(pg);c.send('Emulation.setCPUThrottlingRate',{'rate':4})
    pg.evaluate("window.T=[];let l=performance.now();(function f(n){T.push(n-l);l=n;requestAnimationFrame(f)})(l);window.LT=[];new PerformanceObserver(x=>LT.push(...x.getEntries().map(e=>e.duration))).observe({entryTypes:['longtask']})")
    x=pg.locator('#wave').bounding_box();pg.mouse.move(x['x']+5,x['y']+50);pg.mouse.down()
    for i in range(240):pg.mouse.move(x['x']+5+i*(x['width']-10)/240,x['y']+50)
    pg.mouse.up()
    print('scrub @4x cpu slow',pg.evaluate("(()=>{const t=T.slice(2).sort((a,b)=>a-b);return {frames:t.length,median:t[t.length>>1],p95:t[Math.floor(t.length*.95)],max:t[t.length-1],long:LT}})()"))
    for r in('eras','people','era-posthumous','home'):
        print(r,'render ms @4x',pg.evaluate("r=>{const t=performance.now();location.hash=r;W.route();document.body.offsetHeight;return Math.round(performance.now()-t)}",r))
    b.close()
