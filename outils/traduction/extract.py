import json,sys
from bs4 import BeautifulSoup, NavigableString, Comment
CAND={'p','h1','h2','h3','li','dt','dd','figcaption','button','a','blockquote','title','text','small','span','summary','label','time','strong','em','div','h4'}
BLOCK={'p','h1','h2','h3','h4','li','dt','dd','figcaption','button','blockquote','div','ul','ol','dl','figure','section','header','footer','nav','main','details','summary','title','table','tr','td','article','aside','form','img','picture'}
def segments(html):
  soup=BeautifulSoup(html,'html.parser')
  chosen=[]
  def visit(el):
    for c in el.children:
      if getattr(c,'name',None) is None: continue
      if c.name in ('script','style'): continue
      txt=''.join(s for s in c.find_all(string=True) if not isinstance(s,Comment) and s.parent.name not in('script','style')).strip()
      if c.name in CAND and txt and not any(d.name in BLOCK for d in c.find_all(True)):
        chosen.append(c); continue
      # direct text in a block with block children -> warn
      for s in c.children:
        if isinstance(s,NavigableString) and not isinstance(s,Comment) and s.strip() and c.name not in('script','style'):
          if any(d.name in BLOCK for d in c.find_all(True)):
            print('WARN mixed',c.name,repr(s.strip()[:50]),file=sys.stderr)
      visit(c)
  visit(soup)
  attrs=[]
  for t in soup.find_all(True):
    for a in ('alt','aria-label','title','placeholder'):
      if t.has_attr(a) and t[a].strip(): attrs.append(t[a])
    if t.name=='meta' and t.get('name') in('description',) or (t.name=='meta' and t.get('property') in ('og:description','og:title')):
      attrs.append(t['content'])
  return soup,chosen,attrs
if __name__=='__main__':
  seen={}
  for f in sys.argv[1:]:
    soup,ch,at=segments(open(f).read())
    for c in ch:
      k=c.decode_contents().strip()
      seen.setdefault(k,f)
    for a in at: seen.setdefault(a,f)
  json.dump(list(seen.keys()),open('segs.json','w'),ensure_ascii=False,indent=0)
  print(len(seen), sum(len(k) for k in seen))
