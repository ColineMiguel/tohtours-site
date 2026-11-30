import re,json
KEEP=re.compile(r'^</?(strong|em|br|span( class="accent")?)\s*/?>$')
def simplify(s):
  ph=[]
  def rep(m):
    t=m.group(0)
    if KEEP.match(t): return t
    ph.append(t); return '[[%d]]'%(len(ph)-1)
  # collapse svg blocks
  s2=re.sub(r'<svg\b.*?</svg>',lambda m:(ph.append(m.group(0)) or '[[%d]]'%(len(ph)-1)),s,flags=re.S)
  s2=re.sub(r'<[^>]+>',rep,s2)
  s2=re.sub(r'\s+',' ',s2).strip()
  return s2,ph
if __name__=='__main__':
  segs=json.load(open('segs.json'))
  out=[simplify(s)[0] for s in segs]
  # dedupe
  u=[];[u.append(x) for x in out if x not in u]
  json.dump(u,open('simple.json','w'),ensure_ascii=False,indent=0)
  print(len(u),sum(map(len,u)))
