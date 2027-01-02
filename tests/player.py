import sys;sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from filen import *
with sync_playwright() as p:
    br=p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'],channel=CH);cx=br.new_context(viewport={'width':1280,'height':860});cx.route('https://gateway.filen.io/**',gate);cx.route('https://egest.filen.*/**',egest);cx.add_init_script("window.API??=''");pg=cx.new_page()
    pg.on('console',lambda m:m.type=='error' and print('ERR',m.text[:200]));pg.on('pageerror',lambda e:print('PE',e))
    def step(n,fn):
        try:print(n,fn())
        except Exception as e:print(n,'FAIL',str(e)[:200])
    pg.goto(U+'#connect');pg.fill('#c-link',LINK);pg.click('#c-form button');pg.wait_for_function('W.comp.connected');pg.wait_for_timeout(800)
    pg.evaluate("location.hash='song-floating'");pg.wait_for_timeout(300)
    st="(()=>{const a=document.querySelector('audio');return [!!W.player,document.getElementById('player').hidden,document.getElementById('player').innerText.replace(/\\n/g,' ').slice(0,120),a&&!a.paused,a&&a.currentTime]})()"
    step('play',lambda:(pg.click('#play',timeout=3000),pg.wait_for_timeout(2000),pg.evaluate(st))[2])
    step('og wav',lambda:(pg.click('.vers li:has-text("chalice") button',timeout=3000),pg.wait_for_timeout(2000),pg.evaluate(st))[2])
    step('nav keeps playing',lambda:(pg.evaluate("location.hash='eras'"),pg.wait_for_timeout(800),pg.evaluate(st))[2])
    step('files page',lambda:(pg.evaluate("location.hash='files'"),pg.wait_for_timeout(800),pg.inner_text('#page')[:500].replace('\n',' | '),pg.evaluate("document.documentElement.scrollWidth-innerWidth"))[2:])
    pg.screenshot(path=OUT+'pl.png');br.close()
