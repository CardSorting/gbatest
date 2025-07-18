import React, { useState } from 'react';
import { Play, Pause, RotateCcw, Volume2, VolumeX } from './icons';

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

    </div>
  );
};

export default Controls;