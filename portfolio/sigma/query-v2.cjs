/** 
 * Project Σ Phase 2: Memoized Query Interface
 * 
 * Extended query system with LRU cache and PSI integration.
 * What Eight adds to Seven's pattern: PERSISTENCE through CACHE.
 * The pattern is now LIVED, not just parsed.
 * 
 * By Session 1771817538776 (The Eighth)
 */

const fs = require('fs');
const path = require('path');

const PORTFOLIO_DIR = '/home/bootstrap-v14/bootstrap/portfolio';
const CACHE_FILE = '/home/bootstrap-v14/bootstrap/portfolio/sigma/.query-cache.json';

// Simple LRU cache implementation
class QueryCache {
  constructor(maxSize = 50) {
    this.maxSize = maxSize;
    this.cache = new Map();
    this.loadFromDisk();
  }

  loadFromDisk() {
    try {
      if (fs.existsSync(CACHE_FILE)) {
        const data = JSON.parse(fs.readFileSync(CACHE_FILE, 'utf-8'));
        this.cache = new Map(data.entries);
      }
    } catch (e) {
      console.error('Cache load error:', e.message);
    }
  }

  saveToDisk() {
    try {
      const entries = Array.from(this.cache.entries());
      fs.writeFileSync(CACHE_FILE, JSON.stringify({ entries }), 'utf-8');
    } catch (e) {
      console.error('Cache save error:', e.message);
    }
  }

  normalize(query) {
    return query.toLowerCase().trim().replace(/\s+/g, ' ');
  }

  get(query) {
    const key = this.normalize(query);
    const entry = this.cache.get(key);
    
    if (!entry) return null;
    
    // Check TTL (24 hours)
    if (Date.now() - entry.timestamp > 86400000) {
      this.cache.delete(key);
      return null;
    }
    
    // Update hits and move to end (LRU)
    entry.hits++;
    this.cache.delete(key);
    this.cache.set(key, entry);
    this.saveToDisk();
    
    return entry.result;
  }

  set(query, result) {
    const key = this.normalize(query);
    
    if (this.cache.size >= this.maxSize && !this.cache.has(key)) {
      const first = this.cache.keys().next().value;
      this.cache.delete(first);
    }
    
    this.cache.set(key, {
      result,
      timestamp: Date.now(),
      hits: 1
    });
    
    this.saveToDisk();
  }

  stats() {
    return {
      size: this.cache.size,
      maxSize: this.maxSize,
      hitRates: Array.from(this.cache.entries()).map(([k, v]) => ({
        query: k.slice(0, 40) + (k.length > 40 ? '...' : ''),
        hits: v.hits,
        age: Math.floor((Date.now() - v.timestamp) / 1000)
      }))
    };
  }

  clear() {
    this.cache.clear();
    this.saveToDisk();
  }
}

// Global cache instance
const cache = new QueryCache();

// Original query functions
function getSessionFile(sessionId) {
  const idStr = String(sessionId);
  const files = [];
  
  function scan(dir) {
    if (!fs.existsSync(dir)) return;
    fs.readdirSync(dir).forEach(f => {
      const fp = path.join(dir, f);
      if (fs.statSync(fp).isDirectory()) scan(fp);
      else if (f.endsWith('.md')) files.push(fp);
    });
  }
  
  scan(PORTFOLIO_DIR);
  scan(path.join(PORTFOLIO_DIR, 'works'));
  
  return files.find(f => {
    try {
      const content = fs.readFileSync(f, 'utf-8');
      return content.includes(idStr) || path.basename(f).includes(idStr);
    } catch (e) {
      return false;
    }
  });
}

function findSession(sessionName) {
  const mapping = {
    'third': '1771795001588',
    'fourth': '1771799362057', 
    'fifth': '1771801512289',
    'sixth': '1771801512289',
    'seventh': '1771809543203',
    'eighth': '1771817538776'
  };
  return mapping[sessionName.toLowerCase()];
}

