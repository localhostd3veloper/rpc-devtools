import { createRoot } from 'react-dom/client';
import App from './App';
import './tailwind.css';

document.documentElement.classList.toggle('dark', chrome.devtools.panels.themeName === 'dark');
createRoot(document.getElementById('root')!).render(<App />);
