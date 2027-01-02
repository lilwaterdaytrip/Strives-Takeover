import http.server,threading,json,base64,hashlib,os,wave,io,sys,uuid
import os,tempfile;OUT=os.environ.get('WRLD_OUT',tempfile.gettempdir()).rstrip('/')+'/';CH=os.environ.get('WRLD_CHROME') # WRLD_CHROME=chrome uses the installed Chrome
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from playwright.sync_api import sync_playwright
from PIL import Image
class Q(http.server.SimpleHTTPRequestHandler):
    def __init__(s,*a,**k): super().__init__(*a,directory=__import__('os').path.dirname(__import__('os').path.dirname(__import__('os').path.abspath(__file__))),**k)
    def log_message(s,*a): pass
http.server.ThreadingHTTPServer.request_queue_size=64 # the default of 5 drops connections when several tests run at once
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),Q);threading.Thread(target=srv.serve_forever,daemon=True).start();U=f'http://127.0.0.1:{srv.server_port}/'
KEY='abcdefghijklmnopqrstuvwxyz012345';L=str(uuid.uuid4());k=hashlib.pbkdf2_hmac('sha512',KEY.encode(),KEY.encode(),1,32)
def enc(o):
    iv=base64.b64encode(os.urandom(9)).decode();return '002'+iv+base64.b64encode(AESGCM(k).encrypt(iv.encode(),json.dumps(o).encode(),None)).decode()
ids={};folders=[]
def d(p):
    if p in ids:return ids[p]
    u=str(uuid.uuid4());ids[p]=u;par=d(p.rsplit('/',1)[0]) if '/' in p else 'base';folders.append(dict(uuid=u,name=enc({'name':p.split('/')[-1]}),parent=par));return u
