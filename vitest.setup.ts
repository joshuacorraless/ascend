import '@testing-library/jest-dom/vitest';
import { configure } from '@testing-library/react';
// IndexedDB simulado para probar la capa de datos (Dexie) en Node/jsdom.
import 'fake-indexeddb/auto';

// jsdom no implementa matchMedia; lo usamos para el tema claro/oscuro.
if (typeof window !== 'undefined' && !window.matchMedia) {
  window.matchMedia = (query: string) =>
    ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    }) as unknown as MediaQueryList;
}

// Con IndexedDB simulado, las esperas superan 1 s cuando toda la suite corre en paralelo.
configure({ asyncUtilTimeout: 4000 });
