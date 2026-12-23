"use strict";
const asset=key=>globalThis.chekunetsFiles?.[key]||'cards/'+key;
const lines={
 book:'M12 6Q7 3 2 5v15q5-2 10 1 5-3 10-1V5q-5-2-10 1v15',
 sound:'M11 4 5 9H2v6h3l6 5z M15 8q4 4 0 8M18 5q7 7 0 14',
 mute:'M11 4 5 9H2v6h3l6 5z M16 9l6 6m-6 0 6-6',
 expand:'M3 9V4h5m8 0h5v5M3 15v5h5m8 0h5v-5',
 user:'M4 20v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
 users:'M2 20v-1q0-5 5-5h4q5 0 5 5v1M12.5 7.5a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0M16 4q6 3.5 0 7m2 3q4 1 4 6',
 globe:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M2 12h20M12 2q-9 10 0 20 9-10 0-20',
 local:'M3 4h18q1 0 1 1v11H2V5q0-1 1-1zM8 20h8m-4-4v4',
 plus:'M5 12h14M12 5v14',close:'M5 5l14 14m0-14L5 19',check:'m5 12 5 5L20 6',
 copy:'M9 9h12v12H9zM15 5V3H3v12h2',menu:'M4 5h16M4 12h16M4 19h16',
 time:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M12 6v6l4 2',
 house:'m2 11 10-8 10 8M5 9v12h14V9M10 21v-7h4v7',
 trade:'M3 8h17l-5-5m6 13H4l5 5',exit:'M10 4H3v16h7m-1-8h12l-5-5m5 5-5 5',
 shuffle:'M3 6h2q3 0 5 4l4 6q1 2 4 2h3l-3-3m3 3-3 3M3 18h2q2 0 4-3m4-6q1-3 4-3h4l-3-3m3 3-3 3',
 dice:'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5q-2 0-2-2V5q0-2 2-2z M7.5 7.5h.3m4.1 4.5h.2m4.2 4.5h.3',
 link:'M9 8 12 5a5 5 0 0 1 7 7l-3 3m-1 1-3 3a5 5 0 0 1-7-7l3-3m0 7 8-8',
 zoom:'M17 17l5 5M19 11a8 8 0 1 1-16 0 8 8 0 0 1 16 0M7 11h8m-4-4v8',
 info:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M12 16v-5m0-4h.1'
};
function icon(k){return '<svg class="icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="'+lines[k]+'"/></svg>'}
const artwork={
 start:'<path d="M12 44V5m1 3c10-9 16 6 29-1v20c-11 8-21-6-29 1" fill="currentColor" stroke="currentColor" stroke-width="3.5" stroke-linecap="round"/>',
 event:'<path d="M24 0 29 18 47 24 29 29 24 48 19 29 1 24 19 18Z"/><path d="M6 6l12 8-4 3zm36 0L30 14l4 3zM6 42l12-8-4-3zm36 0-12-8 4-3z"/>',
 fund:'<path d="M17 12 12 4q1-3 8 0 4-7 8 0 8-3 8 0l-5 8zM17 15h14C47 30 48 46 24 46S1 30 17 15"/><path d="M17 24h14m-14 5h14m-7 0v10" stroke="var(--paper,#fff9e9)" stroke-width="2.7"/>',
 plane:'<path transform="rotate(37 24 24)" d="M21 7q3-11 6 0v11l17 11v4l-17-5v11l6 5v2l-9-2-9 2v-2l6-5V28L4 33v-4l17-11Z"/>',
 train:'<rect x="8" y="3" width="32" height="35" rx="8"/><path d="M15 34 6 46h6l6-7h12l6 7h6l-9-12"/><path fill="#fffbed" d="M13 11h22v12H13zM19 6h10v2H19z"/><g fill="#fffbed"><circle cx="16" cy="30" r="3"/><circle cx="32" cy="30" r="3"/></g>',
 bus:'<rect x="3" y="10" width="42" height="26" rx="5"/><path d="M7 15h7v10H7zm11 0h7v10h-7zm11 0h7l5 10H29Z" fill="#fffbed"/><circle cx="12" cy="36" r="5" stroke="#fffbed" stroke-width="2"/><circle cx="36" cy="36" r="5" stroke="#fffbed" stroke-width="2"/>',
 port:'<path d="M22 12h5v18l15-3-6 12-12 6-13-6-6-12 17 3Z"/><path d="M5 27v-8h9v9m2-2V13h17v14M21 13V6h6v6M3 43q5-5 10 0t10 0 10 0 11 0" fill="none" stroke="currentColor" stroke-width="3"/>',
 bolt:'<path d="M24 2h15L27 19h11L10 47l8-21H8Z"/>',
 water:'<path d="M2 18h12q4-6 9-4V9h-8V5h20v4h-8v5q5-1 8 4 11 0 11 15H35q0-9-6-5H2Zm39 17q-9 11 0 11 8 0 0-11"/>',
 tax:'<g stroke="currentColor" fill="none" stroke-width="3"><ellipse cx="30" cy="10" rx="13" ry="5"/><path d="M17 10v10m26-10v20q-1 5-14 5M17 17q12 10 26 0m-16 11q11 1 16-4"/><ellipse cx="16" cy="27" rx="12" ry="5"/><path d="M4 27v12q12 10 24 0V27M4 33q12 10 24 0"/></g>',
 jail:'<path d="M3 6h42v5H3zm0 31h42v5H3zM6 10h5v29H6zm10 0h5v29h-5zm11 0h5v29h-5zm10 0h5v29h-5z"/>',
 park:'<rect width="42" height="42" x="3" y="3" rx="10"/><path d="M16 37V11h11a9 9 0 0 1 0 18h-5v8Zm6-21v8h5a4 4 0 0 0 0-8z" fill="#fffbed" fill-rule="evenodd"/>'
};
function symbol(k){return '<svg aria-hidden="true" viewBox="0 0 48 48" fill="currentColor">'+artwork[k==='visit'?'jail':k]+'</svg>'}
let serial=0;
function pawn(color,active=false){
 const c=pawnColors[color],id='p'+(++serial);
 return `<svg class="pawn${active?' currentPawn':''}" data-piece="${color}" style="color:${c}" viewBox="0 0 52 64" aria-hidden="true">
 <defs>
 <linearGradient id="${id}a"><stop stop-color="#000" stop-opacity=".26"/><stop offset=".23" stop-color="#fff" stop-opacity=".3"/><stop offset=".51" stop-color="#fff" stop-opacity=".01"/><stop offset=".83" stop-opacity=".22"/><stop offset="1" stop-opacity=".44"/></linearGradient>
 <radialGradient id="${id}b" cx=".28" cy=".2" r=".83"><stop stop-color="white" stop-opacity=".6"/><stop offset=".5" stop-color="white" stop-opacity="0"/><stop offset=".85" stop-opacity=".14"/><stop offset="1" stop-opacity=".34"/></radialGradient>
 <path id="${id}c" d="M19 25Q19 37 8 46Q3 49 4 55C5 65 47 65 48 55Q49 49 44 46Q33 37 33 25Z"/>
 </defs>
 <ellipse cx="26" cy="58" rx="24" ry="6" fill="#143535" opacity=".14"/>
 <use href="#${id}c" fill="${c}"/><use href="#${id}c" fill="url(#${id}a)"/>
 <path d="M7 48C12 54 38 55 45 48" fill="none" stroke="#fff" opacity=".28" stroke-width="2"/>
 <ellipse cx="26" cy="27" rx="9" ry="4" fill="#000" opacity=".19"/>
 <circle cx="26" cy="15.7" r="14" fill="${c}"/><circle cx="26" cy="15.7" r="14" fill="url(#${id}b)"/>
 <ellipse cx="21" cy="9" rx="4.3" ry="2.5" transform="rotate(-32 21 9)" fill="#fff" opacity=".53"/></svg>`
}
const pips=['','4','08','048','0268','02468','023568'];
function die(n){
 // Opposite faces add up to seven. The front is always the server's result.
 const [right,top]=[[0,0],[2,3],[6,3],[2,6],[2,1],[1,3],[5,3]][n];
 const faces=[n,right,7-n,7-right,top,7-top].map(value=>{
  const dots=Array.from({length:9},(_,i)=>pips[value].includes(i)?'<i class="dot"></i>':'<i></i>');
  return '<span class="face">'+dots.join('')+'</span>';
 });
 return '<span class="die"><span class="cube">'+faces.join('')+'</span></span>';
}
function stack(k){
 return `<button data-do="deck" data-k="${k}" class="stack ${k}"><span>${symbol(k)}<b>${k==='event'?'Событие':'Городской<br>фонд'}</b></span></button>`
}
function center(s,preview){
 const d=s?.dice?.length?s.dice:[5,3],cubes=d.map(die).join('');
 const dice=preview
  ? '<button type="button" class="dice" data-do="previewDice" title="Пробный бросок" aria-label="Пробный бросок">'+cubes+'</button>'
  : '<div class="dice" role="img" aria-label="Кубики '+d.join(' и ')+'">'+cubes+'</div>';
 return `<div class="middle">
 <div class="boardScenery" aria-hidden="true">
  <i class="prop propNotes"></i><i class="prop propCoin"></i>
  <i class="prop propRed"></i><i class="prop propDie"></i>
 </div>
 <div class="ornament" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
 <div class="sparkles" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
 <img class="logo" src="${asset('mark.webp')}" alt="Чекунец">
 <div class="stillLife">${stack('event')}${dice}${stack('fund')}</div></div>`
}
function boardHTML(s,preview=false){
 const active=s&&s.phase!=='lobby';
 const leader=active&&!finished(s)?current(s):null;
 return center(s,preview)+tiles.map(t=>{
  const i=t.i,col=i<=10?11-i:i<=20?1:i<=30?i-19:11,row=i<=10?11:i<=20?21-i:i<=30?1:i-29;
  const side=col===1||col===11,corner=i%10===0,city=t.kind==='city',l=s?.lots[i];
  const visitors=active?s.players.filter(p=>!p.out&&p.pos===i):[];
  let title=({'Санкт-Петербург':'Санкт-<br>Петербург','Петропавловск':'Петро-<br>павловск','Электростанция':'Электро-<br>станция','Лос-Анджелес':'Лос-<br>Анджелес','Городской фонд':'Городской<br>фонд','Морской порт':'Морской<br>порт','В изолятор':'В изолятор'})[t.name]||t.name;
  return `<button data-do="tile" data-i="${i}" class="tile ${side?'side':''} ${corner?'corner':''} ${t.kind} ${l?.m?'mortgaged':''} ${i===leader?.pos?'landed':''}" style="grid-area:${row}/${col};--group:${colors[t.group]||'#fff9ec'}" title="${t.name} · ${t.price?money(t.price):'Подробнее'}">
   ${city?'<div class="photo"><img alt="" src="'+asset('city'+t.id+'.webp')+'"></div>':symbol(t.kind)}
   <div class="caption"><b>${title}</b>${t.price?'<small>'+money(t.price)+'</small>':i===0?'<small>+20 000 ₸</small>':i===10?'<small>В гостях</small>':''}</div>
   ${l?.owner>=0?`<span class="owner" style="--own:${pawnColors[s.players[l.owner].color]}">${l.m?'З':l.b===5?'О':l.b||''}</span>`:''}
   ${visitors.length?`<span class="guests count${visitors.length}">${visitors.map(p=>pawn(p.color,p===leader)).join('')}</span>`:''}
  </button>`;
 }).join('');
}
