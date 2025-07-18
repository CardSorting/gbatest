declare module 'iodine-gba' {
  interface Emulator {
    attachROM(rom: Uint8Array): void;
    attachBIOS(bios: Uint8Array): void;
    play(): void;
    pause(): void;
    stop(): void;
    restart(): void;
    keyDown(key: number): void;
    keyUp(key: number): void;
    enableAudio(): void;
    disableAudio(): void;
    changeVolume(volume: number): void;
    setSpeed(speed: number): void;
    getSpeed(): number;
    getGameName(): string;
  }

  function setup(canvas: HTMLCanvasElement, opts: any): Emulator;
  export = setup;
}
