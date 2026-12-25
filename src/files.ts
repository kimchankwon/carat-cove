interface AppWindow {
  webkit?: { messageHandlers?: { keepFile?: { postMessage(message: { name: string; data: string }): void } } };
}

/** Hands the player a file: a download on the website, the share sheet in the iOS app, where download links do nothing. */
export function keepFile(name: string, file: Blob) {
  const app = (window as unknown as AppWindow).webkit?.messageHandlers?.keepFile;
  if (app) {
    const reader = new FileReader();
    reader.onload = () => app.postMessage({ name, data: (reader.result as string).split(',')[1] ?? '' });
    reader.readAsDataURL(file);
    return;
  }
  const link = document.createElement('a');
  link.href = URL.createObjectURL(file);
  link.download = name;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(link.href), 5000);
}
