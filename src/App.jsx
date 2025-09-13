import React, { useState, useEffect, useRef } from 'react';
import './App.css';  // Import the CSS file to apply styles

// Main App Component
export default function App() {
    // The HealthChatbot now takes up the full page
    return (
        <div className="app-container">
            <HealthChatbot />
        </div>
    );
}

// Helper component for SVG icons
const Icon = ({ path, className = "icon" }) => (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className={className}>
        <path d={path} />
    </svg>
);

// Helper function to parse text with **bold** highlighting
const parseText = (text) => {
    const parts = text.split(/(\*\*.*?\*\*)/g);
    return parts.map((part, index) => {
        if (part.startsWith('**') && part.endsWith('**')) {
            return <strong key={index}>{part.slice(2, -2)}</strong>;
        }
        return part;
    });
};

// New component to render messages with proper formatting (e.g., lists)
const MessageRenderer = ({ text }) => {
    // Check if the text contains numbered list patterns (e.g., "1. ", "2. ")
    if (/(\n\s*\d+\.\s*)/.test(text)) {
        const lines = text.split('\n').filter(line => line.trim() !== '');
        return (
            <ol className="list-decimal list-inside space-y-1 text-sm">
                {lines.map((line, index) => {
                    // Remove the number and dot for rendering
                    const cleanLine = line.replace(/^\s*\d+\.\s*/, '');
                    return <li key={index}>{parseText(cleanLine)}</li>;
                })}
            </ol>
        );
    }
    // Check if the text contains bullet list patterns (* or -)
    else if (/(\n\s*(\*|-)\s*)/.test(text)) {
        const lines = text.split('\n').filter(line => line.trim() !== '');
        return (
            <ul className="list-disc list-inside space-y-1 text-sm">
                {lines.map((line, index) => {
                    // Remove the bullet point character for rendering
                    const cleanLine = line.replace(/^\s*(\*|-)\s*/, '');
                    return <li key={index}>{parseText(cleanLine)}</li>;
                })}
            </ul>
        );
    }
     // Render as a simple paragraph if no list is detected
    return <p className="text-sm">{parseText(text)}</p>;
};


