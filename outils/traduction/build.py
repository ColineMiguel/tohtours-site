import re,json,sys,os
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from bs4 import BeautifulSoup, Comment
from extract import segments
from simp import simplify
import trad1,trad2,trad3
T={}
for m in (trad1,trad2,trad3): T.update(m.T)
SITE=os.path.abspath(os.path.join(os.path.dirname(__file__),'..','..'))
PAGES=['index.html','excursions.html','organisation.html','receptif.html']
L={'en':0,'es':1}
missing={}
def restore(t,ph):
  return re.sub(r'\[\[(\d+)\]\]',lambda m:ph[int(m.group(1))],t)
ETAPE=re.compile(r'^Étape (\d+) : (.+)$')
def tr(s,lang):
  simp,ph=simplify(s)
  if simp in T: return restore(T[simp][L[lang]],ph)
  m=ETAPE.match(simp)
  if m:
    nom=m.group(2)
    nt=T[nom][L[lang]] if nom in T else nom
    if nom not in T: missing.setdefault(nom,set()).add(lang)
    return ('Stop %s: %s' if lang=='en' else 'Etapa %s: %s')%(m.group(1),nt)
  missing.setdefault(simp,set()).add(lang)
  return None
URLS={'index.html':'','excursions.html':'excursions.html','organisation.html':'organisation.html','receptif.html':'receptif.html'}
def url(lang,page):
  p='' if lang=='fr' else lang+'/'
  return 'https://tohtours.com/'+p+URLS[page]
def switcher(lang,page):
  """Menu déroulant de langue : bouton (drapeau + code) et liste (drapeau + nom)."""
  noms={'fr':('FR','Français','fr'),'en':('EN','English','gb'),'es':('ES','Español','mx')}
  pre='' if lang=='fr' else '../'
  items=[]
  for l in ('fr','en','es'):
    if l==lang: href=page
    elif lang=='fr': href=l+'/'+page
    elif l=='fr': href='../'+page
    else: href='../'+l+'/'+page
    cur=' aria-current="true"' if l==lang else ''
    items.append('<li><a href="%s" hreflang="%s" lang="%s"%s><img src="%sassets/img/drapeaux/%s.svg" alt="" width="20" height="20"><span>%s</span></a></li>'%(href,l,l,cur,pre,noms[l][2],noms[l][1]))
  lab={'fr':'Langue','en':'Language','es':'Idioma'}[lang]
  return ('<div class="langues">'
    '<button class="langues__bouton" type="button" aria-expanded="false" aria-controls="langues-liste" aria-label="%s%s">'
    '<img src="%sassets/img/drapeaux/%s.svg" alt="" width="20" height="20"><span>%s</span>'
    '<svg class="langues__chevron" aria-hidden="true"><use href="%sassets/img/icones.svg#chevron"/></svg></button>'
    '<ul class="langues__liste" id="langues-liste" aria-label="%s">%s</ul></div>')%(lab,(' : ' if lang=='fr' else ': ')+noms[lang][1],pre,noms[lang][2],noms[lang][0],pre,lab,''.join(items))
def hreflang(page):
  s=''.join('\n  <link rel="alternate" hreflang="%s" href="%s">'%(l,url(l,page)) for l in ('fr','en','es'))
  return s+'\n  <link rel="alternate" hreflang="x-default" href="%s">'%url('fr',page)
# Langue automatique : à la première visite, ouvre la version FR/EN/ES qui correspond
# à la langue de l'appareil (anglais pour les autres langues). Un choix fait dans le
# sélecteur est retenu (localStorage, voir main.js) et passe avant. Rien pour les robots
# d'indexation : chaque version reste indexée sous sa propre adresse (hreflang).
AUTO_LANGUE=('\n  <script>(function(){try{var c=document.documentElement.lang.slice(0,2),s=null;'
  'try{s=localStorage.getItem("tt-langue")}catch(e){}'
  'if(!s){if(/bot|crawl|spider|slurp|lighthouse|headless|preview/i.test(navigator.userAgent))return;'
  'var l=navigator.languages&&navigator.languages.length?navigator.languages:[navigator.language||""];'
  'for(var i=0;i<l.length&&!s;i++){var x=String(l[i]).slice(0,2).toLowerCase();if(x=="fr"||x=="en"||x=="es")s=x}'
  's=s||"en"}'
  'if(s!=c){var a=document.querySelector(\'link[rel="alternate"][hreflang="\'+s+\'"]\');'
  'if(a)location.replace(new URL(a.href).pathname+location.search+location.hash)}}catch(e){}})()</script>')
