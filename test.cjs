'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),vm=require('node:vm');
const crypto=require('node:crypto'),assert=require('node:assert/strict'),test=require('node:test');
const {EventEmitter}=require('node:events');
const {buildService,makeServer}=require('./server.js');
const {actor,tiles}=require('./rules.js');
const seat=n=>({token:crypto.randomBytes(24).toString('hex'),name:'Игрок '+n,color:0});
function group(t,count,db=':memory:'){
 const game=buildService(db);if(db===':memory:')t.after(()=>game.close());
 const players=Array.from({length:count},(_,i)=>seat(i));
 const {code}=game.request('create',players[0]);
 assert.match(code,/^[A-Z2-9]{6}$/);
 players.forEach(p=>p.code=code);
 for(const p of players.slice(1))game.request('join',p);
 const view=i=>game.request('resume',players[i]);
 const go=(i,cmd,rev=view(i).rev,payload={})=>game.request('act',{...players[i],rev,action:{cmd,...payload}});
 return {game,players,view,go,code};
}
for(const size of [2,3,4,5,6]){
 test(size+' seats, turn validation, synchronized game',t=>{
  const {game,players,view,go,code}=group(t,size);
  const a=view(0);
  assert.equal(new Set(a.state.players.map(p=>p.color)).size,size);
  assert.equal(a.state.fund,undefined);assert.equal(a.state.event,undefined);
  assert(!JSON.stringify(a).includes(players[0].token));
  assert.throws(()=>go(1,'start'));
  if(size===6)assert.throws(()=>game.request('join',{...seat(9),code}));
  go(0,'start');
  assert.throws(()=>game.request('join',{...seat(9),code}));
  assert.throws(()=>go(1,'roll'));
  assert.throws(()=>go(0,'roll',a.rev));
  for(let i=0;i<150;i++){
   const {state:s,rev}=view(0);
   if(s.phase==='won')break;
   const player=actor(s),p=s.players[player];
   const cmd=({roll:'roll',bonus:'roll',card:'card',end:'end',debt:'bankrupt',auction:'bid',buy:p.cash>=tiles[p.pos].price?'buy':'auction'})[s.phase];
   const result=go(player,cmd,rev,{n:0});
   assert.equal(result.rev,rev+1);
   assert.deepEqual(result.state,view((player+1)%size).state);
  }
 });
}
test('Waiting clients receive the next action and reconnect at the same seat',t=>{
 const {game,view,go,players,code}=group(t,2);
 const a=view(1);let received;
 game.wait((status,data)=>{received={status,data}},new EventEmitter(),code,a.id,a.rev);
 go(0,'start');
 assert.equal(received.status,200);assert.equal(received.data.state.phase,'roll');
 game.request('leave',players[1]);assert.equal(view(1).id,a.id);
 assert.throws(()=>game.request('resume',{...seat(9),code}));
});
test('Lobby owner can free a seat',t=>{
 const {game,view,go,code}=group(t,3);const third=view(2).id;
 assert.throws(()=>go(2,'remove',undefined,{i:1}));
 go(0,'remove',undefined,{i:1});
 assert.equal(view(0).state.players[1].id,third);
 assert.throws(()=>view(1));assert.equal(game.request('join',{...seat(4),code}).state.players.length,3);
});
test('Storage reload',t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'chekunets-test-'));
 const file=path.join(dir,'check.sqlite');
 const {game,view,go,players}=group(t,2,file);
 go(0,'start');go(0,'roll');
 const state=view(0).state;game.close();
 const game2=buildService(file);
 try{assert.deepEqual(game2.request('resume',players[1]).state,state)}finally{game2.close();fs.unlinkSync(file);fs.rmdirSync(dir)}
});
test('Client loads room link, table, cards and dice from the supplied data',()=>{
 const nodes=new Map();
 function stub(){return {innerHTML:'',classList:{add(){},toggle(){}},querySelector(){return stub()},close(){},showModal(){}}}
 const context=vm.createContext({crypto:globalThis.crypto,structuredClone,console,location:{hash:'#TEST32',protocol:'https:'},window:{addEventListener(){}},document:{body:stub(),addEventListener(){},querySelectorAll(){return []},querySelector(q){if(q.startsWith('['))return null;if(!nodes.has(q))nodes.set(q,stub());return nodes.get(q)}}});
 for(const name of ['rules.js','art.js','network.js','dice.js','effects.js','chat.js','voice.js','ui.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,name),'utf8'),context);
 assert.match(nodes.get('#panel').innerHTML,/TEST32/);
 assert.match(nodes.get('#board').innerHTML,/data-do="previewDice"/);
 assert.equal(nodes.get('#board').innerHTML.split('data-do="tile"').length-1,40);
 vm.runInContext("S=newRoom();addPlayer(S,'a','Один',0);addPlayer(S,'b','Два',1);host=true;room='TEST32';me='a';render();",context);
 assert.match(nodes.get('#panel').innerHTML,/Скопировать ссылку/);
 vm.runInContext("act(S,0,{cmd:'start'});render();",context);
 assert.match(nodes.get('#panel').innerHTML,/Бросить кубики/);
 assert.doesNotMatch(nodes.get('#board').innerHTML,/previewDice/);
 assert.equal(Object.keys(require('./images.json')).length,86);
 const run=source=>vm.runInContext(source,context);
 for(let n=1;n<=6;n++){
  const cube=run('die('+n+')');
  const dots=cube.split('<span class="face">').slice(1).map(face=>face.split('class="dot"').length-1);
  assert.equal(dots[0],n);
  assert.deepEqual([...dots].sort(),[1,2,3,4,5,6]);
  assert.equal(dots[0]+dots[2],7);
  assert.equal(dots[1]+dots[3],7);
  assert.equal(dots[4]+dots[5],7);
 }
 const route=(start,steps)=>{
  const before=run('structuredClone(S)');
  before.players[0].pos=start;
  const after=structuredClone(before);
  after.steps={player:0,start,steps};
  after.players[0].pos=(start+steps+40)%40;
  context.before=before;context.after=after;
  return Array.from(run('motionPath(before,after)'));
 };
 assert.deepEqual(route(38,5),[39,0,1,2,3]);
 assert.deepEqual(route(1,-2),[0,39]);
 assert.deepEqual(route(9,3),[10,11,12]);
 assert.equal(route(12,37).length,37);
 route(25,5);
 run('after.steps=null;after.players[0].pos=10;after.players[0].jail=1;after.rolls++;after.dice=[3,2]');
 assert.deepEqual(Array.from(run('motionPath(before,after)')),[26,27,28,29,30,10]);
 run('before.players[0].pos=26;after.dice=[2,2];before.doubles=2');
 assert.deepEqual(Array.from(run('motionPath(before,after)')),[27,28,29,30,10]);
 run('before.players[0].pos=9;before.phase="card";before.card=30;after.rolls=before.rolls');
 assert.deepEqual(Array.from(run('motionPath(before,after)')),[10]);
 run('before.players[0].pos=10;before.players[0].jail=1;after.players[0].jail=2');
 assert.deepEqual(Array.from(run('motionPath(before,after)')),[]);

 run('S.players[0].pos=37;S.doubles=2;before=structuredClone(S);random=()=>2;act(S,0,{cmd:"roll"});render()');
 assert.deepEqual(Array.from(run('motionPath(before,S)')),[38,39,0,1,2,3,10]);
 const receipt=nodes.get('#panel').innerHTML;
 assert.match(receipt,/Третий дубль/);
 run('S.rev=before.rev+1');
 assert.equal(run('effects.changes(before,S).type'),'jail');
 assert.match(receipt,/Изолятор/);
 assert.match(receipt,/За проход через старт.*\+20\s000[\s\S]*?Налог.*−20\s000[\s\S]*?Баланс.*150\s000/);
 assert.doesNotMatch(receipt,/ещё один ход/);
 run('act(S,0,{cmd:"end"});render()');
 assert.doesNotMatch(nodes.get('#panel').innerHTML,/taxReceipt|Третий дубль/);
 run('S.players[1].pos=37;before=structuredClone(S);act(S,1,{cmd:"roll"});S.rev++;render()');
 assert.equal(run('effects.changes(before,S).type'),'debit');
 assert.match(nodes.get('#panel').innerHTML,/taxReceipt/);
 run('S=structuredClone(before);current(S).pos=4;S.doubles=2;before=structuredClone(S);act(S,1,{cmd:"roll"})');
 assert.deepEqual(Array.from(run('motionPath(before,S)')),[5,6,7,8,9,10]);
 assert.equal(run('current(S).jail'),1);
 run('S=structuredClone(before);current(S).pos=10;before=structuredClone(S);act(S,1,{cmd:"roll"})');
 assert.deepEqual(Array.from(run('motionPath(before,S)')),[11,12,13,14,15,16,10]);
});
test('HTTP handler serves the board, assets and multiplayer requests',async t=>{
 const app=buildService(':memory:'),server=makeServer(app);t.after(()=>{server.close();app.close()});
 const call=(url,body)=>new Promise(resolve=>{
  const req={method:body?'POST':'GET',headers:{'content-type':'application/json'},url,socket:{remoteAddress:'local'},async *[Symbol.asyncIterator](){yield Buffer.from(JSON.stringify(body))}};
  const res={status:200,setHeader(){},writeHead(s){this.status=s},end(data){resolve({status:this.status,data})}};
  server.emit('request',req,res);
 });
 assert.match((await call('/')).data.toString(),/Чекунец/);
 assert.equal((await call('/health')).status,200);
 for(const file of ['dice.js','effects.js','chat.js','voice.js','voice-worklet.js'])assert.equal((await call('/'+file)).status,200);
 for(const file of Object.keys(require('./images.json')))assert.equal((await call('/cards/'+file)).status,200);
 assert.equal((await call('/server.js')).status,404);
 const a=seat(0),b=seat(1);
 const first=JSON.parse((await call('/api/create',a)).data);
 const joined=JSON.parse((await call('/api/join',{...b,code:first.code})).data);
 const start=await call('/api/act',{...a,code:first.code,action:{cmd:'start'},rev:joined.rev});
 assert.equal(JSON.parse(start.data).state.phase,'roll');
 const msg=await call('/api/chat',{...b,code:first.code,rev:joined.rev+1,key:chatKey(),text:'Привет'});
 assert.equal(msg.status,200);assert.equal(JSON.parse(msg.data).state,null);
 const sync=JSON.parse((await call('/api/sync',{...a,code:first.code,rev:joined.rev+1,chatSeq:0})).data);
 assert.equal(sync.chat.items[0].text,'Привет');assert.equal(sync.state,null);
});

test('Dice impacts fit the animation and the shortened sound stays in range',()=>{
 const fx=require('./dice.js');
 const plan=fx.plan();
 assert.equal(plan.length,2);
 for(const die of plan){
  assert.equal(die.hits.at(-1),1);
  assert.ok(die.hits.every((t,k)=>t>(die.hits[k-1]||0)));
 }
 for(const short of [false,true]){
  const [left,right]=fx.synthesize(plan,short);
  assert.equal(left.length,right.length);
  assert.equal(left.length,Math.ceil(fx.rate*(short ? .66 : 1.75)));
  assert.notDeepEqual(left,right);
  for(const channel of [left,right]){
   assert.ok(channel.every(sample=>Number.isFinite(sample)&&Math.abs(sample)<.82));
   assert.ok(channel.some(sample=>Math.abs(sample)>.1));
  }
  if(!short)for(const d of plan){
   for(const hit of d.hits){
    const t=Math.round((d.delay+d.duration*hit)*fx.rate/1000);
    assert.ok(left.subarray(t,t+180).some(x=>Math.abs(x)>.003));
   }
  }
 }
});

test('Audio respects mute, cancels playback and works without Web Audio',()=>{
 const events=[];
 class FakeContext{
  createBuffer(){return {copyToChannel(data,c){events.push('channel '+c)}}}
  createBufferSource(){return {connect(){},disconnect(){},start(){events.push('start')},stop(){events.push('stop')}}}
 }
 const element={classList:{toggle(){}},close(){}};
 const context=vm.createContext({console,location:{hash:''},window:{AudioContext:FakeContext,addEventListener(){}},
  document:{body:element,querySelector(){return element},querySelectorAll(){return []},addEventListener(){}}});
 const run=source=>vm.runInContext(source,context);
 for(const name of ['rules.js','art.js','network.js','dice.js','effects.js','chat.js','voice.js','ui.js'])run(fs.readFileSync(path.join(__dirname,name),'utf8'));
 run('playDiceSound(diceFX.plan())');
 assert.deepEqual(events,['channel 0','channel 1','start']);
 run("handle({dataset:{do:'sound'}});playDiceSound(diceFX.plan())");
 assert.deepEqual(events,['channel 0','channel 1','start','stop']);
 run('sound=true;ctx=null;delete window.AudioContext;playDiceSound(diceFX.plan())');
 assert.equal(events.length,4);
});

const {act,addPlayer,newRoom,rematch}=require('./rules.js');
function withDice(t,a,b,play){
 const dice=[a,b];
 const stub=t.mock.method(globalThis.crypto,'getRandomValues',arr=>{
  assert.ok(dice.length);
  arr[0]=dice.shift()-1;
  return arr;
 });
 try{return play()}finally{stub.mock.restore()}
}
function rollAt(t,s,a,b){
 withDice(t,a,b,()=>act(s,s.turn,{cmd:'roll'}));
 assert.deepEqual(s.dice,[a,b]);
}
function position(pos,cash=100000){
 const s=newRoom(true);
 addPlayer(s,'a','А',0);addPlayer(s,'b','Б',1);
 act(s,0,{cmd:'start'});
 Object.assign(s.players[0],{pos,cash});
 return s;
}
test('Passing Start pays once before the tax even with no money',t=>{
 for(const cash of [0,100000]){
  const s=position(38,cash);
  rollAt(t,s,2,3);
  assert.equal(s.players[0].pos,3);
  assert.equal(s.players[0].cash,cash);
  assert.equal(s.phase,'end');assert.equal(s.bills.length,0);
  assert.equal(s.steps.startBonus,20000);
  assert.equal(s.log.filter(e=>e.includes('проход через старт')).length,1);
  assert.match(s.log[0],/Налог\s+−20\s000/);
  assert.ok(s.log.findIndex(e=>/старт\s+\+20\s000/.test(e))>0);
  assert.match(s.notice,/\+20\s000.*−20\s000/);
  act(s,0,{cmd:'end'});
  assert.equal(s.steps,null);assert.equal(s.players[0].cash,cash);
 }
});
test('Leaving Start is not a new lap, landing on Start pays once',t=>{
 const first=position(0);
 rollAt(t,first,1,2);
 assert.equal(first.players[0].cash,80000);assert.equal(first.phase,'end');
 assert.doesNotMatch(first.notice,/\+/);
 const poor=position(0,10000);
 rollAt(t,poor,1,2);
 assert.equal(poor.phase,'debt');assert.equal(poor.bills[0].n,20000);
 const exact=position(37);
 rollAt(t,exact,1,2);
 assert.equal(exact.players[0].cash,120000);assert.equal(exact.players[0].pos,0);
 act(exact,0,{cmd:'end'});assert.equal(exact.players[0].cash,120000);
});
test('Third consecutive double walks the full distance before jail and ends the turn',t=>{
 const s=position(8);
 for(const n of [1,2]){
  rollAt(t,s,n,n);
  assert.equal(s.extra,true);assert.equal(s.doubles,n);
  if(s.phase==='buy')act(s,0,{cmd:'buy'});
  act(s,0,{cmd:'end'});assert.equal(s.turn,0);
 }
 rollAt(t,s,4,4);
 assert.equal(s.players[0].pos,10);assert.equal(s.players[0].jail,1);
 assert.equal(s.steps.start,14);assert.equal(s.steps.steps,8);
 assert.equal(s.steps.thirdDouble,true);assert.equal(s.extra,false);assert.equal(s.phase,'end');
 assert.equal(s.lots[22].owner,-1);assert.equal(s.doubles,0);
 assert.throws(()=>act(structuredClone(s),0,{cmd:'buy'}));
 act(s,0,{cmd:'end'});assert.equal(s.turn,1);assert.equal(s.doubles,0);
});
test('A third double can cross Start onto Tax or land on Go to Jail',t=>{
 const s=position(37,0);
 s.doubles=2;
 rollAt(t,s,3,3);
 assert.equal(s.players[0].pos,10);assert.equal(s.players[0].jail,1);
 assert.equal(s.steps.taxTile,3);assert.equal(s.players[0].cash,0);
 assert.equal(s.phase,'end');assert.equal(s.extra,false);
 assert.equal(s.steps.startBonus,20000);
 const jailed=position(26);
 jailed.doubles=2;
 rollAt(t,jailed,2,2);
 assert.equal(jailed.players[0].pos,10);assert.equal(jailed.players[0].jail,1);
 assert.equal(jailed.extra,false);assert.equal(jailed.phase,'end');
 assert.equal(jailed.log.filter(x=>x.includes('отправляется в изолятор')).length,1);
});
test('Third double skips card and purchase prompts and does not count the jump as a lap',t=>{
 const s=position(27);s.doubles=2;
 const event=s.event.slice();
 rollAt(t,s,3,3);
 assert.equal(s.players[0].pos,10);assert.equal(s.players[0].cash,100000);
 assert.equal(s.phase,'end');assert.equal(s.card,undefined);assert.deepEqual(s.event,event);
 const crossed=position(39);crossed.doubles=2;
 rollAt(t,crossed,1,1);
 assert.equal(crossed.players[0].cash,120000);assert.equal(crossed.players[0].jail,1);
 assert.equal(crossed.lots[1].owner,-1);assert.equal(crossed.phase,'end');
});
test('Third double settles rent once and keeps jail status through debt resolution',t=>{
 const s=position(35,0);s.doubles=2;s.lots[39].owner=1;s.lots[37].owner=0;
 const owed=tiles[39].rent[0];
 rollAt(t,s,2,2);
 assert.equal(s.phase,'debt');assert.equal(s.players[0].jail,1);
 assert.equal(s.bills[0].n,owed);assert.equal(s.players[0].pos,10);
 act(s,0,{cmd:'mortgage',i:37});
 assert.equal(s.players[1].cash,150000+owed);
 assert.equal(s.players[0].cash,tiles[37].loan-owed);
 assert.equal(s.phase,'end');assert.equal(s.players[0].jail,1);
 act(s,0,{cmd:'end'});assert.equal(s.turn,1);
});
test('A card bonus and a double to leave jail do not award another throw',t=>{
 const bonus=position(37);
 bonus.phase='bonus';bonus.doubles=2;
 rollAt(t,bonus,3,3);
 assert.equal(bonus.players[0].pos,3);assert.equal(bonus.extra,false);
 assert.equal(bonus.steps.thirdDouble,undefined);
 assert.equal(bonus.players[0].cash,100000);
 const release=position(10);
 release.players[0].jail=1;
 rollAt(t,release,2,2);
 assert.equal(release.players[0].pos,14);
 assert.equal(release.players[0].jail,0);
 assert.equal(release.extra,false);
});
test('Online players see identical Start and tax amounts after three doubles, even on reconnect',t=>{
 const {go,view}=group(t,2);
 const roll=(i,a,b)=>withDice(t,a,b,()=>go(i,'roll').state);
 go(0,'start');
 roll(0,5,6);go(0,'buy');go(0,'end');
 roll(1,1,2);go(1,'end');
 for(const dest of [21,31]){
  const step=roll(0,5,5);
  assert.equal(step.players[0].pos,dest);assert.equal(step.extra,true);
  go(0,'buy');go(0,'end');
 }
 const prev=view(1).state;
 const s=roll(0,6,6);
 assert.equal(s.turn,0);assert.equal(s.players[0].pos,10);assert.equal(s.players[0].jail,1);
 assert.equal(s.steps.steps,12);assert.equal(s.steps.thirdDouble,true);assert.equal(s.steps.taxTile,3);
 assert.equal(s.players[0].cash,prev.players[0].cash);
 assert.equal(s.steps.startBonus,20000);assert.equal(s.steps.tax,20000);
 assert.deepEqual(view(1).state,s);assert.deepEqual(view(0).state,s);
 assert.throws(()=>go(0,'roll'));
 assert.equal(go(0,'end').state.turn,1);
});
function startAuction(size){
 const s=newRoom(true);
 for(let i=0;i<size;i++)addPlayer(s,String(i),'Игрок '+i,i);
 act(s,0,{cmd:'start'});
 s.phase='buy';s.players[0].pos=1;
 act(s,0,{cmd:'auction'});
 return s;
}
test('Two players agree to a sale at the offered price exactly once',()=>{
 const s=startAuction(2);
 assert.throws(()=>act(s,1,{cmd:'acceptBid',n:0}));
 act(s,1,{cmd:'bid',n:4900});
 assert.equal(actor(s),0);
 assert.throws(()=>act(s,1,{cmd:'acceptBid',n:4900}));
 assert.throws(()=>act(s,0,{cmd:'acceptBid',n:4800}));
 assert.throws(()=>act(s,0,{cmd:'bid',n:4900}));
 assert.throws(()=>act(s,0,{cmd:'bid',n:150001}));
 act(s,0,{cmd:'acceptBid',n:4900});
 assert.equal(s.phase,'end');assert.equal(s.auction,undefined);
 assert.equal(s.lots[1].owner,1);
 assert.deepEqual(s.players.map(p=>p.cash),[150000,145100]);
 assert.throws(()=>act(s,0,{cmd:'acceptBid',n:4900}));
 assert.equal(s.players[1].cash,145100);
 act(s,0,{cmd:'end'});assert.equal(s.turn,1);
});
test('A higher price resets agreement but a player who passed stays out',()=>{
 const s=startAuction(4);
 act(s,1,{cmd:'bid',n:3200});
 act(s,2,{cmd:'acceptBid',n:3200});
 act(s,3,{cmd:'bid',n:0});
 assert.equal(s.lots[1].owner,-1);
 act(s,0,{cmd:'bid',n:4100});
 assert.deepEqual(s.auction.accepted,[]);
 assert.equal(actor(s),1);
 act(s,1,{cmd:'acceptBid',n:4100});
 assert.equal(actor(s),2);
 assert.throws(()=>act(s,2,{cmd:'acceptBid',n:3200}));
 act(s,2,{cmd:'acceptBid',n:4100});
 assert.equal(s.phase,'end');assert.equal(s.lots[1].owner,0);
 assert.deepEqual(s.players.map(p=>p.cash),[145900,150000,150000,150000]);
});
test('All players can decline and the bank keeps the lot',()=>{
 for(let n=2;n<=6;n++){
  const s=startAuction(n);
  for(let i=0;i<n;i++)act(s,actor(s),{cmd:'bid',n:0});
  assert.equal(s.phase,'end');assert.equal(s.lots[1].owner,-1);
  assert.ok(s.players.every(p=>p.cash===150000));
 }
});
test('Three to six players each get a say before the lot changes hands',()=>{
 for(let n=3;n<=6;n++){
  const s=startAuction(n);
  act(s,1,{cmd:'bid',n:3600});
  for(let i=0;i<n-1;i++){
   assert.equal(s.phase,'auction');assert.equal(s.lots[1].owner,-1);
   act(s,actor(s),{cmd:'acceptBid',n:3600});
  }
  assert.equal(s.phase,'end');assert.equal(s.lots[1].owner,1);
  assert.equal(s.players[1].cash,146400);
 }
});
test('End during bidding cancels unsettled purchases and local rematch preserves seats',()=>{
 const s=startAuction(3);
 act(s,1,{cmd:'bid',n:5500});
 assert.equal(actor(s),2);
 act(s,0,{cmd:'finishGame'});
 assert.equal(s.phase,'finished');assert.equal(s.auction,undefined);
 assert.equal(s.lots[1].owner,-1);assert.equal(s.players[1].cash,150000);
 assert.throws(()=>act(s,2,{cmd:'acceptBid',n:5500}));
 assert.throws(()=>act(s,0,{cmd:'end'}));
 const next=rematch(s,0);
 assert.equal(next.phase,'roll');assert.equal(next.round,1);
 assert.deepEqual(next.players.map(p=>p.name),s.players.map(p=>p.name));
 assert.ok(next.players.every(p=>p.pos===0&&p.cash===150000));
});
test('Host can finish outside their turn, all guests get results, rematch uses same room',t=>{
 const {game,go,view,code}=group(t,3);
 assert.throws(()=>go(0,'finishGame'));
 go(0,'start');
 go(0,'offer',undefined,{to:1,give:[],take:[],pay:2000,get:0});
 const waiting=view(1);
 assert.equal(waiting.state.phase,'trade');
 assert.throws(()=>go(1,'finishGame'));
 assert.throws(()=>go(2,'finishGame'));
 let pushed;
 game.wait((status,reply)=>{pushed=reply.state},new EventEmitter(),code,waiting.id,waiting.rev);
 const {state:done}=go(0,'finishGame');
 assert.deepEqual(done,pushed);assert.deepEqual(done,view(2).state);
 assert.equal(done.phase,'finished');assert.equal(done.trade,undefined);
 assert.ok(done.players.every(p=>p.cash===150000));
 assert.throws(()=>go(1,'accept'));
 assert.throws(()=>go(0,'finishGame'));
 assert.throws(()=>go(0,'roll'));
 assert.throws(()=>go(1,'restart'));
 const restarted=go(0,'restart');
 assert.equal(restarted.code,code);assert.equal(restarted.state.phase,'lobby');
 assert.deepEqual(restarted.state.players,done.players);
 assert.equal(go(0,'start').state.phase,'roll');
});

test('The client shows the proper auction actions, end confirmation and results',async()=>{
 const nodes=new Map();
 function stub(){return {innerHTML:'',classList:{add(){},toggle(){}},querySelector(){return stub()},close(){this.open=false},showModal(){this.open=true}}}
 const context=vm.createContext({crypto:globalThis.crypto,structuredClone,console,location:{hash:'',protocol:'https:'},window:{addEventListener(){}},document:{body:stub(),addEventListener(){},querySelectorAll(){return []},querySelector(q){if(q.startsWith('['))return null;if(!nodes.has(q))nodes.set(q,stub());return nodes.get(q)}}});
 const run=source=>vm.runInContext(source,context);
 for(const name of ['rules.js','art.js','network.js','dice.js','effects.js','chat.js','voice.js','ui.js'])run(fs.readFileSync(path.join(__dirname,name),'utf8'));
 const panel=()=>nodes.get('#panel').innerHTML;
 const dialog=()=>nodes.get('#dialog').innerHTML;
 context.startState=startAuction(2);
 run("S=startState;me='0';host=true;render()");
 assert.doesNotMatch(panel(),/Согласиться с ценой/);
 run("submit({cmd:'bid',n:5700})");
 assert.match(panel(),/Согласиться с ценой/);
 assert.match(panel(),/Повысить/);
 assert.match(panel(),/Пас · выйти из торгов/);
 await run("handle({dataset:{do:'acceptBid',price:'5700'}})");
 assert.match(panel(),/покупает/);
 assert.equal(run("S.lots[1].owner"),1);
 run("submit({cmd:'end'});menu()");
 assert.match(dialog(),/Завершить партию/);
 await run("handle({dataset:{do:'endPrompt'}})");
 assert.match(dialog(),/Завершить для всех/);
 await run("handle({dataset:{do:'close'}})");
 assert.equal(run('S.phase'),'roll');
 await run("handle({dataset:{do:'cmd',cmd:'finishGame'}})");
 assert.match(panel(),/Партия завершена/);assert.match(panel(),/Сыграть ещё раз/);
 assert.doesNotMatch(panel(),/Бросить кубики|Сейчас ходит|Завершить ход/);
 await run("handle({dataset:{do:'cmd',cmd:'restart'}})");
 assert.match(panel(),/Бросить кубики/);
 run("S.local=false;me='1';host=false;menu()");
 assert.doesNotMatch(dialog(),/Завершить партию/);
 run("act(S,0,{cmd:'finishGame'});render()");
 assert.match(panel(),/Партия завершена/);
 assert.doesNotMatch(panel(),/Сыграть ещё раз/);
});

function inspectionClient(){
 const nodes=new Map();
 function stub(){return {innerHTML:'',open:false,opened:0,closed:0,scrollTop:0,
  classList:{add(){},remove(){},toggle(){}},querySelector(){return stub()},append(){},
  close(){this.open=false;this.closed++},showModal(){this.open=true;this.opened++}}}
 const context=vm.createContext({crypto:globalThis.crypto,structuredClone,console,location:{hash:'',protocol:'https:'},
  window:{addEventListener(){}},document:{body:stub(),addEventListener(){},querySelectorAll(){return []},
   querySelector(q){if(q.startsWith('['))return null;if(!nodes.has(q))nodes.set(q,stub());return nodes.get(q)}}});
 const run=source=>vm.runInContext(source,context);
 for(const name of ['rules.js','art.js','network.js','dice.js','effects.js','chat.js','voice.js','ui.js'])run(fs.readFileSync(path.join(__dirname,name),'utf8'));
 const dialog=nodes.get('#dialog'),label=stub();
 dialog.querySelector=()=>label;
 run("room='TEST32';link={};me='a';S=newRoom();addPlayer(S,'a','Один',0);addPlayer(S,'b','Два',1);act(S,0,{cmd:'start'});S.phase='end';render()");
 const send=changes=>run(`{const state=structuredClone(S);state.rev++;${changes};applyReply(link,{id:me,playersOnline:['a','b'],rev:state.rev,state})}`);
 return {run,context,send,dialog,label};
}

test('An open deed survives a remote turn and reflects ownership, rent and permissions',async()=>{
 const {run,send,dialog,label}=inspectionClient();
 run('tileInfo(1)');
 dialog.scrollTop=120;
 const initial=dialog.innerHTML;
 send("act(state,0,{cmd:'end'})");
 assert.equal(dialog.innerHTML,initial);
 assert.equal(label.textContent,'Ходит · Два');
 assert.equal(dialog.open,true);
 assert.equal(dialog.scrollTop,120);
 send("state.players[1].pos=1;state.phase='buy';act(state,1,{cmd:'buy'})");
 assert.match(dialog.innerHTML,/Владелец · <b>Два/);
 assert.match(dialog.innerHTML,/currentRent/);
 assert.doesNotMatch(dialog.innerHTML,/data-cmd="mortgage"/);
 assert.equal(dialog.scrollTop,120);
 send("state.lots[1].owner=0;act(state,1,{cmd:'end'})");
 assert.equal(label.textContent,'Ваш ход');
 assert.match(dialog.innerHTML,/data-cmd="mortgage"/);
 assert.equal(dialog.opened,1);
 assert.equal(dialog.closed,0);
 await run("handle({dataset:{do:'close'}})");
 send("state.phase='end'");
 assert.equal(dialog.open,false);
 assert.equal(dialog.opened,1);
});

test('Both portfolios stay on the selected player during purchases and reconnects',()=>{
 for(const index of [0,1]){
  const {run,send,dialog}=inspectionClient();
  run('bag('+index+')');
  const title=index?'Два':'Один';
  dialog.scrollTop=73;
  send("act(state,0,{cmd:'end'})");
  send("state.players[1].pos=1;state.phase='buy';act(state,1,{cmd:'buy'});state.rev+=3");
  assert.match(dialog.innerHTML,new RegExp('<h2>'+title+'</h2>'));
  if(index){
   assert.match(dialog.innerHTML,/Бахмут/);
   assert.match(dialog.innerHTML,/144\s000/);
  }else assert.match(dialog.innerHTML,/Пока нет имущества/);
  assert.equal(dialog.scrollTop,73);
  assert.equal(dialog.closed,0);
  assert.equal(dialog.opened,1);
  if(index)run('dialog.close()'); // Escape closes the native dialog directly.
  send("act(state,0,{cmd:'finishGame'})");
  assert.equal(dialog.open,false);
  assert.equal(dialog.opened,1);
 }
});

test('An opponent rolling dice never blocks browsing or dismisses an inspection',async()=>{
 const {run,send,context,dialog}=inspectionClient();
 send("act(state,0,{cmd:'end'})");
 context.document.createElement=()=>({append(){},querySelector(){return {}}});
 run("tileInfo(5);let finishRoll;rollCubes=()=>new Promise(resolve=>{finishRoll=resolve})");
 const rolling=run("playChange(S,S,true,[])");
 assert.equal(run('board.inert||panel.inert'),false);
 assert.equal(dialog.open,true);
 await run("handle({dataset:{do:'close'}})");
 await run("handle({dataset:{do:'bag',i:'1'}})");
 assert.equal(run('!!motion'),true);
 assert.match(dialog.innerHTML,/<h2>Два<\/h2>/);
 run('finishRoll()');
 await rolling;
 assert.equal(run('motion'),null);
 assert.equal(dialog.open,true);
 assert.equal(dialog.opened,2);
 assert.equal(dialog.closed,1);
});

test('Local property commands close the deed only after the action succeeds',async()=>{
 const {run,dialog}=inspectionClient();
 run("S.local=true;S.phase='buy';S.players[0].pos=1;tileInfo(1)");
 await run("handle({dataset:{do:'cmd',cmd:'buy'}})");
 assert.equal(run('S.lots[1].owner'),0);
 assert.equal(dialog.open,false);
 run('tileInfo(1)');
 await assert.rejects(run("handle({dataset:{do:'cmd',cmd:'build',i:'1'}})"));
 assert.equal(dialog.open,true);
});

const chatKey=()=>crypto.randomBytes(12).toString('hex');
test('Chat wakes listeners without invalidating turns or leaking into game state',t=>{
 const {game,players,code,go,view}=group(t,6);
 const {rev,id}=view(0),replies=[];
 for(let i=1;i<6;i++)game.wait((status,data)=>replies.push({status,data}),new EventEmitter(),code,view(i).id,rev,0);
 const body={...players[0],name:'Чужое имя',color:5,from:view(2).id,rev,text:'  Привет всем! 👋  ',key:chatKey()};
 const ack=game.request('chat',body);
 assert.equal(ack.rev,rev);assert.equal(ack.state,null);
 assert.equal(replies.length,5);
 for(const {status,data} of replies){
  assert.equal(status,200);assert.equal(data.state,null);
  assert.deepEqual(data.chat,ack.chat);assert.equal(data.rev,rev);
  const [m]=data.chat.items;
  assert.equal(m.from,id);assert.equal(m.name,players[0].name);assert.equal(m.color,0);
  assert.equal(m.text,'Привет всем! 👋');assert(!JSON.stringify(data).includes(body.token));
 }
 assert.deepEqual(game.request('chat',body).chat,ack.chat);
 assert.equal(game.request('sync',{...players[1],rev,chatSeq:1}).chat,null);
 const start=go(0,'start',rev);
 assert.equal(start.rev,rev+1);assert.equal(start.state.chat,undefined);
 game.request('chat',{...players[3],text:'Наш ход?',key:chatKey()});
 const delta=game.request('sync',{...players[1],rev,chatSeq:1});
 assert.equal(delta.state.phase,'roll');assert.equal(delta.chat.items.length,1);
 assert.equal(delta.chat.items[0].seq,2);
 assert.equal(go(0,'roll',start.rev).state.rolls,1);
 assert.deepEqual(view(4).chat.items.map(m=>m.seq),[1,2]);
});
test('Messages are validated, rate limited and available only at their own table',t=>{
 const {game,players,code,go,view}=group(t,2);
 const send=(text,p=players[1])=>game.request('chat',{...p,text,key:chatKey()});
 for(const value of [null,5,false,[],{},'  \r\n\t','\u200b','x'.repeat(281)])assert.throws(()=>send(value),{status:400});
 assert.throws(()=>send('x',{...seat(4),code}),{status:403});
 assert.throws(()=>send('x',{code}),{status:401});
 send('x'.repeat(280));
 for(let i=1;i<6;i++)send(String(i));
 assert.throws(()=>send('ещё'),{status:429});
 send('Ок',players[0]);
 assert.equal(view(0).chat.items.length,7);
 const other=game.request('create',players[0]);
 assert.equal(other.chat,null);
 go(0,'remove',undefined,{i:1});
 assert.throws(()=>send('x'),{status:403});assert.throws(()=>view(1),{status:403});
});
test('History survives a reconnect, is bounded, and clears for a rematch',t=>{
 const {game,players,go,view}=group(t,2);
 const send=(text,seq=0)=>game.request('chat',{...players[0],text,chatSeq:seq,key:chatKey()});
 go(0,'start');
 t.mock.timers.enable({apis:['Date'],now:Date.now()});
 for(let i=0;i<83;i++){send('m'+i,i);t.mock.timers.tick(1000)}
 const recent=view(1).chat;
 assert.equal(recent.items.length,80);assert.equal(recent.items[0].text,'m3');
 go(0,'finishGame');send('Переиграем?');
 const lobby=go(0,'restart');
 assert.equal(lobby.chat.reset,true);assert.equal(lobby.chat.seq,85);assert.equal(view(1).chat.items.length,0);
 assert.throws(()=>send('старая партия',84),{status:409});
 const m=send('Новая партия',85).chat;
 assert.equal(m.reset,false);assert.equal(m.items.length,1);assert.equal(m.items[0].seq,86);
});
test('Effects follow the sale, not a refresh, and leave the game untouched',()=>{
 const context=vm.createContext({crypto:globalThis.crypto});
 for(const name of ['rules.js','effects.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,name),'utf8'),context);
 const fx=vm.runInContext('effects',context),s=startAuction(2);
 act(s,1,{cmd:'bid',n:4900});s.rev++;
 const prev=structuredClone(s);
 act(s,0,{cmd:'acceptBid',n:4900});s.rev++;
 const snap=structuredClone(s),result=fx.changes(prev,s);
 assert.equal(result.type,'sold');assert.equal(result.cash[1],-4900);assert.equal(result.lots[0],1);
 assert.deepEqual(s,snap);assert.equal(fx.changes(null,s),null);
 assert.equal(fx.changes(prev,{...s,rev:8}),null);
 for(const [type,phase,params] of [['card','card',{card:23}],['win','won',{}],['offer','trade',{}]]){
  assert.equal(fx.changes(s,{...s,phase,...params,rev:s.rev+1}).type,type);
 }
 for(const name of ['message','sent','turn','step','card','debit','credit','build','gavel','win','trade','buy','bid','jail']){
  const sound=fx.samples(name);
  assert(sound.length<fx.rate*1.5);assert(sound.every(x=>Number.isFinite(x)&&Math.abs(x)<.75));
  assert(sound.some(x=>Math.abs(x)>.01));
 }
});

test('Overlapping polls and acknowledgements render each message once without a board refresh',()=>{
 const seen=[],context=vm.createContext({roomChat:{receive({items,reset}){if(reset)seen.length=0;for(const m of items)seen.push(m.seq)}},statusLine(){}});
 vm.runInContext(fs.readFileSync(path.join(__dirname,'network.js'),'utf8'),context);
 vm.runInContext("link={};S={rev:4};",context);
 const receive=(seq,ids,resetAt=0)=>{
  context.data={id:'a',playersOnline:['a'],state:null,rev:4,chat:{seq,items:ids.map(seq=>({seq})),resetAt}};
  vm.runInContext('applyReply(link,data)',context);
 };
 receive(1,[1]);receive(2,[1,2]);receive(1,[1]);receive(2,[1,2]);
 assert.deepEqual(seen,[1,2]);
 receive(4,[4],3);receive(5,[4,5],3);receive(3,[],3);
 assert.deepEqual(seen,[4,5]);
});

test('22 city deeds and 154 actual rent transfers in tenge',()=>{
 const {rent,move}=require('./rules.js');
 const rows=[
  [60,2,10,30,90,160,250],[60,4,20,60,180,320,450],
  [100,6,30,90,270,400,550],[120,8,40,100,300,450,600],
  [140,10,50,150,450,625,750],[160,12,60,180,500,700,900],
  [180,14,70,200,550,750,950],[200,16,80,220,600,800,1000],
  [220,18,90,250,700,875,1050],[240,20,100,300,750,925,1100],
  [260,22,110,330,800,975,1150],[280,24,120,360,850,1025,1200],
  [300,26,130,390,900,1100,1275],[320,28,150,450,1000,1200,1400],
  [350,35,175,500,1100,1300,1500],[400,50,200,600,1400,1700,2000]
 ];
 const cities=tiles.filter(t=>t.kind==='city');
 assert.equal(cities.length,22);
 cities.forEach((t,index)=>{
  const [price,base,...levels]=rows[[0,1,2,2,3,4,4,5,6,6,7,8,8,9,10,10,11,12,12,13,14,15][index]];
  assert.equal(t.price,price*100);assert.equal(t.loan,price*50);assert.equal(t.repay,price*55);
  assert.equal(t.cost,[5000,10000,15000,20000][Math.floor(t.i/10)]);
  const values=[base,base*2,...levels].map(x=>x*100);
  assert.deepEqual(t.rent,values);
  values.forEach((amount,k)=>{
   const s=newRoom(true);addPlayer(s,'a','А',0);addPlayer(s,'b','Б',1);
   act(s,0,{cmd:'start'});s.players[0].cash=300000;
   for(const tile of tiles)if(tile.i===t.i||(k&&tile.group===t.group)){
    s.lots[tile.i].owner=1;s.lots[tile.i].b=Math.max(0,k-1);
   }
   assert.equal(rent(s,t),amount);
   move(s,t.i);
   assert.equal(s.players[0].cash,300000-amount);
   assert.equal(s.players[1].cash,150000+amount);
  });
 });
});
test('Transport, utility, mortgage and construction rates in tenge',()=>{
 const {rent}=require('./rules.js');
 const s=newRoom(true);addPlayer(s,'a','А',0);addPlayer(s,'b','Б',1);act(s,0,{cmd:'start'});
 s.dice=[3,4];
 const trains=tiles.filter(t=>t.group===8),utilities=tiles.filter(t=>t.group===9);
 trains.forEach((t,i)=>{
  s.lots[t.i].owner=0;assert.equal(t.price,20000);
  assert.equal(rent(s,trains[0]),[2500,5000,10000,20000][i]);
 });
 utilities.forEach((t,i)=>{
  s.lots[t.i].owner=0;assert.equal(t.price,15000);
  assert.equal(rent(s,utilities[0]),[2800,7000][i]);
 });
 for(const obj of [trains,utilities]){
  act(s,0,{cmd:'mortgage',i:obj[1].i});
  assert.equal(rent(s,obj[1]),0);assert.equal(rent(s,obj[0]),obj===trains?20000:7000);
  act(s,0,{cmd:'redeem',i:obj[1].i});
 }
 const before=s.players[0].cash;
 s.lots[37].owner=s.lots[39].owner=0;
 act(s,0,{cmd:'mortgage',i:37});
 assert.equal(s.players[0].cash,before+17500);
 assert.equal(rent(s,tiles[39]),10000);assert.equal(rent(s,tiles[37]),0);
 act(s,0,{cmd:'redeem',i:37});assert.equal(s.players[0].cash,before-1750);
 act(s,0,{cmd:'build',i:39});assert.equal(s.players[0].cash,before-21750);
 act(s,0,{cmd:'sell',i:39});assert.equal(s.players[0].cash,before-11750);
});
test('Rent debt uses the actual hotel tariff and does not debit twice',()=>{
 const {move}=require('./rules.js');
 const s=newRoom(true);addPlayer(s,'a','А',0);addPlayer(s,'b','Б',1);act(s,0,{cmd:'start'});
 s.lots[37].owner=s.lots[39].owner=1;s.lots[37].b=s.lots[39].b=5;
 move(s,39);assert.equal(s.phase,'debt');assert.equal(s.bills[0].n,200000);
 assert.equal(s.players[0].cash,150000);assert.equal(s.players[1].cash,150000);
});

function voiceClient(t,base,auth){
 const ws=new (require('faye-websocket').Client)('ws://'+base+'/voice',[],{headers:{Origin:'http://'+base}});
 const events=[],watchers=[];
 const push=payload=>{
  events.push(payload);
  for(const f of [...watchers])f();
 };
 ws.on('open',()=>ws.send(JSON.stringify(auth)));
 ws.on('message',e=>push(typeof e.data==='string'?JSON.parse(e.data):e.data));
 ws.on('close',e=>push({closed:e.code}));
 t.after(()=>ws.close());
 function wait(predicate){
  return new Promise((resolve,reject)=>{
   const timer=setTimeout(()=>reject(Error('Voice event timeout: '+predicate+' '+JSON.stringify(events.map(e=>e.closed||e.members?.length||e.length)))),3000);
   const find=()=>{
    const i=events.findIndex(predicate);if(i<0)return;
    clearTimeout(timer);
    watchers.splice(watchers.indexOf(find),1);
    resolve(events.splice(i,1)[0]);
   };
   watchers.push(find);find();
  });
 }
 return {ws,wait,events};
}
async function voiceServer(t,game){
 const server=makeServer(game);
 await new Promise((resolve,reject)=>server.once('error',reject).listen(0,'127.0.0.1',resolve));
 t.after(()=>server.close());
 return '127.0.0.1:'+server.address().port;
}
test('Six voice participants share audio only at their table, with no echo or game revision changes',async t=>{
 const {game,players,view,go}=group(t,6);
 const base=await voiceServer(t,game);
 const peer=players.map(p=>voiceClient(t,base,p));
 const outsider=seat(8);outsider.code=game.request('create',outsider).code;
 const other=voiceClient(t,base,outsider);
 await other.wait(e=>e.members?.length===1);
 await Promise.all(peer.map(p=>p.wait(e=>e.members?.length===6)));
 const invalid=voiceClient(t,base,{...players[1],token:seat(9).token});
 await invalid.wait(e=>e.closed===4003);
 const old=view(0),packet=Buffer.alloc(640,153);
 peer[0].ws.send(Buffer.alloc(640,13));
 peer[0].ws.send('talk');peer[0].ws.send(packet);
 const delivered=await Promise.all(peer.slice(1).map(p=>p.wait(Buffer.isBuffer)));
 for(const frame of delivered){
  assert.equal(frame.length,641);assert.equal(frame[0],old.state.players[0].color);
  assert.deepEqual(frame.subarray(1),packet);
 }
 peer[0].ws.send('mute');peer[0].ws.send(Buffer.alloc(640,35));peer[0].ws.send('talk');
 await peer[1].wait(e=>e.members?.some(m=>!m.muted));
 peer[0].ws.send(Buffer.alloc(640,42));
 assert.equal((await peer[1].wait(Buffer.isBuffer))[1],42);
 assert.equal(other.events.filter(Buffer.isBuffer).length,0);
 assert.equal(peer[0].events.filter(Buffer.isBuffer).length,0);
 assert.deepEqual(view(0).state,old.state);
 assert.equal(view(0).chat,null);
 go(0,'remove',old.rev,{i:2});
 await peer[2].wait(e=>e.closed===4003);
 const replacement=voiceClient(t,base,players[0]);
 await peer[0].wait(e=>e.closed===4009);
 await replacement.wait(e=>e.members?.length===5);
 game.request('leave',players[0]);await replacement.wait(e=>e.closed===4003);
});
test('Speech encoder downsamples an audio signal, emits 40 ms frames and suppresses silence',()=>{
 let Worklet;
 const frames=[];
 class AudioWorkletProcessor{constructor(){this.port={postMessage:f=>frames.push(new Uint8Array(f))}}}
 const context=vm.createContext({sampleRate:48000,AudioWorkletProcessor,registerProcessor:(name,C)=>{Worklet=C}});
 vm.runInContext(fs.readFileSync(path.join(__dirname,'voice-worklet.js'),'utf8'),context);
 const mic=new Worklet();
 for(let i=0;i<30;i++)mic.process([[new Float32Array(128)]]);
 assert.equal(frames.length,0);
 for(let i=0;i<60;i++)mic.process([[Float32Array.from({length:128},(_,j)=>.3*Math.sin((i*128+j)*Math.PI*2*500/48000))]]);
 assert.equal(frames.length,4);assert(frames.every(a=>a.length===640&&a.some(v=>v>200)&&a.some(v=>v<60)));
});
