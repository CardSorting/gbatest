import React, { useState, useCallback, useEffect, useRef } from 'react';
import { Gamepad2, Settings, Download, RotateCcw } from './components/icons';
import Emulator from './components/Emulator';
import Controls from './components/Controls';
import ROMLoader from './components/ROMLoader';
import SettingsPanel from './components/SettingsPanel';
import SaveStateManager from './components/SaveStateManager';

function App() {
  const [romData, setRomData] = useState<ArrayBuffer | null>(null);
  const [romName, setRomName] = useState<string>('');
  const [isPlaying, setIsPlaying] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showSaveStates, setShowSaveStates] = useState(false);
  const [emulatorRef, setEmulatorRef] = useState<any>(null);
  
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
    if (emulatorRef) {
      emulatorRef.reset();
    }
  }, [emulatorRef]);

  const handlePause = useCallback(() => {
    if (emulatorRef) {
      if (isPlaying) {
        emulatorRef.pause();
      } else {
        emulatorRef.resume();
      }
      setIsPlaying(!isPlaying);
    }
  }, [emulatorRef, isPlaying]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-900 via-blue-900 to-green-900">
      {/* Header */}
      <header className="bg-black/20 backdrop-blur-md border-b border-white/10">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <Gamepad2 className="w-8 h-8 text-green-400" />
              <h1 className="text-2xl font-bold text-white">GBA Emulator</h1>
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
                  >
                    <RotateCcw className="w-5 h-5 text-white" />
                  </button>
                  <button
                    onClick={() => setShowSaveStates(!showSaveStates)}
                    className="p-2 bg-white/10 hover:bg-white/20 rounded-lg transition-colors"
                    title="Save States"
                  >
                    <Download className="w-5 h-5 text-white" />
                  </button>
                </>
              )}
              <button
                onClick={() => setShowSettings(!showSettings)}
                className="p-2 bg-white/10 hover:bg-white/20 rounded-lg transition-colors"
                title="Settings"
              >
                <Settings className="w-5 h-5 text-white" />
              </button>
            </div>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8">
        <div className="grid lg:grid-cols-4 gap-8">
          {/* Emulator Section */}
          <div className="lg:col-span-3">
            <div className="bg-black/30 backdrop-blur-md rounded-2xl border border-white/10 p-6">
              {!romData ? (
                <ROMLoader onROMLoad={handleROMLoad} />
              ) : (
                <Emulator
                  romData={romData}
                  onEmulatorReady={setEmulatorRef}
                  isPlaying={isPlaying}
                />
              )}
            </div>
          </div>

          {/* Controls Section */}
          <div className="lg:col-span-1 space-y-6">
            {romData && (
              <Controls
                emulatorRef={emulatorRef}
                isPlaying={isPlaying}
                onPause={handlePause}
                onReset={handleReset}
              />
            )}
          </div>
        </div>
      </main>

      {/* Settings Panel */}
      {showSettings && (
        <SettingsPanel
          isOpen={showSettings}
          onClose={() => setShowSettings(false)}
          emulatorRef={emulatorRef}
        />
      )}

      {/* Save State Manager */}
      {showSaveStates && romData && (
        <SaveStateManager
          isOpen={showSaveStates}
          onClose={() => setShowSaveStates(false)}
          emulatorRef={emulatorRef}
          romName={romName}
        />
      )}
    </div>
  );
}

export default App;