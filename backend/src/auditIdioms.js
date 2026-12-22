#!/usr/bin/env node
/**
 * CLI: npm run audit-idioms
 * Validates SEED_IDIOMS_DATA (structure, duplicates, stage payloads,
 * separability metadata) and exits non-zero when errors are found.
 */
const { SEED_IDIOMS_DATA } = require('./seedIdioms');
const { auditIdiomEntries } = require('./services/idiomContentAudit');

const report = auditIdiomEntries(SEED_IDIOMS_DATA);

console.log('Whispering Grove content audit');
console.log('==============================');
console.log(`Total entries : ${report.stats.total}`);
console.log(`Idioms        : ${report.stats.idioms}`);
console.log(`Phrasal verbs : ${report.stats.phrasalVerbs}`);
console.log(`By level      : ${JSON.stringify(report.stats.byLevel)}`);
console.log(`By category   : ${JSON.stringify(report.stats.byCategory)}`);
console.log('');

if (report.warnings.length) {
  console.log(`Warnings (${report.warnings.length}):`);
  report.warnings.forEach((w) => console.log(`  ! ${w}`));
  console.log('');
}

if (report.errors.length) {
  console.log(`Errors (${report.errors.length}):`);
  report.errors.forEach((e) => console.log(`  x ${e}`));
  process.exitCode = 1;
} else {
  console.log('No errors found. Content is valid.');
}
