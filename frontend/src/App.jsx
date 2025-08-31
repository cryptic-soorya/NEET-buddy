import React, { useState, useEffect } from 'react';
import ReactMarkdown from 'react-markdown';
import landingBg from './assets/red-silk-background.JPG';
import chatBg from './assets/dark-flowers-background.jpg';

// --- SVG Icons ---
const PlusIcon = () => ( <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg> );
const SendIcon = () => ( <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="22" y1="2" x2="11" y2="13"></line><polygon points="22 2 15 22 11 13 2 9 22 2"></polygon></svg> );
const CollapseIcon = () => ( <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6"></polyline></svg> );
const SearchIcon = () => ( <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg> );
const MindMapIcon = () => ( <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 8a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v4a2 2 0 0 0 2 2h4v4a2 2 0 0 0 2 2h2a2 2 0 0 0 2-2v-4a2 2 0 0 0-2-2h-4V8Z"></path></svg> );
const FlashcardIcon = () => ( <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="2" width="20" height="20" rx="2" ry="2"></rect><path d="M12,2V22"></path></svg> );


// --- Landing Page Component ---
const LandingPage = ({ onEnter }) => {
  return (
    <div className="landing-content">
      <h1 className="glowing-heading">NEET Note Buddy</h1>
      <p>Remember anything. Just ask a question.</p>
      <button className="cta-button" onClick={onEnter}>
        Begin Studying
      </button>
    </div>
  );
};

// --- Action Toolbar Component ---
const ActionToolbar = ({ onFindQuestions, onGenerateMindmap, onGenerateFlashcards, isSearching }) => {
    return (
        <div className="action-toolbar">
            <button className={`action-btn ${isSearching ? 'loading' : ''}`} onClick={onFindQuestions} disabled={isSearching}>
                <SearchIcon />
                <span>Find Questions</span>
            </button>
            <button className="action-btn" onClick={onGenerateMindmap}>
                <MindMapIcon />
                <span>Mind Map</span>
            </button>
            <button className="action-btn" onClick={onGenerateFlashcards}>
                <FlashcardIcon />
                <span>Flashcards</span>
            </button>
        </div>
    );
};

// --- Chat Interface Component ---
const ChatInterface = () => {
    const [threads, setThreads] = useState([ { id: '1', title: 'Mendelian Genetics', messages: [{ author: 'ai', text: '### Understanding Mendelian Genetics 🧬' }], buddyHistory: [{author: 'ai', text: 'Ask a quick question about this topic.'}] } ]);
    const [activeThreadId, setActiveThreadId] = useState('1');
    const [inputValue, setInputValue] = useState('');
    const [buddyInputValue, setBuddyInputValue] = useState('');
    const [isBuddyOpen, setIsBuddyOpen] = useState(true);
    const [isSearching, setIsSearching] = useState(false);

    const activeThread = threads.find(thread => thread.id === activeThreadId);
    const messages = activeThread ? activeThread.messages : [];
    const buddyMessages = activeThread ? activeThread.buddyHistory : [];
    
    const handleNewThread = () => {
        const newThreadId = String(Date.now());
        const newThread = {
            id: newThreadId,
            title: `New Chat`,
            messages: [{ author: 'ai', text: 'Hello! How can I help you study today? 📚' }],
            buddyHistory: [{ author: 'ai', text: 'Ask a quick question about this topic.' }]
        };
        setThreads(prev => [newThread, ...prev]);
        setActiveThreadId(newThreadId);
    };

    const handleSendMessage = async (e) => {
        e.preventDefault();
        const userMessage = inputValue.trim();
        if (!userMessage || !activeThread) return;
        const isNewChat = activeThread.title === 'New Chat';
        const updatedThreadsWithUserMsg = threads.map(thread =>
            thread.id === activeThreadId ? { ...thread, messages: [...thread.messages, { author: 'user', text: userMessage }] } : thread
        );
        setThreads(updatedThreadsWithUserMsg);
        setInputValue('');
        if (isNewChat) {
            try {
                const titleResponse = await fetch('http://127.0.0.1:5000/api/generate-title', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ prompt: userMessage }) });
                const titleData = await titleResponse.json();
                const threadsWithNewTitle = updatedThreadsWithUserMsg.map(thread =>
                    thread.id === activeThreadId ? { ...thread, title: titleData.title } : thread
                );
                setThreads(threadsWithNewTitle);
            } catch (error) { console.error("Error generating title:", error); }
        }
        try {
            const response = await fetch('http://127.0.0.1:5000/api/generate-note', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ prompt: userMessage }) });
            const data = await response.json();
            setThreads(prevThreads => prevThreads.map(thread =>
                thread.id === activeThreadId ? { ...thread, messages: [...thread.messages, { author: 'ai', text: data.noteContent }] } : thread
            ));
        } catch (error) { console.error("Error fetching from backend:", error); }
    };

    const handleAskBuddy = async (e) => {
        e.preventDefault();
        const userDoubt = buddyInputValue.trim();
        if (!userDoubt) return;
        const updatedThreadsWithUserDoubt = threads.map(thread =>
            thread.id === activeThreadId ? { ...thread, buddyHistory: [...thread.buddyHistory, { author: 'user', text: userDoubt }] } : thread
        );
        setThreads(updatedThreadsWithUserDoubt);
        setBuddyInputValue('');
        try {
            const response = await fetch('http://127.0.0.1:5000/api/ask-buddy', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ doubt: userDoubt, chat_context: messages }) });
            const data = await response.json();
            const finalThreads = updatedThreadsWithUserDoubt.map(thread =>
                thread.id === activeThreadId ? { ...thread, buddyHistory: [...thread.buddyHistory, { author: 'ai', text: data.buddyResponse }] } : thread
            );
            setThreads(finalThreads);
        } catch (error) { console.error("Error fetching from buddy backend:", error); }
    };

    const handleFindQuestions = async () => {
        if (!activeThread) return;
        setIsSearching(true);
        handleGenerateContent('find-questions', 'searchResult', 'Searching the web for past questions... 🌐', { topic: activeThread.title });
        setIsSearching(false);
    };

    const handleGenerateContent = async (endpoint, contentKey, loadingMessage, bodyPayload) => {
        if (!activeThread) return;
        const updatedThreadsWithLoading = threads.map(thread =>
            thread.id === activeThreadId ? { ...thread, messages: [...thread.messages, { author: 'ai', text: loadingMessage }] } : thread
        );
        setThreads(updatedThreadsWithLoading);
        try {
            const response = await fetch(`http://127.0.0.1:5000/api/${endpoint}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(bodyPayload)
            });
            const data = await response.json();
            const finalThreads = updatedThreadsWithLoading.map(thread => {
                if (thread.id === activeThreadId) {
                    const newMessages = thread.messages.slice(0, -1);
                    return { ...thread, messages: [...newMessages, { author: 'ai', text: data[contentKey] }] };
                }
                return thread;
            });
            setThreads(finalThreads);
        } catch (error) { console.error(`Error generating ${contentKey}:`, error); }
    };

    const handleGenerateMindmap = () => {
        handleGenerateContent('generate-mindmap', 'mindmapContent', 'Creating a mind map... 🧠', { chat_context: messages });
    };

    const handleGenerateFlashcards = () => {
        handleGenerateContent('generate-flashcards', 'flashcardContent', 'Generating flashcards... 🃏', { chat_context: messages });
    };

    useEffect(() => {
        const chatDisplay = document.querySelector('.chat-display');
        if (chatDisplay) chatDisplay.scrollTop = chatDisplay.scrollHeight;
    }, [messages]);

    useEffect(() => {
        const buddyDisplay = document.querySelector('.doubt-buddy-messages');
        if (buddyDisplay) buddyDisplay.scrollTop = buddyDisplay.scrollHeight;
    }, [buddyMessages]);

    const toggleBuddy = () => setIsBuddyOpen(!isBuddyOpen);

  return (
    <div className="app-container">
      <aside className="panel thread-panel">
        <div className="panel-header">History</div>
        <ul className="thread-list">
          {threads.map(thread => ( <li key={thread.id} className={`thread-item ${thread.id === activeThreadId ? 'active' : ''}`} onClick={() => setActiveThreadId(thread.id)}>{thread.title}</li> ))}
        </ul>
        <button className="new-chat-btn" onClick={handleNewThread}><PlusIcon /></button>
      </aside>
      <main className="panel main-panel">
        <div className="panel-header chat-header-name">Mika</div>
        <ActionToolbar 
            onFindQuestions={handleFindQuestions}
            onGenerateMindmap={handleGenerateMindmap}
            onGenerateFlashcards={handleGenerateFlashcards}
            isSearching={isSearching}
        />
        <div className="chat-display">
          {messages.map((msg, index) => ( <div key={index} className={`message ${msg.author}`}>{msg.author === 'ai' ? <ReactMarkdown>{msg.text}</ReactMarkdown> : <p>{msg.text}</p>}</div> ))}
        </div>
        <form className="main-input-container" onSubmit={handleSendMessage}>
          <textarea placeholder="Message Mika..." value={inputValue} onChange={(e) => setInputValue(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSendMessage(e); } }}></textarea>
          <button type="submit" className="icon-button send-button"><SendIcon /></button>
        </form>
      </main>
      <aside className={`panel doubt-buddy-panel ${!isBuddyOpen ? 'collapsed' : ''}`}>
        <div className="panel-header doubt-buddy-header">
          {isBuddyOpen && <h3>Doubt Buddy</h3>}
          <button type="button" className="icon-button collapse-btn" onClick={toggleBuddy}><CollapseIcon /></button>
        </div>
        {isBuddyOpen && ( <> <div className="doubt-buddy-messages">{buddyMessages.map((msg, index) => ( <div key={index} className={`message ${msg.author} small`}><ReactMarkdown>{msg.text}</ReactMarkdown></div> ))}</div> <form className="doubt-buddy-input-container" onSubmit={handleAskBuddy}><input type="text" placeholder="Ask a follow-up..." value={buddyInputValue} onChange={(e) => setBuddyInputValue(e.target.value)}/><button type="submit" className="icon-button"><SendIcon /></button></form> </> )}
      </aside>
    </div>
  );
};

function App() {
  const [showChat, setShowChat] = useState(false);
  const handleEnterApp = () => setShowChat(true);

  return (
    <div className={`app-wrapper ${showChat ? 'chat-active' : 'landing-page-active'}`}>
      {showChat ? <ChatInterface /> : <LandingPage onEnter={handleEnterApp} />}
    </div>
  );
}

export default App;

