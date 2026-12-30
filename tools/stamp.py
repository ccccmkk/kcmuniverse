"""css, js 주소 뒤에 내용 해시를 붙인다. 폰에 저장된 옛 파일이 새 화면과 섞이지 않게 한다
css, js, img/share.png를 고쳤으면 올리기 전에 실행: python3 tools/stamp.py"""
import re,os,hashlib
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..'))
h=lambda p:hashlib.md5(open(p,'rb').read()).hexdigest()[:8]
def stamp(f,pat,base=''):
    s=open(f,encoding='utf8').read(); n=re.sub(pat,lambda m:f'{m[1]}?v={h(os.path.normpath(base+m[1]))}',s)
    if n!=s: open(f,'w',encoding='utf8').write(n)
stamp('css/style.css',r'(\.\./(?:img/share\.png|fonts/[\w-]+\.woff2))(?:\?v=\w+)?','css/')
stamp('index.html',r'(?<=")((?:css|js)/[\w.-]+\.(?:css|js))(?:\?v=\w+)?')