files=[];FK='0123456789abcdef0123456789abcdef'
def f(p,n,size=8_000_000):files.append(dict(uuid=str(uuid.uuid4()),metadata=enc({'name':n,'size':size,'key':FK,'mime':''}),parent=d('Root/'+p),chunks=3,region='de-1',bucket='b',version=2))
C='1. Compilation/';Un=C+'2. Unreleased Discography/'
ER=['8. Goodbye & Good Riddance (Sessions)','9. WRLD ON DRUGS (Sessions)','10. Death Race For Love (Sessions)','11. Outsiders (Sessions)','12. Posthumous','3. affliction (Sessions)']
f(C+'1. Released Discography/7. Goodbye & Good Riddance','03 Lucid Dreams.mp3');f(C+'1. Released Discography/24. Singles & Features','734.mp3')
f(Un+ER[0],'Lucid Dreams (v2).mp3');f(Un+ER[0],"Lean Wit' Me (v1).mp3");f(Un+ER[2],'Floating (v1.1).mp3');f(Un+ER[2],'Floating (v1.2).mp3')
f(C+'3. Misc. Discography/5. Legends Never Die (Extended Outro Version)','Lucid Dreams (Extended Outro).mp3');f(C+'3. Misc. Discography/5. Legends Never Die (Extended Outro Version)','Only An Edit (Extended Outro).mp3');f(Un+ER[2],'Floating [Extended].mp3');f(Un+ER[2],'Floating Extended.mp3');f(Un+ER[2],'Floating - Extended Version.mp3');f(Un+ER[2],'Floating (Ext.).mp3');f(C+'1. Released Discography/17. Fighting Demons (Extended Edition)','Cigarettes (Extended).mp3');f(C+'1. Released Discography/17. Fighting Demons (Extended Edition)','Cigarettes.mp3')
f(Un+ER[3],'Old Me (feat. Juice WRLD).mp3');f(Un+ER[4],'Ha-Ha (v2).mp3');f(Un+ER[1],'Ha Ha (v1).mp3');f('2. Original Files/8. WRLD ON DRUGS (Sessions)','juice wrld - haha 7.9.18.mp3');f(Un+ER[0],'Clouted (with 9DSVN).mp3')
for n in('Night Shift (ProTools)','Old Me (ProTools)'):f('3. Studio Sessions/7. Goodbye & Good Riddance (Sessions)',n+'.zip',900_000_000)
for n in('(v1)','(v2)','(Live)'):f(Un+ER[1],f'Stage Song {n}.mp3')
f(Un+ER[2],"Servin' (v1.2).mp3");f(Un+ER[2],"Servin' (v1.3).mp3");f(Un+ER[0],'Night Shift (v1).mp3')
for v in('(feat. Juice WRLD) [v1.3]','(feat. Juice WRLD) [v1.4]','(feat. Juice WRLD) [v1.5]','(feat. Juice WRLD) [v1.6]','(feat. Juice WRLD) [v1.7]','(v1)','(v1.1)','(v1.2)'):f(Un+ER[2],f'MoshPit {v}.mp3')
f('2. Original Files/9. Death Race For Love (Sessions)','Juice Wrld - floating v1.2 (chalice).wav',46_000_000);f('2. Original Files/7. Goodbye & Good Riddance (Sessions)','juice wrld - lean with it v1.0.mp3');f('2. Original Files/7. Goodbye & Good Riddance (Sessions)','juice wrld - dont talk v1.0.mp3')
f('3. Studio Sessions/9. Death Race For Love (Sessions)','Floating (ProTools).zip',1_400_000_000);f('4. Instrumentals/3. Official Beat Stems/Lucid Dreams + Floating (Melody Stems)','kick.wav')
if os.environ.get('WRLD_FACTS'): # one file for each real path in facts.js
    for l in open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','facts.js'),encoding='utf-8').read().split('`')[1].split('\n'):
        q,n=l.split('|')[0].rsplit('/',1);f(C+q,('Miracle (v1).mp3' if n=='Miracle.mp3' else n).replace('?','_').replace(':','_'),11_960_000) # one renamed since facts.js was made
for i in range(5 if os.environ.get('WRLD_FACTS') else 60 if os.environ.get('WRLD_SMALL') else 1100):
    for v in range(1+i%3):f(Un+ER[i%6],f'Sample Song {i} (with Guest {i%9}) [v{v+1}].mp3')
for i in range(5500):f('4. Instrumentals/1. Official Instrumentals/Z. RANDOMS',f'beat {i}.wav')
b=io.BytesIO();w=wave.open(b,'wb');w.setparams((1,2,8000,0,'NONE',''));w.writeframes(b'\0\0'*8000*20);w.close();W=b.getvalue();cs=len(W)//3+1;P=[W[i*cs:(i+1)*cs] for i in range(3)]
H={'access-control-allow-origin':'*','access-control-allow-headers':'*'}
def gate(r):
    u=r.request.url
    if r.request.method=='OPTIONS':return r.fulfill(status=204,headers=H)
    q=r.request.post_data_json
    if q['uuid']!=L:return r.fulfill(json={'status':False,'code':'not_found'},headers=H)
    r.fulfill(json={'status':True,'data':{'parent':ids['Root'],'hasPassword':False} if 'info' in u else {'folders':folders,'files':files}},headers=H)
def egest(r):
    i=int(r.request.url.rsplit('/',1)[1])
    if i>=len(P):return r.fulfill(status=404,headers=H)
    iv=b'012345678901';r.fulfill(body=iv+AESGCM(FK.encode()).encrypt(iv,P[i],None),headers=H)
LINK=f'https://app.filen.io/#/f/{L}%23{KEY}'
def nolink(cx): # the site starts without a folder; join() hands it the fake one, and reloads keep it
    cx.link='';cx.route('**/link.js',lambda r:r.fulfill(body='window.FILEN='+json.dumps(cx.link),content_type='text/javascript'))
def join(pg):pg.context.link=LINK;pg.evaluate("l=>{window.FILEN=l;W.comp.start();location.hash='songs'}",LINK)
if __name__=='__main__':
  with sync_playwright() as p:
    br=p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'],channel=CH)
    for w,h in((1280,860),(390,844)):
        cx=br.new_context(viewport={'width':w,'height':h});cx.route('https://gateway.filen.io/**',gate);cx.route('https://egest.filen.*/**',egest);nolink(cx);cx.add_init_script("window.API??=''");pg=cx.new_page()
        pg.on('console',lambda m:m.type=='error' and print('ERR',m.text[:200]));pg.on('pageerror',lambda e:print('PE',e))
        pg.goto(U+'#people');join(pg);pg.wait_for_function('W.comp.connected',timeout=20000);pg.wait_for_timeout(300)
        print(w,pg.evaluate("[location.hash,W.all.length,W.line.length,W.comp.files.length]"))
        print({n:pg.evaluate("n=>{const s=W.all.find(s=>s.short==n);return s&&[s.status,s.era,s.files.map(f=>f.kind+':'+f.name+'|'+(f.ver||''))]}",n) for n in('Lucid Dreams',"Lean Wit' Me",'Floating','734','Sample Song 5')})
        for r in('home','songs','song-floating','era-death-race','people','files'):
            pg.evaluate("r=>location.hash=r",r);pg.wait_for_timeout(350);print(w,r,pg.evaluate("[document.documentElement.scrollWidth-innerWidth,document.querySelectorAll('*').length]"));pg.screenshot(path=OUT+f'q-{r}-{w}.png')
        print('load',pg.evaluate("async()=>{const f=W.comp.files.find(f=>/floating.*wav/.test(f.name));const b=await W.comp.load(f);return [b.size,b.type,new TextDecoder().decode((await b.slice(0,4).arrayBuffer()))]}"),len(W))
        c=cx.new_cdp_session(pg);c.send('Emulation.setCPUThrottlingRate',{'rate':4})
        for r in('home','songs','era-death-race'):print(r,'ms@4x',pg.evaluate("r=>{location.hash=r;const t=performance.now();W.route();document.body.offsetHeight;return Math.round(performance.now()-t)}",r))
        pg.evaluate("location.hash='home'");pg.evaluate("window.LT=[];new PerformanceObserver(x=>LT.push(...x.getEntries().map(e=>Math.round(e.duration)))).observe({type:'longtask',buffered:true})")
        pg.reload();pg.wait_for_function('W.comp.connected');print('reopen ms@4x',round(pg.evaluate('performance.now()')))
    br.close()
  R=('home','songs','song-floating','people');c=Image.new('RGB',(2570+4*400,1730))
  for i,r in enumerate(R):c.paste(Image.open(OUT+f'q-{r}-1280.png'),((i%2)*1285,(i//2)*865));c.paste(Image.open(OUT+f'q-{r}-390.png'),(2575+i*400,0))
  c.resize((c.width//2,c.height//2)).save(OUT+'Q.png')
