import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';

const savedPaperWidth = localStorage.getItem('shopsmart_paper_width') || '80mm';
document.body.setAttribute('data-paper-width', savedPaperWidth);

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

