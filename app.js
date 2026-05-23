/**
 * GeoScope Application Entry Point
 * Instantiates the central orchestrator and registers the PWA service worker.
 */

import { Orchestrator } from './agents/orchestrator.js';

window.addEventListener('DOMContentLoaded', () => {
  // Instantiate and run central orchestrator
  const orchestrator = new Orchestrator();
  orchestrator.initialize();

  // Register service worker for Progressive Web App capabilities
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js')
        .then(reg => {
          console.log('GeoScope ServiceWorker registered successfully with scope: ', reg.scope);
        })
        .catch(err => {
          console.warn('GeoScope ServiceWorker registration failed: ', err);
        });
    });
  }
});
