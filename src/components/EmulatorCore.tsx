import React, { useEffect, useRef, useState, useImperativeHandle, forwardRef } from 'react';

interface EmulatorCoreProps {
  romData: ArrayBuffer;
  isPlaying: boolean;
}

export interface EmulatorCoreRef {
  emulator: any;
  sendKey: (action: 'keyDown' | 'keyUp', keyName: string) => void;
}

const EmulatorCore = forwardRef<EmulatorCoreRef, EmulatorCoreProps>(({ romData, isPlaying }, ref) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const emulatorRef = useRef<any>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  const lastRomDataRef = useRef<ArrayBuffer | null>(null);
  const isInitializingRef = useRef(false);
  
  // Debug logging
  const renderCountRef = useRef(0);
  renderCountRef.current++;
  console.log(`EmulatorCore render #${renderCountRef.current}`);
  
  const prevPropsRef = useRef<EmulatorCoreProps | null>(null);
  if (prevPropsRef.current) {
    if (prevPropsRef.current.romData !== romData) {
      console.log('EmulatorCore: romData changed');
    }
    if (prevPropsRef.current.isPlaying !== isPlaying) {
      console.log('EmulatorCore: isPlaying changed', { prev: prevPropsRef.current.isPlaying, current: isPlaying });
    }
  }
  prevPropsRef.current = { romData, isPlaying };

  // Expose methods to parent via ref
  useImperativeHandle(ref, () => ({
    emulator: emulatorRef.current,
    sendKey: (action: 'keyDown' | 'keyUp', keyName: string) => {
      if (emulatorRef.current) {
        emulatorRef.current[action](keyName);
      }
    }
  }), []);

  useEffect(() => {
    console.log('EmulatorCore useEffect triggered', { 
      hasRomData: !!romData, 
      romDataLength: romData?.byteLength || 0,
      isInitializing: isInitializingRef.current,
      hasEmulator: !!emulatorRef.current
    });
    
    const initializeEmulator = async () => {
      try {
        setIsLoading(true);
        setError(null);

        if (!canvasRef.current || !romData) return;
        
        // Content-based comparison to prevent re-initialization with same ROM data
        const isSameRom = lastRomDataRef.current && 
          lastRomDataRef.current.byteLength === romData.byteLength &&
          (() => {
            const view1 = new Uint8Array(lastRomDataRef.current!);
            const view2 = new Uint8Array(romData);
            for (let i = 0; i < view1.length; i++) {
              if (view1[i] !== view2[i]) return false;
            }
            return true;
          })();
        
        if ((isSameRom && emulatorRef.current) || isInitializingRef.current) {
          setIsLoading(false);
          return;
        }
        
        isInitializingRef.current = true;

        // Load BIOS file
        const biosResponse = await fetch('/gba_bios.bin');
        if (!biosResponse.ok) {
          throw new Error('Failed to load BIOS file');
        }
        const biosData = await biosResponse.arrayBuffer();
        
        // Load XAudioJS for audio support
        const loadScript = (src: string): Promise<void> => {
          return new Promise((resolve, reject) => {
            const script = document.createElement('script');
            script.src = src;
            script.onload = () => resolve();
            script.onerror = () => reject(new Error(`Failed to load script: ${src}`));
            document.head.appendChild(script);
          });
        };
        
        try {
          await loadScript('/resampler.js');
          await loadScript('/XAudioServer.js');
          await loadScript('/IodineGBAAudioGlueCode.js');
        } catch (audioScriptError) {
          console.warn('Failed to load XAudioJS scripts:', audioScriptError);
        }
        
        // Dynamically import iodine-gba
        const iodineSetup = await import('iodine-gba');
        
        const canvas = canvasRef.current;
        
        // Initialize the emulator using the setup function
        const emulator = iodineSetup.default(canvas, {
          audio: false, // Start with audio disabled
          audioVolume: 0.0
        });
        
        // Load the BIOS
        emulator.attachBIOS(new Uint8Array(biosData));
        
        // Load the ROM
        emulator.attachROM(new Uint8Array(romData));
        
        // Start the emulator
        emulator.play();
        
        emulatorRef.current = emulator;
        lastRomDataRef.current = romData;
        setIsLoading(false);
        isInitializingRef.current = false;

        // Set up keyboard controls
        setupKeyboardControls(emulator);
        
      } catch (err) {
        console.error('Failed to initialize emulator:', err);
        setError(err instanceof Error ? err.message : 'Failed to load the game. Please try a different ROM file.');
        setIsLoading(false);
        isInitializingRef.current = false;
      }
    };

    if (romData) {
      initializeEmulator();
    }

    return () => {
      if (emulatorRef.current) {
        emulatorRef.current.pause();
      }
      if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
        audioContextRef.current.close();
      }
      lastRomDataRef.current = null;
      isInitializingRef.current = false;
    };
  }, [romData]);

  const setupKeyboardControls = (emulator: any) => {
    const keyMap: { [key: string]: string } = {
      'ArrowUp': 'UP',
      'ArrowDown': 'DOWN',
      'ArrowLeft': 'LEFT',
      'ArrowRight': 'RIGHT',
      'KeyZ': 'A',
      'KeyX': 'B',
      'KeyA': 'L',
      'KeyS': 'R',
      'Enter': 'START',
      'ShiftRight': 'SELECT',
      'ShiftLeft': 'SELECT'
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      const keyName = keyMap[e.code];
      if (keyName !== undefined) {
        e.preventDefault();
        emulator.keyDown(keyName);
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      const keyName = keyMap[e.code];
      if (keyName !== undefined) {
        e.preventDefault();
        emulator.keyUp(keyName);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  };

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center h-96 text-center">
        <div className="bg-red-500/20 border border-red-500/30 rounded-lg p-6 max-w-md">
          <h3 className="text-lg font-semibold text-red-400 mb-2">Error</h3>
          <p className="text-red-300">{error}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="relative">
      {/* Loading Overlay */}
      {isLoading && (
        <div className="absolute inset-0 bg-black/50 backdrop-blur-sm rounded-xl flex items-center justify-center z-10">
          <div className="text-center">
            <div className="w-12 h-12 border-4 border-green-400 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
            <p className="text-white font-medium">Loading Game...</p>
          </div>
        </div>
      )}

      {/* Emulator Canvas Container */}
      <div className="relative bg-black rounded-xl overflow-hidden">
        <canvas
          ref={canvasRef}
          width={240}
          height={160}
          className="w-full h-auto max-w-full block"
          style={{
            imageRendering: 'pixelated',
            aspectRatio: '3/2'
          }}
        />
      </div>
    </div>
  );
});

EmulatorCore.displayName = 'EmulatorCore';

export default React.memo(EmulatorCore);