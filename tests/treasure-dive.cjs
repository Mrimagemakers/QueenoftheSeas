const { test } = require('node:test');
const assert = require('node:assert/strict');
const R = require('../dive-rules.js');

test('three stations require their objectives and permit a replay', () => {
  const dive = R.createDive();
  assert.equal(R.select(dive, 'next'), false);
  assert.equal(R.select(dive, 'target', undefined), false);
  for (const index of [2, 0, 1]) assert.equal(R.select(dive, 'target', index), true);
  assert.equal(R.count(dive.mask), 3);
  assert.equal(R.select(dive, 'target', 1), false);
  assert.equal(R.select(dive, 'next'), true);
  assert.equal(dive.site, 1);
  assert.equal(dive.mask, 0);
  assert.equal(R.select(dive, 'target', 2), true);
  assert.equal(dive.mask, 0);
  assert.equal(R.seconds(dive), 2);
  for (const index of [0, 1, 2]) R.select(dive, 'target', index);
  assert.equal(R.select(dive, 'next'), true);
  assert.equal(dive.site, 2);
  R.select(dive, 'patrol');
  assert.equal(R.seconds(dive), 5);
  for (const index of [1, 0, 2]) R.select(dive, 'target', index);
  assert.equal(R.select(dive, 'next'), true);
  assert.equal(dive.complete, true);
  assert.equal(R.select(dive, 'next'), false);
  assert.equal(R.medal(dive), 'Bronze');
  assert.deepEqual(R.createDive(), { site: 0, mask: 0, pearls: 0, elapsed: 0, penalty: 0, active: false, complete: false });
});

test('bonus pearls are unique per station and timing pauses during transitions', () => {
  const dive = R.createDive();
  R.tick(dive, 50);
  assert.equal(R.seconds(dive), 0);
  for (let site = 0; site < 3; site++) {
    assert.equal(R.select(dive, 'pearl'), true);
    assert.equal(R.select(dive, 'pearl'), false);
    R.tick(dive, 12.5);
    for (let index = 0; index < 3; index++) R.select(dive, 'target', index);
    R.tick(dive, 90);
    assert.equal(R.select(dive, 'pearl'), false);
    R.select(dive, 'next');
  }
  assert.equal(R.count(dive.pearls), 3);
  assert.equal(R.seconds(dive), 38);
  assert.equal(R.medal(dive), 'Gold');
  R.tick(dive, 10);
  assert.equal(R.seconds(dive), 38);
  assert.equal(R.medal({ ...dive, elapsed: 46 }), 'Silver');
  assert.equal(R.medal({ ...dive, elapsed: 76 }), 'Bronze');
});
