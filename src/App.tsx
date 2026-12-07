import { ReactFlowProvider } from '@xyflow/react';
import { SkillEditor } from './components/SkillEditor/SkillEditor';
import { SkillTreeProvider } from './state/SkillTreeProvider';
import { ThemeProvider } from './theme/ThemeProvider';

function App() {
  return (
    <ThemeProvider>
      <SkillTreeProvider>
        <ReactFlowProvider>
          <SkillEditor />
        </ReactFlowProvider>
      </SkillTreeProvider>
    </ThemeProvider>
  );
}

export default App;
