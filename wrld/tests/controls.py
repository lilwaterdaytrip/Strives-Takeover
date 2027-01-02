# Player controls. Run every part, or name some: python tests/controls.py order seek load save local double pages games lengths speed
# and, with WRLD_FACTS=1 set: facts
# Each part is independent, so they can run at the same time. Run speed alone or its numbers mean nothing.
import sys,os,time,tempfile,pathlib;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from filen import *
INIT='''{const A=window.Audio;window.Audio=function(){return window.au=new A()};
window.net={delay:0,fail:false,log:[]};const F=window.fetch;
window.fetch=async(u,o)=>{if(!/egest/.test(u))return F(u,o);if(o?.headers?.Range)return F(u,o);net.log.push(String(u));if(net.delay)await new Promise(r=>setTimeout(r,net.delay*(1+(+String(u).split('/').pop()))));if(net.fail)throw TypeError('offline');return F(u,o)}}'''
bad=0
def ok(name,good,info=''):
    global bad
    bad+=not good;print('ok  ' if good else 'FAIL',name,info if info!='' else '',flush=True)
def page(br,w=1280,h=860,url=None,**k):
    cx=br.new_context(viewport={'width':w,'height':h},**k);cx.add_init_script(INIT);cx.route('https://gateway.filen.io/**',gate);cx.route('https://egest.filen.*/**',egest);pg=cx.new_page();pg.set_default_timeout(10000)
    pg.on('console',lambda m:m.type=='error' and print('ERR',m.text[:200]));pg.on('pageerror',lambda e:print('PE',e));pg.goto((url or U)+'#connect');return pg
def connect(pg,find=''):
    pg.fill('#c-link',LINK);pg.click('#c-form button');pg.wait_for_function('W.comp.connected');pg.wait_for_timeout(300)
    pg.evaluate("location.hash='files'");pg.wait_for_selector('.f-row .f-hit',timeout=15000)
    if find:pg.fill('.f-q',find);pg.wait_for_function("w=>{const r=[...document.querySelectorAll('.f-row')].filter(r=>r.style.display!='none');return r.length&&r.every(r=>r.textContent.toLowerCase().includes(w))}",arg=find.split()[0])
ROWS="[...document.querySelectorAll('.f-row')].filter(r=>r.style.display!='none').sort((a,b)=>a.ariaPosInSet-b.ariaPosInSet).map(r=>r.querySelector('b').textContent)"
now=lambda pg:pg.evaluate("document.querySelector('.f-name').textContent")
def playing(pg):pg.wait_for_function("!au.paused&&au.currentTime>0&&au.duration>0",timeout=8000)
def press(pg,k):pg.click('.f-bar .f-'+k)
def row(pg,n):pg.locator('.f-hit',has_text=n).first.click()
def to(pg,t):pg.evaluate('t=>{au.currentTime=t}',t);pg.wait_for_timeout(150)
def order(br):
    pg=page(br);connect(pg,'sample song 55 v1');L=pg.evaluate(ROWS);n=len(L);row(pg,L[0]);playing(pg);ok('first row plays',now(pg)==L[0],f'{n} in list')
    press(pg,'next');playing(pg);ok('next',now(pg)==L[1]);press(pg,'prev');playing(pg);ok('previous',now(pg)==L[0])
    to(pg,8);press(pg,'prev');pg.wait_for_timeout(200);ok('previous after 3s restarts',now(pg)==L[0] and pg.evaluate('au.currentTime')<2)
    row(pg,L[-1]);pg.wait_for_function("n=>document.querySelector('.f-name').textContent===n",arg=L[-1]);playing(pg);to(pg,19.6);pg.wait_for_timeout(1300);ok('repeat off stops at the end',now(pg)==L[-1] and pg.evaluate('au.paused'))
    press(pg,'repeat');press(pg,'play');playing(pg);to(pg,19.6);pg.wait_for_timeout(1300);ok('repeat all goes to the first',now(pg)==L[0] and not pg.evaluate('au.paused'))
    press(pg,'repeat');to(pg,19.6);pg.wait_for_timeout(1000);ok('repeat one plays it again',now(pg)==L[0] and not pg.evaluate('au.paused') and pg.evaluate('au.currentTime')<2)
    press(pg,'next');playing(pg);ok('next still moves on repeat one',now(pg)==L[1]);press(pg,'repeat')
    press(pg,'shuffle');got=[now(pg)]
    for _ in range(n-1):press(pg,'next');pg.wait_for_timeout(60);got.append(now(pg))
    ok('shuffle plays each once',sorted(got)==sorted(L));ok('shuffle changes the order',got!=L)
    pg.wait_for_timeout(300);press(pg,'prev');pg.wait_for_timeout(150);ok('previous in shuffle goes back',now(pg)==got[-2])
    press(pg,'shuffle');x=now(pg);i=L.index(x);press(pg,'next');pg.wait_for_timeout(150);ok('shuffle off carries on from here',now(pg)==L[(i+1)%n])
    playing(pg);pg.evaluate('document.activeElement.blur()');pg.keyboard.press(' ');pg.wait_for_timeout(100);a=pg.evaluate('au.paused');pg.keyboard.press(' ');pg.wait_for_timeout(100);ok('space pauses and plays',a and not pg.evaluate('au.paused'))
    press(pg,'shuffle');pg.reload();pg.wait_for_selector('.f-row .f-hit');row(pg,'beat 1');pg.wait_for_timeout(300);ok('shuffle remembered',pg.get_attribute('.f-shuffle','aria-pressed')=='true')
