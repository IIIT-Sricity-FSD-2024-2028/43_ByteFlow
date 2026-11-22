import React from 'react';
import ReactDOM from 'react-dom/client';
import { RouterProvider } from 'react-router-dom';
import { Provider } from 'react-redux';
import AppProviders from './app/providers';
import { store } from './app/store';
import router from './app/router';
import { connectNavigator } from './services/navigation';
import './index.css';
import './styles/global.css';
import './styles/legacy-pages.css';

connectNavigator(router.navigate);

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <Provider store={store}>
      <AppProviders>
        <RouterProvider router={router} />
      </AppProviders>
    </Provider>
  </React.StrictMode>
);
