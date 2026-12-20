'use strict';
const storage={
 get(k){try{return JSON.parse(localStorage.getItem('chek-online:'+k))}catch{return null}},
 set(k,v){try{localStorage.setItem('chek-online:'+k,JSON.stringify(v))}catch{}}
};
let S=null,link=null,host=false,room='',me='',online=false,peers={},networkSince=0,pending=false;
const selfIndex=()=>S?.players.findIndex(p=>p.id===me)??-1;
const allowed=p=>S&&(S.local||p===selfIndex());
function persist(){
 if(!S)return;
 if(S.local)storage.set('save:local',S);
 storage.set('recent',{room,local:S.local,host,phase:S.phase});
}
function update(next){
 const before=S;
 S=next;persist();
 presentChange(before,next);
}
function getToken(){
 return Array.from(crypto.getRandomValues(new Uint8Array(24)),b=>b.toString(16).padStart(2,'0')).join('');
}
async function request(op,payload,session){
 const timeout=AbortSignal.timeout(32000);
 const signal=AbortSignal.any([session.controller.signal,timeout]);
 const res=await fetch('/api/'+op,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({code:session.code,token:session.token,chatSeq:session.chatSeq||0,...payload}),signal,cache:'no-store'});
 const data=await res.json();
 if(!res.ok)throw Object.assign(Error(data.error||'Не удалось получить ответ от сервера.'),{status:res.status});
 return data;
}
function applyReply(session,data){
 if(session!==link)return;
 online=true;me=data.id;
 peers=Object.fromEntries(data.playersOnline.map(id=>[id,Date.now()]));
 if(data.state&&(!S||S.rev<data.rev)){
  host=data.state.players[0].id===me;
  update(data.state);
 }else statusLine();
 if(data.chat&&data.chat.seq>(session.chatSeq||0)){
  // A chat acknowledgement can overtake a poll sent with the same cursor.
  const cursor=session.chatSeq||0;
  roomChat.receive({reset:data.chat.resetAt>cursor,items:data.chat.items.filter(m=>m.seq>cursor)},session.chatReady);
  session.chatSeq=data.chat.seq;
 }
 session.chatReady=true;
}
function networkError(session,error){
 if(link!==session)return;
 if([401,403,404].includes(error.status)){
  leave(true,false);invite='';tab='join';render();notify(error.message);return;
 }
 if(online)networkSince=Date.now();
 online=false;statusLine();
}
async function listen(session){
 while(session===link){
  try{
   const data=await request('sync',{rev:S.rev,wait:true},session);
   applyReply(session,data);
  }catch(e){
   networkError(session,e);if(session!==link)return;
   await new Promise(resolve=>setTimeout(resolve,2400));
  }
 }
}
async function submitOnline(session,action){
 if(pending)return;
 pending=true;
 try{
  const result=await request('act',{rev:S.rev,action},session);
  applyReply(session,result);
 }catch(e){
  if(session!==link)return;
  if(e.status===409){
   try{applyReply(session,await request('resume',{},session))}catch(err){networkError(session,err)}
  }else if(!e.status||[401,403,404].includes(e.status))networkError(session,e);
  notify(e.status?e.message:'Связь прервалась. Ждём обновления партии.');
 }finally{if(session===link)pending=false}
}
function submit(a){
 if(motion)return;
 if(S.local){
  const p=a.cmd==='cancel'?S.trade.from:a.cmd==='finishGame'?0:actor(S);
  const next=a.cmd==='restart'?rematch(S,0):structuredClone(S);
  if(a.cmd!=='restart')act(next,p,a);
  next.rev++;update(next);return;
 }
 check(online,'Подключаемся к серверу…');return submitOnline(link,a);
}
async function connectRoom(code,create,profile,resume=false){
 if(link)return;
 if(!create&&!/^[A-HJ-NP-Z2-9]{6}$/.test(code)){notify('Проверьте код стола из шести символов.');return}
 networkSince=Date.now();
 const session=link={controller:new AbortController(),code,token:!create&&storage.get('id:'+code)||getToken()};
 try{
  render();
  const data=await request(create?'create':resume?'resume':'join',{name:profile?.name,color:profile?.color},session);
  if(link!==session)return;
  session.code=room=data.code;storage.set('id:'+room,session.token);
  const person=data.state.players.find(p=>p.id===data.id);
  storage.set('user',{name:person.name,color:person.color});
  nickname=person.name;color=person.color;
  try{history.replaceState(null,'','#'+room)}catch{}
  applyReply(session,data);listen(session);
 }catch(e){
  if(session!==link)return;
  leave(resume&&[401,403,404].includes(e.status),false);render();
  notify(e.status?e.message:'Не удалось подключиться к игре. Повторите попытку.');
 }
}
function leave(clear=true,send=true){
 voice.reset();roomChat.reset();effects.stop();
 const old=link;
 if(old&&send&&S)fetch('/api/leave',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token:old.token,code:old.code}),keepalive:true}).catch(()=>{});
 link=null;old?.controller.abort();pending=false;online=false;peers={};host=false;me='';S=null;room='';
 if(clear)storage.set('recent',null);
 if(location.hash)try{history.replaceState(null,'',location.pathname+location.search)}catch{}
}
