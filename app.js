// Daily Spend - the app itself. auth.js starts it only after a valid sign-in.
window.startDailySpend=function(HOST){
'use strict';
const CUSTOM=true;
let CATS={};const LOCKED=['Split wise','Lent to friend'],HIDE=['Lent to friend'],DEF=[['Transport','#00E5FF'],['Food','#FFB020'],['Super Market','#FF3DCB'],['Entertainment','#FFE600'],['Rent','#9B6BFF'],['Other','#7DF9C2'],['Split wise','#33FF99'],['Lent to friend','#FF6B6B']],PAL=['#00E5FF','#FFB020','#FF3DCB','#FFE600','#9B6BFF','#33FF99','#FF6B6B','#4D8DFF','#FF8A4D','#B6FF4D'];let newCol=PAL[0],owType='Food',etype=null;
const TITLES={add:'Add spend',cal:'Calendar',fr:'Friends & splits',hist:'Payment history',type:'Type-wise spend',dash:'Dashboard',appr:'Approvals',data:'My data & access'};
const $=s=>document.querySelector(s);
let ROOT={},S={entries:[],friends:[]},cat='Food',splitV=0,snooze=0,selF=[],editId=null,view='cal',tf='All',notified='',ewid=null;
{const d=HOST.store.get('data');if(d)ROOT=d}
const save=()=>{ROOT.ts=Date.now();HOST.store.set('data',ROOT);HOST.store.set('dirty',1);push()};
const pad=n=>String(n).padStart(2,'0');
const ymd=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const todayS=()=>ymd(new Date());
const isObj=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
ROOT=toRoot(ROOT);useMenu(ROOT.active);
let ref=null,pt=null;
const fmtN=n=>(Math.round(n*100)/100).toLocaleString(/^(INR|₹|RS)/i.test(CUR())?'en-IN':'en-US',{maximumFractionDigits:2});
const money=n=>CUR()+' '+fmtN(n);
const cellAmt=v=>v>=10000?compact(v):String(Math.round(v));
const compact=v=>v>=1000?(v/1000).toFixed(v>=10000?0:1).replace('.0','')+'k':String(Math.round(v));
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const isL=e=>e.cat==='Lent to friend',isW=e=>e.cat==='Split wise',isO=e=>!!e.ow;
const fshare=(e,n)=>!e.fr.includes(n)?0:isL(e)?e.amt/e.fr.length:e.split>1?e.amt/(e.fr.length+1):0;
const paidSum=(e,f)=>((e.pay||{})[f]||[]).reduce((s,p)=>s+p.a,0);
const owed=(e,f)=>Math.max(0,fshare(e,f)-paidSum(e,f));
const owedT=e=>e.fr.reduce((s,f)=>s+owed(e,f),0);
const oshare=(e,n)=>isO(e)&&e.fr.includes(n)?e.amt/e.fr.length:0;
const iowe=(e,f)=>Math.max(0,oshare(e,f)-paidSum(e,f));
const shareF=(e,f)=>isO(e)?oshare(e,f):fshare(e,f);
const tbc=e=>isO(e)&&e.amt<=0;
const inv=(e,f)=>e.fr.includes(f)&&(fshare(e,f)>0||oshare(e,f)>0||tbc(e));
const ioweT=e=>e.fr.reduce((s,f)=>s+iowe(e,f),0);
const net=e=>isL(e)?0:isO(e)?e.amt:e.fr.length?e.amt/(e.fr.length+1):e.split>1?e.amt/e.split:e.amt;
const dstr=(d,o)=>new Date(d+'T00:00').toLocaleDateString('en-GB',o);
let cy=new Date().getFullYear(),cm=new Date().getMonth(),selDay=todayS();

function go(v){view=v;document.querySelectorAll('section').forEach(s=>s.classList.toggle('on',s.id==='s-'+v));
 $('#ttl').textContent=editId&&v==='add'?'Edit spend':TITLES[v];
 document.querySelectorAll('#drawer nav button').forEach(b=>b.classList.toggle('on',b.dataset.v===v));
 $('#drawer').classList.remove('show');window.scrollTo(0,0);updWs();render()}
$('#menu').onclick=()=>$('#drawer').classList.add('show');
$('#drawer').onclick=e=>{const v=e.target.dataset.v;if(v){if(v==='add'&&editId)resetForm();go(v)}else if(e.target.id==='drawer')$('#drawer').classList.remove('show')};

function drawCats(){$('#cats').innerHTML=[...Object.keys(CATS),'I owe friend'].map(c=>`<button class="chip${c===cat?' on':''}" data-c="${esc(c)}">${esc(c)}</button>`).join('')+(CUSTOM?'<button class="chip" data-m="1" style="border-style:dashed">⚙ Manage types</button>':'')}
$('#cats').onclick=e=>{const c=e.target.dataset.c;if(c){cat=c;ui()}else if(e.target.dataset.m)openTypes()};
$('#splits').onclick=e=>{const v=e.target.dataset.v;if(v!==undefined){splitV=+v;ui()}};
function ui(){const L=cat==='Lent to friend',W=cat==='Split wise',O=cat==='I owe friend';drawCats();document.querySelector('label[for=amt]').textContent=O?'Amount you took / owe ('+CUR()+') - type 0 if not known yet':L?'Amount lent ('+CUR()+')':'Amount paid ('+CUR()+')';$('#ppl').firstElementChild.textContent=O?'Which friend do you owe?':'Which friends?';
 [...$('#splits').children].forEach(b=>b.classList.toggle('on',+b.dataset.v===splitV));
 owUI(O);$('#spw').style.display=(L||W||O)?'none':'';$('#ppl').style.display=(L||W||O||splitV>1)?'':'none';
 $('#mode').textContent=editId?'Editing a saved spend':'New spend';$('#add').textContent=editId?'Update spend':'Save spend';
 $('#cancel').style.display=$('#del').style.display=$('#mvbtn').style.display=editId?'':'none';fillNotes();pick($('#pick'),selF)}
function resetForm(){editId=null;$('#amt').value='';$('#note').value='';$('#date').value=todayS();selF=[];splitV=0;ui()}
function edit(id){const e=S.entries.find(x=>x.id===id);if(!e)return;editId=id;cat=e.ow?'I owe friend':e.cat;if(e.ow)owType=e.cat;splitV=e.split===0?0:e.split>1?2:1;selF=[...e.fr];
 $('#amt').value=e.amt;$('#note').value=e.note||'';$('#date').value=e.date;ui();go('add')}
$('#add').onclick=()=>{const a=parseFloat($('#amt').value);if(isNaN(a)||a<0||(a===0&&cat!=='I owe friend')){$('#amt').focus();return}
 const L=cat==='Lent to friend',W=cat==='Split wise',O=cat==='I owe friend',nf=L||W||O||splitV>1;
 if(nf&&!selF.length){toast('Pick at least one friend.');return}
 const o={id:editId||Date.now(),amt:a,cat:O?owType:cat,note:$('#note').value.trim(),date:$('#date').value||todayS(),split:(L||O)?1:nf?selF.length+1:splitV,fr:nf?[...selF]:[],paid:[],paidOn:{},hid:[],pay:{},...(O?{ow:true}:{})};
 if(editId){const i=S.entries.findIndex(x=>x.id===editId);o.pay={};o.fr.forEach(f=>{const p=(S.entries[i].pay||{})[f];if(p)o.pay[f]=p});o.paid=S.entries[i].paid.filter(f=>o.fr.includes(f));o.hid=(S.entries[i].hid||[]).filter(f=>o.fr.includes(f));const po=S.entries[i].paidOn||{};o.paid.forEach(f=>{if(po[f])o.paidOn[f]=po[f]});syncPaid(o);S.entries[i]=o}else S.entries.push(o);
 const wasEdit=!!editId;save();selDay=o.date;cy=+o.date.slice(0,4);cm=+o.date.slice(5,7)-1;resetForm();go('add');toast(wasEdit?'Spend updated':'Spend saved');check()};
$('#cancel').onclick=()=>{resetForm();go('add')};
$('#del').onclick=async()=>{if(await dlg('Delete this spend?')){S.entries=S.entries.filter(x=>x.id!==editId);save();resetForm();go('add');toast('Spend deleted')}};

function addFriend(v){let f=S.friends.find(x=>x.toLowerCase()===v.toLowerCase());if(!f){f=v;S.friends.push(v);save()}return f}
function pick(el,sel){el.innerHTML='<div class="chips">'+(S.friends.length?S.friends.map(f=>`<button class="chip${sel.includes(f)?' on':''}" data-f="${esc(f)}">${esc(f)}</button>`).join(''):'<span class="sub">No friends yet. Add one below.</span>')+'</div><div style="display:flex;gap:6px;margin-top:8px"><input placeholder="New friend’s name" class="nf"><button class="chip nfb">Add</button></div>';
 el.onclick=ev=>{const t=ev.target;if(t.dataset.f){const i=sel.indexOf(t.dataset.f);i<0?sel.push(t.dataset.f):sel.splice(i,1);pick(el,sel)}else if(t.classList.contains('nfb')){const v=el.querySelector('.nf').value.trim();if(v){const n=addFriend(v);if(!sel.includes(n))sel.push(n);pick(el,sel)}}}}
$('#fadd').onclick=()=>{const v=$('#fnew').value.trim();if(v){addFriend(v);$('#fnew').value='';render()}};
$('#frs').onclick=e=>{const r=e.target.closest('[data-fr]');if(r)showFriend(r.dataset.fr)};
function sumF(f,share){const L=S.entries.filter(e=>inv(e,f)&&!(share&&(e.hid||[]).includes(f))).sort((a,b)=>a.date.localeCompare(b.date)||a.id-b.id);let A=0,Ar=0,B=0,Br=0,tb=0;
 L.forEach(e=>{const a=fshare(e,f),b=oshare(e,f),ps=Math.min(a||b,paidSum(e,f));A+=a;B+=b;if(a>0)Ar+=ps;else Br+=ps;if(tbc(e))tb++});return{L,A,Ar,B,Br,tb,net:(A-Ar)-(B-Br)}}
const netTxt=n=>n>.005?'you owe me '+money(n):n<-.005?'I owe you '+money(-n):'all settled';
function shareWA(f,mode){const {L,A,Ar,B,Br,tb,net:nt}=sumF(f,true);
 const FM=d=>d?dstr(d,{day:'numeric',month:'short',year:'numeric'}):'date not saved';
 const lines=L.map(e=>{const o=isO(e),sh=shareF(e,f),ps=paidSum(e,f),left=Math.max(0,sh-ps),pl=(e.pay||{})[f]||[],lab=o?'Taken':isL(e)?'Sent':'Spent';
  const st=tbc(e)?'Amount to be confirmed':left<=.005?(o?'Paid back in full':'Settled in full'):ps>0?(o?'Paid back ':'Settled ')+money(ps)+' | Remaining '+money(left):(o?'I owe you (pending)':'Pending');
  let l=`${lab} ${FM(e.date)} | ${st}\n   ${e.cat}${e.note?' ('+e.note+')':''}: ${tbc(e)?'Amount to be confirmed':money(sh)}`;
  if(!tbc(e)&&pl.length)l+='\n   Payments: '+pl.map(p=>FM(p.d)+' '+money(p.a)+(p.n?' ('+p.n+')':'')).join(', ');
  return l});
 let t=`Hi ${f}, here is the summary of our shared expenses:\n\n`+(lines.join('\n')||'No entries yet.');
 if(A>.005)t+=`\n\nYou owe me:\nTotal: ${money(A)}\nSettled: ${money(Ar)}\nRemaining: ${money(A-Ar)}`;
 if(B>.005)t+=`\n\nI owe you:\nTotal: ${money(B)}\nSettled: ${money(Br)}\nRemaining: ${money(B-Br)}`;
 if(tb)t+=`\n\n${tb} item${tb==1?' has':'s have'} an amount still to be confirmed.`;
 t+=`\n\nNet balance: ${netTxt(nt)}`;
 if(mode==='text')return t;
 let p=((S.phones||{})[f]||'').replace(/\D/g,'');if(/^(INR|₹|RS)/i.test(CUR())){if(p.length===10)p='91'+p}else if(p.length===10&&p[0]==='0')p='971'+p.slice(1);else if(p.length===9)p='971'+p;
 const w=window.open('https://wa.me/'+p+'?text='+encodeURIComponent(t),'_blank');
 if(!w){try{navigator.clipboard.writeText(t)}catch(e){}toast('Could not open WhatsApp from here. The summary was copied; paste it in WhatsApp.')}}
function drawSummary(f){const {L,A,Ar,B,Br,tb,net:nt}=sumF(f,true);
 const W=720,P=28,GREEN='#1B7F3B',RED='#B42318',INK='#14201F',MUTE='#5E6F6C',LINE='#D5E0DC',BRAND='#0F4C4A',F='sans-serif';
 const c=document.createElement('canvas'),x=c.getContext('2d');
 const fd=d=>d?dstr(d,{day:'numeric',month:'short',year:'numeric'}):'Date not saved';
 // Splits text into lines that fit the width; long words are broken too
 const wrap=(t,w,font)=>{x.font=font;const out=[];String(t).split('\n').forEach(par=>{let line='';par.split(/\s+/).filter(Boolean).forEach(word=>{
   while(x.measureText(word).width>w){let k=word.length;while(k>1&&x.measureText(word.slice(0,k)).width>w)k--;if(line){out.push(line);line=''}out.push(word.slice(0,k));word=word.slice(k)}
   const t2=line?line+' '+word:word;if(x.measureText(t2).width>w){out.push(line);line=word}else line=t2});out.push(line)});return out.filter((l,i)=>l||i===0)};
 // Every block is laid out twice: once to measure the height, once to draw
 const run=draw=>{let y=0;
  const text=(t,font,col,opt={})=>{const lh=opt.lh||Math.round(parseInt(font.match(/(\d+)px/)[1])*1.3),w=opt.w||W-2*P,x0=opt.x===undefined?P:opt.x,ls=wrap(t,w,font);
   if(draw){x.font=font;x.fillStyle=col;x.textAlign=opt.right?'right':'left';x.textBaseline='top';ls.forEach((l,i)=>x.fillText(l,opt.right?x0+w:x0,y+i*lh))}return ls.length*lh};
  const rule=()=>{if(draw){x.strokeStyle=LINE;x.lineWidth=1;x.beginPath();x.moveTo(P,y);x.lineTo(W-P,y);x.stroke()}};
  // Header
  if(draw){x.fillStyle=BRAND;x.fillRect(0,0,W,run.headH)}let hy=y;y+=22;y+=text('Shared expenses - '+f,'700 26px '+F,'#fff')+4;y+=text('As of '+dstr(todayS(),{day:'numeric',month:'long',year:'numeric'}),'400 16px '+F,'#D8EFEC')+20;
  run.headH=y-hy;
  y+=16;
  if(draw){x.font='600 13px '+F;x.fillStyle=MUTE;x.textAlign='left';x.fillText('DATE · DETAILS',P,y);x.textAlign='right';x.fillText('AMOUNT · BALANCE',W-P,y)}y+=24;rule();y+=12;
  // One block per split
  L.forEach(e=>{const o=isO(e),sh=shareF(e,f),ps=paidSum(e,f),left=Math.max(0,sh-ps),T0=tbc(e),pl=(e.pay||{})[f]||[];
   const col=T0?MUTE:left<=.005?MUTE:o?GREEN:RED,st=T0?'Amount to be confirmed':left<=.005?'Settled':(o?'I owe you ':'You owe me ')+money(left);
   const RW=250,LW=W-2*P-RW-16,y0=y;
   let h1=text(fd(e.date)+' · '+(o?'Taken':isL(e)?'Lent':'Spent'),'600 15px '+F,MUTE,{w:LW});y+=h1+2;
   h1=text(e.cat+(e.note?' - '+e.note:''),'500 17px '+F,INK,{w:LW});y+=h1;
   if(!T0&&pl.length){y+=4;y+=text(pl.map(p=>'Paid '+money(p.a)+(p.d?' on '+fd(p.d):'')+(p.n?' ('+p.n+')':'')).join('\n'),'400 14px '+F,MUTE,{w:LW,lh:19})}
   const yl=y;y=y0;y+=text(T0?'TBC':money(sh),'700 18px '+F,INK,{x:W-P-RW,w:RW,right:1})+3;y+=text(st,'700 15px '+F,col,{x:W-P-RW,w:RW,right:1});
   y=Math.max(y,yl)+12;rule();y+=12});
  if(!L.length)y+=text('No shared expenses yet.','400 17px '+F,MUTE)+12;
  // Totals
  const blk=(h,t,s,col)=>{y+=10;y+=text(h,'700 18px '+F,BRAND)+8;
   [['Total',money(t),INK],['Settled',money(s),INK],['Remaining',money(t-s),col]].forEach(([a,b,cl])=>{text(a,'500 16px '+F,INK);text(b,'700 16px '+F,cl,{right:1});y+=24});y+=6};
  if(A>.005)blk('You owe me',A,Ar,RED);if(B>.005)blk('I owe you',B,Br,GREEN);
  if(tb)y+=text(tb+(tb==1?' item has':' items have')+' an amount still to be confirmed.','400 14px '+F,MUTE)+8;
  // Final net payment: the largest, boldest text in the picture
  y+=14;const bx=y,col=nt>.005?RED:nt<-.005?GREEN:BRAND;
  let inner=16;inner+=text('FINAL NET PAYMENT','700 15px '+F,'#fff',{x:P+20,w:W-2*P-40})+6;
  const lab=Math.abs(nt)>.005?(nt>0?'You owe me':'I owe you'):'All settled';
  if(draw){x.fillStyle=col;x.beginPath();if(x.roundRect)x.roundRect(P,bx,W-2*P,run.boxH,16);else x.rect(P,bx,W-2*P,run.boxH);x.fill();y=bx+16;text('FINAL NET PAYMENT','700 15px '+F,'#fff',{x:P+20,w:W-2*P-40});y=bx+inner}else y=bx+inner;
  inner+=text(lab,'700 22px '+F,'#fff',{x:P+20,w:W-2*P-40})+2;y=bx+inner;
  if(Math.abs(nt)>.005){inner+=text(money(Math.abs(nt)),'800 46px '+F,'#fff',{x:P+20,w:W-2*P-40,lh:54});}
  inner+=18;run.boxH=inner;y=bx+inner+24;return y};
 run(false);const H=Math.ceil(run(false));c.width=W;c.height=H;x.fillStyle='#fff';x.fillRect(0,0,W,H);run(true);return c}
async function sharePic(f){const c=drawSummary(f),t=shareWA(f,'text');
 try{const blob=await new Promise(r=>c.toBlob(r,'image/png')),file=new File([blob],'splits-'+f+'.png',{type:'image/png'});
  if(navigator.canShare&&navigator.canShare({files:[file]})){await navigator.share({files:[file],text:t,title:'Split summary'});return}}catch(e){if(e&&e.name==='AbortError')return}
 $('#sheet').onclick=null;$('#sheet').innerHTML=`<h1 style="margin:0;font-size:22px">${esc(f)}’s summary</h1><div class="sub">Direct sharing isn’t available in this browser. Press and hold the picture to save or share it, and copy the text for the caption.</div><img src="${c.toDataURL('image/png')}" alt="Split summary" style="width:100%;max-height:50vh;object-fit:contain;border-radius:12px;margin-top:10px"><div class="two"><button id="ct" class="p">Copy text</button><button id="bk">Back</button></div>`;
 $('#ct').onclick=()=>{try{navigator.clipboard.writeText(t);$('#ct').textContent='Copied'}catch(e){$('#ct').textContent='Copy not allowed'}};$('#bk').onclick=()=>showFriend(f)}
function settledF(e,f){return !tbc(e)&&Math.max(0,shareF(e,f)-paidSum(e,f))<=.005}
function showFriend(f){const grp0=e=>(e.hid||[]).includes(f)?(settledF(e,f)?3:2):(settledF(e,f)?1:0);
 const L=S.entries.filter(e=>inv(e,f)).sort((a,b)=>grp0(a)-grp0(b)||b.date.localeCompare(a.date)||b.id-a.id);
 const tot=L.reduce((s,e)=>s+fshare(e,f),0),pend=L.reduce((s,e)=>s+owed(e,f),0),io=L.reduce((s,e)=>s+iowe(e,f),0),bb=pend-io,nh=L.filter(e=>(e.hid||[]).includes(f)).length,SS=sumF(f,true),ns=L.filter(e=>!(e.hid||[]).includes(f)&&settledF(e,f)).length,bulk=(ns||nh)?`<div class="two">${ns?`<button id="hall">Hide all settled (${ns})</button>`:''}${nh?`<button id="uall">Unhide all (${nh})</button>`:''}</div>`:'';
 const fm=d=>d?dstr(d,{day:'numeric',month:'short',year:'numeric'}):'date not saved';
 $('#sheet').innerHTML=`<div style="display:flex;gap:6px;align-items:center"><input id="fn" value="${esc(f)}" maxlength="30" style="font-size:18px;font-weight:700"><button class="chip" id="fnb">Rename</button></div><div class="sub" style="margin-top:6px">Spent on them ${money(tot)} · Returned ${money(tot-pend)} · <b class="${pend>.005?'warn':''}">Owes me ${money(pend)}</b></div><div class="sub">I owe them ${money(io)} · <b>${bb>.005?'Balance: they owe me '+money(bb):bb<-.005?'Balance: I owe '+money(-bb):'Balance: all settled'}</b></div>${nh?`<div class="sub">${nh} hidden from shares · Balance in the share (hidden left out): <b>${SS.net>.005?'they owe me '+money(SS.net):SS.net<-.005?'I owe '+money(-SS.net):'all settled'}</b></div>`:''}<input id="ph" type="tel" inputmode="tel" placeholder="WhatsApp number (optional, opens their chat)" value="${esc((S.phones||{})[f]||'')}" style="margin-top:8px"><button class="chip" id="acc" style="margin-top:8px">${(S.emails||{})[f]?'🔓 App access: '+esc(S.emails[f]):'🔒 Give app access'}</button><div style="max-height:30vh;overflow:auto;margin-top:6px">`+(L.length?L.map(e=>{
  const o=isO(e),sh=shareF(e,f),ps=paidSum(e,f),left=Math.max(0,sh-ps),pl=(e.pay||{})[f]||[],lab=o?'Taken':isL(e)?'Sent':'Spent',hd=(e.hid||[]).includes(f),T0=tbc(e);
  return `<div class="row" style="cursor:default;align-items:flex-start${hd?';opacity:.55':''}"><div class="grow">${esc(e.cat)}${e.note?' · '+esc(e.note):''}${o?' · I owe':''}<small>${lab} ${fm(e.date)}${hd?' · Hidden from shares':''}</small>${T0?'<small style="color:var(--warn)">Amount to be confirmed. Edit this spend when you know it.</small>':`<small>${o?'Paid back':'Settled'} ${money(ps)} of ${money(sh)} · <b class="${left>.005?'warn':''}">${left>.005?'Remaining '+money(left):'Fully settled'}</b></small>`}${pl.map((p,i)=>`<small>• ${fm(p.d)} · ${money(p.a)}${p.n?' · '+esc(p.n):''} <button class="link" data-rp="${e.id}:${i}">remove</button></small>`).join('')}</div><div class="amt">${T0?'TBC':money(sh)}${!T0&&left>.005?`<button class="link" data-ap="${e.id}" style="display:block;margin-left:auto">Add payment</button>`:''}<button class="link" data-h="${e.id}" style="display:block;margin-left:auto">${hd?'Unhide':'Hide from share'}</button></div></div>`}).join(''):'<div class="sub">Nothing yet.</div>')+`</div>${bulk}<div class="two"><button id="pall" class="p">Add payment (any amount)</button></div><div class="two"><button id="sp" class="p">Share picture + text</button></div><div class="two"><button id="wa">Open WhatsApp chat (text)</button><button id="cl">Close</button></div><div class="two"><button id="fd" style="color:var(--warn)">Delete friend</button></div>`;
 $('#modal').classList.add('show');$('#cl').onclick=()=>$('#modal').classList.remove('show');
 $('#fnb').onclick=async()=>{const nn=$('#fn').value.trim(),r=renameFriend(f,nn);if(r===true){toast('Friend renamed');render();showFriend(nn)}else if(r==='dup'){const t=S.friends.find(x=>x!==f&&x.toLowerCase()===nn.toLowerCase());if(await dlg(`“${t}” already exists. Merge “${f}” into “${t}”?\nTheir entries and balances will be combined.`,'Merge')){mergeFriend(f,t);render();toast('Friends merged');showFriend(t)}else showFriend(f)}};
 $('#fd').onclick=async()=>{if(await deleteFriend(f)){$('#modal').classList.remove('show');render();toast('Friend deleted')}else showFriend(f)};
 $('#ph').onchange=()=>{S.phones=S.phones||{};S.phones[f]=$('#ph').value.trim();save()};$('#wa').onclick=()=>{$('#ph').onchange();shareWA(f)};$('#sp').onclick=()=>{$('#ph').onchange();sharePic(f)};
 $('#pall').onclick=()=>payAll(f);$('#acc').onclick=()=>access(f);
 if($('#hall'))$('#hall').onclick=()=>{L.forEach(e=>{if(settledF(e,f)){e.hid=e.hid||[];if(!e.hid.includes(f))e.hid.push(f)}});save();render();showFriend(f);toast('Settled payments are hidden from shares')};
 if($('#uall'))$('#uall').onclick=()=>{L.forEach(e=>{if(e.hid)e.hid=e.hid.filter(x=>x!==f)});save();render();showFriend(f);toast('All unhidden')};
 $('#sheet').onclick=ev=>{const d=ev.target.dataset;
  if(d.h){const e=S.entries.find(x=>x.id==d.h);e.hid=e.hid||[];const j=e.hid.indexOf(f);j<0?e.hid.push(f):e.hid.splice(j,1);save();render();showFriend(f);return}
  if(d.ap){payAsk(f,d.ap);return}
  if(d.rp){const p=d.rp.split(':'),e=S.entries.find(x=>x.id==p[0]);((e.pay||{})[f]||[]).splice(+p[1],1);syncPaid(e);save();render();showFriend(f)}}}
function access(f){const cur=(S.emails||{})[f]||'',vis=sumF(f,true).L.length,hid=S.entries.filter(e=>inv(e,f)).length-vis;
 $('#sheet').onclick=null;
 $('#sheet').innerHTML=`<h1 style="margin:0;font-size:22px">${esc(f)}’s app access</h1><div class="sub" style="margin-top:6px">With access, ${esc(f)} signs in with an emailed code and sees only their own part of the splits you share with them: ${vis} now${hid?', and not the '+hid+' you have hidden':''}. Anything they add waits for your approval.</div><label for="ae">Their email</label><input id="ae" type="email" autocomplete="off" value="${esc(cur)}"><div class="two"><button id="as" class="p">${cur?'Save':'Give access'}</button>${cur?'<button id="ai">Send invite</button>':''}</div>${cur?'<div class="two"><button id="ax" style="color:var(--warn)">Remove access</button></div>':''}<div class="two"><button id="ab">Back</button></div>`;
 $('#modal').classList.add('show');$('#ab').onclick=()=>showFriend(f);
 $('#as').onclick=()=>{const m=$('#ae').value.trim().toLowerCase();if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(m)){toast('Type a full email address.');return}
  const o=S.friends.find(x=>x!==f&&(S.emails||{})[x]===m);if(o){toast('That email is already used for '+o+'.');return}
  S.emails=S.emails||{};S.emails[f]=m;save();toast('Access saved');access(f)};
 if(cur){$('#ax').onclick=async()=>{if(await dlg('Remove app access for '+f+'? Their splits stay in your list.','Remove')){delete S.emails[f];save();toast('Access removed')}showFriend(f)};
  $('#ai').onclick=()=>{const t='Hi '+f+', you can now see our shared splits and add new ones here:\n'+location.origin+location.pathname+'\n\nSign in with '+cur+'. A 6-digit code will be emailed to you.';
   let p=((S.phones||{})[f]||'').replace(/\D/g,'');if(p.length===10&&p[0]==='0')p='971'+p.slice(1);
   if(!window.open('https://wa.me/'+p+'?text='+encodeURIComponent(t),'_blank')){try{navigator.clipboard.writeText(t)}catch(e){}toast('Invite copied. Paste it in WhatsApp.')}}}}
