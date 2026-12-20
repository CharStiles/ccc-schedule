import test from 'node:test';
import assert from 'node:assert/strict';
import { events, interval, conflicts } from './data.js';

test('all events have source-linked speaker bios and English access labels', () => {
  assert.equal(new Set(events.map(event => event.id)).size, events.length);
  for (const event of events) {
    assert.ok(event.language.startsWith('English'));
    assert.ok(event.speakers.length > 0);
    for (const speaker of event.speakers) {
      assert.ok(speaker.bio.length > 20);
      assert.equal(new URL(speaker.url).protocol, 'https:');
    }
    assert.ok(interval(event)[1] > interval(event)[0]);
  }
});

test('recommendations are conflict-free and overnight talks use the next date', () => {
  const selected = events.filter(event => event.recommended);
  for (const event of selected) assert.equal(conflicts(event, selected).length, 0);
  assert.equal((interval(events.find(event => event.id === '3133'))[1] - interval(events.find(event => event.id === '3133'))[0]) / 60000, 40);
});

test('workshop conflicts are detected without treating adjacent talks as overlaps', () => {
  const geometry = events.find(event => event.id === '3837');
  assert.equal(conflicts(geometry, events.filter(event => event.id === 'haskell-intro-tutorial')).length, 1);
  assert.equal(conflicts(geometry, [geometry]).length, 0);
});