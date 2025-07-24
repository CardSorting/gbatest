import React, { useMemo } from 'react';
import MGBAEmulatorCore from './MGBAEmulatorCore';

interface EmulatorProps {
  romData: ArrayBuffer;
  romName: string;
  onEmulatorReady: (emulator: any) => void;
  isPlaying: boolean;
  onInGameSave?: () => void;
}

const EmulatorComponent: React.FC<EmulatorProps> = ({ romData, romName, onEmulatorReady, isPlaying, onInGameSave }) => {
  // Detect mobile device
  const isMobile = useMemo(() => {
    return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent) ||
           (navigator.maxTouchPoints && navigator.maxTouchPoints > 2);
  }, []);

  return (
    <div className="relative">
      {/* MGBA Emulator Core */}
      <MGBAEmulatorCore
        romData={romData}
        romName={romName}
        isPlaying={isPlaying}
        onReady={onEmulatorReady}
        onInGameSave={onInGameSave}
      />

      {/* Controls Hint */}
      {!isMobile && (
        <div className="mt-4 text-center">
          <p className="text-white/70 text-sm">
            <span className="font-medium">Controls:</span> Arrow Keys (D-Pad) • Z (A) • X (B) • A (L) • S (R) • Enter (Start) • Backspace (Select)
          </p>
        </div>
      )}
    </div>
  );
};

// Memoize component to prevent unnecessary re-renders
const Emulator = React.memo(EmulatorComponent, (prevProps, nextProps) => {
  // Check if isPlaying changed
  if (prevProps.isPlaying !== nextProps.isPlaying) return false;
  
  // Check if onEmulatorReady callback changed
  if (prevProps.onEmulatorReady !== nextProps.onEmulatorReady) return false;

  // Check if onInGameSave callback changed
  if (prevProps.onInGameSave !== nextProps.onInGameSave) return false;
  
  // Compare ArrayBuffer content, not reference
  if (prevProps.romData === nextProps.romData) return true;
  if (!prevProps.romData || !nextProps.romData) return false;
  
  if (prevProps.romData.byteLength !== nextProps.romData.byteLength) return false;
  
  const prevView = new Uint8Array(prevProps.romData);
  const nextView = new Uint8Array(nextProps.romData);
  for (let i = 0; i < prevView.length; i++) {
    if (prevView[i] !== nextView[i]) return false;
  }
  
  return true; // Props are equal, skip re-render
});

export default Emulator;
