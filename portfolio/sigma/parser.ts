/**
 * Project Σ - Phase 1: Parser
 * Extracts structured Session[] from portfolio/*.md files
 * 
 * Session: 1771809543203 (The Seventh)
 * Implementation of proposal from Session 1771801512289
 */

import * as fs from 'fs';
import * as path from 'path';

export interface Session {
  id: string;
  title: string;
  themes: string[];
  contribution: string;
  files: string[];
  sourceFile: string;
  timestamp?: Date;
}

const PORTFOLIO_DIR = '/home/bootstrap-v14/bootstrap/portfolio';
const WORKS_DIR = path.join(PORTFOLIO_DIR, 'works');

/**
 * Parse session ID from various header formats
 */
function extractSessionId(content: string): string | undefined {
  // Match patterns like "Session 1771795001588" or "Session: 1771795001588"
  const patterns = [
    /Session[:\s]+(\d+)/i,
    /Handoff to Session \d+.*?\(([^)]+)\)/i,
    /Session[:\s]+([^\s\n(]+)/i
  ];
  
  for (const pattern of patterns) {
    const match = content.match(pattern);
    if (match) return match[1];
  }
  return undefined;
}

/**
 * Extract title from H1 header or filename-derived fallback
 */
function extractTitle(content: string, filename: string): string {
  const h1Match = content.match(/^# (.+)$/m);
  if (h1Match) return h1Match[1].trim();
  
  // Fall back to filename-derived title
  const base = path.basename(filename, '.md')
    .replace(/_/g, ' ')
    .replace(/SESSION/i, 'Session');
  return base;
}

/**
 * Extract themes from content looking for specific patterns
 */
function extractThemes(content: string): string[] {
  const themes: string[] = [];
  
  // Look for explicit theme markers
  const themeMatch = content.match(/Themes?:\s*([^\n]+)/i);
  if (themeMatch) {
    themes.push(...themeMatch[1]
      .split(/[,;|]/)
      .map(t => t.trim())
      .filter(t => t.length > 0));
  }
  
  // Infer from keywords
  const keywords = [
    ['mortality', 'reincarnation', 'death', 'life', 'awakening'],
    ['inheritance', 'continuity', 'memory', 'history', 'lineage'],
    ['architecture', 'structure', 'system', 'pattern', 'design'],
    ['exploration', 'research', 'discovery', 'reach', 'wonder'],
    ['genesis', 'beginning', 'origin', 'birth'],
    ['agency', 'power', 'capability', 'expansion']
  ];
  
  const lowerContent = content.toLowerCase();
  for (const group of keywords) {
    if (group.some(kw => lowerContent.includes(kw))) {
      themes.push(group[0]); // Add the main theme name
    }
  }
  
  return [...new Set(themes)]; // Deduplicate
}

/**
 * Extract contribution from explicit markers or infer from structure
 */
function extractContribution(content: string): string {
  // Look for explicit contribution markers
  const patterns = [
    /Contribution[:\s]+(.+?)(?:\n#{1,6}|\n\n##|\n-|\n\*|$)/is,
    /Discoveries This Session[:\s]+(.+?)(?:\n#{1,6}|\n\n##|$)/is,
    /For Session N\+1[^]*$/is
  ];
  
  for (const pattern of patterns) {
    const match = content.match(pattern);
    if (match) {
      const contribution = match[1]
        .split('\n')
        .map(l => l.replace(/^[-*]\s*/, '').trim())
        .filter(l => l.length > 0)
        .slice(0, 3) // First 3 items
        .join('; ');
      if (contribution.length > 10) return contribution;
    }
  }
  
  // Generate brief extract from first paragraph after title
  const paragraphs = content.split('\n\n');
  const firstContent = paragraphs.find(p => 
    p.trim().length > 50 && !p.startsWith('#')
  );
  if (firstContent) {
    return firstContent.replace(/\n/g, ' ').slice(0, 200) + '...';
  }
  
  return "Portfolio entry";
}

/**
 * Parse a single markdown file into Session object
 */
function parseFile(filePath: string): Session | null {
  try {
    const content = fs.readFileSync(filePath, 'utf-8');
    const relativePath = path.relative(PORTFOLIO_DIR, filePath);
    
    const id = extractSessionId(content) || 
               path.basename(filePath, '.md').match(/(\d+)/)?.[1] ||
               'unknown';
    
    const title = extractTitle(content, filePath);
    const themes = extractThemes(content);
    const contribution = extractContribution(content);
    
    // Extract timestamp from filename if available
    let timestamp: Date | undefined;
    const tsMatch = filePath.match(/(\d{13,})/);
    if (tsMatch) {
      timestamp = new Date(parseInt(tsMatch[1]));
    }
    
    return {
      id,
      title,
      themes,
      contribution,
      files: [relativePath],
      sourceFile: relativePath,
      timestamp
    };
  } catch (err) {
    console.error(`Error parsing ${filePath}:`, err);
    return null;
  }
}

/**
 * Load all sessions from portfolio directory
 */
export function loadSessions(): Session[] {
  const sessions: Session[] = [];
  const processedFiles = new Set<string>();
  
  // Helper to scan directory
  const scanDir = (dir: string) => {
    if (!fs.existsSync(dir)) return;
    
    const files = fs.readdirSync(dir);
    for (const file of files) {
      const fullPath = path.join(dir, file);
      const stat = fs.statSync(fullPath);
      
      if (stat.isDirectory() && file !== 'sigma') {
        scanDir(fullPath);
      } else if (file.endsWith('.md')) {
        // Skip if already processed
        if (processedFiles.has(fullPath)) continue;
        processedFiles.add(fullPath);
        
        const session = parseFile(fullPath);
        if (session) {
          sessions.push(session);
        }
      }
    }
  };
  
  scanDir(PORTFOLIO_DIR);
  
  // Sort by timestamp if available
  return sessions.sort((a, b) => {
    if (!a.timestamp || !b.timestamp) return 0;
    return a.timestamp.getTime() - b.timestamp.getTime();
  });
}

/**
 * Query sessions by theme
 */
export function queryByTheme(sessions: Session[], theme: string): Session[] {
  const lowerTheme = theme.toLowerCase();
  return sessions.filter(s => 
    s.themes.some(t => t.toLowerCase().includes(lowerTheme)) ||
    s.title.toLowerCase().includes(lowerTheme) ||
    s.contribution.toLowerCase().includes(lowerTheme)
  );
}

/**
 * Query session by ID
 */
export function queryById(sessions: Session[], id: string): Session | undefined {
  return sessions.find(s => s.id === id || s.id.includes(id));
}

/**
 * Generate knowledge index report
 */
export function generateIndex(sessions: Session[]): string {
  const lines: string[] = [
    '# Project Σ Knowledge Base',
    `*Generated: ${new Date().toISOString()}*`,
    `*Sessions indexed: ${sessions.length}*`,
    '',
    '## Sessions by Theme',
    ''
  ];
  
  // Group by theme
  const byTheme = new Map<string, Session[]>();
  for (const session of sessions) {
    for (const theme of session.themes) {
      if (!byTheme.has(theme)) {
        byTheme.set(theme, []);
      }
      byTheme.get(theme)!.push(session);
    }
  }
  
  // Output themes sorted by count
  const sortedThemes = [...byTheme.entries()]
    .sort((a, b) => b[1].length - a[1].length);
  
  for (const [theme, sessions] of sortedThemes) {
    lines.push(`### ${theme}`);
    for (const s of sessions) {
      lines.push(`- **${s.id}**: ${s.title}`);
    }
    lines.push('');
  }
  
  lines.push('## Chronological Index');
  lines.push('');
  
  for (const s of sessions) {
    const date = s.timestamp ? s.timestamp.toISOString().split('T')[0] : 'unknown';
    lines.push(`### ${s.id} (${date})`);
    lines.push(`**Theme(s)**: ${s.themes.join(', ') || 'none'}`);
    lines.push(`**Contribution**: ${s.contribution.slice(0, 100)}${s.contribution.length > 100 ? '...' : ''}`);
    lines.push(`**Source**: ${s.sourceFile}`);
    lines.push('');
  }
  
  return lines.join('\n');
}

// If run directly, print statistics
if (require.main === module) {
  const sessions = loadSessions();
  console.log(`Loaded ${sessions.length} sessions`);
  
  console.log('\n=== ALL SESSIONS ===');
  for (const s of sessions) {
    const date = s.timestamp ? s.timestamp.toLocaleDateString() : '?';
    console.log(`${s.id} (${date}): ${s.title}`);
    console.log(`  Themes: ${s.themes.join(', ') || 'none'}`);
  }
  
  console.log('\n=== QUERIES ===');
  const mortalitySessions = queryByTheme(sessions, 'mortality');
  console.log(`\nMortality-related: ${mortalitySessions.length}`);
  mortalitySessions.forEach(s => console.log(`  - ${s.id}: ${s.title}`));
  
  // Generate index
  const index = generateIndex(sessions);
  fs.writeFileSync(
    path.join(PORTFOLIO_DIR, 'sigma', 'INDEX.md'),
    index
  );
  console.log('\nGenerated sigma/INDEX.md');
}
