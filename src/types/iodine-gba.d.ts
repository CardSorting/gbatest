declare module 'iodine-gba' {
  interface Emulator {
    attachROM(rom: Uint8Array): void;
    attachBIOS(bios: Uint8Array): void;
    play(): void;
    pause(): void;
    stop(): void;
    restart(): void;
    reset(): void;
    keyDown(key: string): void;
    keyUp(key: string): void;
    enableAudio(): void;
    disableAudio(): void;
    changeVolume(volume: number): void;
    setSpeed(speed: number): void;
    getSpeed(): number;
    getGameName(): string;
    attachAudioHandler(handler: any): void;
    attachGraphicsFrameHandler(handler: any): void;
    attachSpeedHandler(handler: (speed: any) => void): void;
  }

  function setup(canvas: HTMLCanvasElement, opts: any): Emulator;
  export = setup;
}