function setPend(L){PEND=L;const n=L.length;$('#bdg').hidden=$('#bdg2').hidden=!n;$('#bdg').textContent=$('#bdg2').textContent=n;if(view==='appr'&&!$('#s-appr [disabled]'))rAppr()}
function rAppr(){const M=id=>ROOT.menus.find(m=>m.id===id),fd=d=>dstr(d,{day:'numeric',month:'short',year:'numeric'}),amt=(m,n)=>(m?m.cur+' ':'')+(Math.round(n*100)/100).toLocaleString('en-US');
 $('#appr').innerHTML=PEND.length?PEND.map(i=>{const m=M(i.menu),who=esc(i.name||i.email);let h,s,wait=false;
  if(i.type==='split'){const v=i.how==='half'?i.amt/2:i.amt;
   h=who+' added a split';s=`${esc(i.cat)}${i.note?' · '+esc(i.note):''} · ${fd(i.date)}<br>${i.payer==='friend'?who:'You'} paid ${amt(m,i.amt)}${i.how==='half'?', split in half':''}<br><b>${i.payer==='friend'?'You would owe them':'They would owe you'} ${amt(m,v)}</b>`}
  else{const e=((m&&m.data.entries)||[]).find(x=>x.id===i.entry),w=PEND.find(x=>x.type==='split'&&x.id===i.entry),t=e||w;wait=!!w;
   h=e&&e.ow||w&&w.payer==='friend'?who+' says you paid them':who+' says they paid you';
   s=`<b>${amt(m,i.amt)}</b> on ${fd(i.date)}${i.note?' · '+esc(i.note):''}<br>For: ${t?esc(t.cat)+(t.note?' · '+esc(t.note):'')+' · '+fd(t.date):'a split that no longer exists'}${w?'<br>Approve that split first.':''}`}
  if(!i.name)s+='<br><span class="warn">No longer has access. You can only reject this.</span>';
  return `<div class="panel" style="margin-bottom:10px"><b>${h}</b><div class="sub" style="margin-top:4px">${s}</div><div class="two"><button data-no="${i.id}">Reject</button><button data-yes="${i.id}" class="p"${wait||!i.name?' disabled style="opacity:.45"':''}>Approve</button></div></div>`}).join(''):'<div class="panel sub">Nothing is waiting. Splits and payments your friends add will show here first.</div>'}
