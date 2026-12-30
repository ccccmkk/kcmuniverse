{
// 공유: 보내기(폰 공유창), 링크 복사, 스토리 카드 저장. 그림은 tools/share.py가 찍는다
const URL_='https://ccccmkk.github.io/kcmuniverse/';
const $=id=>document.getElementById(id),sheet=$('sheet');
const send=sheet.querySelector('[data-s=send]'),link=sheet.querySelector('[data-s=link]');
send.hidden=!navigator.share;
$('share').onclick=()=>sheet.showModal();
$('sheet-x').onclick=()=>sheet.close();
sheet.onclick=e=>{ if(e.target!==sheet) return; const r=sheet.getBoundingClientRect(); if(e.clientY<r.top||e.clientY>r.bottom||e.clientX<r.left||e.clientX>r.right) sheet.close(); };
send.onclick=()=>navigator.share({title:'KCM UNIVERSE',text:'행성을 골라서 게임하러 가자',url:URL_}).catch(()=>{}); // 취소해도 오류로 온다
let t;
link.onclick=async()=>{
  let ok=true;
  try{ await navigator.clipboard.writeText(URL_); }
  catch(e){ const a=document.createElement('textarea'); a.value=URL_; sheet.append(a); a.select(); ok=document.execCommand('copy'); a.remove(); }
  const say=(i,s)=>{ link.querySelector('i').style.setProperty('--i',i); link.querySelector('span').textContent=s; };
  say(ok?4:2,ok?'복사했어':'복사가 막혔어'); clearTimeout(t); t=setTimeout(()=>say(2,'링크 복사'),1800);
};
}
