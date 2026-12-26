const WINDOW = 1.2, SLOW = 0.0205, LEAST = 0.7

/**
 * Держит шестьдесят кадров: если видеокарта не успевает за движением, кадр рисуется чуть мельче.
 * Судит по середине за секунду с небольшим, поэтому один рывок при загрузке ничего не меняет.
 */
export class Pace {
  /** Доля полного размера кадра. */
  sharp = 1
  private gaps: number[] = []
  /** Первую секунду видеокарта ещё собирает шейдеры. */
  private sum = -1

  reset() { this.sharp = 1; this.gaps = []; this.sum = -1 }
  /** Длина кадра в секундах. true: чёткость изменилась. */
  add(gap: number): boolean {
    if (gap > 0.3) return false
    this.sum += gap
    if (this.sum < 0) return false
    this.gaps.push(gap)
    if (this.sum < WINDOW) return false
    const middle = this.gaps.sort((a, b) => a - b)[this.gaps.length >> 1]!
    this.gaps = []
    this.sum = 0
    if (middle < SLOW || this.sharp <= LEAST) return false
    this.sharp = Math.max(LEAST, this.sharp * 0.86)
    return true
  }
}