$('#appr').onclick=async ev=>{const b=ev.target.closest('button');if(!b||b.disabled)return;const yes=!!b.dataset.yes,id=+(b.dataset.yes||b.dataset.no);
 $('#appr').querySelectorAll('button').forEach(x=>{x.disabled=true});
 try{if(HOST.store.get('dirty')){clearTimeout(pt);await send()}
  await HOST.api('decide',{id,approve:yes});toast(yes?'Approved and added':'Rejected')}catch(e){toast(e.message)}
 try{onRemote(await HOST.api('load'))}catch(e){}rAppr()};
async function rData(){const L=[];ROOT.menus.forEach(m=>Object.keys(m.data.emails||{}).forEach(n=>L.push([n,m.data.emails[n],m.name])));
 $('#dacc').innerHTML=L.length?L.map(x=>`<div class="row" style="cursor:default"><div class="grow">${esc(x[0])}<small>${esc(x[1])} · ${esc(x[2])}</small></div></div>`).join(''):'<div class="sub">Only you. To add someone, open Friends, tap a name, then “Give app access”.</div>';
 $('#dfile').innerHTML='<div class="sub">Checking…</div>';
 try{const w=await HOST.api('where'),B=(t,f,x)=>`<b>${t}</b><div class="sub">${esc(f.name)}${x?'<br>Folder: '+esc(x):''}</div><div style="font:13px monospace;word-break:break-all;margin:6px 0">${esc(f.id)}</div><button class="chip" data-cp="${esc(f.id)}">Copy ID</button> <a class="chip" style="text-decoration:none;display:inline-block" target="_blank" rel="noopener" href="${esc(f.url)}">Open in Drive</a>`;
  $('#dfile').innerHTML=B('All my spends',w.data,w.data.folder)+'<hr style="border:0;border-top:1px solid var(--line);margin:14px 0">'+B('Friends’ requests',w.requests)+'<div class="sub" style="margin-top:12px">To use another file, change DATA_FILE_ID in Config.gs. Never share or edit these files by hand.</div>'}
 catch(e){$('#dfile').innerHTML='<div class="sub warn">'+esc(e.message)+'</div>'}}
