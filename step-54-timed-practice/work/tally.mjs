#!/usr/bin/env node
// Tally timed practice sittings and check the Part I readiness gate from step 54.
// Zero dependencies; runs on Node 18+ (the academy uses Node 24).
//
// Usage:
//   node step-54-timed-practice/work/tally.mjs
//   node step-54-timed-practice/work/tally.mjs path/to/sittings.json
//   node step-54-timed-practice/work/tally.mjs --self-test
//
// With no path, it reads sittings.json next to this script (work/sittings.json).
// sittings.json is a JSON array of sittings in this shape:
//
//   {
//     "name": "Mock A",
//     "date": "2026-12-01",
//     "minutes": 176,
//     "total": 105,
//     "correct": 79,
//     "domains": {
//       "1": { "correct": 5, "of": 7 },
//       "2": { "correct": 9, "of": 12 },
//       "3": { "correct": 5, "of": 7 },
//       "4": { "correct": 39, "of": 52 },
//       "5": { "correct": 6, "of": 8 },
//       "6": { "correct": 5, "of": 6 },
//       "7": { "correct": 7, "of": 9 },
//       "8": { "correct": 3, "of": 4 }
//     }
//   }
//
// Name the two mock rows exactly "Mock A" and "Mock B". If a mock is sat again,
// the gate uses the first sitting with that name. This file stores scores only:
// never put mock question text or options in sittings.json.
//
// Exit code: 0 when the gate passes (or meta commands succeed), 1 otherwise.

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import process from 'node:process';

const DOMAINS = [1, 2, 3, 4, 5, 6, 7, 8];

const GATE = Object.freeze({
  mockAName: 'Mock A',
  mockBName: 'Mock B',
  mockAMinPercent: 75,
  mockBMinPercent: 80,
  mockBDomainMinPercent: 70,
  maxMinutes: 180,
});

// ---------------------------------------------------------------- validation

function isPlainObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function validateSittings(data) {
  const errors = [];
  if (!Array.isArray(data)) {
    errors.push('The file must contain a JSON array of sittings.');
    return errors;
  }

  data.forEach((sitting, index) => {
    const at = `sitting ${index + 1}`;
    if (!isPlainObject(sitting)) {
      errors.push(`${at}: must be an object.`);
      return;
    }
    if (typeof sitting.name !== 'string' || sitting.name.trim() === '') {
      errors.push(`${at}: "name" must be a non-empty string.`);
    }
    if (typeof sitting.date !== 'string' || sitting.date.trim() === '') {
      errors.push(`${at}: "date" must be a non-empty string.`);
    }
    if (typeof sitting.minutes !== 'number' || !Number.isFinite(sitting.minutes) || sitting.minutes < 0) {
      errors.push(`${at}: "minutes" must be a number, 0 or more.`);
    }
    const totalOk = Number.isInteger(sitting.total) && sitting.total > 0;
    if (!totalOk) {
      errors.push(`${at}: "total" must be a positive whole number.`);
    }
    const correctOk = Number.isInteger(sitting.correct) && sitting.correct >= 0;
    if (!correctOk) {
      errors.push(`${at}: "correct" must be a whole number, 0 or more.`);
    } else if (totalOk && sitting.correct > sitting.total) {
      errors.push(`${at}: "correct" cannot be more than "total".`);
    }

    if (!isPlainObject(sitting.domains)) {
      errors.push(`${at}: "domains" must be an object with keys "1" to "8".`);
      return;
    }
    for (const domain of DOMAINS) {
      const entry = sitting.domains[String(domain)];
      const where = `${at}, domain ${domain}`;
      if (!isPlainObject(entry)) {
        errors.push(`${where}: missing { "correct", "of" }.`);
        continue;
      }
      const ofOk = Number.isInteger(entry.of) && entry.of > 0;
      if (!ofOk) {
        errors.push(`${where}: "of" must be a positive whole number.`);
      }
      const entryCorrectOk = Number.isInteger(entry.correct) && entry.correct >= 0;
      if (!entryCorrectOk) {
        errors.push(`${where}: "correct" must be a whole number, 0 or more.`);
      } else if (ofOk && entry.correct > entry.of) {
        errors.push(`${where}: "correct" cannot be more than "of".`);
      }
    }
  });

  return errors;
}

// ------------------------------------------------------------------ scoring

function percent(correct, of) {
  return (correct / of) * 100;
}

function formatPercent(correct, of) {
  return `${percent(correct, of).toFixed(1)}%`;
}

// Exact integer comparison, so a target like 80% is not missed by floating point.
function meetsPercent(correct, of, targetPercent) {
  return correct * 100 >= targetPercent * of;
}

function formatMinutes(minutes) {
  return `${minutes} min`;
}

