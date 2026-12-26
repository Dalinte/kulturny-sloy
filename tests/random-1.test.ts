import { test } from 'node:test'
import { hundred } from './random.ts'

test('сто случайных забегов проходят без ошибок, часть 1', () => hundred(0))
