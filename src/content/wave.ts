// Вторая волна содержимого (четыре традиции, их находки, легенды, экспонаты и два холма) включается целиком,
// когда готовы её модели и картинки. Боты и тесты могут включить её раньше: WAVE=2 npm run bots
const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.WAVE

export const WAVE: number = env ? Number(env) : 1
export const second = <T>(list: readonly T[]): readonly T[] => (WAVE >= 2 ? list : [])