$('#dfile').onclick=e=>{const c=e.target.dataset.cp;if(c)navigator.clipboard.writeText(c).then(()=>toast('ID copied'),()=>toast('Press and hold the ID to copy it.'))};
function syncPaid(e){e.paid=[];e.paidOn=e.paidOn||{};e.fr.forEach(f=>{const sh=shareF(e,f),ps=paidSum(e,f);if(sh>0&&ps>=sh-.005){e.paid.push(f);const d=((e.pay||{})[f]||[]).map(p=>p.d).filter(Boolean).sort().pop();if(d)e.paidOn[f]=d;else delete e.paidOn[f]}else delete e.paidOn[f]})}
function migPay(e){e.pay=e.pay||{};e.fr.forEach(f=>{if(!e.pay[f]&&e.paid.includes(f)){const sh=shareF(e,f);if(sh>0)e.pay[f]=[{a:sh,d:(e.paidOn||{})[f]||'',n:''}]}})}
function payAsk(f,id){const e=S.entries.find(x=>x.id==id),o=isO(e),sh=shareF(e,f),left=Math.max(0,sh-paidSum(e,f));
 $('#sheet').onclick=null;
 $('#sheet').innerHTML=`<h1 style="margin:0;font-size:22px">${esc(f)}</h1><div class="sub">${esc(e.cat)}${e.note?' · '+esc(e.note):''} · Share ${money(sh)} · Remaining ${money(left)}</div><label for="pa">${o?'Amount you paid back':'Amount received'} (${CUR()})</label><input id="pa" type="number" inputmode="decimal" value="${Math.round(left*100)/100}"><label for="pd">Date</label><input id="pd" type="date" value="${todayS()}"><label for="pn">Note (optional)</label><input id="pn" maxlength="60" placeholder="e.g. bank transfer, cash"><div class="two"><button id="pc">Cancel</button><button id="py" class="p">Save payment</button></div>`;
 $('#modal').classList.add('show');$('#pc').onclick=()=>showFriend(f);
 $('#py').onclick=()=>{const a=parseFloat($('#pa').value);if(!(a>0)){toast('Enter the amount settled.');return}if(a>left+.005){toast('That is more than the remaining '+money(left)+'.');return}
  e.pay=e.pay||{};(e.pay[f]=e.pay[f]||[]).push({a:Math.round(a*100)/100,d:$('#pd').value||todayS(),n:$('#pn').value.trim()});syncPaid(e);save();render();showFriend(f)}}
function payAll(f,dir){dir=dir||(S.entries.reduce((s,e)=>s+owed(e,f),0)>.005?'in':'out');
 const rem=S.entries.reduce((s,e)=>s+(dir==='in'?owed(e,f):iowe(e,f)),0);
 $('#sheet').onclick=null;
 $('#sheet').innerHTML=`<h1 style="margin:0;font-size:22px">${esc(f)}</h1><div class="sub">Add a payment of any amount. It is applied to the oldest unsettled transactions first.</div><div class="chips" style="margin-top:8px"><button class="chip${dir==='in'?' on':''}" id="pin">${esc(f)} paid me</button><button class="chip${dir==='out'?' on':''}" id="pout">I paid ${esc(f)}</button></div><div class="sub" style="margin-top:6px">Remaining this way: ${money(rem)}</div><label for="qa">Amount (${CUR()})</label><input id="qa" type="number" inputmode="decimal" value="${Math.round(rem*100)/100}"><label for="qd">Date</label><input id="qd" type="date" value="${todayS()}"><label for="qn">Note (optional)</label><input id="qn" maxlength="60" placeholder="e.g. bank transfer, cash"><div class="two"><button id="qc">Cancel</button><button id="qy" class="p">Save payment</button></div>`;
 $('#modal').classList.add('show');$('#qc').onclick=()=>showFriend(f);$('#pin').onclick=()=>payAll(f,'in');$('#pout').onclick=()=>payAll(f,'out');
 $('#qy').onclick=()=>{let a=parseFloat($('#qa').value);if(!(a>0)){toast('Enter the amount settled.');return}if(a>rem+.005){toast('That is more than the remaining '+money(rem)+'.');return}
  const d=$('#qd').value||todayS(),n=$('#qn').value.trim();
  S.entries.filter(e=>(dir==='in'?owed(e,f):iowe(e,f))>.005).sort((x,y)=>x.date.localeCompare(y.date)||x.id-y.id).forEach(e=>{if(a<=.005)return;const left=dir==='in'?owed(e,f):iowe(e,f),t=Math.round(Math.min(a,left)*100)/100;e.pay=e.pay||{};(e.pay[f]=e.pay[f]||[]).push({a:t,d,n});a=Math.round((a-t)*100)/100;syncPaid(e)});
  save();render();showFriend(f)}}
function renameFriend(o,n){if(!n||n===o)return false;
 if(S.friends.some(x=>x!==o&&x.toLowerCase()===n.toLowerCase()))return 'dup';
 S.friends=S.friends.map(x=>x===o?n:x);
 S.entries.forEach(e=>{if(e.pay&&e.pay[o]){e.pay[n]=e.pay[o];delete e.pay[o]}e.hid=(e.hid||[]).map(x=>x===o?n:x);e.fr=e.fr.map(x=>x===o?n:x);e.paid=e.paid.map(x=>x===o?n:x);if(e.paidOn&&e.paidOn[o]){e.paidOn[n]=e.paidOn[o];delete e.paidOn[o]}});
 if(S.phones&&S.phones[o]!==undefined){S.phones[n]=S.phones[o];delete S.phones[o]}
 if(S.emails&&S.emails[o]!==undefined){S.emails[n]=S.emails[o];delete S.emails[o]}
 save();return true}
function normTypes(){
 if(CUSTOM){
  if(!Array.isArray(S.types)||!S.types.length){S.types=DEF.map(([n,c])=>({n,c}))}
  LOCKED.forEach(n=>{if(!S.types.some(t=>t.n===n))S.types.push({n,c:DEF.find(d=>d[0]===n)[1]})});
  (S.entries||[]).forEach(e=>{if(!S.types.some(t=>t.n===e.cat))S.types.push({n:e.cat,c:'#9DB2C8'})});
  CATS={};S.types.forEach(t=>CATS[t.n]=t.c)
 }else{
  CATS={};DEF.forEach(([n,c])=>CATS[n]=c);(S.entries||[]).forEach(e=>{if(!CATS[e.cat])CATS[e.cat]='#9DB2C8'})
 }
 if(!CATS[cat])cat=Object.keys(CATS)[0]||'Other'}
function fixE(e){if(e.cat==='Spent on friends'){e.cat='Split wise';if(e.fr&&e.fr.length)e.split=e.fr.length+1}if(e.cat==='I owe friend'){e.cat='Other';e.ow=true}e.fr=e.fr||[];if(e.settled&&e.fr.length&&!e.paid)e.paid=[...e.fr];e.paid=e.paid||[];e.paidOn=e.paidOn||{};e.hid=e.hid||[];e.pay=e.pay||{}}
function owUI(O){$('#owt').style.display=O?'':'none';if(!O)return;const opts=Object.keys(CATS).filter(c=>!LOCKED.includes(c));if(!opts.includes(owType))owType=opts[0]||'Other';
 $('#owc').innerHTML=opts.map(c=>`<button class="chip${c===owType?' on':''}" data-o="${esc(c)}">${esc(c)}</button>`).join('')}
$('#owc').onclick=e=>{const c=e.target.dataset.o;if(c){owType=c;ui()}};
function mergeFriend(o,n){S.friends=S.friends.filter(x=>x!==o);
 S.entries.forEach(e=>{if(!e.fr.includes(o))return;e.paidOn=e.paidOn||{};e.pay=e.pay||{};e.hid=[...new Set((e.hid||[]).map(x=>x===o?n:x))];
  const po=e.pay[o]||[];delete e.pay[o];
  if(e.fr.includes(n)){e.fr=e.fr.filter(x=>x!==o);if(po.length)e.pay[n]=[...(e.pay[n]||[]),...po];if(!isL(e)&&!isO(e)&&e.split>1)e.split=e.fr.length+1}
  else{e.fr=e.fr.map(x=>x===o?n:x);if(po.length)e.pay[n]=po}
  syncPaid(e)});
 if(S.phones){if(S.phones[o]&&!S.phones[n])S.phones[n]=S.phones[o];delete S.phones[o]}
 if(S.emails){if(S.emails[o]&&!S.emails[n])S.emails[n]=S.emails[o];delete S.emails[o]}
 save()}
async function deleteFriend(f){const k=S.entries.filter(e=>e.fr.includes(f)).length;
 const ok=await dlg(k?`Delete “${f}”?\n${k} entr${k==1?'y':'ies'} include${k==1?'s':''} ${f}. They stay in your history without ${f}: split spends become your own spends, and lend / I-owe records with only ${f} are removed.\nThis cannot be undone.`:`Delete “${f}”?`,'Delete');
 if(!ok)return false;
 S.entries=S.entries.filter(e=>{if(!e.fr.includes(f))return true;e.fr=e.fr.filter(x=>x!==f);e.paid=e.paid.filter(x=>x!==f);if(e.paidOn)delete e.paidOn[f];if(e.pay)delete e.pay[f];e.hid=(e.hid||[]).filter(x=>x!==f);if(!e.fr.length&&(isL(e)||isO(e)))return false;if(!isL(e)&&!isO(e)&&e.split>1)e.split=e.fr.length+1;return true});
 S.friends=S.friends.filter(x=>x!==f);if(S.phones)delete S.phones[f];if(S.emails)delete S.emails[f];save();return true}