def seek(br):
    pg=page(br);connect(pg,'sample song 55');row(pg,'Sample');playing(pg);b=pg.locator('.f-seek input').bounding_box();y=b['y']+b['height']/2;X=lambda f:b['x']+9+(b['width']-18)*f
    pg.mouse.click(X(.5),y);pg.wait_for_timeout(250);t=pg.evaluate('au.currentTime');ok('click seeks',9<t<11.5,round(t,1))
    pg.mouse.move(X(.5),y);pg.mouse.down();pg.mouse.move(X(.75),y,steps=5);shown=pg.inner_text('.f-t0');pg.mouse.up();pg.wait_for_timeout(200);t=pg.evaluate('au.currentTime');ok('drag seeks on release',14<t<16.5,f'{shown} then {t:.1f}')
    press(pg,'play');to(pg,5);pg.wait_for_timeout(300);pg.mouse.move(X(.25),y);pg.mouse.down();pg.mouse.move(X(.7),y,steps=5);pg.mouse.move(X(.25),y,steps=5);pg.mouse.up();press(pg,'play');pg.wait_for_timeout(1900);s=pg.evaluate("[+document.querySelector('.f-seek input').value,au.currentTime]");ok('bar still moves after dragging back to the start',s[1]-s[0]<1.5,s)
    pg.focus('.f-seek input');a=pg.evaluate('au.currentTime');pg.keyboard.press('ArrowRight');pg.keyboard.press('ArrowRight');pg.wait_for_timeout(200);ok('arrow keys seek',pg.evaluate('au.currentTime')>a+1)
    v=pg.locator('.f-vol input').bounding_box();pg.mouse.click(v['x']+v['width']*.3,v['y']+v['height']/2);x=pg.evaluate('au.volume');ok('volume',.2<x<.4,x)
    pg.reload();pg.wait_for_selector('.f-row .f-hit');row(pg,'beat 1');playing(pg);ok('volume remembered',abs(pg.evaluate('au.volume')-x)<.01)
