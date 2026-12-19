'use strict';

// The animation and stereo sound use the same contact times. All times are in ms.
const diceFX=(()=>{
 const rate=32000;
 const jitter=amount=>(Math.random()*2-1)*amount;
 function plan(){
  return [0,1].map(i=>({
   duration:i?1500:1390,delay:75*i,
   hits:[(i ? .31 : .337)+jitter(.022),.552+jitter(.044),.717+jitter(.037),.852+jitter(.027),.942+jitter(.012),1]
  }));
 }

 // Frequency (Hz), decay (ms), amplitude. The table flexes longer than the dice.
 const wood=[[159,15,.16],[262,11,.18],[406,9,.18],[580,8,.13],[838,7,.13],
  [1092,6,.11],[1565,4,.1],[2150,3,.08]];
 const resin=[[1250,4,.12],[1910,3.8,.18],[2630,3.2,.26],[3480,3.6,.24],
  [4810,2.4,.21],[6100,2,.19],[7660,1.7,.14],[9120,1.3,.09]];
 function excite(samples,modes,pitch,volume){
  for(const [hz,ms,level] of modes){
   const w=2*Math.PI*hz*pitch*(1+jitter(.072))/rate;
   const decay=Math.exp(-1000/(rate*ms));
   const a=2*decay*Math.cos(w),b=decay*decay;
   let y0=0,y1=Math.sin(w)*level*volume*(1+jitter(.36));
   const n=Math.min(samples.length,Math.floor(ms*.006*rate));
   for(let j=0;j<n;j++){
    samples[j]+=y1;
    const y=a*y1-b*y0;y0=y1;y1=y;
   }
  }
 }

 function synthesize(dice,short=false){
  const length=Math.ceil(rate*(short ? .66 : 1.75));
  const channels=[new Float32Array(length),new Float32Array(length)];
  const hit=new Float32Array(Math.ceil(.145*rate));
  function tap(time,force,pan,pitch,table){
   hit.fill(0);
   const tightness=1+jitter(.22);
   if(table)excite(hit,wood,1+jitter(.055),table);
   excite(hit,resin,pitch,.84+jitter(.18));
   // Sharp edge contact followed by a brief rubbing sound as a face settles.
   let smooth=0,soft=0;
   for(let j=0;j<rate*.048;j++){
    const ms=j*1000/rate,n=jitter(1);
    smooth+=.38*(n-smooth);
    soft+=.09*(smooth-soft);
    hit[j]+=(n-smooth)*.78*Math.exp(-ms*tightness/1.4)
     +(smooth-soft)*(.32+table*.24)*Math.exp(-ms/6.1)
     +soft*(.12+table*.32)*Math.exp(-ms/11.8);
   }
   const at=Math.round(time*rate/1000);
   for(let c=0;c<2;c++){
    const side=c?pan:-pan,gain=force*Math.sqrt((1+side)*.5);
    const start=at+Math.round(Math.max(0,-side)*rate*.00056);
    const out=channels[c],count=Math.min(hit.length,out.length-start);
    for(let j=0;j<count;j++)out[start+j]+=gain*hit[j];
   }
  }

  if(!short){
   // Loose clicks against each other on release, before the table comes into play.
   for(const [at,volume] of [[15,.19],[51,.28],[106,.15],[171,.23],[195,.1]]){
    tap(at+jitter(8),volume*(1+jitter(.22)),jitter(.17),1+jitter(.08),.09);
   }
  }
  dice.forEach(({hits,duration,delay},i)=>{
   const sign=i?1:-1,pitch=(i?1.044:.965)+jitter(.025);
   const volumes=[.97,.7,.52,.39,.255,.145];
   hits.forEach((offset,k)=>{
    const at=short?(delay+(offset-.3)*duration)*.42+8:delay+offset*duration;
    const pan=sign*(.17+.16*(1-offset)+jitter(.046));
    const level=volumes[k]*(1+jitter(.13))*(i ? .94 : 1);
    tap(at,level,pan,pitch,.94-k*.08);
    // Adjacent edges hit close together, not as evenly spaced separate drops.
    if(k<3||Math.random()<.48){
     const dt=8+Math.random()*(k<3?26:12);
     tap(at+dt,level*(.42+jitter(.14)),pan,pitch*1.04,.4);
     if(k<2)tap(at+dt+10+jitter(5),level*.21,pan,pitch*.92,.28);
    }
   });
  });

  // The last few turns brush the tabletop. Use filtered noise with a ragged envelope.
  channels.forEach(out=>{
   const start=Math.floor(rate*(short ? .09 : .71));
   const span=Math.floor(rate*(short ? .41 : .82));
   let low=0,mid=0,texture=0;
   for(let i=0;i<span;i++){
    const u=i/span;
    mid+=.4*(jitter(1)-mid);
    low+=.07*(mid-low);
    texture+=.006*(jitter(1)-texture);
    out[start+i]+=(mid-low)*(.013+Math.abs(texture)*.6)*Math.sin(Math.PI*u)*(1-u);
   }
  });
  // Short, filtered room reflections, slightly different in the two channels.
  let peak=0;
  channels.forEach((out,c)=>{
   for(const [ms,level] of [[5.6,.21],[12.9,.155],[21.6,.11],[34.3,.087],[48.8,.061],[64.1,.035]]){
    const delay=Math.round((ms+c*1.3)*rate/1000);
    let echo=0;
    for(let j=delay;j<length;j++){
     echo+=.64*(out[j-delay]-echo);
     out[j]+=echo*level;
    }
   }
   for(let j=0;j<length;j++)peak=Math.max(peak,Math.abs(out[j]));
  });
  const volume=.80/Math.max(1.2,peak);
  for(const out of channels)for(let j=0;j<length;j++)out[j]*=volume;
  return channels;
 }
 return {rate,plan,synthesize};
})();
if(typeof module!=='undefined')module.exports=diceFX;
