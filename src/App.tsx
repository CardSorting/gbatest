import React, { useState, useCallback, useRef } from 'react';
import { Gamepad2, RotateCcw } from './components/icons';
import EmulatorWrapper from './components/EmulatorWrapper';
import ROMLoader from './components/ROMLoader';
import PWAInstallButton from './components/PWAInstallButton';
import { MGBASaveStateManager } from './utils/mgbaSaveStates';
// Import test utilities in development
if (import.meta.env.DEV) {
  import('./utils/testManualSaveStates');
}

function App() {
  const [romData, setRomData] = useState<ArrayBuffer | null>(null);
  const [romName, setRomName] = useState<string>('');
  const [isPlaying, setIsPlaying] = useState(false);
  const [emulatorRef, setEmulatorRef] = useState<unknown>(null);
  
  // COMPREHENSIVE RENDER DEBUGGING
  const renderCountRef = useRef(0);
  const componentIdRef = useRef(`App-${Math.random().toString(36).substr(2, 9)}`);
  const lastRenderCauseRef = useRef<string>('initial');
  const prevPropsRef = useRef({ romData, romName, isPlaying, emulatorRef });
  
  renderCountRef.current++;
  
  if (import.meta.env.DEV) {
    // Track what caused this render
    let renderCause = 'unknown';
    if (prevPropsRef.current.romData !== romData) renderCause = 'romData changed';
    else if (prevPropsRef.current.romName !== romName) renderCause = 'romName changed';  
    else if (prevPropsRef.current.isPlaying !== isPlaying) renderCause = 'isPlaying changed';
    else if (prevPropsRef.current.emulatorRef !== emulatorRef) renderCause = 'emulatorRef changed';
    else if (renderCountRef.current === 1) renderCause = 'initial render';
    else renderCause = 'unknown trigger';
    
    lastRenderCauseRef.current = renderCause;
    
    console.group(`🏠 App-${componentIdRef.current.slice(-5)} - RENDER #${renderCountRef.current}`);
    console.log(`📍 Render Cause: ${renderCause}`);
    console.log(`📊 State:`, { 
      hasRomData: !!romData,
      romDataLength: romData?.byteLength || 0,
      romName,
      isPlaying,
      hasEmulatorRef: !!emulatorRef
    });
    console.groupEnd();
    
    prevPropsRef.current = { romData, romName, isPlaying, emulatorRef };
  }
  
  // Stable callback to prevent emulator re-renders
  const handleEmulatorReady = useCallback((emulator: unknown) => {
    if (import.meta.env.DEV) {
      console.log('🎉 App - handleEmulatorReady called');
    }
    setEmulatorRef(emulator);
  }, []);
  
  // Stable reference to prevent emulator reinitialization
  const stableRomDataRef = useRef<ArrayBuffer | null>(null);

  const handleROMLoad = useCallback((data: ArrayBuffer, name: string) => {
    // Only update if ROM data is actually different to prevent reinitialization
    if (!stableRomDataRef.current || !areArrayBuffersEqual(stableRomDataRef.current, data)) {
      stableRomDataRef.current = data;
      setRomData(data);
    }
    setRomName(name);
    setIsPlaying(true);
  }, []);

  // Helper function to compare ArrayBuffers by content
  const areArrayBuffersEqual = (buf1: ArrayBuffer, buf2: ArrayBuffer): boolean => {
    if (buf1.byteLength !== buf2.byteLength) return false;
    const view1 = new Uint8Array(buf1);
    const view2 = new Uint8Array(buf2);
    for (let i = 0; i < view1.length; i++) {
      if (view1[i] !== view2[i]) return false;
    }
    return true;
  };


  const handleReset = useCallback(() => {
    if (emulatorRef && typeof emulatorRef === 'object' && emulatorRef !== null) {
      const emulator = emulatorRef as { reset: () => void };
      emulator.reset();
    }
  }, [emulatorRef]);

  const quickSave = useCallback(async () => {
    if (!emulatorRef || !romName) return;
    try {
      const quickSaveSlot = 0; // Use slot 0 for quick saves
      
      let screenshot: string | undefined;
      try {
        // Try to capture screenshot from canvas (if available)
        const canvas = document.querySelector('canvas');
        if (canvas) {
          screenshot = canvas.toDataURL('image/png');
        }
      } catch (error) {
        console.warn('Failed to capture screenshot for quick save:', error);
      }

      // Create save state using mGBA
      const emulator = emulatorRef as { emulator?: unknown };
      if (emulator.emulator) {
        await MGBASaveStateManager.createSaveState(
          emulator.emulator,
          romName,
          quickSaveSlot,
          screenshot,
          'Quick Save'
        );
        console.log('Quick save created successfully (mGBA)');
      } else {
        console.warn('mGBA emulator not available for quick save');
      }
    } catch (error) {
      console.error('Quick save failed:', error);
    }
  }, [emulatorRef, romName]);

  const onInGameSaveRef = useRef(quickSave);
  onInGameSaveRef.current = quickSave;

  const stableOnInGameSave = useCallback(() => {
    onInGameSaveRef.current();
  }, []);

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-900 via-blue-900 to-green-900">
      {/* Header */}
      <header className="bg-black/20 backdrop-blur-md border-b border-white/10">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <Gamepad2 className="w-8 h-8 text-green-400" />
              <h1 className="text-2xl font-bold text-white">Egg Plays Game Hub</h1>
            </div>
            
            {romName && (
              <div className="hidden md:flex items-center space-x-2 bg-white/10 rounded-full px-4 py-2">
                <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse"></div>
                <span className="text-white text-sm font-medium">{romName}</span>
              </div>
            )}

            <div className="flex items-center space-x-2">
              {romData && (
                <>
                  <button
                    onClick={handleReset}
                    className="p-2 bg-white/10 hover:bg-white/20 rounded-lg transition-colors"
                    title="Reset Game"
                    aria-label="Reset current game"
                  >
                    <RotateCcw className="w-5 h-5 text-white" />
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8">
        <div className="flex justify-center">
          {/* Emulator Section */}
          <div className="max-w-4xl w-full">
            <div className="bg-black/30 backdrop-blur-md rounded-2xl border border-white/10 p-6">
              {!romData ? (
                <ROMLoader onROMLoad={handleROMLoad} />
              ) : (
                <EmulatorWrapper
                  romData={romData}
                  romName={romName}
                  onEmulatorReady={handleEmulatorReady}
                  isPlaying={isPlaying}
                  onInGameSave={stableOnInGameSave}
                />
              )}
            </div>
          </div>
        </div>
      </main>
      
      <PWAInstallButton />
    </div>
  );
}

export default App;
