import React, { useState, useCallback, useRef, useMemo } from 'react';
import { Volume2, VolumeX } from './icons';
import EmulatorCore, { EmulatorCoreRef } from './EmulatorCore';
import TouchControlsIsolated from './TouchControlsIsolated';

interface EmulatorWrapperProps {
  romData: ArrayBuffer;
  onEmulatorReady: (emulator: any) => void;
  isPlaying: boolean;
}

const EmulatorWrapper: React.FC<EmulatorWrapperProps> = ({ romData, onEmulatorReady, isPlaying }) => {
  const emulatorRef = useRef<EmulatorCoreRef>(null);
  const [isMuted, setIsMuted] = useState(false);
  const [showTouchControls, setShowTouchControls] = useState(true);
  const audioContextRef = useRef<AudioContext | null>(null);

  // Detect mobile device
  const isMobile = useMemo(() => {
    return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent) ||
           (navigator.maxTouchPoints && navigator.maxTouchPoints > 2);
  }, []);

  // Handle emulator ready - called when EmulatorCore is ready
  const handleEmulatorReady = useCallback((emulator: any) => {
    onEmulatorReady(emulator);
  }, [onEmulatorReady]);

  // Stable callback for sending keys from touch controls
  const handleSendKey = useCallback((action: 'keyDown' | 'keyUp', keyName: string) => {
    if (emulatorRef.current) {
      emulatorRef.current.sendKey(action, keyName);
    }
  }, []);

  // Stable callback for toggling touch controls
  const handleToggleVisibility = useCallback(() => {
    setShowTouchControls(prev => !prev);
  }, []);

  const toggleMute = useCallback(async () => {
    if (emulatorRef.current?.emulator) {
      try {
        if (isMuted) {
          if (audioContextRef.current && audioContextRef.current.state === 'suspended') {
            await audioContextRef.current.resume();
          }
          emulatorRef.current.emulator.enableAudio();
          emulatorRef.current.emulator.changeVolume(1.0);
        } else {
          emulatorRef.current.emulator.disableAudio();
          emulatorRef.current.emulator.changeVolume(0.0);
        }
        setIsMuted(!isMuted);
      } catch (error) {
        console.error('Failed to toggle mute:', error);
      }
    }
  }, [isMuted]);

  return (
    <div className="relative">
      {/* Emulator Core - Completely Isolated */}
      <EmulatorCore 
        ref={emulatorRef}
        romData={romData}
        isPlaying={isPlaying}
        onReady={handleEmulatorReady}
      />

      {/* External Controls - Below Canvas */}
      <div className="mt-4 flex justify-between items-center">
        {/* Audio Controls */}
        <div className="flex space-x-2">
          <button
            onClick={toggleMute}
            className="p-2 bg-black/50 hover:bg-black/70 rounded-lg transition-colors"
            title={isMuted ? 'Unmute' : 'Mute'}
          >
            {isMuted ? (
              <VolumeX className="w-5 h-5 text-white" />
            ) : (
              <Volume2 className="w-5 h-5 text-white" />
            )}
          </button>
        </div>

        {/* Status Indicator */}
        <div className="flex items-center space-x-2">
          <div className="flex items-center space-x-2 bg-black/50 rounded-full px-3 py-1">
            <div className={`w-2 h-2 rounded-full ${isPlaying ? 'bg-green-400 animate-pulse' : 'bg-red-400'}`}></div>
            <span className="text-white text-sm font-medium">
              {isPlaying ? 'Playing' : 'Paused'}
            </span>
          </div>
        </div>
      </div>

      {/* Mobile Touch Controls - Completely Isolated */}
      {isMobile && (
        <TouchControlsIsolated
          onSendKey={handleSendKey}
          isVisible={showTouchControls}
          onToggleVisibility={handleToggleVisibility}
        />
      )}

      {/* Controls Hint */}
      {!isMobile && (
        <div className="mt-4 text-center">
          <p className="text-white/70 text-sm">
            <span className="font-medium">Controls:</span> Arrow Keys (D-Pad) • Z (A) • X (B) • A (L) • S (R) • Enter (Start) • Shift (Select)
          </p>
        </div>
      )}
    </div>
  );
};

export default React.memo(EmulatorWrapper);