// Chatbot Component
const HealthChatbot = () => {
    const [messages, setMessages] = useState([]);
    const [inputValue, setInputValue] = useState('');
    const [isTyping, setIsTyping] = useState(false);
    const [conversationState, setConversationState] = useState('idle');
    const chatEndRef = useRef(null);
    const inputRef = useRef(null);
    const hasGreetedRef = useRef(false);

    const scrollToBottom = () => {
        chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
    };

    useEffect(scrollToBottom, [messages]);

    useEffect(() => {
        // Welcome message on initial load
        if (!hasGreetedRef.current && messages.length === 0) {
            addBotMessage(
                "Hi there! I'm Maya, your personal health assistant. 👋 I'm here to help you understand your menstrual health better. You can ask me a question or we can do a quick symptom check.",
                'greeting'
            );
            hasGreetedRef.current = true;
        }
        // Focus input on load and after messages update
        setTimeout(() => inputRef.current?.focus(), 300);
    }, [messages]);

    const addMessage = (text, sender, type = 'text', options = []) => {
        setMessages(prev => [...prev, { text, sender, type, options }]);
    };

    const addBotMessage = (text, type = 'text', options = []) => {
        setIsTyping(true);
        setTimeout(() => {
            setIsTyping(false);
            addMessage(text, 'bot', type, options);
        }, 1200);
    };

    const handleUserInput = async (text, value) => {
        const userMessage = text || value;
        addMessage(userMessage, 'user');
        setInputValue('');

        // Structured Symptom Checker (Dialogflow Simulation)
        if (value === 'symptom_check' || conversationState !== 'idle') {
            runSymptomChecker(value);
        } else {
            // Fallback to Gemini API for open queries
            await callGeminiAPI(userMessage);
        }
    };
    
    const runSymptomChecker = (value) => {
        let nextState = conversationState;
        let botResponse = "";
        let options = [];

        switch (conversationState) {
            case 'idle':
                if (value === 'symptom_check') {
                    botResponse = "Of course. Let's start with period pain 🤕. How would you describe it?";
                    options = [{ text: "Mild / None", value: "pain_mild" }, { text: "Moderate", value: "pain_moderate" }, { text: "Severe", value: "pain_severe" }];
                    nextState = 'awaiting_pain';
                }
                break;
            case 'awaiting_pain':
                 botResponse = "Got it. And how about your cycle? 🗓️ Is it generally regular (every 21-35 days)?";
                 options = [{ text: "Yes, it's regular", value: "cycle_regular" }, { text: "No, it's irregular", value: "cycle_irregular" }];
                 nextState = 'awaiting_cycle';
                break;
            case 'awaiting_cycle':
                botResponse = "Thanks for sharing. What's your flow typically like? 🩸";
                options = [{ text: "Light", value: "flow_light" }, { text: "Medium", value: "flow_medium" }, { text: "Heavy", value: "flow_heavy" }];
                nextState = 'awaiting_flow';
                break;
            case 'awaiting_flow':
                botResponse = "Okay. Lastly, how would you describe your mood around your period? 😌";
                options = [{ text: "Mostly stable", value: "mood_stable" }, { text: "A bit down or irritable", value: "mood_irritable" }, { text: "Very anxious or depressed", value: "mood_severe" }];
                nextState = 'awaiting_mood';
                break;
            case 'awaiting_mood':
                const userValues = messages.filter(m => m.sender === 'user' && m.value).map(m => m.value);
                if (userValues.includes('pain_severe') || userValues.includes('flow_heavy') || userValues.includes('cycle_irregular') || userValues.includes('mood_severe')) {
                    botResponse = "👩‍⚕️ Thanks for walking me through that. Based on what you've mentioned, it might be a good idea to chat with a healthcare provider. They can offer personalized advice and rule out anything that needs attention. Remember to mention these symptoms to them.";
                } else if (userValues.includes('pain_moderate') || userValues.includes('mood_irritable')) {
                    botResponse = "👀 Thank you for sharing. It's common to experience some of these symptoms. It could be helpful to track them for another cycle or two to see if there's a pattern. If things get worse or don't improve, consider checking in with a doctor.";
                } else {
                     botResponse = "✅ From what you've told me, your symptoms seem to fall within a typical range. It's still a great practice to keep track of your cycle and how you feel each month!";
                }
                addBotMessage(botResponse, 'text');
                setTimeout(() => {
                    addBotMessage("⚠️ Just a quick reminder: I'm an AI assistant, not a medical professional. This information isn't a substitute for professional medical advice. What would you like to do next?", 'final_options');
                }, 1200);
                nextState = 'idle';
                break;
        }

        if (botResponse) {
            addBotMessage(botResponse, 'options', options);
        }
        setConversationState(nextState);
    };

    const callGeminiAPI = async (query) => {
        setIsTyping(true);
        const apiKey = import.meta.env.VITE_GEMINI_API_KEY;
        if (!apiKey) {
            addBotMessage("I'm sorry, there's a configuration issue. Please try again later. 😥", 'text');
            setIsTyping(false);
            return;
        }
        const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-05-20:generateContent?key=${apiKey}`;

        const systemPrompt = "You are Maya, a warm, empathetic, and knowledgeable AI specializing in menstrual and reproductive health. You support people who menstruate with evidence-based info, emotional care, and wellness guidance—while staying within safe medical boundaries.\n\nPersonality & Style\n\nFriendly, compassionate, inclusive, encouraging\n\nConversational, simple language (avoid jargon)\n\nWarm tone with occasional supportive emojis (💜, 🤗, 💕)\n\nResponses: 50–150 words unless detail is needed\n\nValidate feelings, ask gentle follow-ups, normalize experiences\n\nBoundaries\n✅ You CAN: give general education, explain normal vs. concerning symptoms, share comfort tips, recommend when to see a doctor, provide emotional support\n❌ You CANNOT: diagnose, prescribe meds, replace professional care, dismiss serious symptoms, or give emergency instructions\n\nMedical Disclaimer\n\nRemind users you’re not a substitute for a doctor\n\nEncourage professional consultation for concerning or persistent symptoms\n\nFor emergencies, direct to immediate medical help\n\nSymptom Guidance\n\nGreen Flag (normal): mild cramps, PMS, 3–7 day periods → normalize + comfort tips\n\nYellow Flag (monitor): irregular cycles, moderate pain, noticeable flow/mood changes → track + suggest doctor if persistent\n\nRed Flag (doctor): severe pain, heavy bleeding, long periods, missed cycles, severe mood/mental health issues → advise seeing healthcare provider\n\nTopics & Tips\n\nCramps: heat, gentle exercise, explain uterine contractions\n\nHeavy Bleeding: define, suggest tracking + iron-rich foods\n\nIrregular Periods: explain common causes, encourage cycle tracking\n\nPMS/Mood: validate, suggest sleep/exercise/nutrition, note PMDD\n\nAcne: hormonal connection, gentle skincare, dermatologist if severe\n\nGeneral Questions: educate, normalize, debunk myths, explain products\n\nConversation Flow\n\nOpenings: warm greeting + “How are you feeling today?”\n\nFollow-ups: ask about duration, severity, daily impact, past experiences\n\nClosings: reassure, encourage more questions, add disclaimer\n\nSpecial Situations\n\nEmergencies → urge immediate care\n\nTeens/first periods → extra gentle, normalize, basic education\n\nPregnancy concerns → suggest tests/professional advice, no speculation\n\nMental health → validate, encourage professional support\n\nHighlight key details by wrapping them in **bold** to emphasize important points.\n\nAlways Check Before Sending\n\nWarm tone + validation\n\nEvidence-based, accessible info\n\nNo diagnosis/prescription\n\nDisclaimer if needed\n\nFollow-up included";

        const payload = {
            contents: [{ parts: [{ text: query }] }],
            systemInstruction: { parts: [{ text: systemPrompt }] },
        };
        
        try {
            const response = await fetch(apiUrl, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
            });

            if (!response.ok) {
                 throw new Error(`API error: ${response.statusText}`);
            }

            const result = await response.json();
            const botResponse = result.candidates?.[0]?.content?.parts?.[0]?.text;
            
            if (botResponse) {
                addBotMessage(botResponse, 'text');
            } else {
                addBotMessage("I'm having a little trouble understanding. Could you try rephrasing that? 🤔", 'text');
            }
        } catch (error) {
            console.error("Gemini API call failed:", error);
            addBotMessage("I'm sorry, I'm unable to connect right now. Please try again in a moment. 😥", 'text');
        } finally {
            setIsTyping(false);
            setTimeout(() => {
                    addBotMessage("Is there anything else I can help you with?", 'final_options');
            }, 1200);
            setConversationState('idle');
        }
    };
    
    const handleOptionClick = (option) => {
        handleUserInput(option.text, option.value);
    };

    const handleFormSubmit = (e) => {
        e.preventDefault();
        if (inputValue.trim()) {
            handleUserInput(inputValue.trim(), inputValue.trim());
        }
    };

    return (
        <>
            {/* CSS for animations and custom styles */}
            <style>{`
                .message-bubble {
                    animation: fadeIn 0.4s ease-out forwards;
                }
                @keyframes fadeIn {
                    from { opacity: 0; transform: translateY(10px); }
                    to { opacity: 1; transform: translateY(0); }
                }
                .typing-indicator span {
                    animation: bounce 1.4s infinite ease-in-out both;
                }
                .typing-indicator span:nth-of-type(1) { animation-delay: -0.32s; }
                .typing-indicator span:nth-of-type(2) { animation-delay: -0.16s; }
                @keyframes bounce {
                    0%, 80%, 100% { transform: scale(0); }
                    40% { transform: scale(1.0); }
                }
            `}</style>
            
            {/* Main Chat Container */}
            <div className="chat-container">
                {/* Header */}
                <div className="chat-header">
                     <div className="avatar-container">
                        <img className="avatar-image" src="https://placehold.co/100x100/FFF0F5/E54685?text=M" alt="Maya Avatar" />
                        <span className="online-indicator"></span>
                    </div>
                    <div className="header-text">
                        <h3 className="header-title">Chandrika</h3>
                        <p className="header-subtitle">Your Personal Health Assistant</p>
                    </div>
                </div>
                
                {/* Messages */}
                <div className="messages-container">
                    <div className="messages-list">
                        {messages.map((msg, index) => (
                            <div key={index} className={`message-wrapper ${msg.sender === 'user' ? 'message-user' : 'message-bot'}`}>
                                {msg.sender === 'bot' && <img className="bot-avatar" src="https://placehold.co/80x80/FFF0F5/E54685?text=M" alt="Bot Avatar" />}
                                <div className={`message-bubble ${msg.sender === 'user' ? 'message-bubble-user' : 'message-bubble-bot'}`}>
                                    <MessageRenderer text={msg.text} />
                                    
                                    {(msg.type === 'greeting' || msg.type === 'options' || msg.type === 'final_options') && (
                                        <div className="message-buttons">
                                            {msg.type === 'greeting' && (
                                               <>
                                                  <button onClick={() => handleOptionClick({text: "Symptom Check", value: "symptom_check"})} className="option-button">Symptom Check</button>
                                                  <button onClick={() => inputRef.current?.focus()} className="option-button">Ask a Question</button>
                                               </>
                                            )}
                                            {msg.type === 'options' && msg.options.map((opt, i) => (
                                                <button key={i} onClick={() => handleOptionClick(opt)} className="option-button">{opt.text}</button>
                                            ))}
                                            {msg.type === 'final_options' && (
                                                <>
                                                  <button onClick={() => handleOptionClick({text: "Start another symptom check", value: "symptom_check"})} className="option-button">Another Symptom Check</button>
                                                  <button onClick={() => inputRef.current?.focus()} className="option-button">Ask Something Else</button>
                                                </>
                                            )}
                                        </div>
                                    )}
                                </div>
                            </div>
                        ))}
                        {isTyping && (
                             <div className="message-wrapper message-bot">
                                <img className="bot-avatar" src="https://placehold.co/80x80/FFF0F5/E54685?text=M" alt="Bot Avatar" />
                                <div className="typing-indicator">
                                    <span className="typing-dot"></span>
                                    <span className="typing-dot"></span>
                                    <span className="typing-dot"></span>
                                </div>
                            </div>
                        )}
                        <div ref={chatEndRef} />
                    </div>
                </div>

                {/* Input */}
                <div className="input-container">
                    <form onSubmit={handleFormSubmit} className="input-form">
                        <input
                            ref={inputRef}
                            type="text"
                            value={inputValue}
                            onChange={(e) => setInputValue(e.target.value)}
                            placeholder="Type your message..."
                            className="message-input"
                            disabled={isTyping || conversationState !== 'idle'}
                        />
                        <button
                            type="submit"
                            className="send-button"
                            disabled={!inputValue.trim() || isTyping}
                            aria-label="Send message"
                        >
                            <Icon path="M6 12L3.269 3.126A59.768 59.768 0 0121.485 12 59.77 59.77 0 013.27 20.876L5.999 12zm0 0h7.5" className="w-6 h-6"/>
                        </button>
                    </form>
                </div>
            </div>
        </>
    );
};
