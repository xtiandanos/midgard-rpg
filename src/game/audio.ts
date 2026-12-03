// audio.ts — procedural soundtrack + SFX via Web Audio API. No files.
// Ported from tide-bastion's engine; Midgard-flavored cues.

class AudioEngine {
  ctx: AudioContext | null = null
  musicVol = 0.4
  sfxVol = 0.6
  muted = false
  private lastPlayed: Record<string, number> = {}
  private started = false
  private chordIdx = 0

  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume()
      return
    }
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctx) return
    this.ctx = new Ctx()
    this.master = this.ctx.createGain()
    this.musicGain = this.ctx.createGain()
    this.sfxGain = this.ctx.createGain()
    this.musicGain.connect(this.master)
    this.sfxGain.connect(this.master)
    this.master.connect(this.ctx.destination)
    this.applyVolumes()
    this.startMusic()
  }

  private master!: GainNode
  private musicGain!: GainNode
  private sfxGain!: GainNode

  applyVolumes() {
    if (!this.ctx) return
    this.master.gain.value = this.muted ? 0 : 1
    this.musicGain.gain.value = this.musicVol
    this.sfxGain.gain.value = this.sfxVol
  }

  setMusicVolume(v: number) {
    this.musicVol = v
    this.applyVolumes()
  }

  setSfxVolume(v: number) {
    this.sfxVol = v
    this.applyVolumes()
  }

  setMuted(m: boolean) {
    this.muted = m
    this.applyVolumes()
  }

  // ---------------------------------------------------------------- music

  startMusic() {
    if (!this.ctx || this.started) return
    this.started = true

    // wind-over-plains bed
    const noiseBuf = this.ctx.createBuffer(1, this.ctx.sampleRate * 2, this.ctx.sampleRate)
    const data = noiseBuf.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    const wind = this.ctx.createBufferSource()
    wind.buffer = noiseBuf
    wind.loop = true
    const windFilter = this.ctx.createBiquadFilter()
    windFilter.type = 'bandpass'
    windFilter.frequency.value = 460
    windFilter.Q.value = 0.5
    const windGain = this.ctx.createGain()
    windGain.gain.value = 0.04
    const lfo = this.ctx.createOscillator()
    lfo.frequency.value = 0.06
    const lfoGain = this.ctx.createGain()
    lfoGain.gain.value = 0.025
    lfo.connect(lfoGain)
    lfoGain.connect(windGain.gain)
    wind.connect(windFilter)
    windFilter.connect(windGain)
    windGain.connect(this.musicGain)
    wind.start()
    lfo.start()

    // Norse-flavored pad progression: Am — C — G — Em
    const CHORDS = [
      [220.0, 261.63, 329.63],
      [261.63, 329.63, 392.0],
      [196.0, 246.94, 293.66],
      [164.81, 196.0, 246.94],
    ]

    this.echo = this.ctx.createDelay(1)
    this.echo.delayTime.value = 0.38
    const echoGain = this.ctx.createGain()
    echoGain.gain.value = 0.32
    this.echo.connect(echoGain)
    echoGain.connect(this.echo)
    echoGain.connect(this.musicGain)

    const scheduleChord = () => {
      const ctx = this.ctx
      if (!ctx) return
      const t = ctx.currentTime
      const chord = CHORDS[this.chordIdx % CHORDS.length]
      this.chordIdx++
      chord.forEach((freq, i) => {
        const osc = ctx.createOscillator()
        osc.type = 'triangle'
        osc.frequency.value = freq * (1 + (i - 1) * 0.0006)
        const g = ctx.createGain()
        g.gain.setValueAtTime(0, t)
        g.gain.linearRampToValueAtTime(0.042, t + 1.6)
        g.gain.setValueAtTime(0.042, t + 3.4)
        g.gain.linearRampToValueAtTime(0, t + 5.2)
        osc.connect(g)
        g.connect(this.musicGain)
        osc.start(t)
        osc.stop(t + 5.3)
      })
      const bass = ctx.createOscillator()
      bass.type = 'sine'
      bass.frequency.value = chord[0] / 2
      const bg = ctx.createGain()
      bg.gain.setValueAtTime(0, t)
      bg.gain.linearRampToValueAtTime(0.055, t + 1.4)
      bg.gain.linearRampToValueAtTime(0, t + 5)
      bass.connect(bg)
      bg.connect(this.musicGain)
      bass.start(t)
      bass.stop(t + 5.1)
      setTimeout(scheduleChord, 4800)
    }
    scheduleChord()

    // sparse pentatonic motif with echo
    const PENTA = [440.0, 523.25, 587.33, 659.25, 783.99]
    setInterval(() => {
      if (!this.ctx || Math.random() < 0.5) return
      const t = this.ctx.currentTime
      const osc = this.ctx.createOscillator()
      osc.type = 'sine'
      osc.frequency.value = PENTA[Math.floor(Math.random() * PENTA.length)]
      const g = this.ctx.createGain()
      g.gain.setValueAtTime(0.028, t)
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.3)
      osc.connect(g)
      g.connect(this.musicGain)
      g.connect(this.echo)
      osc.start(t)
      osc.stop(t + 1.4)
    }, 1350)
  }

  private echo!: DelayNode

  // ---------------------------------------------------------------- sfx

  private tone(o: { freq: number; end?: number; type?: OscillatorType; dur?: number; vol?: number; delay?: number }) {
    if (!this.ctx) return
    const t = this.ctx.currentTime + (o.delay ?? 0)
    const osc = this.ctx.createOscillator()
    osc.type = o.type ?? 'sine'
    osc.frequency.setValueAtTime(o.freq, t)
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.end ?? o.freq), t + (o.dur ?? 0.15))
    const g = this.ctx.createGain()
    g.gain.setValueAtTime(o.vol ?? 0.2, t)
    g.gain.exponentialRampToValueAtTime(0.0001, t + (o.dur ?? 0.15))
    osc.connect(g)
    g.connect(this.sfxGain)
    osc.start(t)
    osc.stop(t + (o.dur ?? 0.15) + 0.05)
  }

  private noise(o: { dur?: number; vol?: number; freq?: number; type?: BiquadFilterType }) {
    if (!this.ctx) return
    const t = this.ctx.currentTime
    const dur = o.dur ?? 0.25
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur))
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate)
    const d = buf.getChannelData(0)
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len)
    const src = this.ctx.createBufferSource()
    src.buffer = buf
    const f = this.ctx.createBiquadFilter()
    f.type = o.type ?? 'lowpass'
    f.frequency.value = o.freq ?? 400
    const g = this.ctx.createGain()
    g.gain.setValueAtTime(o.vol ?? 0.25, t)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    src.connect(f)
    f.connect(g)
    g.connect(this.sfxGain)
    src.start(t)
  }

  play(name: string) {
    if (!this.ctx || this.muted) return
    const now = performance.now()
    const MIN_GAP: Record<string, number> = { swing: 90, cast: 150, hurt: 120, kill: 70 }
    if (this.lastPlayed[name] && now - this.lastPlayed[name] < (MIN_GAP[name] ?? 40)) return
    this.lastPlayed[name] = now

    switch (name) {
      case 'swing':
        this.noise({ dur: 0.1, vol: 0.1, freq: 1800, type: 'highpass' })
        this.tone({ freq: 260, end: 120, type: 'triangle', dur: 0.08, vol: 0.1 })
        break
      case 'cast':
        this.tone({ freq: 420, end: 720, type: 'sine', dur: 0.16, vol: 0.14 })
        break
      case 'kill':
        this.tone({ freq: 330, end: 95, type: 'square', dur: 0.09, vol: 0.1 })
        break
      case 'hurt':
        this.tone({ freq: 190, type: 'sawtooth', dur: 0.18, vol: 0.18 })
        break
      case 'levelup':
        ;[523.25, 659.25, 783.99, 1046.5].forEach((f, i) =>
          this.tone({ freq: f, type: 'triangle', dur: 0.35, vol: 0.22, delay: i * 0.14 }),
        )
        break
      case 'portal':
        this.tone({ freq: 500, end: 1000, type: 'sine', dur: 0.4, vol: 0.16 })
        break
      case 'boss':
        this.tone({ freq: 80, type: 'sawtooth', dur: 0.8, vol: 0.3 })
        this.tone({ freq: 120, end: 85, type: 'sawtooth', dur: 0.7, vol: 0.2, delay: 0.12 })
        break
      case 'roar':
        this.tone({ freq: 110, end: 50, type: 'sawtooth', dur: 0.7, vol: 0.3 })
        this.noise({ dur: 0.6, vol: 0.16, freq: 260 })
        break
      case 'death':
        ;[392, 330, 262, 196].forEach((f, i) =>
          this.tone({ freq: f, type: 'sawtooth', dur: 0.45, vol: 0.15, delay: i * 0.25 }),
        )
        break
      case 'crit':
        this.tone({ freq: 1400, end: 700, type: 'square', dur: 0.14, vol: 0.18 })
        this.tone({ freq: 1800, end: 900, type: 'triangle', dur: 0.18, vol: 0.14, delay: 0.05 })
        break
      case 'potion':
        this.tone({ freq: 700, end: 1100, type: 'sine', dur: 0.2, vol: 0.16 })
        break
      case 'coin':
        this.tone({ freq: 1200, end: 800, type: 'square', dur: 0.08, vol: 0.1 })
        this.tone({ freq: 900, end: 620, type: 'square', dur: 0.1, vol: 0.1, delay: 0.07 })
        break
    }
  }
}

export const audio = new AudioEngine()
