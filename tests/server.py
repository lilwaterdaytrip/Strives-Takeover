# Checks the server by itself: python tests/server.py
import base64,subprocess,json,urllib.request,urllib.parse,os,sys,re,concurrent.futures as cf
H=os.path.dirname(os.path.abspath(__file__))
def start(*a):
    p=subprocess.Popen(['deno','run','--no-prompt','--allow-net=127.0.0.1','--allow-read='+os.path.dirname(H),os.path.join(H,'server.js'),'0',*a],stdout=subprocess.PIPE,stderr=subprocess.DEVNULL,text=True);l=p.stdout.readline();assert l.startswith('ready'),l;return p,'http://127.0.0.1:'+l.split()[1]
def call(u,path,body=None,key=None,ip='1.1.1.1',raw=None):
    r=urllib.request.Request(u+('/api/' if re.match('sync|song',path) else '/v1/')+path,data=raw if raw is not None else None if body is None else json.dumps(body).encode(),headers={'cf-connecting-ip':ip,**({'Authorization':'Bearer '+key} if key else {})})
    try:
        with urllib.request.urlopen(r,timeout=10) as x:return x.status,json.loads(x.read())
    except urllib.error.HTTPError as e:return e.code,json.loads(e.read() or b'{}')
def mails(u,to):
    with urllib.request.urlopen(u+'/mail') as x:return [re.search(r'\d{6}',m['text'])[0] for m in json.loads(x.read()) if m['to']==to.lower()]
def join(u,user,email,name=None,ip='1.1.1.1',**k): # a whole sign-up: ask, read the email, type the code
    s,a=call(u,'signup',{'username':user,'name':name or user,'email':email,**k},ip=ip)
    return call(u,'verify',{'ticket':a['ticket'],'code':mails(u,email)[-1]},ip=ip) if s==200 else (s,a)
def enter(u,email,ip='1.1.1.1'):
    s,a=call(u,'signin',{'email':email},ip=ip);return call(u,'verify',{'ticket':a['ticket'],'code':mails(u,email)[-1]},ip=ip) if s==200 else (s,a)
class Stay(urllib.request.HTTPRedirectHandler):
    def redirect_request(s,*a):return None
def google(u,ip='1.1.1.1',state=None,**who): # press the button, be someone at Google, come back: (ticket, code)
    a=call(u,'google',{},ip=ip)[1];st=state or urllib.parse.parse_qs(urllib.parse.urlparse(a['url']).query)['state'][0]
    try:urllib.request.build_opener(Stay).open(u+'/v1/google/back?'+urllib.parse.urlencode({'state':st,'code':base64.b64encode(json.dumps(who).encode()).decode()}))
    except urllib.error.HTTPError as e:assert e.code==302;return {'google':True,'ticket':a['ticket'],'code':e.headers['Location'].split('#google-')[1]}
