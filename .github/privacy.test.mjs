import test from 'node:test'
import assert from 'node:assert/strict'
import { violations } from './business-identity.mjs'

test('rejects encoded locations and street metadata while allowing city copy', () => {
  assert.deepEqual(violations('New York, NY'), [])
  assert.deepEqual(violations('447%20Broadway'), ['blocked-location'])
  assert.deepEqual(violations('{"streetAddress":"example"}'), ['street-field'])
  assert.deepEqual(violations('123&nbsp;Example St', ['123 Example St']), ['blocked-location'])
})
