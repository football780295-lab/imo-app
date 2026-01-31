
import React, { useState, useMemo, useRef, useEffect } from 'react';
import { Profile, Message, CallType } from './types';
import { ALL_PROFILES, INITIAL_GREETINGS } from './constants';
import ChatWindow from './components/ChatWindow';
import CallOverlay from './components/CallOverlay';

const getDailyProfiles = (profiles: Profile[], count: number) => {
  const dateStr = new Date().toISOString().split('T')[0];
  const seed = dateStr.split('-').reduce((acc, val) => acc + parseInt(val), 0);
  const shuffled = [...profiles].sort((a, b) => {
    const hashA = a.id.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0) + (seed * 13);
    const hashB = b.id.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0) + (seed * 13);
    return (hashA % 100) - (hashB % 100);
  });
  return shuffled.slice(0, count);
};

const SafeAvatar: React.FC<{ src: string; alt: string; className: string }> = ({ src, alt, className }) => {
  const [error, setError] = useState(false);
  const fallback = "https://images.unsplash.com/photo-1494790108377-be9c29b29330?q=80&w=400&h=400&auto=format&fit=crop";
  return (
    <img 
      src={error ? fallback : src} 
      alt={alt} 
      className={className} 
      onError={() => setError(true)}
    />
  );
};