const PEN='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z"/></svg>',BIN='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6M14 11v6"/></svg>';
function row(e,acts){let meta=e.cat+(e.note?' · '+esc(e.note):'')+(e.fr.length?' · '+e.fr.map(esc).join(', '):'');
 let tag='';const o=owedT(e);
 const ld=Object.values(e.paidOn||{}).sort().pop(),ls=ld?' · '+dstr(ld,{day:'numeric',month:'short',year:'numeric'}):'';
 if(tbc(e))tag='Amount to be confirmed';
 else if(isO(e)){const p=ioweT(e);tag=p>.005?'I owe '+money(p):'Paid back'+ls}
 else if(e.fr.length)tag=o>.005?`${isL(e)?'To return':'Owed'} ${money(o)}`:'All received'+ls;
 else if(e.split===0)tag='<span class="warn">Split question pending</span>';else if(e.split>1)tag='Split '+e.split+' ways';
 const n=net(e);
 return `<div class="row"${acts?' style="cursor:default"':' data-e="'+e.id+'"'}><i class="dot" style="background:${CATS[e.cat]}"></i><div class="grow">${meta}<small>${tag}</small></div><div class="amt">${money(n)}${Math.abs(n-e.amt)>.005?`<small style="display:block;font-weight:400;color:var(--mute)">${isO(e)?'owed':'paid'} ${money(e.amt)}</small>`:''}</div>${acts?`<div style="display:flex;gap:4px"><button class="ic" data-mv="${e.id}" aria-label="Move to another menu">${MV}</button><button class="ic" data-ed="${e.id}" aria-label="Edit">${PEN}</button><button class="ic del" data-dl="${e.id}" aria-label="Delete">${BIN}</button></div>`:''}</div>`}
function grp(L,acts){const g={};L.forEach(e=>(g[e.date]=g[e.date]||[]).push(e));
 return Object.keys(g).sort().reverse().map(d=>`<div class="day"><span>${dstr(d,{weekday:'short',day:'numeric',month:'short',year:'numeric'})}</span><span>${money(g[d].reduce((s,e)=>s+net(e),0))}</span></div><div class="panel" style="padding:0 14px">${g[d].sort((a,b)=>b.id-a.id).map(e=>row(e,acts)).join('')}</div>`).join('')||'<div class="sub">Nothing saved yet.</div>'}
function rCal(){const E=S.entries,t=todayS(),by={};E.forEach(e=>by[e.date]=(by[e.date]||0)+net(e));
 $('#calnote').textContent='Each date shows only your own spend (your share), in '+CUR()+'.';$('#mt').textContent=new Date(cy,cm,1).toLocaleDateString('en-GB',{month:'long',year:'numeric'});
 const first=new Date(cy,cm,1).getDay(),dim=new Date(cy,cm+1,0).getDate();
 let h=['S','M','T','W','T','F','S'].map(d=>`<div class="dh">${d}</div>`).join('')+'<div></div>'.repeat(first);
 for(let d=1;d<=dim;d++){const k=cy+'-'+pad(cm+1)+'-'+pad(d),v=by[k]||0;h+=`<button class="cd${v>.005?' has':''}${k===selDay?' sel':''}${k===t?' tdy':''}" data-d="${k}" style="width:100%;min-width:0"><b>${d}</b><i>${v>.005?cellAmt(v):''}</i></button>`}
 $('#grid').innerHTML=h;
 const pre=cy+'-'+pad(cm+1),mTot=Object.entries(by).filter(([k])=>k.startsWith(pre)).reduce((s,[,v])=>s+v,0);
 const days=[...new Set(E.filter(e=>net(e)>.005).map(e=>e.date))].sort(),since=days.length?Math.floor((new Date(t)-new Date(days[0]))/864e5)+1:0;
 const all=E.reduce((s,e)=>s+net(e),0),pend=E.reduce((s,e)=>s+owedT(e),0),mDays=new Set(E.filter(e=>e.date.startsWith(pre)&&net(e)>.005).map(e=>e.date)).size;
 const H=t=>`<div class="sub" style="grid-column:1/-1;font-weight:700;margin-top:6px">${t}</div>`,Bx=([a,b])=>`<div class="stat"><b>${a}</b><span>${b}</span></div>`;
 $('#stats').innerHTML=H('This month · '+$('#mt').textContent)+[[money(mTot),'My spend this month'],[mDays,'Days with spends this month']].map(Bx).join('')+H('All time (all months together)')+[[money(all),'Total spend (all time)'],[days.length,'Days with spends'],[since,'Days since first entry'],[money(since?all/since:0),'My average per day']].map(Bx).join('')+H('Friends')+Bx([money(pend),'Friends still owe you']);
 const L=E.filter(e=>e.date===selDay);
 $('#dl').textContent=dstr(selDay,{weekday:'long',day:'numeric',month:'short'});$('#dt').textContent=money(L.reduce((s,e)=>s+net(e),0));
 $('#dlist').innerHTML=L.length?L.map(e=>row(e,true)).join(''):'<div class="sub" style="padding:4px 0">No spends on this day.</div>'}
$('#pm').onclick=()=>{cm--;if(cm<0){cm=11;cy--}rCal()};$('#nm').onclick=()=>{cm++;if(cm>11){cm=0;cy++}rCal()};
$('#grid').onclick=e=>{const b=e.target.closest('[data-d]');if(b){selDay=b.dataset.d;rCal()}};
function rFr(){const E=S.entries;
 const tp0=E.reduce((s,e)=>s+e.fr.reduce((a,f)=>a+fshare(e,f),0),0),pd0=E.reduce((s,e)=>s+owedT(e),0),io0=E.reduce((s,e)=>s+ioweT(e),0),b0=pd0-io0;
 $('#ftot').textContent=money(tp0);$('#fret').textContent=money(tp0-pd0);$('#tobe').textContent=money(pd0);$('#st-owe').textContent=money(io0);
 $('#st-bal').textContent=money(Math.abs(b0));$('#st-bal').style.color=b0>.005?'var(--warn)':b0<-.005?'var(--amtc)':'var(--mute)';
 $('#st-bl').textContent=b0>.005?'Net balance: friends owe me':b0<-.005?'Net balance: I owe friends':'Net balance: all settled';
 $('#frs').innerHTML=S.friends.length?S.friends.map(f=>{const tp=E.reduce((s,e)=>s+fshare(e,f),0),pd=E.reduce((s,e)=>s+owed(e,f),0),io=E.reduce((s,e)=>s+iowe(e,f),0),b=pd-io,k=E.filter(e=>inv(e,f)).length;
 return `<div class="row" data-fr="${esc(f)}"><div class="grow">${esc(f)}<small>${k} entr${k==1?'y':'ies'} · Spent ${money(tp)} · Returned ${money(tp-pd)}${io>.005?' · I owe '+money(io):''}</small></div><div class="amt" style="color:${b>.005?'var(--warn)':b<-.005?'var(--amtc)':'var(--mute)'}">${money(Math.abs(b))}<small style="display:block;font-weight:400;color:var(--mute)">${b>.005?'owes me':b<-.005?'I owe':'settled'}</small></div></div>`}).join(''):'<div class="sub">No friends added yet.</div>'}
function rType(){const E=S.entries;$('#tchips').innerHTML=['All',...Object.keys(CATS)].map(c=>`<button class="chip${c===tf?' on':''}" data-c="${c}">${c}</button>`).join('');
 const L=E.filter(e=>tf==='All'||e.cat===tf);$('#tl').textContent=tf+' · '+L.length+' entries';$('#tt').textContent=money(L.reduce((s,e)=>s+net(e),0));
 if(tf==='All'){const by={};L.forEach(e=>by[e.cat]=(by[e.cat]||0)+net(e));const mx=Math.max(1,...Object.values(by));
  $('#tlist').innerHTML='<div class="panel">'+(Object.entries(by).filter(([c,v])=>v>.005).sort((a,b)=>b[1]-a[1]).map(([c,v])=>`<div style="margin-bottom:10px"><div style="display:flex;justify-content:space-between"><span>${c}</span><b>${money(v)}</b></div><div style="height:8px;border-radius:4px;background:var(--line);margin-top:4px;overflow:hidden"><i style="display:block;height:100%;width:${v/mx*100}%;background:${CATS[c]}"></i></div></div>`).join('')||'<div class="sub">Nothing yet.</div>')+'</div><div class="sub" style="margin-top:8px">Tap a type above to see its full list.</div>'}
 else $('#tlist').innerHTML=grp(L)}
$('#hist').onclick=async ev=>{const b=ev.target.closest('button');if(!b)return;if(b.dataset.mv){moveEntry(+b.dataset.mv);return}const id=+(b.dataset.ed||b.dataset.dl),e=S.entries.find(x=>x.id===id);if(!e)return;const w=e.cat+' '+money(e.amt)+' on '+e.date;
 if(b.dataset.ed){if(await dlg('Edit this spend?\n'+w))edit(id)}else if(await dlg('Delete this spend?\n'+w+'\nThis cannot be undone.')){S.entries=S.entries.filter(x=>x.id!==id);save();render()}};