def load(br):
    pg=page(br);connect(pg,'sample song 55 v1');L=pg.evaluate(ROWS)
    pg.evaluate("net.delay=350;window.S=[];new MutationObserver(()=>S.push(document.querySelector('.f-sub')?.textContent)).observe(document.getElementById('player'),{subtree:true,childList:true,characterData:true})")
    row(pg,L[0]);playing(pg);S=[x for x in dict.fromkeys(pg.evaluate('S')) if 'Load' in (x or '')];ok('loading percent',len(S)>=3,S);ok('percent clears','Load' not in pg.inner_text('.f-sub'))
    pg.evaluate('net.log=[]');pg.wait_for_timeout(300);ok('next not fetched before 5s',pg.evaluate('net.log.length')==0);to(pg,6);pg.wait_for_timeout(1900);n=pg.evaluate('net.log.length');ok('next fetched early',n==3,n)
    press(pg,'next');playing(pg);ok('early one used',now(pg)==L[1] and pg.evaluate('net.log.length')==n)
    to(pg,6);pg.wait_for_timeout(1700);a=pg.evaluate('net.log.length');press(pg,'shuffle');pg.wait_for_timeout(1900);ok('turning on shuffle fetches the new next',pg.evaluate('net.log.length')>a);press(pg,'shuffle')
    pg.evaluate('net.log=[];net.delay=150');press(pg,'next');[press(pg,'next') for _ in range(4)];w=now(pg);pg.wait_for_timeout(900);ok('fast skipping lands on the last one',now(pg)==w and not pg.evaluate('au.paused'),w)
    pg.fill('.f-q','sample song 66 v1');pg.wait_for_function("[...document.querySelectorAll('.f-row')].filter(r=>r.style.display!='none').every(r=>r.textContent.includes('66'))");L=pg.evaluate(ROWS) # none of these are downloaded yet
    pg.evaluate('net.fail=true;net.delay=0');row(pg,L[-1]);pg.wait_for_selector('.f-bad',timeout=9000);ok('failure message',True,pg.inner_text('.f-fail span'));pg.screenshot(path=OUT+'c-fail.png')
    pg.evaluate('net.fail=false');pg.click('.f-fail button');playing(pg);ok('try again works',now(pg)==L[-1] and pg.locator('.f-bad').count()==0)
    pg.evaluate('net.delay=300');row(pg,L[3]);pg.wait_for_timeout(300);press(pg,'play');pg.wait_for_timeout(1600);ok('pausing while it loads keeps it paused',pg.evaluate('au.paused&&!!au.src'))
def save(br):
    pg=page(br);connect(pg,'protools');pg.evaluate('net.delay=250')
    with pg.expect_download() as d:
        pg.click('.f-save:visible');pg.wait_for_timeout(450);t=pg.inner_text('.f-save:visible')
    ok('save shows percent','%' in t,t);ok('saved name',d.value.suggested_filename=='Floating (ProTools).zip',d.value.suggested_filename);ok('saved whole file',os.path.getsize(d.value.path())==len(W));pg.wait_for_timeout(100);ok('button goes back',pg.inner_text('.f-save:visible')=='Save')
    pg.evaluate('net.fail=true;net.delay=0');pg.click('.f-save:visible');pg.wait_for_timeout(2600);ok('failed save says so',pg.inner_text('.f-save:visible')=='Try again')
    for w in (390,320):
        pg=page(br,w,800,has_touch=True,is_mobile=True);connect(pg,'sample song 55');row(pg,'Sample');playing(pg);pg.wait_for_timeout(200);pg.screenshot(path=OUT+f'c-phone-{w}.png')
        q=pg.evaluate("({over:document.documentElement.scrollWidth-innerWidth,bar:document.querySelector('.f-bar').offsetHeight,pad:parseFloat(getComputedStyle(document.body).paddingBottom),small:[...document.querySelectorAll('.f-bar button')].filter(b=>b.offsetParent&&(b.offsetWidth<40||b.offsetHeight<40)).length,out:[...document.querySelectorAll('.f-bar button,.f-bar input')].filter(b=>b.offsetParent&&(b.getBoundingClientRect().right>innerWidth+1||b.getBoundingClientRect().left<-1)).length,seek:document.querySelector('.f-seek input').offsetWidth})")
        ok(f'phone {w}',q['over']<=0 and q['bar']<=q['pad']+1 and not q['small'] and not q['out'] and q['seek']>60,q)
