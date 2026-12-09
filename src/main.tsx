import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './theme/layers.css';
import App from './App.tsx';
import { DEMO_TREE } from './domain/demoTree.ts';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App startingTree={DEMO_TREE} />
  </StrictMode>,
);