$('#dlist').onclick=$('#hist').onclick;
$('#tchips').onclick=e=>{if(e.target.dataset.c){tf=e.target.dataset.c;rType()}};
function openTypes(keep){const cnt=n=>S.entries.filter(e=>e.cat===n).length,ed=etype?S.types.find(t=>t.n===etype):null;
 $('#sheet').innerHTML=`<h1 style="margin:0;font-size:22px">Manage spend types</h1><div class="sub">Add your own types, edit a name or colour, or delete the ones you don’t use. 🔒 types are needed for splits and lending.</div><div style="max-height:30vh;overflow:auto;margin-top:6px">${S.types.map(t=>`<div class="row" style="cursor:default"><i class="dot" style="background:${t.c}"></i><div class="grow">${esc(t.n)}<small>${cnt(t.n)} spend${cnt(t.n)==1?'':'s'}</small></div>${LOCKED.includes(t.n)?'<span class="sub">🔒</span>':`<button class="ic" data-et="${esc(t.n)}" aria-label="Edit ${esc(t.n)}">${PEN}</button><button class="ic del" data-dt="${esc(t.n)}" aria-label="Delete ${esc(t.n)}">${BIN}</button>`}</div>`).join('')}</div><label for="tn">${ed?'Edit “'+esc(ed.n)+'”':'New type name'}</label><input id="tn" maxlength="24" placeholder="e.g. Fuel, Gym, Coffee" value="${esc(keep||'')}"><label>Colour</label><div class="chips">${PAL.map(c=>`<button class="chip" data-col="${c}" style="background:${c};width:34px;height:34px;padding:0;border:3px solid ${c===newCol?'var(--ink)':'transparent'}"></button>`).join('')}</div><div class="two"><button id="tadd" class="p">${ed?'Save changes':'Add type'}</button><button id="tcl">${ed?'Cancel edit':'Close'}</button></div>`;
 $('#modal').classList.add('show');
 $('#sheet').onclick=async ev=>{const b=ev.target.closest('button');if(!b)return;
  if(b.dataset.col){newCol=b.dataset.col;openTypes($('#tn').value);return}
  if(b.id==='tcl'){if(etype){etype=null;openTypes('')}else $('#modal').classList.remove('show');return}
  if(b.dataset.et){const t=S.types.find(x=>x.n===b.dataset.et);etype=t.n;newCol=t.c;openTypes(t.n);return}
  if(b.id==='tadd'){const n=$('#tn').value.trim();if(!n){toast('Type a name first.');return}
   if(S.types.some(t=>t.n.toLowerCase()===n.toLowerCase()&&t.n!==etype)){toast('That type already exists.');return}
   if(etype){const t=S.types.find(x=>x.n===etype),old=t.n;t.n=n;t.c=newCol;S.entries.forEach(e=>{if(e.cat===old)e.cat=n});if(cat===old)cat=n;if(tf===old)tf=n;if(owType===old)owType=n;etype=null;normTypes();save();drawCats();render();toast('Type updated');openTypes('');return}
   const i=S.types.findIndex(t=>LOCKED.includes(t.n));S.types.splice(i<0?S.types.length:i,0,{n,c:newCol});newCol=PAL[(PAL.indexOf(newCol)+1)%PAL.length];normTypes();save();drawCats();render();toast('Type added');openTypes('');return}
  if(b.dataset.dt){const n=b.dataset.dt,k=cnt(n);if(n==='Other'&&k){toast('“Other” still has spends. Edit them to another type first.');return}
   const ok=await dlg(`Delete type “${n}”?`+(k?`\n${k} spend${k==1?'':'s'} will move to “Other”.`:''),'Delete');
   if(ok){if(k&&!S.types.some(t=>t.n==='Other'))S.types.push({n:'Other',c:'#7DF9C2'});S.entries.forEach(e=>{if(e.cat===n)e.cat='Other'});S.types=S.types.filter(t=>t.n!==n);if(etype===n)etype=null;if(cat===n)cat=S.types[0]?S.types[0].n:'Other';if(tf===n)tf='All';normTypes();save();drawCats();render();toast('Type deleted')}openTypes('')}}}
const mlabel=mk=>new Date(+mk.slice(0,4),+mk.slice(5,7)-1,1).toLocaleDateString('en-GB',{month:'long',year:'numeric'});
function showType(c,mk){const all=c==='*',inM=e=>!mk||e.date.startsWith(mk);
 const L=S.entries.filter(e=>inM(e)&&(all?net(e)>.005:e.cat===c)).sort((a,b)=>b.date.localeCompare(a.date)||b.id-a.id);
 const tot=L.reduce((s,e)=>s+net(e),0),mt=S.entries.filter(inM).reduce((s,e)=>s+net(e),0),col=all?'#00E5FF':(CATS[c]||'#7DF9C2'),sc=mk?mlabel(mk):'All time';
 $('#sheet').innerHTML=`<h1 style="margin:0;font-size:22px"><i class="dot" style="display:inline-block;background:${col};margin-right:8px"></i>${all?'All my spends':esc(c)}</h1><div class="sub">${sc} · My spend <b>${money(tot)}</b>${all?'':' · '+(mt?(tot/mt*100).toFixed(1):0)+'% of '+(mk?'month':'total')} · ${L.length} entr${L.length==1?'y':'ies'} · average ${money(L.length?tot/L.length:0)}</div><div style="max-height:46vh;overflow:auto;margin-top:6px">`+(L.length?L.map(e=>`<div class="row" data-x="${e.id}"><i class="dot" style="background:${CATS[e.cat]||col}"></i><div class="grow">${dstr(e.date,{day:'numeric',month:'short',year:'numeric'})} · ${esc(e.cat)}${e.note?' · '+esc(e.note):''}<small>${e.fr.length?'with '+e.fr.map(esc).join(', '):''}${Math.abs(net(e)-e.amt)>.005?(e.fr.length?' · ':'')+'paid '+money(e.amt):''}</small></div><div class="amt">${money(net(e))}</div></div>`).join(''):'<div class="sub" style="padding:10px 0">No spends here yet.</div>')+`</div><div class="two">${mk?'<button id="bk">Back</button>':CUSTOM?'<button id="tm">Manage types</button>':''}<button id="cl" class="p">Close</button></div>`;
 $('#modal').classList.add('show');
 $('#sheet').onclick=ev=>{const r=ev.target.closest('[data-x]');if(r){$('#modal').classList.remove('show');edit(+r.dataset.x)}};
 $('#cl').onclick=()=>$('#modal').classList.remove('show');if(mk)$('#bk').onclick=()=>showMonth(mk);else if(CUSTOM)$('#tm').onclick=()=>openTypes()}
function showMonth(mk){const L=S.entries.filter(e=>e.date.startsWith(mk)&&net(e)>.005),by={},n={};L.forEach(e=>{by[e.cat]=(by[e.cat]||0)+net(e);n[e.cat]=(n[e.cat]||0)+1});
 const tot=L.reduce((s,e)=>s+net(e),0),it=Object.entries(by).sort((a,b)=>b[1]-a[1]);
 $('#sheet').innerHTML=`<h1 style="margin:0;font-size:22px">${mlabel(mk)}</h1><div class="sub">My spend <b>${money(tot)}</b> · ${L.length} entr${L.length==1?'y':'ies'} · ${it.length} type${it.length==1?'':'s'}. Tap a type to see its spends.</div><div style="max-height:46vh;overflow:auto;margin-top:6px">`+(it.length?it.map(([c,v])=>`<div class="row" data-tc="${esc(c)}"><i class="dot" style="background:${CATS[c]||'#7DF9C2'}"></i><div class="grow">${esc(c)}<small>${(v/tot*100).toFixed(1)}% · ${n[c]} spend${n[c]==1?'':'s'}</small></div><div class="amt">${money(v)}</div></div>`).join(''):'<div class="sub" style="padding:10px 0">No spends in this month.</div>')+`</div><div class="two"><button id="cl" class="p">Close</button></div>`;
 $('#modal').classList.add('show');
 $('#sheet').onclick=ev=>{const r=ev.target.closest('[data-tc]');if(r)showType(r.dataset.tc,mk)};
 $('#cl').onclick=()=>$('#modal').classList.remove('show')}
function rDash(){const E=S.entries,by={},cnt={},mon={};
 Object.keys(CATS).forEach(c=>{if(!HIDE.includes(c)){by[c]=0;cnt[c]=0}});
 E.forEach(e=>{const v=net(e);if(v>.005){by[e.cat]=(by[e.cat]||0)+v;cnt[e.cat]=(cnt[e.cat]||0)+1;const m=e.date.slice(0,7);mon[m]=(mon[m]||0)+v}});
 const items=Object.entries(by).sort((a,b)=>b[1]-a[1]),tot=items.reduce((s,[,v])=>s+v,0),nz=items.filter(([,v])=>v>.005),top=nz[0];
 const ds=E.filter(e=>net(e)>.005).map(e=>e.date).sort(),first=ds[0],since=first?Math.floor((new Date(todayS())-new Date(first))/864e5)+1:0,thisM=mon[todayS().slice(0,7)]||0;
 const ms=Object.entries(mon).sort((a,b)=>b[0].localeCompare(a[0])),mmax=Math.max(1,...Object.values(mon)),best=Object.entries(mon).sort((a,b)=>b[1]-a[1])[0];
 const col=c=>CATS[c]||'#7DF9C2',R=72,C=2*Math.PI*R;let off=0;
 const segs=nz.map(([c,v])=>{const len=v/tot*C,g=nz.length>1?3:0;const x=`<circle data-t="${esc(c)}" cx="100" cy="100" r="${R}" fill="none" stroke="${col(c)}" stroke-width="16" stroke-dasharray="${Math.max(len-g,.5)} ${C}" stroke-dashoffset="${-off}" transform="rotate(-90 100 100)" style="cursor:pointer;filter:drop-shadow(0 0 5px ${col(c)})"/>`;off+=len;return x}).join('');
 const hero=`<div class="glass" id="dhero" style="text-align:center;cursor:pointer"><small>Total spent on me · up to now</small><div style="font-size:34px;font-weight:800;color:#fff;margin:4px 0;text-shadow:0 0 14px #00E5FF">${money(tot)}</div><small>${first?'since '+dstr(first,{day:'numeric',month:'short',year:'numeric'})+' · '+since+' days':'No spends yet'} · tap to see all</small></div>`;
 const kp=`<div class="kp"><div class="glass"><small>This month so far</small><b>${money(thisM)}</b></div><div class="glass"><small>Daily average</small><b>${money(tot/Math.max(1,since))}</b></div><div class="glass"><small>Entries</small><b>${E.filter(e=>net(e)>.005).length}</b></div><div class="glass"><small>Highest month</small><b>${best?mlabel(best[0]).split(' ')[0].slice(0,3)+' · '+money(best[1]):'—'}</b></div></div>`;
 const months=ms.length?ms.map(([k,v])=>`<div class="mrow" data-mk="${k}"><div class="mt"><span>${mlabel(k)}</span><b>${money(v)}</b></div><div class="lb"><i style="width:${v/mmax*100}%;background:linear-gradient(90deg,#00E5FF55,#7B5CFF);box-shadow:0 0 10px #7B5CFF88"></i></div></div>`).join(''):'<div class="sub" style="padding:6px 0">No months yet.</div>';
 const donut=tot>0?`<div class="glass" style="text-align:center"><svg viewBox="0 0 200 200" width="100%" style="max-width:250px"><circle cx="100" cy="100" r="${R}" fill="none" stroke="#12304a" stroke-width="16"/>${segs}<text x="100" y="92" text-anchor="middle" fill="#7fb7cc" font-size="9" letter-spacing="2">TOP TYPE</text><text x="100" y="116" text-anchor="middle" fill="#fff" font-size="17" font-weight="700" style="filter:drop-shadow(0 0 6px #00E5FF)">${esc(top[0].slice(0,12))}</text><text x="100" y="136" text-anchor="middle" fill="#00E5FF" font-size="12" letter-spacing="2">${(top[1]/tot*100).toFixed(0)}%</text></svg></div>`:'';
 const tiles=items.map(([c,v])=>{const p=tot?v/tot*100:0,k=col(c),n=cnt[c]||0;return `<button class="tile" data-t="${esc(c)}" style="--c:${k};opacity:${v>.005?1:.55}"><span class="tn"><i class="ld" style="background:${k};box-shadow:0 0 8px ${k}"></i>${esc(c)}</span><b>${money(v)}</b><small>${p.toFixed(1)}% · ${n} spend${n==1?'':'s'}</small><div class="lb"><i style="width:${p}%;background:linear-gradient(90deg,${k}55,${k});box-shadow:0 0 10px ${k}88"></i></div></button>`}).join('');
 const FP=E.reduce((s,e)=>s+owedT(e),0),FO=E.reduce((s,e)=>s+ioweT(e),0),FB=FP-FO,FC=`<div class="glass" id="dfr" style="margin-top:10px;cursor:pointer"><small>With friends · balance to settle</small><div style="font-size:26px;font-weight:800;margin:4px 0;color:${FB>.005?'#33FF99':FB<-.005?'#FF9F6B':'#fff'}">${FB>.005?'+ ':FB<-.005?'− ':''}${money(Math.abs(FB))}</div><small>${FB>.005?'Plus: friends owe me':FB<-.005?'Minus: I owe friends':'All settled'}</small><div style="display:flex;justify-content:space-between;margin-top:8px;font-size:13px"><span>They owe me ${money(FP)}</span><span>I owe ${money(FO)}</span></div></div>`;
 $('#dbody').innerHTML=hero+FC+kp+`<h3>Month by month · tap a month</h3><div class="glass">${months}</div><h3>Type wise · all time · tap to open</h3>`+donut+`<div class="tiles" style="margin-top:10px">${tiles}</div><button class="chip" id="dmg" style="margin-top:10px;background:transparent;border-color:#1b3a57;color:#9be9ff">⚙ Add / edit / delete types</button>`}
