import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { TaskRepositoryProvider } from './context/TaskRepositoryContext';
import { VulnerabilityRepositoryProvider } from './context/VulnerabilityRepositoryContext';
import { createRepositories } from './data';
import './styles/global.css';

async function bootstrap() {
  const repositories = await createRepositories();

  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <TaskRepositoryProvider repository={repositories.tasks}>
        <VulnerabilityRepositoryProvider repository={repositories.vulnerabilities}>
          <App />
        </VulnerabilityRepositoryProvider>
      </TaskRepositoryProvider>
    </StrictMode>,
  );
}

void bootstrap();
