'use strict';
// Capture only. No local monitoring or echo back into the speaker.
class TableMicrophone extends AudioWorkletProcessor{
 constructor(){
  super();
  this.frame=new Uint8Array(640);
  this.at=0;this.phase=0;this.total=0;this.n=0;this.energy=0;this.tail=0;
 }
 process(inputs){
  const samples=inputs[0]?.[0];
  if(!samples)return true;
  for(let i=0;i<samples.length;i++){
   this.total+=samples[i];this.n++;
   this.phase+=16000;
   if(this.phase<sampleRate)continue;
   this.phase-=sampleRate;
   const v=Math.min(1,Math.max(-1,this.total/this.n));
   this.n=0;this.total=0;
   this.energy+=v*v;
   this.frame[this.at++]=128+Math.sign(v)*Math.round(127*Math.log1p(255*Math.abs(v))/Math.log(256));
   if(this.at!==640)continue;
   if(this.energy>640*.002**2)this.tail=8;
   if(this.tail>0){
    this.tail--;
    this.port.postMessage(this.frame.buffer,[this.frame.buffer]);
    this.frame=new Uint8Array(640);
   }
   this.energy=0;this.at=0;
  }
  return true;
 }
}
registerProcessor('table-microphone',TableMicrophone);
