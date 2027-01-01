import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { RECORD_CUE_CHANNEL_ID, RECORD_CUE_NOTIFICATION_ID } from '@/constants/notificationActions';

const WEB_CUE_NOTES = [
  { frequency: 880, start: 0, duration: 0.08 },
  { frequency: 1174.66, start: 0.09, duration: 0.12 },
];

function playWebCue(): void {
  try {
    const scope = globalThis as unknown as {
      AudioContext?: new () => {
        currentTime: number;
        destination: unknown;
        close: () => Promise<void>;
        createGain: () => {
          gain: {
            setValueAtTime: (value: number, time: number) => void;
            exponentialRampToValueAtTime: (value: number, time: number) => void;
          };
          connect: (target: unknown) => void;
        };
        createOscillator: () => {
          type: string;
          frequency: { setValueAtTime: (value: number, time: number) => void };
          connect: (target: unknown) => void;
          start: (time: number) => void;
          stop: (time: number) => void;
        };
      };
      webkitAudioContext?: new () => {
        currentTime: number;
        destination: unknown;
        close: () => Promise<void>;
        createGain: () => {
          gain: {
            setValueAtTime: (value: number, time: number) => void;
            exponentialRampToValueAtTime: (value: number, time: number) => void;
          };
          connect: (target: unknown) => void;
        };
        createOscillator: () => {
          type: string;
          frequency: { setValueAtTime: (value: number, time: number) => void };
          connect: (target: unknown) => void;
          start: (time: number) => void;
          stop: (time: number) => void;
        };
      };
    };
    const AudioContextClass = scope.AudioContext ?? scope.webkitAudioContext;
    if (!AudioContextClass) {
      return;
    }

    const context = new AudioContextClass();
    const start = context.currentTime;
    for (const note of WEB_CUE_NOTES) {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(note.frequency, start + note.start);
      gain.gain.setValueAtTime(0.0001, start + note.start);
      gain.gain.exponentialRampToValueAtTime(0.18, start + note.start + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + note.start + note.duration);
      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.start(start + note.start);
      oscillator.stop(start + note.start + note.duration + 0.02);
    }

    setTimeout(() => {
      void context.close().catch(() => {});
    }, 400);
  } catch {}
}

export async function playRecordCue(): Promise<void> {
  if (Platform.OS === 'web') {
    playWebCue();

    return;
  }

  try {
    await Notifications.scheduleNotificationAsync({
      identifier: RECORD_CUE_NOTIFICATION_ID,
      content: {
        title: '',
        body: '',
        sound: true,
        data: { type: 'record-cue' },
      },
      trigger: { channelId: RECORD_CUE_CHANNEL_ID },
    });
  } catch {}
}
