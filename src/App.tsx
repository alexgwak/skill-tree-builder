import { ReactFlowProvider } from '@xyflow/react';
import { SkillEditor } from './components/SkillEditor/SkillEditor';
import { TooltipProvider } from './components/Tooltip/Tooltip';
import { FeedbackProvider } from './feedback/FeedbackProvider';
import { SkillTreeProvider } from './state/SkillTreeProvider';
import { ThemeProvider } from './theme/ThemeProvider';

function App() {
  return (
    <ThemeProvider>
      <FeedbackProvider>
        <SkillTreeProvider>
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
