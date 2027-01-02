# Checks the server by itself: python tests/server.py
import subprocess,json,urllib.request,os,sys,concurrent.futures as cf
H=os.path.dirname(os.path.abspath(__file__))
def start():
    p=subprocess.Popen(['deno','run','--no-prompt','--allow-net=127.0.0.1',os.path.join(H,'server.js'),'0'],stdout=subprocess.PIPE,stderr=subprocess.DEVNULL,text=True);l=p.stdout.readline();assert l.startswith('ready'),l;return p,'http://127.0.0.1:'+l.split()[1]
def call(u,path,body=None,key=None,ip='1.1.1.1',raw=None):
    r=urllib.request.Request(u+'/api/'+path,data=raw if raw is not None else None if body is None else json.dumps(body).encode(),headers={'cf-connecting-ip':ip,**({'Authorization':'Bearer '+key} if key else {})})
    try:
        with urllib.request.urlopen(r,timeout=10) as x:return x.status,json.loads(x.read())
    except urllib.error.HTTPError as e:return e.code,json.loads(e.read() or b'{}')
if __name__=='__main__':
    bad=0
    def ok(n,c,x=''):
        global bad;bad+=not c;print('ok  ' if c else 'FAIL',n,'' if c else x)
    p,u=start();c=lambda *a,**k:call(u,*a,**k)
    try:
        s,a=c('signup',{'name':'Test.One'});ok('sign up gives a code and a key',s==200 and len(a['code'])==16 and len(a['key'])==64,(s,a));K=a['key']
        ok('a name is taken whatever its capitals',c('signup',{'name':'test.ONE'})[0]==409);ok('bad names are refused',all(c('signup',{'name':n})[0]==400 for n in('ab','a'*21,'<b>hi</b>','a b c','',None,{'x':1})))
        code=a['code'];s,b=c('signin',{'name':'TEST.one','code':'-'.join(code[i:i+4] for i in range(0,16,4)).lower()});ok('sign in works with dashes and small letters',s==200 and b['key']!=K,(s,b));K2=b['key']
        ok('a second device does not sign out the first',c('me',{},K)[0]==200 and c('me',{},K2)[0]==200);ok('a wrong code is refused',c('signin',{'name':'Test.One','code':'0'*16})[0]==401)
        ok('no key, no account',c('me',{})[0]==401 and c('me',{},'nope')[0]==401 and c('delete',{})[0]==401)
        s,_=c('sync',{'listens':[{'s':'lucid-dreams','t':40,'p':1},{'s':'734','t':9999999,'p':0}],'saves':[{'s':'734','on':True},{'s':'lucid-dreams','on':True}]},K);s,m=c('me',{},K2);T={t['song']:t for t in m['top']}
        ok('listening is saved to the account, on both devices',T['lucid-dreams']['seconds']==40 and T['lucid-dreams']['plays']==1,m);ok('impossible listening time is cut',m['seconds']<=75,m['seconds']);ok('hearts are saved, newest first',m['saved']==['lucid-dreams','734'],m['saved'])
        c('sync',{'saves':[{'s':'734','on':False}]},K2);ok('a heart comes off',c('me',{},K)[1]['saved']==['lucid-dreams'])
        c('sync',{'listens':[{'s':'lucid-dreams','t':40,'p':1}]},ip='2.2.2.2');ok('a guest counts as a play',c('song?id=lucid-dreams')[1]=={'plays':2})
        for i in range(8):c('sync',{'listens':[{'s':'734','p':50}]*3},ip='3.3.3.3')
        n=c('song?id=734')[1]['plays'];ok('plays from one place are limited',n<=240,n)
        J=[{'listens':'x'},{'listens':[None,5,{'s':"'; DROP TABLE users;--",'t':1,'p':1},{'s':'ok','t':'x','p':-5},{'s':'ok','t':-9,'p':float('nan')}]},{'saves':[1,None,{'s':'<x>','on':1}]},[],5]
        r=[c('sync',j,K)[0] for j in J]+[c('sync',raw=b'{{',key=K)[0]]+[c('me',{},K)[0],c('song?id=ok')[1],[t['song'] for t in c('me',{},K)[1]['top']]];ok('broken messages do no harm',all(x in(200,400) for x in r[:6]) and r[6:]==[200,{'plays':0},r[8]] and not{'ok','undefined'}&set(r[8]),r);ok('too much at once is refused',c('sync',raw=b'"'+b'a'*700000+b'"',key=K)[0]==413)
        with cf.ThreadPoolExecutor(8) as x:r=[q[0] for q in x.map(lambda i:c('signup',{'name':'Racer'},ip=f'9.9.9.{i}'),range(8))]
        ok('one name, eight people at once: one gets it',sorted(r)==[200]+[409]*7,r);ok('sign ups from one place are limited',[c('signup',{'name':f'many{i}'},ip='4.4.4.4')[0] for i in range(7)]==[200]*5+[429]*2)
        ok('guessing codes is limited',[c('signin',{'name':'Test.One','code':str(i)},ip='5.5.5.5')[0] for i in range(22)][-1]==429)
        s,n=c('code',{},K);ok('a new code signs out other devices and ends the old code',s==200 and c('me',{},K2)[0]==401 and c('me',{},K)[0]==200 and c('signin',{'name':'Test.One','code':code},ip='6.6.6.6')[0]==401 and c('signin',{'name':'Test.One','code':n['code']},ip='6.6.6.6')[0]==200)
        c('signout',{},K);ok('sign out ends the key',c('me',{},K)[0]==401);s,d=c('signin',{'name':'Test.One','code':n['code']},ip='7.7.7.7');ok('an account can be deleted',c('delete',{},d['key'])[0]==200 and c('me',{},d['key'])[0]==401 and c('signin',{'name':'Test.One','code':n['code']},ip='7.7.7.7')[0]==401)
    finally:p.kill()
    sys.exit(bad>0)