if __name__=='__main__':
    bad=0
    def ok(n,c,x=''):
        global bad;bad+=not c;print('ok  ' if c else 'FAIL',n,'' if c else x)
    p,u=start();c=lambda *a,**k:call(u,*a,**k);q,v=start('old');w,z=start('nomail')
    try:
        s,a=c('signup',{'username':'@Test.One','name':' Тест 999 ','email':' One@Example.com ','color':'#8cc8ff'});ok('signing up emails a code and nothing else',s==200 and list(a)==['ticket'] and len(mails(u,'one@example.com'))==1,(s,a))
        code=mails(u,'one@example.com')[0];wrong=f'{(int(code)+1)%1000000:06}'
        ok('no account before the code is typed',c('check?u=test.one')[1]['free'] is True);ok('a wrong code is refused',c('verify',{'ticket':a['ticket'],'code':wrong})[0]==401);ok('the code needs the ticket it came with',c('verify',{'ticket':'x','code':code})[0]==410 and c('verify',{'code':code})[0]==410)
        s,m=c('verify',{'ticket':a['ticket'],'code':code[:3]+' '+code[3:]});K=m.get('key');ok('the code opens the account',s==200 and len(K)==64 and (m['username'],m['name'],m['color'],m['findable'],m['email'])==('test.one','Тест 999','#8cc8ff',True,'o•••@example.com'),(s,m))
        ok('a code works once',c('verify',{'ticket':a['ticket'],'code':code})[0]==410)
        t=c('signin',{'email':'one@example.com'})[1]['ticket'];k=mails(u,'one@example.com')[-1];x=f'{(int(k)+1)%1000000:06}';r=[c('verify',{'ticket':t,'code':x})[0] for _ in range(5)]+[c('verify',{'ticket':t,'code':k})[0]];ok('five wrong codes end it, even for the right one',r==[401]*5+[410],r)
        ok('usernames follow the rules',all(c('signup',{'username':n,'name':'A','email':'a@b.co'},ip='8.0.0.1')[0]==400 for n in('ab','a'*21,'a b','.abc','abc_','a..b','a_.b','a-b','<b>','héy',None,{'x':1})) and [c('check?u='+n)[1]['free'] for n in('abc','A.B_c9','@'+'a'*20)]==[True]*3)
        no=['admin','support','help','official','moderator','staff','root','api','999wrld','999.wrld','real_admin','official.juice','f.u_c.k','n1gg3r','shithead_fag','hitler88'];yes=['foodlog','stafford','scunthorpe','nigel','nightshift','raccoon','cocktail','grape','helpful','assassin','van.dyke','peacock','analog','juicewrldfan','robin','modest']
        r=[n for n in no if c('check?u='+n,ip='8.0.0.2')[1]['free']];ok('reserved, explicit and official-looking names are blocked',not r,r);r=[n for n in yes if not c('check?u='+n,ip='8.0.0.3')[1]['free']];ok('ordinary names are not',not r,r)
        ch=lambda b,key=K:c('me',b,key);ok('display names: any language, 30 at most, not blank or blocked',[ch({'name':n})[0] for n in('李','👨‍👩‍👧 fam','é'*30,'x'*31,'   ','\u200b','Official Support','',5)]==[200,200,200,400,400,400,400,400,400],[ch({'name':n}) for n in('李','Official Support')])
        ok('bad colors and emails are refused',c('signup',{'username':'okay','name':'A','email':'a@b.co','color':'red'})[0]==400 and all(c('signup',{'username':'okay','name':'A','email':e})[0]==400 for e in('','a','a@b','a b@c.co','a@b.co,c@d.co','a@b.co\nbcc:x@y.zz',None,['a@b.co'])))
        s,m=ch({'username':'New.One','name':'Me','color':'#d9b8ff','findable':False});ok('everything on the profile can be changed',(s,m['username'],m['name'],m['color'],m['findable'])==(200,'new.one','Me','#d9b8ff',False),m);ok('and the old username is free again',c('check?u=test.one')[1]['free'] and not c('check?u=new.one')[1]['free'])
        i=m['invite'];n=ch({'newInvite':True})[1]['invite'];ok('a new invite code replaces the old one',len(i)==8 and n!=i and c('signup',{'username':'pal','name':'P','email':'p@b.co','invite':i})[0]==400)
        s,f=join(u,'friend','friend@b.co',invite=n.lower(),ip='8.0.0.4');ok('a friend’s invite code is accepted',s==200 and f['color']=='#ff8a3d',(s,f));ok('a taken username is refused',c('signup',{'username':'FRIEND','name':'x','email':'x@b.co'},ip='8.0.0.5')[0]==409 and ch({'username':'friend'})[0]==409)
        s,b=enter(u,'ONE@example.com',ip='8.0.0.6');K2=b['key'];ok('a second device does not sign out the first',s==200 and K2!=K and c('me',None,K)[0]==200 and c('me',None,K2)[0]==200,(s,b))
        s,b=c('signin',{'email':'nobody@b.co'},ip='8.0.0.7');ok('an unknown email gets the same answer and no mail',s==200 and list(b)==['ticket'] and not mails(u,'nobody@b.co') and c('verify',{'ticket':b['ticket'],'code':'123456'})[0]==401,(s,b))
        s,b=join(u,'another','one@example.com',ip='8.0.0.8');ok('signing up twice with one email opens the same account',s==200 and b['username']=='new.one' and b['had'] is True and c('check?u=another')[1]['free'],(s,b))
        ok('an email that can’t be sent says so',c('signup',{'username':'failer','name':'x','email':'fail@b.co'},ip='8.0.0.9')[0]==502);ok('no email set up, no sign-in',call(z,'signin',{'email':'a@b.co'})[0]==503)
        t=c('email',{'email':'two@b.co'},K)[1]['ticket'];r=c('verify',{'ticket':t,'code':mails(u,'two@b.co')[-1]});ok('the email can be changed',r==(200,{'email':'t•••@b.co'}) and enter(u,'two@b.co',ip='8.0.1.1')[1]['username']=='new.one',r);t=c('email',{'email':'friend@b.co'},K)[1]['ticket'];ok('but not to somebody else’s',c('verify',{'ticket':t,'code':mails(u,'friend@b.co')[-1]})[0]==409)
        V=lambda b:c('verify',b);F=lambda b,user,ip='6.0.0.1':c('finish',{**b,'username':user,'name':user},ip=ip)
        g=google(u,sub='1',email='New@gmail.com');s,b=V(g);ok('Google: someone new picks a username first',s==200 and b=={'pick':True,'email':'n•••@gmail.com'} and F(g,'admin')[0]==400 and F(g,'friend')[0]==409,(s,b));s,b=F(g,'goog');ok('and then has an account',s==200 and b['username']=='goog' and c('me',None,b['key'])[0]==200 and F(g,'goog2')[0]==410,(s,b))
        s,b=V(google(u,sub='1',email='renamed@gmail.com'));ok('the same Google account comes back, even with a new email',s==200 and b['username']=='goog',(s,b));ok('an emailed code opens it too',enter(u,'new@gmail.com',ip='6.0.0.2')[1]['username']=='goog')
        join(u,'mailer','mailer@gmail.com',ip='6.0.0.3');join(u,'worker','w@firm.co',ip='6.0.0.3');ok('Google joins an account with the same Gmail',V(google(u,sub='2',email='mailer@gmail.com'))[1]['username']=='mailer');ok('but another Google account can’t take it',V(google(u,sub='3',email='mailer@gmail.com'))[0]==409)
        ok('other emails only when Google runs them',V(google(u,sub='4',email='w@firm.co',ip='6.0.0.4'))[0]==409 and V(google(u,sub='4',email='w@firm.co',hd='firm.co',ip='6.0.0.4'))[1]['username']=='worker')
        m,x=google(u,sub='1',email='new@gmail.com',ip='6.0.0.5'),google(u,sub='9',email='evil@gmail.com',ip='6.0.0.5');ok('the code and the ticket only work together',all(V({**m,**y})[0]==410 for y in({'ticket':x['ticket']},{'code':x['code']},{'code':''},{'ticket':''})) and c('verify',{'ticket':m['ticket'],'code':m['code']})[0]==410)
        ok('strange answers from Google are refused',[google(u,ip='6.0.0.6',**{'sub':'5','email':'z@gmail.com',**k})['code'] for k in({'email_verified':False},{'aud':'other'},{'iss':'https://evil.co'},{'exp':1},{'email':'x'},{'state':'nope'})]==['bad']*5+['late']);ok('the site knows what is switched on',c('ways')[1]=={'email':True,'google':True} and call(z,'ways')[1]=={'email':False,'google':False} and call(z,'google',{})[0]==503)
        ok('no key, no account',c('me')[0]==401 and c('me',None,'nope')[0]==401 and c('me',{'name':'x'})[0]==401 and c('delete',{})[0]==401 and c('email',{'email':'a@b.co'})[0]==401)
        s,_=c('sync',{'listens':[{'s':'lucid-dreams','t':40,'p':1},{'s':'734','t':9999999,'p':0}],'saves':[{'s':'734','on':True},{'s':'lucid-dreams','on':True}]},K);s,m=c('me',None,K2);T={t['song']:t for t in m['top']}
        ok('listening is saved to the account, on both devices',T['lucid-dreams']['seconds']==40 and T['lucid-dreams']['plays']==1,m);ok('impossible listening time is cut',m['seconds']<=90,m['seconds']);ok('hearts are saved, newest first',m['saved']==['lucid-dreams','734'],m['saved'])
        c('sync',{'saves':[{'s':'734','on':False}]},K2);ok('a heart comes off',c('me',None,K)[1]['saved']==['lucid-dreams'])
        c('sync',{'listens':[{'s':'lucid-dreams','t':40,'p':1}]},ip='2.2.2.2');ok('a guest counts as a play',c('song?id=lucid-dreams')[1]=={'plays':2})
        for i in range(8):c('sync',{'listens':[{'s':'734','p':50}]*3},ip='3.3.3.3')
        n=c('song?id=734')[1]['plays'];ok('plays from one place are limited',n<=240,n)
        J=[{'listens':'x'},{'listens':[None,5,{'s':"'; DROP TABLE users;--",'t':1,'p':1},{'s':'ok','t':'x','p':-5},{'s':'ok','t':-9,'p':float('nan')}]},{'saves':[1,None,{'s':'<x>','on':1}]},[],5]
        r=[c('sync',j,K)[0] for j in J]+[c('sync',raw=b'{{',key=K)[0]]+[c('me',None,K)[0],c('song?id=ok')[1],[t['song'] for t in c('me',None,K)[1]['top']]];ok('broken messages do no harm',all(x in(200,400) for x in r[:6]) and r[6:]==[200,{'plays':0},r[8]] and not{'ok','undefined'}&set(r[8]),r);ok('too much at once is refused',c('sync',raw=b'"'+b'a'*700000+b'"',key=K)[0]==413)
        with cf.ThreadPoolExecutor(8) as x:r=[g[0] for g in x.map(lambda i:join(u,'racer',f'r{i}@b.co',ip=f'9.9.9.{i}'),range(8))]
        ok('one username, eight people at once: one gets it',sorted(r)==[200]+[409]*7,r)
        ok('sign ups from one place are limited',[c('signup',{'username':f'many{i}','name':'x','email':f'm{i}@b.co'},ip='4.4.4.4')[0] for i in range(12)]==[200]*10+[429]*2);ok('so are sign-ins',[c('signin',{'email':f's{i}@b.co'},ip='5.5.5.5')[0] for i in range(12)]==[200]*10+[429]*2);ok('and emails to one person',[c('signin',{'email':'friend@b.co'},ip=f'5.5.6.{i}')[0] for i in range(7)][-3:]==[429]*3)
        ok('and username checks',[c('check?u=abc',ip='5.5.7.1')[0] for i in range(121)][-2:]==[200,429])
        c('signout',{'others':True},K);ok('signing out other devices keeps this one',c('me',None,K)[0]==200 and c('me',None,K2)[0]==401);c('signout',{},K);ok('sign out ends the key',c('me',None,K)[0]==401)
        d=enter(u,'two@b.co',ip='7.7.7.7')[1]['key'];ok('an account can be deleted',c('delete',{},d)[0]==200 and c('me',None,d)[0]==401 and c('check?u=new.one')[1]['free'])
        s,m=call(v,'me',None,'oldkey');t=call(v,'email',{'email':'old@b.co'},'oldkey')[1]['ticket'];call(v,'verify',{'ticket':t,'code':mails(v,'old@b.co')[-1]});ok('accounts from before emails keep working and can add one',s==200 and m['username']=='old.one' and m['color']=='#ff8a3d' and m['email'] is None and enter(v,'old@b.co')[1]['username']=='old.one',(s,m))
    finally:p.kill();q.kill();w.kill()
    sys.exit(bad>0)
