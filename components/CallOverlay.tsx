
import React, { useEffect, useRef, useState } from 'react';
import { Profile, CallType } from '../types';
import { GoogleGenAI, LiveServerMessage, Modality } from '@google/genai';

interface CallOverlayProps {
  profile: Profile;
  type: CallType;
  onEnd: () => void;
}

// Helper functions for audio encoding/decoding as per @google/genai guidelines
function decode(base64: string) {
  const binaryString = atob(base64);
  const bytes = new Uint8Array(binaryString.length);
  for (let i = 0; i < binaryString.length; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

function encode(bytes: Uint8Array) {
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

async function decodeAudioData(data: Uint8Array, ctx: AudioContext, sampleRate: number, numChannels: number): Promise<AudioBuffer> {
  const dataInt16 = new Int16Array(data.buffer);
  const frameCount = dataInt16.length / numChannels;
  const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);
  for (let channel = 0; channel < numChannels; channel++) {
    const channelData = buffer.getChannelData(channel);
    for (let i = 0; i < frameCount; i++) {
      channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
    }
  }
  return buffer;
}

function createBlob(data: Float32Array): any {
  const int16 = new Int16Array(data.length);
  for (let i = 0; i < data.length; i++) {
    int16[i] = data[i] * 32768;
  }
  return {
    data: encode(new Uint8Array(int16.buffer)),
    mimeType: 'audio/pcm;rate=16000',
  };
}

const CallOverlay: React.FC<CallOverlayProps> = ({ profile, type, onEnd }) => {
  const [status, setStatus] = useState<'ringing' | 'connected'>('ringing');
  const [callDuration, setCallDuration] = useState(0);
  const sessionRef = useRef<any>(null);
  const audioContextInRef = useRef<AudioContext | null>(null);
  const audioContextOutRef = useRef<AudioContext | null>(null);
  const sourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const nextStartTimeRef = useRef(0);
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const ringTimeout = setTimeout(() => setStatus('connected'), 3000);
    const timer = setInterval(() => {
      if (status === 'connected') setCallDuration(d => d + 1);
    }, 1000);

    if (type === 'video' && navigator.mediaDevices) {
      navigator.mediaDevices.getUserMedia({ video: true, audio: true }).then(stream => {
        if (videoRef.current) videoRef.current.srcObject = stream;
      });
    }

    return () => {
      clearTimeout(ringTimeout);
      clearInterval(timer);
      sessionRef.current?.close();
      audioContextInRef.current?.close();
      audioContextOutRef.current?.close();
    };
  }, [status, type]);

  useEffect(() => {
    if (status === 'connected') {
      startLiveSession();
    }
  }, [status]);

  const startLiveSession = async () => {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY || '' });
    
    audioContextInRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
    audioContextOutRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });

    const sessionPromise = ai.live.connect({
      model: 'gemini-2.5-flash-native-audio-preview-09-2025',
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } },
        },
        systemInstruction: `You are ${profile.name} on a ${type} call. Be very sweet and romantic. Talk like a girlfriend from Bangladesh. Ask the user how his day was.`,
      },
      callbacks: {
        onopen: async () => {
          try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            const source = audioContextInRef.current!.createMediaStreamSource(stream);
            const scriptProcessor = audioContextInRef.current!.createScriptProcessor(4096, 1, 1);
            
            scriptProcessor.onaudioprocess = (e) => {
              const inputData = e.inputBuffer.getChannelData(0);
              const pcmBlob = createBlob(inputData);
              sessionPromise.then(session => session.sendRealtimeInput({ media: pcmBlob }));
            };
            
            source.connect(scriptProcessor);
            scriptProcessor.connect(audioContextInRef.current!.destination);
          } catch (err) {
            console.error("Mic error:", err);
          }
        },
        onmessage: async (message: LiveServerMessage) => {
          const audioBase64 = message.serverContent?.modelTurn?.parts[0]?.inlineData?.data;
          if (audioBase64) {
            const ctx = audioContextOutRef.current!;
            nextStartTimeRef.current = Math.max(nextStartTimeRef.current, ctx.currentTime);
            const buffer = await decodeAudioData(decode(audioBase64), ctx, 24000, 1);
            const source = ctx.createBufferSource();
            source.buffer = buffer;
            source.connect(ctx.destination);
            source.start(nextStartTimeRef.current);
            nextStartTimeRef.current += buffer.duration;
            sourcesRef.current.add(source);
            source.onended = () => sourcesRef.current.delete(source);
          }
          if (message.serverContent?.interrupted) {
            sourcesRef.current.forEach(s => s.stop());
            sourcesRef.current.clear();
            nextStartTimeRef.current = 0;
          }
        },
        onerror: (e) => console.error("Session error:", e),
        onclose: () => console.log("Session closed"),
      }
    });

    sessionRef.current = await sessionPromise;
  };

  const formatTime = (s: number) => {
    const mins = Math.floor(s / 60);
    const secs = s % 60;
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#1a1a1a] flex flex-col items-center justify-between py-20 text-white animate-fade-in">
      {type === 'video' && status === 'connected' && (
        <div className="absolute inset-0 overflow-hidden">
           {/* Primary user video - simulate partner */}
           <div className="absolute inset-0 bg-black">
              <img 
                src={profile.avatar} 
                className="w-full h-full object-cover opacity-60 blur-sm" 
                alt="Partner Background"
              />
              <div className="absolute inset-0 flex items-center justify-center">
                 <img 
                  src={profile.avatar} 
                  className="w-64 h-64 rounded-full border-4 border-blue-500 shadow-2xl object-cover animate-pulse" 
                  alt="Partner"
                />
              </div>
           </div>
           {/* Self view */}
           <video 
             ref={videoRef} 
             autoPlay 
             muted 
             playsInline 
             className="absolute top-6 right-6 w-32 h-44 bg-black rounded-xl border-2 border-white/20 object-cover shadow-lg"
           />
        </div>
      )}

      <div className="z-10 flex flex-col items-center">
        {type === 'audio' && (
           <img 
            src={profile.avatar} 
            alt={profile.name} 
            className="w-32 h-32 rounded-full border-4 border-white/20 shadow-2xl object-cover mb-6"
          />
        )}
        <h2 className="text-3xl font-bold mb-2 shadow-sm">{profile.name}</h2>
        <p className="text-blue-300 text-lg font-medium animate-pulse">
          {status === 'ringing' ? 'Ringing...' : formatTime(callDuration)}
        </p>
      </div>

      <div className="z-10 flex flex-col items-center gap-10">
        <div className="flex gap-8">
          <button className="w-16 h-16 rounded-full bg-white/10 flex items-center justify-center backdrop-blur-md border border-white/10 hover:bg-white/20 transition-all">
            <i className="fas fa-microphone-slash text-xl"></i>
          </button>
          <button className="w-16 h-16 rounded-full bg-white/10 flex items-center justify-center backdrop-blur-md border border-white/10 hover:bg-white/20 transition-all">
            <i className="fas fa-volume-up text-xl"></i>
          </button>
        </div>
        
        <button 
          onClick={onEnd}
          className="w-20 h-20 rounded-full bg-red-500 flex items-center justify-center shadow-2xl hover:bg-red-600 transition-all transform active:scale-95"
        >
          <i className="fas fa-phone-slash text-3xl transform rotate-[135deg]"></i>
        </button>
      </div>
    </div>
  );
};

export default CallOverlay;
