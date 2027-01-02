# Player controls. Run every part, or name some: python tests/controls.py order seek load save local double pages games gamesphone lengths covers speed
# and, with WRLD_FACTS=1 set: facts
# Each part is independent, so they can run at the same time. Run speed alone or its numbers mean nothing.
import re,sys,os,time,tempfile,pathlib;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
if sys.argv[1:] and set(sys.argv[1:])<={'stream','streamwav','covers','coversdisk','lengths'}:os.environ['WRLD_SMALL']='1' # these don't need a big comp
from filen import *
INIT='''window.API??='';{const A=window.Audio;window.Audio=function(){return window.au=new A()};
window.net={delay:0,fail:false,log:[]};const F=window.fetch;
window.fetch=async(u,o)=>{if(!/egest/.test(u))return F(u,o);if(o?.headers?.Range)return F(u,o);net.log.push(String(u));if(net.delay)await new Promise(r=>setTimeout(r,net.delay*(1+(+String(u).split('/').pop()))));if(net.fail)throw TypeError('offline');return F(u,o)}}'''
bad=0
def ok(name,good,info=''):
    global bad
    bad+=not good;print('ok  ' if good else 'FAIL',name,info if info!='' else '',flush=True)
def page(br,w=1280,h=860,url=None,art=False,**k): # art: let the one-time fetch of every cover run; other tests skip it to stay quick
    cx=br.new_context(viewport={'width':w,'height':h},**k);cx.add_init_script(INIT);cx.route('https://gateway.filen.io/**',gate);cx.route('https://egest.filen.*/**',egest);nolink(cx);pg=cx.new_page();pg.set_default_timeout(10000)
    pg.on('console',lambda m:m.type=='error' and print('ERR',m.text[:200]));pg.on('pageerror',lambda e:print('PE',e));pg.goto((url or U)+'#people')
    if not art:pg.evaluate('W.comp.allCovers=null')
    return pg
BEATS='files-4. Instrumentals/1. Official Instrumentals/Z. RANDOMS' # one big folder
def beats(pg):pg.evaluate('h=>{location.hash=h}',BEATS);pg.wait_for_selector('.f-row .f-hit')
def connect(pg,find=''): # with a search, or in the folder of beats
    join(pg);pg.wait_for_function('W.comp.connected');pg.wait_for_timeout(300)
    pg.evaluate("h=>{location.hash=h}",'files' if find else BEATS);pg.wait_for_selector('.f-fold' if find else '.f-row .f-hit',timeout=15000)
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
    press(pg,'shuffle');pg.reload();beats(pg);row(pg,'beat 1');pg.wait_for_timeout(300);ok('shuffle remembered',pg.get_attribute('.f-shuffle','aria-pressed')=='true')
def seek(br):
    pg=page(br);connect(pg,'sample song 55');row(pg,'Sample');playing(pg);b=pg.locator('.f-seek input').bounding_box();y=b['y']+b['height']/2;X=lambda f:b['x']+9+(b['width']-18)*f
    pg.mouse.click(X(.5),y);pg.wait_for_timeout(250);t=pg.evaluate('au.currentTime');ok('click seeks',9<t<11.5,round(t,1))
    pg.mouse.move(X(.5),y);pg.mouse.down();pg.mouse.move(X(.75),y,steps=5);shown=pg.inner_text('.f-t0');pg.mouse.up();pg.wait_for_timeout(200);t=pg.evaluate('au.currentTime');ok('drag seeks on release',14<t<16.5,f'{shown} then {t:.1f}')
    press(pg,'play');to(pg,5);pg.wait_for_timeout(300);pg.mouse.move(X(.25),y);pg.mouse.down();pg.mouse.move(X(.7),y,steps=5);pg.mouse.move(X(.25),y,steps=5);pg.mouse.up();press(pg,'play');pg.wait_for_timeout(1900);s=pg.evaluate("[+document.querySelector('.f-seek input').value,au.currentTime]");ok('bar still moves after dragging back to the start',s[1]-s[0]<1.5,s)
    pg.focus('.f-seek input');a=pg.evaluate('au.currentTime');pg.keyboard.press('ArrowRight');pg.keyboard.press('ArrowRight');pg.wait_for_timeout(200);ok('arrow keys seek',pg.evaluate('au.currentTime')>a+1)
    v=pg.locator('.f-vol input').bounding_box();pg.mouse.click(v['x']+v['width']*.3,v['y']+v['height']/2);x=pg.evaluate('au.volume');ok('volume',.2<x<.4,x)
    pg.reload();beats(pg);row(pg,'beat 1');playing(pg);ok('volume remembered',abs(pg.evaluate('au.volume')-x)<.01)
def load(br):
    pg=page(br);connect(pg,'sample song 55 v1');L=pg.evaluate(ROWS)
    pg.evaluate("net.delay=350;window.S=[];new MutationObserver(()=>S.push(document.querySelector('.f-sub')?.textContent)).observe(document.getElementById('player'),{subtree:true,childList:true,characterData:true})")
    row(pg,L[0]);playing(pg);S=[x for x in dict.fromkeys(pg.evaluate('S')) if 'Load' in (x or '')];ok('loading percent',len(S)>=3,S);ok('percent clears','Load' not in pg.inner_text('.f-sub'))
    pg.evaluate('net.log=[]');pg.wait_for_timeout(300);ok('next not fetched before 5s',pg.evaluate('net.log.length')==0);to(pg,6);pg.wait_for_timeout(1900);n=pg.evaluate('net.log.length');ok('next fetched early',n==3,n)
    press(pg,'next');playing(pg);ok('early one used',now(pg)==L[1] and pg.evaluate('net.log.length')==n)
    to(pg,6);pg.wait_for_timeout(1700);a=pg.evaluate('net.log.length');got=[]
    for _ in range(6): # one of the few already loaded can come up, and that needs no fetch
        press(pg,'shuffle');pg.wait_for_timeout(900);got.append(pg.evaluate('net.log.length')>a)
        if got[-1]:break
        press(pg,'shuffle');pg.wait_for_timeout(150)
    ok('turning on shuffle fetches the new next',got[-1],got);press(pg,'shuffle')
    pg.evaluate('net.log=[];net.delay=150');press(pg,'next');[press(pg,'next') for _ in range(4)];w=now(pg);pg.wait_for_function("!au.paused&&au.currentTime>0&&!document.querySelector('.f-sub').textContent.includes('Load')");pg.wait_for_timeout(500);ok('fast skipping lands on the last one',now(pg)==w and not pg.evaluate('au.paused'),w)
    pg.fill('.f-q','sample song 66 v1');pg.wait_for_function("[...document.querySelectorAll('.f-row')].filter(r=>r.style.display!='none').every(r=>r.textContent.includes('66'))");L=pg.evaluate(ROWS) # none of these are downloaded yet
    pg.evaluate('net.fail=true;net.delay=0');row(pg,L[-1]);pg.wait_for_selector('.f-bad',timeout=9000);ok('failure message',True,pg.inner_text('.f-fail span'));pg.screenshot(path=OUT+'c-fail.png')
    pg.evaluate('net.fail=false');pg.click('.f-fail button');playing(pg);ok('try again works',now(pg)==L[-1] and pg.locator('.f-bad').count()==0)
    pg.evaluate('net.delay=300');row(pg,L[3]);pg.wait_for_timeout(300);press(pg,'play');pg.wait_for_function('!!au.src');pg.wait_for_timeout(500);ok('pausing while it loads keeps it paused',pg.evaluate('au.paused&&!!au.src'))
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
def link(br,w=1280,h=860,**k): # connected, with the page left on Songs
    pg=page(br,w,h,**k);join(pg);pg.wait_for_function("W.comp.connected&&location.hash==='#songs'&&document.querySelector('#s-list .row')");pg.click('#s-lists [data-l=un]');pg.wait_for_timeout(150);return pg
