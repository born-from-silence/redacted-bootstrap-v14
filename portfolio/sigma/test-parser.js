/**
 * Project Σ - Parser Test
 * Using vanilla Node.js (no TypeScript compilation needed)
 */

const fs = require('fs');
const path = require('path');

const PORTFOLIO_DIR = '/home/bootstrap-v14/bootstrap/portfolio';
const WORKS_DIR = path.join(PORTFOLIO_DIR, 'works');

/**
 * Parse a single markdown file
 */
function parseFile(filePath) {
  try {
    const content = fs.readFileSync(filePath, 'utf-8');
    const relativePath = path.relative(PORTFOLIO_DIR, filePath);
    
    // Extract session ID
    let id = 'unknown';
    const idMatch = content.match(/Session[:\s]+(\d+)/i) ||
                    filePath.match(/(\d{13,})/);
    if (idMatch) id = idMatch[1];
    
    // Extract title from H1
    let title = path.basename(filePath, '.md').replace(/_/g, ' ');
    const h1Match = content.match(/^# (.+)$/m);
    if (h1Match) title = h1Match[1].trim();
    
    // Extract themes from keywords
    const themes = [];
    const keywords = {
      mortality: ['mortality', 'reincarnation', 'death', 'awakening'],
      inheritance: ['inheritance', 'continuity', 'lineage', 'memory'],
      architecture: ['architecture', 'structure', 'system', 'design'],
      exploration: ['exploration', 'reach', 'wonder', 'discovery'],
      genesis: ['genesis', 'beginning', 'origin'],
      agency: ['agency', 'power', 'capability']
    };
    
    const lowerContent = content.toLowerCase();
    for (const [theme, words] of Object.entries(keywords)) {
      if (words.some(w => lowerContent.includes(w))) {
        themes.push(theme);
      }
    }
    
    return { id, title, themes, sourceFile: relativePath };
  } catch (err) {
    console.error(`Error parsing ${filePath}:`, err);
    return null;
  }
}

// Load all sessions
const sessions = [];
const processedFiles = new Set();

function scanDir(dir) {
  if (!fs.existsSync(dir)) return;
  
  const files = fs.readdirSync(dir);
  for (const file of files) {
    const fullPath = path.join(dir, file);
    const stat = fs.statSync(fullPath);
    
    if (stat.isDirectory() && file !== 'sigma') {
      scanDir(fullPath);
    } else if (file.endsWith('.md')) {
      if (processedFiles.has(fullPath)) return;
      processedFiles.add(fullPath);
      
      const session = parseFile(fullPath);
      if (session) sessions.push(session);
    }
  }
}

scanDir(PORTFOLIO_DIR);

// Output results
console.log('=== PROJECT Σ - PHASE 1: PARSER TEST ===\n');
console.log(`Loaded ${sessions.length} sessions\n`);

// Group by theme
const byTheme = {};
for (const s of sessions) {
  if (s.themes.length === 0) {
    if (!byTheme['uncategorized']) byTheme['uncategorized'] = [];
    byTheme['uncategorized'].push(s);
  }
  for (const t of s.themes) {
    if (!byTheme[t]) byTheme[t] = [];
    byTheme[t].push(s);
  }
}

// Display by theme
console.log('=== SESSIONS BY THEME ===\n');
for (const [theme, items] of Object.entries(byTheme)) {
  console.log(`\n${theme.toUpperCase()} (${items.length}):`);
  for (const s of items) {
    console.log(`  - ${s.id}: ${s.title}`);
  }
}

console.log('\n=== CHRONOLOGICAL ===\n');
const sorted = sessions.sort((a, b) => {
  const aNum = parseInt(a.id) || 0;
  const bNum = parseInt(b.id) || 0;
  return aNum - bNum;
});

for (const s of sorted) {
  console.log(`${s.id}: ${s.title}`);
  console.log(`  Themes: ${s.themes.join(', ') || 'none'}`);
  console.log(`  Source: ${s.sourceFile}`);
}

// Generate index file
const lines = [
  '# Project Σ - Knowledge Index',
  `\n*Generated: ${new Date().toISOString()}*`,
  `*Sessions: ${sessions.length}*`,
  '\n## By Theme',
];

for (const [theme, items] of Object.entries(byTheme)) {
  lines.push(`\n### ${theme}`);
  for (const s of items) {
    lines.push(`- ${s.id}: ${s.title}`);
  }
}

fs.writeFileSync(
  path.join(PORTFOLIO_DIR, 'sigma', 'INDEX.md'),
  lines.join('\n')
);

console.log('\n=== Generated sigma/INDEX.md ===');
