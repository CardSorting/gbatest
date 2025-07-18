declare module 'gbajs' {
  export default class GBA {
    setCanvas(canvas: HTMLCanvasElement): void;
    setRom(rom: Uint8Array): void;
    setAudio(audioContext: AudioContext): void;
    runStable(): void;
    pause(): void;
    keypad: {
      UP: string;
      DOWN: string;
      LEFT: string;
      RIGHT: string;
      A: string;
      B: string;
      L: string;
      R: string;
      START: string;
      SELECT: string;
      pressButton(button: string): void;
      releaseButton(button: string): void;
    };
    audio?: {
      masterVolume: number;
    };
  }
}

declare global {
  interface Window {
    process?: {
      env: Record<string, string>;
      nextTick: (fn: Function) => void;
      platform: string;
      version: string;
    };
  }
}
