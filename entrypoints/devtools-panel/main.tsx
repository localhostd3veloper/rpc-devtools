import { createRoot } from 'react-dom/client';
import App from './App';
import './style.css';

document.documentElement.dataset.theme = chrome.devtools.panels.themeName === 'dark' ? 'dark' : 'light';
createRoot(document.getElementById('root')!).render(<App />);
