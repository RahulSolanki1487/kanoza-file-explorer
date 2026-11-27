import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { HttpFileProvider, createDemoProvider } from '@kinora/file-explorer-core';
import 'bootstrap/dist/css/bootstrap.min.css';
import 'bootstrap-icons/font/bootstrap-icons.css';
import '@kinora/file-explorer-core/file-explorer.css';
import { FileExplorer } from '../lib';

// Add ?api=http://localhost:8081/api/files to the URL to browse a real backend instead of the sample data.
const api = new URLSearchParams(location.search).get('api');
const provider = api ? new HttpFileProvider({ baseUrl: api }) : createDemoProvider();

function Demo() {
  const [mode, setMode] = useState<'light' | 'dark' | 'auto'>((new URLSearchParams(location.search).get('mode') as 'light' | 'dark' | 'auto') ?? 'light');
  useEffect(() => { document.documentElement.setAttribute('data-bs-theme', mode === 'dark' ? 'dark' : 'light'); }, [mode]);
  return (
    <div className="container py-4">
      <div className="d-flex align-items-center gap-3 mb-3">
        <h1 className="h4 m-0">File Explorer (React)</h1>
        <select className="form-select form-select-sm w-auto" aria-label="Theme mode" value={mode} onChange={(e) => setMode(e.target.value as typeof mode)}>
          <option value="light">Light</option><option value="dark">Dark</option><option value="auto">Auto</option>
        </select>
      </div>
      <FileExplorer provider={provider} mode={mode} />
    </div>
  );
}
createRoot(document.getElementById('root')!).render(<StrictMode><Demo /></StrictMode>);
