import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import './styles.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <div className="app-root">
        <div className="shell">
          <div className="shell-inner">
            <App />
          </div>
        </div>
      </div>
    </BrowserRouter>
  </React.StrictMode>,
);


