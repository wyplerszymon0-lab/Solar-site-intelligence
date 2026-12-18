// Run with: node --test
// The daily cap on the real Firestore client (issue #122), against the Firestore emulator.
// Skipped unless FIRESTORE_EMULATOR_HOST is set, so it can never reach a real database:
//   docker run --rm -p 127.0.0.1:8085:8085 gcr.io/google.com/cloudsdktool/google-cloud-cli:emulators \
//     gcloud emulators firestore start --host-port=0.0.0.0:8085
//   FIRESTORE_EMULATOR_HOST=127.0.0.1:8085 node --test server/test/firestore-counter.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { Firestore } from '@google-cloud/firestore';
import { FirestoreCounter } from '../lib/firestore-counter.js';

const skip = process.env.FIRESTORE_EMULATOR_HOST ? false : 'FIRESTORE_EMULATOR_HOST is not set';

// A new collection for each test, so runs do not see each other's counts.
function counter(t, limit) {
  const db = new Firestore({ projectId: 'solar-test' });
  t.after(() => db.terminate());
  return new FirestoreCounter(limit, { collection: `usage-${randomUUID()}`, db });
}

test('the counter counts down to the cap and then refuses', { skip, timeout: 30000 }, async t => {
  const c = counter(t, 2);
  assert.equal(await c.remaining(), 2);
  assert.deepEqual(await c.take(), { ok: true, remaining: 1 });
  assert.deepEqual(await c.take(), { ok: true, remaining: 0 });
  assert.deepEqual(await c.take(), { ok: false, remaining: 0 });
  assert.equal(await c.remaining(), 0);
});

test('concurrent requests cannot pass the cap', { skip, timeout: 30000 }, async t => {
  const c = counter(t, 3);
  const taken = await Promise.all(Array.from({ length: 5 }, () => c.take()));
  assert.equal(taken.filter(r => r.ok).length, 3);
  assert.equal(await c.remaining(), 0);
});
