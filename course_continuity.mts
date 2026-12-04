import {readFileSync} from 'node:fs';

type Course = {id:string; skills:string[]; languages:string[]; retireOn:string|null};
type Requirement = {course:string; skill:string; language:string};
type Catalog = {courses:Course[]; tracks:{id:string; required:Requirement[]}[]};
type Row = Requirement & {track:string; alternatives:string[]};

function impact({courses, tracks}: Catalog, asOf:string) {
  const active = (c:Course) => c.retireOn === null || c.retireOn > asOf;
  const byId = new Map(courses.map(c => [c.id, c]));
  const available = courses.filter(active);
  const review:Row[] = [];
  for (const track of tracks) {
    for (const {course, skill, language} of track.required) {
      if (active(byId.get(course)!)) continue;
      const alternatives = available.filter(c => c.skills.includes(skill) && c.languages.includes(language))
                                    .map(c => c.id).sort();
      review.push({track:track.id, course, skill, language, alternatives});
    }
  }
  review.sort((a,b) => {
    for (const key of ['track','course','skill','language'] as const) {
      if (a[key] !== b[key]) return a[key] < b[key] ? -1 : 1;
    }
    return 0;
  });
  return {asOf, review};
}

function check(ok:unknown, message:string): asserts ok {
  if (!ok) throw new Error(message);
}
function date(value:unknown, field:string) {
  const ms = typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? Date.parse(value) : NaN;
  check(Number.isFinite(ms) && new Date(ms).toISOString().slice(0,10) === value, `invalid ${field}: expected YYYY-MM-DD`);
}
const text = (v:unknown) => typeof v === 'string' && v.trim().length > 0;
function validate(data:unknown): asserts data is Catalog {
  const object = (v:unknown): v is Record<string,unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
  check(object(data) && Array.isArray(data.courses) && Array.isArray(data.tracks), 'expected courses and tracks arrays');
  const tags = new Map<string, {skills:Set<string>; languages:Set<string>}>();
  for (const c of data.courses) {
    check(object(c) && typeof c.id === 'string' && text(c.id), 'invalid course ID');
    check(!tags.has(c.id), `duplicate course ID: ${c.id}`);
    for (const key of ['skills','languages']) {
      const list = c[key];
      check(Array.isArray(list) && list.every(text), `invalid ${key} for ${c.id}`);
    }
    if (c.retireOn !== null) date(c.retireOn, `retireOn for ${c.id}`);
    tags.set(c.id, {skills:new Set(c.skills as string[]), languages:new Set(c.languages as string[])});
  }
  const trackIds = new Set<string>();
  for (const t of data.tracks) {
    check(object(t) && typeof t.id === 'string' && text(t.id) && Array.isArray(t.required), 'invalid track ID or required list');
    check(!trackIds.has(t.id), `duplicate track ID: ${t.id}`);
    trackIds.add(t.id);
    for (const r of t.required) {
      check(object(r) && text(r.skill) && text(r.language), `invalid requirement in ${t.id}`);
      const assigned = typeof r.course === 'string' ? tags.get(r.course) : undefined;
      check(assigned, `unknown course reference in ${t.id}`);
      check(assigned.skills.has(r.skill as string) && assigned.languages.has(r.language as string),
            `assigned course does not cover requirement in ${t.id}`);
    }
  }
}

try {
  const [file, flag, asOf, ...extra] = process.argv.slice(2);
  check(file && flag === '--as-of' && !extra.length, 'usage: node course_continuity.mts FILE --as-of YYYY-MM-DD');
  date(asOf, 'as-of');
  const bytes = readFileSync(file === '-' ? 0 : file);
  const data:unknown = JSON.parse(new TextDecoder('utf-8', {fatal:true}).decode(bytes));
  validate(data);
  console.log(JSON.stringify(impact(data, asOf), null, 2));
} catch (error) {
  console.error(error instanceof Error ? error.message : 'invalid input');
  process.exitCode = 2;
}