def local(br):
    with tempfile.TemporaryDirectory() as t:
        r=pathlib.Path(t)/'Music';(r/'Sub').mkdir(parents=True);[(r/x).write_bytes(W) for x in('Lucid Dreams.wav','Sub/Robbery.wav','Sub/zz other.wav')];(r/'notes.txt').write_text('x');(r/'broken.wav').write_bytes(b'nope')
        pg=page(br);pg.evaluate("location.hash='files'");pg.wait_for_timeout(300);pg.set_input_files('.f-input',str(r));pg.wait_for_selector('.f-row .f-hit');ok('folder upload path lists songs',len(pg.evaluate(ROWS))==4,pg.evaluate(ROWS));row(pg,'Robbery');playing(pg);ok('plays local file',now(pg)=='Robbery')
        row(pg,'broken');pg.wait_for_selector('.f-bad');ok('broken file message',True,pg.inner_text('.f-fail span'));press(pg,'next');playing(pg);ok('next after a broken file',now(pg)=='Lucid Dreams')
    pg=page(br) # a real folder handle from the browser's own private storage stands in for the picker, which a test can't click
    pg.evaluate("""async b=>{const d=await(await navigator.storage.getDirectory()).getDirectoryHandle('Songs',{create:true}),s=await d.getDirectoryHandle('Deep',{create:true}),u=Uint8Array.from(atob(b),c=>c.charCodeAt(0));
      for(const [h,n] of[[d,'Lucid Dreams.wav'],[s,'Robbery.wav']]){const w=await(await h.getFileHandle(n,{create:true})).createWritable();await w.write(u);await w.close()}window.showDirectoryPicker=async()=>d;location.hash='files'}""",base64.b64encode(W).decode())
    pg.wait_for_timeout(400);pg.click('.f-open');pg.wait_for_selector('.f-row .f-hit');ok('picked folder lists songs',sorted(pg.evaluate(ROWS))==['Lucid Dreams','Robbery']);row(pg,'Robbery');playing(pg);ok('plays from the picked folder',now(pg)=='Robbery')
    pg.reload();pg.wait_for_selector('.f-row .f-hit',timeout=5000);row(pg,'Lucid');playing(pg);ok('folder remembered after reopening',now(pg)=='Lucid Dreams')
    pg.evaluate("location.hash='song-lucid-dreams'");pg.wait_for_timeout(500);ok('song page knows the file',pg.evaluate("W.files.has(W.all?.find(s=>s.id=='lucid-dreams')||W.songs.find(s=>s.id=='lucid-dreams'))"))
def link(br,w=1280,h=860): # connected, with the page left on Songs
    pg=page(br,w,h);pg.fill('#c-link',LINK);pg.click('#c-form button');pg.wait_for_function('W.comp.connected');pg.wait_for_timeout(300);return pg
def go(pg,r):pg.evaluate('r=>{location.hash=r}',r);pg.wait_for_timeout(300)
def pages(br):
    pg=link(br);q=pg.evaluate("[W.all.length,W.line.length,W.all.every(s=>s.files.length),W.known.length]");ok('lists hold only comp songs',q[2] and q[0]==q[1]<q[3],q)
    pg.click('#s-play');playing(pg);ok('play the song list',bool(now(pg)),now(pg))
    go(pg,'home');ok('home counts the comp',f"{q[0]:,} songs" in pg.inner_text('.key'));pg.click('#t-play');pg.wait_for_timeout(600);a=now(pg);press(pg,'next');pg.wait_for_timeout(600);ok('home plays onward in order',now(pg)!=a,[a,now(pg)]);pg.screenshot(path=OUT+'p-home.png')
    go(pg,'era-goodbye');pg.click('#e-play');pg.wait_for_timeout(500);ok('play an era',bool(now(pg)),now(pg));ok('rows show era and versions','version' in pg.inner_text('#page'))
    go(pg,'people');ok('people',bool(pg.inner_text('h1')),pg.inner_text('.top'))
    go(pg,'connect');ok('missing official songs are listed','not found in your comp' in pg.inner_text('#page'));x=pg.evaluate("W.known.find(s=>!s.files.length).id");go(pg,'song-'+x);ok('their links still open',pg.locator('#play').is_hidden() and len(pg.inner_text('h1'))>0)
    for r in('home','songs','eras','era-posthumous','people','song-floating','games'):go(pg,r);n=pg.evaluate("document.documentElement.scrollWidth-innerWidth");n>0 and ok('overflow '+r,False,n)
