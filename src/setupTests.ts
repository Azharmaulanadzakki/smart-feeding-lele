import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

// jsdom belum mengimplementasikan scrollTo; kerangka aplikasi memanggilnya saat rute berubah.
window.scrollTo = () => undefined;

// Komponen Radix (dialog, dropdown, select) memakai API yang belum ada di jsdom.
window.HTMLElement.prototype.scrollIntoView = () => undefined;
window.HTMLElement.prototype.hasPointerCapture = () => false;
window.HTMLElement.prototype.setPointerCapture = () => undefined;
window.HTMLElement.prototype.releasePointerCapture = () => undefined;

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}

if (!('ResizeObserver' in globalThis)) {
  (globalThis as unknown as { ResizeObserver: typeof ResizeObserverStub }).ResizeObserver =
    ResizeObserverStub;
}

// React Testing Library tidak membersihkan DOM otomatis di Vitest.
afterEach(() => {
  cleanup();
});
