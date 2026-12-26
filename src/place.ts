interface AppWindow {
  webkit?: { messageHandlers?: Record<string, { postMessage(message: unknown): void } | undefined> };
}

export const SITE = 'https://kimchankwon.github.io/carat-cove/';

const handler = (name: string) => (window as unknown as AppWindow).webkit?.messageHandlers?.[name];
export const inApp = () => Boolean(handler('keepFile'));

export function askApp(name: string, message: string) {
  return new Promise<string>((resolve) => {
    window.addEventListener(`cove-${name}`, (event) => resolve((event as CustomEvent<string>).detail), { once: true });
    handler(name)?.postMessage(message);
  });
}
