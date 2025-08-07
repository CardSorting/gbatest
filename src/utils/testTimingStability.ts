// Utility to test timing stability and debug double speed issues
import React from 'react';

export interface TimingTestResult {
  isStable: boolean;
  frameRate: number;
  audioLatency: number;
  issues: string[];
}

export class TimingStabilityTester {
  private frameCount = 0;
  private lastFrameTime = 0;
  private frameRates: number[] = [];
  private audioContext: AudioContext | null = null;

  constructor() {
    this.reset();
  }

  reset() {
    this.frameCount = 0;
    this.lastFrameTime = 0;
    this.frameRates = [];
  }

  // Getter for frame count
  getFrameCount(): number {
    return this.frameCount;
  }

  // Test frame rate stability
  testFrameRate(currentTime: number): number {
    if (this.lastFrameTime > 0) {
      const frameTime = currentTime - this.lastFrameTime;
      const frameRate = 1000 / frameTime; // FPS
      this.frameRates.push(frameRate);
      
      // Keep only last 60 frames for average
      if (this.frameRates.length > 60) {
        this.frameRates.shift();
      }
    }
    
    this.lastFrameTime = currentTime;
    this.frameCount++;
    
    return this.getAverageFrameRate();
  }

  getAverageFrameRate(): number {
    if (this.frameRates.length === 0) return 0;
    return this.frameRates.reduce((a, b) => a + b, 0) / this.frameRates.length;
  }

  // Test audio context stability
  async testAudioStability(): Promise<number> {
    try {
      if (!this.audioContext) {
        this.audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
      }
      
      if (this.audioContext.state === 'suspended') {
        await this.audioContext.resume();
      }
      
      return this.audioContext.baseLatency || 0;
    } catch (error) {
      console.warn('Audio stability test failed:', error);
      return 0;
    }
  }

  // Comprehensive timing test
  async runTimingTest(): Promise<TimingTestResult> {
    const issues: string[] = [];
    
    // Test frame rate
    const avgFrameRate = this.getAverageFrameRate();
    if (avgFrameRate > 65) {
      issues.push(`Frame rate too high: ${avgFrameRate.toFixed(2)} FPS (expected ~60)`);
    } else if (avgFrameRate < 55) {
      issues.push(`Frame rate too low: ${avgFrameRate.toFixed(2)} FPS (expected ~60)`);
    }
    
    // Test audio latency
    const audioLatency = await this.testAudioStability();
    if (audioLatency > 0.1) {
      issues.push(`High audio latency: ${(audioLatency * 1000).toFixed(2)}ms`);
    }
    
    return {
      isStable: issues.length === 0,
      frameRate: avgFrameRate,
      audioLatency: audioLatency * 1000,
      issues
    };
  }

  // Log timing information for debugging
  logTimingInfo(emulator: any) {
    if (import.meta.env.DEV) {
      console.group('🎯 Timing Stability Test');
      console.log('Frame Rate:', this.getAverageFrameRate().toFixed(2), 'FPS');
      console.log('Frame Count:', this.frameCount);
      console.log('Emulator State:', {
        isPlaying: emulator?.isPlaying?.() || 'unknown',
        hasAudio: !!emulator?.enableAudio,
        hasVideo: !!emulator?.canvas
      });
      console.groupEnd();
    }
  }
}

// Global timing tester instance
export const timingTester = new TimingStabilityTester();

// Hook to monitor timing in development
export function useTimingMonitor(emulator: any, isPlaying: boolean) {
  React.useEffect(() => {
    if (!import.meta.env.DEV || !emulator || !isPlaying) return;
    
    const interval = setInterval(() => {
      timingTester.logTimingInfo(emulator);
      
      // Run comprehensive test every 10 seconds
      if (timingTester.getFrameCount() % 600 === 0) {
        timingTester.runTimingTest().then(result => {
          if (!result.isStable) {
            console.warn('⚠️ Timing stability issues detected:', result.issues);
          }
        });
      }
    }, 1000);
    
    return () => clearInterval(interval);
  }, [emulator, isPlaying]);
}
