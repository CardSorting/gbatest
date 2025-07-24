import { useCallback } from 'react';

import { useEmulatorContext, useRunningContext } from '../context.tsx';

export const useQuitGame = () => {
  const { emulator } = useEmulatorContext();
  const { isRunning, setIsRunning } = useRunningContext();

  const quitGame = useCallback(() => {
    if (isRunning) {
      emulator?.quitGame();
    }
    setIsRunning(false);
  }, [emulator, isRunning, setIsRunning]);

  return quitGame;
};
