'use strict';

const fs = require('fs');
const { buildRepertoire } = require('./lib/repertoire');
const { generateHtml } = require('./lib/html');

function parseArgs(argv) {
  const args = { config: 'config.json', output: null, outputExplicit: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--config') args.config = argv[++i];
    else if (a === '--output') { args.output = argv[++i]; args.outputExplicit = true; }
    else if (a === '--depth') args.depth = parseInt(argv[++i], 10);
    else if (a === '--theory') args.theory = parseInt(argv[++i], 10);
    else if (a === '--minGames') args.minGames = parseInt(argv[++i], 10);
    else if (a === '--help' || a === '-h') {
      printHelp();
      process.exit(0);
    }
  }
  return args;
}

function defaultOutputName(config) {
  const safe = (s) => String(s == null ? '' : s)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');

  const parts = [
    'repertoire',
    safe(config.username),
    safe(config.side),
    safe(config.filterOpening),
    `depth${config.depth}`,
    `theory${config.theory}`
  ].filter(Boolean);

  return parts.join('-') + '.html';
}

function printHelp() {
  console.log(`
Usage: node index.js --config <file> [--output <file>] [--depth N] [--theory N]

  --config   Path to config JSON (default: config.json)
  --output   Output HTML file (default: auto-generated from config)
  --depth    Max number of games to fetch (overrides config)
  --theory   Theory depth in plies (overrides config)
  --minGames Minimum games per line to include in the table (overrides config)
`);
}

async function main() {
  const args = parseArgs(process.argv.slice(2));

  if (!fs.existsSync(args.config)) {
    console.error(`Config file not found: ${args.config}`);
    console.error('Copy config.example.json to config.json and edit it.');
    process.exit(1);
  }

  const config = JSON.parse(fs.readFileSync(args.config, 'utf8'));
  if (args.depth) config.depth = args.depth;
  if (args.theory) config.theory = args.theory;
  if (args.minGames) config.minGames = args.minGames;

  if (!args.outputExplicit) {
    args.output = defaultOutputName(config);
  }

  const result = await buildRepertoire(config);
  const html = generateHtml(result);
  fs.writeFileSync(args.output, html, 'utf8');

  console.log(`\nWrote ${args.output}`);
  console.log(`Scanned: ${result.scanned} | Matched: ${result.matched} | Tree nodes: ${result.root.count}`);
}

main().catch((err) => {
  console.error('Error:', err.message);
  process.exit(1);
});