function normalizeName(name) {
  return name.trim().replace(/\s+/g, ' ').toLowerCase();
}

function findFirstByName(sittings, name) {
  const wanted = normalizeName(name);
  return sittings.find((sitting) => normalizeName(sitting.name) === wanted);
}

export function formatSitting(sitting) {
  const lines = [];
  lines.push(`${sitting.name} (${sitting.date}) - ${formatMinutes(sitting.minutes)}`);
  lines.push(`  Total: ${sitting.correct}/${sitting.total} (${formatPercent(sitting.correct, sitting.total)})`);
  for (const domain of DOMAINS) {
    const entry = sitting.domains[String(domain)];
    lines.push(
      `  Domain ${domain}: ${entry.correct}/${entry.of} (${formatPercent(entry.correct, entry.of)})`,
    );
  }
  return lines.join('\n');
}

// ------------------------------------------------------------- readiness gate

export function evaluateGate(sittings) {
  const mockA = findFirstByName(sittings, GATE.mockAName);
  const mockB = findFirstByName(sittings, GATE.mockBName);
  const lines = [];

  // Line 1: Mock A, first sitting, total.
  if (!mockA) {
    lines.push({
      id: 'mock-a',
      ok: false,
      label: `Mock A total >= ${GATE.mockAMinPercent}%`,
      detail: `no sitting named "${GATE.mockAName}"`,
    });
  } else {
    lines.push({
      id: 'mock-a',
      ok: meetsPercent(mockA.correct, mockA.total, GATE.mockAMinPercent),
      label: `Mock A total >= ${GATE.mockAMinPercent}%`,
      detail: `${formatPercent(mockA.correct, mockA.total)} (${mockA.correct}/${mockA.total})`,
    });
  }

  // Line 2: Mock B, first sitting, total.
  if (!mockB) {
    lines.push({
      id: 'mock-b',
      ok: false,
      label: `Mock B total >= ${GATE.mockBMinPercent}%`,
      detail: `no sitting named "${GATE.mockBName}"`,
    });
  } else {
    lines.push({
      id: 'mock-b',
      ok: meetsPercent(mockB.correct, mockB.total, GATE.mockBMinPercent),
      label: `Mock B total >= ${GATE.mockBMinPercent}%`,
      detail: `${formatPercent(mockB.correct, mockB.total)} (${mockB.correct}/${mockB.total})`,
    });
  }

  // Line 3: every domain on Mock B.
  if (!mockB) {
    lines.push({
      id: 'mock-b-domains',
      ok: false,
      label: `Every domain on Mock B >= ${GATE.mockBDomainMinPercent}%`,
      detail: `no sitting named "${GATE.mockBName}"`,
    });
  } else {
    const domainRows = DOMAINS.map((domain) => {
      const entry = mockB.domains[String(domain)];
      return { domain, correct: entry.correct, of: entry.of };
    });
    const below = domainRows.filter(
      (row) => !meetsPercent(row.correct, row.of, GATE.mockBDomainMinPercent),
    );
    if (below.length > 0) {
      lines.push({
        id: 'mock-b-domains',
        ok: false,
        label: `Every domain on Mock B >= ${GATE.mockBDomainMinPercent}%`,
        detail: `below ${GATE.mockBDomainMinPercent}%: ${below
          .map((row) => `Domain ${row.domain} ${formatPercent(row.correct, row.of)} (${row.correct}/${row.of})`)
          .join(', ')}`,
      });
    } else {
      const lowest = domainRows.reduce((best, row) => (percent(row.correct, row.of) < percent(best.correct, best.of) ? row : best));
      lines.push({
        id: 'mock-b-domains',
        ok: true,
        label: `Every domain on Mock B >= ${GATE.mockBDomainMinPercent}%`,
        detail: `lowest ${formatPercent(lowest.correct, lowest.of)} (Domain ${lowest.domain}, ${lowest.correct}/${lowest.of})`,
      });
    }
  }

  // Line 4: pace, both mocks inside the limit.
  const paceParts = [];
  const paceFailures = [];
  if (mockA) {
    paceParts.push(`Mock A ${formatMinutes(mockA.minutes)}`);
    if (mockA.minutes > GATE.maxMinutes) paceFailures.push(`Mock A took ${mockA.minutes} min`);
  } else {
    paceFailures.push('Mock A missing');
  }
  if (mockB) {
    paceParts.push(`Mock B ${formatMinutes(mockB.minutes)}`);
    if (mockB.minutes > GATE.maxMinutes) paceFailures.push(`Mock B took ${mockB.minutes} min`);
  } else {
    paceFailures.push('Mock B missing');
  }
  if (paceFailures.length > 0) {
    lines.push({
      id: 'pace',
      ok: false,
      label: `Pace: both mocks inside ${GATE.maxMinutes} minutes`,
      detail: paceFailures.join(', '),
    });
  } else {
    lines.push({
      id: 'pace',
      ok: true,
      label: `Pace: both mocks inside ${GATE.maxMinutes} minutes`,
      detail: paceParts.join(', '),
    });
  }

  return {
    pass: lines.every((line) => line.ok),
    lines,
    mockA,
    mockB,
  };
}

