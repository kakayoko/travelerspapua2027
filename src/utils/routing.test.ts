import test from 'node:test';
import assert from 'node:assert/strict';
import { getHashForPage, parsePageFromHash } from './routing';

test('parsePageFromHash maps dedicated page hashes and legacy aliases correctly', () => {
  assert.equal(parsePageFromHash(''), 'home');
  assert.equal(parsePageFromHash('#top'), 'home');
  assert.equal(parsePageFromHash('#home'), 'home');
  assert.equal(parsePageFromHash('#beranda'), 'home');
  assert.equal(parsePageFromHash('#trips'), 'trips');
  assert.equal(parsePageFromHash('#homestays'), 'homestays');
  assert.equal(parsePageFromHash('#akomodasi'), 'homestays');
  assert.equal(parsePageFromHash('#diving'), 'diving');
  assert.equal(parsePageFromHash('#snorkling-diving'), 'diving');
  assert.equal(parsePageFromHash('#snorkeling-diving'), 'diving');
  assert.equal(parsePageFromHash('#updates'), 'updates');
  assert.equal(parsePageFromHash('#updates-2026'), 'updates');
  assert.equal(parsePageFromHash('#info-2026'), 'updates');
  assert.equal(parsePageFromHash('#about'), 'about');
  assert.equal(parsePageFromHash('#tentang'), 'about');
  assert.equal(parsePageFromHash('#admin'), 'admin');
  assert.equal(parsePageFromHash('#login'), 'admin');
  assert.equal(parsePageFromHash('#unknown-section'), 'home');
});

test('getHashForPage returns clean URL hashes', () => {
  assert.equal(getHashForPage('home'), '');
  assert.equal(getHashForPage('trips'), '#trips');
  assert.equal(getHashForPage('homestays'), '#homestays');
  assert.equal(getHashForPage('diving'), '#diving');
  assert.equal(getHashForPage('updates'), '#updates');
  assert.equal(getHashForPage('about'), '#about');
  assert.equal(getHashForPage('admin'), '#admin');
});