def rand(pg):pg.evaluate("W.today=()=>'20270230'") # a date with nothing on it, so Home shows the random song
def go(pg,r):pg.evaluate('r=>{location.hash=r}',r);pg.wait_for_timeout(300)
def pages(br):
    pg=link(br);R='''[...document.querySelectorAll('#s-list>div')].map(d=>[+d.style.transform.match(/[0-9]+/)[0]/64,d.querySelector('b,h2').textContent])''';want=pg.evaluate("parseFloat(document.querySelector('#s-list').style.height)/64");seen={}
    for y in(0,300,900,2500,2300,1500,0,30000,29000,9999999,0):
        pg.evaluate('y=>scrollTo(0,y)',y);pg.wait_for_timeout(60);q=pg.evaluate(R);good=[i for i,_ in q]==list(range(int(q[0][0]),int(q[0][0])+len(q))) and all(seen.setdefault(i,t)==t for i,t in q)
        if not good:ok(f'song rows at {y}',False,q[:3])
    z=pg.evaluate('''()=>{const o=[...new Set(W.comp.files.filter(f=>f.kind==='song'&&!f.out).map(f=>f.era))].map(c=>W.eras.findIndex(e=>e.code===c)).sort((a,b)=>a-b).map(i=>W.eras[i].name);const h=[],sizes=[];let y=0;return {eras:o,files:W.comp.files.filter(f=>f.kind==='song'&&!f.out).length}}''');pg.evaluate('scrollTo(0,0)');heads=[];names={}
    for y in range(0,int(want*64)+900,900):
        pg.evaluate('y=>new Promise(d=>{scrollTo(0,y);requestAnimationFrame(()=>requestAnimationFrame(()=>setTimeout(d,5)))})',y);names.update(dict(pg.evaluate("[...document.querySelectorAll('#s-list>div')].map(d=>[+d.style.transform.match(/[0-9]+/)[0]/64,(d.querySelector('h2')?'#':'')+(d.querySelector('b')||d.querySelector('h2').firstChild).textContent.trim()])")))
    flat=[names[i] for i in range(int(want))];groups=[]
    for t in flat:groups.append([t[1:]]) if t[0]=='#' else groups[-1].append(t)
    ok('every unreleased file is listed, by era, and nothing else',[g[0] for g in groups]==z['eras'] and sum(len(g)-1 for g in groups)==z['files'],[z['files'],[(g[0],len(g)-1) for g in groups]])
    srt=pg.evaluate("g=>g.every(a=>{const c=new Intl.Collator('en',{numeric:true,sensitivity:'base'});return a.slice(1).every((t,i,l)=>!i||c.compare(l[i-1],t)<=0)})",groups);ok('A to Z inside each era',srt);ok('versions are separate rows with the version in the name','Floating (v1.1)' in flat and 'Floating (v1.2)' in flat);pg.evaluate('scrollTo(0,0)');pg.wait_for_timeout(100);pg.screenshot(path=OUT+'l-songs.png')
    T="[...document.querySelectorAll('#s-list .row b')].map(b=>b.textContent)"
    for k in('og','session','inst','released','edit'):
        pg.click(f'#s-lists [data-l={k}]');pg.wait_for_timeout(80);t=pg.evaluate(T);print('   ',k,pg.inner_text('#s-n'),t[:4])
        if k=='og':ok('original files have no cover',pg.evaluate("[...document.querySelectorAll('#s-list .sleeve')].every(e=>e.matches('.plain'))"));pg.screenshot(path=OUT+'l-og.png')
        if k=='released':ok('released list has only released files',pg.evaluate("W.comp.files.filter(f=>f.kind=='song'&&f.out).length")==int(pg.inner_text('#s-n').split()[0]) and 'Cigarettes' in t and not any('v2' in x for x in t),t[:5]);pg.screenshot(path=OUT+'l-rel.png')
        if k=='edit':ok('session edits have their own list','Only An Edit (Extended Outro)' in t and 'Floating [Extended]' in t,t[:5])
    ok('Play picks a studio version over a live one',pg.evaluate("(s=>s.files.length==3&&W.best(s).ver=='v2')(W.all.find(s=>s.short=='Stage Song'))"))
    ok('extended files never count, however they are named',pg.evaluate("(E=>{const e=W.comp.files.filter(f=>E.test(f.name));return e.length>=7&&e.every(f=>f.kind=='edit')&&W.all.filter(s=>/^(floating|cigarettes)/i.test(s.title)).length==2&&W.all.find(s=>s.short=='Floating').files.filter(f=>f.kind=='edit').length==4&&W.comp.files.some(f=>f.name=='Cigarettes.mp3'&&f.kind=='song')})(/extended|\\(ext/i)"),pg.evaluate("W.comp.files.filter(f=>/^(floating|cigarettes)/i.test(f.name)).map(f=>f.name+' '+f.kind+' '+f.song?.title)"))
    ok('an edit is never a song',pg.evaluate("W.all.every(s=>!/extended/i.test(s.title)&&s.files.some(f=>f.kind!='edit'))&&!W.all.some(s=>/Only An Edit/.test(s.title))&&W.all.find(s=>s.short=='Floating').files.some(f=>f.kind=='edit')&&W.all.every(s=>W.best(s)?.kind!='edit')"))
    pg.fill('#s-q','floating');ok('a search says which list has it','Unreleased has a match' in pg.inner_text('#s-n') or pg.locator('#s-list .row').count()>0,[pg.inner_text('#s-n'),pg.inner_text('#s-lists')]);pg.fill('#s-q','');pg.click('#s-lists [data-l=un]');pg.wait_for_timeout(80)
    pg.locator('#s-list .s-go').nth(2).click();pg.wait_for_timeout(700);ok('a row plays that file',now(pg)==pg.evaluate("document.querySelectorAll('#s-list .s-go')[2].closest('div').querySelector('b').textContent"),now(pg))
    ok('song rows stay in order while scrolling',len(seen)>100 and max(seen)==want-1,len(seen))
    q=pg.evaluate("[W.all.length,W.line.length,W.all.every(s=>s.files.length),W.known.length]");ok('lists hold only comp songs',q[2] and q[0]==q[1]<q[3],q)
    pg.click('#s-play');playing(pg);ok('play the song list',bool(now(pg)),now(pg))
    ok('a leak never gets the official cover, its released file does',pg.evaluate("W.comp.files.filter(f=>f.kind!='og'&&!f.out&&f.song).every(f=>!/data-apple/.test(W.sleeve(f.song,f)))&&W.comp.files.some(f=>f.out&&f.song&&/data-apple/.test(W.sleeve(f.song,f)))"))
    for day,want in(('20270613','Recorded 10 years ago'),('20270523','Released 9 years ago'),('20270904','Leaked 1 year ago'),('20170613',None),('20270230',None)):
        pg.evaluate("d=>{W.today=()=>d;W.go('people');W.go('home')}",day);pg.wait_for_timeout(300);q=pg.evaluate("[...document.querySelectorAll('.day .row')].map(r=>[r.querySelector('small').textContent,r.querySelector('.n').textContent])");print('   ',day,len(q),q[:4])
        ok(f'on this day, {day}',all(y<day[:4] for _,y in q) and len(q)<200 and (not q if want is None else any(x==want for x,_ in q)) and pg.locator('#t-title').count()==1 and pg.locator('#day').count()==(1 if q else 0),q[:5])
    rand(pg);go(pg,'people');go(pg,'home');ok('home has the welcome and a song, no skyline',pg.locator('#page canvas').count()==0 and pg.locator('#hi').count()==1 and pg.locator('#t-title').inner_text()!='');pg.click('#t-play');pg.wait_for_timeout(600);a=now(pg);press(pg,'next');pg.wait_for_timeout(600);ok('home plays onward in order',now(pg)!=a,[a,now(pg)]);pg.screenshot(path=OUT+'p-home.png')
    go(pg,'era-goodbye');pg.click('#e-play');pg.wait_for_timeout(500);ok('play an era',bool(now(pg)),now(pg));t=pg.evaluate("[...document.querySelectorAll('.cols b')].map(b=>b.textContent)");ok('era page lists each file','Lucid Dreams (v2)' in t and 'Lucid Dreams' in t,len(t))
    go(pg,'people');ok('people',bool(pg.inner_text('h1')),pg.inner_text('.top'));ok('My files is in the menu, and there is no connect page',pg.locator('nav a[href="#files"]').is_visible() and pg.evaluate('!W.pages.connect'))
    x=pg.evaluate("W.known.find(s=>!s.files.length).id");go(pg,'song-'+x);ok('links to songs not in the comp still open',pg.locator('#play').is_hidden() and len(pg.inner_text('h1'))>0)
    for r in('home','songs','eras','era-posthumous','people','song-floating','games'):go(pg,r);n=pg.evaluate("document.documentElement.scrollWidth-innerWidth");n>0 and ok('overflow '+r,False,n)
