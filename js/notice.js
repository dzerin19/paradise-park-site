// Оголошення парку зверху сторінки; текст у api/_lib.js, NOTICE
(function(){fetch('/api/slots').then(function(r){return r.json()}).then(function(d){if(!d.notice)return;
var b=document.createElement('div');b.id='notice';b.setAttribute('role','alert');b.textContent=d.notice+' ';
var a=document.createElement('a');a.href='tel:+380668408135';a.textContent='066 840 81 35';a.style.cssText='color:#fff;text-decoration:underline;white-space:nowrap';b.appendChild(a);
b.style.cssText='position:fixed;top:0;left:0;right:0;z-index:9999;background:#a3241c;color:#fff;font-weight:600;font-size:16px;line-height:1.4;text-align:center;padding:12px 18px';
document.body.appendChild(b);
function fit(){var h=b.offsetHeight;document.body.style.paddingTop=h+'px';var t=document.getElementById('topbar');if(t)t.style.top=h+'px'}fit();addEventListener('resize',fit);
try{if(sessionStorage.getItem('n0201'))return;sessionStorage.setItem('n0201','1')}catch(e){}
var w=document.createElement('div');w.id='nwin';w.setAttribute('role','dialog');w.setAttribute('aria-modal','true');w.setAttribute('aria-label','Важливе повідомлення');
w.style.cssText='position:fixed;inset:0;z-index:10000;background:rgba(5,8,14,.86);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:16px';
var m=document.createElement('img');m.src='/photos/notice-02-01.webp';m.alt=d.notice;m.style.cssText='max-width:100%;max-height:calc(100dvh - 100px);width:auto;height:auto;border-radius:16px;display:block';
var k=document.createElement('button');k.type='button';k.textContent='Зрозуміло';k.style.cssText='border:0;border-radius:14px;background:#f5c842;color:#14211b;font:700 17px/1 inherit;font-family:inherit;padding:16px 44px;cursor:pointer';
function shut(){w.remove();removeEventListener('keydown',esc)}function esc(e){if(e.key==='Escape')shut()}
k.onclick=shut;w.onclick=function(e){if(e.target===w)shut()};addEventListener('keydown',esc);w.appendChild(m);w.appendChild(k);document.body.appendChild(w);k.focus();
}).catch(function(){})})();
