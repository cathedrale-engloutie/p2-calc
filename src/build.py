"""Build p2calc_v1.0.html from ui.html (template) + p2core.js + survey.js + wire.js + charts.js + io.js; samples and the error study are copied from an existing HTML file.
Usage: python3 src/build.py p2calc_v1.0.html out.html"""
import sys, os
D=os.path.dirname(os.path.abspath(__file__)); prev=sys.argv[1]; out=sys.argv[2]
rd=lambda f: open(f if os.path.isabs(f) else os.path.join(D,f),encoding='utf-8').read()
def line(h,key):
    i=h.index(key)+len(key); j=h.index('\n',i); return h[i:j].rstrip().rstrip(';')
h=open(prev,encoding='utf-8').read()
u=rd('ui.html')
for k,v in {'/*CORE*/':rd('p2core.js').strip(),'/*SURVEY*/':rd('survey.js').strip(),'/*WIRE*/':rd('wire.js').strip(),'/*CHARTS*/':rd('charts.js').strip(),'/*IO*/':rd('io.js').strip(),'/*SAMPLES*/':line(h,'const SAMPLES = '),'/*SERR*/':line(h,'const SERR = ')}.items():
    assert u.count(k)==1,(k,u.count(k)); u=u.replace(k,v)
open(out,'w',encoding='utf-8').write(u); print(out,len(u))
