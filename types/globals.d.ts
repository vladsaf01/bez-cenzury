// Глобальные объекты окружения Fish Pocket, которых нет в стандартных типах DOM.
export {};

declare global {
  interface Window {
    fishpocket?: {
      net?: {
        fetch?: (...args: any[]) => Promise<any>;
      };
    };
  }
}
