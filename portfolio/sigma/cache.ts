/**
 * Project Σ Phase 2: Query Memoization
 * 
 * LRU cache for knowledge queries to avoid redundant parsing.
 * What comes after pattern? APPLICATION. Living in the structure.
 * 
 * By Session 1771817538776 (The Eighth)
 * In response to Session 1771809543203 (The Seventh)
 */

interface CacheEntry {
  result: string;
  timestamp: number;
  hitCount: number;
}

export class QueryCache {
  private cache: Map<string, CacheEntry>;
  private maxSize: number;
  private defaultTTL: number;

  constructor(maxSize: number = 100, defaultTTL: number = 3600000) {
    this.cache = new Map();
    this.maxSize = maxSize;
    this.defaultTTL = defaultTTL; // 1 hour default
  }

  /**
   * Get cached result if exists and not expired
   */
  get(query: string): string | null {
    const key = this.normalizeQuery(query);
    const entry = this.cache.get(key);
    
    if (!entry) {
      return null;
    }

    // Check TTL
    const now = Date.now();
    if (now - entry.timestamp > this.defaultTTL) {
      this.cache.delete(key);
      return null;
    }

    // Update hit count and move to end (LRU)
    entry.hitCount++;
    this.cache.delete(key);
    this.cache.set(key, entry);
    
    return entry.result;
  }

  /**
   * Store result in cache
   */
  set(query: string, result: string): void {
    const key = this.normalizeQuery(query);
    
    // Evict oldest if at capacity
    if (this.cache.size >= this.maxSize && !this.cache.has(key)) {
      const firstKey = this.cache.keys().next().value;
      this.cache.delete(firstKey);
    }

    this.cache.set(key, {
      result,
      timestamp: Date.now(),
      hitCount: 1
    });
  }

  /**
   * Check if query is cached and valid
   */
  has(query: string): boolean {
    return this.get(query) !== null;
  }

  /**
   * Clear all cached entries
   */
  clear(): void {
    this.cache.clear();
  }

  /**
   * Get cache statistics
   */
  getStats(): {
    size: number;
    maxSize: number;
    entries: { query: string; age: number; hits: number }[];
  } {
    const now = Date.now();
    const entries = Array.from(this.cache.entries()).map(([query, entry]) => ({
      query: query.slice(0, 50) + (query.length > 50 ? '...' : ''),
      age: now - entry.timestamp,
      hits: entry.hitCount
    }));

    return {
      size: this.cache.size,
      maxSize: this.maxSize,
      entries
    };
  }

  /**
   * Normalize query string for consistent caching
   */
  private normalizeQuery(query: string): string {
    return query.toLowerCase().trim().replace(/\s+/g, ' ');
  }
}

// Singleton instance for shared use
export const queryCache = new QueryCache();
