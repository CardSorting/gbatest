import React, { useState, useCallback, useRef, useMemo } from 'react';
import { Volume2, VolumeX } from './icons';
import MGBAEmulatorCore, { MGBAEmulatorCoreRef } from './MGBAEmulatorCore';
import TouchControlsIsolated from './TouchControlsIsolated';

interface EmulatorWrapperProps {
  romData: ArrayBuffer;
  romName: string;
  onEmulatorReady: (emulator: any) => void;
  isPlaying: boolean;
  onInGameSave?: () => void;
}

const EmulatorWrapper: React.FC<EmulatorWrapperProps> = ({ romData, romName, onEmulatorReady, isPlaying, onInGameSave }) => {
  const emulatorRef = useRef<MGBAEmulatorCoreRef>(null);
  const [isMuted, setIsMuted] = useState(false);
  const [showTouchControls, setShowTouchControls] = useState(true);
  const audioContextRef = useRef<AudioContext | null>(null);
  
  // COMPREHENSIVE DEBUG LOGGING
  const renderCountRef = useRef(0);
  const componentIdRef = useRef(`EmulatorWrapper-${Math.random().toString(36).substr(2, 9)}`);
  renderCountRef.current++;
  
  console.group(`🎯 ${componentIdRef.current} - RENDER #${renderCountRef.current}`);
  console.log('Props:', { 
    romDataLength: romData?.byteLength || 0,
    isPlaying,
    hasOnEmulatorReady: !!onEmulatorReady,
    onEmulatorReadyRef: onEmulatorReady?.toString().slice(0, 50) + '...'
  });
  console.log('State:', { 
    isMuted, 
    showTouchControls,
    hasEmulatorRef: !!emulatorRef.current,
    hasAudioContext: !!audioContextRef.current
  });
  
  // Track prop changes
  const prevPropsRef = useRef<EmulatorWrapperProps | null>(null);
  if (prevPropsRef.current) {
    if (prevPropsRef.current.romData !== romData) {
      console.warn('🔄 EmulatorWrapper: romData REFERENCE changed!');
    }
    if (prevPropsRef.current.isPlaying !== isPlaying) {
      console.warn('🔄 EmulatorWrapper: isPlaying changed', { 
        prev: prevPropsRef.current.isPlaying, 
        current: isPlaying 
      });
    }
    if (prevPropsRef.current.onEmulatorReady !== onEmulatorReady) {
      console.warn('🔄 EmulatorWrapper: onEmulatorReady REFERENCE changed!');
    }
  }
  prevPropsRef.current = { romData, romName, onEmulatorReady, isPlaying, onInGameSave };
  
  // Track state changes
  const prevStateRef = useRef({ isMuted, showTouchControls });
  if (prevStateRef.current.isMuted !== isMuted) {
    console.warn('🔄 EmulatorWrapper: isMuted changed', { 
      prev: prevStateRef.current.isMuted, 
      current: isMuted 
    });
  }
  if (prevStateRef.current.showTouchControls !== showTouchControls) {
    console.warn('🔄 EmulatorWrapper: showTouchControls changed', { 
      prev: prevStateRef.current.showTouchControls, 
      current: showTouchControls 
    });
  }
  prevStateRef.current = { isMuted, showTouchControls };
  
  console.groupEnd();

  // Detect mobile device
  const isMobile = useMemo(() => {
    return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent) ||
           (navigator.maxTouchPoints && navigator.maxTouchPoints > 2);
  }, []);

  // Handle emulator ready - called when EmulatorCore is ready
  const handleEmulatorReady = useCallback((emulator: any) => {
    console.log(`🎉 ${componentIdRef.current} - handleEmulatorReady called`);
    onEmulatorReady(emulator);
  }, [onEmulatorReady]);

  // Stable callback for sending keys from touch controls
  const handleSendKey = useCallback((action: 'keyDown' | 'keyUp', keyName: string) => {
    console.log(`🎮 ${componentIdRef.current} - handleSendKey:`, { action, keyName });
    if (emulatorRef.current) {
      emulatorRef.current.sendKey(action, keyName);
    } else {
      console.warn('❌ No emulator ref available for sendKey');
    }
  }, []);

  // Stable callback for toggling touch controls
  const handleToggleVisibility = useCallback(() => {
    console.log(`👆 ${componentIdRef.current} - handleToggleVisibility called`);
    setShowTouchControls(prev => {
      console.log(`🔄 Toggling showTouchControls from ${prev} to ${!prev}`);
      return !prev;
    });
  }, []);

  const handleInGameSave = useCallback(() => {
    onInGameSave?.();
  }, [onInGameSave]);

  const toggleMute = useCallback(async () => {
    console.log(`🔇 ${componentIdRef.current} - toggleMute called`, { isMuted });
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
    } else {
      console.warn('❌ No emulator available for toggleMute');
    }
  }, [isMuted]);

  return (
    <div className="relative">
      {/* mGBA Emulator Core - Completely Isolated */}
      <MGBAEmulatorCore 
        ref={emulatorRef}
        romData={romData}
        romName={romName}
        isPlaying={isPlaying}
        onReady={handleEmulatorReady}
        onInGameSave={handleInGameSave}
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

export default React.memo(EmulatorWrapper, (prevProps, nextProps) => {
  console.group('🔍 EmulatorWrapper React.memo comparison');
  console.log('Comparing props:', {
    prevRomDataLength: prevProps.romData?.byteLength || 0,
    nextRomDataLength: nextProps.romData?.byteLength || 0,
    prevIsPlaying: prevProps.isPlaying,
    nextIsPlaying: nextProps.isPlaying,
    prevOnEmulatorReady: prevProps.onEmulatorReady?.toString().slice(0, 50) + '...',
    nextOnEmulatorReady: nextProps.onEmulatorReady?.toString().slice(0, 50) + '...',
    prevOnInGameSave: prevProps.onInGameSave?.toString().slice(0, 50) + '...',
    nextOnInGameSave: nextProps.onInGameSave?.toString().slice(0, 50) + '...'
  });
  
  // Check if romData reference changed
  if (prevProps.romData !== nextProps.romData) {
    console.warn('❌ romData reference changed - will re-render');
    console.groupEnd();
    return false;
  }
  
  // Check if isPlaying changed
  if (prevProps.isPlaying !== nextProps.isPlaying) {
    console.warn('❌ isPlaying changed - will re-render');
    console.groupEnd();
    return false;
  }
  
  // Check if onEmulatorReady callback changed
  if (prevProps.onEmulatorReady !== nextProps.onEmulatorReady) {
    console.warn('❌ onEmulatorReady callback reference changed - will re-render');
    console.groupEnd();
    return false;
  }

  // Check if onInGameSave callback changed
  if (prevProps.onInGameSave !== nextProps.onInGameSave) {
    console.warn('❌ onInGameSave callback reference changed - will re-render');
    console.groupEnd();
    return false;
  }
  
  console.log('✅ Props are identical - skipping re-render');
  console.groupEnd();
  return true;
});
