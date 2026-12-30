import { test } from 'node:test'
import assert from 'node:assert/strict'
import { daysOverdue } from './daysOverdue.mjs'

test('not yet due returns 0', () => {
  assert.equal(daysOverdue('2026-01-04', '2025-12-30'), 0)
})

test('overdue by 3 days returns 3', () => {
  assert.equal(daysOverdue('2026-01-01', '2026-01-04'), 3)
})

test('overdue by 1 day returns 1', () => {
  assert.equal(daysOverdue('2026-12-30', '2026-12-31'), 1)
})
