/// <reference types="vite/client" />
import { createRoot } from 'react-dom/client';
import { App } from './app';
import './style.css';

const root = document.getElementById('root');
if (!root) throw new Error('Dashboard root is missing');
createRoot(root).render(<App base={import.meta.env.BASE_URL} />);