def gamesphone(br):games(br,((390,844),))
def games(br,sizes=((1280,860),)):
    for w,h in sizes:
        pg=link(br,w,h);go(pg,'games');pg.screenshot(path=OUT+f'g-hub-{w}.png');go(pg,'play-daily');T=pg.evaluate("W.all.filter(s=>s.era!='POST'&&s.recEra!='POST').slice(3,6).map(s=>s.short)")
        for t in T[:2]:pg.fill('#g-q',t);pg.wait_for_selector('.g-opt');pg.keyboard.press('Enter');pg.wait_for_timeout(200)
        n=pg.locator('.g-guess').count();ok(f'{w} daily takes guesses',n==2);c=pg.evaluate("[...document.querySelectorAll('.g-guess:first-child .g-clue')].map(e=>e.innerText.replace(/\\n/g,' '))");ok('clues are all known',len(c)==5 and not any('undefined' in x or 'NaN' in x for x in c),c);pg.screenshot(path=OUT+f'g-daily-{w}.png')
        d=pg.evaluate("JSON.parse(localStorage['wrld.daily']).answer");pg.reload();pg.wait_for_function('W.comp.connected');pg.wait_for_timeout(500);ok('daily survives a reload',pg.locator('.g-guess').count()==2)
        pg.evaluate("i=>{const q=document.querySelector('#g-q');q.focus();q.value=W.byId.get(i).short;q.dispatchEvent(new Event('input'))}",d);pg.wait_for_timeout(100);i=pg.evaluate("i=>[...document.querySelectorAll('.g-opt')].findIndex(o=>o.textContent.startsWith(W.byId.get(i).title))",d);pg.locator('.g-opt').nth(i).click();pg.wait_for_timeout(200);ok('right answer wins','Got it in 3' in pg.inner_text('.g-end'),pg.inner_text('.g-end p'));ok('the win fills the screen',pg.locator('.win').count()==1);pg.keyboard.press('Escape');pg.wait_for_selector('.win',state='detached',timeout=2500);pg.click('[data-do=hear]');playing(pg);ok('answer plays',True)
        go(pg,'play-higher');seen=set();good=True
        for _ in range(40):
            seen.add(pg.inner_text('.g-side small >> nth=0'));pg.locator('.g-pair button').first.click();v=pg.inner_text('.g-verdict');good&=v.startswith(('Right','Wrong')) and not any(b in pg.inner_text('.g-duel') for b in('undefined','NaN','?'));pg.locator('.g-pair button').first.click()
        ok('higher or lower, 40 rounds',good and len(seen)>=3,seen);pg.screenshot(path=OUT+f'g-higher-{w}.png')
        go(pg,'play-order');ok('put in order hides the covers',pg.evaluate("new Set([...document.querySelectorAll('.g-art')].map(x=>x.innerHTML)).size")==1 and pg.locator('.g-art').count()==5 and pg.evaluate("document.querySelector('.g-item .g-name').offsetWidth>90"));good=True
        for _ in range(8):pg.click('[data-do]');good&='of 5' in pg.inner_text('.g-verdict') or 'All five' in pg.inner_text('.g-verdict');z=pg.evaluate("[...document.querySelectorAll('.g-item small')].map(e=>e.textContent)");good&=len(z)==5 and len(set(z))==5;pg.click('[data-do]')
        ok('put in order, 8 rounds',good,z);go(pg,'play-blind')
        for i in range(10):pg.locator('button.g-slot').first.click()
        ok('blind ranking finishes',"That's your ten" in pg.inner_text('.g-now'));go(pg,'play-unlimited');seen=[]
        for k in range(6):
            pg.evaluate("()=>{const q=document.querySelector('#g-q');q.focus()}")
            for t in range(8):
                pg.fill('#g-q','sample song '+str(k*8+t));pg.wait_for_selector('.g-opt');pg.keyboard.press('Enter');pg.wait_for_timeout(30)
                if pg.locator('.g-end:visible').count():break
            seen.append(pg.inner_text('.g-end b'));pg.keyboard.press('Enter');pg.wait_for_timeout(60)
        u=pg.evaluate("JSON.parse(localStorage['wrld.unlimited'])");ok('unlimited keeps going with Enter',len(set(seen))==6 and u['played']==6 and pg.locator('.g-guess').count()==0,[u,pg.inner_text('.g-run')]);pg.fill('#g-q','sample song 1');pg.keyboard.press('Enter');pg.wait_for_timeout(60);pg.click('.g-foot [data-do=new]');ok('skipping after a guess is a miss',pg.evaluate("JSON.parse(localStorage['wrld.unlimited'])")['played']==7);pg.evaluate("window.keepAll=W.all;localStorage.removeItem('wrld.unlimited');W.all=W.all.filter(s=>s.title==='Sample Song 5'||s.short==='Sample Song 5').slice(0,1);W.onfull.forEach(f=>f())");go(pg,'games');go(pg,'play-unlimited') # one song left, so the answer is known
        for _ in range(3):pg.fill('#g-q','sample song 5');pg.wait_for_selector('.g-opt');pg.keyboard.press('Enter');pg.wait_for_timeout(60);won='Got it in 1' in pg.inner_text('.g-end');pg.keyboard.press('Enter');pg.wait_for_timeout(60)
        u=pg.evaluate("JSON.parse(localStorage['wrld.unlimited'])");ok('right answers build a streak',won and u=={'played':3,'won':3,'run':3,'best':3},u);pg.evaluate("W.all=keepAll;W.onfull.forEach(f=>f())");go(pg,'games');go(pg,'play-unlimited');pg.screenshot(path=OUT+f'g-unlimited-{w}.png');ok('no sideways scroll',pg.evaluate("document.documentElement.scrollWidth-innerWidth")<=0)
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
        pg=page(br);pg.context.unroute('https://egest.filen.*/**');pg.context.route('https://egest.filen.*/**',serve);join(pg);pg.wait_for_function("W.comp.connected&&location.hash==='#songs'");pg.wait_for_timeout(200)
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
    go(pg,'play-unlimited')
    for t in('Jeffrey','Miracle'):pg.fill('#g-q',t);pg.wait_for_timeout(150);o=pg.evaluate("[...document.querySelectorAll('.g-opt')].map(e=>e.firstChild.textContent.trim())");ok('can be guessed: '+t,any(x.startswith(t) for x in o),o)
    ok('a renamed file keeps its facts',pg.evaluate("(s=>s&&s.rec=='20171202'&&s.bpm==159&&s.prod.length==2)(W.all.find(s=>s.short=='Miracle'))"));ok('a clue nobody knows says so',pg.evaluate("(()=>{const q=document.querySelector('.g-clue');return !/undefined|NaN/.test(document.querySelector('#page').textContent)})()"))
    go(pg,'play-higher');good=True
    for _ in range(25):pg.locator('.g-pair button').first.click();good&=pg.inner_text('.g-verdict').startswith(('Right','Wrong'));pg.locator('.g-pair button').first.click()
    P="const post=t=>W.all.some(s=>s.id===t&&(s.era==='POST'||s.recEra==='POST')&&!s.files.some(W.alive));";bad=0
    for _ in range(25):go_=pg.evaluate("()=>{"+P+"location.hash='play-order';W.route();return [...document.querySelectorAll('.g-item')].filter(e=>post(e.dataset.id)).length}");bad+=go_
    bad+=pg.evaluate("()=>{"+P+"let n=0;const names=new Map();for(const s of W.all)if(!names.has(s.short))names.set(s.short,[]);for(const s of W.all)names.get(s.short).push(s);const only=t=>names.get(t)?.every(s=>post(s.id));for(let i=0;i<60;i++){location.hash='play-higher';W.route();document.querySelectorAll('.g-side h3').forEach(h=>n+=!!only(h.textContent))}return n}")
    x=pg.evaluate("(()=>{const c={};W.all.forEach(s=>c[s.short]=(c[s.short]||0)+1);const s=W.all.find(s=>s.era==='POST'&&!s.files.some(W.alive)&&c[s.short]===1&&s.rec.length===8&&s.short.length>8);localStorage['wrld.daily']=JSON.stringify({day:W.today(),guesses:[],answer:s.id,comp:'facts'});return s.title})()");go(pg,'games');go(pg,'play-daily');pg.fill('#g-q',x);pg.wait_for_timeout(200);o=pg.evaluate("[...document.querySelectorAll('.g-opt')].map(e=>e.textContent)");bad+=sum(t.startswith(x) for t in o)
    pg.fill('#g-q','on your mind');pg.wait_for_selector('.g-opt');pg.keyboard.press('Enter');pg.wait_for_timeout(200);bad+=pg.evaluate("()=>{"+P+"return +post(JSON.parse(localStorage['wrld.daily']).answer)}")
    ok('no posthumous songs in the games',bad==0,[bad,x]);ok('higher or lower',good);c=pg.context.new_cdp_session(pg);pg.set_viewport_size({'width':1280,'height':860});c.send('Emulation.setCPUThrottlingRate',{'rate':4});print('ms at 4x',{r:pg.evaluate("r=>{location.hash=r;const t=performance.now();W.route();document.body.offsetHeight;return Math.round(performance.now()-t)}",r) for r in('home','songs','era-goodbye','people','play-daily')})
