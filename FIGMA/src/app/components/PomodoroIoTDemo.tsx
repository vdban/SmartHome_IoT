import { useState, useEffect } from 'react';
import { Play, Pause, RotateCcw } from 'lucide-react';
import { usePomodoroIoT } from '../hooks/usePomodoroIoT';
import { useLanguage } from '../contexts/LanguageContext';

export function PomodoroIoTDemo() {
  const { pomodoroState, isConnected, startTimer, pauseTimer, stopTimer } = usePomodoroIoT();
  const { t } = useLanguage();
  
  // Local state to manage custom input if needed, but primarily relying on IoT state
  const [minutes, setMinutes] = useState(25);

  const handleStart = () => {
    // Send command to ESP32 via AWS IoT Core
    startTimer(minutes);
  };

  const handlePause = () => {
    pauseTimer();
  };

  const handleReset = () => {
    stopTimer();
  };

  // Tính toán thời gian hiển thị từ IoT Core (tính bằng giây)
  const displayMinutes = Math.floor(pomodoroState.timeLeft / 60);
  const displaySeconds = pomodoroState.timeLeft % 60;

  return (
    <div className="p-8 max-w-xl mx-auto space-y-8 bg-card rounded-xl border shadow-sm">
      <div className="text-center">
        <h2 className="text-3xl font-bold mb-2">AWS IoT Pomodoro</h2>
        <div className="flex items-center justify-center gap-2">
          <div className={`w-3 h-3 rounded-full ${isConnected ? 'bg-green-500' : 'bg-red-500'}`}></div>
          <span className="text-sm text-muted-foreground">
            {isConnected ? 'Connected to AWS IoT Core' : 'Disconnected'}
          </span>
        </div>
      </div>

      <div className="text-center">
        <div className="text-7xl font-bold tabular-nums mb-4">
          {String(displayMinutes).padStart(2, '0')}:{String(displaySeconds).padStart(2, '0')}
        </div>
        <p className="text-lg font-medium text-primary uppercase tracking-widest">
          {pomodoroState.state}
        </p>
        <p className="text-sm text-muted-foreground mt-2">
          Cycles completed: {pomodoroState.focusCycles}
        </p>
      </div>

      <div className="flex justify-center gap-4">
        {pomodoroState.state === 'IDLE' || pomodoroState.state === 'PAUSED' ? (
          <button onClick={handleStart} className="flex items-center gap-2 px-6 py-3 bg-primary text-primary-foreground rounded-full hover:opacity-90 transition">
            <Play size={20} /> Start
          </button>
        ) : (
          <button onClick={handlePause} className="flex items-center gap-2 px-6 py-3 bg-yellow-500 text-white rounded-full hover:opacity-90 transition">
            <Pause size={20} /> Pause
          </button>
        )}
        <button onClick={handleReset} className="flex items-center gap-2 px-6 py-3 bg-secondary text-secondary-foreground rounded-full hover:opacity-90 transition">
          <RotateCcw size={20} /> Reset
        </button>
      </div>
      
      <div className="mt-8 text-sm text-muted-foreground text-center">
        <p>This component communicates directly with your ESP32 via AWS IoT Core MQTT over WebSockets.</p>
        <p>Make sure you have configured <code>aws-exports.js</code> and setup Cognito Identity Pool.</p>
      </div>
    </div>
  );
}
