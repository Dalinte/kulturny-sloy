import { test } from 'node:test'
import { hundred } from './random.ts'

test('сто случайных забегов проходят без ошибок, часть 2', () => hundred(100))
