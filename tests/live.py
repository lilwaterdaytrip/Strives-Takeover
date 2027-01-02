# Accounts and live counts in the browser, against the real server code: python tests/live.py
import sys,time,urllib.request;sys.argv=sys.argv[:1]
from controls import *
import server
class With: # a browser whose pages know the test server
    def __init__(s,br,api):s.br=br;s.api=api
    def new_context(s,**k):c=s.br.new_context(**k);c.add_init_script(f"window.API='{s.api}'");return c
def live(pg,w='#hi'):return pg.inner_text(w+' .now-n')
def until(pg,js,t=6000):
    try:pg.wait_for_function(js,timeout=t);return True
    except Exception:return False
if __name__=='__main__':
    proc,api=server.start();bad=[]
    def ok(n,c,x=''):print('ok  ' if c else 'FAIL',n,'' if c else x);bad.append(n) if not c else None
    try:
        with sync_playwright() as p:
            real=p.chromium.launch(channel=CH,args=['--autoplay-policy=no-user-gesture-required']);br=With(real,api);a=link(br);b=link(br,390,844)
            go(a,'home');go(b,'home');ok('two people are counted, on both screens',until(a,"/^2 people are here/.test(document.querySelector('#hi .now-n').textContent)") and until(b,"/^2 people/.test(document.querySelector('#hi .now-n').textContent)"),live(a))
            sid=a.evaluate("W.all.find(s=>s.short=='Floating').id");go(a,'song-'+sid);go(b,'song-'+sid);ok('a new song has no plays',until(a,"document.querySelector('.top .now-n').textContent=='No plays yet.'"),live(a,'.top'))
            go(a,'account');a.screenshot(path=OUT+'lv-in.png');a.fill('#u-mail','t@b.co');a.fill('#u-user','Admin');a.fill('#u-name','Tester');ok('a blocked username says so',until(a,"/isn’t allowed/.test(document.querySelector('#u-free').textContent)"));a.fill('#u-user','Test.er');a.locator('#u-user').blur();ok('a free one too',until(a,"document.querySelector('#u-free').textContent=='@test.er is free.'"),a.inner_text('#u-free'));a.check('input[value="#c9e88f"]');a.screenshot(path=OUT+'lv-up.png',full_page=True);a.click('#a-up [type=submit]');a.wait_for_selector('#c-code');a.screenshot(path=OUT+'lv-code.png')
            a.click('#a-back');ok('going back keeps what was typed',a.input_value('#u-user')=='Test.er' and a.is_checked('input[value="#c9e88f"]'));a.click('#a-up [type=submit]');a.wait_for_selector('#c-code');a.fill('#c-code','1');a.click('#a-code [type=submit]');ok('a wrong code says so',until(a,"/isn’t right/.test(document.querySelector('.says').textContent)"));a.click('#a-again');until(a,"/^Sent/.test(document.querySelector('.says').textContent)");a.fill('#c-code',server.mails(api,'t@b.co')[-1]);a.click('#a-code [type=submit]');ok('the account opens',until(a,"document.querySelector('h1').textContent=='Tester'") and a.inner_text('.who p')=='@test.er' and a.inner_text('nav a[href="#account"]')=='Account');go(a,'song-'+sid);a.click('.top .save');a.click('#play')
            ok('the other person sees someone listening',until(b,"/1 listening now/.test(document.querySelector('.top .now-n').textContent)",15000),live(b,'.top'))
            ok('a play counts after half a short song, on both screens',until(b,"/^Played 1 time/.test(document.querySelector('.top .now-n').textContent)",35000),live(b,'.top'));b.screenshot(path=OUT+'lv-song.png')
            a.evaluate("W.player.audio.pause()");ok('stopping takes the listener away',until(b,"document.querySelector('.top .now-n').textContent=='Played 1 time.'"),live(b,'.top'))
            s0=a.evaluate("W.player.audio.currentTime");go(a,'account');ok('listening time is on the account',until(a,"/1 play, 1 song/.test(document.querySelector('#a-sum').textContent)"),a.inner_text('#a-sum'));a.screenshot(path=OUT+'lv-acct.png')
            go(b,'account');b.screenshot(path=OUT+'lv-in-390.png',full_page=True);b.fill('#i-mail','T@b.co');b.click('#a-in [type=submit]');b.wait_for_selector('#c-code');b.screenshot(path=OUT+'lv-code-390.png');b.fill('#c-code',server.mails(api,'t@b.co')[-1]);b.press('#c-code','Enter');ok('signing in on a second device',until(b,"document.querySelector('h1').textContent=='Tester'"))
            ok('saved songs follow',until(b,f"W.saved().includes('{sid}')"));go(a,'account');a.wait_for_timeout(400);ok('the first device stays signed in',a.inner_text('.who h1')=='Tester');a.fill('#e-name','<b>New</b>');a.click('#a-edit [type=submit]');ok('the profile can be changed',until(a,"document.querySelector('.who h1').textContent=='<b>New</b>'&&/^Saved/.test(document.querySelector('#a-edit .says').textContent)"));a.screenshot(path=OUT+'lv-edit.png',full_page=True);b.screenshot(path=OUT+'lv-acct-390.png',full_page=True)
            go(b,'home');go(b,'account');ok('the other device sees the new name',until(b,"document.querySelector('.who h1').textContent=='<b>New</b>'"),b.inner_text('.who h1'))
            x=a.evaluate("(()=>{const f=W.comp.files.find(f=>f.kind=='edit'&&f.song&&/\\.mp3$/.test(f.name));location.hash='songs';return f.song.id})()");a.wait_for_timeout(300);a.evaluate("(()=>{const e=W.comp.extended[0];location.hash='albums'})()");a.wait_for_timeout(300);a.click('#extended .tiles a');a.wait_for_timeout(300);a.click('#a-play');a.wait_for_timeout(1500);go(b,'home')
            ok('playing an extended file counts nobody and nothing',until(b,"/^2 people are here right now\\.$/.test(document.querySelector('#hi .now-n').textContent)",2000),live(b));a.evaluate("W.player.audio.pause()")
            for w in(1280,1121,1000,390):
                a.set_viewport_size({'width':w,'height':860})
                for r in('home','account','song-'+sid):
                    go(a,r);o=a.evaluate("document.documentElement.scrollWidth-innerWidth");n=a.evaluate("Math.max(...[...document.querySelectorAll('nav a')].map(e=>e.getBoundingClientRect().right))");f=a.evaluate("document.querySelector('#find-open').getBoundingClientRect().left");ok(f'fits at {w}: {r[:7]}',o<=0 and(w<1121 or n<f),[o,n,f])
            who=lambda t:urllib.request.urlopen(urllib.request.Request(api+'/google/who',data=t.encode()));g=page(br,url=api+'/');go(g,'account');ok('the Google button shows on the site, not on a copy',until(g,"!document.querySelector('#a-g').hidden") and b.evaluate("(async()=>(await fetch(API+'/v1/ways')).ok)()"));g.screenshot(path=OUT+'lv-google.png')
            who('');g.click('.btn.g');ok('cancelling at Google says so',until(g,"/cancelled/.test(document.querySelector('#a-hello')?.textContent)"));who('{"sub":"7","email":"seven@gmail.com"}');g.click('.btn.g');ok('someone new picks a username',until(g,"!!document.querySelector('#p-user')") and '#google' not in g.url,g.url);g.screenshot(path=OUT+'lv-pick.png')
            g.fill('#p-user','seven');g.fill('#p-name','Seven');g.click('#a-pick [type=submit]');ok('and is signed in',until(g,"document.querySelector('.who h1')?.textContent=='Seven'"));g.click('#a-out');until(g,"!!document.querySelector('.btn.g')");g.click('.btn.g');ok('next time Google signs in right away',until(g,"document.querySelector('.who h1')?.textContent=='Seven'"))
            g.goto(api+'/#home');g.goto(api+'/#google-abc');ok('a made-up link does nothing',until(g,"document.querySelector('.who h1')?.textContent=='Seven'"));g.click('#a-out');until(g,"!!document.querySelector('.btn.g')");g.evaluate("location.hash='google-abc'");ok('signed out neither',until(g,"/took too long/.test(document.querySelector('#a-hello')?.textContent)"))
            g.set_viewport_size({'width':390,'height':844});go(g,'account');ok('fits on a phone',g.evaluate("document.documentElement.scrollWidth<=innerWidth"));g.screenshot(path=OUT+'lv-google-390.png');go(g,'home')
            for f,h in(('terms','Terms of service'),('privacy','Privacy policy')):
                g.click(f'footer a[href="{f}.html"]');g.wait_for_url('**/'+f+'.html');ok(f'{h} opens from the bottom of the page',g.inner_text('h1')==h and g.evaluate("document.documentElement.scrollWidth<=innerWidth&&document.querySelector('h1').getBoundingClientRect().left>=16"));g.screenshot(path=OUT+f'lv-{f}-390.png',full_page=True);g.click('main a');g.wait_for_selector('footer .law')
            g.close()
            b.close();go(a,'home');ok('leaving is noticed',until(a,"/^1 person is here/.test(document.querySelector('#hi .now-n').textContent)"),live(a))
            port=api.rsplit(':',1)[1];proc.kill();proc.wait();ok('with the server gone the numbers go away',until(a,"document.querySelector('#hi .now-n').textContent==''"),live(a));go(a,'song-'+sid);a.click('#play');a.wait_for_timeout(1200);ok('and music still plays',a.evaluate("!W.player.audio.paused&&W.player.audio.currentTime>0"));a.click('.top .save');a.wait_for_timeout(400);ok('a change waits on the device',a.evaluate("JSON.parse(localStorage['wrld.owed']).saves")=={sid:False},a.evaluate("localStorage['wrld.owed']"))
            real.close()
    except Exception as e:bad.append(1);print('FAIL stopped early',str(e)[:600])
    finally:proc.kill()
    sys.exit(bool(bad))
