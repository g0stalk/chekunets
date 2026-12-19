const cities=[["Бахмут", 6000, 200, 400, 1200, 3800, 11000, 18500, 29000, 5000, 5000, 3000, 3300], ["Кишинёв", 6000, 400, 800, 2000, 6000, 18000, 32000, 45000, 5000, 5000, 3000, 3300], ["Таллин", 10000, 600, 1200, 3100, 9400, 29200, 49000, 67800, 5000, 5000, 5000, 5500], ["Вильнюс", 10000, 600, 1200, 3100, 9400, 29200, 49000, 67800, 5000, 5000, 5000, 5500], ["Рига", 12000, 800, 1600, 4000, 12000, 36000, 60000, 82800, 5000, 5000, 6000, 6600], ["Минск", 14000, 900, 1800, 4600, 13700, 41600, 69500, 96000, 10000, 10000, 7000, 7700], ["Брест", 14000, 900, 1800, 4600, 13700, 41600, 69500, 96000, 10000, 10000, 7000, 7700], ["Гродно", 16000, 1100, 2200, 5500, 16300, 48400, 80500, 111000, 10000, 10000, 8000, 8800], ["Одесса", 18000, 1200, 2400, 6100, 18000, 54000, 90000, 124200, 10000, 10000, 9000, 9900], ["Киев", 18000, 1200, 2400, 6100, 18000, 54000, 90000, 124200, 10000, 10000, 9000, 9900], ["Донецк", 20000, 1400, 2800, 7000, 20600, 60800, 101000, 139200, 10000, 10000, 10000, 11000], ["Нью-Йорк", 22000, 1500, 3000, 7500, 22300, 66400, 110500, 152400, 15000, 15000, 11000, 12100], ["Лос-Анджелес", 22000, 1500, 3000, 7500, 22300, 66400, 110500, 152400, 15000, 15000, 11000, 12100], ["Майами", 24000, 1700, 3400, 8500, 24900, 73200, 121500, 167400, 15000, 15000, 12000, 13200], ["Петропавловск", 26000, 1800, 3600, 9000, 26600, 78800, 131000, 180600, 15000, 15000, 13000, 14300], ["Астана", 26000, 1800, 3600, 9000, 26600, 78800, 131000, 180600, 15000, 15000, 13000, 14300], ["Алматы", 28000, 2000, 4000, 10000, 29200, 85600, 142000, 195600, 15000, 15000, 14000, 15400], ["Рязань", 30000, 2100, 4200, 10500, 30900, 91200, 151500, 208800, 20000, 20000, 15000, 16500], ["Санкт-Петербург", 30000, 2100, 4200, 10500, 30900, 91200, 151500, 208800, 20000, 20000, 15000, 16500], ["Москва", 32000, 2400, 4800, 11800, 34400, 99200, 164000, 225600, 20000, 20000, 16000, 17600], ["Гамбург", 35000, 2800, 5600, 13600, 39200, 110600, 182000, 249900, 20000, 20000, 17500, 19250], ["Мюнхен", 40000, 3400, 6800, 16400, 46600, 128800, 211000, 289200, 20000, 20000, 20000, 22000]];
const cards=[null, ["Аэропорт", "20 000 ₸", "Рента за незаложенные объекты 1 объект 2 500 ₸ 2 объекта 5 000 ₸ 3 объекта 10 000 ₸ 4 объекта 20 000 ₸ Учитывайте транспорт одного владельца. Залог 10 000 ₸ • Выкуп 11 000 ₸"], ["Вокзал", "20 000 ₸", "Рента за незаложенные объекты 1 объект 2 500 ₸ 2 объекта 5 000 ₸ 3 объекта 10 000 ₸ 4 объекта 20 000 ₸ Учитывайте транспорт одного владельца. Залог 10 000 ₸ • Выкуп 11 000 ₸"], ["Морской порт", "20 000 ₸", "Рента за незаложенные объекты 1 объект 2 500 ₸ 2 объекта 5 000 ₸ 3 объекта 10 000 ₸ 4 объекта 20 000 ₸ Учитывайте транспорт одного владельца. Залог 10 000 ₸ • Выкуп 11 000 ₸"], ["Автовокзал", "20 000 ₸", "Рента за незаложенные объекты 1 объект 2 500 ₸ 2 объекта 5 000 ₸ 3 объекта 10 000 ₸ 4 объекта 20 000 ₸ Учитывайте транспорт одного владельца. Залог 10 000 ₸ • Выкуп 11 000 ₸"], ["Электростанция", "15 000 ₸", "Рента за незаложенные объекты 1 предприятие × 400 ₸ 2 предприятия × 1 000 ₸ Умножьте сумму двух кубиков за этот ход на ставку владельца. Если броска не было, бросьте оба кубика. Залог 7 500 ₸ • Выкуп 8 250 ₸"], ["Водоканал", "15 000 ₸", "Рента за незаложенные объекты 1 предприятие × 400 ₸ 2 предприятия × 1 000 ₸ Умножьте сумму двух кубиков за этот ход на ставку владельца. Если броска не было, бросьте оба кубика. Залог 7 500 ₸ • Выкуп 8 250 ₸"], ["Налог", "20 000 ₸", "Остановившись на этой клетке, заплатите указанную сумму в банк. При проходе мимо платить не нужно. Оставьте эту памятку у банка."], ["Сбор", "10 000 ₸", "Остановившись на этой клетке, заплатите указанную сумму в банк. При проходе мимо платить не нужно. Оставьте эту памятку у банка."], ["Двор без машин", "+ 8 000 ₸", "Город оплатил ваш проект пешеходного двора. Получите деньги в банке."], ["Новая библиотека", "− 3 000 ₸", "Внесите в банк свою долю расходов на покупку книг."], ["Ярмарка мастеров", "+ 2 000 ₸ за город", "Банк платит за каждый ваш незаложенный город. Если таких городов нет, выплата равна нулю."], ["Проверка лифтов", "Ремонт", "Заплатите банку по 1 000 ₸ за каждый ваш дом и по 4 000 ₸ за каждый отель. Под отелем дома не считайте."], ["Ночной автобус", "− 4 000 ₸", "Оплатите банку запуск дополнительного маршрута."], ["Конкурс витрин", "+ 6 000 ₸", "Ваш проект победил в городском конкурсе. Заберите премию в банке."], ["Общий сад", "По 1 000 ₸", "Заплатите каждому другому игроку за помощь с посадкой деревьев."], ["Городской марафон", "+ 10 000 ₸", "Спонсоры оплатили организацию забега. Получите деньги в банке."], ["Кассовая ошибка", "+ 3 500 ₸", "Банк вернёт вам переплату за аренду площади."], ["Раздельный сбор", "− 2 500 ₸", "Купите у банка контейнеры для вторсырья."], ["Фестиваль света", "По 1 500 ₸", "Каждый другой игрок платит вам за билет на фестиваль."], ["Страховой резерв", "Защита от сбора", "Сохраните карту. При следующем попадании на «Сбор» не платите 10 000 ₸ и верните карту под колоду. На «Налог» она не действует."], ["Помощь приюту", "− 5 000 ₸", "Перечислите в банк деньги на ветеринарное оборудование."], ["Зелёный квартал", "+ 7 000 ₸", "Если у вас есть хотя бы одна полная цветовая группа без залога, получите премию в банке. Иначе получите 2 000 ₸."], ["Музейный абонемент", "− 1 500 ₸", "Оплатите в банке годовой доступ в городские музеи."], ["Тендер на освещение", "+ 5 000 ₸", "Получите деньги в банке. Если вам принадлежит незаложенная электростанция, получите вместо этого 9 000 ₸."], ["Балтийский экспресс", "Рига", "Идите вперёд до Риги. За проход через старт получите 20 000 ₸. Выполните действие клетки."], ["Объезд набережной", "− 2 клетки", "Вернитесь на две клетки и выполните действие клетки. За пересечение старта при движении назад денег нет."], ["Летний рейс", "Аэропорт", "Идите вперёд до аэропорта. При пересечении старта получите 20 000 ₸. Выполните действие клетки."], ["Задержка багажа", "+ 4 500 ₸", "Получите в банке компенсацию за задержку багажа."], ["Кинофестиваль", "Лос-Анджелес", "Идите вперёд до Лос-Анджелеса. При пересечении старта получите 20 000 ₸. Выполните действие клетки."], ["Неверный пропуск", "В изолятор", "Переместитесь прямо в изолятор. Не получайте деньги за старт. Завершите ход."], ["Скоростной трамвай", "+ 3 клетки", "Передвиньтесь на три клетки вперёд. При пересечении старта получите 20 000 ₸. Выполните действие клетки."], ["Курьерский контракт", "+ 6 000 ₸", "Банк платит по 6 000 ₸ за каждый ваш незаложенный транспортный объект. Без транспорта получите 1 000 ₸."], ["Ночной поезд", "Астана", "Идите вперёд до Астаны. При пересечении старта получите 20 000 ₸. Выполните действие клетки."], ["Перевес багажа", "− 3 500 ₸", "Оплатите в банке дополнительное место для багажа."], ["Звонок адвокату", "Свободный выход", "Сохраните карту. В начале своего хода в изоляторе верните её под колоду и выйдите бесплатно. Бросьте кубики как обычно."], ["Внеплановая съёмка", "+ 7 500 ₸", "Съёмочная группа арендовала вашу площадку. Получите оплату в банке."], ["Регата", "Морской порт", "Идите вперёд до морского порта. При пересечении старта получите 20 000 ₸. Выполните действие клетки."], ["Срочный ремонт", "− 6 000 ₸", "Оплатите банку восстановление вывески после шторма."], ["Попутный ветер", "Новый бросок", "Бросьте два кубика ещё раз и идите вперёд на выпавшую сумму. Действуют обычные правила клеток и старта. Этот дубль не даёт ещё одного броска."], ["Уличный концерт", "По 2 000 ₸", "Каждый другой игрок платит вам по 2 000 ₸ за выступление."]];

