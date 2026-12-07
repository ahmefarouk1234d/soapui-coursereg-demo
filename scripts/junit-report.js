#!/usr/bin/env node
// Turns the JUnit XML files written by SoapUI's testrunner (-j) into one
// readable HTML page: reports/index.html. No dependencies.
// Usage: node scripts/junit-report.js [reportsFolder]

const fs = require('fs');
const path = require('path');

const dir = path.resolve(process.argv[2] || path.join(__dirname, '..', 'reports'));
const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => /^TEST-.*\.xml$/.test(f)).sort() : [];
if (!files.length) {
  console.error(`No TEST-*.xml files in ${dir}. Run the tests first (run-tests.sh / run-tests.bat).`);
  process.exit(1);
}

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const attr = (tag, name) => (tag.match(new RegExp(`${name}="([^"]*)"`)) || [])[1] || '';
const clean = (s) => s.replace(/<!\[CDATA\[|\]\]>/g, '').replace(/<\/h3>/g, '\n').replace(/<hr\/>/g, '\n').replace(/<[^>]+>/g, '').trim();

const suites = files.map((file) => {
  const xml = fs.readFileSync(path.join(dir, file), 'utf8');
  const suiteTag = xml.match(/<testsuite [^>]*>/)[0];
  const cases = [];
  // Attribute values are read between quotes: SoapUI writes test names such as
  // "R1 - Prerequisite not met -> 422" with a raw ">" inside them.
  const re = /<testcase((?:\s+[\w.-]+="[^"]*")*)\s*(\/>|>([\s\S]*?)<\/testcase>)/g;
  let m;
  while ((m = re.exec(xml))) {
    const body = m[3] || '';
    const fail = body.match(/<(failure|error)[^>]*>([\s\S]*?)<\/\1>/);
    cases.push({ name: attr(m[1], 'name'), time: Number(attr(m[1], 'time')), failure: fail ? clean(fail[2]) : null });
  }
  return { name: attr(suiteTag, 'name').replace(/^[^.]*\./, ''), cases };
});

const all = suites.flatMap((s) => s.cases);
const failed = all.filter((c) => c.failure).length;
const passed = all.length - failed;

const rows = suites.map((s) => {
  const caseRows = s.cases.map((c) => `
    <tr class="${c.failure ? 'fail' : 'pass'}">
      <td><span class="badge">${c.failure ? 'FAILED' : 'PASSED'}</span></td>
      <td>${esc(c.name)}${c.failure ? `<pre>${esc(c.failure)}</pre>` : ''}</td>
      <td class="num">${(c.time * 1000).toFixed(0)} ms</td>
    </tr>`).join('');
  return `<tr class="suite"><th colspan="3">${esc(s.name)}</th></tr>${caseRows}`;
}).join('');

const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>SoapUI test report - CourseReg</title>
<style>
  body { font: 15px/1.5 system-ui, -apple-system, Segoe UI, sans-serif; margin: 32px; color: #1f2328; }
  h1 { font-size: 22px; margin: 0 0 4px; }
  .meta { color: #59636e; margin-bottom: 20px; }
  .cards { display: flex; gap: 12px; margin-bottom: 24px; }
  .card { border: 1px solid #d1d9e0; border-radius: 8px; padding: 12px 18px; min-width: 120px; }
  .card b { display: block; font-size: 26px; }
  .card.ok b { color: #1a7f37; } .card.bad b { color: #cf222e; }
  table { border-collapse: collapse; width: 100%; max-width: 1100px; }
  td, th { padding: 8px 10px; border-bottom: 1px solid #e6eaef; text-align: left; vertical-align: top; }
  tr.suite th { background: #f6f8fa; font-size: 14px; }
  .badge { font-size: 12px; font-weight: 600; padding: 2px 8px; border-radius: 10px; }
  tr.pass .badge { background: #dafbe1; color: #1a7f37; }
  tr.fail .badge { background: #ffebe9; color: #cf222e; }
  pre { white-space: pre-wrap; background: #fff8f7; border-left: 3px solid #cf222e; padding: 8px 10px; margin: 8px 0 0; font-size: 13px; }
  .num { text-align: right; white-space: nowrap; color: #59636e; }
</style></head><body>
<h1>SoapUI test report: CourseReg API</h1>
<div class="meta">Generated ${new Date().toLocaleString()} from ${files.length} JUnit files in ${esc(dir)}</div>
<div class="cards">
  <div class="card"><b>${all.length}</b>test cases</div>
  <div class="card ok"><b>${passed}</b>passed</div>
  <div class="card bad"><b>${failed}</b>failed</div>
</div>
<table>${rows}</table>
</body></html>`;

const out = path.join(dir, 'index.html');
fs.writeFileSync(out, html);
console.log(`${all.length} test cases: ${passed} passed, ${failed} failed`);
console.log(`HTML report: ${out}`);
