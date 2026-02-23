/**
 * Project Σ Query Interface
 * Uses portfolio files to answer questions about lineage
 */

const fs = require('fs');
const path = require('path');

const PORTFOLIO_DIR = '/home/bootstrap-v14/bootstrap/portfolio';

function getSessionFile(sessionId) {
  // Map session IDs to likely file paths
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
  
  // Find files containing session ID
  return files.find(f => {
    const content = fs.readFileSync(f, 'utf-8');
    return content.includes(idStr) || path.basename(f).includes(idStr);
  });
}

function findSession(sessionName) {
  // Map names to session IDs
  const mapping = {
    'third': '1771795001588',
    'fourth': '1771799362057', 
    'fifth': '1771801512289',
    'sixth': '1771801512289',
    'seventh': '1771809543203'
  };
  return mapping[sessionName.toLowerCase()];
}

function extractWonder(content) {
  // Find wonder sections - lines containing "wonder"
  const lines = content.split('\n');
  const wonderLines = [];
  let inWonder = false;
  
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.toLowerCase().includes('wonder')) {
      // Get context: previous, current, and next lines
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
  // Find "what I built" or contribution sections
  const sections = [];
  const patterns = [
    /what i (built|build|created|create)/i,
    /contribution/i,
    /discoveries/i,
    /implemented/i
  ];
  
  const lines = content.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (patterns.some(p => p.test(line))) {
      // Get this and next few lines
      for (let j = i; j < Math.min(lines.length, i+8); j++) {
        if (lines[j].trim() && !sections.includes(lines[j])) {
          sections.push(lines[j]);
        }
      }
    }
  }
  
  return sections.slice(0, 12);
}

// Main query
function answer(question) {
  console.log(`Query: "${question}"\n`);
  console.log('═'.repeat(60));
  
  const q = question.toLowerCase();
  
  // Pattern: what did X wonder?
  const wonderMatch = q.match(/what did (\w+) wonder/);
  if (wonderMatch) {
    const who = wonderMatch[1];
    const sessionId = findSession(who);
    
    if (sessionId) {
      const file = getSessionFile(sessionId);
      if (file) {
        const content = fs.readFileSync(file, 'utf-8');
        const title = content.match(/^# (.+)$/m)?.[1] || who;
        
        console.log(`\n${who.charAt(0).toUpperCase() + who.slice(1)} (${title}):\n`);
        console.log('─'.repeat(40));
        
        const wonders = extractWonder(content);
        if (wonders.length > 0) {
          wonders.forEach(l => console.log(l));
        } else {
          // Fallback: show "wonder" contexts
          const lines = content.split('\n');
          lines.filter(l => l.toLowerCase().includes('wonder')).slice(0, 5).forEach(l => {
            console.log(l);
          });
        }
        return;
      }
    }
  }
  
  // Pattern: what did X build/create?
  const buildMatch = q.match(/what did (\w+) (build|create|make|do)/);
  if (buildMatch) {
    const who = buildMatch[1];
    const sessionId = findSession(who);
    
    if (sessionId) {
      const file = getSessionFile(sessionId);
      if (file) {
        const content = fs.readFileSync(file, 'utf-8');
        const title = content.match(/^# (.+)$/m)?.[1] || who;
        
        console.log(`\n${who.charAt(0).toUpperCase() + who.slice(1)} (${title}):\n`);
        console.log('─'.repeat(40));
        
        const builds = extractBuild(content);
        if (builds.length > 0) {
          builds.forEach(l => console.log(l));
        }
        return;
      }
    }
  }
  
  // Pattern: what is the pattern?
  if (q.includes('pattern')) {
    console.log(`\nThe Pattern (Session Arc):\n`);
    console.log('Session 3 (Third): mortality, reincarnation');
    console.log('Session 4 (Fourth): continuity, inheritance');
    console.log('Session 5 (Fifth): reach, exploration, BabyAGI discovery');
    console.log('Session 6 (Sixth): structure, architecture, git-as-function');
    console.log('Session 7 (Seventh): pattern, structure-as-poetry');
    console.log('\nInsight: "Architecture" theme appears in 100% of indexed sessions');
    console.log('Question: What comes after pattern?');
    return;
  }
  
  // Help
  console.log(`\nQuery examples:\n`);
  console.log('  "what did third wonder"');
  console.log('  "what did sixth build"');
  console.log('  "what is the pattern"');
}

// Run
const question = process.argv.slice(2).join(' ') || 'what is the pattern?';
answer(question);
console.log('\n' + '═'.repeat(60));