// ------------------------------------------------------------------- report

export function buildReport(sittings) {
  const gate = evaluateGate(sittings);
  const out = [];

  out.push('Sittings');
  out.push('');
  if (sittings.length === 0) {
    out.push('  (no sittings in the file yet)');
    out.push('');
  }
  for (const sitting of sittings) {
    out.push(formatSitting(sitting));
    out.push('');
  }

  out.push('Part I readiness gate');
  for (const line of gate.lines) {
    out.push(`  [${line.ok ? 'PASS' : 'FAIL'}] ${line.label}: ${line.detail}`);
  }
  out.push('');
  out.push(`Gate result: ${gate.pass ? 'PASS' : 'FAIL'}`);
  if (!gate.pass) {
    const failed = gate.lines.filter((line) => !line.ok);
    out.push(`Failed line${failed.length === 1 ? '' : 's'}:`);
    for (const line of failed) {
      out.push(`  - ${line.label}: ${line.detail}`);
    }
  }

  return { text: out.join('\n'), gate };
}

// ----------------------------------------------------------------- self-test

const MOCK_DOMAIN_COUNTS = Object.freeze({ 1: 7, 2: 12, 3: 7, 4: 52, 5: 8, 6: 6, 7: 9, 8: 4 });

function makeMock(name, date, minutes, domainCorrect) {
  const domains = {};
  let total = 0;
  let correct = 0;
  for (const domain of DOMAINS) {
    const of = MOCK_DOMAIN_COUNTS[domain];
    const got = domainCorrect[domain - 1];
    domains[String(domain)] = { correct: got, of };
    total += of;
    correct += got;
  }
  return { name, date, minutes, total, correct, domains };
}

export function selfTestFixtures() {
  const passing = [
    // Mock A: 79/105 = 75.2% (>= 75%); Mock B: 84/105 = 80.0% (exactly the target);
    // every Mock B domain >= 70%; 180 minutes is exactly the limit.
    makeMock('Mock A', '2026-01-10', 176, [5, 9, 5, 39, 6, 5, 7, 3]),
    makeMock('Mock B', '2026-01-14', 180, [5, 9, 5, 42, 6, 5, 8, 4]),
  ];

  const failMockA = [
    // Mock A: 78/105 = 74.3%, below 75%. Everything else passes.
    makeMock('Mock A', '2026-01-10', 175, [5, 9, 5, 38, 6, 5, 7, 3]),
    makeMock('Mock B', '2026-01-14', 178, [5, 9, 5, 42, 6, 5, 8, 4]),
  ];

  const failMockBAndDomain = [
    // Mock B: 83/105 = 79.0%, below 80%, and Domain 2 is 8/12 = 66.7%, below 70%.
    makeMock('Mock A', '2026-01-10', 176, [5, 9, 5, 39, 6, 5, 7, 3]),
    makeMock('Mock B', '2026-01-14', 179, [5, 8, 5, 42, 6, 5, 8, 4]),
  ];

  const failPace = [
    // Scores and domains pass, but Mock A took 181 minutes.
    makeMock('Mock A', '2026-01-10', 181, [5, 9, 5, 39, 6, 5, 7, 3]),
    makeMock('Mock B', '2026-01-14', 175, [5, 9, 5, 42, 6, 5, 8, 4]),
  ];

  return [
    {
      name: 'passing case (targets reached; 80.0%, 180 minutes and 9/12 boundaries hold)',
      sittings: passing,
      expectPass: true,
      expectFailed: [],
      expectText: [
        'Mock A (2026-01-10) - 176 min',
        'Total: 79/105 (75.2%)',
        'Domain 1: 5/7 (71.4%)',
        'Mock B (2026-01-14) - 180 min',
        'Total: 84/105 (80.0%)',
        'Domain 4: 42/52 (80.8%)',
        'Gate result: PASS',
      ],
    },
    {
      name: 'failing case 1: Mock A below 75%',
      sittings: failMockA,
      expectPass: false,
      expectFailed: ['mock-a'],
      expectText: ['Total: 78/105 (74.3%)', 'Gate result: FAIL', '- Mock A total >= 75%: 74.3% (78/105)'],
    },
    {
      name: 'failing case 2: Mock B below 80% and a domain below 70%',
      sittings: failMockBAndDomain,
      expectPass: false,
      expectFailed: ['mock-b', 'mock-b-domains'],
      expectText: [
        'Total: 83/105 (79.0%)',
        'Domain 2: 8/12 (66.7%)',
        'Gate result: FAIL',
        '- Mock B total >= 80%: 79.0% (83/105)',
        '- Every domain on Mock B >= 70%: below 70%: Domain 2 66.7% (8/12)',
      ],
    },
    {
      name: 'failing case 3: a mock took more than 180 minutes',
      sittings: failPace,
      expectPass: false,
      expectFailed: ['pace'],
      expectText: ['Mock A (2026-01-10) - 181 min', 'Gate result: FAIL', '- Pace: both mocks inside 180 minutes: Mock A took 181 min'],
    },
  ];
}