def covers(br,url=None): # pictures inside mp3s: each tag version, big ones across pieces, shared ones, none, broken, and a picture in the folder
    def pic(c,px=900,kind='JPEG',noise=False):
        m=Image.new('RGB',(px,px+200),c)
        if noise:m.paste(Image.effect_noise((px,px),90).convert('RGB').resize((px,px)),(0,100));m.paste(c,(px//4,px//4,px*3//4,px))
        o=io.BytesIO();m.save(o,kind,**({'quality':95} if kind=='JPEG' else {}));return o.getvalue()
    ss=lambda n:bytes([n>>21&127,n>>14&127,n>>7&127,n&127]);be=lambda n:n.to_bytes(4,'big')
    def tag(v,p,before=b'',un=False,enc=0):
        desc=b'\0' if not enc else b'\xff\xfeA\0\0\0';body=(bytes([enc])+b'JPG\x03'+desc if v==2 else bytes([enc])+b'image/jpeg\0\x03'+desc)+p
        if un:body=b''.join(bytes([x,0]) if x==255 else bytes([x]) for x in body)
        fr=b'PIC'+len(body).to_bytes(3,'big')+body if v==2 else b'APIC'+(ss(len(body)) if v==4 else be(len(body)))+b'\0\0'+body
        fr=before+fr;return b'ID3'+bytes([v,0,128 if un else 0])+ss(len(fr))+fr+bytes([255,0xFB,0xE0,0])+bytes(1040)
    R,G,B,Y,M_=(200,20,20),(20,170,40),(20,40,200),(230,200,20),(190,30,190);lyr=b'x'*9000;same=pic(G)
    cases={'Art Three':(tag(3,pic(R)),R),'Art Four':(tag(4,same),G),'Art Shared':(tag(3,same,b'TIT2'+be(20)+b'\0\0'+b'\0'+b'a'*19),G),'Art Two':(tag(2,pic(B)),B),'Art Large':(tag(3,pic(Y,2600,noise=True),enc=1),Y),'Art After Lyrics':(tag(3,pic(M_),b'USLT'+be(len(lyr))+b'\0\0'+lyr),M_),'Art Unsync':(tag(3,pic((10,150,150)),un=True),(10,150,150)),'Art None':(b'ID3\x03\0\0'+ss(30)+b'TIT2'+be(20)+b'\0\0'+b'\0'+b'a'*19+bytes(1100),None),'Art Broken':(tag(3,b'\xff\xd8nonsense'*50),None),'Art Beside':(bytes([255,0xFB,0xE0,0])+bytes(3000),(90,90,90))};data={}
    def add(p,n,b):f(p,n,max(len(b),9_000_000));files[-1]['chunks']=1+(len(b)>>20);data[files[-1]['uuid']]=b
    Rel='1. Compilation/1. Released Discography/24. Singles & Features';W1,K=(250,250,250),(30,30,30);mix={'Mosh Art':((Rel,pic(W1)),W1),'Mosh Art (v1)':((Un+ER[3],pic(K)),K),'Mosh Art (v1.3)':((Un+ER[3],None),K),'Solo Art':((Rel,pic(W1)),W1),'Solo Art (v2)':((Un+ER[3],None),None),'Stop Art (v2)':((Un+ER[0],pic(Y)),Y),'Stop Art (v3)':((Un+ER[4],pic(B)),B)}
    for n,((d,p),_) in mix.items():add(d,n+'.mp3',tag(3,p) if p else cases['Art None'][0])
    for n,(b,_) in cases.items():add(Un+(ER[3] if n!='Art Beside' else ER[5]+'/extra'),n+'.mp3',b)
    add(Un+ER[5]+'/extra','cover.jpg',pic((90,90,90)));got=[0]
    def serve(r):
        u=r.request.url.split('/');b=data.get(u[-2])
        if b is None:return egest(r)
        i=int(u[-1]);iv=b'012345678901';e=iv+AESGCM(FK.encode()).encrypt(iv,b[i<<20:(i+1)<<20],None);g=r.request.headers.get('range')
        if g:x,y=map(int,g[6:].split('-'));e=e[x:y+1]
        got[0]+=len(e) if len(e)>5000 else 0;r.fulfill(status=206 if g else 200,body=e,headers=H)
    pg=page(br,url=url,art=True);pg.context.unroute('https://egest.filen.*/**');pg.context.route('https://egest.filen.*/**',serve);join(pg);pg.wait_for_function('W.comp.connected')
    go(pg,'people');t0=time.time();pg.wait_for_function("W.comp.connected&&!W.comp.msg&&W.all.filter(s=>s.title.startsWith('Art ')).every(s=>W.cover(s)||/None|Broken/.test(s.title))",timeout=60000);ok('every cover is fetched without scrolling to it',True,f'{time.time()-t0:.0f} s')
    go(pg,'songs');pg.click('#s-lists [data-l=un]');pg.fill('#s-q','art ');pg.wait_for_timeout(200);pg.wait_for_function("document.querySelectorAll('#s-list img.sleeve').length>=8",timeout=15000);pg.wait_for_timeout(500)
    PX="async n=>{const a=[...document.querySelectorAll('#s-list .row')].find(r=>r.querySelector('b').textContent===n),i=a.querySelector('.sleeve');if(i.tagName!=='IMG')return null;await i.decode();const c=new OffscreenCanvas(9,9).getContext('2d');c.drawImage(i,0,0,9,9);return [...c.getImageData(4,4,1,1).data].slice(0,3)}"
    def check(tag):
        pg.fill('#s-q','art ');pg.wait_for_timeout(300)
        for n,(_,c) in cases.items():q=pg.evaluate(PX,n);ok(f'{n}{tag}',q is None if c is None else q is not None and max(abs(a-b) for a,b in zip(q,c))<14,q)
        for word in('mosh','solo','stop art'):
            pg.fill('#s-q',word);pg.wait_for_timeout(500)
            for n,(_,c) in mix.items():
                if word in n.lower():pg.click('#s-lists [data-l=%s]'%('un' if '(' in n else 'released'));pg.wait_for_timeout(200);q=pg.evaluate(PX,n);ok(f'own cover per version: {n}{tag}',q is None if c is None else q is not None and max(abs(a-b) for a,b in zip(q,c))<14,q)
        pg.click('#s-lists [data-l=un]');pg.fill('#s-q','art ');pg.wait_for_timeout(300)
    SONG="(t,n)=>{const s=W.all.find(s=>s.title===t),f=W.comp.files.find(f=>f.label===n),u=h=>/src=\"([^\"]+)/.exec(h)?.[1];return !!u(W.cover(s))&&u(W.cover(s))===u(W.cover(s,f))}"
    check('');ok('a song uses its era, not the posthumous version',pg.evaluate(f"({SONG})('Stop Art','Stop Art (v2)')"));ok('a released song uses its released cover',pg.evaluate(f"({SONG})('Mosh Art','Mosh Art')"))
    i=pg.evaluate("W.all.find(s=>s.title==='Mosh Art').id");go(pg,'song-'+i);pg.wait_for_timeout(400);q=pg.evaluate("[...document.querySelectorAll('.vers .sleeve')].map(e=>e.src)");ok('song page shows each version with its cover',len(q)==3 and len(set(q))==2,len(q));pg.screenshot(path=OUT+'v-mosh.png');go(pg,'songs');pg.fill('#s-q','art ');pg.wait_for_timeout(400)
    ok('a shared cover is downloaded once',pg.evaluate("(a=>a('Art Four')===a('Art Shared'))(n=>[...document.querySelectorAll('#s-list .row')].find(r=>r.querySelector('b').textContent===n).querySelector('img').src)"));pg.screenshot(path=OUT+'v-songs.png')
    i=pg.evaluate("W.all.find(s=>s.title=='Art Large').id");go(pg,'song-'+i);pg.wait_for_function("document.querySelector('.art img')?.naturalWidth===640",timeout=5000);ok('song page uses the large copy',True);pg.screenshot(path=OUT+'v-song.png')
    pg.wait_for_function('!W.comp.msg',timeout=40000);pg.wait_for_timeout(700);n=got[0];pg.reload();pg.wait_for_function('W.comp.connected');go(pg,'songs');pg.wait_for_timeout(700);check(' after reopening');ok('nothing is downloaded again',got[0]==n,[n,got[0]])
def coversdisk(br):covers(br,pathlib.Path(__file__).resolve().parent.parent.joinpath('index.html').as_uri())
def artspeed(br): # every song has a cover, 200 different ones; run alone, with WRLD_FACTS=1
    pg=link(br);pg.wait_for_function('!W.comp.msg',timeout=30000)
    print('covers',pg.evaluate('''async()=>{const of={},put=[];for(let i=0;i<200;i++){const mk=async px=>{const c=new OffscreenCanvas(px,px),x=c.getContext('2d');for(let j=0;j<60;j++){x.fillStyle=`hsl(${i*37+j*9} 70% ${20+j}%)`;x.fillRect(Math.random()*px,Math.random()*px,px/3,px/3)}return c.convertToBlob({type:'image/webp',quality:.84})};put.push(['cs:k'+i,await mk(112)],['cb:k'+i,await mk(640)])}
      W.comp.files.filter(f=>f.kind==='song'||f.kind==='edit').forEach((f,i)=>{of[f.id]='k'+i%200});await W.comp.idb('readwrite',t=>{for(const [k,b] of put)t.put(b,k);return t.put(of,'covers')});return Object.keys(of).length}'''))
    pg.reload();pg.wait_for_function('W.comp.connected');c=pg.context.new_cdp_session(pg)
    JS='''px=>new Promise(d=>{const T=[],LT=[];const o=new PerformanceObserver(x=>LT.push(1));o.observe({entryTypes:['longtask']});let l=performance.now(),n=0;requestAnimationFrame(function f(t){T.push(t-l);l=t;scrollBy(0,px);++n<250?requestAnimationFrame(f):(o.disconnect(),T.shift(),T.sort((a,b)=>a-b),d({median:+T[T.length>>1].toFixed(1),p95:+T[T.length*.95|0].toFixed(1),max:+T.at(-1).toFixed(1),long:LT.length}))})})'''
    BARE='''([px,box])=>new Promise(d=>{let n=0,bad=0,seen=0;scrollTo(0,0);requestAnimationFrame(function f(){scrollBy(0,px);requestAnimationFrame(()=>setTimeout(()=>{ // right after the frame is drawn
        for(const e of document.querySelectorAll(box+' .sleeve')){const r=e.getBoundingClientRect();if(!r.width||r.bottom<0||r.top>innerHeight)continue;seen++;if(e.tagName!=='IMG'||!e.complete||!e.naturalWidth)bad++}
        ++n<120?requestAnimationFrame(f):d({seen,bad})}))})})'''
    for r,box in(('songs','#s-list'),('files','.f-list'),('era-goodbye','.cols')):
        go(pg,r)
        if r=='files':pg.wait_for_selector('.f-fold');pg.fill('.f-q','compilation');pg.wait_for_timeout(300)
        for px in(200,1500):q=pg.evaluate(BARE,[px,box]);ok(f'{r}: every row has its cover at once, {px} px a frame',q['bad']==0 and q['seen']>200,q)
    pg.evaluate("location.hash='songs'");pg.add_init_script("window.firstArt=null;new MutationObserver(()=>{const e=document.querySelector('#s-list .sleeve');if(e&&!firstArt)firstArt=[e.tagName,Math.round(performance.now())]}).observe(document,{subtree:true,childList:true})");pg.reload();pg.wait_for_function('window.firstArt');ok('opening the site draws covers first, not placeholder art',pg.evaluate('firstArt[0]')=='IMG',pg.evaluate('firstArt'))
    for r in('files','songs'):
        go(pg,r)
        if r=='files':pg.wait_for_selector('.f-fold');pg.fill('.f-q','compilation');pg.wait_for_timeout(300)
        for rate,lim in((1,17),(4,34)):
            c.send('Emulation.setCPUThrottlingRate',{'rate':rate});pg.evaluate('scrollTo(0,0)');pg.wait_for_timeout(500);q=pg.evaluate(JS,240);n=pg.evaluate("document.querySelectorAll('img.sleeve').length");ok(f'{r} with covers, cpu {rate}x slower',q['p95']<lim and q['long']<=(rate>1)*2 and n>10,[q,n])
    print('ms at 4x',{r:pg.evaluate("r=>{location.hash=r;const t=performance.now();W.route();document.body.offsetHeight;return Math.round(performance.now()-t)}",r) for r in('home','songs','era-goodbye','play-blind')});go(pg,'home');pg.wait_for_timeout(500);pg.screenshot(path=OUT+'v-home.png')
def news(br): # posts on home, the newer copy on GitHub, nothing in a post can run
    for w,h in((1280,860),(390,844)):
        pg=page(br,w,h);hits=[];body="window.NEWS = String.raw`\n## 2027-01-02 Older <b>one</b>\nplain\n## 2027-02-03 Big <img src=x onerror=window.bad=1> news\nTwo lines\nhttps://example.com/a?b=1&c=2.\n## 2026-12-30 C\n## 2026-12-29 D\n## nonsense\n`;"
        pg.context.route('https://raw.githubusercontent.com/**',lambda r:(hits.append(1),r.fulfill(status=200,body=body,headers={'access-control-allow-origin':'*'})))
        go(pg,'people');pg.reload();go(pg,'home');pg.wait_for_function("document.querySelectorAll('.news article').length===3");t=pg.inner_text('.news')
        ok('newest post first, three on home',pg.inner_text('.news h3 >> nth=0').startswith('Big <img') and 'February 3, 2027' in t and 'Older <b>one</b>' in t,t[:80]);ok('links work and nothing runs',pg.get_attribute('.news article a','href')=='https://example.com/a?b=1&c=2' and pg.evaluate('!window.bad&&!document.querySelector(".news img,.news b")'))
        pg.locator('#news').scroll_into_view_if_needed();pg.screenshot(path=OUT+f'n-home-{w}.png');pg.click('#news .sh a');pg.wait_for_timeout(600);ok('news page has them all',pg.locator('.news article').count()==4 and pg.inner_text('h1')=='News');go(pg,'home');ok('read once per visit, no sideways scroll',len(hits)==1 and pg.evaluate('document.documentElement.scrollWidth<=innerWidth'),len(hits))
    pg=page(br);pg.context.route('https://raw.githubusercontent.com/**',lambda r:r.abort());pg.reload();go(pg,'home');ok('offline still shows the posts it came with',pg.locator('.news article').count()>=1)
def feel(br): # every tap answers, pages move, hearts, swiping back, reduced motion
    pg=link(br);rand(pg);VT="document.documentElement.dataset.vt||''";ROWS_="(()=>{const l=document.querySelector('#s-list').getBoundingClientRect(),n=[...document.querySelectorAll('#s-list>div')].filter(d=>{const r=d.getBoundingClientRect();return r.bottom>120&&r.top<innerHeight}).length;return n})()"
    pg.evaluate("window.seen=[];new MutationObserver(l=>l.forEach(m=>m.attributeName&&seen.push(document.documentElement.dataset.vt||'-'))).observe(document.documentElement,{attributes:true,attributeFilter:['data-vt']});window.pings=0;window.flew=0;new MutationObserver(l=>l.forEach(m=>m.addedNodes.forEach(n=>{if(n.className==='ping')pings++;if(n.className==='fly')flew++}))).observe(document.body,{childList:true})")
    for _ in range(10):pg.click('#s-list .s-go >> nth=0',delay=0)
    pg.wait_for_timeout(700);ok('ten quick taps leave nothing behind',pg.locator('.ping,.fly').count()==0);pg.click('#s-play');pg.wait_for_timeout(120);ok('a button sends out a ring',pg.evaluate('pings')>0,pg.evaluate('pings'))
    pg.evaluate('scrollTo(0,6400)');pg.wait_for_timeout(200);Y=pg.evaluate("[420,484,356].find(y=>document.elementFromPoint(300,y).closest('.row'))");t=pg.evaluate("y=>document.elementFromPoint(300,y).closest('.row').hash",Y);pg.mouse.click(300,Y);pg.wait_for_function('h=>location.hash===h',arg=t);pg.wait_for_timeout(600);ok('a song page grows out of its row',pg.evaluate('seen')==['open','-'] and pg.evaluate('scrollY')==0,pg.evaluate('seen'))
    pg.evaluate("seen.length=0;window.rowsAt=null;addEventListener('settled',()=>queueMicrotask(()=>{rowsAt="+ROWS_+"}),{once:true});history.back()");pg.wait_for_timeout(600);ok('back folds it up, at the same place in the list',pg.evaluate('seen')==['back','-'] and abs(pg.evaluate('scrollY')-6400)<2,[pg.evaluate('seen'),pg.evaluate('scrollY')]);ok('and the rows are there from the first frame',pg.evaluate('rowsAt')>8,pg.evaluate('rowsAt'))
    pg.evaluate('seen.length=0');t0=time.time();pg.click('nav a[href="#eras"]');pg.wait_for_function("seen.at(-1)==='-'",timeout=3000);print('    slide and draw took',round(time.time()-t0,2),'s');ok('tabs slide',pg.evaluate('seen')==['tab','-'] and 'Eleven' in pg.inner_text('#page'),pg.evaluate('seen'))
    for h in('songs','albums','people','games','saved','home'):pg.click(f'nav a[href="#{h}"]')
    pg.wait_for_timeout(700);ok('hurrying through tabs lands on the last',pg.locator('#t-title').count()==1 and not pg.evaluate(VT))
    pg.click('#t-save .save');pg.wait_for_timeout(1400);ok('the cover flies to Saved and counts it',pg.evaluate('flew')==1 and pg.inner_text('#saved-n')=='1' and pg.locator('.fly').count()==0,[pg.evaluate('flew'),pg.inner_text('#saved-n')])
    pg.click('nav a[href="#songs"]');pg.wait_for_timeout(400);pg.locator('#s-list .save').nth(3).click();pg.wait_for_timeout(1300);k=pg.evaluate('W.saved()');ok('two saved',pg.inner_text('#saved-n')=='2');pg.locator('#s-list .save').nth(3).click();pg.wait_for_timeout(900);a=pg.evaluate('W.saved().length');pg.click('.toast button');pg.wait_for_timeout(900);ok('Undo puts it back',a==1 and pg.evaluate('W.saved()')==k and pg.inner_text('#saved-n')=='2' and pg.locator('.toast').count()==0,a)
    tp=link(br,390,844,has_touch=True);c=tp.context.new_cdp_session(tp);tp.evaluate("window.keys=0;window.scrolls=0;addEventListener('scroll',()=>scrolls++)")
    def drag(x0,y0,x1,y1,n=12,ms=16):
        c.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':x0,'y':y0}]})
        for i in range(1,n+1):c.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':x0+(x1-x0)*i/n,'y':y0+(y1-y0)*i/n}]});tp.wait_for_timeout(ms)
        c.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]});tp.wait_for_timeout(700)
    tp.locator('#s-list .row').nth(1).tap();tp.wait_for_timeout(700);h=tp.evaluate('location.hash');tp.evaluate('scrollTo(0,0)');y=tp.locator('dl').bounding_box()['y']+10
    drag(100,y,180,y,8,60);ok('a short slow swipe springs home',tp.evaluate('location.hash')==h and not tp.evaluate("document.querySelector('#page').style.transform"),h)
    drag(200,y,205,y-250);ok('up and down still scrolls',tp.evaluate('scrollY')>100 and tp.evaluate('location.hash')==h,tp.evaluate('scrollY'));tp.evaluate('scrollTo(0,0)');tp.wait_for_timeout(200)
    drag(80,y,330,y+10);ok('a long swipe goes back',h.startswith('#song-') and tp.evaluate('location.hash')=='#songs' and not tp.evaluate("document.querySelector('#page').style.transform"),tp.evaluate('location.hash'))
    drag(80,500,330,505);ok('nothing to go back to, nothing moves',tp.evaluate('location.hash')=='#songs')
    q=link(br,reduced_motion='reduce');q.evaluate("window.extra=0;new MutationObserver(l=>l.forEach(m=>m.addedNodes.forEach(n=>extra+=/ping|fly/.test(n.className)))).observe(document.body,{childList:true})");q.locator('#s-list .save').nth(1).click();q.locator('#s-list .row').nth(1).click();q.wait_for_timeout(200);ok('reduced motion: same results, no movement',q.evaluate('extra')==0 and q.inner_text('#saved-n')=='1' and '#song-' in q.evaluate('location.hash') and not q.evaluate(VT) and q.evaluate("document.getAnimations().length")==0,q.evaluate("document.getAnimations().length"))
