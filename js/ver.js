{
// 게임마다 버전과 마지막 업데이트 날짜. 게임을 올리면 저절로 바뀌니 손으로 고칠 게 없다
// 날짜: 게임 첫 화면의 Last-Modified(배포한 때). 버전: 파일 주소에 ?v=83처럼 번호를 쓰면 그 번호, 아니면 저장소에 올린 횟수
const HOUR=36e5,KEY='kcm-ver';
let memo={}; try{ memo=JSON.parse(localStorage.getItem(KEY))||{}; }catch(e){}
const day=t=>{ const d=new Date(t); return [d.getFullYear()%100,d.getMonth()+1,d.getDate()].map(n=>String(n).padStart(2,'0')).join('.'); };
const show=(el,m)=>{ if(!m||!m.t) return; el.dateTime=new Date(m.t).toISOString(); el.textContent=`${m.v?`v${m.v} · `:''}${day(m.t)} 갱신`; };
async function count(id){ // 한 쪽에 하나씩 달라고 하면 마지막 쪽 번호가 곧 올린 횟수다
  const r=await fetch(`https://api.github.com/repos/ccccmkk/${id}/commits?per_page=1`); if(!r.ok) throw 0;
  return +(/[?&]page=(\d+)>; rel="last"/.exec(r.headers.get('link')||'')||[0,1])[1];
}
async function look(el){
  const id=el.dataset.g,old=memo[id]; show(el,old);
  try{
    const r=await fetch(`/${id}/`,{cache:'no-cache'}); if(!r.ok) return;
    const t=Date.parse(r.headers.get('last-modified')); if(!t) return;
    let v=+(/\.(?:css|js)\?v=(\d{1,4})"/.exec(await r.text())||[])[1]||0,at=Date.now();
    if(!v){
      if(old&&old.t===t&&old.v) v=old.v;                    // 새로 올린 게 없으면 다시 묻지 않는다
      else if(old&&old.t===t&&at-old.at<HOUR) return;
      else try{ v=await count(id); }catch(e){}              // 막히면 날짜만 보여 준다
    }
    memo[id]={t,v,at}; show(el,memo[id]);
    try{ localStorage.setItem(KEY,JSON.stringify(memo)); }catch(e){}
  }catch(e){}
}
document.querySelectorAll('.ver').forEach(look);
}
