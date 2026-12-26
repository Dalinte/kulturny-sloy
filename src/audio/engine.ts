// Звук без файлов: голоса, шумы, шины и общий ограничитель. Что именно звучит, описано в tables.ts, sounds.ts и music.ts.
// Работает и в живом AudioContext, и в OfflineAudioContext: так звук проверяет tools/steps/audio.ts.

export type Bus = 'music' | 'show' | 'ui'
type Color = 'white' | 'brown' | 'crackle'
/** Точки кривой: секунда от начала и значение. */
export type Curve = readonly (readonly [number, number])[]

/** Тембр инструмента. */
export interface Timbre {
  /** Громкости гармоник по порядку, начиная с основного тона. */
  wave?: readonly number[]
  /** Призвуки колокола и удара: множитель частоты, громкость, доля общего затухания. */
  partials?: readonly (readonly [number, number, number])[]
  attack: number
  /** Затухание до тишины. У тянущихся инструментов это хвост после ноты. */
  decay: number
  /** Нота тянется, пока её держат. */
  hold?: boolean
  /** Срез верхов в начале и в конце ноты, в долях её частоты. */
  bright?: readonly [number, number]
  /** Сколько воздуха в звуке. */
  breath?: number
  /** Дрожание высоты в центах и громкости в долях. */
  vibrato?: number
  tremolo?: number
  /** Второй такой же голос, расстроенный на столько центов. */
  twin?: number
  /** Резонансы голоса: частота, острота, громкость. */
  formants?: readonly (readonly [number, number, number])[]
}

export interface Tone { at?: number; gain?: number; dur?: number; pan?: number; /** Множитель затухания. */ decay?: number; /** Куда уедет высота, в полутонах. */ bend?: number; /** Звучит, даже когда голосов уже много. */ must?: boolean }
export interface Noise { color?: Color; type?: BiquadFilterType; freq: number | Curve; q?: number; /** Число: удар с затуханием len. Кривая: шум идёт по точкам. */ gain: number | Curve; len?: number; at?: number; pan?: number; rate?: number; must?: boolean }

const VOICES: Record<Bus, number> = { music: 40, show: 34, ui: 8 }
const SECONDS = 3
/** Громкости при ползунках по умолчанию: 0.5 у музыки и 0.8 у звуков. */
const BASE = { music: 1, sfx: 1 }

function noiseData(color: Color, rate: number): Float32Array<ArrayBuffer> {
  const d = new Float32Array(rate * SECONDS)
  let low = 0
  if (color === 'crackle') {
    // Редкие щелчки разной силы вместо ровного шума: огонь, осыпь, искры.
    for (let n = 0; n < SECONDS * 34; n++) {
      const from = Math.floor(Math.random() * (d.length - 2000)), size = Math.random() ** 3, fade = rate * (0.001 + Math.random() * 0.006)
      for (let i = 0; i < 1500; i++) d[from + i]! += (Math.random() * 2 - 1) * size * Math.exp(-i / fade)
    }
    return d
  }
  for (let i = 0; i < d.length; i++) {
    const w = Math.random() * 2 - 1
    if (color === 'white') d[i] = w
    else { low = (low + 0.02 * w) / 1.02; d[i] = low * 3.5 }
  }
  return d
}

/** Пересчитывать раз в 128 отсчётов вместо каждого: на слух то же, процессору втрое легче. */
const slow = (...list: AudioParam[]) => { for (const p of list) p.automationRate = 'k-rate' }

export class Sound {
  readonly ctx: BaseAudioContext
  private readonly level: Record<'music' | 'sfx', GainNode>
  private readonly duck: GainNode
  private readonly out: Record<Bus, GainNode>
  private readonly noises = new Map<Color, AudioBuffer>()
  private readonly waves = new Map<readonly number[], PeriodicWave>()
  private readonly busy: Record<Bus, [number, number][]> = { music: [], show: [], ui: [] }
  private bus: Bus = 'show'
  private trim = 1

  constructor(ctx: BaseAudioContext) {
    this.ctx = ctx
    const gain = (v: number, to: AudioNode) => { const g = ctx.createGain(); g.gain.value = v; g.connect(to); return g }
    // Ограничитель держит пики, мягкий потолок не пускает звук выше −3 дБ. Компрессор браузера сам добавляет громкость, post её возвращает.
    const ceiling = ctx.createWaveShaper(), curve = new Float32Array(2049)
    for (let i = 0; i < curve.length; i++) { const x = i / 1024 - 1, a = Math.abs(x); curve[i] = Math.sign(x) * (a < 0.45 ? a : 0.45 + 0.23 * Math.tanh((a - 0.45) / 0.23)) }
    ceiling.curve = curve
    ceiling.connect(ctx.destination)
    const post = gain(0.5, ceiling), limit = ctx.createDynamicsCompressor()
    limit.threshold.value = -11; limit.knee.value = 8; limit.ratio.value = 12; limit.attack.value = 0.003; limit.release.value = 0.22
    // Самый низ маленькие колонки не играют, а запас громкости он съедает.
    const floor = ctx.createBiquadFilter()
    floor.type = 'highpass'; floor.frequency.value = 45
    floor.connect(limit).connect(post)
    const room = ctx.createConvolver()
    room.buffer = this.hall()
    room.connect(floor)
    const music = gain(BASE.music, floor), sfx = gain(BASE.sfx, floor)
    music.connect(gain(0.34, room))
    this.level = { music, sfx }
    this.duck = gain(1, music)
    const show = gain(1, sfx)
    show.connect(gain(0.22, room))
    this.out = { music: gain(1, this.duck), show, ui: gain(1, sfx) }
    this.wet = room
  }
  private readonly wet: ConvolverNode