$('#dbody').onclick=ev=>{if(ev.target.closest('#dfr')){go('fr');return}const t=ev.target.closest('[data-t]');if(t){showType(t.dataset.t);return}const m=ev.target.closest('[data-mk]');if(m){showMonth(m.dataset.mk);return}if(ev.target.closest('#dhero'))showType('*');else if(ev.target.closest('#dmg'))openTypes()};
function render(){({cal:rCal,add:()=>{},fr:rFr,hist:rHist,type:rType,dash:rDash,appr:rAppr,data:rData})[view]()}
document.addEventListener('click',ev=>{const r=ev.target.closest('[data-e]');if(r)edit(+r.dataset.e)});
function ask(e){$('#sheet').onclick=null;
 $('#sheet').innerHTML=`<h1 style="margin:0;font-size:22px">Was this split?</h1><div class="sub">${esc(e.cat)}${e.note?' · '+esc(e.note):''} on ${e.date}</div><div class="panel" style="margin:12px 0;padding:12px"><b style="font-size:28px">${money(e.amt)}</b></div>
 <label>Which friends shared it?</label><div id="mp"></div>
 <div class="two"><button id="yes" class="p">Yes, split</button><button id="no">No, mine only</button></div>
 <div class="two"><button id="later" style="font-weight:400">Ask again later</button></div>`;
 $('#modal').classList.add('show');
 let sf=[...e.fr];pick($('#mp'),sf);
 $('#yes').onclick=()=>{if(!sf.length){toast('Pick at least one friend.');return}e.fr=[...sf];e.split=sf.length+1;e.paid=[];e.paidOn={};e.hid=[];e.pay={};fin()};
 $('#no').onclick=()=>{e.split=1;e.fr=[];fin()};
 $('#later').onclick=()=>{snooze=Date.now()+30*6e4;$('#modal').classList.remove('show')};
 function fin(){save();$('#modal').classList.remove('show');render();setTimeout(check,200)}}
function check(){if(Date.now()<snooze||$('#modal').classList.contains('show'))return;
 const n=new Date(),t=todayS(),[h,mi]=ROOT.remind.split(':').map(Number),due=n.getHours()*60+n.getMinutes()>=h*60+mi;
 const p=S.entries.filter(e=>e.split===0&&!isL(e)&&!isW(e)&&(e.date<t||(e.date===t&&due)));
 if(!p.length)return;
 ask(p[0])}
function toast(m){let t=$('#toast');if(!t){t=document.createElement('div');t.id='toast';t.style.cssText='position:fixed;left:50%;bottom:calc(24px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);background:var(--ink);color:var(--bg);padding:11px 16px;border-radius:12px;z-index:20;max-width:86%;font-size:15px;display:none';document.body.appendChild(t)}t.textContent=m;t.style.display='block';clearTimeout(t._h);t._h=setTimeout(()=>t.style.display='none',3500)}
function dlg(msg,ok){return new Promise(res=>{$('#sheet').onclick=null;$('#sheet').innerHTML=`<div style="white-space:pre-line;font-size:17px">${esc(msg)}</div><div class="two"><button id="dn">Cancel</button><button id="dy" class="p">${ok||'OK'}</button></div>`;$('#modal').classList.add('show');$('#dn').onclick=()=>{$('#modal').classList.remove('show');res(false)};$('#dy').onclick=()=>{$('#modal').classList.remove('show');res(true)}})}
const setSync=t=>{$('#sync').textContent=t};
function push(){if(!ref)return;if(!ROOT.synced){pull();return}clearTimeout(pt);setSync('Syncing…');pt=setTimeout(()=>send().catch(e=>setSync('Not synced yet, saved on this device'+why(e))),700)}
const base=v=>v===undefined?HOST.store.get('base')||0:HOST.store.set('base',v);
let sending=null;
function send(){if(sending)return sending.then(send,send);const ts=ROOT.ts||Date.now();
 sending=HOST.api('save',{json:JSON.stringify(ROOT),ts,base:base()}).then(d=>{if(ROOT.ts!==ts)return;
  if(d.json){const R=toRoot(JSON.parse(d.json));R.synced=true;adopt(R)}
  base(d.ts);HOST.store.del('dirty');setSync('Synced on all your devices')}).finally(()=>{sending=null});return sending}
function adopt(R){R=toRoot(R);const keep=ROOT.active;ROOT=R;if(R.menus.some(m=>m.id===keep))ROOT.active=keep;useMenu(ROOT.active,true);
 HOST.store.set('data',ROOT);
 updWs();render();ui()}
const why=e=>e&&e.message?' · '+e.message:'';
const blank=R=>!R.menus.some(m=>m.data.entries.length||m.data.friends.length);
let PEND=[];
function onRemote(d){if(Array.isArray(d&&d.pending))setPend(d.pending);if(!d||typeof d.json!=='string'){setSync('Sync unavailable, saved on this device');return}
 if(!d.json){if(blank(ROOT)){setSync('Connected. No saved spends yet');return}ROOT.synced=true;save();return}
 let R;try{R=toRoot(JSON.parse(d.json))}catch(e){setSync('The data file in Drive could not be read. Nothing was changed');return}
 if(blank(ROOT)&&!blank(R)){R.synced=true;adopt(R);base(R.ts);setSync('Synced on all your devices');return}
 if(!ROOT.synced){const lm=curMenu().data;if(lm.entries.length){const rm=R.menus.find(m=>m.id===ROOT.active)||R.menus[0],ids=new Set(rm.data.entries.map(e=>e.id));lm.entries.forEach(e=>{if(!ids.has(e.id))rm.data.entries.push(e)});rm.data.friends=[...new Set([...rm.data.friends,...lm.friends])]}base(R.ts);R.synced=true;R.ts=Math.max(Date.now(),R.ts+1);adopt(R);HOST.store.set('dirty',1);push()}
 else if(HOST.store.get('dirty')&&(d.saved||0)<=base())push()
 else if((R.ts||0)>(ROOT.ts||0)){R.synced=true;adopt(R);base(R.ts);HOST.store.del('dirty');setSync('Synced on all your devices')}
 else if((R.ts||0)<(ROOT.ts||0))push();else{base(R.ts);setSync('Synced on all your devices')}}
function pull(){if(!ref)return;HOST.api('load').then(onRemote,e=>setSync('Sync unavailable, saved on this device'+why(e)))}
function startSync(){ref=true;setSync('Syncing…');pull();setInterval(()=>{if(!document.hidden)pull()},HOST.syncSeconds*1000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)pull()});window.addEventListener('online',pull)}
async function signOut(all){$('#drawer').classList.remove('show');
 if(HOST.store.get('dirty')){clearTimeout(pt);try{if(!ROOT.synced)throw 0;await send()}catch(e){if(!await dlg('Your latest changes have not reached Google Drive yet. If you sign out now, they will be lost.','Sign out anyway'))return}}
 else if(!await dlg(all?'Sign out on every device?':'Sign out on this device? Your spends stay safe in Google Drive.','Sign out'))return;
 try{await window.endDailySpend(all)}catch(e){toast('Could not sign out everywhere. '+e.message)}}
$('#d-out').onclick=()=>signOut(false);$('#d-all').onclick=()=>signOut(true);
function toRoot(R){R=isObj(R)?R:{};if(Array.isArray(R.menus))R.menus=R.menus.filter(isObj);
 if(!Array.isArray(R.menus)||!R.menus.length){const d=Array.isArray(R.entries)?R:{entries:[],friends:[]};
  R={menus:[{id:'m1',name:HOST.firstMenu,cur:HOST.firstCurrency,data:d}],active:'m1',remind:d.remind,morn:d.morn,night:d.night,lr:d.lr,ts:d.ts||0,synced:d.synced};
  ['remind','morn','night','lr','ts','synced'].forEach(k=>{delete d[k]})}
 R.remind=R.remind||'21:00';R.morn=R.morn||'09:00';R.night=R.night||'21:00';R.lr=R.lr||{};
 R.menus.forEach(m=>{m.data=isObj(m.data)?m.data:{};const D=m.data;D.entries=(Array.isArray(D.entries)?D.entries:[]).filter(isObj);D.friends=Array.isArray(D.friends)?D.friends.filter(Boolean):[];if(Array.isArray(D.types))D.types=D.types.filter(t=>isObj(t)&&t.n);D.entries.forEach(cleanE);m.cur=m.cur||'AED';m.name=m.name||'Menu'});
 if(!R.menus.some(m=>m.id===R.active))R.active=R.menus[0].id;
 return R}
