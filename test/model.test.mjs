import test from 'node:test';
import assert from 'node:assert/strict';
import { contains, validRing, projection } from '../geometry.mjs';
import { SAMPLE, copyYear, lookup, validateData } from '../model.mjs';

test('lookup returns all overlapping districts, including boundary points', () => {
  const rows = validateData(SAMPLE)['2030'];
  assert.deepEqual(lookup(rows, [0.012, 0.010]).map(d => d.id), ['cedar', 'river']);
  assert.equal(contains(rows[0].path[0], rows[0].path), true);
  assert.deepEqual(lookup(rows, [0.2, 0.3]), []);
  assert.throws(() => lookup(rows, [200, 0]));
});

test('rejects invalid, degenerate and self-intersecting boundaries', () => {
  assert.equal(validRing([[0, 0], [1, 0], [1, 1], [0, 1]]), true);
  assert.equal(validRing([[0, 0], [1, 1], [0, 1], [1, 0], [2, 0]]), false);
  assert.equal(validRing([[0, 0], [0, 0], [1, 1]]), false);
  assert.equal(validRing([[0, 0], [1, 1], [2, 2]]), false);
  assert.equal(validRing([[0, 0], [1, 0], [1, 91]]), false);
});

test('year copying preserves the source when the duplicate is edited', () => {
  const data = copyYear(SAMPLE, '2030', '2031');
  data['2031'][0].path[0][0] = 0.003;
  data['2031'][0].schools[0] = '演示学校';
  assert.equal(data['2030'][0].path[0][0], 0.002);
  assert.equal(data['2030'][0].schools[0], '杉木小学');
  assert.throws(() => copyYear(data, '2030', '2031'));
  assert.throws(() => copyYear(data, '2050', '2032'));
});

test('drawing and click coordinates round trip through the same projection', () => {
  const bounds = SAMPLE['2030'].flatMap(d => d.path);
  const view = projection(bounds, 900, 580);
  const [lng, lat] = view.read(view.draw([0.012, 0.010]));
  assert.ok(Math.abs(lng - 0.012) < 1e-12);
  assert.ok(Math.abs(lat - 0.010) < 1e-12);
});