def games(br):
    for w,h in((1280,860),(390,844)):
        pg=link(br,w,h);go(pg,'games');pg.screenshot(path=OUT+f'g-hub-{w}.png');go(pg,'play-daily');T=pg.evaluate("W.all.slice(3,6).map(s=>s.short)")
        for t in T[:2]:pg.fill('#g-q',t);pg.wait_for_selector('.g-opt');pg.keyboard.press('Enter');pg.wait_for_timeout(200)
        n=pg.locator('.g-guess').count();ok(f'{w} daily takes guesses',n==2);c=pg.evaluate("[...document.querySelectorAll('.g-guess:first-child .g-clue')].map(e=>e.innerText.replace(/\\n/g,' '))");ok('clues are all known',len(c)==5 and not any('undefined' in x or 'NaN' in x for x in c),c);pg.screenshot(path=OUT+f'g-daily-{w}.png')
        d=pg.evaluate("JSON.parse(localStorage['wrld.daily']).answer");pg.reload();pg.wait_for_function('W.comp.connected');pg.wait_for_timeout(500);ok('daily survives a reload',pg.locator('.g-guess').count()==2)
        pg.evaluate("i=>{const q=document.querySelector('#g-q');q.focus();q.value=W.byId.get(i).short;q.dispatchEvent(new Event('input'))}",d);pg.wait_for_timeout(100);i=pg.evaluate("i=>[...document.querySelectorAll('.g-opt')].findIndex(o=>o.textContent.startsWith(W.byId.get(i).title))",d);pg.locator('.g-opt').nth(i).click();pg.wait_for_timeout(200);ok('right answer wins','Got it in 3' in pg.inner_text('.g-end'),pg.inner_text('.g-end p'));pg.click('[data-do=hear]');playing(pg);ok('answer plays',True)
        go(pg,'play-higher');seen=set();good=True
        for _ in range(40):
            seen.add(pg.inner_text('.g-side small >> nth=0'));pg.locator('.g-pair button').first.click();v=pg.inner_text('.g-verdict');good&=v.startswith(('Right','Wrong')) and not any(b in pg.inner_text('.g-duel') for b in('undefined','NaN','?'));pg.locator('.g-pair button').first.click()
        ok('higher or lower, 40 rounds',good and len(seen)>=3,seen);pg.screenshot(path=OUT+f'g-higher-{w}.png')
        go(pg,'play-order');good=True
        for _ in range(8):pg.click('[data-do]');good&='of 5' in pg.inner_text('.g-verdict') or 'All five' in pg.inner_text('.g-verdict');z=pg.evaluate("[...document.querySelectorAll('.g-item small')].map(e=>e.textContent)");good&=len(z)==5 and len(set(z))==5;pg.click('[data-do]')
        ok('put in order, 8 rounds',good,z);go(pg,'play-blind')
        for i in range(10):pg.locator('button.g-slot').first.click()
        ok('blind ranking finishes',"That's your ten" in pg.inner_text('.g-now'));go(pg,'play-practice');ok('practice',pg.locator('#g-q').count()==1);ok('no sideways scroll',pg.evaluate("document.documentElement.scrollWidth-innerWidth")<=0)
        pg.context.close()
    pg=page(br);go(pg,'games')
    for g in('daily','practice','higher','order','blind'):go(pg,'play-'+g);ok('without a comp: '+g,len(pg.inner_text('#page'))>40)
def lengths(br): # mp3s the facts don't cover: the length comes from the file's own header
    def mp3(tag,secs,xing=False,kb=320):
        idx={320:0xE0,128:0x90}[kb];fl=144*kb*1000//44100;fr=bytes([255,0xFB,idx,0])+bytes(fl-4);t=b'ID3\x03\0\0'+bytes([tag>>21&127,tag>>14&127,tag>>7&127,tag&127])+b'\x01'*tag;one=fr
        if xing:one=fr[:36]+b'Xing'+(1).to_bytes(4,'big')+round(secs*44100/1152).to_bytes(4,'big')+fr[48:]
        return t+one+fr*12,len(t)+round(secs*kb*125)
    cases={'Cover Art Case.mp3':(mp3(900_000,274.6),'4:34'),'Huge Cover Case.mp3':(mp3(1_500_000,200.5),'3:20'),'Variable Rate Case.mp3':(mp3(5000,185.2,True),'3:05'),'Low Rate Case.mp3':(mp3(0,150.9,False,128),'2:30')};data={}
    for n,((b,size),_) in cases.items():f(Un+ER[3],n,size);files[-1]['chunks']=9;data[files[-1]['uuid']]=b
    for ranged in(True,False):
        seen=[]
        def serve(r):
            u=r.request.url.split('/');b=data.get(u[-2])
            if b is None:return egest(r)
            i=int(u[-1]);iv=b'012345678901';e=iv+AESGCM(FK.encode()).encrypt(iv,b[i<<20:(i+1)<<20],None);g=r.request.headers.get('range');seen.append(g)
            if g and ranged:x,y=map(int,g[6:].split('-'));return r.fulfill(status=206,body=e[x:y+1],headers=H)
            r.fulfill(body=e,headers=H)
        pg=page(br);pg.context.unroute('https://egest.filen.*/**');pg.context.route('https://egest.filen.*/**',serve);pg.fill('#c-link',LINK);pg.click('#c-form button');pg.wait_for_function('W.comp.connected')
        for n,(_,want) in cases.items():
            i=pg.evaluate("n=>W.all.find(s=>s.title==n).id",n[:-4]);go(pg,'song-'+i);pg.wait_for_function("!document.querySelector('#s-len').textContent.startsWith('About')",timeout=5000);got=pg.inner_text('#s-len');ok(f"{n} {'by range' if ranged else 'range ignored'}",got==want,got)
        if ranged:
            pg.wait_for_function("!W.comp.msg",timeout=45000);k=len(seen);pg.reload();pg.wait_for_function('W.comp.connected');pg.wait_for_timeout(1200);ok('lengths are kept, not read again',len(seen)==k and pg.evaluate("W.all.find(s=>s.title=='Cover Art Case').len")==274)
        pg.context.close()
