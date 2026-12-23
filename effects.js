'use strict';
const effects=(()=>{
 // Each sound is a short score of impacts, tones or brushed paper.
 // Values in each note are start, Hz, decay time, level and timbre.
 const scores={
  step:[[0,286,.08,.063,'wood']],
  card:[[0,1,.21,.11,'paper'],[.11,1,.18,.07,'paper'],[.2,470,.09,.04,'wood']],
  message:[[0,660,.19,.065],[.09,988,.26,.055]],
  sent:[[0,540,.12,.045,'pop']],
  turn:[[0,523,.23,.058],[.095,784,.33,.06]],
  bid:[[0,820,.135,.055,'pop']],
  gavel:[[0,192,.21,.125,'wood'],[.135,216,.14,.084,'wood']],
  buy:[[0,1120,.24,.055,'metal'],[.082,1568,.3,.06,'metal'],[.175,2093,.35,.042,'metal']],
  build:[[0,243,.165,.088,'wood'],[.119,320,.125,.1,'wood'],[.25,1047,.27,.045,'metal']],
  credit:[[0,784,.26,.054,'metal'],[.085,1175,.31,.06,'metal']],
  debit:[[0,622,.185,.055],[.1,415,.28,.05]],
  trade:[[0,587,.18,.06],[.09,740,.2,.06],[.18,880,.33,.061]],
  jail:[[0,180,.15,.082,'wood'],[.09,320,.29,.066,'metal'],[.12,285,.26,.057,'metal']],
  win:[[0,392,.43,.08],[.1,494,.4,.07],[.2,587,.38,.07],[.3,784,.5,.08],[.52,988,.48,.06],[.52,587,.48,.048],[.64,1175,.7,.062,'metal']]
 };
 const rate=24000,buffers=new Map(),playing=new Set();
 function samples(name){
  const notes=scores[name],out=new Float32Array(Math.ceil(rate*Math.max(...notes.map(n=>n[0]+n[2]))));
  for(const [delay,hz,duration,level,kind] of notes){
   const start=Math.round(delay*rate);
   let smooth=0,prev=0;
   for(let i=0;i<duration*rate&&i+start<out.length;i++){
    const t=i/rate,x=t/duration,p=t*hz*2*Math.PI;
    const r=Math.random()*2-1;
    smooth+=.45*(r-smooth);
    let wave,amp=Math.min(1,t/.003)*Math.exp(-5*x);
    switch(kind){
     case 'paper':wave=smooth-prev; amp=Math.sin(x*Math.PI)**1.4*(.77+.23*Math.sin(61*t));break;
     case 'metal':wave=Math.sin(p)+.46*Math.sin(p*1.54)+.22*Math.sin(p*2.83)+smooth*Math.exp(-62*x);break;
     case 'wood':wave=Math.sin(p)+.57*Math.sin(p*2.64)+1.85*smooth*Math.exp(-13*x);break;
     case 'pop':wave=Math.sin(p*(1+.48*x));break;
     default:wave=Math.sin(p)+.2*Math.sin(2*p)*Math.exp(-6*x);
    }
    prev=smooth;out[start+i]+=level*wave*amp*Math.min(1,(1-x)*15);
   }
  }
  return out;
 }
 function cue(name,delay=0,pitch=1){
  if(!scores[name])return;
  const ac=audioContext();
  if(!ac)return;
  try{
   if(!buffers.has(name)){
    const wave=samples(name),b=ac.createBuffer(1,wave.length,rate);
    b.copyToChannel(wave,0);buffers.set(name,b);
   }
   const src=ac.createBufferSource();
   src.buffer=buffers.get(name);src.playbackRate.value=pitch;
   src.connect(ac.destination);src.onended=()=>{playing.delete(src);src.disconnect()};
   src.start(ac.currentTime+delay);playing.add(src);
  }catch{}
 }
 function stop(){
  for(const src of playing){try{src.stop();src.disconnect()}catch{}}
  playing.clear();
 }
 function pulse(el){
  if(!el?.animate||quietMotion())return;
  el.animate([{scale:'1'},{scale:'1.09',offset:.32},{scale:'.99',offset:.72},{scale:'1'}],{duration:480,easing:'ease-out'});
 }
 // Only show events that we actually observed, never replay a restored game.
 function changes(a,b){
  if(!a||b.rev!==a.rev+1||finished(a)||a.phase==='lobby'||b.phase==='lobby')return null;
  const cash=b.players.map((p,i)=>p.cash-a.players[i].cash);
  const lots=b.lots.flatMap((l,i)=>l.owner!==a.lots[i].owner||l.b!==a.lots[i].b||l.m!==a.lots[i].m?[i]:[]);
  const i=lots[0],lot=b.lots[i];
  let type='';
  if(b.phase==='won')type='win';
  else if(finished(b))return null;
  else if(b.players.some((p,i)=>p.out&&!a.players[i].out))type='out';
  else if(b.phase==='card'&&(a.phase!=='card'||b.card!==a.card))type='card';
  else if(current(b).jail&&!current(a).jail&&b.turn===a.turn)type='jail';
  else if(b.phase==='trade'&&a.phase!=='trade')type='offer';
  else if(a.phase==='trade'&&(lots.length||cash.some(Boolean)))type='trade';
  else if(b.phase==='auction')type=a.phase==='auction'?'bid':'auction';
  else if(lot&&a.lots[i].owner<0&&lot.owner>=0)type=a.phase==='auction'?'sold':'buy';
  else if(lot&&lot.b>a.lots[i].b)type='build';
  else if(b.steps?.tax&&b.phase==='end')type='debit';
  else if(cash.some(Boolean))type=cash[b.turn]>0?'credit':'debit';
  else if(b.phase==='buy'&&a.phase!=='buy')type='land';
  return {type,lots,cash};
 }
 function burst(parent,count){
  for(let i=0;i<count;i++){
   const bit=document.createElement('i');
   bit.className='prizeBit';bit.style.background=pawnColors[i%pawnColors.length];
   const x=(i+.5)*100/count;
   bit.style.left=x+'%';parent.append(bit);
   const an=bit.animate([{transform:'translateY(-3cqw) rotate(0)',opacity:0},
    {opacity:.95,offset:.12},{opacity:1,offset:.72},
    {transform:'translate('+Math.sin(i*7)*7+'cqw,65cqh) rotate('+(i%2?-1:1)*530+'deg)',opacity:0}],
    {duration:1250+Math.random()*800,delay:Math.random()*450,easing:'ease-in'});
   an.onfinish=()=>bit.remove();
  }
 }
 function ribbon(label,title,art='',kind=''){
  const wrap=document.createElement('div');
  wrap.className='prize '+kind;wrap.setAttribute('aria-hidden','true');
  wrap.innerHTML=art+'<div><span>'+esc(label)+'</span><strong>'+esc(title)+'</strong></div>';
  board.querySelector('.middle').append(wrap);
  const card=kind==='draw';
  const an=wrap.animate([
   {transform:card?'perspective(520px) translateY(65%) rotateY(90deg) rotate(-8deg)':'translateY(25%) scale(.8)',opacity:0},
   {transform:'scale(1.05)',opacity:1,offset:.18},
   {transform:'scale(1)',opacity:1,offset:.27},
   {transform:'scale(1)',opacity:1,offset:.8},
   {transform:'translateY(-14%) scale(.96)',opacity:0}],{duration:card?2060:1750,easing:'ease-out',fill:'both'});
  an.onfinish=()=>wrap.remove();
 }
 function balances(deltas){
  deltas.forEach((amount,i)=>{
   const el=panel.querySelector('.person[data-i="'+i+'"] strong');
   if(!el||!amount)return;
   const bad=amount<0,tag=document.createElement('span');
   tag.className='balanceDelta'+(bad?' expense':'');
   tag.textContent=(bad?'−':'+')+money(Math.abs(amount));
   el.append(tag);
   el.animate([{color:bad?'#b3362e':'#087b51'},{color:'inherit'}],{duration:1600});
   const an=tag.animate([{opacity:0,transform:'scale(.7)'},{opacity:1,transform:'translateY(-5px)',offset:.15},
    {opacity:1,transform:'translateY(-9px)',offset:.73},{opacity:0,transform:'translateY(-18px)'}],{duration:1560,easing:'ease-out'});
   an.onfinish=()=>tag.remove();
  });
 }
 function play(a,b){
  if(document.hidden)return;
  if(b.phase==='lobby'&&a?.phase==='lobby'&&a.players.length<b.players.length){
   cue('message');pulse(panel.querySelector('.list .person[data-i="'+(b.players.length-1)+'"] .pawn'));return;
  }
  const change=changes(a,b);
  if(!change)return;
  const {type,cash,lots}=change;
  const name={sold:'gavel',auction:'gavel',offer:'message',out:'debit'}[type]||type;
  if(type==='debit'&&!b.local&&cash[selfIndex()]>0)cue('credit');
  else cue(name);
  if(quietMotion()||!board.animate)return;
  if(type==='win'){
   burst(board.querySelector('.middle'),45);
   ribbon('Победа',current(b).name,pawn(current(b).color));return;
  }
  balances(cash);
  for(const i of lots){
   const el=board.querySelector('.tile[data-i="'+i+'"]');
   const marker=el.querySelector('.owner');
   const tint=b.players[b.lots[i].owner];
   if(marker)marker.animate([{transform:'scale(2.6) rotate(-35deg)',opacity:0},{transform:'scale(.8)',opacity:1,offset:.46},{transform:'scale(1.3)',offset:.72},{transform:'scale(1)'}],{duration:570});
   el.animate([{boxShadow:'inset 0 0 0 0 transparent'},{boxShadow:'inset 0 0 0 .58cqw '+(tint?pawnColors[tint.color]:'#dea549'),filter:'brightness(1.15)',offset:.24},{boxShadow:'inset 0 0 0 0 transparent'}],{duration:1450});
  }
  const i=lots[0],lot=b.lots[i],player=lot&&b.players[lot.owner];
  switch(type){
   case 'buy':case 'sold':case 'build':{
    const label=type==='build'?(lot.b===5?'Отель':'Новый дом'):type==='sold'?'Продано':'Покупка';
    ribbon(label+' · '+player.name,tiles[i].name,pawn(player.color));break
   }
   case 'trade':ribbon('Обмен завершён',b.players[a.trade.from].name+' ⇄ '+b.players[a.trade.to].name,icon('trade'));break;
   case 'offer':case 'auction':pulse(panel.querySelector('.turn h2'));break;
   case 'bid':pulse(panel.querySelector('.offerBox'));break;
   case 'card':{
    const event=b.card>=25;
    pulse(board.querySelector(event?'.stack.event':'.stack.fund'));
    ribbon(event?'Событие':'Городской фонд',cards[b.card][0],symbol(event?'event':'fund'),'draw');
    break
   }
   case 'jail':board.querySelector('[data-i="10"]').animate([0,-4,4,-3,3,0].map(x=>({translate:x+'px 0'})),{duration:380});break;
   case 'land':pulse(panel.querySelector('.lot'));break;
  }
 }
 return {cue,stop,pulse,play,changes,samples,rate};
})();
