import { h, num } from '../dom.ts'

// Счётчик с барабанами: каждая цифра это колесо с цифрами от 0 до 9.
export class Odometer {
  readonly el = h('span', { class: 'odo', role: 'text' })
  private cells: HTMLElement[] = []
  private value = -1

  set(n: number, rush = false) {
    if (n === this.value) return
    const up = n > this.value && this.value >= 0
    this.value = n
    this.el.setAttribute('aria-label', num(n))
    if (n >= 1e6) { this.cells = []; this.el.replaceChildren(h('span', { class: 'odo-text num' }, num(n))); return }
    const digits = [...String(Math.round(n))]
    if (digits.length !== this.cells.length) {
      const old = this.cells
      this.cells = digits.map((_, i) => old[i - (digits.length - old.length)] ?? h('span', { class: 'odo-cell' }, h('span', { class: 'odo-strip num' }, Array.from({ length: 10 }, (_, d) => h('i', null, d)))))
      this.el.replaceChildren(...this.cells.flatMap((c, i) => (i > 0 && (digits.length - i) % 3 === 0 ? [h('span', { class: 'odo-gap' }), c] : [c])))
      void this.el.offsetWidth
    }
    this.el.classList.toggle('rush', rush)
    digits.forEach((d, i) => { (this.cells[i]!.firstElementChild as HTMLElement).style.setProperty('--d', d) })
    if (up && !rush) { this.el.classList.remove('bump'); void this.el.offsetWidth; this.el.classList.add('bump') }
  }
}
