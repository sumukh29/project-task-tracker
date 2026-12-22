import { defineConfig } from 'vitest/config';

// The test files share one database, so they must take turns.
export default defineConfig({ test: { fileParallelism: false, silent: 'passed-only' } });
