import { createRoot } from 'react-dom/client';
import '@/base.css';
import './estilo.css';
import { App } from './App';

createRoot(document.getElementById('raiz')!).render(<App />);
