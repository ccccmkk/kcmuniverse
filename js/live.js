// 접속 신호: 게임을 켜 둔 동안 30초마다 한 번 보낸다. 이름 같은 건 보내지 않고 임의 번호만 쓴다
// 게임에 한 줄: <script async src="https://ccccmkk.github.io/kcmuniverse/js/live.js" data-game="rogd"></script>
// 첫 화면은 data-game 없이 불러와 LIVE.watch(수가 담긴 객체를 받는 함수)로 센다
(()=>{
  const API='https://jolaonlxlmnrqdusxjla.supabase.co/rest/v1/rpc/',KEY='sb_publishable_PpfXfhApmleTWvJ20Fwd0A_5c2Uz2Ky',game=document.currentScript?.dataset.game;
  const call=(f,b,o)=>fetch(API+f,{method:'POST',headers:{apikey:KEY,'Content-Type':'application/json'},body:JSON.stringify(b||{}),...o}).then(r=>r.ok&&r.status!==204?r.json():null);
  const sid=()=>{ let s; try{ s=sessionStorage.getItem('kcm_sid'); if(!s){ s=crypto.randomUUID(); sessionStorage.setItem('kcm_sid',s); } }catch(e){ s=crypto.randomUUID(); } return s; };
  if(game&&location.hostname==='ccccmkk.github.io'){ // 미리보기나 시험 화면은 세지 않는다
    const id=sid(); let t=0; const beat=()=>{ if(!document.hidden){ t=Date.now(); call('live_beat',{p_game:game,p_sid:id}).catch(()=>{}); } };
    beat(); setInterval(beat,30000); document.addEventListener('visibilitychange',()=>{ if(!document.hidden&&Date.now()-t>5000) beat(); });
    addEventListener('pagehide',()=>{ call('live_leave',{p_sid:id},{keepalive:true}).catch(()=>{}); }); addEventListener('pageshow',e=>{ if(e.persisted) beat(); });
  }
  window.LIVE={watch(f){ const go=()=>{ if(!document.hidden) call('live_now').then(d=>d&&f(d)).catch(()=>{}); }; go(); setInterval(go,20000); document.addEventListener('visibilitychange',go); addEventListener('pageshow',e=>e.persisted&&go()); }};
})();
