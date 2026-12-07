import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';
import { mockDialogs } from './dialogMocks';
import { mockReactFlowEnvironment } from './reactFlowMocks';

mockReactFlowEnvironment();
mockDialogs();

// Vitest globals are off, so Testing Library can't register its own cleanup.
afterEach(() => {
  cleanup();
});
