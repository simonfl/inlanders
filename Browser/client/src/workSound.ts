import type { State, View } from './types';

export type WorkSound = 'bell' | 'chisel' | 'wood' | 'hammer' | 'soil' | 'step' | 'water' | 'paddle' | 'oar' | 'select' | 'finish' | 'saw' | 'place' | 'snow' | 'sled' | 'millstone' | 'sack' | 'boards';
const durations: Partial<Record<WorkSound, number>> = {
  bell: 4.5, sled: 1.85, water: 4, finish: .48, oar: .48, millstone: .68, wood: .24, snow: .24, sack: .39, boards: .34,
}

// Shared PCM generator: the browser and the developer audition use the same samples.
export function workSamples(kind: WorkSound, rate: number, seed = 17): Float32Array {
  const seconds = durations[kind] ?? .17
  const samples = new Float32Array(Math.ceil(rate * seconds));
  let low = 0, smooth = 0;
  for (let i = 0; i < samples.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
    const noise = (seed >>> 0) / 2147483648 - 1, t = i / rate;
    low = .95 * low + .05 * noise; smooth = .998 * smooth + .002 * noise;
    if (kind === 'water') {
      // Soft filtered movement without sharp clicks; equal endpoints for looping.
      const edge = Math.min(1, t / .15, (seconds - t) / .15);
      samples[i] = (low * .1 + smooth * .5) * edge;
    } else if(kind==='chisel'){
      const a=2*Math.PI*1340*t
      samples[i]=Math.min(1,t/.001)*(.19*noise*Math.exp(-t*190)+
        (.095*Math.sin(a)+.04*Math.sin(a*2.49))*Math.exp(-t*42))
    } else if(kind==='bell'){
      // Two clapper strikes on the same bronze bell, with inharmonic decay.
      for(const u of [t,t-1.28])if(u>=0){
        const a=u*2*Math.PI*310
        samples[i]+=Math.min(1,u/.004,(seconds-t)*8)*(
          .12*Math.sin(a)*Math.exp(-1.45*u)+.075*Math.sin(2.018*a)*Math.exp(-2*u)+
          .06*Math.sin(2.71*a)*Math.exp(-3.4*u)+.035*noise*Math.exp(-90*u))
      }
    } else if(kind==='sled'){
      // Bright winter sleigh-bell cluster for sled runs and convoy arrival.
      for(const [off,hz] of [[0,1180],[.09,1480],[.21,1320],[.34,1760],[.52,1480]]){
        const u=t-off
        if(u>=0){
          const a=u*2*Math.PI*hz
          samples[i]+=Math.min(1,u/.002,(seconds-t)*6)*(
            .055*Math.sin(a)*Math.exp(-4.6*u)+.032*Math.sin(2.37*a)*Math.exp(-6.2*u)+.014*noise*Math.exp(-75*u))
        }
      }
    } else if(kind==='snow'){
      const u=t/seconds
      samples[i]=(noise-low*.6)*.22*Math.sin(Math.PI*u)*Math.exp(-t*9)
    } else if(kind==='select'){
      samples[i]=(.07*Math.sin(2*Math.PI*390*t)+low*.09)*Math.min(t/.003,1)*Math.exp(-t*58)
    } else if(kind==='finish'){
      const knock=(u:number,hz:number)=>u>0?Math.sin(Math.PI*2*hz*u)*Math.min(1,u/.008)*Math.exp(-u*15):0
      samples[i]=.12*knock(t,330)+.10*knock(t-.095,495)
    } else if(kind==='paddle'){
      const u=t/seconds
      samples[i]=(low*.82+noise*.055)*Math.sin(Math.PI*u)**2*(1-u)
    } else if(kind==='oar'){
      // The blade catches, pulls against the current and sheds a little
      // water as it comes out. Leave space for the bell and the river.
      const pull = Math.min(1, t/.045) * Math.exp(-t*6.8)
      const lift = Math.sin(Math.PI * Math.max(0, t-.26) / (seconds-.26))**2
      const catchSound = Math.sin(2*Math.PI*t*(146-240*t))*Math.exp(-t*20)
      samples[i] = Math.min(1,(seconds-t)*25) *
        (pull * (.32*low + .31*smooth + .04*catchSound) + lift * (.095*low + .006*noise))
    } else if(kind==='millstone'){
      // A coarse rolling scrape under two wooden gear teeth, a paddle apart.
      const roll = Math.sin(Math.PI*t/seconds)**2
      const tooth = t - .09 - (t >= .35 ? .26 : 0)
      const knock = tooth < 0 ? 0 : Math.min(1,tooth/.004)*Math.exp(-31*tooth)*
        (.094*Math.sin(2*Math.PI*213*tooth) + .038*noise)
      samples[i] = roll*((low-smooth)*.28 + .01*noise) + knock
    } else if(kind==='sack'){
      // A soft landing on the storehouse floor, then flour settling inside linen.
      const impact = Math.min(1,t/.007)*Math.exp(-24*t)
      const rustle = Math.sin(Math.PI*(t/seconds)**.66)**2
      samples[i] = impact*(.15*Math.sin(2*Math.PI*t*(164-180*t)) + .26*low)
        + rustle*(.14*(low-smooth)+.011*noise)
    } else if(kind==='boards'){
      // The boards land together, then the top plank drops into place.
      const hit = (u:number,hz:number) => u<0 ? 0 : Math.min(1,u/.002)*Math.exp(-30*u) *
        (.113*Math.sin(2*Math.PI*hz*u) + .046*Math.sin(2*Math.PI*hz*2.78*u) + .096*noise)
      samples[i] = hit(t,248) + .72*hit(t-.084,352)
    } else if(kind==='saw'){
      samples[i]=(noise-low)*(.045+.025*Math.sin(2*Math.PI*t*95))*Math.sin(Math.PI*t/seconds);
    } else {
      const attack = Math.min(1, t / .004), decay = Math.exp(-t * (kind === 'soil' ? 30 : 38));
      const tone = Math.sin(2 * Math.PI * (kind === 'wood' ? 155 : kind === 'hammer' ? 290 : kind==='place'?470:85) * t);
      samples[i] = attack * decay * (kind === 'soil' ? low * .7 : kind === 'step' ? low * .35 : tone * .13 + noise * .09);
    }
  }
  return samples;
}

