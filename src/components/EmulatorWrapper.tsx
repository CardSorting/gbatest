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
  
  // COMPREHENSIVE RENDER DEBUGGING  
  const renderCountRef = useRef(0);
  const componentIdRef = useRef(`EmulatorWrapper-${Math.random().toString(36).substr(2, 5)}`);
  const prevPropsRef = useRef({ romData, romName, onEmulatorReady, isPlaying, onInGameSave });
  const prevStateRef = useRef({ isMuted, showTouchControls });
  
  renderCountRef.current++;
  
  if (import.meta.env.DEV) {
    // Track what caused this render
    let renderCauses = [];
    if (prevPropsRef.current.romData !== romData) renderCauses.push('romData ref changed');
    if (prevPropsRef.current.romName !== romName) renderCauses.push('romName changed');
    if (prevPropsRef.current.onEmulatorReady !== onEmulatorReady) renderCauses.push('onEmulatorReady ref changed');
    if (prevPropsRef.current.isPlaying !== isPlaying) renderCauses.push('isPlaying changed');
    if (prevPropsRef.current.onInGameSave !== onInGameSave) renderCauses.push('onInGameSave ref changed');
    if (prevStateRef.current.isMuted !== isMuted) renderCauses.push('isMuted changed');
    if (prevStateRef.current.showTouchControls !== showTouchControls) renderCauses.push('showTouchControls changed');
    
    const renderCause = renderCauses.length > 0 ? renderCauses.join(', ') : 
                       renderCountRef.current === 1 ? 'initial render' : 'unknown trigger';
    
    console.group(`🎯 ${componentIdRef.current} - RENDER #${renderCountRef.current}`);
    console.log(`📍 Render Cause: ${renderCause}`);
    console.log(`📊 Props:`, { 
      romDataLength: romData?.byteLength || 0,
      romName,
      isPlaying,
      hasOnEmulatorReady: !!onEmulatorReady,
      hasOnInGameSave: !!onInGameSave
    });
    console.log(`📊 State:`, { isMuted, showTouchControls });
    console.groupEnd();
    
    prevPropsRef.current = { romData, romName, onEmulatorReady, isPlaying, onInGameSave };
    prevStateRef.current = { isMuted, showTouchControls };
  }

  // Detect mobile device
  const isMobile = useMemo(() => {
    return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent) ||
           (navigator.maxTouchPoints && navigator.maxTouchPoints > 2);
  }, []);

  // Handle emulator ready - called when EmulatorCore is ready
  const handleEmulatorReady = useCallback((emulator: any) => {
    if (import.meta.env.DEV) {
      console.log('🎉 EmulatorWrapper - handleEmulatorReady called');
    }
    onEmulatorReady(emulator);
  }, [onEmulatorReady]);

  // Stable callback for sending keys from touch controls
  const handleSendKey = useCallback((action: 'keyDown' | 'keyUp', keyName: string) => {
    if (emulatorRef.current) {
      emulatorRef.current.sendKey(action, keyName);
    } else if (import.meta.env.DEV) {
      console.warn('❌ No emulator ref available for sendKey');
    }
  }, []);

  // Stable callback for toggling touch controls
  const handleToggleVisibility = useCallback(() => {
    setShowTouchControls(prev => !prev);
  }, []);

  const handleInGameSave = useCallback(() => {
    onInGameSave?.();
  }, [onInGameSave]);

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
    } else if (import.meta.env.DEV) {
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
            <span className="font-medium">Controls:</span> Arrow Keys (D-Pad) • Z (A) • X (B) • Q (L) • W (R) • Enter (Start) • Shift (Select)
          </p>
        </div>
      )}
    </div>
  );
};

export default React.memo(EmulatorWrapper, (prevProps, nextProps) => {
  if (import.meta.env.DEV) {
    console.log('🔍 EmulatorWrapper React.memo comparison');
  }
  
  // Check if romData reference changed
  if (prevProps.romData !== nextProps.romData) {
    if (import.meta.env.DEV) {
      console.log('❌ romData reference changed - will re-render');
    }
    return false;
  }
  
  // Check if isPlaying changed
  if (prevProps.isPlaying !== nextProps.isPlaying) {
    if (import.meta.env.DEV) {
      console.log('❌ isPlaying changed - will re-render');
    }
    return false;
  }
  
  // Check if onEmulatorReady callback changed
  if (prevProps.onEmulatorReady !== nextProps.onEmulatorReady) {
    if (import.meta.env.DEV) {
      console.log('❌ onEmulatorReady callback reference changed - will re-render');
    }
    return false;
  }

  // Check if onInGameSave callback changed
  if (prevProps.onInGameSave !== nextProps.onInGameSave) {
    if (import.meta.env.DEV) {
      console.log('❌ onInGameSave callback reference changed - will re-render');
    }
    return false;
  }
  
  if (import.meta.env.DEV) {
    console.log('✅ Props are identical - skipping re-render');
  }
  return true;
});
