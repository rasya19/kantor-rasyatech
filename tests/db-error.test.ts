import test from 'node:test';
import assert from 'node:assert/strict';
import { describeDatabaseError } from '../server/lib/dbError.js';
import { prisma } from '../server/lib/prisma.js';
import { getVideoRuntimeConfig } from '../server/services/videoRuntimeConfig.js';

test('describeDatabaseError surfaces migration and transient connection codes cleanly', () => {
  const missingTable = describeDatabaseError(
    { code: 'P2021', meta: { table: 'public.VideoRuntimeConfig' } },
    'Penyimpanan gagal.',
  );
  assert.equal(missingTable.status, 503);
  assert.match(missingTable.message, /VideoRuntimeConfig/);
  assert.match(missingTable.message, /prisma migrate deploy/);

  const unreachable = describeDatabaseError({ code: 'P1001' }, 'Penyimpanan gagal.');
  assert.equal(unreachable.status, 503);
  assert.match(unreachable.message, /P1001/);

  const generic = describeDatabaseError(new TypeError('Unexpected state'), 'Penyimpanan gagal.');
  assert.equal(generic.status, 500);
  assert.equal(generic.message, 'Penyimpanan gagal. [TypeError]');
});

test('getVideoRuntimeConfig retries once on concurrent P2002 singleton insert race', async (t) => {
  const originalUpsert = prisma.videoRuntimeConfig.upsert;
  let calls = 0;
  const now = new Date();
  prisma.videoRuntimeConfig.upsert = (async () => {
    calls++;
    if (calls === 1) {
      throw Object.assign(new Error('Unique constraint failed'), { code: 'P2002' });
    }
    return { enabled: false, approvedBudgetIdr: 100_000, updatedAt: now };
  }) as unknown as typeof prisma.videoRuntimeConfig.upsert;
  t.after(() => {
    prisma.videoRuntimeConfig.upsert = originalUpsert;
  });

  const config = await getVideoRuntimeConfig();
  assert.equal(calls, 2);
  assert.equal(config.enabled, false);
  assert.equal(config.approvedBudgetIdr, 100_000);
});