export class VillageSound {
  private shore?: {source: AudioBufferSourceNode; gain: GainNode; frozen: boolean}
  private variation = 0
  private lastHit = -1
  private buffers = new Map<WorkSound, AudioBuffer>();
  private river?: AudioBufferSourceNode;
  private riverGain?: GainNode;
  private last = 0;
  private turn = 0;
  private music?:AudioBufferSourceNode;
  private musicGain?:GainNode;
  private theme?:AudioBuffer;
  private welcome?:AudioBuffer;
  constructor(private context: AudioContext) {void this.load();}
  private async load(){
    try{
      const response=await fetch('/audio/manifest.json');
      if(!response.ok)return;
      const files=await response.json();
      await Promise.all((['music','wood','hammer','saw','place','welcome'] as const).map(async key=>{
        const file=files[key];
        if(typeof file!=='string' || !/^[\w-]+\.(wav|mp3|ogg)$/i.test(file))return;
        const r=await fetch('/audio/'+file);
        if(!r.ok)return;
        const buffer=await this.context.decodeAudioData(await r.arrayBuffer());
        if(key==='music')this.theme=buffer;
        else if(key==='welcome')this.welcome=buffer;
        else this.buffers.set(key,buffer);
      }));
    }catch{/* Optional art pass. Synthesized foley stays available offline. */}
  }
  cue(kind:WorkSound|'welcome',pan?:number){
    const buffer=kind==='welcome'?this.welcome:this.buffer(kind);
    if(!buffer)return false;
    const now=this.context.currentTime;
    // Accelerated work and jumps can finish several jobs in one audio block.
    if(pan!==undefined && now-this.lastHit<.085)return false
    if(pan!==undefined)this.lastHit=now
    const source=this.context.createBufferSource(),gain=this.context.createGain();
    source.buffer=buffer;gain.gain.value=.36;
    source.connect(gain)
    if(pan===undefined)gain.connect(this.context.destination)
    else {
      const stereo=this.context.createStereoPanner()
      stereo.pan.value=Math.max(-.66,Math.min(.66,pan))
      source.playbackRate.value=[1,.96,1.045,.982,1.025][this.variation++%5]
      gain.connect(stereo).connect(this.context.destination)
    }
    source.start();
    return true;
  }
  // Reuse the village's river texture. A low band of wind takes over when
  // the river freezes. Release the loop entirely on pause and in menus.
  shoreline(active:boolean, frozen:boolean, rapids=false){
    if(this.shore && (!active || this.shore.frozen!==frozen)){
      const {gain,source}=this.shore
      gain.gain.setTargetAtTime(0,this.context.currentTime,.09)
      source.stop(this.context.currentTime+.48)
      this.shore=undefined
    }
    if(!active || this.shore)return
    const ctx=this.context,source=ctx.createBufferSource(),gain=ctx.createGain()
    source.buffer=this.buffer('water')
    source.loop=true
    source.playbackRate.value=frozen ? .68 : rapids ? 1.24 : .93
    const filter=ctx.createBiquadFilter()
    filter.type=frozen?'bandpass':'lowpass'
    filter.frequency.value=frozen?510:rapids?3100:1900
    filter.Q.value=frozen?1.6:.4
    gain.gain.value=0
    gain.gain.setTargetAtTime(frozen ? .46 : rapids ? .28 : .22,ctx.currentTime,.75)
    source.connect(filter).connect(gain).connect(ctx.destination)
    source.start(0,ctx.currentTime%source.buffer.duration)
    this.shore={source,gain,frozen}
  }
  private buffer(kind: WorkSound) {
    let buffer = this.buffers.get(kind);
    if (!buffer) {
      const samples = workSamples(kind, this.context.sampleRate);
      buffer = this.context.createBuffer(1, samples.length, this.context.sampleRate);
      buffer.getChannelData(0).set(samples); this.buffers.set(kind, buffer);
    }
    return buffer;
  }
  quiet() { this.musicGain?.gain.setTargetAtTime(0,this.context.currentTime,.08); this.riverGain?.gain.setTargetAtTime(0, this.context.currentTime, .12); }
  update(state: State, view: Pick<View, 'cameraX' | 'cameraZ'>, enabled: boolean) {
    if (!enabled || state.paused || document.hidden) { this.quiet(); return; }
    if(this.theme && !this.music){
      this.music=this.context.createBufferSource();this.music.buffer=this.theme;this.music.loop=true;
      this.musicGain=this.context.createGain();this.musicGain.gain.value=0;
      this.music.connect(this.musicGain);this.musicGain.connect(this.context.destination);this.music.start();
    }
    this.musicGain?.gain.setTargetAtTime(.16,this.context.currentTime,.8);
    if (!this.river) {
      this.river = this.context.createBufferSource(); this.river.buffer = this.buffer('water'); this.river.loop = true;
      this.riverGain = this.context.createGain(); this.riverGain.gain.value = 0;
      this.river.connect(this.riverGain); this.riverGain.connect(this.context.destination); this.river.start();
    }
    this.riverGain!.gain.setTargetAtTime(.18, this.context.currentTime, .4);
    // Wall-clock pacing deliberately does not multiply at 3x/6x.
    if (performance.now() - this.last < 850) return;
    const working = state.people.filter(p => Math.hypot(p.x - view.cameraX, p.z - view.cameraZ) < 13 &&
      ['Sawing','Chopping', 'Building', 'Foraging', 'Harvesting', 'Planting', 'ClearingStump', 'ToStockpile', 'ToPantry'].includes(p.task));
    if (!working.length) return;
    const person = working[this.turn++ % working.length];
    const kind: WorkSound = person.task==='Sawing'?'saw':person.task === 'Chopping' ? 'wood' : person.task === 'Building' ? 'hammer' : person.task.startsWith('To') ? 'step' : 'soil';
    const source = this.context.createBufferSource(), gain = this.context.createGain();
    source.buffer = this.buffer(kind); gain.gain.value = .26;
    source.connect(gain); gain.connect(this.context.destination); source.onended = () => { source.disconnect(); gain.disconnect(); }; source.start(); this.last = performance.now();
  }
}
