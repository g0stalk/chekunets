"use strict";
const $=q=>document.querySelector(q);
const panel=$('#panel'),dialog=$('#dialog'),board=$('#board');
const esc=x=>String(x).replace(/[&<>"']/g,v=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[v]));
const codeFrom=v=>v.trim().toUpperCase().split('#').pop().replace(/[\s-]/g,'');
const formatCode=v=>v;
let invite=codeFrom(location.hash).slice(0,6),tab=invite?'join':'create',color=storage.get('user')?.color||0,nickname=storage.get('user')?.name||'',sound=storage.get('sound')!==false,localNames=['','','','','',''],count=4,toastTimer,ctx;
function notify(msg){
 const dest=dialog.open?$('#dialog .error'):$('#toast');
 if(!dest)return;
 dest.textContent=msg;clearTimeout(toastTimer);
 toastTimer=setTimeout(()=>dest.textContent='',3600);
}
let diceSource=null;
function audioContext(){
 if(!sound||document.hidden)return null;
 try{
  ctx??=new (window.AudioContext||window.webkitAudioContext)();
  if(ctx.state==='suspended'||ctx.state==='interrupted')ctx.resume().catch(()=>{});
  return ctx;
 }catch{return null}
}
function tick(){
 const ac=audioContext();
 if(!ac)return;
 try{
  const o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime;
  o.type='sine';o.frequency.value=400;
  o.frequency.exponentialRampToValueAtTime(250,t+.08);
  g.gain.setValueAtTime(.055,t);g.gain.exponentialRampToValueAtTime(.0001,t+.14);
  o.connect(g);g.connect(ac.destination);o.start();o.stop(t+.15);
 }catch{}
}
function stopDiceSound(){
 const src=diceSource;
 diceSource=null;
 if(src){try{src.stop();src.disconnect()}catch{}}
}
function playDiceSound(plan,short=false){
 stopDiceSound();
 const ac=audioContext();
 if(!ac)return;
 try{
  const channels=diceFX.synthesize(plan,short);
  const buffer=ac.createBuffer(2,channels[0].length,diceFX.rate);
  channels.forEach((samples,i)=>buffer.copyToChannel(samples,i));
  const src=ac.createBufferSource();
  src.buffer=buffer;src.connect(ac.destination);
  src.onended=()=>{
   src.disconnect();
   if(diceSource===src)diceSource=null;
  };
  diceSource=src;src.start();
 }catch{stopDiceSound()}
}
const btn=(a,txt,cls='secondary',extra='')=>`<button type="button" class="${cls}" data-do="${a}" ${extra}>${txt}</button>`;
const ib=(a,k,title)=>btn(a,icon(k),'',`title="${title}" aria-label="${title}"`);
const cmd=(a,txt,cls='primary',more='')=>btn('cmd',txt,cls,'data-cmd="'+a+'" '+more);
function nav(){
 $('#nav').innerHTML=(S?roomChat.button():'')+(S&&!S.local?voice.button():'')+btn('help',icon('book')+'<span>Как играть</span>','help')+ib('sound',sound?'sound':'mute',sound?'Выключить звук':'Включить звук')+ib('zoom','zoom','Увеличить поле')+ib('full','expand','На весь экран')+(S?ib('menu','menu','Меню партии'):'');
 roomChat.sync();voice.sync();
}
// An inspection belongs to the viewer. Incoming game revisions can change
// its content, but must never dismiss it or open one the viewer already closed.
let inspection=null;
function modal(title,content,view=null){
 const refreshing=dialog.open&&view&&view===inspection;
 const scroll=refreshing?dialog.scrollTop:0;
 const focused=refreshing?document.activeElement?.dataset:null;
 inspection=view;
 if(!refreshing||view.content!==content){
  dialog.innerHTML='<div class="between dialogtitle"><h2>'+esc(title)+'</h2>'+btn('close',icon('close'),'x','aria-label="Закрыть"')+'</div>'+
   (view?'<div class="viewTurn" role="status"></div>':'')+
   '<div class="col">'+content+'</div><div class="error" role="alert"></div>';
  if(view){view.room=room;view.content=content}
  if(!dialog.open)dialog.showModal();
  if(focused?.do){
   const buttons=[...dialog.querySelectorAll('button[data-do]')];
   const same=buttons.find(({dataset:d})=>d.do===focused.do&&d.i===focused.i&&d.cmd===focused.cmd);
   (same||buttons[0])?.focus({preventScroll:true});
  }
 }
 if(view&&S&&!S.local&&S.phase!=='lobby'&&!finished(S)){
  const a=actor(S),status=dialog.querySelector('.viewTurn');
  const message=allowed(a)?({trade:'Вам предложили обмен',auction:'Ваш ответ на аукционе',debt:'Вам нужно погасить долг'})[S.phase]||'Ваш ход':
   (S.phase==='auction'||S.phase==='trade'?'Отвечает · ':'Ходит · ')+S.players[a].name;
  if(status.textContent!==message)status.textContent=message;
  status.classList.toggle('mine',allowed(a));
 }
 dialog.scrollTop=scroll;
}
function refreshDialog(){
 const view=inspection;
 if(dialog.open&&view&&S&&room===view.room&&S.phase!=='lobby'&&!finished(S)){
  if(view.tile!=null)return tileInfo(view.tile,view);
  if(view.player!=null){
   const i=S.players.findIndex(p=>p.id===view.player);
   if(i>=0)return bag(i,view);
  }
  if(view.card!=null)return cardInfo(view.card,view);
  if(view.deck)return deckInfo(view.deck,view);
 }
 inspection=null;
 if(dialog.open)dialog.close();
}
function render(){
 stopMotion();
 refreshDialog();nav();
 board.innerHTML=boardHTML(S,!S&&!link);
 document.body.classList.toggle('playing',!!S&&S.phase!=='lobby');
 fitLabels(board);
 if(!S&&!link)home();
 else if(!S||S.phase==='lobby')waiting();
 else gameUI();
 statusLine()
}
function picker(){
 return '<div class="picker">'+names.map((n,i)=>btn('pick',pawn(i),color===i?'selected':'',`data-i="${i}" aria-label="${n} фишка" aria-pressed="${color===i}"`)).join('')+'</div>'
}
function home(){
 const join=tab==='join',last=storage.get('recent');
 panel.innerHTML=`<div class="box setup">
 <h1>Игра с друзьями</h1>
 <div class="row meta">${icon('users')}2–6 игроков<span class="sep"></span>${icon('globe')}Онлайн</div>
 ${last&&(!invite||invite===last.room)?btn('resume',icon('time')+(finished(last)?'Посмотреть итоги':last.local?'Продолжить на одном экране':last.phase==='lobby'?'Вернуться за стол':'Продолжить партию'),'secondary resume'):''}
 <div class="tabs">${btn('create','Создать игру',join?'':'chosen')}${btn('join','Войти по коду',join?'chosen':'')}</div>
 <form id="setup">
 <div class="formgroup"><label for="name">Ваше имя</label><div class="field">${icon('user')}<input id="name" name="name" required maxlength="18" autocomplete="off" placeholder="Введите имя" value="${esc(nickname)}"></div></div>
 ${join?`<div class="formgroup"><label for="code">Код стола</label><input id="code" placeholder="Вставьте код или ссылку" autocomplete="off" required value="${esc(formatCode(invite))}" spellcheck="false" autocapitalize="characters"></div>`:''}
 <div class="formgroup"><span class="label">Выберите фишку</span>${picker()}</div>
 <button class="primary create" type="submit">${icon(join?'link':'plus')}${join?'Присоединиться':'Создать стол'}</button>
 </form>
 ${btn('local',icon('local')+'Играть на одном экране','local')}
 </div>`;
}
function local(){
 modal('На одном экране',`<div><div class="label">Количество игроков</div><div class="tabs counts">${[2,3,4,5,6].map(i=>btn('count',i,count===i?'chosen':'','data-i="'+i+'"')).join('')}</div></div>
 ${localNames.slice(0,count).map((n,i)=>`<div class="row person">${pawn(i)}<input aria-label="Имя игрока ${i+1}" class="localname" maxlength="18" placeholder="Игрок ${i+1}" value="${esc(n)}"></div>`).join('')}
 ${btn('localstart',icon('dice')+'Начать игру','primary')}`);
}
function statusLine(){
 roomChat.sync();voice.sync();
 const el=$('#status');
 if(el)el.textContent=S?.local?'На одном экране':online?'В сети':S?'Связь потеряна. Переподключаемся…':'Ждём ответ сервера…';
 document.querySelectorAll('[data-peer]').forEach(x=>{x.hidden=!!peers[x.dataset.peer]&&Date.now()-peers[x.dataset.peer]<29000});
 const start=$('[data-cmd="start"]');if(start)start.disabled=!online||!S||S.players.length<2;
 const note=$('#networkHint');
 if(note){
  const slow=Date.now()-networkSince>14000;
  note.textContent=!online&&slow?'Восстанавливаем соединение…':'';
 }

}
const invitation=()=>`<div class="invite"><div class="between"><b>Код стола</b>${btn('copy',icon('copy')+'Копировать','textlink')}</div><div class="code">${esc(formatCode(room))}</div>
${location.protocol.startsWith('http')?btn('link',icon('link')+'Скопировать ссылку','secondary'):''}</div>`;
function waiting(){
 const n=S?.players.length||0;
 panel.innerHTML=`<div class="box col">
 <h2>${S?'Пригласите друзей':'Подключение'}</h2><p id="status"></p><div id="networkHint" class="error"></div>
 ${S?invitation()+'<div class="between"><h3>Игроки</h3><span>'+n+' / 6</span></div>'+playersList(true):''}
 <p class="info">${!S?'Подключаемся к игре.':host?'Отправьте друзьям ссылку или назовите код стола. Начните партию, когда все соберутся.':'Ведущий начнёт партию, когда все соберутся.'}</p>
 ${host?cmd('start',icon('dice')+'Начать игру','primary',n<2?'disabled':''):''}
 ${btn('leave',S?'Выйти из-за стола':'Отменить','sub')}
 </div>`;
}
function playersList(lobby){
 return '<div class="list">'+S.players.map((p,i)=>{
 const mine=!S.local&&me===p.id;
 const badge=mine?'вы':i===0&&!S.local?'ведущий':'';
 const details=lobby?'':`<small>${p.out?'Банкрот':p.jail?'Изолятор':tiles[p.pos].name} · ${own(S,i).length} влад.</small>`;
 const row=btn(lobby?'noop':'bag',pawn(p.color)+`<span class="name">${esc(p.name)} ${badge?'<em>'+badge+'</em>':''}${details}</span>`+
 (!lobby&&!p.out?`<strong>${money(p.cash)}</strong>`:'')+
 (!S.local&&!mine?`<i class="offline" title="Нет связи" data-peer="${esc(p.id)}" hidden></i>`:''),'person '+(i===actor(S)&&!lobby&&!finished(S)?'active':'')+(p.out?' out':''),'data-i="'+i+'"'+(lobby?' disabled':''));
 if(lobby&&host&&i!==0)return '<div class="between">'+row+btn('remove',icon('close'),'x','data-i="'+i+'" title="Освободить место"')+'</div>';
 return row;
 }).join('')+'</div>'
}

const imgCard=(key,alt)=>'<img class="cardpic" src="'+asset(key+'.webp')+'" alt="'+esc(alt)+'">';
function resultsUI(){
 const won=S.phase==='won';
 const headline=won?'Победа!':'Партия завершена';
 const summary=won?esc(current(S).name)+' выигрывает партию.':(S.local?'Партия завершена досрочно.':'Ведущий завершил партию.')+' Без победителя.';
 panel.innerHTML=`<div class="box play col">
 <div class="between"><b>Раунд ${S.round}</b><span id="status" class="info"></span></div>
 <div class="gameResults col" role="status">
 <h2>${headline}</h2><p>${summary}</p>
 </div>
 <div class="between"><h3>Итоги</h3>${btn('history',icon('time')+'История','textlink')}</div>
 ${playersList(false)}
 ${host||S.local?cmd('restart','Сыграть ещё раз'):'<p class="info">Ведущий может начать новую партию за этим столом.</p>'}
 ${btn('finish','В главное меню','secondary')}
 </div>`;
 panel.scrollTop=0;
}
function auctionUI(ok,u){
 const b=S.auction,t=tiles[b.i],hasOffer=b.best>=0;
 const name=hasOffer?esc(S.players[b.best].name):'';
 const image=t.kind==='city'?'<img src="'+asset('city'+t.id+'.webp')+'" alt="">':symbol(t.kind);
 let body=btn('tile',image+'<span>'+esc(t.name)+'</span>'+icon('info'),'lot','data-i="'+b.i+'"');
 body+=hasOffer
  ? '<div class="offerBox"><div class="info">Лучшая цена</div><strong>'+money(b.bid)+'</strong><p>Покупатель · <b>'+name+'</b></p></div>'
  : '<p>Первое предложение можно сделать от 1 ₸.</p>';
 if(b.accepted?.length)body+='<div class="info agreed">Согласились · '+b.accepted.map(i=>esc(S.players[i].name)).join(', ')+'</div>';
 if(!ok)return body;
 if(hasOffer){
  body+=btn('acceptBid',icon('check')+'Согласиться с ценой','primary','data-price="'+b.bid+'"');
  const last=b.ids.every(id=>id===b.best||id===b.next||b.accepted?.includes(id));
  body+='<div class="info agreed">'+(last?'Объект получит '+name+' за '+money(b.bid)+'.':'Если цену повысят, вы сможете ответить снова.')+'</div>';
 }
 if(u.cash>b.bid){
  body+='<div class="row bidRow"><input type="number" inputmode="numeric" aria-label="Ваша цена в тенге" id="bid" min="'+(b.bid+1)+'" max="'+u.cash+'" step="1" value="'+Math.min(b.bid+1000,u.cash)+'">'+btn('bid',hasOffer?'Повысить':'Предложить',hasOffer?'secondary':'primary')+'</div>';
 }else body+='<div class="info">Недостаточно денег для нового предложения.</div>';
 return body+cmd('pass','Пас · выйти из торгов','textlink passBid');
}
function gameUI(){
 if(finished(S)){resultsUI();return}
 const a=actor(S),u=S.players[a],p=current(S),t=tiles[p.pos],ok=allowed(a),ph=S.phase;
 const play=(c,label,cls='primary',more='')=>ok?cmd(c,label,cls,more):'';
 let body='',title=ph==='auction'?'Аукцион':ph==='trade'?'Предложение обмена':ph==='debt'?'Не хватает денег':u.jail?'Изолятор':t.name;
 if(ph==='roll'||ph==='bonus'){
  const jail=u.jail>0;
  if(jail){
   body='<p>Попытка '+u.jail+' из 3. Для выхода нужен дубль или оплата.</p>'+play('bail','Выйти за 5 000 ₸','secondary')+(u.held.includes(35)?play('lawyer','Звонок адвокату','secondary'):'')
  }else if(ph==='bonus')body='<p>Попутный ветер даёт ещё один бросок.</p>';
  else if(S.notice)body='<p>'+esc(S.notice)+'</p>';
  body+=play('roll',icon('dice')+(jail?'Попробовать дубль':'Бросить кубики'));
 }else if(ph==='buy'){
  body=`<button class="lot" data-do="tile" data-i="${t.i}">${t.kind==='city'?'<img src="'+asset('city'+t.id+'.webp')+'" alt="">':symbol(t.kind)}<span>Свободно · ${money(t.price)}</span>${icon('info')}</button>`;
  if(ok)body+=play('buy','Купить за '+money(t.price),'primary',u.cash<t.price?'disabled':'')+play('auction','Выставить на аукцион','secondary');
 }else if(ph==='end'){
  const tax=S.steps?.tax;
  body=tax?`<div class="taxReceipt" role="status">
   <div class="between">За проход через старт <b>+${money(S.steps.startBonus)}</b></div>
   <div class="between">${esc(tiles[S.steps.taxTile]?.name??t.name)} <b>−${money(tax)}</b></div>
   <div class="between">Баланс <b>${money(p.cash)}</b></div></div>`:'<p>'+esc(S.notice)+'</p>';
  body+=play('end',S.extra?'Дубль · ещё один ход':'Завершить ход');
 }else if(ph==='card'){
  let card=cards[S.card];title=card[0];
  body=`<div class="eventtext"><div class="between"><b>${esc(card[1])}</b>${btn('showCard','Карточка','textlink')}</div><p>${esc(card[2])}</p></div>`+play('card','Выполнить');
 }else if(ph==='auction'){
  body=auctionUI(ok,u);
 }else if(ph==='debt'){
  const b=S.bills[0];
  body='<p>'+esc(b.reason)+' · '+money(b.n)+'. Не хватает '+money(b.n-u.cash)+'.</p>';
  if(ok)body+=btn('bag','Продать или заложить','primary','data-i="'+a+'"')+btn('bankrupt','Объявить банкротство','danger');
 }else if(ph==='trade'){
  const q=S.trade;
  const summary=(v,list,n)=>'<p><b>'+esc(S.players[v].name)+'</b> отдаёт '+([n?money(n):'',...list.map(i=>tiles[i].name+(S.lots[i].m?' (залог)':''))].filter(Boolean).join(', ')||'0 ₸')+'</p>';
  body=summary(q.from,q.give,q.pay)+summary(q.to,q.take,q.get);
  if([...q.give,...q.take].some(i=>S.lots[i].m))body+='<div class="info">Получатель залога дополнительно платит 10% от суммы залога.</div>';
  if(ok)body+=play('accept','Принять')+play('reject','Отклонить','secondary');
  else if(allowed(q.from))body+=cmd('cancel','Отменить обмен','secondary');
 }
 const tradeOk=ok&&['roll','bonus','end','buy','debt'].includes(ph);
 panel.innerHTML=`<div class="box play col">
 <div class="between"><b>Раунд ${S.round}</b><span id="status" class="info"></span></div>
 <div class="turn col" style="--player:${pawnColors[u.color]}">
 <div class="between"><div class="row turnname">${pawn(u.color)}<div><div class="info">${ph==='auction'?(!S.local&&ok?'Ваш ответ':'Сейчас отвечает'):!S.local&&ok?'Ваш ход':'Сейчас ходит'}</div><h3>${esc(u.name)}</h3></div></div>
 ${S.dice.length&&ph!=='auction'?'<b class="result">'+S.dice.join(' + ')+' = '+sum(S)+'</b>':''}</div>
 <h2>${esc(title)}</h2>
 ${S.steps?.thirdDouble?'<div class="info">Третий дубль · после движения в изолятор</div>':''}
 ${body}
 ${!ok?'<div class="info">Ждём решения игрока</div>':''}</div>
 <div class="between"><h3>Игроки</h3>${btn('history',icon('time')+'История','textlink')}</div>${playersList(false)}
 <div class="actions">${btn('bag',icon('house')+'Имущество','secondary','data-i="'+(S.local?a:selfIndex())+'"')}${tradeOk?btn('trade',icon('trade')+'Обмен'):''}</div></div>`;
}
function propertyCard(t){
 const city=t.kind==='city',transport=t.group===8;
 const labels=city?['Без построек','Вся группа','1 дом','2 дома','3 дома','4 дома','Отель']:
  transport?['1 объект','2 объекта','3 объекта','4 объекта']:['1 предприятие','2 предприятия'];
 const active=rentIndex(S,t),mortgaged=S?.lots[t.i].m;
 const rows=rentScale(t).map((value,k)=>{
  const price=t.group===9?'Сумма кубиков × '+money(value):money(value);
  return '<div'+(k===active?' class="currentRent" aria-current="true"':'')+'><dt>'+labels[k]+'</dt><dd>'+price+'</dd></div>';
 }).join('');
 const picture=city?'<img src="'+asset('city'+t.id+'.webp')+'" alt="">':symbol(t.kind);
 const cost=city?'<div><dt>Дом или отель</dt><dd>'+money(t.cost)+'</dd></div>':'';
 const note=mortgaged?'В залоге · рента 0 ₸':active>=0?'Выделен действующий тариф':'';
 const rule=city?'Для отеля нужны четыре дома. Цена указана за одну постройку.':
  'Тариф зависит от числа объектов у владельца. За остановку на заложенном объекте платить не нужно.';
 return '<section class="deed" style="--band:'+(colors[t.group]||'#117064')+'">'+
  '<div class="deedTop">'+picture+'<div><span>Цена покупки</span><strong>'+money(t.price)+'</strong></div></div>'+
  '<div class="rentTitle"><b>Рента</b><span>'+note+'</span></div><dl>'+rows+'</dl><dl>'+cost+
  '<div><dt>Залог</dt><dd>'+money(t.loan)+'</dd></div><div><dt>Выкуп из залога</dt><dd>'+money(t.repay)+'</dd></div></dl>'+
  '<p>'+rule+'</p></section>';
}
function tileInfo(i,view={tile:i}){
 const t=tiles[i],l=S?.lots[i],p=l?.owner;
 let text=t.group!=null?propertyCard(t):t.img?imgCard(t.img,t.name):'<div class="symbol">'+symbol(t.kind)+'</div><p>'+({
  start:'За каждый проход через старт или остановку на нём банк начисляет 20 000 ₸.',
  jail:'Отправляйтесь прямо в изолятор. За старт в этот раз денег нет.',
  visit:'Если вы попали сюда обычным ходом, вы в гостях. Ход продолжится как обычно.',
  park:'Здесь можно отдохнуть. Платить не нужно.',
  fund:'Возьмите верхнюю карточку из колоды «Городской фонд».',
  event:'Возьмите верхнюю карточку из колоды «Событие».'
 })[t.kind]+'</p>';
 if(t.group!=null){
  let group=groupOf(t);
  text+=`<div class="actions wrap group">${group.map(x=>btn('tile',esc(x.name),'small '+(i===x.i?'selected':''),'data-i="'+x.i+'"')).join('')}</div>`;
 }
 if(p>=0){
  const u=S.players[p],can=allowed(p)&&p===actor(S)&&['roll','bonus','end','buy','debt'].includes(S.phase);
  text='<p>Владелец · <b>'+esc(u.name)+'</b> · '+(l.m?'В залоге':l.b===5?'Отель':l.b?'Домов '+l.b:'Без построек')+'</p>'+text;
  if(can){
   const op=(c,v,cl='secondary')=>cmd(c,v,cl,'data-i="'+i+'"');
   if(t.kind==='city'&&full(S,t,p,true)){
    if(l.b<5&&S.phase!=='debt')text+=op('build',(l.b===4?'Отель':'Дом')+' за '+money(t.cost),'primary');
    if(l.b)text+=op('sell','Продать '+(l.b===5?'отель':'дом')+' за '+money(t.cost/2));
   }
   if(!l.m&&canTrade(S,p,t))text+=op('mortgage','Заложить за '+money(t.loan));
   if(l.m&&S.phase!=='debt')text+=op('redeem','Выкупить за '+money(t.repay));
  }
 }
 if(S&&S.phase==='buy'&&current(S).pos===i&&allowed(S.turn))text+=cmd('buy','Купить за '+money(t.price),'primary',current(S).cash<t.price?'disabled':'')+cmd('auction','Выставить на аукцион','secondary');
 modal(t.name,text,view)
}
function bag(i,view={player:S.players[i].id}){
 const u=S.players[i],lots=own(S,i);
 let text='<h3>'+money(u.cash)+'</h3>';
 text+=lots.length?lots.map(t=>{
  const l=S.lots[t.i];return btn('tile','<i style="background:'+(colors[t.group]||'#54716a')+'"></i>'+t.name+' <small>'+(l.m?'В залоге':l.b===5?'Отель':l.b?l.b+' дом.':money(t.price))+'</small>','property','data-i="'+t.i+'"');
 }).join(''):'<p>Пока нет имущества</p>';
 if(u.held.length)text+='<h3>Карты на руках</h3>'+u.held.map(j=>btn('held',esc(cards[j][0]),'secondary','data-i="'+j+'"')).join('');
 if(lots.length&&!finished(S))text+='<p class="info">Откройте карточку, чтобы управлять объектом во время своего хода.</p>';
 modal(u.name,text,view)
}
function cardInfo(k,view={card:k}){
 modal(cards[k][0],imgCard('o'+k,cards[k][2]),view);
}
function deckInfo(k,view={deck:k}){
 const event=k==='event';
 modal(event?'Событие':'Городской фонд','<div class="symbol">'+symbol(k)+'</div><p>'+(event?'Путешествия, неожиданные расходы и бонусные ходы.':'Премии, городские проекты, ремонты и выплаты другим игрокам.')+'</p><p>В колоде 16 карт. Когда фишка останавливается на такой клетке, открывается верхняя карта.</p>',view);
}
function tradeForm(target){
 let a=actor(S),ids=live(S).filter(i=>i!==a),b=target??ids[0];
 let side=(i,title,n)=>'<h3>'+title+'</h3><input id="'+n+'" aria-label="Сумма в тенге" type="number" min="0" max="'+S.players[i].cash+'" placeholder="Сумма в ₸">'+own(S,i).filter(t=>canTrade(S,i,t)).map(t=>'<label class="item"><input type="checkbox" name="'+n+'" value="'+t.i+'">'+t.name+(S.lots[t.i].m?' · в залоге':'')+'</label>').join('');
 modal('Обмен',`<select id="target" aria-label="Партнёр по обмену">${ids.map(i=>'<option value="'+i+'" '+(b===i?'selected':'')+'>'+esc(S.players[i].name)+'</option>').join('')}</select>
 ${side(a,'Отдаёте','pay')}${side(b,'Получаете','get')}<p class="info">Обмен доступен для групп без построек. При передаче залога получатель платит банку 10% от его суммы.</p>${btn('offer','Предложить обмен','primary')}`);
}

function rules(){
 modal('Как играть',`
 <p>Останьтесь последним игроком, который может платить по счетам.</p>
 <h3>Соберите друзей</h3>
 <p>Создайте стол и отправьте ссылку друзьям. Также можно выбрать «Войти по коду» и ввести шесть символов. Для игры рядом есть режим на одном экране.</p>
 <p>За столом от 2 до 6 игроков. У каждого 150 000 ₸. Первым ходит ведущий. По очереди бросайте два кубика и двигайтесь от старта влево. За каждый круг получите 20 000 ₸. Если в тот же ход вы попадёте на «Налог», банк сначала начислит 20 000 ₸ за старт, затем спишет 20 000 ₸ налога.</p>
 <h3>Чат стола</h3>
 <p>Откройте чат вверху экрана. Отправьте сообщение кнопкой со стрелкой или клавишей Enter. Участники стола видят последние 80 сообщений. Новая партия начинается с пустым чатом.</p>
 <h3>Голосовой чат</h3>
 <p>За онлайн-столом нажмите «Голос». Выберите «С микрофоном» или «Только слушать». Свернув панель, вы остаётесь в разговоре. Откройте её снова, чтобы отключить микрофон или выйти. Нажмите на динамик рядом с именем, чтобы отключить звук этого игрока. Звуки игры регулируются отдельно.</p>
 <h3>Покупка и рента</h3>
 <p>Покупайте свободные участки или выставляйте на аукцион. Участвуют все, включая отказавшегося от покупки. На чужих участках рента спишется автоматически.</p>
 <p>Нажмите на город, чтобы узнать цены. Если все города одного цвета у одного владельца, рента без построек удваивается. После застройки действует отдельный тариф за каждый уровень. На заложенном объекте рента равна нулю.</p>
 <h3>Аукцион</h3>
 <p>Предложите цену или повысьте чужую. «Согласиться с ценой» означает, что вы готовы уступить объект тому, кто предложил больше всех. Если цену повысят, вы снова сможете ответить. «Пас» выводит вас из торгов за этот объект до конца аукциона.</p>
 <p>Когда все остальные согласны или вышли, объект получает автор лучшего предложения. Платит только покупатель. Если все отказались, объект остаётся у банка.</p>
 <h3>Завершение партии</h3>
 <p>Ведущий может выбрать «Завершить партию» в меню и подтвердить решение. Все увидят итоги без победителя. На одном экране это доступно в том же меню. Для победы по правилам нужно остаться последним платёжеспособным игроком.</p>
 <h3>Постройки и залог</h3>
 <p>Соберите все города одного цвета. Откройте «Имущество», выберите город и стройте равномерно, по одному дому на каждом. После четырёх домов можно поставить отель. Банк располагает 32 домами и 12 отелями.</p>
 <p>Здания продаются в обратном порядке за полцены. Перед залогом и обменом уберите все постройки группы. Заложенный объект не приносит ренту. Если не получается покрыть долг, объявите банкротство.</p>
 <h3>Дубль и изолятор</h3>
 <p>Первый и второй дубль подряд дают ещё один бросок. При третьем дубле подряд фишка проходит выпавшую сумму и затем отправляется в изолятор. Бонус за старт, налог и рента учитываются. Покупка и вытягивание карточки пропускаются. Для выхода заплатите 5 000 ₸, используйте карту или выбросьте дубль. После третьей неудачи банк спишет плату и фишка продолжит путь. Дубль для выхода не даёт дополнительного хода.</p>
 <h3>Связь</h3>
 <p>За столом можно играть с разных устройств. Сервер проверяет ходы и считает платежи. Если связь оборвётся, откройте ссылку в том же браузере, чтобы вернуться на своё место.</p>
 <p class="info">Сообщайте код только друзьям. Если все покинут сайт надолго или сервер перезапустится, партия может пропасть.</p>
 <a class="textlink" href="${asset('credits.pdf')}" download="Авторы-фотографий.pdf">Авторы фотографий · PDF</a>`);
}
function menu(){
 if(finished(S)){
  modal('Итоги партии',btn('close','К итогам','primary')+btn('finish','В главное меню'));return;
 }
 const canFinish=S.phase!=='lobby'&&(host||S.local);
 modal('Партия',(!S.local?invitation():'')+
  '<p>'+(S.local?'При выходе в главное меню партия сохранится в этом браузере.':'Для возврата откройте ссылку стола в этом браузере.')+'</p>'+
  btn('close','Продолжить','primary')+btn('leave','В главное меню')+
  (canFinish?btn('endPrompt','Завершить партию','danger'):''));
}
function confirmEnd(){
 modal('Завершить партию?', '<p>Игра остановится для всех. Вы увидите итоги без победителя. Продолжить эту партию уже не получится.</p>'+
  (S.phase==='auction'||S.phase==='trade'?'<p class="info">Незавершённая сделка будет отменена.</p>':'')+
  btn('close','Продолжить игру','secondary')+cmd('finishGame','Завершить для всех','danger'));
}
async function handle(b){
 const a=b.dataset.do,i=Number(b.dataset.i);
 if(a==='voice'){voice.toggle();return}
 if(a==='chat'){voice.toggle(false);roomChat.toggle();return}
 if(motion&&!['sound','full','tile','bag','held','deck','close'].includes(a))render();
 switch(a){
 case 'create':case 'join':nickname=$('#name').value;invite=codeFrom($('#code')?.value||'');tab=a;home();break;
 case 'pick':color=i;$('.picker').outerHTML=picker();break;
 case 'previewDice':if(!S&&!link)await previewDice(b);break;
 case 'local':localNames[0]=$('#name').value;local();break;
 case 'count':document.querySelectorAll('.localname').forEach((el,i)=>localNames[i]=el.value);count=i;local();break;
 case 'localstart':{
  const s=newRoom(true);
  document.querySelectorAll('.localname').forEach((el,i)=>addPlayer(s,String(i),el.value.trim()||'Игрок '+(i+1),i));
  room='local';host=true;me='0';act(s,0,{cmd:'start'});update(s);break
 }
 case 'resume':{
  const prev=storage.get('recent');
  if(prev.local){host=true;room='local';me='0';S=storage.get('save:local');render()}
  else await connectRoom(prev.room,false,storage.get('user'),true);break
 }
 case 'cmd':{
  const view=dialog.open&&inspection,rev=S.rev;
  await submit({cmd:b.dataset.cmd==='pass'?'bid':b.dataset.cmd,i,n:0});
  if(view&&inspection===view&&S?.rev!==rev)dialog.close();
  break
 }
 case 'endPrompt':confirmEnd();break;
 case 'acceptBid':submit({cmd:'acceptBid',n:Number(b.dataset.price)});break;
 case 'bid':{
  const price=Number($('#bid').value);
  check(Number.isSafeInteger(price)&&price>S.auction.bid,'Минимальная цена — '+money(S.auction.bid+1));
  check(price<=S.players[actor(S)].cash,'У вас недостаточно денег');
  submit({cmd:'bid',n:price});break
 }
 case 'bankrupt':modal('Банкротство','<p>Вы покинете партию и потеряете имущество. Отменить это действие нельзя.</p>'+cmd('bankrupt','Подтвердить банкротство','danger')+btn('close','Вернуться'));break;
 case 'tile':tileInfo(i);break;
 case 'bag':bag(i);break;
 case 'trade':tradeForm();break;
 case 'offer':{
  const checked=k=>Array.from(dialog.querySelectorAll('input[name="'+k+'"]:checked'),el=>+el.value);
  submit({cmd:'offer',to:+$('#target').value,pay:+$('#pay').value,get:+$('#get').value,give:checked('pay'),take:checked('get')});break
 }
 case 'remove':modal('Освободить место?', '<p>'+esc(S.players[i].name)+' покинет стол и сможет присоединиться заново по коду.</p>'+cmd('remove','Освободить место','danger','data-i="'+i+'"')+btn('close','Отмена'));break;
 case 'history':modal('История партии',S.log.map(str=>'<div class="history">'+esc(str)+'</div>').join(''));break;
 case 'showCard':case 'held':cardInfo(i||S.card);break;
 case 'deck':deckInfo(b.dataset.k);break;
 case 'copy':case 'link':{
  const str=a==='copy'?formatCode(room):location.origin+location.pathname+'#'+room;
  try{await navigator.clipboard.writeText(str);notify('Скопировано')}catch{modal('Приглашение','<input id="copybox" readonly value="'+esc(str)+'"><p>Скопируйте выделенный текст и отправьте друзьям.</p>');$('#copybox').select()}break
 }
 case 'help':rules();break;
 case 'sound':sound=!sound;storage.set('sound',sound);nav();if(sound)tick();else{stopDiceSound();effects.stop()}break;
 case 'zoom':{
  modal('Игровое поле','<div class="zoomScroll"><div class="frame"><div class="board">'+boardHTML(S)+'</div></div></div>');
  const scroller=$('.zoomScroll'),target=scroller.querySelector('.landed')||scroller.querySelector('.start');
  fitLabels(scroller.querySelector('.board'));
  const r=target.getBoundingClientRect(),box=scroller.getBoundingClientRect();
  scroller.scrollTo(r.left-box.left+(r.width-box.width)/2,r.top-box.top+(r.height-box.height)/2);
  break
 }
 case 'full':if(document.fullscreenElement)await document.exitFullscreen();else if(document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen();else notify('Используйте полноэкранный режим браузера');break;
 case 'menu':menu();break;
 case 'leave':case 'finish':{
  let clear=a==='finish'||(!host&&S?.phase==='lobby');
  leave(clear);invite='';tab='create';render();break
 }
 case 'close':dialog.close();break;
 }
}
document.addEventListener('click',e=>{
 const b=e.target.closest('button[data-do]');
 if(b){
  // Unlock audio on the gesture, but wait for the confirmed roll before playing it.
  if(b.dataset.cmd==='roll'||b.dataset.do==='previewDice')audioContext();
  else if(b.dataset.do!=='sound')tick();
  handle(b).catch(err=>notify(err.message));
 }
 if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close()}
});
document.addEventListener('change',e=>{if(e.target.id==='target')tradeForm(+e.target.value)});
document.addEventListener('submit',async e=>{
 e.preventDefault();if(e.target.id!=='setup')return;
 nickname=$('#name').value.trim();if(!nickname){notify('Введите имя');return}
 if(tab==='join')invite=codeFrom($('#code').value);
 tick();
 await connectRoom(tab==='create'?'':invite,tab==='create',{name:nickname,color});
});
window.addEventListener('online',()=>{if(link&&!online)statusLine()});
window.addEventListener('pagehide',()=>{stopDiceSound();effects.stop();if(S)persist()});

// Preserve a common type size. Only condense a label if its longest line needs it.
function fitLabels(root){
 if(!root?.querySelectorAll||!root.clientWidth)return;
 const labels=[...root.querySelectorAll('.caption > *')];
 const margin=Math.max(2,root.clientWidth*.005);
 const scales=labels.map(el=>Math.min(1,(el.parentElement.clientWidth-margin)/Math.max(1,el.offsetWidth)));
 labels.forEach((el,i)=>el.style.transform=scales[i]<1?'scaleX('+scales[i]+')':'');
}
function refit(){
 fitLabels(board);
 if(dialog.open)fitLabels($('.zoomScroll .board'));
}
if(typeof ResizeObserver!=='undefined')new ResizeObserver(refit).observe(board);
document.fonts?.ready.then(refit);
document.fonts?.addEventListener('loadingdone',refit);

let motion=null,preview=null,noticeTimer;
const quietMotion=()=>typeof matchMedia==='undefined'||matchMedia('(prefers-reduced-motion: reduce)').matches;
function stopMotion(){
 stopDiceSound();
 if(preview){
  for(const a of preview.animations)a.cancel();
  preview=null;
 }
 if(!motion)return;
 effects.stop();
 const m=motion;
 motion=null;
 for(const animation of m.animations)animation.cancel();
 panel.inert=board.inert=false;
 board.classList.remove('inMotion');
}
function animatePart(m,el,frames,options){
 const a=el.animate(frames,options);
 m.animations.push(a);
 return a.finished.catch(()=>{});
}
function motionPath(before,next){
 const trace=next.steps,from=current(before),to=next.players[before.turn];
 if(!to||to.out||from.id!==to.id)return [];
 const path=[];
 if(trace&&trace.start===from.pos&&trace.player===before.turn){
  for(let i=1;i<=Math.abs(trace.steps);i++)path.push((from.pos+i*Math.sign(trace.steps)+40)%40);
  if(trace.thirdDouble&&path.at(-1)!==to.pos)path.push(to.pos);
 }else if(!from.jail&&to.jail&&to.pos===10){
  // A direct card skips the walk to the jail tile.
  const length=next.rolls>before.rolls?sum(next):before.card===31?3:before.card===26?-2:0;
  if(length&&(from.pos+length+40)%40===30){
   for(let i=1;i<=Math.abs(length);i++)path.push((from.pos+i*Math.sign(length)+40)%40);
  }
  path.push(10);
 }
 if(path.at(-1)!==to.pos&&from.pos!==to.pos)return [to.pos];
 return path;
}
function showBoard(){
 const table=$('#table');
 if(!table?.getBoundingClientRect||innerWidth>940)return;
 const rect=table.getBoundingClientRect();
 if(rect.top<0||rect.bottom>innerHeight){
  table.scrollIntoView({block:'start',behavior:quietMotion()?'instant':'smooth'});
 }
}
function announceTurn(before,next){
 if(next.phase==='lobby'||finished(next))return;
 const first=before?.phase==='lobby'||((!before||finished(before))&&next.local&&next.rolls===0);
 const extra=(before?.phase==='end'&&before.extra&&next.phase==='roll')||
  (before?.phase==='card'&&next.phase==='bonus');
 if(!first&&!extra&&(!before||before.turn===next.turn))return;
 if(!dialog.open&&(first||next.local||allowed(next.turn)))showBoard();
 const p=current(next),mine=!next.local&&allowed(next.turn);
 const label=extra?'Ещё один бросок':mine?'Ваш ход':first?'Первый ход':'Сейчас ходит';
 effects.cue('turn');
 const bar=document.createElement('div');
 bar.className='turnBanner';bar.style.setProperty('--player',pawnColors[p.color]);
 bar.innerHTML=pawn(p.color)+'<div><span>'+label+'</span><strong>'+esc(p.name)+'</strong></div>';
 board.querySelector('.middle').append(bar);
 $('#turnStatus').textContent=label+' · '+p.name;
 const turn=panel.querySelector('.turn');
 turn?.classList.add('turnIn');
 clearTimeout(noticeTimer);
 noticeTimer=setTimeout(()=>{bar.remove();turn?.classList.remove('turnIn')},2150);
}
function presentChange(before,next){
 const consecutive=before&&next.rev===before.rev+1&&before.phase!=='lobby'&&!finished(before)&&!finished(next);
 const rolled=consecutive&&next.rolls===before.rolls+1;
 const path=consecutive?motionPath(before,next):[];
 if(!motion&&(rolled||path.length)&&!quietMotion()&&!document.hidden&&board.animate){
  playChange(before,next,rolled,path);
 }else{
  render();
  if(rolled&&!document.hidden)playDiceSound(diceFX.plan(),true);
  if(!document.hidden&&typeof document.createElement==='function'){announceTurn(before,next);effects.play(before,next)}
 }
}
async function playChange(before,next,rolled,path){
 const m=motion={animations:[]};
 try{
  refreshDialog();
  // Other players may still browse the board and portfolios during the roll.
  panel.inert=board.inert=allowed(before.turn);
  if(!dialog.open&&allowed(before.turn))showBoard();
  const player=current(before),turn=panel.querySelector('.turn');
  turn.classList.add('showProgress');
  const progress=document.createElement('div');
  progress.className='progress';
  progress.innerHTML=pawn(player.color)+'<strong>'+esc(player.name)+'</strong><span></span>';
  turn.append(progress);
  const label=progress.querySelector('span');
  if(rolled){
   label.textContent='Бросает кубики…';
   await rollCubes(m,next.dice);
   if(m!==motion)return;
   label.textContent=next.dice.join(' + ')+' = '+sum(next);
  }
  if(path.length){
   if(!rolled)label.textContent='Перемещает фишку…';
   if(next.steps?.thirdDouble)label.textContent='Третий дубль · '+sum(next)+' → изолятор';
   await walk(m,player,next,path);
   if(m!==motion)return;
  }
 }catch(err){
  console.warn('Не удалось показать ход',err);
 }finally{
  if(motion===m){render();announceTurn(before,next);effects.play(before,next)}
 }
}
async function previewDice(button){
 if(preview)return;
 const m=preview={animations:[]},values=[random(6)+1,random(6)+1];
 try{
  if(quietMotion()||!button.animate){
   button.innerHTML=values.map(die).join('');
   playDiceSound(diceFX.plan());
  }else await rollCubes(m,values,button);
 }finally{
  for(const a of m.animations)a.cancel();
  if(preview===m)preview=null;
  button.setAttribute('aria-label','Пробный бросок. Выпало '+values.join(' и '));
 }
}
function rollCubes(m,values,holder=board.querySelector('.dice')){
 holder.innerHTML=values.map(die).join('');
 holder.setAttribute('aria-label','Бросок кубиков');
 const plan=diceFX.plan();
 playDiceSound(plan);
 return Promise.all([...holder.querySelectorAll('.die')].map((die,i)=>{
  const sign=i?1:-1,{duration,delay,hits}=plan[i];
  const timing={duration,delay,fill:'both'};
  const spin=(x,y,z)=>'rotateX('+x+'deg) rotateY('+(sign*y)+'deg) rotateZ('+(sign*z)+'deg)';
  animatePart(m,die.querySelector('.cube'),[
   {transform:spin(-730,535,-186),easing:'cubic-bezier(.27,.18,.55,.88)'},
   {offset:.67,transform:spin(-76,58,-23),easing:'ease-out'},
   {offset:.85,transform:spin(3,-9,4),easing:'ease-in-out'},
   {transform:spin(-10,6,0)}
  ],timing);
  const position=(x,y)=>sign*x+'cqw '+y+'cqw';
  const frames=[{offset:0,translate:position(0,0),easing:'ease-out'}];
  const heights=[8+i*1.1,3.35,1.52,.72,.32,.12];
  const drift=[1.65,1.45,.95,.52,.24,.1,0];
  hits.forEach((offset,k)=>{
   const apex=((hits[k-1]||0)+offset)/2;
   const x=k?(drift[k]+drift[k-1])/2:1.2;
   frames.push({offset:apex,translate:position(x,-heights[k]),easing:'ease-in'},
    {offset,translate:position(drift[k+1],0),easing:'ease-out'});
  });
  return animatePart(m,die,frames,timing);
 }));
}

async function walk(m,player,next,path){
 const selector='.guests [data-piece="'+player.color+'"]';
 const area=board.getBoundingClientRect();
 const point=el=>{
  const r=el.getBoundingClientRect();
  return {x:(r.left+r.width/2-area.left)*100/area.width,y:(r.top+r.height/2-area.top)*100/area.height,size:r.height*100/area.width};
 };
 const start=point(board.querySelector(selector));
 board.classList.add('inMotion');
 board.innerHTML=boardHTML(next);fitLabels(board);
 const destination=board.querySelector(selector);
 const end=point(destination);
 destination.style.visibility='hidden';
 const piece=document.createElement('div');
 piece.className='traveler';
 piece.innerHTML=pawn(player.color);
 board.append(piece);
 const cells=path.map(i=>board.querySelector('[data-i="'+i+'"]'));
 const points=[start,...cells.slice(0,-1).map(cell=>point(cell.querySelector('.photo')||cell)),end];
 const frames=[];
 let elapsed=0;
 const step=Math.min(275,4200/path.length);
 for(let i=0;i<path.length;i++){
  const a=points[i],b=points[i+1],last=i===path.length-1;
  const transfer=last&&next.steps?.thirdDouble&&i===next.steps.steps;
  if(transfer){
   elapsed+=450;
   frames.push({...frames.at(-1),offset:elapsed});
  }
  const jump=transfer||Math.hypot(b.x-a.x,b.y-a.y)>21;
  const duration=jump?700:step*(last?1.18:1);
  // Sample an arc between actual cell centers. Endpoints also account for shared spaces.
  for(let k=i?1:0;k<=16;k++){
   const t=k/16,arc=4*t*(1-t),u=t+.45*t*(1-t)*(2*t-1);
   const x=a.x+(b.x-a.x)*u,y=a.y+(b.y-a.y)*u-arc*(jump?8:1.55);
   const scale=(i===0?Math.min(1,start.size/5.3)+(1-Math.min(1,start.size/5.3))*Math.min(1,t*3):1)
    *(last?1+(end.size/5.3-1)*Math.max(0,3*t-2):1);
   const tilt=Math.sign(b.x-a.x)*arc*7;
   frames.push({offset:elapsed+duration*t,transform:'translate3d('+x+'cqw,'+y+'cqh,0) translate(-50%,-50%) rotate('+tilt+'deg) scale('+scale*(1+.08*arc)+')'});
  }
  elapsed+=duration;
  effects.cue('step',Math.max(0,elapsed-60)/1000,(last ? .85 : 1)+Math.random()*.1);
  if(path[i]===0&&next.steps?.startBonus&&(next.steps.tax||next.steps.thirdDouble)){
   // Show the credit on the way past Start, before the final balance appears.
   const tag=document.createElement('span');
   tag.className='startCredit';
   tag.textContent='Старт +'+money(next.steps.startBonus);
   board.append(tag);
   animatePart(m,tag,[{opacity:0,translate:'0 8px'},{opacity:1,translate:'0 0'}],
    {delay:elapsed-70,duration:160,fill:'both',easing:'ease-out'});
   effects.cue('credit',elapsed/1000);
  }
  const glow='inset 0 0 0 .45cqw '+pawnColors[player.color];
  animatePart(m,cells[i],[{boxShadow:'inset 0 0 0 0 transparent'},{boxShadow:glow,filter:'brightness(1.13)',offset:.33},{boxShadow:'inset 0 0 0 0 transparent'}],{delay:elapsed-135,duration:410});
 }
 frames.forEach(f=>f.offset/=elapsed);
 await animatePart(m,piece,frames,{duration:elapsed,fill:'both'});
}
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){effects.stop();if(motion)render();else stopMotion()}
});
roomChat.init();voice.init();
render();
