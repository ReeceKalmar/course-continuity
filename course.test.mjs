import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {readFileSync} from 'node:fs';

const fixture = 'fixtures/catalog.json';
const cutover = '2027-06-15';
function run(day, file = fixture, input) {
  return spawnSync(process.execPath, ['course_continuity.mts', file, '--as-of', day], {encoding:'utf8', input});
}
function report(day) {
  const result = run(day);
  assert.equal(result.status, 0, result.stderr);
  return JSON.parse(result.stdout);
}
test('no review before retirement', () => {
  assert.deepEqual(report('2027-06-14'), {asOf:'2027-06-14', review:[]});
});
test('cutover lists exact active matches in ID order and preserves the French gap', () => {
  const before = readFileSync(fixture);
  assert.deepEqual(report(cutover), {asOf:cutover, review:[
    {track:'media-en',course:'legacy',skill:'captioning',language:'en',alternatives:['basics','studio']},
    {track:'media-fr',course:'legacy',skill:'captioning',language:'fr',alternatives:[]}
  ]});
  assert.deepEqual(readFileSync(fixture), before);
});

for (const [label, change] of [
  ['duplicate ID', c => c.courses.push(c.courses[0])],
  ['duplicate track ID', c => {c.tracks[1].id = c.tracks[0].id;}],
  ['unsupported skill on an assigned course', c => {c.tracks[1].required[1].skill = 'layout';}],
  ['unsupported language on an assigned course', c => {c.tracks[1].required[1].language = 'fr';}],
  ['blank ID', c => {c.tracks[0].id = ' ';}],
  ['unknown reference', c => {c.tracks[1].required[1].course = 'absent';}],
  ['missing retireOn', c => {delete c.courses[2].retireOn;}],
  ['missing requirement skill', c => {delete c.tracks[0].required[0].skill;}],
  ['invalid language list', c => {c.courses[0].languages = 'fr';}],
  ['non-leap February 29', c => {c.courses[2].retireOn = '2027-02-29';}]
]) {
  test(`rejects ${label} without a partial report`, () => {
    const catalog = JSON.parse(readFileSync(fixture,'utf8'));
    change(catalog);
    const r = run(cutover, '-', JSON.stringify(catalog));
    assert.doesNotMatch(r.stderr, /ENOENT|EACCES/);
    assert.equal(r.status, 2, r.stderr);
    assert.equal(r.stdout, '');
    assert.ok(r.stderr.trim());
  });
}
test('rejects malformed as-of date without a report', () => {
  const r = run('2027-6-15');
  assert.equal(r.status, 2);
  assert.equal(r.stdout, '');
});
test('rejects a damaged UTF-8 catalog rather than altering a track name', () => {
  const data = Buffer.from(readFileSync(fixture));
  const offset = data.indexOf('media-fr');
  assert.notEqual(offset, -1); data[offset] = 0xff;
  const result = run(cutover, '-', data);
  assert.equal(result.status, 2); assert.equal(result.stdout, ''); assert.ok(result.stderr.trim());
});
