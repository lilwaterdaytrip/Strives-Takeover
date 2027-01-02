# Writes ../facts.js: recording facts for each file in the comp, from the public API of juicewrldapi.com. Lyrics are not kept.
# Run again to pick up new songs: python tests/facts.py   (or give it a saved JSON list instead of downloading)
import json,re,sys,time,urllib.request,pathlib
def fetch():
    out=[]
    for c in('released','unreleased'):
        u=f'https://juicewrldapi.com/juicewrld/songs/?category={c}&page_size=200'
        while u:
            r=json.load(urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'Mozilla/5.0 (facts import)'}),timeout=40));out+=r['results'];u=(r['next'] or '').replace('http://','https://');time.sleep(.3)
    return out
MON={m:f'{i:02}' for i,m in enumerate('January February March April May June July August September October November December'.split(),1)}
def mine(t): # the lines about Juice's own recording, when guests are listed separately
    parts=[];head=''
    for l in re.split(r'[\r\n]+',t or ''):
        l=l.strip()
        if not l:continue
        if re.search(r"(Vocals|Recorded|Exported|Verse|Chorus|Outro|Intro|Hook|Bridge|Mix\w*)$",l) and ',' not in l[-12:] and not l.endswith('.'):head=l
        else:parts.append((head,l.rstrip('.')))
    parts=[p for p in parts if 'Export' not in p[0]];j=[l for h,l in parts if 'Juice' in h];return j or [l for h,l in parts if "'s" not in h] or []
def date(t):
    for l in mine(t):
        y=re.search(r'\b(20\d\d)\b',l)
        if not y:continue
        m=re.search(r'('+'|'.join(MON)+r')\s+(\d{1,2})?',l);return y[1]+(MON[m[1]]+(f'{int(m[2]):02}' if m[2] else '') if m else '')
    return ''
def studio(t):
    o=[]
    for l in mine(t):
        p=[x.strip() for x in l.split(',')]
        if '[?]' in p[0] or not p[0] or p[0].lower() in('unknown','n/a','-'):continue
        n=re.sub(r' Recording Studio$','',p[0])
        if re.match(r'(Rented |Penthouse|Home$|Residential)',n) and len(p)>1 and '[?]' not in p[1]:n={'Home':'Home studio','Rented Home':'Rented home'}.get(n,n)+', '+p[1]
        if n not in o:o.append(n)
    return ';'.join(o[:3])
def names(t):return ';'.join(dict.fromkeys(x.strip() for x in re.split(r',\s*|\s+&\s+|[\r\n]+',t or '') if x.strip() and x.strip().lower() not in('unknown','n/a','-') and '[?]' not in x))
F=json.load(open(sys.argv[1])) if len(sys.argv)>1 else fetch();L=[];S=lambda v:str(v or '').replace('|','/').replace('`',"'").replace('\\','/').replace('${','$ {').strip()
blank=lambda v:'' if S(v).lower() in('unknown','n/a','-') else S(v)
for x in F:
    m=re.match(r'(?:(\d+):)?(\d+):(\d\d)$',(x['length'] or '').strip());n=int(m[1] or 0)*3600+int(m[2])*60+int(m[3]) if m else ''
    b=re.match(r'\d+',str(x['bpm'] or ''));L.append('|'.join(map(S,[re.sub(r'^Compilation/','',x['path']),date(x['record_dates']),n,re.sub(r'[\r\n]+',', ',blank(x['producers'])),b[0] if b else '',studio(x['recording_locations']),names(x['engineers'])])))
p=pathlib.Path(__file__).resolve().parent.parent/'facts.js'
p.write_text('// Recording facts per comp file, from the public API of juicewrldapi.com, January 2027. Made by tests/facts.py.\n// path|recorded|seconds|producers|bpm|studios|engineers\nwindow.FACTS = `'+'\n'.join(L)+'`;\n',encoding='utf-8',newline='\n')
c=[l.split('|') for l in L];print(len(c),'songs',p.stat().st_size//1000,'KB',{k:sum(bool(r[i]) for r in c) for i,k in enumerate('path rec len prod bpm studio eng'.split())},'full dates',sum(len(r[1])==8 for r in c),'every fact',sum(len(r[1])==8 and all(r) for r in c))
