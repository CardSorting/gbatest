import React from 'react';

interface ControlsProps {
  emulatorRef: any;
  isPlaying: boolean;
  onPause: () => void;
  onReset: () => void;
}

const Controls: React.FC<ControlsProps> = () => {
  return (
    <div className="space-y-6">
    </div>
  );
};

export default Controls;