import { ReactFlowProvider } from '@xyflow/react';
import { SkillEditor } from './components/SkillEditor/SkillEditor';
import { FeedbackProvider } from './feedback/FeedbackProvider';
import { SkillTreeProvider } from './state/SkillTreeProvider';
import { ThemeProvider } from './theme/ThemeProvider';

function App() {
  return (
    <ThemeProvider>
      <FeedbackProvider>
        <SkillTreeProvider>
          <ReactFlowProvider>
            <SkillEditor />
          </ReactFlowProvider>
        </SkillTreeProvider>
      </FeedbackProvider>
    </ThemeProvider>
  );
}

export default App;
