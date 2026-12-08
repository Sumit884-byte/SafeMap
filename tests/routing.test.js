import { test } from 'node:test';
import assert from 'node:assert/strict';
import { samplePath, classifyRoute, pointToSegmentM, summarizeRoute, boundsOf } from '../src/routing.js';

// ~1.1 km straight line north along lng 0
const line = [[0, 0], [0.005, 0], [0.01, 0]];

test('samplePath spaces points and includes the end', () => {
  const s = samplePath(line, 100);
  assert.ok(s.length >= 11 && s.length <= 13, `got ${s.length}`);
  assert.equal(s[0].dist, 0);
  assert.ok(Math.abs(s.at(-1).dist - 1105) < 15);
  for (let i = 1; i < s.length - 1; i++) assert.ok(Math.abs(s[i].dist - s[i - 1].dist - 100) < 1);
});

test('pointToSegmentM measures distance to a segment, clamped at the ends', () => {
  const d = pointToSegmentM({ lat: 0.005, lng: 0.0001 }, [0, 0], [0.01, 0]);
  assert.ok(Math.abs(d - 11.1) < 1, `got ${d}`);
  assert.ok(pointToSegmentM({ lat: -0.001, lng: 0 }, [0, 0], [0.01, 0]) > 100);
});

test('classifyRoute: lit, unlit and unknown stretches are counted separately and never invented', () => {
  const ways = [
    { lit: 'yes', coords: [[0, 0.00005], [0.004, 0.00005]] },     // first ~440 m lit
    { lit: 'no', coords: [[0.004, 0.00005], [0.006, 0.00005]] }   // next ~220 m unlit
  ];                                                               // last ~440 m has no data
  const r = classifyRoute(line, ways);
  assert.ok(Math.abs(r.shares.lit - 0.4) < 0.05, JSON.stringify(r.shares));
  assert.ok(Math.abs(r.shares.unlit - 0.2) < 0.05, JSON.stringify(r.shares));
  assert.ok(Math.abs(r.shares.unknown - 0.4) < 0.06, JSON.stringify(r.shares));
  assert.ok(Math.abs(r.shares.lit + r.shares.unlit + r.shares.unknown - 1) < 1e-9);
  assert.deepEqual(r.segments.map(s => s.status), ['lit', 'unlit', 'unknown']);
});

test('classifyRoute: with no lighting data everything is unknown, not dark', () => {
  const r = classifyRoute(line, []);
  assert.equal(r.shares.unknown, 1);
  assert.equal(r.lengths.unlit, 0);
});

test('summarizeRoute: counts facilities near the route only and rates confidence by coverage', () => {
  const route = { coords: line };
  const ctx = {
    tooLong: false, ways: [],
    facilities: [
      { kind: 'hospital', lat: 0.005, lng: 0.001 },   // ~110 m away: counted
      { kind: 'hospital', lat: 0.005, lng: 0.02 },    // ~2.2 km away: not counted
      { kind: 'police', lat: 0.002, lng: -0.002 },     // ~220 m: counted
      { kind: 'transit', lat: 0.003, lng: 0.0005 }     // ~55 m: counted
    ]
  };
  const s = summarizeRoute(route, ctx, [{ lat: 0.004, lng: 0.0003, status: 'pending' }, { lat: 0.004, lng: 0.01, status: 'pending' }]);
  assert.equal(s.hospitals, 1);
  assert.equal(s.police, 1);
  assert.equal(s.transit, 1);
  assert.equal(s.reports.length, 1);
  assert.equal(s.lightingConfidence, 'low');
  assert.equal(summarizeRoute(route, { tooLong: true, ways: [], facilities: [] }).lightingConfidence, 'none');
});

test('boundsOf pads the box', () => {
  const b = boundsOf(line, 0.001);
  assert.ok(b.minLat < 0 && b.maxLat > 0.01);
});