  /** Небольшой каменный зал: хвост темнеет к концу. */
  private hall(): AudioBuffer {
    const { ctx } = this, len = Math.floor(ctx.sampleRate * 2), buf = ctx.createBuffer(2, len, ctx.sampleRate)
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c)
      let low = 0
      for (let i = 0; i < len; i++) { const k = i / len; low += ((Math.random() * 2 - 1) - low) * (0.7 - 0.6 * k); d[i] = low * (1 - k) ** 3 }
    }
    return buf
  }

  get now() { return this.ctx.currentTime }

  /** Ползунок от 0 до 1. Кривая 1.5 растягивает слышимое изменение на весь ход. */
  volume(k: 'music' | 'sfx', value: number) {
    this.level[k].gain.setTargetAtTime(BASE[k] * (value / (k === 'music' ? 0.5 : 0.8)) ** 1.5, this.now, 0.03)
  }
  /** Приглушить музыку под события. */
  dim(value: number, seconds = 0.6) { this.duck.gain.setTargetAtTime(value, this.now, seconds / 3) }

  /** Заглушить всё, что уже звучит и запланировано на шине. Новые голоса идут через чистый узел. */
  cut(bus: Bus, seconds = 0.12) {
    const { ctx } = this, old = this.out[bus], next = ctx.createGain()
    old.gain.setTargetAtTime(0, this.now, seconds / 4)
    if (bus === 'music') next.connect(this.duck)
    else { next.connect(this.level.sfx); if (bus === 'show') { const send = ctx.createGain(); send.gain.value = 0.22; next.connect(send).connect(this.wet) } }
    this.out[bus] = next
    this.busy[bus].length = 0
    if (!(ctx instanceof OfflineAudioContext)) setTimeout(() => old.disconnect(), seconds * 1000 + 400)
  }

  /** Всё, что сыграет act, пойдёт в эту шину с этой громкостью. */
  into(bus: Bus, trim: number, act: () => void) {
    const was = [this.bus, this.trim] as const
    this.bus = bus; this.trim = trim
    act()
    ;[this.bus, this.trim] = was
  }

  /** Есть ли место ещё для одного голоса в этот момент. */
  private claim(from: number, to: number, must = false): boolean {
    const now = this.now, list = (this.busy[this.bus] = this.busy[this.bus].filter((x) => x[1] > now))
    if (!must && list.filter((x) => x[0] < to && x[1] > from).length >= VOICES[this.bus]) return false
    list.push([from, to])
    return true
  }
  private exit(pan: number): AudioNode {
    if (!pan) return this.out[this.bus]
    const p = this.ctx.createStereoPanner()
    p.pan.value = Math.max(-1, Math.min(1, pan))
    p.connect(this.out[this.bus])
    return p
  }
  private wave(list: readonly number[]): PeriodicWave {
    let w = this.waves.get(list)
    if (!w) this.waves.set(list, (w = this.ctx.createPeriodicWave(new Float32Array(list.length + 1), new Float32Array([0, ...list]))))
    return w
  }

  tone(t: Timbre, freq: number, o: Tone = {}) {
    const { ctx } = this, at = this.now + 0.004 + Math.max(0, o.at ?? 0), body = t.hold ? Math.max(t.attack, o.dur ?? 0.5) : 0, fade = t.decay * (o.decay ?? 1), end = at + t.attack + body + fade
    if (!this.claim(at, end, o.must)) return
    const level = (o.gain ?? 0.2) * this.trim, stop = end + 0.03, sum = ctx.createGain(), amp = ctx.createGain()
    amp.connect(this.exit(o.pan ?? 0))
    // Огибающая одной частичной ноты: у колокола верхние призвуки гаснут раньше.
    const shape = (g: AudioParam, top: number, tail: number) => {
      const peak = at + t.attack
      g.setValueAtTime(0, at)
      g.linearRampToValueAtTime(top, peak)
      if (body) g.setValueAtTime(top, peak + body)
      g.exponentialRampToValueAtTime(top * 0.001, peak + body + tail)
      g.linearRampToValueAtTime(0, peak + body + tail + 0.02)
    }
    const wobble = (param: AudioParam, depth: number, hz: number, delay = 0) => {
      const lfo = ctx.createOscillator(), k = ctx.createGain()
      lfo.frequency.value = hz
      k.gain.setValueAtTime(0, at + delay); k.gain.linearRampToValueAtTime(depth, at + delay + 0.3)
      lfo.connect(k).connect(param)
      lfo.start(at); lfo.stop(stop)
    }
    const osc = (hz: number, cents: number, to: AudioNode, wave?: readonly number[]) => {
      const x = ctx.createOscillator()
      if (wave) x.setPeriodicWave(this.wave(wave))
      slow(x.frequency, x.detune)
      x.frequency.setValueAtTime(hz, at)
      if (o.bend) x.frequency.exponentialRampToValueAtTime(hz * 2 ** (o.bend / 12), end)
      x.detune.value = cents
      if (t.vibrato) wobble(x.detune, t.vibrato, 5.1 + Math.random() * 0.5, 0.15)
      x.connect(to)
      x.start(at); x.stop(stop)
    }
    if (t.partials) for (const [ratio, loud, tail] of t.partials) {
      if (freq * ratio > ctx.sampleRate * 0.42) continue
      const g = ctx.createGain()
      shape(g.gain, loud, fade * tail)
      g.connect(sum)
      osc(freq * ratio, 0, g)
    }
    else {
      const g = ctx.createGain()
      shape(g.gain, 1, fade)
      g.connect(sum)
      for (const cents of t.twin ? [-t.twin / 2, t.twin / 2] : [0]) osc(freq, cents, g, t.wave)
      if (t.breath) {
        const n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), air = ctx.createGain()
        n.buffer = this.noise('white'); n.loop = true
        f.type = 'bandpass'; f.frequency.value = freq * 1.02; f.Q.value = 5
        air.gain.value = t.breath
        n.connect(f).connect(air).connect(g)
        n.start(at, Math.random() * 2); n.stop(stop)
      }
    }
    amp.gain.value = level * (t.twin ? 0.6 : 1)
    if (t.tremolo) wobble(amp.gain, level * t.tremolo, 4.6)
    if (t.formants) for (const [hz, q, loud] of t.formants) {
      const f = ctx.createBiquadFilter(), g = ctx.createGain()
      f.type = 'bandpass'; f.frequency.value = hz; f.Q.value = q; g.gain.value = loud
      sum.connect(f).connect(g).connect(amp)
    }
    else if (t.bright) {
      const f = ctx.createBiquadFilter(), hz = (k: number) => Math.min(freq * k, ctx.sampleRate * 0.42)
      slow(f.frequency, f.Q, f.gain, f.detune)
      f.type = 'lowpass'; f.Q.value = 0.4
      f.frequency.setValueAtTime(hz(t.bright[0]), at)
      f.frequency.exponentialRampToValueAtTime(hz(t.bright[1]), at + t.attack + (body || fade * 0.4))
      sum.connect(f).connect(amp)
    } else sum.connect(amp)
  }

  private noise(color: Color): AudioBuffer {
    let b = this.noises.get(color)
    if (!b) { b = this.ctx.createBuffer(1, this.ctx.sampleRate * SECONDS, this.ctx.sampleRate); b.copyToChannel(noiseData(color, this.ctx.sampleRate), 0); this.noises.set(color, b) }
    return b
  }

  /** Шум через фильтр: стук, шорох, ветер, огонь. */
  hiss(o: Noise) {
    const { ctx } = this, at = this.now + 0.004 + Math.max(0, o.at ?? 0), len = typeof o.gain === 'number' ? (o.len ?? 0.12) : o.gain.at(-1)![0], stop = at + len + 0.03
    if (!this.claim(at, stop, o.must)) return
    const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain()
    slow(f.frequency, f.Q, f.gain, f.detune)
    src.buffer = this.noise(o.color ?? 'white'); src.loop = true; src.playbackRate.value = o.rate ?? 1
    f.type = o.type ?? 'bandpass'; f.Q.value = o.q ?? 1
    if (typeof o.freq === 'number') f.frequency.value = o.freq
    else o.freq.forEach(([t, v], i) => i ? f.frequency.exponentialRampToValueAtTime(v, at + t) : f.frequency.setValueAtTime(v, at + t))
    if (typeof o.gain === 'number') {
      const top = o.gain * this.trim
      g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(top, at + 0.002); g.gain.exponentialRampToValueAtTime(top * 0.001, at + len); g.gain.linearRampToValueAtTime(0, at + len + 0.02)
    } else {
      g.gain.setValueAtTime(0, at)
      for (const [t, v] of o.gain) g.gain.linearRampToValueAtTime(v * this.trim, at + t + 0.001)
    }
    src.connect(f).connect(g).connect(this.exit(o.pan ?? 0))
    src.start(at, Math.random() * 2); src.stop(stop)
  }
}
