import styles from './App.module.css';
import { SkillCanvas } from './components/SkillCanvas/SkillCanvas';
import { SkillTreeProvider } from './state/SkillTreeProvider';
import { ThemeProvider } from './theme/ThemeProvider';

function App() {
  return (
    <ThemeProvider>
      <SkillTreeProvider>
        <div className={styles.app}>
          <header className={styles.header}>
            <h1 className={styles.title}>Skill Tree Builder</h1>
          </header>
          <main className={styles.main}>
            <SkillCanvas />
          </main>
        </div>
      </SkillTreeProvider>
    </ThemeProvider>
  );
}

export default App;