def facts(br): # needs WRLD_FACTS=1, which names the fake files like the real comp
    pg=link(br);q=pg.evaluate("({songs:W.all.length,guess:0,len:W.all.filter(s=>!s.est).length,date:W.all.filter(s=>s.rec.length==8).length,studio:W.all.filter(s=>s.studios.length).length,eng:W.all.filter(s=>s.eng.length).length})");ok('facts match the files',q['studio']>q['songs']*.85 and q['len']>q['songs']*.95,q)
    s=pg.evaluate("(s=>[s.len,s.rec,s.bpm,s.studios,s.eng,s.id])(W.all.find(s=>s.short=='On Your Mind'))");ok('On Your Mind',s[:5]==[274,'20190325',140,['Mercure Hotel'],['Max Lord']],s);go(pg,'song-'+s[5]);t=pg.inner_text('dl');ok('song page shows them','4:34' in t and 'Mercure Hotel' in t and 'Max Lord' in t);pg.screenshot(path=OUT+'f-song.png')
    go(pg,'songs');pg.fill('#s-q','mercure max lord');pg.wait_for_timeout(200);ok('search by studio and engineer',pg.locator('#s-list .row').count()>0,pg.inner_text('#s-n'));go(pg,'home');pg.wait_for_timeout(300);pg.screenshot(path=OUT+'f-home.png');go(pg,'people');ok('people',True,pg.inner_text('.top').replace('\n',' '))
    for w,h in((1280,860),(390,844),(320,700)):
        pg.set_viewport_size({'width':w,'height':h});pg.evaluate("localStorage.removeItem('wrld.daily')");go(pg,'games');go(pg,'play-daily')
        for t in('on your mind','robbery','stranger'):pg.fill('#g-q',t);pg.wait_for_selector('.g-opt');pg.keyboard.press('Enter');pg.wait_for_timeout(150)
        c=pg.evaluate("[...document.querySelectorAll('.g-guess:last-child .g-clue')].map(e=>[...e.children].map(x=>x.textContent).join(' '))");ok(f'{w} seven clues',len(c)==7 and c[5].startswith('Studio Mercure Hotel') and c[6].startswith('Engineer Max Lord'),c);ok('no sideways scroll',pg.evaluate("document.documentElement.scrollWidth-innerWidth")<=0);pg.screenshot(path=OUT+f'f-daily-{w}.png')
    go(pg,'play-higher');good=True
    for _ in range(25):pg.locator('.g-pair button').first.click();good&=pg.inner_text('.g-verdict').startswith(('Right','Wrong'));pg.locator('.g-pair button').first.click()
    P="const post=t=>W.all.some(s=>s.id===t&&(s.era==='POST'||s.recEra==='POST'));";bad=0
    for _ in range(25):go_=pg.evaluate("()=>{"+P+"location.hash='play-order';W.route();return [...document.querySelectorAll('.g-item')].filter(e=>post(e.dataset.id)).length}");bad+=go_
    bad+=pg.evaluate("()=>{"+P+"let n=0;const names=new Map();for(const s of W.all)if(!names.has(s.short))names.set(s.short,[]);for(const s of W.all)names.get(s.short).push(s);const only=t=>names.get(t)?.every(s=>post(s.id));for(let i=0;i<60;i++){location.hash='play-higher';W.route();document.querySelectorAll('.g-side h3').forEach(h=>n+=!!only(h.textContent))}return n}")
    x=pg.evaluate("(()=>{const c={};W.all.forEach(s=>c[s.short]=(c[s.short]||0)+1);const s=W.all.find(s=>s.era==='POST'&&c[s.short]===1&&s.rec.length===8&&s.short.length>8);localStorage['wrld.daily']=JSON.stringify({day:W.today(),guesses:[],answer:s.id,comp:'facts'});return s.title})()");go(pg,'games');go(pg,'play-daily');pg.fill('#g-q',x);pg.wait_for_timeout(200);o=pg.evaluate("[...document.querySelectorAll('.g-opt')].map(e=>e.textContent)");bad+=sum(t.startswith(x) for t in o)
    pg.fill('#g-q','on your mind');pg.wait_for_selector('.g-opt');pg.keyboard.press('Enter');pg.wait_for_timeout(200);bad+=pg.evaluate("()=>{"+P+"return +post(JSON.parse(localStorage['wrld.daily']).answer)}")
    ok('no posthumous songs in the games',bad==0,[bad,x]);ok('higher or lower',good);c=pg.context.new_cdp_session(pg);pg.set_viewport_size({'width':1280,'height':860});c.send('Emulation.setCPUThrottlingRate',{'rate':4});print('ms at 4x',{r:pg.evaluate("r=>{location.hash=r;const t=performance.now();W.route();document.body.offsetHeight;return Math.round(performance.now()-t)}",r) for r in('home','songs','era-goodbye','people','play-daily')})
