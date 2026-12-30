{
const $=id=>document.getElementById(id);
const esc=s=>s.replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const calm=matchMedia('(prefers-reduced-motion: reduce)');

// 게임을 추가하려면 여기에 한 줄 넣고 img/이름.png(64x64)를 두면 된다. 다섯째 칸은 주소가 이름과 다를 때만 쓴다
const GAMES=[
  ['gecko','크레 키우기','3D 육성','진짜 크레스티드 게코를 그대로 옮겼다. 이름을 짓고 밥을 주고, 벽 타고 사냥하는 걸 구경한다'],
  ['planet','작은 행성','3D 오픈월드','걷고 기어오르고 날고, 아무거나 붙여 탈것을 만든다. 여섯 명까지 같은 행성에서 만난다'],
  ['rein','REIN SLOTS','슬롯 RPG','캐릭터를 골라 릴을 돌리고, 딴 코인으로 몬스터를 잡으며 끝없는 층을 오른다'],
  ['rogd','던전 오디세이','로그라이크','횃불 켜진 30층 던전을 내려가 보스 셋을 잡는다'],
  ['clicker','쿠키 클리커','방치형','쿠키를 굽고 남의 쿠키도 훔친다'],
  ['tycoon','프로 요리 타이쿤','경영','불맛을 맞추며 분식집을 고급 식당으로 키운다'],
  ['kkodle','꼬들','단어 퍼즐','여섯 자모로 된 오늘의 단어를 여섯 번 안에 맞힌다'],
  ['charts','SIGNALLAB','도구','주식 차트와 지표를 그려 본다'],
];
$('planets').innerHTML=GAMES.map(([id,name,kind,desc,url])=>`<li><a href="${url||`https://ccccmkk.github.io/${id}/`}"><img src="img/${id}.png" width="128" height="128" alt=""><i class="live" data-g="${id}" hidden></i><b>${name}</b><small>${kind}</small><span>${desc}</span><time class="ver" data-g="${id}"></time></a></li>`).join('');

// 지금 접속 중인 사람 수. 서버가 답하지 않으면 아무것도 띄우지 않는다
LIVE.watch(n=>{
  let sum=0; for(const e of document.querySelectorAll('.live')){ const c=+n[e.dataset.g]||0; sum+=c; e.hidden=!c; e.textContent=`${c}명 접속 중`; }
  $('live-all').textContent=sum?`지금 ${sum}명이 놀고 있어`:'지금은 아무도 없어. 첫 번째가 되어 보자'; $('live-all').hidden=false;
});

// 공용 지갑: 게임에서 깬 도전과제와 유니코인. 다른 탭에서 벌어도 바로 바뀐다
function wallet(){
  const d=Object.entries(UNI.state.done).sort((a,b)=>b[1].t-a[1].t);
  $('uni-n').textContent=UNI.balance.toLocaleString();
  $('uni-t').textContent=d.length?`도전과제 ${d.length}개 달성`:'게임에서 도전과제를 깨면 여기에 모여. 어느 게임에서든 벌 수 있어';
  $('uni-log').innerHTML=d.slice(0,8).map(([k,v])=>`<li class="px"><span>${esc((GAMES.find(g=>g[0]===k.split(':')[0])||[0,'기타'])[1])}</span><b>${esc(String(v.n))}</b><em>+${+v.c||0}</em></li>`).join('');
}
wallet(); addEventListener('storage',()=>setTimeout(wallet)); addEventListener('pageshow',wallet); document.addEventListener('visibilitychange',wallet);

// 별하늘: 1/4 해상도에 세 겹을 그리고 스크롤 속도를 달리한다(패럴랙스)
const sky=$('sky'),g=sky.getContext('2d');
let W,H,stars=[],queued=false;
function resize(){
  const h=Math.ceil(innerHeight/4),w=Math.ceil(innerWidth/4);
  if(w===W&&Math.abs(h-H)<30) return; // 주소창이 접힐 때마다 다시 뿌리지 않는다
  W=w;H=h;sky.width=W;sky.height=H;
  stars=Array.from({length:Math.round(W*H/330)},(_,i)=>({x:Math.random()*W|0,y:Math.random()*H,d:[.06,.14,.3][i%3],c:['#2f1d66','#43328a','#7a68b8'][i%3],p:Math.random()*6}));
  drawSky();
}
function drawSky(){
  queued=false; g.fillStyle='#0d0822'; g.fillRect(0,0,W,H);
  const t=performance.now()/600;
  for(const s of stars){
    if(!calm.matches&&s.d===.3&&Math.sin(t+s.p)>.75) continue;
    g.fillStyle=s.c; g.fillRect(s.x,(((s.y-scrollY/4*s.d)%H+H)%H)|0,1,1);
  }
}
const askSky=()=>{ if(!queued){ queued=true; requestAnimationFrame(drawSky); } };
addEventListener('resize',resize); addEventListener('scroll',askSky,{passive:true}); resize();
if(!calm.matches) setInterval(()=>{ if(!document.hidden) askSky(); },400);

// 도감
const PAGE=24;
let cat='',shown=PAGE;
const picked=new Set();
const nameOf=u=>u.startsWith('https://x.com/')?'X @'+u.split('/')[3]:u.includes('steampowered')?'Slotbound 스팀':u.includes('whopdwho')?'@whopdwho':u.includes('ai.forge.kr')?'@ai.forge.kr':u.includes('pebbles_dev')?'@pebbles_dev':u.includes('motionbykrit')?'@motionbykrit':'@zun_it_';
const found=()=>{ const q=$('q').value.trim().toLowerCase().replace(/\s+/g,'');
  return TECHS.map((t,i)=>[t,i]).filter(([t])=>(!cat||t[0]===cat)&&(!q||(t[0]+t[1]+t[2]+t[3]).toLowerCase().replace(/\s+/g,'').includes(q)||(q==='최적화'&&t[0]==='성능'))); };
function cats(){
  $('cats').innerHTML=['',...CATS].map(c=>`<button class="chip px" data-c="${c}" aria-pressed="${c===cat}">${c||'전체'} ${c?TECHS.filter(t=>t[0]===c).length:TECHS.length}</button>`).join('');
}
function list(){
  const f=found();
  $('count').textContent=f.length?`${f.length}개. 마음에 드는 걸 여러 개 누르면 프롬프트로 묶어 줘`:'찾는 기법이 없어. 다른 말로 찾아봐';
  $('list').innerHTML=f.slice(0,shown).map(([t,i])=>`<div class="tech px${picked.has(i)?' on':''}"><button data-i="${i}" aria-pressed="${picked.has(i)}"><b>${esc(t[1])}${t[2]&&t[2]!==t[1]?`<em>${esc(t[2])}</em>`:''}</b><span>${esc(t[3])}</span></button><div class="src">${t[4].map((u,k)=>`<a href="${u}" target="_blank" rel="noopener" aria-label="${esc(t[1])} 출처 ${nameOf(u)}">${u.includes('steam')?'스팀':u.startsWith('https://x.com/')?'X 글':'릴스'}${t[4].length>1?k+1:''}</a>`).join('')}</div></div>`).join('');
  $('more').hidden=f.length<=shown;
}
function bar(){ $('bar').hidden=!picked.size; $('picked').textContent=`${picked.size}개 골랐어`; $('copy').textContent='프롬프트 복사'; }
$('cats').onclick=e=>{ const b=e.target.closest('button'); if(!b) return; cat=b.dataset.c; shown=PAGE; cats(); list(); };
$('q').oninput=()=>{ shown=PAGE; list(); };
$('more').onclick=()=>{ shown+=PAGE*2; list(); };
$('list').onclick=e=>{
  const b=e.target.closest('button'); if(!b) return;
  const i=+b.dataset.i,on=!picked.has(i); on?picked.add(i):picked.delete(i);
  b.setAttribute('aria-pressed',on); b.parentElement.classList.toggle('on',on); bar();
};
$('clear').onclick=()=>{ picked.clear(); list(); bar(); };
$('copy').onclick=async()=>{
  const lines=[...picked].map(i=>TECHS[i]).map(t=>`- ${t[1]}${t[2]&&t[2]!==t[1]?` (${t[2]})`:''}: ${t[3]}`);
  const text=`지금 게임은 그대로 두고 아래 기법만 넣어 줘. 하나씩 켜고 끌 수 있게 만들고, 세기는 숫자로 조절할 수 있게 해 줘.\n${lines.join('\n')}`;
  try{ await navigator.clipboard.writeText(text); $('copy').textContent='복사했어'; }
  catch(e){
    const a=document.createElement('textarea'); a.value=text; document.body.append(a); a.select();
    $('copy').textContent=document.execCommand('copy')?'복사했어':'복사가 막혔어'; a.remove();
  }
};
cats(); list();
$('videos').innerHTML=VIDEOS.map(([n,u])=>`<li><a class="px" href="${u}" target="_blank" rel="noopener">${esc(n)}</a></li>`).join('');
$('credit').textContent=`기법 출처: 인스타그램 @zun_it_, @ai.forge.kr, @motionbykrit, @pebbles_dev, @whopdwho, X의 @gognaa, @Gsimone, @_papeRabbit, @ToastDevv 등, 그리고 스팀 게임 Slotbound. 설명은 새로 풀어 썼어. 링크가 없는 성능 기법 ${TECHS.filter(t=>!t[4].length).length}개는 널리 쓰이는 기본기를 따로 보탠 거야.`;
}