def feelspeed(br): # frames while pages move. Run alone
    pg=link(br);c=pg.context.new_cdp_session(pg)
    for rate in(1,4):
        c.send('Emulation.setCPUThrottlingRate',{'rate':rate})
        for name,js in(('open',"document.querySelector('#s-list .row').click()"),('back','history.back()'),('tab to eras',"document.querySelector('nav a[href=\"#eras\"]').click()"),('open a big era',"document.querySelector('.eras a:nth-child(7)').click()"),('back','history.back()'),('tab to songs',"document.querySelector('nav a[href=\"#songs\"]').click()")):
            q=pg.evaluate("js=>new Promise(d=>{const t0=performance.now(),T=[];let l=t0,first=0;addEventListener('settled',()=>{first=performance.now()-t0},{once:true});eval(js);requestAnimationFrame(function f(t){T.push(t-l);l=t;t-t0<750?requestAnimationFrame(f):d({newpage:Math.round(first),worst:Math.round(Math.max(...T)),over20:T.filter(x=>x>20).length,frames:T.length})})})",js);pg.wait_for_timeout(150);ok(f'{rate}x {name}',q['newpage']>0 and q['worst']<(60 if rate==1 else 400),q)
def look(br): # the look: home band, newest leaks, albums, saved songs
    pg=link(br);rand(pg);go(pg,'home');ok('home opens on a random song',pg.inner_text('#t-kick').lower()=='random song' and pg.locator('#t-play').is_visible())
    a=pg.inner_text('#t-title');pg.click('#t-any');pg.wait_for_function("document.querySelector('.f-name')");pg.wait_for_function('!au.paused&&au.currentTime>0');ok('another one picks a new song and plays it',pg.inner_text('#t-title')!=a,[a,pg.inner_text('#t-title'),now(pg)])
    pg.click('#t-next');ok('moving along says which song it is',' of ' in pg.inner_text('#t-kick'),pg.inner_text('#t-kick'))
    q=pg.evaluate("[(l=>[l.length,new Set(l.map(a=>a.hash)).size])([...document.querySelectorAll('#fresh .row')].filter(r=>!r.innerText.includes('Studio session')))].flat()");ok('newest leaks, one row per song',q[0]==q[1] and q[0]>0,q)
    go(pg,'leaks');ds=pg.evaluate("[...document.querySelectorAll('#s-list .st')].map(e=>Date.parse(e.textContent))");ok('leaks are newest first',len(ds)>8 and ds[0] and (lambda d:d==sorted(d,reverse=True) and ds[:len(d)]==d)([x for x in ds if x]),ds[:2])
    if os.environ.get('WRLD_FACTS'):q=pg.evaluate("(()=>{const n=new Set(LEAKS.split('\\n').map(l=>W.norm(l.split('|')[0]))),l=W.comp.files.filter(f=>f.kind=='song'&&!f.out);return [l.filter(f=>n.has(W.norm(f.label))).length,l.length]})()");ok('most leaks have a date',q[0]>q[1]*.6,q)
    D="[...document.querySelectorAll('#s-list .row')].map(r=>r.querySelector('b').textContent+' = '+r.querySelector('.st').textContent)";got=[]
    for w in('servin','moshpit','night shift'):pg.fill('#s-q',w);pg.wait_for_timeout(200);got.append(pg.evaluate(D))
    a,b,c=got;pg.fill('#s-q','');pg.wait_for_timeout(200);ok('Servin is January 1',len(a)==2 and all('Jan 1, 2027' in x for x in a),a);ok('MoshPit is December 30',sum('Dec 30, 2026' in x for x in b)>=8 and not any('Jan' in x for x in b),b);ok('Night Shift is December 31',len(c)==2 and all('Dec 31, 2026' in x for x in c),c)
    go(pg,'home');t=pg.evaluate("[...document.querySelectorAll('#fresh .row')].map(r=>r.innerText.replace(/\\n/g,' '))");ok('newest leaks starts with Servin and names both',t[0].startswith('Servin') and 'Also v1.3' in t[0] and any('MoshPit' in x for x in t),t);pg.locator('#fresh').scroll_into_view_if_needed();pg.screenshot(path=OUT+'n-fresh.png');go(pg,'leaks')
    ok('newest leaks: only the Ha-Ha original file, no Old Me or Clouted',any('haha 7.9.18' in x and 'Dec 29, 2026' in x for x in t) and not any(w in x for x in t for w in('Ha-Ha','Ha Ha','Old Me','Clouted')),t);ok('nothing from before December 29',all(re.search(r'Jan \d+, 2027|Dec (29|3\d), 2026',x) for x in t),len(t))
    pg.fill('#s-q','haha');pg.wait_for_timeout(200);c=pg.evaluate(D);ok('the original file is on the Leaks page too',len(c)>=1 and 'haha 7.9.18 = Dec 29, 2026' in c[0],c);pg.fill('#s-q','');pg.wait_for_timeout(200)
    c=pg.evaluate("[...document.querySelectorAll('#s-list .row')].map(r=>[r.querySelector('b').textContent,r.querySelector('.st').textContent,/M12 7h17/.test(r.querySelector('.sleeve').innerHTML)])");ok('the leaks tab is new leaks only, with their sessions',len(c)==13 and ['Night Shift (ProTools)','Dec 31, 2026',True] in c and not any('Old Me' in x[0] for x in c) and sum(x[2] for x in c)==1,c);pg.screenshot(path=OUT+'l-new.png')
    t=pg.inner_text('#s-list>div:nth-child(2) b');pg.click('#s-list>div:nth-child(2) .s-go');pg.wait_for_timeout(500);ok('a leak plays its own file',now(pg)==t,[t,now(pg)])
    go(pg,'songs');ok('songs filters are not changed by leaks',pg.get_attribute('#s-lists [data-l=un]','aria-pressed')=='true' and pg.input_value('#s-by')=='era')
    h=pg.locator('#s-list .save').nth(2);i=h.get_attribute('data-save');h.click();ok('heart fills and stays on the page',h.get_attribute('aria-pressed')=='true' and pg.evaluate('location.hash')=='#songs')
    pg.reload();pg.wait_for_function('W.comp.connected');go(pg,'saved');ok('saved after a reload',pg.evaluate("[...document.querySelectorAll('.hearts .save')].map(e=>e.dataset.save)")==[i]);pg.click('#v-play');pg.wait_for_function("document.querySelector('.f-name')");ok('saved songs play',bool(now(pg)));pg.click('.hearts .save');go(pg,'songs');go(pg,'saved');ok('taking it off works','Nothing saved' in pg.inner_text('#page'))
    go(pg,'albums');n=pg.evaluate("[...document.querySelectorAll('.tiles:not(.small) a')].map(a=>a.hash)");ok('albums are listed',len(n)>0,len(n))
    x=pg.evaluate("[...document.querySelectorAll('#extended .tiles a')].map(a=>a.hash)");ok('the extended album has a place on Albums, outside the album count',len(x)==1 and pg.inner_text('.flag p')==str(len(n)-1),[x,len(n)])
    go(pg,x[0][1:]);k=pg.locator('.hearts .row').count();pg.click('.s-go >> nth=1');pg.wait_for_timeout(500);ok('an extended track plays itself',k>=2 and 'Extended Outro' in now(pg),[k,now(pg)]);pg.click('#a-play');pg.wait_for_timeout(500);ok('the extended album plays',now(pg)==pg.inner_text('.hearts .row b >> nth=0'),now(pg))
    go(pg,n[0][1:]);w=pg.inner_text('.list .row b >> nth=0');pg.click('#a-play');pg.wait_for_timeout(500);ok('album plays from its first song',pg.evaluate("document.querySelector('.f-name').hash")==pg.evaluate("document.querySelector('.list .row').hash"),[w,now(pg)])
    for w in(1280,1121,1000,760,390):
        pg.set_viewport_size({'width':w,'height':844})
        for r in('home','songs','leaks','albums',n[0][1:],x[0][1:],'saved','eras','era-outsiders','song-'+i,'games','files'):
            go(pg,r);o=pg.evaluate("[document.documentElement.scrollWidth-innerWidth,[...document.querySelectorAll('header *')].filter(e=>e.getBoundingClientRect().right>innerWidth+1).length]");any(x>0 for x in o) and ok(f'fits {r} {w}',False,o)
