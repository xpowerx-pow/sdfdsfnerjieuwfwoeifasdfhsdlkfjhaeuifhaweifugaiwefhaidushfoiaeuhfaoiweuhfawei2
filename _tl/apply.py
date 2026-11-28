import json,glob,re,sys
src=json.load(open('../_tl/src.json'))
tl={}
for line in open('../_tl/ko1.txt',encoding='utf-8').read().split('\n'):
  if not line.strip(): continue
  i,t=line.split('\t',1)
  tl[src[int(i)]]=t.replace('⏎','\n')
missing=[s for s in src if s not in tl]
print('missing',len(missing),missing[:5])
# sanity: escape codes preserved
for s,t in tl.items():
  for code in re.findall(r'\\[A-Za-z]+\[\d+\]|\\[.|^!G]',s):
    if code not in t: print('CODE LOST',repr(s),repr(t))
def T(s):
  return tl.get(s,s) if isinstance(s,str) else s
def fixlist(L):
  for c in L:
    p=c['parameters']
    if c['code'] in (401,405): p[0]=T(p[0])
    elif c['code']==102: p[0]=[T(x) for x in p[0]]
    elif c['code']==402: p[1]=T(p[1])
for f in glob.glob('data/Map0*.json'):
  d=json.load(open(f)); d['displayName']=T(d['displayName'])
  for e in d['events']:
    if e:
      for p in e['pages']: fixlist(p['list'])
  json.dump(d,open(f,'w'),ensure_ascii=False,separators=(',',':'))
d=json.load(open('data/CommonEvents.json'))
for e in d:
  if e: fixlist(e['list'])
json.dump(d,open('data/CommonEvents.json','w'),ensure_ascii=False,separators=(',',':'))
d=json.load(open('data/Troops.json'))
for t in d:
  if t:
    for p in t['pages']: fixlist(p['list'])
json.dump(d,open('data/Troops.json','w'),ensure_ascii=False,separators=(',',':'))
def db(f,keys):
  d=json.load(open('data/'+f))
  for x in d:
    if x:
      for k in keys:
        if k in x: x[k]=T(x[k])
  json.dump(d,open('data/'+f,'w'),ensure_ascii=False,separators=(',',':'))
db('Actors.json',['name','nickname','profile'])
db('Classes.json',['name'])
db('Items.json',['name','description'])
db('Weapons.json',['name','description'])
db('Armors.json',['name','description'])
db('Skills.json',['name','description','message1','message2'])
db('States.json',['name','message1','message2','message3','message4'])
db('Enemies.json',['name'])
s=json.load(open('data/System.json'))
s['gameTitle']=T(s['gameTitle']); s['currencyUnit']=T(s['currencyUnit'])
for k in ['elements','skillTypes','weaponTypes','armorTypes','equipTypes']:
  s[k]=[T(x) for x in s[k]]
for k in ['basic','commands','params']:
  s['terms'][k]=[T(x) for x in s['terms'][k]]
s['terms']['messages']={k:T(v) for k,v in s['terms']['messages'].items()}
s['locale']='ko_KR'
json.dump(s,open('data/System.json','w'),ensure_ascii=False,separators=(',',':'))
