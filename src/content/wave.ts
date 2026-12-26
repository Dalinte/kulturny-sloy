// Содержимое пришло двумя волнами. Боты и тесты могут взять только первую: WAVE=1 npm test
const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.WAVE

export const WAVE: number = env ? Number(env) : 2
export const second = <T>(list: readonly T[]): readonly T[] => (WAVE >= 2 ? list : [])
