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
 for(const name of ['rules.js','art.js','network.js','dice.js','ui.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,name),'utf8'),context);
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
 run('after.dice=[2,2];before.doubles=2');
 assert.deepEqual(Array.from(run('motionPath(before,after)')),[10]);
 run('before.players[0].pos=10;before.players[0].jail=1;after.players[0].jail=2');
 assert.deepEqual(Array.from(run('motionPath(before,after)')),[]);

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
 assert.equal((await call('/dice.js')).status,200);
 for(const file of Object.keys(require('./images.json')))assert.equal((await call('/cards/'+file)).status,200);
 assert.equal((await call('/server.js')).status,404);
 const a=seat(0),b=seat(1);
 const first=JSON.parse((await call('/api/create',a)).data);
 const joined=JSON.parse((await call('/api/join',{...b,code:first.code})).data);
 const start=await call('/api/act',{...a,code:first.code,action:{cmd:'start'},rev:joined.rev});
 assert.equal(JSON.parse(start.data).state.phase,'roll');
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
 for(const name of ['rules.js','art.js','network.js','dice.js','ui.js'])run(fs.readFileSync(path.join(__dirname,name),'utf8'));
 run('playDiceSound(diceFX.plan())');
 assert.deepEqual(events,['channel 0','channel 1','start']);
 run("handle({dataset:{do:'sound'}});playDiceSound(diceFX.plan())");
 assert.deepEqual(events,['channel 0','channel 1','start','stop']);
 run('sound=true;ctx=null;delete window.AudioContext;playDiceSound(diceFX.plan())');
 assert.equal(events.length,4);
});

const {act,addPlayer,newRoom,rematch}=require('./rules.js');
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
 for(const name of ['rules.js','art.js','network.js','dice.js','ui.js'])run(fs.readFileSync(path.join(__dirname,name),'utf8'));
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
