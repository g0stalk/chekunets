'use strict';
const WebSocket=require('faye-websocket');

// Each table has its own live sockets. No audio goes into SQLite or the turn log.
function voiceRelay(){
 const rooms=new Map();
 function broadcast(room){
  const list=JSON.stringify({members:[...room.values()].map(({slot,muted})=>({slot,muted}))});
  for(const p of room.values())p.ws.send(list);
 }
 function drop(code,id,why=4003){
  const room=rooms.get(code),p=room?.get(id);
  if(!p)return;
  room.delete(id);
  if(!room.size)rooms.delete(code);else broadcast(room);
  if(p.ws.readyState<2)p.ws.close(why);
 }
 function attach(server,authenticate){
  server.on('upgrade',(req,socket,head)=>{
   const origin=req.headers.origin,host=req.headers.host;
   const local=/^(localhost|127\.0\.0\.1|\[::1\])(:[0-9]+)?$/.test(host);
   if(req.url!=='/voice'||!host||!(origin==='https://'+host||(local&&origin==='http://'+host))||
      !WebSocket.isWebSocket(req)||req.headers['sec-websocket-version']!=='13'){
    socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');return;
   }
   const ws=new WebSocket(req,socket,head,[],{maxLength:32768});
   let member,code,id,room,until=0,count=0,alive=true;
   const authTimer=setTimeout(()=>{if(!member)socket.destroy()},6500);
   const heartbeat=setInterval(()=>{
    if(!alive||!socket.writable)return socket.destroy();
    alive=false;
    ws.ping('v',()=>{alive=true});
   },18000);
   function cleanup(){
    clearTimeout(authTimer);clearInterval(heartbeat);
    if(member&&room.get(id)===member)drop(code,id,1000);
   }
   socket.once('close',cleanup);
   ws.on('close',cleanup);
   ws.on('error',()=>socket.destroy());
   ws.on('message',e=>{
    if(ws.readyState!==1)return;
    const now=Date.now();
    if(now>=until){until=now+1000;count=0}
    if(++count>55)return ws.close(4008);
    const data=e.data;
    if(!member){
     try{
      if(typeof data!=='string'||data.length>256)throw Error();
      const auth=JSON.parse(data);
      if(!auth||typeof auth.code!=='string'||typeof auth.token!=='string')throw Error();
      const info=authenticate({code:auth.code,token:auth.token});
      code=info.code;id=info.id;
      const slot=info.state.players.find(p=>p.id===id).color;
      clearTimeout(authTimer);
      drop(code,id,4009);
      room=rooms.get(code)||new Map();rooms.set(code,room);
      member={ws,socket,slot,muted:true};
      room.set(id,member);broadcast(room);
     }catch{ws.close(4003)}
     return;
    }
    if(room.get(id)!==member)return;
    if(typeof data==='string'){
     if(data!=='mute'&&data!=='talk')return ws.close(4002);
     if(member.muted!==(data==='mute')){
      member.muted=data==='mute';broadcast(room);
     }
     return;
    }
    // One 40 ms frame, mono, 16 kHz, logarithmic 8-bit samples.
    if(!Buffer.isBuffer(data)||data.length!==640)return ws.close(4002);
    if(member.muted||room.size===1)return;
    const frame=Buffer.allocUnsafe(641);
    frame[0]=member.slot;data.copy(frame,1);
    for(const peer of room.values()){
     if(peer!==member&&peer.ws.readyState===1&&peer.socket.writableLength<24000)peer.ws.send(frame);
    }
   });
  });
 }
 function close(){
  for(const room of rooms.values())for(const p of room.values())p.socket.destroy();
  rooms.clear();
 }
 return {attach,drop,close};
}
module.exports={voiceRelay};
