'use strict';
const http = require('node:http');
const {voiceRelay}=require('./voice-relay.js');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const {DatabaseSync} = require('node:sqlite');
const {newRoom, act, addPlayer, rematch} = require('./rules.js');
const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const newCode = () => Array.from({length:6},()=>alphabet[crypto.randomInt(32)]).join('');
const identity = (code,token) => crypto.createHash('sha256').update(code+'.'+token).digest('hex').slice(0,32);
function reject(msg,status=400){throw Object.assign(new Error(msg),{status})}
const missed = 'Комната не найдена. Проверьте код или создайте новую.';
function buildService(file){
 if(file!==':memory:')fs.mkdirSync(path.dirname(file),{recursive:true});
 const db=new DatabaseSync(file);
 db.exec('PRAGMA journal_mode=WAL;CREATE TABLE IF NOT EXISTS rooms(code TEXT PRIMARY KEY, updated INTEGER NOT NULL, state TEXT NOT NULL)');
 const read=db.prepare('SELECT state FROM rooms WHERE code=?');
 const save=db.prepare('INSERT OR REPLACE INTO rooms(code,updated,state) VALUES(?,?,?)');
 const active=new Map(), listeners=new Map(),voice=voiceRelay();
 function load(code){const row=read.get(code);return row?JSON.parse(row.state):null}
 function touch(code,id){
  if(!active.has(code))active.set(code,new Map());
  active.get(code).set(id,Date.now());
 }
 function online(code){return [...(active.get(code)||[])].filter(([,at])=>Date.now()-at<45000).map(([id])=>id)}
 function prune(){
  const now=Date.now();
  for(const [code,times] of active){
   for(const [id,t] of times)if(now-t>90000)times.delete(id);
   if(!times.size)active.delete(code);
  }
  db.prepare('DELETE FROM rooms WHERE updated < ?').run(now-7*86400000);
 }
 // Chat has its own cursor. Messages wake the same long poll without changing a turn's revision.
 function view(code,id,s,rev,chatSeq){
  const {fund,event,chat,...state}=s;
  const feed=chat||{seq:0,items:[]};
  const since=Number.isSafeInteger(chatSeq)&&chatSeq>=0?chatSeq:0;
  const messages=since===feed.seq?null:{
   seq:feed.seq,reset:since<(feed.reset||0),resetAt:feed.reset||0,items:feed.items.filter(m=>m.seq>since)
  };
  return {code,id,rev:s.rev,playersOnline:online(code),state:rev===s.rev?null:state,chat:messages};
 }
 function commit(code,s,changed=true){
  if(changed)s.rev++;
  save.run(code,Date.now(),JSON.stringify(s));
  for(const wake of [...(listeners.get(code)||[])])wake(s);
 }
 function postChat(code,s,seat,body){
  const {text,key}=body;
  if(typeof text!=='string'||text.length>280||typeof key!=='string'||!/^[a-f0-9]{24}$/.test(key))
   reject('Сообщение должно содержать от 1 до 280 символов.');
  const content=text.replace(/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/g,' ').trim();
  if(!content.replace(/[\s\u200b-\u200f\ufeff]/g,''))reject('Введите сообщение.');
  const {id,name,color}=s.players[seat],feed=s.chat??={seq:0,items:[]};
  if((feed.reset||0)>(body.chatSeq||0))reject('Уже началась новая партия. Обновите чат.',409);
  if(feed.items.some(m=>m.from===id&&m.key===key))return;
  const at=Date.now();
  if(feed.items.filter(m=>m.from===id&&at-m.at<5000).length>=6)
   reject('Много сообщений подряд. Подождите несколько секунд.',429);
  feed.items.push({seq:++feed.seq,from:id,name,color,at,text:content,key});
  if(feed.items.length>80)feed.items.shift();
  commit(code,s,false);
 }
 function request(op,body){
  if(!body||typeof body.token!=='string'||!/^[a-f0-9]{48}$/.test(body.token))reject('Обновите страницу для входа.',401);
  let code=body.code;
  const create=op==='create';
  if(create){
   if(db.prepare('SELECT count(*) AS n FROM rooms').get().n>=4000)reject('Нет свободных комнат. Попробуйте позже.',503);
   do{code=newCode()}while(load(code));
  }
  if(typeof code!=='string'||!/^[A-HJ-NP-Z2-9]{6}$/.test(code))reject('Введите шесть символов кода стола.');
  const id=identity(code,body.token);
  let s=create?newRoom():load(code);
  if(!s)reject(missed,404);
  const seat=s.players.findIndex(p=>p.id===id);
  if((create||op==='join')&&seat===-1){
   if(typeof body.name!=='string'||body.name.length>18||!Number.isInteger(body.color)||body.color<0||body.color>5)reject('Проверьте имя и цвет фишки.');
   try{addPlayer(s,id,body.name,body.color)}catch(e){reject(e.message)}
   touch(code,id);commit(code,s);
   return view(code,id,s);
  }
  if(seat<0)reject('Ваше место не найдено. Присоединитесь заново.',403);
  touch(code,id);
  if(op==='leave'){
   voice.drop(code,id);active.get(code).delete(id);
   if(s.phase==='lobby'&&seat>0){s.players.splice(seat,1);commit(code,s)}
   return {ok:true};
  }
  if(op==='chat'){
   postChat(code,s,seat,body);
   return view(code,id,s,body.rev,body.chatSeq);
  }
  if(op==='act'){
   if(body.rev!==s.rev)reject('Позиция уже изменилась. Ход обновлён.',409);
   const a=body.action;
   if(!a||typeof a.cmd!=='string'||(a.i!=null&&(!Number.isInteger(a.i)||a.i<0||a.i>39)))reject('Некорректное действие.');
   if(a.cmd==='start'&&s.players.some(p=>!online(code).includes(p.id)))reject('Дождитесь подключения остальных игроков.');
   if(a.cmd==='remove'){
    if(seat!==0||s.phase!=='lobby'||!a.i||!s.players[a.i])reject('Место уже недоступно.');
    voice.drop(code,s.players[a.i].id);active.get(code).delete(s.players[a.i].id);s.players.splice(a.i,1);
   }else{
    try{
     if(a.cmd==='restart'){
      const seq=(s.chat?.seq||0)+1;
      s=rematch(s,seat);s.chat={seq,reset:seq,items:[]};
     }
     else act(s,seat,a);
    }catch(e){reject(e instanceof TypeError?'Проверьте параметры хода.':e.message)}
   }
   commit(code,s);
  }else if(!['join','sync','resume'].includes(op))reject('Команда не найдена.',404);
  return view(code,id,s,op==='sync'?body.rev:undefined,body.chatSeq);
 }
 function wait(reply,res,code,id,rev,chatSeq=0){
  if(!listeners.has(code))listeners.set(code,new Set());
  const set=listeners.get(code);
  if(set.size>=24)reject('Слишком много открытых вкладок.',429);
  function cleanup(){clearTimeout(timer);set.delete(wake);if(!set.size)listeners.delete(code);res.off('close',cleanup)}
  function wake(s){
   cleanup();
   if(!s||!s.players.some(p=>p.id===id))return reply(403,{error:'Место освобождено. Войдите заново.'});
   reply(200,view(code,id,s,rev,chatSeq));
  }
  const timer=setTimeout(()=>wake(load(code)),12500);timer.unref();
  set.add(wake);res.once('close',cleanup);
 }
 const clean=setInterval(prune,3600000);clean.unref();prune();
 return {request,wait,voice,close(){clearInterval(clean);voice.close();db.close()}};
}
const mime={html:'text/html; charset=utf-8',js:'text/javascript; charset=utf-8',css:'text/css; charset=utf-8',webp:'image/webp',pdf:'application/pdf'};
const files=new Map();
for(const name of ['index.html','rules.js','network.js','art.js','dice.js','chat.js','effects.js','voice.js','voice-worklet.js','ui.js','style.css','pieces.webp'])files.set('/'+name,fs.readFileSync(path.join(__dirname,name)));
for(const [name,data] of Object.entries(require('./images.json')))files.set('/cards/'+name,Buffer.from(data,'base64'));
function makeServer(service){
 const rates=new Map();
 const timer=setInterval(()=>rates.clear(),60000);timer.unref();
 const server=http.createServer(async(req,res)=>{
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Referrer-Policy','no-referrer');
  res.setHeader('Permissions-Policy','microphone=(self), camera=()');
  res.setHeader('Content-Security-Policy',"default-src 'self';connect-src 'self' wss://chekunets.onrender.com;style-src 'self' 'unsafe-inline' https://fonts.googleapis.com;font-src 'self' https://fonts.gstatic.com;img-src 'self' data:;frame-ancestors 'none';base-uri 'none';object-src 'none'");
  res.setHeader('Cache-Control','no-store');
  const reply=(status,data)=>{if(!res.destroyed&&!res.writableEnded){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(data))}};
  try{
   let url=req.url.split('?')[0];if(url==='/')url='/index.html';
   if(req.method==='GET'||req.method==='HEAD'){
    if(url==='/health')return reply(200,{ok:true});
    const file=files.get(url);if(!file)return reply(404,{error:'Страница не найдена'});
    res.setHeader('Content-Type',mime[url.split('.').pop()]);
    if(url.startsWith('/cards/')||url==='/pieces.webp')res.setHeader('Cache-Control','public,max-age=86400');
    res.setHeader('Content-Length',file.length);res.end(req.method==='HEAD'?undefined:file);return;
   }
   if(req.method!=='POST'||!url.startsWith('/api/'))reject('Команда не найдена.',404);
   if(!/^application\/json\b/i.test(req.headers['content-type']||''))reject('Ожидается JSON',415);
   if(req.headers['sec-fetch-site']==='cross-site')reject('Откройте игру на её сайте.',403);
   const op=url.slice(5),addr=process.env.RENDER?req.headers['x-forwarded-for']?.split(',').pop()?.trim():req.socket.remoteAddress;
   const k=(addr||'local')+':'+op;
   const count=1+(rates.get(k)||0);rates.set(k,count);
   if(count>({create:20,join:80}[op]||800))reject('Слишком много запросов. Попробуйте через минуту.',429);
   let size=0,chunks=[];
   for await(const buf of req){size+=buf.length;if(size>8192)reject('Слишком большой запрос.',413);chunks.push(buf)}
   let data;
   try{data=JSON.parse(Buffer.concat(chunks).toString('utf8'))}catch{reject('Неверные данные.')}
   const result=service.request(op,data);
   if(op==='sync'&&!result.state&&!result.chat&&data.wait===true){
    service.wait(reply,res,result.code,result.id,result.rev,data.chatSeq);return;
   }
   return reply(200,result);
  }catch(e){reply(e.status||500,{error:e.status?e.message:'Сервер временно недоступен.'})}
 });
 service.voice.attach(server,auth=>service.request('resume',auth));
 server.on('close',()=>clearInterval(timer));
 return server;
}
module.exports={buildService,makeServer};
if(require.main===module){
 const game=buildService(process.env.ROOMS_FILE||path.join(__dirname,'.data','rooms.sqlite'));
 const server=makeServer(game);
 server.listen(Number(process.env.PORT||3000),'0.0.0.0',()=>console.log('Чекунец · порт '+server.address().port));
}