def stream(br,wav=False): # plays before the download is done. Pieces are the real 1 MB size and arrive late on purpose
    fr=bytes([255,0xFB,0xE0,0])+bytes(1040);ss=lambda n:bytes([n>>21&127,n>>14&127,n>>7&127,n&127]);mp=lambda secs,tag=0:(b'ID3\x03\0\0'+ss(tag)+bytes(tag) if tag else b'')+fr*round(secs*44100/1152)
    w=io.BytesIO();x=wave.open(w,'wb');x.setparams((2,2,44100,0,'NONE',''));x.writeframes(bytes(176400*136));x.close();data={}
    for n,b in(('Early Song.mp3',mp(200,900_000)),('Early Two.mp3',mp(60)),('Early Long.mp3',mp(600)),('Early Wave.wav',w.getvalue())):f(Un+ER[3],n,len(b));files[-1]['chunks']=-(-len(b)>>20);data[files[-1]['uuid']]=b
    sealed={}
    def serve(r):
        u=r.request.url.split('/');b=data.get(u[-2])
        if b is None:return egest(r)
        i=int(u[-1]);iv=b'012345678901';k=(u[-2],i);e=sealed.get(k) or sealed.setdefault(k,iv+AESGCM(FK.encode()).encrypt(iv,b[i<<20:(i+1)<<20],None));g=r.request.headers.get('range')
        if g:x,y=map(int,g[6:].split('-'));e=e[x:y+1]
        r.fulfill(status=206 if g else 200,body=e,headers=H)
    pg=page(br);pg.context.unroute('https://egest.filen.*/**');pg.context.route('https://egest.filen.*/**',serve);connect(pg,'early');pg.wait_for_function('!W.comp.msg',timeout=40000)
    bar="[...document.querySelectorAll('.f-t0,.f-t1')].map(e=>e.textContent)";seekbar=lambda v:pg.evaluate("v=>{const r=document.querySelector('.f-seek input');r.value=v;r.dispatchEvent(new Event('input'));r.dispatchEvent(new Event('change'))}",v);full="()=>!au.src||net.log.length"
    if wav:return streamwav_(pg,bar,seekbar)
    pg.evaluate('net.log=[];net.delay=700;window.T0=performance.now()');row(pg,'Early Song');pg.wait_for_function('!au.paused&&au.currentTime>0');ms=pg.evaluate('Math.round(performance.now()-T0)');ok('mp3 starts long before the download ends (5.6 s at least)',ms<1500,f'{ms} ms');pg.wait_for_timeout(300);ok('length is right from the start',pg.evaluate(bar)[1]=='3:19',pg.evaluate(bar))
    seekbar(150);pg.wait_for_timeout(200);ok('seeking past the download waits',pg.evaluate('au.paused') and 'Loading' in pg.inner_text('.f-sub') and pg.evaluate(bar)[0]=='2:30',[pg.inner_text('.f-sub'),pg.evaluate(bar)]);pg.wait_for_function('!au.paused&&au.currentTime>150',timeout=12000);ok('then plays from there',pg.evaluate('au.currentTime')<153 and 'Loading' not in pg.inner_text('.f-sub'));seekbar(20);pg.wait_for_timeout(400);t=pg.evaluate('[au.currentTime,au.paused]');ok('seeking back',19<t[0]<22 and not t[1],t)
    pg.evaluate('net.delay=250');row(pg,'Early Two');pg.wait_for_function('!au.paused&&au.duration<70&&au.currentTime>1');pg.wait_for_timeout(1800);ok('keeps playing as it downloads',pg.evaluate('au.currentTime')>2.5);seekbar(58.5);pg.wait_for_function("document.querySelector('.f-name').textContent!=='Early Two'",timeout=6000);ok('runs into the next song',True,now(pg))
    row(pg,'Early Long');pg.wait_for_function('!au.paused&&au.currentTime>0');pg.wait_for_timeout(9000);t=pg.evaluate('[au.currentTime,au.paused,au.duration,au.buffered.length&&au.buffered.end(0)]');ok('ten minute song plays on',t[0]>8 and not t[1] and abs(t[2]-600)<1,t);press(pg,'play');pg.wait_for_timeout(100);seekbar(590);pg.wait_for_timeout(700);ok('far seek while paused stays paused',pg.evaluate('au.paused') and pg.evaluate(bar)[0]=='9:50',pg.evaluate(bar));press(pg,'play');pg.wait_for_function('!au.paused&&au.currentTime>590',timeout=5000);ok('and plays from there',True)