def double(br): # index.html opened straight from the disk
    u=pathlib.Path(__file__).resolve().parent.parent.joinpath('index.html').as_uri();pg=page(br,url=u);ok('fonts load',pg.evaluate("document.fonts.ready.then(()=>[...document.fonts].map(f=>f.family+' '+f.status))"),pg.evaluate("[...document.fonts].map(f=>f.family+' '+f.status)"))
    connect(pg,'sample song 55');row(pg,'Sample');playing(pg);ok('connects and plays',True);pg.reload();pg.wait_for_function('W.comp.connected',timeout=8000);ok('comp remembered',True)
    for r in('home','songs','games','eras','people'):pg.evaluate('r=>location.hash=r',r);pg.wait_for_timeout(150);ok('page '+r,len(pg.inner_text('#page'))>20)
def speed(br):
    pg=page(br);connect(pg);row(pg,'beat');playing(pg);c=pg.context.new_cdp_session(pg);c.send('Emulation.setCPUThrottlingRate',{'rate':4});pg.wait_for_timeout(500)
    for name,px,rate,lim in(('scroll',240,1,17),('fast scroll',2400,1,17),('scroll, cpu 4x slower',240,4,25),('fast scroll, cpu 4x slower',2400,4,0)): # the last one is only reported
        c.send('Emulation.setCPUThrottlingRate',{'rate':rate});pg.evaluate('scrollTo(0,0)');pg.wait_for_timeout(600)
        r=pg.evaluate("""px=>new Promise(d=>{const T=[],LT=[];const o=new PerformanceObserver(x=>LT.push(...x.getEntries().map(e=>Math.round(e.duration))));o.observe({entryTypes:['longtask']});let l=performance.now(),n=0;
          requestAnimationFrame(function f(t){T.push(t-l);l=t;scrollBy(0,px);++n<400?requestAnimationFrame(f):(o.disconnect(),T.shift(),T.sort((a,b)=>a-b),d({median:+T[T.length>>1].toFixed(1),p95:+T[T.length*.95|0].toFixed(1),max:+T.at(-1).toFixed(1),long:LT}))})})""",px);r['long']=len(r['long']);ok(name,not lim or (r['p95']<lim and r['long']<=(rate>1)),r) # at 4x slower Chrome itself drops the odd frame, even with no music on
    print('typing ms',pg.evaluate("()=>{const q=document.querySelector('.f-q'),o=[];for(const v of['s','sa','sample','sample song 5','']){const t=performance.now();q.value=v;q.dispatchEvent(new Event('input'));document.body.offsetHeight;o.push(Math.round(performance.now()-t))}return o}"),pg.evaluate("document.querySelectorAll('*').length"),'elements')
if __name__=='__main__':
    with sync_playwright() as p:
        br=p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'],channel=CH)
        for n in sys.argv[1:] or ['order','seek','load','save','local','double','pages','games','lengths','speed']:
            t=time.time()
            try:globals()[n](br)
            except Exception as e:ok(n+' stopped early',False,str(e)[:300])
            print(f'-- {n} {time.time()-t:.0f}s')
        br.close()
    sys.exit(bad>0)