def common(html,lang,page):
  html=re.sub(r'\n\s*<link rel="alternate" hreflang[^>]*>','',html)
  html=re.sub(r'\n\s*<script>\(function\(\)\{try\{var c=document.documentElement.lang.*?</script>','',html)
  html=re.sub(r'\n\s*<div class="langues".*?</div>','',html,flags=re.S)
  html=re.sub(r'(<link[^>]*rel="manifest"[^>]*/?>)',lambda m:m.group(1)+hreflang(page)+AUTO_LANGUE,html,count=1)
  html=re.sub(r'(\s*</nav>)',lambda m:'\n        '+switcher(lang,page)+m.group(1),html,count=1)
  return html
def build(page,lang):
  src=open(os.path.join(SITE,page)).read()
  src=re.sub(r'\n\s*<link rel="alternate" hreflang[^>]*>','',src)
  src=re.sub(r'\n\s*<div class="langues".*?</div>','',src,flags=re.S)
  soup,chosen,attrs=segments(src)
  for el in chosen:
    k=el.decode_contents().strip()
    t=tr(k,lang)
    if t is None: continue
    lead=re.match(r'^\s*',el.decode_contents()).group(0); trail=re.search(r'\s*$',el.decode_contents()).group(0)
    el.clear()
    frag=BeautifulSoup(lead+t+trail,'html.parser')
    for c in list(frag.contents): el.append(c)
  for t_ in soup.find_all(True):
    for a in ('alt','aria-label','title','placeholder'):
      if t_.has_attr(a) and t_[a].strip():
        r=tr(t_[a],lang)
        if r is not None: t_[a]=r
    if t_.name=='meta' and (t_.get('name')=='description' or t_.get('property') in('og:description','og:title')):
      r=tr(t_['content'],lang)
      if r is not None: t_['content']=r
  html=str(soup)
  html=html.replace('<html lang="fr">','<html lang="%s">'%lang)
  html=html.replace('content="fr_FR"','content="%s"'%('en_US' if lang=='en' else 'es_MX'))
  # canonical / og:url
  html=html.replace('href="%s"'%url('fr',page),'href="%s"'%url(lang,page),1)
  html=html.replace('property="og:url" content="%s"'%url('fr',page),'property="og:url" content="%s"'%url(lang,page))
  html=html.replace('content="%s" property="og:url"'%url('fr',page),'content="%s" property="og:url"'%url(lang,page))
  # relative paths to parent
  html=re.sub(r'((?:href|src|srcset|content)=")(assets/|images/|site\.webmanifest)',r'\1../\2',html)
  html=re.sub(r'(srcset="[^"]*")',lambda m:re.sub(r'(,\s*)(assets/)',r'\1../\2',m.group(1)),html)
  html=re.sub(r"url\((['\"]?)(assets/)",r"url(\1../\2",html)
  html=html.replace('subject=Demande%20r%C3%A9ceptif','subject='+('Ground%20services%20request' if lang=='en' else 'Solicitud%20receptivo'))
  html=html.replace('badge.tourist.com/badge/106618.svg?variant=featured&amp;theme=light&amp;msg=discount&amp;lang=fr','badge.tourist.com/badge/106618.svg?variant=featured&amp;theme=light&amp;msg=discount&amp;lang='+lang)
  html=common(html,lang,page)
  os.makedirs(os.path.join(SITE,lang),exist_ok=True)
  open(os.path.join(SITE,lang,page),'w').write(html)
for lang in ('en','es'):
  for p in PAGES: build(p,lang)
# French pages: add hreflang + switcher (text-level, keep formatting)
for p in PAGES:
  f=os.path.join(SITE,p); h=open(f).read()
  n=common(h,'fr',p)
  if n!=h: open(f,'w').write(n)
for k,v in sorted(missing.items()): print(sorted(v),repr(k[:110]))
