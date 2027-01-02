# Accounts and live counts in the browser, against the real server code: python tests/live.py
import sys,time;sys.argv=sys.argv[:1]
from controls import *
import server
class With: # a browser whose pages know the test server
    def __init__(s,br,api):s.br=br;s.api=api
    def new_context(s,**k):c=s.br.new_context(**k);c.add_init_script(f"window.API='{s.api}'");return c
def live(pg,w='#here'):return pg.inner_text(w+' .now-n')
def until(pg,js,t=6000):
    try:pg.wait_for_function(js,timeout=t);return True
    except Exception:return False
if __name__=='__main__':
    proc,api=server.start();bad=[]
    def ok(n,c,x=''):print('ok  ' if c else 'FAIL',n,'' if c else x);bad.append(n) if not c else None
    try:
        with sync_playwright() as p:
            real=p.chromium.launch(channel=CH,args=['--autoplay-policy=no-user-gesture-required']);br=With(real,api);a=link(br);b=link(br,390,844)
            go(a,'home');go(b,'home');ok('two people are counted, on both screens',until(a,"/^2 people are here/.test(document.querySelector('#here .now-n').textContent)") and until(b,"/^2 people/.test(document.querySelector('#here .now-n').textContent)"),live(a))
            sid=a.evaluate("W.all.find(s=>s.short=='Floating').id");go(a,'song-'+sid);go(b,'song-'+sid);ok('a new song has no plays',until(a,"document.querySelector('.top .now-n').textContent=='No plays yet.'"),live(a,'.top'))
            go(a,'account');a.screenshot(path=OUT+'lv-in.png');a.fill('#u-name','Tester');a.click('#a-up button');a.wait_for_selector('#a-code');code=a.inner_text('#a-code');ok('signing up shows the code once',len(code)==19,code);a.screenshot(path=OUT+'lv-code.png')
            a.click('#a-done');ok('the account opens',a.inner_text('h1')=='Tester' and a.inner_text('nav a[href="#account"]')=='Account');go(a,'song-'+sid);a.click('.top .save');a.click('#play')
            ok('the other person sees someone listening',until(b,"/1 listening now/.test(document.querySelector('.top .now-n').textContent)",15000),live(b,'.top'))
            ok('a play counts after half a short song, on both screens',until(b,"/^Played 1 time/.test(document.querySelector('.top .now-n').textContent)",35000),live(b,'.top'));b.screenshot(path=OUT+'lv-song.png')
            a.evaluate("W.player.audio.pause()");ok('stopping takes the listener away',until(b,"document.querySelector('.top .now-n').textContent=='Played 1 time.'"),live(b,'.top'))
            s0=a.evaluate("W.player.audio.currentTime");go(a,'account');ok('listening time is on the account',until(a,"/1 play, 1 song/.test(document.querySelector('#a-sum').textContent)"),a.inner_text('#a-sum'));a.screenshot(path=OUT+'lv-acct.png')
            go(b,'account');b.fill('#i-name','tester');b.fill('#i-code','wrong');b.click('#a-in button');ok('a wrong code says so',until(b,"/don’t match/.test(document.querySelector('#a-in [role=status]').textContent)"));b.fill('#i-code',code.lower());b.click('#a-in button');ok('signing in on a second device',until(b,"document.querySelector('h1').textContent=='Tester'"))
            ok('saved songs follow',until(b,f"W.saved().includes('{sid}')"));go(a,'account');a.wait_for_timeout(400);ok('the first device stays signed in',a.inner_text('h1')=='Tester');b.screenshot(path=OUT+'lv-acct-390.png')
            x=a.evaluate("(()=>{const f=W.comp.files.find(f=>f.kind=='edit'&&f.song&&/\\.mp3$/.test(f.name));location.hash='songs';return f.song.id})()");a.wait_for_timeout(300);a.evaluate("(()=>{const e=W.comp.extended[0];location.hash='albums'})()");a.wait_for_timeout(300);a.click('#extended .tiles a');a.wait_for_timeout(300);a.click('#a-play');a.wait_for_timeout(1500);go(b,'home')
            ok('playing an extended file counts nobody and nothing',until(b,"/^2 people are here right now\\.$/.test(document.querySelector('#here .now-n').textContent)",2000),live(b));a.evaluate("W.player.audio.pause()")
            for w in(1280,1121,1000,390):
                a.set_viewport_size({'width':w,'height':860})
                for r in('home','account','song-'+sid):
                    go(a,r);o=a.evaluate("document.documentElement.scrollWidth-innerWidth");n=a.evaluate("Math.max(...[...document.querySelectorAll('nav a')].map(e=>e.getBoundingClientRect().right))");f=a.evaluate("document.querySelector('#find-open').getBoundingClientRect().left");ok(f'fits at {w}: {r[:7]}',o<=0 and(w<1121 or n<f),[o,n,f])
            b.close();go(a,'home');ok('leaving is noticed',until(a,"/^1 person is here/.test(document.querySelector('#here .now-n').textContent)"),live(a))
            port=api.rsplit(':',1)[1];proc.kill();proc.wait();ok('with the server gone the numbers go away',until(a,"document.querySelector('#here .now-n').textContent==''"),live(a));go(a,'song-'+sid);a.click('#play');a.wait_for_timeout(1200);ok('and music still plays',a.evaluate("!W.player.audio.paused&&W.player.audio.currentTime>0"));a.click('.top .save');a.wait_for_timeout(400);ok('a change waits on the device',a.evaluate("JSON.parse(localStorage['wrld.owed']).saves")=={sid:False},a.evaluate("localStorage['wrld.owed']"))
            real.close()
    except Exception as e:bad.append(1);print('FAIL stopped early',str(e)[:600])
    finally:proc.kill()
    sys.exit(bool(bad))
