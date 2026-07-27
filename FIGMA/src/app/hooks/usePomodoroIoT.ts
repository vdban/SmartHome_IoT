import { useState, useEffect } from 'react';
import { Amplify } from 'aws-amplify';
import { AWSIoTProvider } from '@aws-amplify/pubsub';
import awsmobile from '../../aws-exports';

// Configure Amplify
Amplify.configure({
  Auth: {
    identityPoolId: awsmobile.aws_cognito_identity_pool_id,
    region: awsmobile.aws_cognito_region,
  }
});

// Add IoT Provider
Amplify.addPluggable(new AWSIoTProvider({
  aws_pubsub_region: awsmobile.aws_project_region,
  aws_pubsub_endpoint: `wss://${awsmobile.aws_iot_endpoint}/mqtt`,
}));

export const usePomodoroIoT = () => {
  const [pomodoroState, setPomodoroState] = useState({
    timeLeft: 0,
    state: 'IDLE',
    focusCycles: 0
  });
  const [isConnected, setIsConnected] = useState(false);

  useEffect(() => {
    let subscription;
    const connectToIoT = async () => {
      try {
        console.log('Connecting to AWS IoT...');
        subscription = Amplify.PubSub.subscribe('smarthome/pomodoro/status').subscribe({
          next: data => {
            console.log('Message received', data);
            // Assuming data is like { timeLeft: 1500, state: 'FOCUS', cycles: 1 }
            setPomodoroState({
              timeLeft: data.value.timeLeft,
              state: data.value.state,
              focusCycles: data.value.cycles || 0
            });
            setIsConnected(true);
          },
          error: error => {
            console.error('Error subscribing to IoT', error);
            setIsConnected(false);
          },
          complete: () => {
            console.log('Done subscribing');
          },
        });
        
        // Cập nhật trạng thái kết nối
        setIsConnected(true);
      } catch (err) {
        console.error('Connection failed:', err);
        setIsConnected(false);
      }
    };

    connectToIoT();

    return () => {
      if (subscription) {
        subscription.unsubscribe();
      }
    };
  }, []);

  const sendCommand = async (command, duration = null) => {
    let payload = command;
    if (duration !== null) {
      payload = `${command}:${duration}`;
    }
    
    try {
      await Amplify.PubSub.publish('smarthome/pomodoro/command', payload);
      console.log('Command sent:', payload);
    } catch (err) {
      console.error('Error sending command:', err);
    }
  };

  const startTimer = (minutes) => sendCommand('START', minutes);
  const stopTimer = () => sendCommand('STOP');
  const pauseTimer = () => sendCommand('PAUSE');
  const resumeTimer = () => sendCommand('RESUME');

  return {
    pomodoroState,
    isConnected,
    startTimer,
    stopTimer,
    pauseTimer,
    resumeTimer,
    sendCommand
  };
};
