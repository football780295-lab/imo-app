
import React, { useState, useRef, useEffect } from 'react';
import { Profile, Message } from '../types';
import { geminiService } from '../services/geminiService';

interface ChatWindowProps {
  profile: Profile;
  messages: Message[];
  onSendMessage: (text: string) => void;
  onCall: (type: 'audio' | 'video') => void;
  onBack: () => void;
}

const ChatWindow: React.FC<ChatWindowProps> = ({ profile, messages, onSendMessage, onCall, onBack }) => {
  const [inputText, setInputText] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isTyping]);

  const handleSend = async () => {
    if (!inputText.trim()) return;
    const currentInput = inputText;
    setInputText('');
    onSendMessage(currentInput);
    
    setIsTyping(true);
    try {
      const response = await geminiService.getChatResponse(profile, currentInput);
      onSendMessage(response);
    } finally {
      setIsTyping(false);
    }
  };

  return (
    <div className="flex flex-col h-full bg-[#f0f2f5] md:max-w-md md:mx-auto">
      {/* Header */}
      <header className="imo-blue safe-top text-white px-4 pb-3 pt-3 flex items-center justify-between shadow-md z-10 shrink-0">
        <div className="flex items-center">
          <button onClick={onBack} className="p-2 -ml-2 btn-active">
            <i className="fas fa-arrow-left"></i>
          </button>
          <div className="relative ml-2">
            <img src={profile.avatar} alt={profile.name} className="w-10 h-10 rounded-full border border-white/30 object-cover" />
            {profile.isOnline && <div className="absolute bottom-0 right-0 w-3 h-3 bg-green-500 rounded-full border-2 border-white"></div>}
          </div>
          <div className="ml-3 min-w-0">
            <h2 className="font-bold text-sm leading-tight truncate w-32">{profile.name}</h2>
            <p className="text-[10px] text-blue-100 font-bold uppercase tracking-wider">{profile.isOnline ? 'Online' : 'Active recently'}</p>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <button onClick={() => onCall('audio')} className="w-10 h-10 flex items-center justify-center btn-active bg-white/10 rounded-full">
            <i className="fas fa-phone-alt text-sm"></i>
          </button>
          <button onClick={() => onCall('video')} className="w-10 h-10 flex items-center justify-center btn-active bg-white/10 rounded-full">
            <i className="fas fa-video text-sm"></i>
          </button>
        </div>
      </header>

      {/* Messages */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-4 no-scrollbar scroll-container">
        {messages.map((msg) => (
          <div key={msg.id} className={`flex ${msg.senderId === 'me' ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-[85%] rounded-[1.25rem] p-3.5 shadow-sm animate-fade-in ${
              msg.senderId === 'me' 
              ? 'bg-[#dcf8c6] text-gray-800 rounded-tr-none' 
              : 'bg-white text-gray-800 rounded-tl-none'
            }`}>
              <p className="text-[15px] leading-tight font-medium">{msg.text}</p>
              <div className="text-[9px] text-gray-400 mt-1 text-right font-black">
                {msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </div>
            </div>
          </div>
        ))}
        {isTyping && (
          <div className="flex justify-start">
            <div className="bg-white rounded-full px-4 py-2 shadow-sm flex space-x-1 items-center border border-gray-100">
              <div className="w-1.5 h-1.5 bg-blue-400 rounded-full animate-bounce"></div>
              <div className="w-1.5 h-1.5 bg-blue-400 rounded-full animate-bounce delay-75"></div>
              <div className="w-1.5 h-1.5 bg-blue-400 rounded-full animate-bounce delay-150"></div>
            </div>
          </div>
        )}
      </div>

      {/* Input */}
      <div className="p-3 bg-white border-t border-gray-100 flex items-center gap-2 safe-bottom">
        <button onClick={() => fileInputRef.current?.click()} className="p-2 btn-active text-gray-400">
          <i className="fas fa-plus text-xl"></i>
          <input type="file" ref={fileInputRef} className="hidden" accept="image/*" />
        </button>
        <div className="flex-1 relative">
          <input
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            onKeyPress={(e) => e.key === 'Enter' && handleSend()}
            placeholder="Write messages..."
            className="w-full bg-gray-100 rounded-2xl py-2.5 px-4 focus:outline-none border border-transparent focus:border-blue-200 text-sm font-medium"
          />
        </div>
        <button 
          onClick={handleSend}
          disabled={!inputText.trim()}
          className={`w-10 h-10 flex items-center justify-center rounded-2xl transition-all btn-active ${
            inputText.trim() ? 'imo-blue text-white shadow-lg' : 'text-gray-300 bg-gray-100'
          }`}
        >
          <i className="fas fa-paper-plane text-sm"></i>
        </button>
      </div>
    </div>
  );
};

export default ChatWindow;
