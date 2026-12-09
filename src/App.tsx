import { ReactFlowProvider } from '@xyflow/react';
import { SkillEditor } from './components/SkillEditor/SkillEditor';
import { TooltipProvider } from './components/Tooltip/Tooltip';
import { FeedbackProvider } from './feedback/FeedbackProvider';
import type { TreeState } from './domain/types';
import { SkillTreeProvider } from './state/SkillTreeProvider';
import { ThemeProvider } from './theme/ThemeProvider';

interface AppProps {
  /** The tree a first visit starts with. Empty unless given; see `main.tsx`. */
  startingTree?: TreeState;
}

function App({ startingTree }: AppProps) {
  return (
    <ThemeProvider>
      <FeedbackProvider>
        <SkillTreeProvider startingTree={startingTree}>
          <ReactFlowProvider>
            <TooltipProvider>
              <SkillEditor />
            </TooltipProvider>
          </ReactFlowProvider>
        </SkillTreeProvider>
      </FeedbackProvider>
    </ThemeProvider>
  );
}

export default App;
