export interface Finish { cleared: number; victory: boolean }
export interface Cabinet { hero: string; finish: (result: Finish) => string; leave: () => void }

function find(): Cabinet | null {
  try {
    return window.parent === window ? null : (window.parent as Window & { hushfallCabinet?: Cabinet }).hushfallCabinet ?? null;
  } catch {
    return null;
  }
}

export const cabinet = find();