const App: React.FC = () => {
  const [selectedProfile, setSelectedProfile] = useState<Profile | null>(null);
  const [chatHistory, setChatHistory] = useState<Record<string, Message[]>>({});
  const [activeCall, setActiveCall] = useState<{ type: CallType; profile: Profile } | null>(null);
  const [activeTab, setActiveTab] = useState<'chats' | 'contacts' | 'explore' | 'me'>('chats');
  const [myStatusImage, setMyStatusImage] = useState<string | null>(null);
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [showCopyAlert, setShowCopyAlert] = useState(false);
  const [customLink, setCustomLink] = useState(localStorage.getItem('marketing_link') || '');
  const [isEditingLink, setIsEditingLink] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const dailyProfiles = useMemo(() => getDailyProfiles(ALL_PROFILES, 15), []);

  useEffect(() => {
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    });
  }, []);

  const getValidShareUrl = () => {
    if (customLink && customLink.trim() !== '') return customLink;
    let url = window.location.href;
    if (url.startsWith('blob:') || url.includes('localhost') || url.includes('127.0.0.1')) {
      return "https://bondhu-chat.netlify.app"; 
    }
    return url.split('?')[0].split('#')[0];
  };

  const handleInstallClick = () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      deferredPrompt.userChoice.then((choiceResult: any) => {
        if (choiceResult.outcome === 'accepted') console.log('User accepted install');
        setDeferredPrompt(null);
      });
    } else {
      alert("ব্রাউজার মেনু থেকে 'Install App' ক্লিক করুন।");
    }
  };

  const handleShare = async () => {
    const shareUrl = getValidShareUrl();
    const shareData = {
      title: 'Bondhu - চ্যাট এবং ভিডিও কল',
      text: 'মেয়েদের সাথে সরাসরি চ্যাট এবং ভিডিও কল করার সেরা অ্যাপ!',
      url: shareUrl,
    };
    if (navigator.share) {
      try { await navigator.share(shareData); } catch (err) { copyToClipboard(shareUrl); }
    } else { copyToClipboard(shareUrl); }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text).then(() => {
      setShowCopyAlert(true);
      setTimeout(() => setShowCopyAlert(false), 2000);
    });
  };

  const saveCustomLink = () => {
    let link = customLink.trim();
    if (link && !link.startsWith('http')) link = 'https://' + link;
    setCustomLink(link);
    localStorage.setItem('marketing_link', link);
    setIsEditingLink(false);
    setShowCopyAlert(true);
    setTimeout(() => setShowCopyAlert(false), 2000);
  };

  const openChat = (profile: Profile) => {
    setSelectedProfile(profile);
    if (!chatHistory[profile.id]) {
      const initialMessage: Message = {
        id: Math.random().toString(),
        senderId: profile.id,
        text: INITIAL_GREETINGS[profile.id] || "Hello!",
        timestamp: new Date(),
        type: 'text'
      };
      setChatHistory(prev => ({ ...prev, [profile.id]: [initialMessage] }));
    }
  };

  const handleSendMessage = (text: string, isFromMe: boolean = true) => {
    if (!selectedProfile) return;
    const newMessage: Message = {
      id: Math.random().toString(),
      senderId: isFromMe ? 'me' : selectedProfile.id,
      text,
      timestamp: new Date(),
      type: 'text'
    };
    setChatHistory(prev => ({
      ...prev,
      [selectedProfile.id]: [...(prev[selectedProfile.id] || []), newMessage]
    }));
  };

  if (activeCall) {
    return <CallOverlay profile={activeCall.profile} type={activeCall.type} onEnd={() => setActiveCall(null)} />;
  }

  if (selectedProfile) {
    return (
      <ChatWindow 
        profile={selectedProfile} 
        messages={chatHistory[selectedProfile.id] || []}
        onSendMessage={(text) => handleSendMessage(text)}
        onBack={() => setSelectedProfile(null)}
        onCall={(type) => setActiveCall({ type, profile: selectedProfile })}
      />
    );
  }

  return (
    <div className="flex flex-col h-full bg-white md:max-w-md md:mx-auto shadow-2xl relative overflow-hidden">
      {/* Toast */}
      {showCopyAlert && (
        <div className="fixed top-24 left-1/2 -translate-x-1/2 z-[100] bg-black/90 backdrop-blur-md text-white px-6 py-3 rounded-2xl text-xs font-bold animate-bounce shadow-2xl">
           {isEditingLink ? "✨ লিঙ্ক সেভ হয়েছে!" : "🚀 লিঙ্ক কপি হয়েছে!"}
        </div>
      )}

      {/* Header */}
      <header className="imo-blue safe-top text-white px-4 pb-4 pt-4 md:pt-4 flex justify-between items-center shadow-md z-30 shrink-0">
        <h1 className="text-xl font-black tracking-tight italic">Bondhu</h1>
        <div className="flex gap-4 items-center">
          <button onClick={() => copyToClipboard(getValidShareUrl())} className="btn-active bg-white/20 p-2.5 rounded-full flex items-center justify-center">
            <i className="fas fa-link text-sm"></i>
          </button>
          <button onClick={handleShare} className="btn-active bg-white/20 p-2.5 rounded-full flex items-center justify-center">
            <i className="fas fa-share-alt text-sm"></i>
          </button>
        </div>
      </header>

      {/* Tab Nav */}
      <nav className="flex bg-white border-b border-gray-100 sticky top-0 z-20 shrink-0">
        {['Chats', 'Contacts', 'Explore'].map((tab) => (
          <button 
            key={tab}
            onClick={() => setActiveTab(tab.toLowerCase() as any)}
            className={`flex-1 py-4 text-xs font-black transition-all relative ${
              activeTab === tab.toLowerCase() ? 'imo-blue-text' : 'text-gray-400'
            }`}
          >
            {tab.toUpperCase()}
            {activeTab === tab.toLowerCase() && (
              <div className="absolute bottom-0 left-0 right-0 h-0.5 imo-blue"></div>
            )}
          </button>
        ))}
      </nav>

      {/* Content */}
      <main className="flex-1 overflow-y-auto bg-gray-50 no-scrollbar scroll-container">
        {/* Banner - Slightly Smaller Version */}
        <section className="bg-gradient-to-br from-blue-700 via-blue-500 to-indigo-600 p-4 m-3 rounded-[2rem] text-white shadow-lg relative overflow-hidden group">
            <div className="relative z-10">
                <div className="flex items-center gap-2 mb-1">
                   <span className="bg-white/20 px-2 py-0.5 rounded text-[7px] font-black uppercase tracking-widest">Live Now</span>
                </div>
                <h4 className="font-black text-lg mb-0.5">সরাসরি কথা বলুন</h4>
                <p className="text-[9px] text-blue-50 mb-3 opacity-90 leading-tight">আপনার পছন্দের মানুষের সাথে সরাসরি কল করুন।</p>
                <button onClick={handleInstallClick} className="btn-active bg-white text-blue-600 text-[9px] font-black px-5 py-2 rounded-xl shadow-md uppercase tracking-wider">
                    অ্যাপ ইন্সটল করুন
                </button>
            </div>
            <i className="fas fa-video absolute -right-4 -bottom-4 text-7xl text-white/10 group-hover:rotate-12 transition-transform duration-700"></i>
        </section>

        {/* Stories */}
        <div className="flex gap-4 p-4 overflow-x-auto no-scrollbar bg-white border-b border-gray-100">
          <div className="flex flex-col items-center gap-1.5 min-w-[70px]" onClick={() => fileInputRef.current?.click()}>
             <div className="w-16 h-16 rounded-full border-2 border-dashed border-blue-400 flex items-center justify-center bg-blue-50 overflow-hidden relative btn-active">
                {myStatusImage ? <img src={myStatusImage} className="w-full h-full object-cover" /> : <i className="fas fa-camera text-blue-400 text-xl"></i>}
                <div className="absolute bottom-0 right-0 bg-blue-500 w-5 h-5 rounded-full border-2 border-white flex items-center justify-center">
                   <i className="fas fa-plus text-[8px] text-white"></i>
                </div>
             </div>
             <span className="text-[9px] text-gray-500 font-black uppercase">My Story</span>
             <input type="file" ref={fileInputRef} onChange={(e) => {
                const f = e.target.files?.[0];
                if(f) {
                  const r = new FileReader();
                  r.onload = () => setMyStatusImage(r.result as string);
                  r.readAsDataURL(f);
                }
             }} className="hidden" accept="image/*" />
          </div>
          {dailyProfiles.map(p => (
            <div key={p.id} className="flex flex-col items-center gap-1.5 min-w-[70px]">
               <div className="w-16 h-16 rounded-full border-2 border-blue-500 p-0.5 bg-white btn-active">
                  <SafeAvatar src={p.avatar} alt="story" className="w-full h-full rounded-full object-cover" />
               </div>
               <span className="text-[9px] text-gray-700 font-bold truncate w-16 text-center">{p.name.split(' ')[0]}</span>
            </div>
          ))}
        </div>

        {/* List */}
        <div className="bg-white">
            {dailyProfiles.map((profile) => {
              const lastMsg = chatHistory[profile.id]?.[chatHistory[profile.id].length - 1];
              return (
                <div 
                  key={profile.id}
                  onClick={() => openChat(profile)}
                  className="flex items-center p-4 active:bg-gray-100 border-b border-gray-50 transition-colors"
                >
                  <div className="relative shrink-0">
                    <SafeAvatar src={profile.avatar} alt={profile.name} className="w-14 h-14 rounded-full object-cover shadow-sm border border-gray-100" />
                    {profile.isOnline && <div className="absolute bottom-0.5 right-0.5 w-3.5 h-3.5 bg-green-500 rounded-full border-2 border-white"></div>}
                  </div>
                  <div className="ml-4 flex-1 min-w-0">
                    <div className="flex justify-between items-baseline mb-0.5">
                      <h3 className="font-bold text-gray-800 text-sm truncate">{profile.name}</h3>
                      <span className="text-[9px] font-bold text-gray-400 shrink-0 uppercase tracking-tighter">
                        {lastMsg ? 'Just now' : 'Online'}
                      </span>
                    </div>
                    <div className="flex justify-between items-center gap-2">
                       <p className="text-xs text-gray-500 truncate">
                        {lastMsg ? lastMsg.text : profile.status}
                      </p>
                      {!lastMsg && <i className="fas fa-video text-blue-300 text-[10px]"></i>}
                    </div>
                  </div>
                </div>
              );
            })}
        </div>
      </main>

      {/* Footer Nav */}
      <footer className="bg-white border-t border-gray-100 flex justify-around safe-bottom-margin pt-2 pb-6 md:pb-3 shrink-0">
        <div onClick={() => setActiveTab('chats')} className={`flex flex-col items-center gap-1 cursor-pointer min-w-[60px] btn-active ${activeTab === 'chats' ? 'imo-blue-text' : 'text-gray-300'}`}>
          <i className="fas fa-comment-dots text-2xl"></i>
          <span className="text-[9px] font-black uppercase">Chats</span>
        </div>
        <div className="flex flex-col items-center gap-1 text-gray-200 cursor-not-allowed min-w-[60px]">
          <i className="fas fa-phone-alt text-2xl"></i>
          <span className="text-[9px] font-black uppercase">Calls</span>
        </div>
        <div onClick={() => setActiveTab('me')} className={`flex flex-col items-center gap-1 cursor-pointer min-w-[60px] btn-active ${activeTab === 'me' ? 'imo-blue-text' : 'text-gray-300'}`}>
          <i className="fas fa-user-circle text-2xl"></i>
          <span className="text-[9px] font-black uppercase">Profile</span>
        </div>
      </footer>

      {/* Me Overlay */}
      {activeTab === 'me' && (
          <div className="fixed inset-0 z-50 bg-white flex flex-col items-center animate-fade-in overflow-y-auto p-6 scroll-container safe-top">
              <div className="w-full flex justify-between items-center mb-8 shrink-0">
                  <button onClick={() => setActiveTab('chats')} className="p-2 btn-active"><i className="fas fa-arrow-left text-xl text-gray-700"></i></button>
                  <h2 className="font-black text-lg text-gray-800">My Profile</h2>
                  <button className="p-2 btn-active"><i className="fas fa-cog text-xl text-gray-700"></i></button>
              </div>
              
              <div className="w-24 h-24 rounded-full bg-blue-50 border-4 border-white flex items-center justify-center overflow-hidden mb-4 shrink-0 shadow-xl">
                  {myStatusImage ? <img src={myStatusImage} className="w-full h-full object-cover" /> : <i className="fas fa-user text-4xl text-blue-200"></i>}
              </div>
              <h3 className="font-black text-xl mb-1 shrink-0 text-gray-800">Guest User</h3>
              <p className="text-gray-400 text-[10px] mb-8 shrink-0 tracking-[0.2em] font-bold">VERIFIED GUEST</p>
              
              <div className="w-full space-y-4 mb-10">
                  <div className="bg-blue-50/50 p-6 rounded-[2rem] border border-blue-100">
                      <div className="flex justify-between items-center mb-3">
                          <label className="text-[10px] font-black text-blue-500 uppercase tracking-wider">Marketing Link</label>
                          <button onClick={() => setIsEditingLink(!isEditingLink)} className="text-blue-600 text-[10px] font-black uppercase underline">
                            {isEditingLink ? "Close" : "Edit"}
                          </button>
                      </div>
                      
                      {isEditingLink ? (
                        <div className="flex flex-col gap-3">
                            <input 
                              type="text" 
                              value={customLink} 
                              onChange={(e) => setCustomLink(e.target.value)}
                              placeholder="Paste Netlify link..."
                              className="w-full p-4 text-sm bg-white border border-blue-200 rounded-2xl focus:ring-4 focus:ring-blue-100 outline-none font-medium"
                            />
                            <button onClick={saveCustomLink} className="btn-active bg-blue-600 text-white text-[10px] font-black py-4 rounded-2xl shadow-lg uppercase">
                              Save Link
                            </button>
                        </div>
                      ) : (
                        <div className="text-[10px] text-gray-400 break-all bg-white p-4 rounded-2xl border border-gray-100 italic font-medium leading-relaxed">
                          {customLink || "নেটলিফিতে পাবলিশ করার পর ওই লিঙ্কটি এখানে দিন। তাহলে শেয়ার করলে ৪MD৪ এরর আসবে না।"}
                        </div>
                      )}
                  </div>

                  <button onClick={() => copyToClipboard(getValidShareUrl())} className="btn-active w-full flex items-center justify-between p-5 bg-blue-600 rounded-[2rem] text-white font-black shadow-xl shadow-blue-200">
                      <div className="flex items-center gap-4">
                          <i className="fas fa-copy"></i>
                          <span className="text-sm uppercase tracking-tight">Copy Share Link</span>
                      </div>
                      <i className="fas fa-chevron-right text-xs opacity-50"></i>
                  </button>

                  <button onClick={handleShare} className="btn-active w-full flex items-center justify-between p-5 bg-gray-50 rounded-[2rem] text-gray-700 font-black border border-gray-100">
                      <div className="flex items-center gap-4">
                          <i className="fas fa-share-alt"></i>
                          <span className="text-sm uppercase tracking-tight">Invite Friends</span>
                      </div>
                      <i className="fas fa-chevron-right text-xs opacity-30"></i>
                  </button>
                  
                  <button onClick={handleInstallClick} className="btn-active w-full flex items-center justify-between p-5 bg-green-50 rounded-[2rem] text-green-700 font-black border border-green-100">
                      <div className="flex items-center gap-4">
                          <i className="fas fa-download"></i>
                          <span className="text-sm uppercase tracking-tight">Install Offline</span>
                      </div>
                      <i className="fas fa-chevron-right text-xs opacity-30"></i>
                  </button>
              </div>

              <footer className="mt-auto py-6 text-gray-300 text-[8px] text-center shrink-0 uppercase tracking-[0.4em] font-black">
                  Bondhu v1.1.0 • Built for Mobile
              </footer>
          </div>
      )}
    </div>
  );
};

export default App;