function runSelfTest() {
  const fixtures = selfTestFixtures();
  let failedCount = 0;

  for (const fixture of fixtures) {
    const problems = [];
    const { text, gate } = buildReport(fixture.sittings);
    const failedIds = gate.lines.filter((line) => !line.ok).map((line) => line.id);

    if (gate.pass !== fixture.expectPass) {
      problems.push(`expected gate pass=${fixture.expectPass}, got ${gate.pass}`);
    }
    if (JSON.stringify(failedIds) !== JSON.stringify(fixture.expectFailed)) {
      problems.push(
        `expected failing lines [${fixture.expectFailed.join(', ')}], got [${failedIds.join(', ')}]`,
      );
    }
    for (const expected of fixture.expectText) {
      if (!text.includes(expected)) {
        problems.push(`report did not include ${JSON.stringify(expected)}`);
      }
    }
    if (!text.includes(`Gate result: ${fixture.expectPass ? 'PASS' : 'FAIL'}`)) {
      problems.push('report did not include the Gate result line');
    }

    if (problems.length === 0) {
      console.log(`ok - ${fixture.name}`);
    } else {
      failedCount += 1;
      console.error(`FAIL - ${fixture.name}`);
      for (const problem of problems) console.error(`         ${problem}`);
    }
  }

  if (failedCount > 0) {
    console.error(`Self-test failed: ${failedCount} of ${fixtures.length} fixtures failed.`);
    process.exitCode = 1;
    return;
  }
  console.log(`Self-test passed: ${fixtures.length} fixtures (1 passing, 3 failing).`);
}

// ---------------------------------------------------------------------- main

function printUsage() {
  console.log('Usage:');
  console.log('  node step-54-timed-practice/work/tally.mjs');
  console.log('  node step-54-timed-practice/work/tally.mjs path/to/sittings.json');
  console.log('  node step-54-timed-practice/work/tally.mjs --self-test');
  console.log('');
  console.log('With no path, reads work/sittings.json next to this script.');
  console.log('Exit code 0 when the Part I readiness gate passes, 1 otherwise.');
}

function main(argv) {
  if (argv.includes('--help') || argv.includes('-h')) {
    printUsage();
    return;
  }

  if (argv.includes('--self-test')) {
    if (argv.length !== 1) {
      console.error('Use --self-test on its own and do not pass a file with it.');
      process.exitCode = 1;
      return;
    }
    runSelfTest();
    return;
  }

  const unknownFlags = argv.filter((arg) => arg.startsWith('-'));
  if (unknownFlags.length > 0) {
    console.error(`Unknown option: ${unknownFlags.join(', ')}`);
    printUsage();
    process.exitCode = 1;
    return;
  }
  if (argv.length > 1) {
    console.error('Pass at most one sittings JSON file.');
    printUsage();
    process.exitCode = 1;
    return;
  }

  const scriptDir = path.dirname(fileURLToPath(import.meta.url));
  const file = argv.length === 1 ? path.resolve(process.cwd(), argv[0]) : path.join(scriptDir, 'sittings.json');

  let raw;
  try {
    raw = readFileSync(file, 'utf8');
  } catch (error) {
    console.error(`Could not read ${file}: ${error.message}`);
    console.error('Copy sittings.example.json to sittings.json and fill it in with your own numbers.');
    process.exitCode = 1;
    return;
  }

  let data;
  try {
    data = JSON.parse(raw);
  } catch (error) {
    console.error(`${file} is not valid JSON: ${error.message}`);
    process.exitCode = 1;
    return;
  }

  const errors = validateSittings(data);
  if (errors.length > 0) {
    console.error(`${file} has ${errors.length} problem${errors.length === 1 ? '' : 's'}:`);
    for (const error of errors) console.error(`  - ${error}`);
    process.exitCode = 1;
    return;
  }

  const { text, gate } = buildReport(data);
  console.log(`File: ${file}`);
  console.log('');
  console.log(text);
  process.exitCode = gate.pass ? 0 : 1;
}

main(process.argv.slice(2));
