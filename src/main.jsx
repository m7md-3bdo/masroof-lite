import React from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';
import AuthGate from './AuthGate.jsx';

// Development authentication milestone only. Do not mount the old local ledger
// for authenticated accounts until the database adapter is ready.
// PWA registration resumes after account-scoped offline storage is implemented.
createRoot(document.getElementById('root')).render(<React.StrictMode><AuthGate /></React.StrictMode>);

// Only register the production shell worker (including vite preview), never the dev server.
if(import.meta.env.PROD&&'serviceWorker' in navigator){window.addEventListener('load',()=>navigator.serviceWorker.register('/sw.js').catch(()=>{}));}
