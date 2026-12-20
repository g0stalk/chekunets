'use strict';
const roomChat=(()=>{
 const symbol='<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 18.5 3 21V7a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4v7.5a4 4 0 0 1-4 4Z"/><path d="M8 9h8m-8 4h5"/></svg>';
 const button=()=>btn('chat',symbol+'<span>Чат</span><b id="chatCount" hidden></b>','chatToggle','id="chatToggle" aria-controls="roomChat" aria-label="Чат стола" aria-expanded="false"');
 let box,log,input,send,note,jump,unread=0,busy=false,retry=null,local=false,lastPing=0,generation=0;
 const tail=()=>log.scrollHeight-log.scrollTop-log.clientHeight<36;
 const mine=m=>!S.local&&m.from===me;
 function controls(){
  send.disabled=busy||!input.value.trim()||(!S?.local&&!online);
 }
 function badge(){
  const toggle=$('#chatToggle');
  if(!toggle||!box)return;
  toggle.setAttribute('aria-expanded',String(!box.hidden));
  toggle.setAttribute('aria-label','Чат стола'+(unread?', непрочитанных '+unread:''));
  $('#chatCount').hidden=!unread;
  $('#chatCount').textContent=unread>99?'99+':String(unread);
 }
 function bottom(){
  log.scrollTop=log.scrollHeight;unread=0;jump.hidden=true;badge();
 }
 function empty(){
  log.innerHTML='<div class="chatEmpty">'+symbol+'<strong>Здесь пока тихо</strong><span>Напиши первое сообщение<br>или добавь реакцию</span></div>';
 }
 function clear(){
  generation++;unread=0;retry=null;busy=false;lastPing=0;
  input.value=note.textContent='';jump.hidden=true;
  empty();controls();badge();
 }
 function reset(){
  if(!box)return;
  box.hidden=true;local=false;clear();
 }
 function sync(){
  if(!box||!S)return;
  if(S.local&&!local){
   local=true;
   if(S.localChat?.length)receive({items:S.localChat},false);
  }else if(S.local&&!S.localChat&&log.querySelector('.chatLine'))clear();
  $('#chatContext').textContent=S.local?'Пишет '+S.players[actor(S)].name:
   !online?'Восстанавливаем связь…':'Стол '+room+' · '+S.players.length+' из 6 игроков';
  controls();badge();
 }
 function toggle(){
  if(!box||!S)return;
  box.hidden=!box.hidden;
  if(box.hidden){$('#chatToggle')?.focus({preventScroll:true});badge();return}
  bottom();input.focus({preventScroll:true});audioContext();
 }
 function append(m,fresh){
  const self=mine(m),line=document.createElement('div'),body=document.createElement('p');
  line.className='chatLine'+(self?' own':'')+(fresh?' fresh':'');
  line.style.setProperty('--who',pawnColors[m.color]);
  line.innerHTML='<div><b></b><time></time></div>';
  line.querySelector('b').textContent=self?'Вы':m.name;
  line.querySelector('time').textContent=new Date(m.at).toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'});
  body.dir='auto';body.textContent=m.text;line.append(body);log.append(line);
  while(log.childElementCount>80)log.firstElementChild.remove();
 }
 function receive(feed,live){
  if(!box)return;
  if(feed.reset)clear();
  if(!feed.items.length)return;
  const follow=!box.hidden&&(tail()||S.local||feed.items.some(mine));
  log.querySelector('.chatEmpty')?.remove();
  for(const m of feed.items)append(m,live&&follow);
  const incoming=live&&!S.local?feed.items.filter(m=>!mine(m)):[];
  if(follow&&!document.hidden)bottom();
  else if(incoming.length){
   unread+=incoming.length;jump.hidden=false;badge();
  }
  if(incoming.length&&Date.now()-lastPing>900){
   lastPing=Date.now();effects.cue('message');
   if(box.hidden)effects.pulse($('#chatToggle'));
  }
 }
 async function submitChat(e){
  e.preventDefault();
  const text=input.value.trim();
  if(!text||busy||!S)return;
  const session=link,version=generation;
  if(!S.local&&(!session||!online))return;
  note.textContent='';busy=true;controls();
  try{
   if(S.local){
    const {id:from,color,name}=S.players[actor(S)],item={from,color,name,at:Date.now(),text};
    S.localChat=[...(S.localChat||[]),item].slice(-80);
    persist();receive({items:[item]},true);
   }else{
    if(retry?.text!==text)retry={text,key:getToken().slice(0,24)};
    const reply=await request('chat',{...retry,rev:S.rev},session);
    if(version!==generation||session!==link)return;
    applyReply(session,reply);
   }
   if(version!==generation)return;
   if(input.value.trim()===text)input.value='';
   retry=null;effects.cue('sent');
  }catch(err){
   if(version!==generation)return;
   if(session&&[401,403,404].includes(err.status))networkError(session,err);
   else note.textContent=err.status?err.message:'Нет ответа. Попробуй отправить ещё раз.';
  }finally{
   if(version===generation){busy=false;controls()}
  }
 }
 function init(){
  if(typeof document.createElement!=='function')return;
  box=$('#roomChat');log=$('#chatLog');input=$('#chatInput');note=$('#chatNote');jump=$('#chatJump');send=$('#chatSend');
  $('#chatClose').innerHTML=icon('close');
  send.innerHTML='<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20V4m-7 7 7-7 7 7"/></svg>';
  $('#chatClose').addEventListener('click',toggle);
  jump.addEventListener('click',bottom);
  log.addEventListener('scroll',()=>{if(!box.hidden&&tail()&&unread)bottom()});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!box.hidden&&jump.hidden)bottom()});
  document.addEventListener('keydown',e=>{
   if(e.key==='Escape'&&!e.isComposing&&!box.hidden&&!dialog.open)toggle();
  });
  input.addEventListener('input',()=>{note.textContent='';controls()});
  $('#chatForm').addEventListener('submit',submitChat);
  for(const emoji of ['👍','😂','🔥','👏','🤝','😎']){
   const b=document.createElement('button');b.type='button';b.textContent=emoji;
   b.setAttribute('aria-label','Добавить '+emoji);
   b.addEventListener('click',()=>{
    if(input.value.length-input.selectionEnd+input.selectionStart+emoji.length<=input.maxLength){
     input.setRangeText(emoji,input.selectionStart,input.selectionEnd,'end');controls();note.textContent='';
    }
    input.focus({preventScroll:true});
   });
   $('#chatQuick').append(b);
  }
  empty();
 }
 return {init,reset,receive,toggle,sync,button};
})();