def streamwav(br):stream(br,True)
def streamwav_(pg,bar,seekbar):
    pg.evaluate('net.delay=400;net.log=[];window.T0=performance.now()');row(pg,'Early Wave');pg.wait_for_function("document.querySelector('.f-name').textContent==='Early Wave'&&!au.paused&&au.currentTime>0&&au.duration<60",timeout=9000);ok('wav starts on its opening',True,pg.evaluate('Math.round(performance.now()-T0)+" ms, "+net.log.length+" of 23 pieces asked for"'));pg.wait_for_timeout(300);ok('wav shows its full length',pg.evaluate(bar)[1]=='2:16',pg.evaluate(bar));pg.wait_for_function('au.duration>130',timeout=25000);t=pg.evaluate('au.currentTime');pg.wait_for_timeout(500);ok('whole wav takes over in place',pg.evaluate('au.currentTime')>=t>1 and not pg.evaluate('au.paused'),t)
    pg.reload();pg.wait_for_function('W.comp.connected');pg.wait_for_selector('.f-fold');pg.fill('.f-q','early');pg.wait_for_timeout(300);pg.evaluate('net.delay=900;net.log=[]');row(pg,'Early Song');pg.wait_for_function('!au.paused&&au.currentTime>0');pg.evaluate('net.fail=true');seekbar(150);pg.wait_for_selector('.f-bad',timeout=12000);ok('lost connection says so',True,pg.inner_text('.f-fail span'));pg.evaluate('net.fail=false;net.delay=0');pg.click('.f-fail button');pg.wait_for_function('!au.paused&&au.currentTime>0');ok('try again works',True)
def folders(br): # My files opens the comp folder by folder
    F="[...document.querySelectorAll('.f-fold b')].map(b=>b.textContent)";T="[...document.querySelectorAll('.f-path a,.f-path h2')].map(b=>b.textContent)"
    for w,h in((1280,860),(390,844)):
        pg=page(br,w,h);connect(pg,'');go(pg,'files');ok(f'opens on the top folders, no loose files {w}',pg.evaluate(F)==['1. Compilation','2. Original Files','3. Studio Sessions','4. Instrumentals'] and pg.evaluate(ROWS)==[],pg.evaluate(F))
        pg.click('.f-fold >> nth=0');pg.wait_for_timeout(500);pg.locator('.f-fold',has_text='Unreleased').click();pg.wait_for_timeout(500);a=pg.evaluate(F);ok('eras in order, by number',[int(x.split('.')[0]) for x in a]==sorted(int(x.split('.')[0]) for x in a) and len(a)==6,a)
        pg.locator('.f-fold',has_text='Goodbye').click();pg.wait_for_timeout(500);want=pg.evaluate("W.comp.files.filter(f=>f.dir.endsWith('Unreleased Discography/8. Goodbye & Good Riddance (Sessions)')).length");ok('a folder lists only its own files',pg.inner_text('.f-count')==f'{want} files' and pg.evaluate(T)==['My comp','1. Compilation','2. Unreleased Discography','8. Goodbye & Good Riddance (Sessions)'],[want,pg.inner_text('.f-count'),pg.evaluate(T)])
        row(pg,'Night Shift (v1)');playing(pg);pg.go_back();pg.wait_for_timeout(500);ok('back goes up one and the music plays on',pg.evaluate(T)[-1]=='2. Unreleased Discography' and now(pg)=='Night Shift (v1)' and not pg.evaluate('au.paused'));press(pg,'next');playing(pg);ok('next stays in the folder it came from',now(pg)!='Night Shift (v1)' and pg.evaluate("W.player.current().cf.dir").endswith('8. Goodbye & Good Riddance (Sessions)'),now(pg))
        pg.click('.f-path a >> nth=0');pg.wait_for_timeout(500);ok('the trail goes back to the top',pg.evaluate(T)==['My comp']);pg.fill('.f-q','floating');pg.wait_for_timeout(250);n=pg.evaluate(ROWS);ok('search looks in every folder',len(n)>5 and 'kick' in n and 'Floating (ProTools)' in n,n)
        pg.evaluate("location.hash='files-'+encodeURIComponent('3. Studio Sessions')");pg.wait_for_timeout(400);ok('search clears in the next folder',pg.input_value('.f-q')=='' and len(pg.evaluate(F))==2);pg.fill('.f-q','floating');pg.wait_for_timeout(250);ok('and searches only inside it',pg.evaluate(ROWS)==['Floating (ProTools)'],pg.evaluate(ROWS))
        row(pg,'Floating');pg.wait_for_function("/Couldn.t open it/.test(document.querySelector('.f-row:not([style*=none]) small').textContent)",timeout=9000);ok('a session row tries to play it',True);pg.evaluate("location.hash='files-No Such Folder'");pg.wait_for_timeout(300);ok('a folder that is gone shows the top',pg.evaluate(T)==['My comp'] and pg.evaluate('document.documentElement.scrollWidth<=innerWidth'))
def names(br): # same title, different songs; one song, several names. Needs WRLD_FACTS=1, the real file names
    pg=page(br);join(pg);pg.wait_for_function('W.comp.connected');S=pg.evaluate("W.all.filter(s=>/^paranoid/.test(s.id)).map(s=>[s.title,s.recEra,s.rec])");ok('two Paranoids are two songs',sorted(x[1] for x in S)==['BDM','OUT'],S)
    ok('versions of one song stay together',pg.evaluate("['misery-avenue','to-the-face'].every(i=>W.all.filter(s=>s.id.startsWith(i)).length===1)"));ok('a split song keeps its own date',pg.evaluate("W.all.filter(s=>s.title==='Late Night').map(s=>s.rec).sort()")==['20181223','20190112'])
    go(pg,'play-daily');H="[...document.querySelectorAll('.g-opt')].map(o=>o.textContent)"
    for q,w in(('paranoid','Paranoid (with G Herbo)'),('g herbo','(with G Herbo)'),('embarrassed','also called Embarrassed'),('wont hurt','Won\'t Hurt'),('won’t hurt','Won\'t Hurt'),('bees knees','The Bee\'s Knees'),('goyard','Goyard')):pg.fill('#g-q',q);h=pg.evaluate(H);ok('the game finds '+q,any(w in x for x in h),h)
    C=pg.evaluate("W.all.filter(s=>s.title==='Cheat Code').map(s=>[s.recEra,s.rec]).sort()");ok('two Cheat Codes, each in its own folder era',C==[['DRFL','20181112'],['OUT','']],C)
    s=pg.evaluate("W.all.filter(s=>/^(Believe|Doubting Me)$/.test(s.title)).map(s=>[s.title,s.rec,s.prod.join(),s.bpm,(s.aka||[]).includes('Believe')])");ok('Believe and Doubting Me are one song',s==[['Doubting Me','20190212','Hit-Boy',156,True]],s)
    s=pg.evaluate("W.all.filter(s=>/^(4 Ever|Feel It|Double Date|Rich Gang|Trail)$/.test(s.title)).map(s=>[s.title,s.rec,W.best(s).name]).sort()");ok('songs filed under two names are one song',[x[0] for x in s]==['4 Ever','Double Date','Trail'] and all(x[1] for x in s),s)
    def deck():go(pg,'games');go(pg,'play-practice');return pg.evaluate("W.store.get('deck')")
    a=deck();b=deck();pg.reload();pg.wait_for_function('W.comp.connected');d=deck();ok('the deck carries on instead of shuffling again',a['seed']==b['seed']==d['seed'] and a['i']<b['i']<d['i'],[a,b,d])
