/** «На том берегу». E Phrygian, 6/8. Time is in sixteenth notes; space between
 * note ends and onsets is an actual rest. The two answering phrases meet on the third page and
 * part again in the coda. Written for this crossing, not sampled music.
 */
export const UNIT=60/46/6, BARS=32, PERIOD=UNIT*12*BARS;
const cantus=[
  '0:71:4 5:67:2 8:65:3','0:64:7 9:62:2','0:64:3 4:65:2 7:67:4','0:59:7',
  '0:71:3 4:72:2 7:71:3','0:67:5 7:65:4','1:64:3 6:62:2 9:59:2','0:64:9',
  '2:67:3 6:69:4','0:71:4 6:67:3 10:65:2','0:64:6 8:62:3','0:59:6',
  '0:65:4 6:69:4','0:67:3 4:65:2 8:64:3','0:62:6 8:65:3','0:64:7',
  '0:76:5 7:74:4','0:72:4 5:71:3 9:67:2','0:69:5 6:72:3 10:71:2','0:67:7 9:65:2',
  '0:71:4 5:67:2 8:65:3','0:64:7 9:62:2','0:59:3 5:62:2 8:65:3','0:64:9',
  '0:67:4 6:65:3','0:64:8','3:59:4 9:62:2','0:64:7',
  '0:71:4 6:67:4','0:65:6 8:64:3','0:59:8','0:64:7'
];
const roots=[40,40,38,35,36,38,41,40, 36,38,40,35,41,36,38,40,
  40,36,38,35,36,38,41,40, 36,40,38,40,40,41,35,40];