function cleanE(e){e.amt=Number(e.amt)||0;e.cat=e.cat||'Other';if(!/^\d{4}-\d\d-\d\d$/.test(e.date||''))e.date=ymd(new Date(e.id>1e12?e.id:Date.now()));['fr','paid','hid'].forEach(k=>{if(!Array.isArray(e[k])&&(k!=='paid'||e[k]))e[k]=[]});if(!isObj(e.pay))e.pay={}}
function curMenu(){return ROOT.menus.find(m=>m.id===ROOT.active)||ROOT.menus[0]}
function CUR(){return curMenu().cur}
function useMenu(id,mig){ROOT.active=id;S=curMenu().data;S.entries.forEach(fixE);if(mig)S.entries.forEach(migPay);normTypes()}
function updWs(){const m=curMenu();$('#wsb').textContent=m.name+' · '+m.cur+' ▾';$('#calnote').textContent='Each date shows only your own spend (your share), in '+m.cur+'.'}
function switchMenu(id){useMenu(id,true);editId=null;selF=[];splitV=0;tf='All';cat=CATS['Food']?'Food':Object.keys(CATS)[0];selDay=todayS();cy=new Date().getFullYear();cm=new Date().getMonth();$('#hs').value='';save();resetForm();go('add')}
function openMenus(k){const ed=ewid?ROOT.menus.find(m=>m.id===ewid):null,kn=k?k[0]:(ed?ed.name:''),kc=k?k[1]:(ed?ed.cur:'');
 $('#sheet').innerHTML=`<h1 style="margin:0;font-size:22px">My menus</h1><div class="sub">Each menu has its own spends, friends, types and currency. Tap a menu to open it.</div><div style="max-height:30vh;overflow:auto;margin-top:6px">${ROOT.menus.map(m=>{const n=m.data.entries.length;return `<div class="row" data-sw="${m.id}"><i class="dot" style="background:${m.id===ROOT.active?'#33FF99':'var(--line)'}"></i><div class="grow">${esc(m.name)} · ${esc(m.cur)}${m.id===ROOT.active?' (open now)':''}<small>${n} entr${n==1?'y':'ies'}</small></div><button class="ic" data-ew="${m.id}" aria-label="Edit menu">${PEN}</button>${ROOT.menus.length>1?`<button class="ic del" data-dw="${m.id}" aria-label="Delete menu">${BIN}</button>`:''}</div>`}).join('')}</div><label for="wn">${ed?'Edit menu':'Add another menu'}</label><input id="wn" maxlength="24" placeholder="Menu name (you choose)" value="${esc(kn)}"><label for="wc">Currency</label><input id="wc" maxlength="8" placeholder="Currency (you choose, e.g. INR)" value="${esc(kc)}"><div class="two"><button id="wadd" class="p">${ed?'Save changes':'Add menu'}</button><button id="wcl">${ed?'Cancel edit':'Close'}</button></div>`;
 $('#modal').classList.add('show');
 $('#sheet').onclick=async ev=>{const b=ev.target.closest('button'),r=ev.target.closest('[data-sw]');
  if(b&&b.id==='wcl'){if(ewid){ewid=null;openMenus()}else $('#modal').classList.remove('show');return}
  if(b&&b.dataset.ew){ewid=b.dataset.ew;openMenus();return}
  if(b&&b.dataset.dw){const m=ROOT.menus.find(x=>x.id===b.dataset.dw),n=m.data.entries.length;
   const ok=await dlg(`Delete menu “${m.name}”?\n${n} entr${n==1?'y':'ies'} and its friends will be removed. This cannot be undone.`,'Delete');
   if(ok){ROOT.menus=ROOT.menus.filter(x=>x.id!==m.id);if(ewid===m.id)ewid=null;if(ROOT.active===m.id)switchMenu(ROOT.menus[0].id);else{save();updWs();render()}toast('Menu deleted')}
   openMenus();return}
  if(b&&b.id==='wadd'){const n=$('#wn').value.trim(),c=$('#wc').value.trim();
   if(!n||!c){toast('Enter a menu name and a currency.');return}
   if(ROOT.menus.some(x=>x.id!==ewid&&x.name.toLowerCase()===n.toLowerCase())){toast('A menu with that name already exists.');return}
   if(ewid){const m=ROOT.menus.find(x=>x.id===ewid);m.name=n;m.cur=c;ewid=null;save();updWs();render();ui();toast('Menu updated');openMenus();return}
   const id='m'+Date.now();ROOT.menus.push({id,name:n,cur:c,data:{entries:[],friends:[]}});switchMenu(id);$('#modal').classList.remove('show');toast('Menu added');return}
  if(!b&&r){switchMenu(r.dataset.sw);$('#modal').classList.remove('show')}}}
$('#wsb').onclick=()=>{ewid=null;openMenus()};
function rHist(){const raw=$('#hs').value.trim(),q=raw.toLowerCase().split(/\s+/).filter(Boolean);
 const hay=e=>[e.note||'',e.cat,e.fr.join(' '),String(e.amt),e.date,dstr(e.date,{day:'numeric',month:'short',year:'numeric'}),dstr(e.date,{month:'long'}),Object.values(e.paidOn||{}).join(' ')+' '+Object.values(e.pay||{}).reduce((a,l)=>a.concat(l),[]).map(p=>(p.n||'')+' '+(p.d||'')).join(' '),isO(e)?'i owe taken':'',isL(e)?'lent sent':'',e.fr.length?'friend friends split':''].join(' ').toLowerCase();
 const L=q.length?S.entries.filter(e=>{const h=hay(e);return q.every(w=>h.includes(w))}):S.entries;
 const TA=L.reduce((s,e)=>s+e.amt,0),TM=L.reduce((s,e)=>s+net(e),0);
 $('#hcnt').innerHTML=(q.length?'<b>'+esc(raw)+'</b> · '+L.length+' result'+(L.length==1?'':'s'):'All entries · '+L.length)+'<div style="font-size:20px;font-weight:800;margin-top:2px">'+money(TA)+'</div><div class="sub">Total amount of these entries</div><div class="sub" style="margin-top:2px">My own spend in them: <b>'+money(TM)+'</b></div>';
 $('#hist').innerHTML=L.length||!q.length?grp(L,true):'<div class="sub" style="padding:10px 0">Nothing matches your search.</div>'}
$('#hs').oninput=()=>rHist();
const MV='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 3l4 4-4 4"/><path d="M3 7h18"/><path d="M7 21l-4-4 4-4"/><path d="M21 17H3"/></svg>';
function fillNotes(){const c={};S.entries.forEach(e=>{const n=(e.note||'').trim();if(!n)return;const k=n.toLowerCase();if(!c[k])c[k]={n:n,c:0,d:''};c[k].c++;if(e.date>=c[k].d){c[k].d=e.date;c[k].n=n}});
 $('#notelist').innerHTML=Object.keys(c).map(k=>c[k]).sort((a,b)=>b.c-a.c||b.d.localeCompare(a.d)).slice(0,300).map(x=>'<option value="'+esc(x.n)+'"></option>').join('')}
function moveEntry(id,tid,amt){const e=S.entries.find(x=>x.id==id);if(!e)return;const others=ROOT.menus.filter(m=>m.id!==ROOT.active);
 $('#sheet').onclick=null;
 if(!others.length){$('#sheet').innerHTML=`<h1 style="margin:0;font-size:22px">Move to another menu</h1><div class="sub" style="margin-top:6px">You have only one menu. Add another menu first, then you can move spends between them.</div><div class="two"><button id="mvc">OK</button><button id="mvm" class="p">Add a menu</button></div>`;
  $('#modal').classList.add('show');$('#mvc').onclick=()=>$('#modal').classList.remove('show');$('#mvm').onclick=()=>{ewid=null;openMenus()};return}
 const tm=others.find(m=>m.id===tid)||others[0];if(amt===undefined||isNaN(amt))amt=e.amt;
 $('#sheet').innerHTML=`<h1 style="margin:0;font-size:22px">Move to another menu</h1><div class="sub" style="margin-top:6px">${esc(e.cat)}${e.note?' · '+esc(e.note):''} · ${dstr(e.date,{day:'numeric',month:'short',year:'numeric'})} · ${CUR()} ${fmtN(e.amt)}</div><label>Move to</label><div class="chips">${others.map(m=>`<button class="chip${m.id===tm.id?' on':''}" data-mt="${m.id}">${esc(m.name)} · ${esc(m.cur)}</button>`).join('')}</div><label for="mva">Amount in ${esc(tm.cur)}</label><input id="mva" type="number" inputmode="decimal" value="${amt}"><div class="sub" style="margin-top:6px">It starts with the same number. Change it if you converted the amount, for example AED to INR.${e.fr.length?' Friends on this spend are added to '+esc(tm.name)+' too, with their payments.':''}</div><div class="two"><button id="mvx">Cancel</button><button id="mvy" class="p">Move</button></div>`;
 $('#modal').classList.add('show');
 $('#sheet').onclick=ev=>{const b=ev.target.closest('[data-mt]');if(b)moveEntry(id,b.dataset.mt,parseFloat($('#mva').value))};
 $('#mvx').onclick=()=>$('#modal').classList.remove('show');
 $('#mvy').onclick=()=>{const na=parseFloat($('#mva').value);if(isNaN(na)||na<0||(na===0&&!tbc(e))){toast('Enter the amount for '+tm.name+'.');return}
  const old=e.amt,ratio=old>0?na/old:1,ne=JSON.parse(JSON.stringify(e));ne.amt=na;
  const td=tm.data;td.entries=td.entries||[];td.friends=td.friends||[];
  const map={};ne.fr.forEach(f=>{const ex=td.friends.find(x=>x.toLowerCase()===f.toLowerCase());map[f]=ex||f;if(!ex)td.friends.push(f);if(S.phones&&S.phones[f]){td.phones=td.phones||{};if(!td.phones[map[f]])td.phones[map[f]]=S.phones[f]}});
  const mk=o=>{const r={};Object.keys(o||{}).forEach(k=>{r[map[k]||k]=o[k]});return r};
  ne.fr=ne.fr.map(f=>map[f]);ne.paid=(ne.paid||[]).map(f=>map[f]||f);ne.hid=(ne.hid||[]).map(f=>map[f]||f);ne.paidOn=mk(ne.paidOn);ne.pay=mk(ne.pay);
  if(old>0&&Math.abs(ratio-1)>1e-9)Object.keys(ne.pay).forEach(k=>{ne.pay[k]=ne.pay[k].map(p=>({a:Math.round(p.a*ratio*100)/100,d:p.d,n:p.n}))});
  if(td.entries.some(x=>x.id===ne.id))ne.id=Date.now();
  if(Array.isArray(td.types)&&!td.types.some(t=>t.n===ne.cat))td.types.push({n:ne.cat,c:CATS[e.cat]||'#9DB2C8'});
  S.entries=S.entries.filter(x=>x.id!==e.id);td.entries.push(ne);syncPaid(ne);
  if(editId===e.id){editId=null;resetForm()}
  save();render();$('#modal').classList.remove('show');toast('Moved to '+tm.name)}}
$('#mvbtn').onclick=()=>moveEntry(editId);
$('#date').value=todayS();S.entries.forEach(migPay);ui();go(HOST.screen);check();startSync();setInterval(check,30000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden){render();check()}});
};