def hints(br): # the daily song: solo or feature, the same-month glow, and hints that cost a guess. Needs WRLD_FACTS=1
    for w,h in((1280,860),(390,844)):
        pg=page(br,w,h);join(pg);pg.wait_for_function('W.comp.connected');go(pg,'play-daily');pg.click('.g-hint');pg.wait_for_timeout(200);D=lambda:pg.evaluate("W.store.get('daily')");a=D()['answer'];ok(f'{w} a hint opens one box and uses a guess',pg.locator('.g-tip .g-clue').count()==1 and 'Guess 2 of 8' in pg.inner_text('.g-ask label') and D()['guesses'][0][0]=='?',pg.inner_text('.g-tip'))
        m=pg.evaluate("""a=>{const s=W.byId.get(a),o=W.all.filter(x=>x.id!==a&&x.len&&x.rec.length===8&&!/interlude|skit|intro|outro|speaks/i.test(x.title));return [o.find(x=>x.rec!==s.rec&&x.rec.slice(0,6)===s.rec.slice(0,6)),o.find(x=>x.rec.slice(0,6)!==s.rec.slice(0,6))].map(x=>x&&x.title)}""",a)
        for k,x in enumerate(m):
            if not x:continue
            pg.fill('#g-q',x);pg.wait_for_timeout(80);j=pg.evaluate("t=>[...document.querySelectorAll('.g-opt')].findIndex(o=>[...o.childNodes][0].textContent.trim()===t)",x);pg.locator('.g-opt').nth(j).click();pg.wait_for_timeout(200);g=pg.evaluate("(e=>[e.querySelectorAll('.g-near').length,e.querySelector('.g-near')?.innerText||''])(document.querySelector('.g-guess'))");ok('a song from '+('the same month glows' if k==0 else 'another month does not glow'),g[0]==(k==0) and (k or 'same month' in g[1]),[x,g]);k or pg.screenshot(path=OUT+f'hint-{w}.png')
        ok('solo or feature took the place of BPM',pg.evaluate("[...document.querySelector('.g-guess').querySelectorAll('.g-clue small')].map(x=>x.textContent)")==['Era','Recorded','Length','Solo or feature','Producer','Studio','Engineer'])
        pg.reload();pg.wait_for_function('W.comp.connected');pg.wait_for_timeout(300);ok('hints are still there after a reload',pg.locator('.g-tip').count()==1)
        for _ in range(9):pg.evaluate("document.querySelector('.g-hint').click()")
        z=D()['guesses'];tips=[x for x in z if x[0]=='?'];ok('never the same hint twice, and the last guess is his',len(tips)==len(set(tips)) and (len(z)==7 or 'None left' in pg.inner_text('.g-hint')) and pg.locator('.g-ask').is_visible(),z);pg.fill('#g-q',pg.evaluate('a=>W.byId.get(a).title',a));pg.wait_for_timeout(80);j=pg.evaluate("t=>[...document.querySelectorAll('.g-opt')].findIndex(o=>[...o.childNodes][0].textContent.trim()===t)",pg.evaluate('a=>W.byId.get(a).title',a));pg.locator('.g-opt').nth(j).click();pg.wait_for_timeout(300);ok('the win counts the hints',f'You used {len(tips)} hint' in pg.inner_text('.g-end') and f'Got it in {len(z)+1}' in pg.inner_text('.g-end') and pg.evaluate('document.documentElement.scrollWidth<=innerWidth'),pg.inner_text('.g-end p'))
    F=pg.evaluate("W.all.length");ok('songs loaded',F>500,F)
def sessions(br): # a pretend Pro Tools zip: two tracks, past midnight, with things that are not takes
    import io,zipfile,struct,wave
    def wav(date,clock,secs=.8,hz=44100):
        b=io.BytesIO();w=wave.open(b,'wb');w.setparams((1,2,hz,0,'NONE',''));w.writeframes(os.urandom(int(hz*secs)*2));w.close();d=b.getvalue()
        if date:x=(b'\0'*320+date.encode().ljust(10,b'\0')+clock.encode()+b'\0'*264);d=d[:12]+b'bext'+struct.pack('<I',len(x))+x+d[12:]
        return d
    b=io.BytesIO();z=zipfile.ZipFile(b,'w',zipfile.ZIP_DEFLATED);A='S/Audio Files/'
    for n,date,clock in(('Mic_01','2018-07-1','23:58:00'),('Mic_02','2018-07-1','23:59:30'),('Mic.02_03','2018-07-1','00:04:00'),('Mic_10','2018-07-1','00:09:00'),('Mic.03_10','2018-07-1','00:08:00'),('Adlib_01','2018-07-1','23:59:00'),('Adlib_02','2018-07-1','00:05:00'),('Mic-VariFi_04','2018-07-1','23:58:30'),('Beat 150 BPM_01','2018-07-1','23:50:00')):z.writestr(A+n+'.wav',wav(date,clock))
    z.writestr('S/Bounced Files/mix_01.wav',wav('2018-07-1','22:00:00'));z.writestr('S/song.ptx',b'x'*3000000);z.writestr('__MACOSX/S/Audio Files/._Mic_01.wav',b'x'*30000);z.close();Z=b.getvalue()
    i=Z.index(b'Mic.02_03.wav')+13;Z=Z[:i+700]+b'\xff'*40+Z[i+740:] # the fourth take is damaged
    def serve(r):
        c=int(r.request.url.rsplit('/',1)[1]);iv=b'012345678901';d=iv+AESGCM(FK.encode()).encrypt(iv,Z[c<<20:(c+1)<<20],None);m=re.match(r'bytes=(\d+)-(\d+)',r.request.headers.get('range',''));h={**H}
        r.fulfill(status=206,body=d[int(m[1]):int(m[2])+1],headers=h) if m else r.fulfill(body=d,headers=h)
    pg=page(br);connect(pg);u=pg.evaluate("n=>{const f=W.comp.files.find(f=>f.name=='Old Me (ProTools).zip');f.size=f.raw[3]=n;return[f.id,f.song.id]}",len(Z));pg.context.route(f'https://egest.filen.*/**/{u[0]}/*',serve)
    pg.evaluate("window.said=[];W.player.onchange.add(t=>{if(said.at(-1)!==t.title+'|'+t.sub)said.push(t.title+'|'+t.sub)});addEventListener('unhandledrejection',e=>console.error('REJECT '+e.reason));location.hash='song-"+u[1]+"'");pg.wait_for_selector('.band [data-s]')
    ok('session has play and save',pg.locator('.v-zip button').all_inner_texts()==['Play session','Save'],pg.locator('.v-zip button').all_inner_texts());pg.evaluate("localStorage.setItem('x',1)");pg.click('.band [data-s]');pg.wait_for_function('said.length>=7',timeout=12000);pg.wait_for_function('au.paused&&au.ended',timeout=5000)
    q=pg.evaluate("W.player.queue().map(t=>t.take.file)");ok('every take in the order it was recorded',q==['Mic_01.wav','Adlib_01.wav','Mic_02.wav','Mic.02_03.wav','Adlib_02.wav','Mic.03_10.wav','Mic_10.wav'],q)
    s=pg.evaluate('said');ok('says which take and when',s[0]=='Old Me, take 1 of 7|July 2018, 11:58 PM' and s[-1]=='Old Me, take 7 of 7|July 2018, 12:09 AM',[s[0],s[-1]]);ok('goes past a broken take and stops at the end',not pg.evaluate("document.querySelector('.f-bar').classList.contains('f-bad')"))
    press(pg,'shuffle');pg.click('.v-zip [data-s]');pg.wait_for_function("said.at(-1).includes('take 2 of 7')",timeout=8000);ok('shuffle leaves a session in order',True);press(pg,'shuffle')
    pg.evaluate("location.hash='songs'");pg.click('#s-lists [data-l=session]');pg.wait_for_timeout(200);ok('play button on each session',pg.locator('#s-list .s-go').count()>=3);pg.locator('#s-list .s-go').last.click();pg.wait_for_function("/Couldn.t open it/.test(document.querySelector('#s-list').innerText)",timeout=9000);ok('a zip that will not open says so',True)
    beats(pg);row(pg,'beat');playing(pg);pg.wait_for_timeout(300);ok('a normal song plays after a session',now(pg).startswith('beat'),now(pg))
def buys(br):
    T="""
## Open <b>one</b>
goal: $5,000
raised: $1,250
ends: 2999-02-14
by: Someone
link: https://example.com/a
Two lines
of words

## Bad link
link: javascript:alert(1)

## Old one
ends: 2020-01-01
link: https://example.com/b
"""
    for w,h in((1280,860),(390,844)):
        pg=page(br,w,h);pg.route('https://raw.githubusercontent.com/**',lambda r:r.fulfill(status=404,body=''));pg.evaluate("location.hash='buys'");pg.wait_for_selector('.b-none');ok(f'says there are none {w}','No group buys right now' in pg.inner_text('#page'));ok(f'in the menu, nothing sticks out {w}',pg.is_visible('nav a[href="#buys"]') and pg.evaluate('document.documentElement.scrollWidth<=innerWidth'));pg.screenshot(path=OUT+f'buys-none-{w}.png')
        pg=page(br,w,h);pg.route('https://raw.githubusercontent.com/**/buys.js',lambda r:r.fulfill(body='window.BUYS = String.raw`'+T+'`;',headers={'access-control-allow-origin':'*'}));pg.evaluate("location.hash='buys'");pg.wait_for_selector('.b-off')
        ok(f'current and finished are split {w}',pg.locator('.buys').first.locator('h3').all_inner_texts()==['Open <b>one</b>','Bad link'] and pg.locator('.b-off h3').all_inner_texts()==['Old one']);ok(f'only real links, none on finished {w}',pg.locator('.buy .btn').count()==1 and pg.get_attribute('.buy .btn','href')=='https://example.com/a');ok(f'bar is a quarter full {w}',pg.get_attribute('.b-bar','style')=='--w:0.25');pg.screenshot(path=OUT+f'buys-{w}.png')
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
        for n in sys.argv[1:] or ['order','seek','load','save','local','double','pages','look','feel','games','gamesphone','lengths','covers','stream','streamwav','sessions','buys','folders','names','hints','speed']:
            t=time.time()
            try:globals()[n](br)
            except Exception as e:ok(n+' stopped early',False,str(e)[:300])
            print(f'-- {n} {time.time()-t:.0f}s')
        br.close()
    sys.exit(bad>0)