const answers=[52,55,53,47,48,50,53,52];
const out=[];
for(let bar=0;bar<BARS;bar++){
  const add=(k,p,d,part,vel=1)=>out.push(Object.freeze({at:(bar*12+k)*UNIT,midi:p,duration:d*UNIT,part,vel}));
  for(const note of cantus[bar].split(' ')){const [k,p,d]=note.split(':').map(Number);add(k,p,d,'reed',bar>=24?.81:.96);}
  const root=roots[bar];add(.07,root,bar%4===3?10:11.45,'viol',.94);
  // The fifth is silent under the answering voice at a cadence. B–F is a
  // diminished fifth in this mode, not an accidental F sharp.
  const fifth=root%12===11?6:7;
  if(bar<24&&bar%4!==3){add(.18,root+fifth,7.8,'organ',.59);add(8.05,root+12,3.1,'wire',.45);}
  if(bar%4!==3){add(.35,root+24,2.5,'wire',.90);add(3.12,root+12+fifth,2.3,'wire',.67);
    if(bar<24)add(6.09,root+24+(bar%4===2?(root%12===5?4:5):0),2.8,'wire',.75);}
  if(bar>=8&&bar<24){const a=answers[bar%8];add(bar%2?.1:3.1,a,bar%2?7.2:5.5,'answer',.89);}
  if(bar%8===0||bar===30){add(.13,root+24,6.9,'bronze',.78);if(bar===16)add(6.14,root+31,4.7,'bronze',.56);}
}
export const SCORE=Object.freeze(out.sort((a,b)=>a.at-b.at));
const instruments={
  reed:{wave:[1,.18,.64,.16,.31,.09,.16,.04,.08],a:.095,r:.30,amp:.28,pan:-.14,cut:1980},
  viol:{wave:[1,.66,.42,.26,.15,.09,.055],a:.56,r:.64,amp:.25,pan:.04,cut:680},
  organ:{wave:[1,.16,.34,.42,.06,.13,.04,.05],a:.38,r:.7,amp:.19,pan:-.51,cut:1210},
  answer:{wave:[1,.49,.20,.45,.47,.19,.06,.03,.12],a:.33,r:.61,amp:.21,pan:.50,cut:1520},
  wire:{wave:[1,.54,.31,.18,.24,.08,.13,.06,.048],a:.009,r:.45,amp:.22,pan:.31,cut:3350},
  bronze:{wave:[1,.20,.43,.09,.21,.12,.04],a:.013,r:.93,amp:.20,pan:-.40,cut:2920},
};
const hz=m=>440*2**((m-69)/12);
/** Voices use the audio clock; a missed animation frame cannot stretch a note. */
export function createShoreVoices(ctx,dry,wet){
  const master=ctx.createGain();master.gain.value=1.18;master.connect(dry);const send=ctx.createGain();send.gain.value=.43;master.connect(send).connect(wet);
  const repeat=ctx.createDelay(1);repeat.delayTime.value=UNIT*2.94;const tail=ctx.createGain();tail.gain.value=.18;master.connect(repeat).connect(tail).connect(wet);
  const waves={},pans={};for(const [name,v] of Object.entries(instruments)){
    waves[name]=ctx.createPeriodicWave(new Float32Array(v.wave.length+1),Float32Array.from([0,...v.wave]));
    const pan=ctx.createStereoPanner();pan.pan.value=v.pan;pan.connect(master);pans[name]=pan;
  }
  const breathe=ctx.createOscillator(),vib=ctx.createGain();breathe.frequency.value=4.28;vib.gain.value=4.1;breathe.connect(vib);breathe.start();
  let closed=false;
  function play(event,t,heights=0){
    const {part,midi,duration,vel}=event,v=instruments[part],osc=ctx.createOscillator(),filter=ctx.createBiquadFilter(),g=ctx.createGain();
    const f=hz(midi),d=Math.max(v.a+.08,duration),end=t+d+v.r,plucked=part==='wire'||part==='bronze',amp=v.amp*vel*(part==='answer'?.63+.45*heights:1);
    osc.setPeriodicWave(waves[part]);osc.frequency.value=f;
    if(part==='reed'||part==='answer'){vib.connect(osc.detune);osc.detune.setValueAtTime(-9,t);osc.detune.linearRampToValueAtTime(1,t+.14);}
    filter.type='lowpass';filter.Q.value=.57;filter.frequency.setValueAtTime(v.cut*(plucked?1.36:.80),t);filter.frequency.exponentialRampToValueAtTime(v.cut*(plucked?.32:1.12),t+d);
    g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(amp,t+v.a);g.gain.exponentialRampToValueAtTime(Math.max(.001,amp*(plucked?.13:.72)),t+d);g.gain.exponentialRampToValueAtTime(.0001,end);
    osc.connect(filter).connect(g).connect(pans[part]);osc.start(t);osc.stop(end+.02);
    osc.onended=()=>{if(!closed&&(part==='reed'||part==='answer'))vib.disconnect(osc.detune);osc.disconnect();filter.disconnect();g.disconnect();};
  }
  return {play,fade(){master.gain.setTargetAtTime(.00001,ctx.currentTime,.090);},close(){closed=true;breathe.stop();vib.disconnect();master.disconnect();send.disconnect();repeat.disconnect();tail.disconnect();Object.values(pans).forEach(p=>p.disconnect());}};
}
export class ShoreMusic {
  constructor(ctx,dry,wet){this.ctx=ctx;this.dry=dry;this.wet=wet;this.timer=null;this.heights=0;}
  set(active,heights=0){this.heights=heights;if(active===!!this.voices)return;
    if(!active){const last=this.voices;this.voices=null;clearInterval(this.timer);this.timer=null;last.fade();setTimeout(()=>last.close(),650);return;}
    this.voices=createShoreVoices(this.ctx,this.dry,this.wet);this.index=0;this.start=this.ctx.currentTime+.045;
    this.pump();this.timer=setInterval(()=>this.pump(),140);
  }
  pump(){const now=this.ctx.currentTime;if(!this.voices)return;
    // After a suspended tab, skip expired notes; never dump them on resume.
    if(now-this.start>PERIOD+1){this.start+=Math.floor((now-this.start)/PERIOD)*PERIOD;this.index=0;}
    while(this.start+SCORE[this.index].at<now+2.7){const ev=SCORE[this.index++],t=this.start+ev.at;if(t>=now-.03)this.voices.play(ev,Math.max(now+.004,t),this.heights);
      if(this.index===SCORE.length){this.start+=PERIOD;this.index=0;}}
  }
}
