// Web Audio arrangement of the project's three original pieces in
// MusicComposition.cs. Time is measured on the sound device, never in game ticks.
const chords=[
  [[50,54,57],[43,47,50],[47,50,54],[45,49,52]],
  [[50,53,57],[48,52,55],[43,47,50],[50,53,57]],
  [[43,47,50],[48,52,55],[52,55,59],[50,54,57]]
]
const phrases=[
  [[74,78,76,74,71,69,71,74],[78,81,78,76,74,71,69,74]],
  [[69,72,74,77,76,74,72,69],[74,77,79,77,76,74,72,74]],
  [[71,74,76,74,71,69,67,71],[74,79,78,76,74,71,69,67]]
]
const progression=[0,0,1,1,2,2,3,0]
// Arrange the existing three pieces for the current season. Measure lengths
// remain in audio seconds even when the simulation is accelerated.
const seasons=[
  {theme:0,bar:0,beat:.94},   // light plucked opening
  {theme:2,bar:8,beat:.84},   // bring in the pipe
  {theme:0,bar:16,beat:1.01}, // the answering phrase
  {theme:1,bar:0,beat:1.16},  // leave room between the notes
]

export class RiverMusic {
  private pluck:PeriodicWave
  private pipe:PeriodicWave
  private touch:AudioBuffer
  private output:GainNode
  private track:GainNode
  private theme=0
  private bar=0
  private next=0
  private playing=false
  private celebrating=false
  private season=-1
  constructor(private ctx:AudioContext){
    // Damped upper partials on the string, breathier attacks on the pipe.
    const wave=(amps:number[])=>ctx.createPeriodicWave(new Float32Array(amps.length),Float32Array.from(amps))
    this.pluck=wave(Array.from({length:13},(_,h)=>h?Math.sin(Math.PI*h*.23)/Math.pow(h,1.45):0))
    this.pipe=wave([0,1,.19,.065])
    // One repeatable, filtered finger/breath transient shared by the voices.
    this.touch=ctx.createBuffer(1,Math.floor(ctx.sampleRate*.18),ctx.sampleRate)
    const noise=this.touch.getChannelData(0)
    let seed=837,body=0
    for(let i=0;i<noise.length;i++){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0
      body+=.21*(seed/2147483648-1-body)
      const t=i/ctx.sampleRate
      noise[i]=body*Math.min(1,t/.002)*Math.exp(-t*32)
    }
    this.output=ctx.createGain()
    this.output.gain.value=0
    this.output.connect(ctx.destination)
    const room=ctx.createDelay(.2),wet=ctx.createGain()
    room.delayTime.value=.113;wet.gain.value=.13
    this.output.connect(room).connect(wet).connect(ctx.destination)
    this.track=ctx.createGain()
    this.track.connect(this.output)
  }
  private note(start:number,midi:number,duration:number,level:number,pan:number,flute=false){
    const c=this.ctx,voice=c.createOscillator(),gain=c.createGain(),stereo=c.createStereoPanner()
    const hz=440*2**((midi-69)/12)
    voice.frequency.value=hz
    voice.setPeriodicWave(flute?this.pipe:this.pluck)
    stereo.pan.value=pan
    const touch=c.createBufferSource(),noise=c.createGain()
    touch.buffer=this.touch;noise.gain.value=level*(flute?.23:.69)
    touch.connect(noise).connect(stereo);touch.start(start)
    const end=start+duration
    gain.gain.setValueAtTime(0,start)
    gain.gain.linearRampToValueAtTime(level,start+(flute?.13:.009))
    if(flute){
      gain.gain.linearRampToValueAtTime(level*.75,end-.22)
      gain.gain.linearRampToValueAtTime(0,end)
      const vibrato=c.createOscillator(),amount=c.createGain()
      vibrato.frequency.value=4.7;amount.gain.value=3
      vibrato.connect(amount).connect(voice.detune)
      vibrato.start(start);vibrato.stop(end)
    }else{
      voice.detune.setValueAtTime(6,start)
      voice.detune.exponentialRampToValueAtTime(.08,start+.1)
      gain.gain.exponentialRampToValueAtTime(level*.42,start+.21)
      gain.gain.exponentialRampToValueAtTime(level*.006,end-.1)
      gain.gain.linearRampToValueAtTime(0,end)
    }
    if(flute)voice.connect(gain)
    else{
      // The high partials die before the body of the string.
      const damping=c.createBiquadFilter()
      damping.type='lowpass';damping.Q.value=-2
      damping.frequency.setValueAtTime(Math.min(9000,hz*10),start)
      damping.frequency.exponentialRampToValueAtTime(hz*1.18,start+.49)
      voice.connect(damping).connect(gain)
    }
    gain.connect(stereo).connect(this.track)
    voice.start(start);voice.stop(end)
  }
  private measure(start:number){
    const beat = this.celebrating && this.season >= 0 ? .83 : (seasons[this.season]?.beat ?? .94)
    const winter=this.season===3&&!this.celebrating
    const k=this.bar%8,section=Math.floor(this.bar/8)
    const chord=chords[this.theme][progression[k]]
    const phrase=phrases[this.theme][section===2?1:0]
    const flute=section===1||section===2
    this.note(start,chord[0]-12,3.5,winter ? .077 : .10,-.1)
    for(let n=0;n<(this.bar>=28||winter?2:3);n++)
      this.note(start+n*beat+.04,chord[(n+section)%3]+12,3,k===7||winter ? .055 : .085,-.32)
    if(k!==3&&k!==7&&this.bar<30){
      this.note(start+beat*.3,phrase[k],flute?1.6:2.8,flute?.055:.13,.24,flute)
      if(k%2===0&&!winter)this.note(start+beat*1.8,phrase[k+1],flute?.85:2.3,flute?.043:.095,.24,flute)
    }
    this.next=start+beat*3
    if(++this.bar===32){
      this.bar=0
      // Let the shore breathe between phrases, then stay in this season's
      // key. Earlier villages still play the original three-piece cycle.
      if(this.season>=0)this.next+=this.celebrating?12:8
      else {
        this.next+=22+this.theme*4
        this.theme=(this.theme+1)%3
      }
    }
  }
  update(active:boolean,party:boolean,bell=false,season=-1){
    const t=this.ctx.currentTime
    if (this.celebrating && !party) this.season=-1
    const change=active&&season>=0&&(this.season!==season||this.celebrating!==party)
    if(change||(party&&!this.celebrating)){
      // A seasonal sheet pauses the music. Resume with a clean pickup,
      // leaving the last chord to decay instead of cutting it mid-note.
      const old=this.track
      old.gain.setTargetAtTime(0,t,.15)
      setTimeout(()=>old.disconnect(),1400)
      this.track=this.ctx.createGain()
      this.track.connect(this.output)
      this.season=season
      const score=seasons[season]
      this.theme=party?2:score.theme
      this.bar=party?16:score.bar
      this.next=t+(party&&bell?2.1:.42)
    }
    if(this.playing!==active||this.celebrating!==party){
      this.playing=active;this.celebrating=party
      this.output.gain.setTargetAtTime(active?(party?.34:.2):0,t,active?.38:.14)
    }
    if(active&&this.next<t+.35)this.measure(Math.max(t+.06,this.next))
  }
}