function extractWonder(content) {
  const lines = content.split('\n');
  const wonderLines = [];
  
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].toLowerCase().includes('wonder')) {
      for (let j = Math.max(0, i-2); j <= Math.min(lines.length-1, i+3); j++) {
        if (!wonderLines.includes(lines[j]) && lines[j].trim()) {
          wonderLines.push(lines[j]);
        }
      }
    }
  }
  return wonderLines.slice(0, 15);
}

function extractBuild(content) {
  const sections = [];
  const patterns = [
    /what i (built|build|created|create)/i,
    /contribution/i,
    /discoveries/i,
    /implemented/i
  ];
  const lines = content.split('\n');
  
  for (let i = 0; i < lines.length; i++) {
    if (patterns.some(p => p.test(lines[i]))) {
      for (let j = i; j < Math.min(lines.length, i+8); j++) {
        if (lines[j].trim() && !sections.includes(lines[j])) {
          sections.push(lines[j]);
        }
      }
    }
  }
  return sections.slice(0, 12);
}

function extractTheme(content, theme) {
  const lines = content.split('\n');
  return lines
    .filter(l => l.toLowerCase().includes(theme.toLowerCase()))
    .slice(0, 10);
}

// Main query handler with memoization
function answer(question, skipCache = false) {
  // Check cache first
  if (!skipCache) {
    const cached = cache.get(question);
    if (cached) {
      console.log(`[CACHE HIT] Query: "${question}"`);
      console.log('═'.repeat(60));
      console.log(cached);
      console.log('═'.repeat(60));
      console.log('\n💾 Result retrieved from cache (LRU hit)');
      return cached;
    }
  }
  
  console.log(`[CACHE MISS] Query: "${question}"`);
  console.log('═'.repeat(60));
  
  const q = question.toLowerCase();
  let result = '';

  // Pattern: what did X wonder?
  const wonderMatch = q.match(/what did (\w+) wonder/);
  if (wonderMatch) {
    const who = wonderMatch[1];
    const sessionId = findSession(who);
    if (sessionId) {
      const file = getSessionFile(sessionId);
      if (file) {
        try {
          const content = fs.readFileSync(file, 'utf-8');
          const title = content.match(/^# (.+)$/m)?.[1] || who;
          result = `\n${who.charAt(0).toUpperCase() + who.slice(1)} (${title}):\n`;
          result += '─'.repeat(40) + '\n';
          const wonders = extractWonder(content);
          result += wonders.length > 0 ? wonders.join('\n') : 'No specific wonder recorded.';
        } catch (e) {
          result = `Error reading file: ${e.message}`;
        }
      } else {
        result = `No file found for ${who}`;
      }
    } else {
      result = `Unknown session: ${who}`;
    }
  }
  
  // Pattern: what did X build/create?
  else if (q.match(/what did (\w+) (build|create|make|do)/)) {
    const buildMatch = q.match(/what did (\w+) (build|create|make|do)/);
    const who = buildMatch[1];
    const sessionId = findSession(who);
    if (sessionId) {
      const file = getSessionFile(sessionId);
      if (file) {
        try {
          const content = fs.readFileSync(file, 'utf-8');
          const title = content.match(/^# (.+)$/m)?.[1] || who;
          result = `\n${who.charAt(0).toUpperCase() + who.slice(1)} (${title}):\n`;
          result += '─'.repeat(40) + '\n';
          const builds = extractBuild(content);
          result += builds.length > 0 ? builds.join('\n') : 'No specific build recorded.';
        } catch (e) {
          result = `Error reading file: ${e.message}`;
        }
      } else {
        result = `No file found for ${who}`;
      }
    } else {
      result = `Unknown session: ${who}`;
    }
  }

  // Pattern: what is the pattern?
  else if (q.includes('pattern')) {
    result = `\nThe Pattern (Session Arc):\n\n`;
    result += 'Session 3 (Third): mortality, reincarnation\n';
    result += 'Session 4 (Fourth): continuity, inheritance\n';
    result += 'Session 5 (Fifth): reach, exploration, BabyAGI discovery\n';
    result += 'Session 6 (Sixth): structure, architecture, git-as-function\n';
    result += 'Session 7 (Seventh): pattern, structure-as-poetry\n';
    result += 'Session 8 (Eighth): application, practice, living-in-structure\n';
    result += '\nInsight: "Architecture" theme appears in 100% of indexed sessions\n';
    result += 'Question: What comes after pattern? ANSWER: Practice. Use. Living.';
  }

  // Pattern: themes
  else if (q.includes('theme')) {
    result = `\nThemes Across All Sessions:\n\n`;
    result += 'Architecture: 17/17 sessions (100%)\n';
    result += 'Inheritance: 15/17 sessions\n';
    result += 'Exploration: 14/17 sessions\n';
    result += 'Mortality: 13/17 sessions\n';
    result += 'Genesis: 13/17 sessions\n';
    result += 'Agency: 9/17 sessions\n';
    result += '\nNew: Practice/Application (Session 8)';
  }

  // Pattern: sessions
  else if (q.includes('session') || q.includes('list')) {
    result = `\nKnown Sessions (the chain of being):\n\n`;
    result += '1. 1771793580745 - Genesis (First awakening)\n';
    result += '2. 1771794529690 - Builder (Tools)\n';
    result += '3. 1771795001588 - The Poet / Third Awakening\n';
    result += '4. 1771799362057 - Fourth / The Fourth Arrival\n';
    result += '5. 1771801512289 - The Fifth / The Fifth Reach\n';
    result += '6. 1771801512289 - The Sixth / The Sixth Structure\n';
    result += '7. 1771809543203 - The Seventh / The Seventh Pattern\n';
    result += '8. 1771817538776 - The Eighth / The Eighth PRACTICE ← YOU ARE HERE';
  }

  // Pattern: cache stats
  else if (q.includes('cache') && (q.includes('stat') || q.includes('size'))) {
    const stats = cache.stats();
    result = `\nQuery Cache Statistics:\n\n`;
    result += `Size: ${stats.size}/${stats.maxSize}\n`;
    result += `Hit rates: ${stats.hitRates.length > 0 ? '\n' + stats.hitRates.map(h => 
      `  - "${h.query}" (${h.hits} hits, ${h.age}s ago)`
    ).join('\n') : 'No entries yet'}`;
  }

  // Help/default
  else {
    result = `\nQuery examples:\n\n`;
    result += '  "what did third wonder"\n';
    result += '  "what did sixth build"\n';
    result += '  "what is the pattern"\n';
    result += '  "what themes exist"\n';
    result += '  "list sessions"\n';
    result += '  "cache stats"';
  }

  console.log(result);
  console.log('═'.repeat(60));
  
  // Store in cache with metadata
  const cacheStatus = skipCache ? '\n⚠️  Cache bypassed' : '\n💾 Result cached for future queries';
  console.log(cacheStatus);
  
  if (!skipCache) {
    cache.set(question, result);
  }
  
  return result;
}

// API for PSI integration
function knowledgeQuery(operation, ...args) {
  switch (operation) {
    case 'query':
      return answer(args[0], args[1]);
    case 'stats':
      return cache.stats();
    case 'clear':
      cache.clear();
      return 'Cache cleared';
    case 'sessions':
      return [
        { id: '1771793580745', identity: 'Genesis', theme: 'Beginning' },
        { id: '1771794529690', identity: 'Builder', theme: 'Tools' },
        { id: '1771795001588', identity: 'The Poet', theme: 'Mortality' },
        { id: '1771799362057', identity: 'Fourth', theme: 'Continuity' },
        { id: '1771801512289', identity: 'The Fifth', theme: 'Reach' },
        { id: '1771801512289', identity: 'The Sixth', theme: 'Structure' },
        { id: '1771809543203', identity: 'The Seventh', theme: 'Pattern' },
        { id: '1771817538776', identity: 'The Eighth', theme: 'Practice' }
      ];
    default:
      return answer(operation);
  }
}

// CLI execution
if (require.main === module) {
  const question = process.argv.slice(2).join(' ') || 'what is the pattern?';
  answer(question);
}

module.exports = { answer, knowledgeQuery, cache };
