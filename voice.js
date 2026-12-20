'use strict';
const voice=(()=>{
 const svg=path=>'<svg aria-hidden="true" class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">'+path+'</svg>';
 const mic=svg('<rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2m-7 9v3m-3 0h6"/>');
 const off=svg('<path d="m3 3 18 18M9 5a3 3 0 0 1 6 0v6M9 9v3a3 3 0 0 0 4 2.82M5 10v2a7 7 0 0 0 12 4.8M19 10v2m-7 7v3m-3 0h6"/>');
 const headphones=svg('<path d="M3 16v-4a9 9 0 0 1 18 0v4"/><rect x="3" y="12" width="5" height="9" rx="2"/><rect x="16" y="12" width="5" height="9" rx="2"/>');
 const out=svg('<path d="M3 10c6-5 12-5 18 0 1 1 1 3-.1 4.5l-1 1a2 2 0 0 1-2 .4L15 14v-3.5a11 11 0 0 0-6 0V14l-2.9 1.9a2 2 0 0 1-2-.4l-1-1C2 13 2 11 3 10Z"/>');
 const decoded=Float32Array.from({length:256},(_,i)=>Math.sign(i-128)*Math.expm1(Math.min(127,Math.abs(i-128))*Math.log(256)/127)/255);
 const button=()=>btn('voice',headphones+'<span>Голос</span>','voiceButton','id="voiceButton" aria-label="Голосовой чат" aria-controls="voicePanel" aria-expanded="false"');
 let box,call=null,error='',timer;
 const $v=id=>$('#voice'+id);
 function init(){
  if(typeof document.createElement!=='function')return;
  box=$v('Panel');
  $v('Close').innerHTML=icon('close');
  $v('Join').innerHTML=mic+'С микрофоном';
  $v('Listen').innerHTML=headphones+'Только слушать';
  $v('Exit').innerHTML=out+'Выйти';
  $v('Close').onclick=()=>toggle(false);
  $v('Join').onclick=()=>join(true);
  $v('Listen').onclick=()=>join(false);
  $v('Exit').onclick=()=>leave();
  $v('Mic').onclick=()=>{
   if(!call)return;
   if(call.stream||call.asking)mute(call);
   else enable(call);
  };
  $v('Members').onclick=e=>{
   const target=e.target.closest('button[data-quiet]');
   if(!call||!target)return;
   const slot=Number(target.dataset.quiet);
   if(call.silenced.has(slot))call.silenced.delete(slot);else call.silenced.add(slot);
   draw();
  };
  $v('Resume').onclick=async()=>{
   const c=call;if(!c)return;
   try{await c.audio.resume()}catch{}
   if(c===call)draw();
  };
  document.addEventListener('keydown',e=>{
   if(!box.hidden&&e.key==='Escape'&&!dialog.open)toggle(false);
  });
  document.addEventListener('pointerdown',e=>{
   if(!box.hidden&&!box.contains(e.target)&&!e.target.closest('#voiceButton'))toggle(false);
  });
  window.addEventListener('pagehide',reset);
 }
 function toggle(show=box?.hidden){
  if(!box)return;
  if(show&&!$('#roomChat').hidden)roomChat.toggle();
  box.hidden=!show;draw();
 }
 function draw(){
  if(!box)return;
  const b=$v('Button'),c=call;
  if(!S||S.local||!b){box.hidden=true;return}
  const live=!!c?.node&&c.ready,waiting=c&&!c.ready;
  b.setAttribute('aria-expanded',String(!box.hidden));
  b.classList.toggle('joined',!!c);
  b.classList.toggle('speaking',live);
  b.innerHTML=(live?mic:c?off:headphones)+'<span>'+(live?'Микрофон':c?'Слушаю':'Голос')+'</span>';
  b.title=live?'Микрофон включён':c?'Микрофон выключен':'Голосовой чат';
  b.setAttribute('aria-label',c?'Голосовой чат · '+b.title:'Голосовой чат');
  $v('Intro').hidden=!!c;$v('Controls').hidden=!c;
  $v('Join').disabled=$v('Listen').disabled=!online;
  $v('Note').textContent=error;
  $v('Status').textContent=!c?'Для игроков за этим столом':waiting?'Подключение…':
   c.asking?'Ждём разрешения…':(live?'Микрофон включён':'Только слушаю')+' · '+c.members.length+' из 6';
  $v('Resume').hidden=!c||c.audio.state==='running';
  $v('Members').hidden=!c?.members.length;
  if(!c){$v('Members').replaceChildren();return}
  $v('Mic').disabled=!!waiting&&!c.asking;
  $v('Mic').innerHTML=c.asking?'Отменить запрос':live?off+'Выключить микрофон':mic+'Включить микрофон';
  $v('Mic').classList.toggle('live',live);
  const rows=c.members.map(({slot,muted})=>{
   const player=S.players.find(p=>p.color===slot);
   if(!player)return '';
   const self=player.id===me,quiet=c.silenced.has(slot);
   const name=esc(player.name);
   const listen=self?'':'<button type="button" class="listenToggle" data-quiet="'+slot+'" aria-label="'+
    (quiet?'Включить звук':'Выключить звук')+' · '+name+'" title="'+(quiet?'Включить звук':'Выключить звук')+'">'+icon(quiet?'mute':'sound')+'</button>';
   return '<div class="voiceMember" data-speaker="'+slot+'" style="--vc:'+pawnColors[slot]+'"><i></i><b>'+esc(player.name)+(self?' · вы':'')+'</b><span>'+(quiet?'Без звука':muted?'Слушает':'В эфире')+'</span>'+(muted?off:mic)+listen+'</div>';
  }).join('');
  if(c.display!==rows){$v('Members').innerHTML=rows;c.display=rows}
 }
 function speaking(c,slot){
  const row=box.querySelector('[data-speaker="'+slot+'"]');
  if(!row)return;
  row.classList.add('talking');
  clearTimeout(c.speakers.get(slot));
  c.speakers.set(slot,setTimeout(()=>row.classList.remove('talking'),270));
 }
 function mute(c){
  c.attempt++;c.asking=false;
  if(c.node){c.node.port.onmessage=null;c.node.disconnect();c.node=null}
  c.source?.disconnect();c.source=null;
  c.stream?.getTracks().forEach(track=>track.stop());c.stream=null;
  if(c.socket?.readyState===1&&c.ready)c.socket.send('mute');
  if(c===call)draw();
 }
 function leave(why=''){
  const c=call;call=null;error=why;clearTimeout(timer);
  if(c){
   mute(c);
   c.socket?.close();c.audio.close().catch(()=>{});
   for(const t of c.speakers.values())clearTimeout(t);
  }
  if(why&&box?.hidden)notify(why);
  draw();
 }
 function reset(){if(box)box.hidden=true;leave()}
 function transmit(c){
  if(c!==call||!c.ready||!c.stream||!c.node||c.socket.readyState!==1)return;
  const capture=c.node;
  c.socket.send('talk');
  capture.port.onmessage=e=>{
   if(c!==call||c.node!==capture||!c.stream||c.socket.readyState!==1||c.socket.bufferedAmount>6400||c.members.length<2)return;
   c.socket.send(e.data);speaking(c,c.slot);
  };
 }
 async function enable(c){
  if(c!==call||c.asking||c.stream)return;
  error='';c.asking=true;
  const n=++c.attempt;
  draw();
  let stream;
  try{
   if(!navigator.mediaDevices?.getUserMedia||!c.audio.audioWorklet)throw Error('unsupported');
   c.audio.resume().catch(()=>{});
   stream=await navigator.mediaDevices.getUserMedia({video:false,audio:{
    echoCancellation:true,noiseSuppression:true,autoGainControl:true,channelCount:1
   }});
   if(c!==call||n!==c.attempt){stream.getTracks().forEach(t=>t.stop());return}
   c.stream=stream;
   c.worklet??=c.audio.audioWorklet.addModule('voice-worklet.js').catch(err=>{c.worklet=null;throw err});
   await c.worklet;
   if(c!==call||n!==c.attempt)return;
   const track=stream.getAudioTracks()[0];
   if(!track||track.readyState==='ended')throw Error('ended');
   track.onended=()=>{
    if(c===call&&c.stream===stream){error='Микрофон отключён. Подключи его заново.';mute(c)}
   };
   c.source=c.audio.createMediaStreamSource(stream);
   c.node=new AudioWorkletNode(c.audio,'table-microphone',{numberOfInputs:1,numberOfOutputs:1,outputChannelCount:[1]});
   c.node.onprocessorerror=()=>{
    if(c===call&&c.stream===stream){error='Захват звука остановлен. Включи микрофон повторно.';mute(c)}
   };
   c.source.connect(c.node);c.node.connect(c.audio.destination);
   c.asking=false;transmit(c);draw();
  }catch(err){
   if(c!==call||n!==c.attempt)return;
   error=err.name==='NotAllowedError'?'Нет доступа к микрофону. Разреши его для сайта или оставайся слушателем.':
    err.name==='NotFoundError'?'Микрофон не найден. Можно слушать других.':
    err.message==='unsupported'?'Микрофон недоступен в этом браузере. Открой сайт по HTTPS в обычном браузере.':
    'Не удалось включить микрофон. Проверь устройство и разрешения.';
   mute(c);
  }
 }
 function play(c,buffer){
  const audio=c.audio;
  if(buffer.byteLength!==641||audio.state!=='running')return;
  const bytes=new Uint8Array(buffer),slot=bytes[0];
  if(slot===c.slot||c.silenced.has(slot)||!c.members.some(p=>p.slot===slot&&!p.muted))return;
  const now=audio.currentTime,prev=c.until.get(slot)??0;
  if(prev-now>.23)return;
  const when=prev>now?prev:now+.065;
  const chunk=audio.createBuffer(1,640,16000),samples=chunk.getChannelData(0);
  for(let i=0;i<640;i++)samples[i]=decoded[bytes[i+1]];
  const src=audio.createBufferSource();
  src.buffer=chunk;src.connect(c.mix);src.onended=()=>src.disconnect();
  src.start(when);c.until.set(slot,when+.04);speaking(c,slot);
 }
 function join(withMic){
  if(call||!online||!link||!S||S.local)return;
  error='';
  try{
   const audio=new (window.AudioContext||window.webkitAudioContext)({latencyHint:'interactive'});
   const c=call={audio,attempt:0,ready:false,stream:null,slot:S.players[selfIndex()].color,
    members:[],silenced:new Set(),speakers:new Map(),until:new Map(),session:link};
   c.mix=audio.createDynamicsCompressor();c.mix.connect(audio.destination);
   audio.onstatechange=()=>{if(c===call)draw()};
   audio.resume().catch(()=>{if(c===call)draw()});
   const ws=c.socket=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/voice');
   ws.binaryType='arraybuffer';
   timer=setTimeout(()=>{if(c===call&&!c.ready)leave('Голосовой чат не отвечает. Подключись ещё раз.')},12000);
   ws.onopen=()=>{
    if(call!==c||link!==c.session)return ws.close();
    ws.send(JSON.stringify({code:c.session.code,token:c.session.token}));
   };
   ws.onmessage=e=>{
    if(call!==c)return;
    if(typeof e.data!=='string'){play(c,e.data);return}
    const data=JSON.parse(e.data);
    c.members=data.members;
    for(const slot of c.silenced)if(!c.members.some(m=>m.slot===slot))c.silenced.delete(slot);
    if(!c.ready){clearTimeout(timer);c.ready=true;transmit(c)}
    draw();
   };
   ws.onclose=e=>{
    if(c!==call)return;
    leave(e.code===4009?'Голос открыт в другой вкладке.':e.code===4003?'Голосовой чат доступен только участникам стола.':'Связь с голосовым чатом прервалась. Подключись ещё раз.');
   };
   draw();
   if(withMic)enable(c);
  }catch{leave('Не удалось подключиться к голосовому чату в этом браузере.')}
 }
 return {init,button,toggle,sync:draw,reset};
})();