"use strict";
const colors=['#aa633a','#52bdeb','#ed70af','#f38a35','#e54b51','#edc229','#47a66b','#296ec0'];
const names=['Красная','Синяя','Зелёная','Жёлтая','Фиолетовая','Розовая'];
const pawnColors=['#ed5144','#347bea','#12ac86','#ffb718','#8956e0','#f25c9a'];
const tiles=['start',1,2,-7,-1,3,'fund',4,5,'event','visit',6,7,-5,8,-2,9,'event',10,11,'park',12,13,'fund',14,-3,15,-6,16,17,'jail',18,19,'event',20,-4,'fund',21,-8,22].map((n,i)=>{
 if(n>0){
  const [name,price,...v]=cities[n-1],group=[2,5,8,11,14,17,20,22].findIndex(x=>x>=n);
  return {i,name,price,group,kind:'city',id:n,img:'c'+n,rent:v.slice(0,7),cost:v[7],loan:v[9],repay:v[10]};
 }
 if(n<0){
  const id=-n,price=[0,20000,20000,20000,20000,15000,15000,20000,10000][id];
  return {i,id,name:cards[id][0],kind:['','plane','train','port','bus','bolt','water','tax','tax'][id],group:id<=4?8:id<=6?9:null,price,loan:price/2,repay:price*55/100,img:'o'+id};
 }
 return {i,name:({start:'Старт',event:'Событие',fund:'Городской фонд',visit:'Изолятор',jail:'В изолятор',park:'Парковка'})[n],kind:n};
});
const money=n=>String(n).replace(/\B(?=(\d{3})+(?!\d))/g,' ')+' ₸';
const check=(x,msg='Сейчас это действие недоступно')=>{if(!x)throw Error(msg)};
function random(limit){
 let a=new Uint32Array(1);
 do{crypto.getRandomValues(a)}while(a[0]>=4294967296-4294967296%limit);
 return a[0]%limit;
}
function shuffle(a){
 for(let i=a.length-1;i>0;--i){const j=random(i+1);[a[i],a[j]]=[a[j],a[i]]}
 return a;
}
const deck=start=>shuffle(Array.from({length:16},(_,i)=>start+i));
function newRoom(local=false){
 return {local,players:[],phase:'lobby',log:[],rev:0,turn:0,round:1,dice:[],rolls:0,extra:false,doubles:0,
  lots:tiles.map(()=>({owner:-1,b:0,m:false})),fund:deck(9),event:deck(25),bills:[],sales:[],notice:''};
}
function addPlayer(s,id,name,color){
 check(s.phase==='lobby','Партия уже началась');
 check(s.players.length<6,'Все места заняты');
 name=String(name).trim().replace(/\s+/g,' ').slice(0,18);
 check(name,'Введите имя');
 check(!s.players.some(p=>p.name.toLowerCase()===name.toLowerCase()),'Такое имя уже занято');
 if(!Number.isInteger(color)||!pawnColors[color]||s.players.some(p=>p.color===color))
  color=pawnColors.findIndex((_,i)=>s.players.every(p=>p.color!==i));
 s.players.push({id,name,color,cash:150000,pos:0,jail:0,held:[],out:false});
}
const live=s=>s.players.map((p,i)=>p.out?-1:i).filter(i=>i>=0);
const own=(s,p)=>tiles.filter(t=>s.lots[t.i].owner===p);
const groupOf=t=>tiles.filter(x=>x.group===t.group);
const full=(s,t,p,clear=false)=>groupOf(t).every(x=>s.lots[x.i].owner===p&&(!clear||!s.lots[x.i].m));
const current=s=>s.players[s.turn];
const finished=s=>s?.phase==='won'||s?.phase==='finished';
const actor=s=>s.phase==='auction'?s.auction.next:s.phase==='debt'?s.bills[0].from:s.phase==='trade'?s.trade.to:s.turn;
const sum=s=>s.dice.reduce((a,b)=>a+b,0);
const inventory=(s,p)=>s.lots.reduce((a,l)=>{
 if(p===undefined||l.owner===p){if(l.b===5)a.hotels++;else a.houses+=l.b}
 return a
},{houses:0,hotels:0});
function addLog(s,str){s.log.unshift(str);s.log=s.log.slice(0,65);s.notice=str}
function rent(s,t){
 const l=s.lots[t.i];
 if(l.owner<0||l.m)return 0;
 if(t.group<8)return t.rent[l.b?l.b+1:+full(s,t,l.owner)];
 let count=groupOf(t).filter(x=>s.lots[x.i].owner===l.owner&&!s.lots[x.i].m).length;
 return t.group===8?2500*2**(count-1):sum(s)*(count===1?400:1000);
}
function credit(s,p,n,reason){s.players[p].cash+=n;addLog(s,s.players[p].name+' · '+reason+'  +'+money(n))}
function bill(s,from,n,reason,to=-1){if(n>0)s.bills.push({from,to,n,reason})}
function settle(s){
 while(s.bills.length){
  const {from,to,n,reason}=s.bills[0],p=s.players[from];
  if(!p.out&&!(to>=0&&s.players[to].out)){
   if(p.cash<n){if(s.phase!=='debt')s.afterDebt=s.phase;s.phase='debt';return}
   p.cash-=n;if(to!==-1)s.players[to].cash+=n;
   addLog(s,p.name+' · '+reason+'  −'+money(n)+(to>=0?' → '+s.players[to].name:''));
  }
  s.bills.shift();
 }
 if(s.phase==='debt'){s.phase=s.afterDebt;delete s.afterDebt}
 if(s.phase==='forcedMove'&&!current(s).out){current(s).jail=0;move(s,sum(s));return}
 if(s.sales.length&&s.phase!=='auction'){auction(s,s.sales.shift());return}
 if(current(s).out)nextTurn(s);
}
function nextTurn(s){
 if(live(s).length===1){s.phase='won';s.turn=live(s)[0];return}
 do{s.turn=(s.turn+1)%s.players.length;if(!s.turn)s.round++}while(current(s).out);
 s.phase='roll';s.extra=false;s.doubles=0;s.notice='';s.dice=[];s.steps=null;
}
function lock(s){
 const p=current(s);s.steps=null;p.pos=10;p.jail=1;s.extra=false;s.doubles=0;s.phase='end';addLog(s,p.name+' отправляется в изолятор');
}
function move(s,steps){
 const p=current(s);
 s.steps={player:s.turn,start:p.pos,steps};
 if(p.pos+steps>=40)credit(s,s.turn,20000,'проход через старт');
 p.pos=(p.pos+steps+40)%40;
 const t=tiles[p.pos],l=s.lots[p.pos];
 s.phase='end';addLog(s,p.name+' · '+t.name);
 if(t.group!=null){
  if(l.owner<0)s.phase='buy';
  else if(l.owner!==s.turn)bill(s,s.turn,rent(s,t),'Рента · '+t.name,l.owner);
 }else if(t.kind==='jail')lock(s);
 else if(t.kind==='tax'){
  if(t.id===8&&p.held.includes(20)){returnCard(s,p,20);addLog(s,'«Страховой резерв» отменяет сбор')}
  else bill(s,s.turn,t.price,t.name);
 }else if(['fund','event'].includes(t.kind)){
  s.card=s[t.kind].shift();s.phase='card';
 }
 settle(s);
}
function returnCard(s,p,id){
 check(p.held.includes(id));p.held.splice(p.held.indexOf(id),1);s[id<25?'fund':'event'].push(id);
}
function playCard(s){
 const id=s.card,i=s.turn,p=current(s),title=cards[id][0],owned=own(s,i).filter(t=>!s.lots[t.i].m);
 const {houses,hotels}=inventory(s,i);
 delete s.card;s.phase='end';addLog(s,p.name+' · '+title);
 if([20,35].includes(id)){p.held.push(id);return}
 s[id<25?'fund':'event'].push(id);
 const dest=({25:8,27:4,29:22,33:28,37:25})[id];
 if(dest!=null)return move(s,(dest-p.pos+40)%40);
 if(id===26||id===31)return move(s,id===26?-2:3);
 if(id===30)return lock(s);
 if(id===39){s.phase='bonus';return}
 if([15,19,40].includes(id)){
  for(const j of live(s))if(j!==i){
   if(id===15)bill(s,i,1000,title,j);else bill(s,j,id===19?1500:2000,title,i);
  }
 }else{
  let n=({9:8000,10:-3000,11:owned.filter(t=>t.group<8).length*2000,12:-1000*houses-4000*hotels,
   13:-4000,14:6000,16:10000,17:3500,18:-2500,21:-5000,22:owned.some(t=>t.group<8&&full(s,t,i,true))?7000:2000,
   23:-1500,24:owned.some(t=>t.kind==='bolt')?9000:5000,28:4500,32:owned.filter(t=>t.group===8).length*6000||1000,34:-3500,36:7500,38:-6000})[id];
  check(n!==undefined);
  if(n<0)bill(s,i,-n,title);else credit(s,i,n,title);
 }
 settle(s);
}
function throwDice(s){
 const bonus=s.phase==='bonus',p=current(s);
 s.dice=[random(6)+1,random(6)+1];s.rolls++;let same=s.dice[0]===s.dice[1];
 addLog(s,p.name+' · '+s.dice.join(' + ')+(same?' · дубль':''));
 if(!bonus){
  s.extra=false;
  if(p.jail){
   if(same)p.jail=0;
   else if(p.jail<3){p.jail++;s.phase='end';addLog(s,'Дубль не выпал. Фишка остаётся в изоляторе');return}
   else{s.phase='forcedMove';bill(s,s.turn,5000,'Выход из изолятора');settle(s);return}
  }else if(same){
   if(++s.doubles===3){lock(s);return}
   s.extra=true;
  }
 }
 move(s,sum(s));
}
function assign(s,i,to,n){
 check(s.lots[i].owner===-1&&s.players[to].cash>=n&&n>0);
 s.lots[i].owner=to;s.players[to].cash-=n;
 addLog(s,s.players[to].name+' покупает «'+tiles[i].name+'» за '+money(n));
}
function auction(s,i){
 const ids=live(s);
 s.phase='auction';s.auction={i,ids,next:ids.find(n=>n>s.turn)??ids[0],bid:0,best:-1,accepted:[]};
}
function bid(s,p,action){
 const a=s.auction,n=action.n;
 check(a.ids.includes(p)&&a.best!==p&&a.next===p,'Сейчас отвечает другой игрок');
 // A pass is final. Agreement only covers the current offer.
 a.accepted??=[];
 if(action.cmd==='acceptBid'){
  check(a.best>=0&&a.bid>0,'Сначала дождитесь предложения');
  check(n===a.bid,'Цена изменилась. Проверьте новое предложение.');
  a.accepted.push(p);
  addLog(s,s.players[p].name+' принимает цену '+money(a.bid));
 }else if(n===0){
  a.ids=a.ids.filter(i=>i!==p);
  addLog(s,s.players[p].name+' выходит из торгов');
 }else{
  check(Number.isSafeInteger(n)&&n>a.bid,'Предложите целую сумму выше текущей цены');
  check(n<=s.players[p].cash,'Недостаточно денег для этой цены');
  a.bid=n;a.best=p;a.accepted=[];
  addLog(s,s.players[p].name+' предлагает '+money(n));
 }
 const options=a.ids.filter(j=>j!==a.best&&!a.accepted.includes(j));
 if(!options.length){
  if(a.best!==-1)assign(s,a.i,a.best,a.bid);else addLog(s,'Нет предложений. Объект остаётся у банка');
  delete s.auction;s.phase='end';settle(s);
 }else a.next=options.find(j=>j>p)??options[0];
}
function property(s,p,i,cmd){
 const t=tiles[i],l=s.lots[i],u=s.players[p],g=groupOf(t).map(x=>s.lots[x.i]);
 check(l.owner===p&&t.group!=null&&Number.isInteger(i));
 if(cmd==='mortgage'){
  check(!l.m&&g.every(x=>!x.b),'Сначала продайте постройки всей группы');
  l.m=true;credit(s,p,t.loan,'залог · '+t.name);
 }else if(cmd==='redeem'){
  check(l.m&&u.cash>=t.repay,'Не хватает денег на выкуп');
  l.m=false;u.cash-=t.repay;addLog(s,u.name+' выкупает «'+t.name+'» за '+money(t.repay));
 }else{
  const {houses,hotels}=inventory(s);
  check(t.group<8&&full(s,t,p,true),'Соберите всю группу и снимите залоги');
  if(cmd==='build'){
   check(l.b<5&&g.every(x=>x.b>=l.b),'Стройте равномерно, начиная с пустых участков');
   check(l.b===4?hotels<12:houses<32,'В банке закончились постройки этого типа');
   check(u.cash>=t.cost,'Недостаточно денег');
   u.cash-=t.cost;l.b++;addLog(s,u.name+' · '+(l.b===5?'отель':'дом')+' · '+t.name+'  −'+money(t.cost));
  }else if(cmd==='sell'){
   check(l.b&&g.every(x=>x.b<=l.b),'Продавайте равномерно, начиная с самых застроенных участков');
   check(l.b!==5||houses<=28,'Для обмена отеля в банке нужны четыре дома');
   l.b--;credit(s,p,t.cost/2,'продажа постройки · '+t.name);
  }else throw Error('Нет такого действия');
 }
}
function canTrade(s,p,t){return s.lots[t.i].owner===p&&!groupOf(t).some(x=>s.lots[x.i].b)}
function exchange(s,offer,commit){
 const {from,to,give,take,pay,get}=offer;
 check(from!==to&&live(s).includes(to)&&live(s).includes(from));
 check([pay,get].every(n=>Number.isSafeInteger(n)&&n>=0)&&pay<=s.players[from].cash&&get<=s.players[to].cash,'Проверьте суммы обмена');
 check(Array.isArray(give)&&Array.isArray(take)&&new Set([...give,...take]).size===give.length+take.length);
 check(give.length+take.length+pay+get>0,'Выберите имущество или укажите сумму');
 for(const [ids,a] of [[give,from],[take,to]])for(const i of ids)check(Number.isInteger(i)&&tiles[i]&&canTrade(s,a,tiles[i]),'Сначала продайте постройки всей группы');
 const fee=ids=>ids.reduce((n,i)=>n+(s.lots[i].m?tiles[i].loan/10:0),0);
 const delta=[get-pay-fee(take),pay-get-fee(give)];
 check(s.players[from].cash+delta[0]>=0&&s.players[to].cash+delta[1]>=0,'Не хватает денег на проценты по залогу');
 if(!commit)return;
 s.players[from].cash+=delta[0];s.players[to].cash+=delta[1];
 give.forEach(i=>s.lots[i].owner=to);take.forEach(i=>s.lots[i].owner=from);
 addLog(s,s.players[from].name+' и '+s.players[to].name+' заключили сделку');
}
function bankrupt(s,p){
 const u=s.players[p],to=s.bills[0].to;
 u.out=true;addLog(s,u.name+' объявляет банкротство');
 for(const t of own(s,p)){
  const l=s.lots[t.i];if(l.b)u.cash+=l.b*t.cost/2;
  l.b=0;l.owner=to;
  if(to<0){l.m=false;s.sales.push(t.i)}
  else if(l.m)bill(s,to,t.loan/10,'Залог · '+t.name);
 }
 if(to>=0){s.players[to].cash+=u.cash;s.players[to].held.push(...u.held);u.held=[]}
 else for(const id of [...u.held])returnCard(s,u,id);
 u.cash=0;
 if(live(s).length===1){nextTurn(s);return}
 settle(s);
}
function rematch(s,seat){
 check(seat===0&&finished(s),'Новую партию может начать ведущий после завершения игры');
 const next=newRoom(s.local);
 for(const p of s.players)addPlayer(next,p.id,p.name,p.color);
 next.rev=s.rev;
 if(s.local)act(next,0,{cmd:'start'});
 return next;
}
function act(s,p,a){
 const u=s.players[p],cmd=a.cmd;
 check(!finished(s),'Партия уже завершена');
 if(cmd==='finishGame'){
  check(p===0&&u,'Завершить партию может только ведущий');
  check(s.phase!=='lobby','Партия ещё не началась');
  // No pending offer, debt or purchase is applied when play is stopped.
  s.phase='finished';s.steps=null;s.extra=false;s.dice=[];
  s.bills=[];s.sales=[];
  delete s.auction;delete s.trade;delete s.beforeTrade;delete s.afterDebt;delete s.card;
  addLog(s,s.local?'Партия завершена досрочно':'Ведущий завершил партию');
  return;
 }
 s.steps=null;
 if(cmd==='start'){
  check(p===0&&s.phase==='lobby'&&s.players.length>=2,'Нужно минимум два игрока');
  s.phase='roll';addLog(s,'Начало партии · по 150 000 ₸ каждому');return;
 }
 if(cmd==='cancel'&&s.phase==='trade'&&s.trade.from===p)a={cmd:'reject'};
 else check(actor(s)===p&&u&&!u.out,'Сейчас ход другого игрока');
 const phase=s.phase;
 if(['roll','end','debt','buy','bonus'].includes(phase)){
  if(['mortgage','redeem','build','sell'].includes(cmd)){
   check(phase!=='debt'||['mortgage','sell'].includes(cmd));property(s,p,a.i,cmd);settle(s);return;
  }
  if(cmd==='offer'){
   const trade={from:p,to:a.to,give:a.give,take:a.take,pay:a.pay,get:a.get};
   exchange(s,trade,false);s.beforeTrade=phase;s.phase='trade';s.trade=trade;return;
  }
 }
 if(phase==='trade'&&['accept','reject'].includes(a.cmd)){
  if(a.cmd==='accept')exchange(s,s.trade,true);else addLog(s,'Сделка отменена');
  s.phase=s.beforeTrade;delete s.trade;delete s.beforeTrade;settle(s);return;
 }
 if(phase==='roll'&&u.jail&&['bail','lawyer'].includes(cmd)){
  if(cmd==='bail'){check(u.cash>=5000,'Недостаточно денег');u.cash-=5000}
  else returnCard(s,u,35);
  u.jail=0;addLog(s,u.name+' выходит из изолятора');return;
 }
 if(['roll','bonus'].includes(phase)&&cmd==='roll')return throwDice(s);
 if(phase==='buy'){
  if(cmd==='buy'){assign(s,u.pos,p,tiles[u.pos].price);s.phase='end';return}
  if(cmd==='auction')return auction(s,u.pos);
 }
 if(phase==='debt'&&cmd==='bankrupt')return bankrupt(s,p);
 if(phase==='auction'&&['bid','acceptBid'].includes(cmd))return bid(s,p,a);
 if(phase==='card'&&cmd==='card')return playCard(s);
 if(phase==='end'&&cmd==='end'){
  if(s.extra){s.phase='roll';s.extra=false;s.notice='Дубль! Бросьте ещё раз'}else nextTurn(s);return;
 }
 throw Error('Действие устарело');
}


if(typeof module!=='undefined')module.exports={newRoom,act,addPlayer,actor,tiles,cards,rematch};
