import React, { useState } from 'react';
import { Play, Pause, RotateCcw, Volume2, VolumeX, Settings } from 'lucide-react';

interface ControlsProps {
  emulatorRef: any;
  isPlaying: boolean;
  onPause: () => void;
  onReset: () => void;
}

const Controls: React.FC<ControlsProps> = ({ emulatorRef, isPlaying, onPause, onReset }) => {
  const [volume, setVolume] = useState(1.0);
  const [isMuted, setIsMuted] = useState(false);

  const handleVolumeChange = (newVolume: number) => {
    setVolume(newVolume);
    if (emulatorRef && emulatorRef.audio) {
      emulatorRef.audio.masterVolume = isMuted ? 0 : newVolume;
    }
  };

  const toggleMute = () => {
    setIsMuted(!isMuted);
    if (emulatorRef && emulatorRef.audio) {
      emulatorRef.audio.masterVolume = !isMuted ? 0 : volume;
    }
  };

  const DPadButton: React.FC<{ direction: string; onPress: () => void; onRelease: () => void }> = ({ 
    direction, onPress, onRelease 
  }) => (
    <button
      className="w-12 h-12 bg-white/10 hover:bg-white/20 rounded-lg flex items-center justify-center transition-colors touch-none select-none"
      onMouseDown={onPress}
      onMouseUp={onRelease}
      onMouseLeave={onRelease}
      onTouchStart={onPress}
      onTouchEnd={onRelease}
    >
      <span className="text-white font-bold text-lg">{direction}</span>
    </button>
  );

  const ActionButton: React.FC<{ label: string; onPress: () => void; onRelease: () => void }> = ({ 
    label, onPress, onRelease 
  }) => (
    <button
      className="w-12 h-12 bg-white/10 hover:bg-white/20 rounded-full flex items-center justify-center transition-colors touch-none select-none"
      onMouseDown={onPress}
      onMouseUp={onRelease}
      onMouseLeave={onRelease}
      onTouchStart={onPress}
      onTouchEnd={onRelease}
    >
      <span className="text-white font-bold">{label}</span>
    </button>
  );

  const pressButton = (button: string) => {
    if (emulatorRef && emulatorRef.keypad) {
      emulatorRef.keypad.pressButton(emulatorRef.keypad[button]);
    }
  };

  const releaseButton = (button: string) => {
    if (emulatorRef && emulatorRef.keypad) {
      emulatorRef.keypad.releaseButton(emulatorRef.keypad[button]);
    }
  };

  return (
    <div className="space-y-6">
      {/* Playback Controls */}
      <div className="bg-white/10 backdrop-blur-md rounded-xl p-4">
        <h3 className="text-white font-semibold mb-4">Playback</h3>
        <div className="flex space-x-2">
          <button
            onClick={onPause}
            className="flex-1 flex items-center justify-center space-x-2 bg-green-500 hover:bg-green-600 text-white py-2 px-4 rounded-lg transition-colors"
          >
            {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            <span>{isPlaying ? 'Pause' : 'Play'}</span>
          </button>
          <button
            onClick={onReset}
            className="p-2 bg-white/10 hover:bg-white/20 rounded-lg transition-colors"
            title="Reset"
          >
            <RotateCcw className="w-4 h-4 text-white" />
          </button>
        </div>
      </div>

      {/* Audio Controls */}
      <div className="bg-white/10 backdrop-blur-md rounded-xl p-4">
        <h3 className="text-white font-semibold mb-4">Audio</h3>
        <div className="space-y-3">
          <div className="flex items-center space-x-2">
            <button
              onClick={toggleMute}
              className="p-2 bg-white/10 hover:bg-white/20 rounded-lg transition-colors"
            >
              {isMuted ? <VolumeX className="w-4 h-4 text-white" /> : <Volume2 className="w-4 h-4 text-white" />}
            </button>
            <input
              type="range"
              min="0"
              max="1"
              step="0.1"
              value={volume}
              onChange={(e) => handleVolumeChange(parseFloat(e.target.value))}
              className="flex-1 h-2 bg-white/20 rounded-lg appearance-none cursor-pointer"
            />
          </div>
        </div>
      </div>

      {/* On-Screen Controls */}
      <div className="bg-white/10 backdrop-blur-md rounded-xl p-4">
        <h3 className="text-white font-semibold mb-4">Touch Controls</h3>
        
        {/* D-Pad */}
        <div className="mb-6">
          <p className="text-white/70 text-sm mb-2">D-Pad</p>
          <div className="grid grid-cols-3 gap-1 w-fit mx-auto">
            <div></div>
            <DPadButton 
              direction="↑" 
              onPress={() => pressButton('UP')} 
              onRelease={() => releaseButton('UP')} 
            />
            <div></div>
            <DPadButton 
              direction="←" 
              onPress={() => pressButton('LEFT')} 
              onRelease={() => releaseButton('LEFT')} 
            />
            <div className="w-12 h-12"></div>
            <DPadButton 
              direction="→" 
              onPress={() => pressButton('RIGHT')} 
              onRelease={() => releaseButton('RIGHT')} 
            />
            <div></div>
            <DPadButton 
              direction="↓" 
              onPress={() => pressButton('DOWN')} 
              onRelease={() => releaseButton('DOWN')} 
            />
            <div></div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="mb-6">
          <p className="text-white/70 text-sm mb-2">Action Buttons</p>
          <div className="flex justify-center space-x-4">
            <ActionButton 
              label="B" 
              onPress={() => pressButton('B')} 
              onRelease={() => releaseButton('B')} 
            />
            <ActionButton 
              label="A" 
              onPress={() => pressButton('A')} 
              onRelease={() => releaseButton('A')} 
            />
          </div>
        </div>

        {/* Shoulder Buttons */}
        <div className="mb-6">
          <p className="text-white/70 text-sm mb-2">Shoulder Buttons</p>
          <div className="flex justify-center space-x-4">
            <ActionButton 
              label="L" 
              onPress={() => pressButton('L')} 
              onRelease={() => releaseButton('L')} 
            />
            <ActionButton 
              label="R" 
              onPress={() => pressButton('R')} 
              onRelease={() => releaseButton('R')} 
            />
          </div>
        </div>

        {/* Start/Select */}
        <div>
          <p className="text-white/70 text-sm mb-2">System</p>
          <div className="flex justify-center space-x-2">
            <button
              className="px-4 py-2 bg-white/10 hover:bg-white/20 rounded-lg text-white text-sm transition-colors touch-none select-none"
              onMouseDown={() => pressButton('SELECT')}
              onMouseUp={() => releaseButton('SELECT')}
              onMouseLeave={() => releaseButton('SELECT')}
              onTouchStart={() => pressButton('SELECT')}
              onTouchEnd={() => releaseButton('SELECT')}
            >
              SELECT
            </button>
            <button
              className="px-4 py-2 bg-white/10 hover:bg-white/20 rounded-lg text-white text-sm transition-colors touch-none select-none"
              onMouseDown={() => pressButton('START')}
              onMouseUp={() => releaseButton('START')}
              onMouseLeave={() => releaseButton('START')}
              onTouchStart={() => pressButton('START')}
              onTouchEnd={() => releaseButton('START')}
            >
              START
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Controls;