import React, { useState, useEffect, useRef, useMemo, Component, ErrorInfo, ReactNode } from 'react';
import { HashRouter, Routes, Route, useNavigate, useLocation, useParams } from 'react-router-dom';
import Navigation from './components/Navigation';
import DeckCard from './components/DeckCard';
import CardFlip from './components/CardFlip';
import { Deck, Card, Tab, UserProfile } from './types';
import { calculateReview, getDueCards } from './services/srs';
import { v4 as uuidv4 } from 'uuid';

// --- Utilities ---

/**
 * Returns the current date in YYYY-MM-DD format based on the user's LOCAL time.
 * Using toISOString() uses UTC, which causes bugs for users in different timezones.
 */
const getLocalDate = (): string => {
  // fr-CA locale uses YYYY-MM-DD format consistently
  return new Date().toLocaleDateString('fr-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  });
};

// --- Error Boundary ---

interface ErrorBoundaryProps {
  children?: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(_: Error): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("Uncaught error:", error, errorInfo);
  }

  handleReset = () => {
    // Basic recovery: reload page. 
    // Data corruption is handled in AppContent's useState initializers.
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex flex-col items-center justify-center p-6 text-center bg-[#FDFBF7]">
           <div className="mb-6 text-bast-main text-6xl">
             <i className="fas fa-bug"></i>
           </div>
           <h1 className="text-3xl font-bold text-gray-800 mb-2">Oops!</h1>
           <p className="text-gray-500 mb-8 max-w-xs mx-auto">Something went wrong. Don't worry, your cards are safe.</p>
           <button 
             onClick={this.handleReset}
             className="px-8 py-3 bg-bast-main text-white rounded-lg font-bold shadow-[4px_4px_0px_#2d3748] active:shadow-none active:translate-y-1 transition-all border-2 border-gray-900"
           >
             Restart App
           </button>
        </div>
      );
    }

    return this.props.children;
  }
}

// --- Shared Components ---

interface ConfirmationModalProps {
  isOpen: boolean;
  title: string;
  message: string;
  onConfirm: () => void;
  onCancel: () => void;
}

const ConfirmationModal: React.FC<ConfirmationModalProps> = ({ isOpen, title, message, onConfirm, onCancel }) => {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm animate-fade-in-up">
      <div className="bg-white p-6 rounded-lg sketchy-box max-w-sm w-full border-2 border-gray-900">
        <h3 className="text-2xl font-bold mb-2 text-gray-800">{title}</h3>
        <p className="text-gray-600 mb-8 font-sans leading-relaxed">{message}</p>
        <div className="flex gap-4">
           <button 
             onClick={onCancel} 
             className="flex-1 py-3 border-2 border-gray-900 rounded-lg font-bold text-gray-700 hover:bg-gray-50 transition-colors"
           >
             Cancel
           </button>
           <button 
             onClick={onConfirm} 
             className="flex-1 py-3 bg-bast-main text-white border-2 border-gray-900 rounded-lg font-bold shadow-[2px_2px_0px_#2d3748] active:translate-y-0.5 active:shadow-none transition-all"
           >
             Delete
           </button>
        </div>
      </div>
    </div>
  );
};

// --- Onboarding Screens ---

const OnboardingFlow: React.FC<{ onComplete: (profile: UserProfile) => void }> = ({ onComplete }) => {
  const [step, setStep] = useState(1);
  const [name, setName] = useState('');
  
  // Split Date Inputs
  const [day, setDay] = useState('');
  const [month, setMonth] = useState('');
  const [year, setYear] = useState('');
  
  // Step 3: Notification
  const [reminderTime, setReminderTime] = useState('09:00');
  
  const [error, setError] = useState('');
  
  // Refs for focusing
  const nameInputRef = useRef<HTMLInputElement>(null);
  const dayRef = useRef<HTMLInputElement>(null);
  const monthRef = useRef<HTMLInputElement>(null);
  const yearRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (step === 1) nameInputRef.current?.focus();
    if (step === 2) dayRef.current?.focus();
  }, [step]);

  const handleNameSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError("Please enter your name.");
      return;
    }
    setError('');
    setStep(2);
  };

  const handleDateChange = (
    e: React.ChangeEvent<HTMLInputElement>, 
    setter: React.Dispatch<React.SetStateAction<string>>, 
    nextRef?: React.RefObject<HTMLInputElement | null>,
    prevRef?: React.RefObject<HTMLInputElement | null>,
    limit = 2
  ) => {
    const val = e.target.value.replace(/\D/g, '').slice(0, limit);
    setter(val);
    setError('');
    
    // Auto-advance if full length reached
    if (val.length === limit && nextRef?.current) {
      nextRef.current.focus();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>, prevRef?: React.RefObject<HTMLInputElement | null>, currentVal?: string) => {
     if (e.key === 'Backspace' && (!currentVal || currentVal === '') && prevRef?.current) {
        prevRef.current.focus();
     }
  };

  const validateDate = (): string | null => {
    if (!day || !month || !year) return "Please enter a complete date.";

    const d = parseInt(day, 10);
    const m = parseInt(month, 10);
    const y = parseInt(year, 10);

    if (m < 1 || m > 12) return "Invalid month.";
    if (d < 1 || d > 31) return "Invalid day.";
    if (y < 1900 || y > new Date().getFullYear()) return "Invalid year.";

    const birthDate = new Date(y, m - 1, d);
    if (birthDate.getMonth() !== m - 1) return "Invalid date (e.g. Feb 30).";
    
    const today = new Date();
    if (birthDate > today) return "Are you a time traveler? Please enter a valid date.";

    let age = today.getFullYear() - birthDate.getFullYear();
    const monthDiff = today.getMonth() - birthDate.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
        age--;
    }
    
    if (age < 18) return "Sorry, you must be 18+ to use Bast.";
    return null;
  };

  const handleDateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const dateError = validateDate();
    if (dateError) {
      setError(dateError);
      return;
    }
    setError('');
    setStep(3);
  };

  const finalizeOnboarding = (notificationsEnabled: boolean) => {
    const d = parseInt(day, 10);
    const m = parseInt(month, 10);
    const y = parseInt(year, 10);

    onComplete({
      name: name.trim(),
      dob: `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
      joinedAt: Date.now(),
      onboardingCompleted: true,
      streak: 0,
      lastStudyDate: '',
      history: [],
      reminderTime: reminderTime,
      notificationsEnabled: notificationsEnabled
    });
  };

  const handleNotificationRequest = async () => {
    if (!("Notification" in window)) {
       finalizeOnboarding(false);
       return;
    }

    try {
      const permission = await Notification.requestPermission();
      if (permission === 'granted') {
        finalizeOnboarding(true);
      } else {
        finalizeOnboarding(false);
      }
    } catch (e) {
      console.error("Notification request failed", e);
      finalizeOnboarding(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FDFBF7] flex flex-col items-center justify-center p-6 relative overflow-hidden">
      {/* Background decoration */}
      <div className="absolute top-0 left-0 w-full h-full overflow-hidden pointer-events-none opacity-5">
         <i className="fas fa-shapes absolute top-10 left-10 text-9xl text-bast-main transform rotate-12"></i>
         <i className="fas fa-star absolute bottom-20 right-10 text-9xl text-yellow-400 transform -rotate-12"></i>
      </div>

      <div className="w-full max-w-md relative z-10">
        {step === 1 && (
          <form onSubmit={handleNameSubmit} className="animate-fade-in-up">
            <div className="mb-8">
                <h1 className="text-5xl font-hand font-bold text-bast-main mb-2">Welcome!</h1>
                <p className="text-gray-500 text-xl font-hand">First things first, what should we call you?</p>
            </div>
            
            <div className="mb-8 group">
              <label htmlFor="name-input" className="block text-xs font-bold text-gray-400 uppercase tracking-widest mb-3">Your Name</label>
              <input 
                id="name-input"
                ref={nameInputRef}
                value={name}
                onChange={(e) => { setName(e.target.value); setError(''); }}
                autoComplete="given-name"
                autoCapitalize="words"
                enterKeyHint="next"
                className="w-full p-5 bg-white text-gray-900 border-2 border-gray-800 rounded-xl text-3xl outline-none focus:border-bast-main shadow-[4px_4px_0px_#2d3748] focus:shadow-[4px_4px_0px_#D92662] focus:-translate-y-1 transition-all font-hand font-bold placeholder-gray-200"
                placeholder="Type here..." 
                aria-label="Your Name"
              />
            </div>
            
            {error && <div className="text-red-500 font-bold bg-red-50 p-4 rounded-lg border-2 border-red-100 mb-6 animate-shake flex items-center gap-3"><i className="fas fa-exclamation-circle"></i>{error}</div>}
            
            <button className="w-full bg-bast-main text-white font-bold text-xl py-5 rounded-xl border-2 border-gray-900 shadow-[4px_4px_0px_#2d3748] active:shadow-none active:translate-y-1 transition-all flex items-center justify-center gap-3 group hover:bg-bast-light">
              <span>Next</span>
              <i className="fas fa-arrow-right transform group-hover:translate-x-1 transition-transform"></i>
            </button>
          </form>
        )}

        {step === 2 && (
           <form onSubmit={handleDateSubmit} className="animate-fade-in-up">
            <button 
              type="button" 
              onClick={() => setStep(1)} 
              className="mb-8 text-gray-400 hover:text-gray-800 flex items-center gap-2 font-bold text-sm transition-colors"
            >
              <i className="fas fa-arrow-left"></i> Back
            </button>

            <div className="mb-8">
                <h1 className="text-4xl font-hand font-bold text-gray-800 mb-2">Nice to meet you, <span className="text-bast-main">{name}</span>!</h1>
                <p className="text-gray-500 text-xl font-hand">When were you born? We need to verify your age.</p>
            </div>
            
            <label className="block text-xs font-bold text-gray-400 uppercase tracking-widest mb-3">Date of Birth</label>
            <div className="flex gap-3 mb-8">
               <div className="flex-1">
                  <input 
                    ref={dayRef}
                    value={day}
                    onChange={(e) => handleDateChange(e, setDay, monthRef, undefined, 2)}
                    onKeyDown={(e) => handleKeyDown(e, undefined, day)}
                    placeholder="DD"
                    inputMode="numeric"
                    className="w-full p-4 text-center bg-white text-gray-900 border-2 border-gray-800 rounded-xl text-2xl outline-none focus:border-bast-main shadow-[4px_4px_0px_#2d3748] focus:shadow-[4px_4px_0px_#D92662] focus:-translate-y-1 transition-all font-hand font-bold placeholder-gray-300"
                    aria-label="Day"
                  />
               </div>
               <div className="flex-1">
                  <input 
                    ref={monthRef}
                    value={month}
                    onChange={(e) => handleDateChange(e, setMonth, yearRef, dayRef, 2)}
                    onKeyDown={(e) => handleKeyDown(e, dayRef, month)}
                    placeholder="MM"
                    inputMode="numeric"
                    className="w-full p-4 text-center bg-white text-gray-900 border-2 border-gray-800 rounded-xl text-2xl outline-none focus:border-bast-main shadow-[4px_4px_0px_#2d3748] focus:shadow-[4px_4px_0px_#D92662] focus:-translate-y-1 transition-all font-hand font-bold placeholder-gray-300"
                    aria-label="Month"
                  />
               </div>
               <div className="flex-[1.5]">
                  <input 
                    ref={yearRef}
                    value={year}
                    onChange={(e) => handleDateChange(e, setYear, undefined, monthRef, 4)}
                    onKeyDown={(e) => handleKeyDown(e, monthRef, year)}
                    placeholder="YYYY"
                    inputMode="numeric"
                    className="w-full p-4 text-center bg-white text-gray-900 border-2 border-gray-800 rounded-xl text-2xl outline-none focus:border-bast-main shadow-[4px_4px_0px_#2d3748] focus:shadow-[4px_4px_0px_#D92662] focus:-translate-y-1 transition-all font-hand font-bold placeholder-gray-300"
                    aria-label="Year"
                  />
               </div>
            </div>

            {error && <div className="text-red-500 font-bold bg-red-50 p-4 rounded-lg border-2 border-red-100 mb-6 animate-shake flex items-center gap-3"><i className="fas fa-exclamation-circle"></i>{error}</div>}

            <button className="w-full bg-bast-main text-white font-bold text-xl py-5 rounded-xl border-2 border-gray-900 shadow-[4px_4px_0px_#2d3748] active:shadow-none active:translate-y-1 transition-all hover:bg-bast-light">
              Next
            </button>
           </form>
        )}

        {step === 3 && (
           <div className="animate-fade-in-up">
            <button 
              type="button" 
              onClick={() => setStep(2)} 
              className="mb-8 text-gray-400 hover:text-gray-800 flex items-center gap-2 font-bold text-sm transition-colors"
            >
              <i className="fas fa-arrow-left"></i> Back
            </button>

            <div className="mb-6">
                <h1 className="text-4xl font-hand font-bold text-gray-800 mb-2">Build the Habit</h1>
                <p className="text-gray-500 text-xl font-hand">Pick a time to review your cards. We'll only remind you if you have work to do.</p>
            </div>
            
            <div className="mb-8">
               <label className="block text-xs font-bold text-gray-400 uppercase tracking-widest mb-3">Daily Reminder</label>
               <div className="relative">
                  <input 
                    type="time"
                    value={reminderTime}
                    onChange={(e) => setReminderTime(e.target.value)}
                    className="w-full p-6 text-center bg-white text-gray-900 border-2 border-gray-800 rounded-xl text-4xl outline-none focus:border-bast-main shadow-[4px_4px_0px_#2d3748] focus:shadow-[4px_4px_0px_#D92662] focus:-translate-y-1 transition-all font-hand font-bold cursor-pointer appearance-none"
                  />
                  <div className="absolute right-6 top-1/2 transform -translate-y-1/2 pointer-events-none text-gray-400">
                    <i className="fas fa-clock text-2xl"></i>
                  </div>
               </div>
            </div>

            <button 
              onClick={handleNotificationRequest}
              className="w-full bg-bast-main text-white font-bold text-xl py-5 rounded-xl border-2 border-gray-900 shadow-[4px_4px_0px_#2d3748] active:shadow-none active:translate-y-1 transition-all hover:bg-bast-light mb-4"
            >
              Enable Reminders & Finish
            </button>

            <button 
              onClick={() => finalizeOnboarding(false)}
              className="w-full text-gray-400 font-bold py-3 hover:text-gray-600 transition-colors"
            >
              I'll remember on my own
            </button>
           </div>
        )}
      </div>
    </div>
  );
};

// --- Main App Screens ---

const HabitChain: React.FC<{ history: string[] }> = ({ history }) => {
  // Use useMemo to prevent recalculating dates on every render
  const days = useMemo(() => {
    const list = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      // Use consistent local date formatter
      const iso = d.toLocaleDateString('fr-CA', {year: 'numeric', month: '2-digit', day: '2-digit'});
      list.push({ 
        date: iso, 
        done: history.includes(iso), 
        label: d.toLocaleDateString('en-US', { weekday: 'narrow' }) 
      });
    }
    return list;
  }, [history]); // Only re-calc if history changes

  return (
    <div className="flex justify-between items-center bg-white p-4 rounded-lg border-2 border-gray-800 shadow-[4px_4px_0px_#2d3748] mb-6">
      {days.map(d => (
        <div key={d.date} className="flex flex-col items-center gap-1">
          <div className={`w-8 h-8 rounded-full border-2 border-gray-800 flex items-center justify-center transition-colors duration-300 ${d.done ? 'bg-emerald-400' : 'bg-gray-100'}`}>
            {d.done && <i className="fas fa-check text-white text-sm animate-bounce"></i>}
          </div>
          <span className="text-xs font-bold text-gray-500">{d.label}</span>
        </div>
      ))}
    </div>
  );
};

const HomeScreen: React.FC<{ 
  decks: Deck[]; 
  user: UserProfile; 
  setDecks: React.Dispatch<React.SetStateAction<Deck[]>>;
  onRequestDelete: (id: string) => void;
}> = ({ decks, user, setDecks, onRequestDelete }) => {
  const navigate = useNavigate();

  // Memoize total calculation
  const totalDue = useMemo(() => {
    return decks.reduce((acc, deck) => acc + getDueCards(deck.cards).length, 0);
  }, [decks]);

  return (
    <div className="p-4 pb-24 max-w-md mx-auto min-h-screen">
      <header className="mb-6 pt-4">
        <h1 className="text-3xl font-bold text-gray-800">Hi, {user.name.split(' ')[0]}!</h1>
        <p className="text-gray-400 text-sm font-bold mb-4">Let's learn something new.</p>
        <HabitChain history={user.history} />
      </header>

      {totalDue === 0 && decks.length > 0 && (
         <div className="bg-emerald-100 border-2 border-emerald-500 p-4 rounded-lg mb-6 flex items-center gap-3 animate-fade-in-up">
            <i className="fas fa-mug-hot text-emerald-600 text-2xl"></i>
            <p className="text-emerald-800 font-bold">All caught up. Enjoy your day!</p>
         </div>
      )}

      {decks.length === 0 ? (
        <div className="text-center py-20 opacity-50">
          <i className="fas fa-layer-group text-6xl text-gray-300 mb-4"></i>
          <p className="font-bold text-xl">No decks yet.</p>
          <p>Tap the big + button below.</p>
        </div>
      ) : (
        decks.map(deck => (
          <DeckCard 
            key={deck.id} 
            deck={deck} 
            onStudy={() => navigate(`/study/${deck.id}`)}
            onManage={() => navigate(`/deck/${deck.id}`)}
            onDelete={() => onRequestDelete(deck.id)}
          />
        ))
      )}
    </div>
  );
};

const CreateDeckScreen: React.FC<{ decks: Deck[], onAddDeck: (deck: Deck) => void }> = ({ decks, onAddDeck }) => {
  const [topic, setTopic] = useState('');
  const navigate = useNavigate();

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic.trim()) return;
    const newDeck: Deck = {
        id: uuidv4(),
        title: topic,
        description: 'New Deck',
        color: 'bg-white', 
        cards: []
    };
    onAddDeck(newDeck);
    navigate(`/deck/${newDeck.id}`);
  };

  // Deck Cap: 2
  if (decks.length >= 2) {
    return (
        <div className="p-6 max-w-md mx-auto pt-12 text-center h-screen flex flex-col items-center justify-center">
            <div className="mb-6 text-gray-300">
                <i className="fas fa-layer-group text-6xl"></i>
                <div className="text-4xl absolute -mt-4 ml-8 bg-[#FDFBF7] rounded-full text-bast-main">
                    <i className="fas fa-ban"></i>
                </div>
            </div>
            <h2 className="text-3xl font-bold mb-4 text-gray-800">Deck Limit Reached</h2>
            <p className="text-gray-500 text-lg mb-8">You can only manage 2 decks at a time. Finish or delete one to start another.</p>
            <button 
                onClick={() => navigate('/')}
                className="w-full bg-white text-gray-800 py-4 rounded-lg font-bold text-lg border-2 border-gray-800 shadow-[4px_4px_0px_#2d3748] active:translate-y-1 active:shadow-none transition-all"
            >
                Back to Decks
            </button>
        </div>
    );
  }

  return (
    <div className="p-6 max-w-md mx-auto pt-12">
      <h2 className="text-3xl font-bold mb-6 text-gray-800">New Deck</h2>
      <form onSubmit={handleCreate} className="space-y-6">
           <div>
            <label className="block text-gray-500 font-bold mb-2">Deck Title</label>
            <input 
              type="text" 
              value={topic}
              maxLength={40} // Limit title length
              onChange={(e) => setTopic(e.target.value)}
              placeholder="e.g. Spanish Basics (Max 40)"
              autoFocus
              className="w-full bg-white text-gray-900 border-2 border-gray-800 rounded-lg p-4 text-xl outline-none focus:border-bast-main"
            />
            <div className="text-right text-sm text-gray-400 mt-1">{topic.length}/40</div>
          </div>
          <button 
            type="submit"
            disabled={!topic}
            className="w-full bg-bast-main text-white py-4 rounded-lg font-bold text-lg border-2 border-gray-900 shadow-[4px_4px_0px_#2d3748] active:translate-y-1 active:shadow-none transition-all"
          >
            Create Deck
          </button>
      </form>
    </div>
  );
};

const DeckDetailScreen: React.FC<{ 
  decks: Deck[]; 
  setDecks: React.Dispatch<React.SetStateAction<Deck[]>>;
  onRequestDeleteCard: (cardId: string) => void;
  onCardAdded: () => void;
}> = ({ decks, setDecks, onRequestDeleteCard, onCardAdded }) => {
  const { deckId } = useParams();
  const navigate = useNavigate();
  const deck = decks.find(d => d.id === deckId);
  const [front, setFront] = useState('');
  const [back, setBack] = useState('');
  const [isAdding, setIsAdding] = useState(false);
  const [error, setError] = useState('');

  // Refs for adding
  const frontInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isAdding) {
      frontInputRef.current?.focus();
    }
  }, [isAdding]);

  if (!deck) return <div>Deck not found</div>;

  const handleAddCard = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!front.trim()) {
      setError('Please fill in the Front of the card.');
      return;
    }
    if (!back.trim()) {
      setError('Please fill in the Back of the card.');
      return;
    }

    if (deck.cards.length >= 40) {
        setError("Deck limit reached (40 cards).");
        return;
    }

    const newCard: Card = {
      id: uuidv4(),
      front,
      back,
      createdAt: Date.now(),
      currentLevel: 1, 
      nextReviewDate: Date.now(),
      isRetired: false,
      timesForgotten: 0,
      timesRemembered: 0
    };

    setDecks(prev => prev.map(d => {
      if (d.id === deckId) {
        return { ...d, cards: [...d.cards, newCard] };
      }
      return d;
    }));
    
    // Logic: If user had a streak for today, invalidate it because they have new work to do
    onCardAdded();

    setFront('');
    setBack('');
    setIsAdding(false);
  };

  const isFull = deck.cards.length >= 40;

  return (
    <div className="min-h-screen bg-[#FDFBF7] pb-20">
      <div className="bg-white p-6 border-b-2 border-gray-800 sticky top-0 z-10">
        <div className="max-w-md mx-auto flex items-center justify-between gap-4">
          <button onClick={() => navigate('/')} className="text-gray-500 hover:text-gray-900 flex-shrink-0 w-10 h-10 flex items-center justify-center">
             <i className="fas fa-arrow-left text-xl"></i>
          </button>
          
          <h1 className="text-xl font-bold truncate flex-1 text-center min-w-0">{deck.title}</h1>
          
          {!isFull ? (
             <button 
                onClick={() => setIsAdding(!isAdding)}
                className="w-10 h-10 rounded-full border-2 border-gray-800 flex items-center justify-center bg-gray-100 active:bg-gray-200 transition-colors flex-shrink-0"
            >
                <i className={`fas ${isAdding ? 'fa-minus' : 'fa-plus'}`}></i>
            </button>
          ) : (
            <span className="text-xs font-bold text-red-500 bg-red-100 px-2 py-1 rounded border border-red-200 flex-shrink-0">Max 40</span>
          )}
        </div>
      </div>

      <div className="max-w-md mx-auto p-4 space-y-4">
        {isAdding && (
          <form onSubmit={handleAddCard} className="bg-white p-4 rounded-lg border-2 border-gray-800 shadow-[4px_4px_0px_#2d3748] animate-fade-in-up">
            <h3 className="font-bold text-bast-main mb-4 uppercase text-sm">Create Card</h3>
            <div className="space-y-4">
              <div>
                <label className="text-xs font-bold text-gray-400">FRONT (Max 280)</label>
                <input 
                  ref={frontInputRef}
                  value={front} 
                  maxLength={280}
                  onChange={e => { setFront(e.target.value); setError(''); }}
                  className="w-full border-b-2 border-gray-200 p-2 outline-none focus:border-bast-main text-gray-900 bg-white placeholder-gray-400 font-bold"
                  placeholder="Question or Term"
                  autoComplete="off"
                />
                <div className={`text-right text-xs mt-1 ${front.length > 250 ? 'text-red-500 font-bold' : 'text-gray-400'}`}>
                  {front.length}/280
                </div>
              </div>
              <div>
                <label className="text-xs font-bold text-gray-400">BACK (Max 280)</label>
                <textarea 
                  value={back} 
                  maxLength={280}
                  onChange={e => { setBack(e.target.value); setError(''); }}
                  className="w-full border-b-2 border-gray-200 p-2 outline-none focus:border-bast-main min-h-[80px] text-gray-900 bg-white placeholder-gray-400"
                  placeholder="Answer or Definition"
                  style={{ color: '#1a202c', backgroundColor: '#ffffff' }}
                />
                <div className={`text-right text-xs mt-1 ${back.length > 250 ? 'text-red-500 font-bold' : 'text-gray-400'}`}>
                  {back.length}/280
                </div>
              </div>

              {error && <p className="text-red-500 font-bold text-sm bg-red-50 p-2 rounded flex items-center gap-2"><i className="fas fa-exclamation-triangle"></i> {error}</p>}

              <button type="submit" className="w-full bg-gray-900 text-white font-bold py-3 rounded-md hover:bg-gray-800 transition-colors shadow-md active:shadow-none active:translate-y-0.5">
                Save Card
              </button>
            </div>
          </form>
        )}

        <div className="space-y-3">
          {deck.cards.length === 0 && !isAdding && (
              <div className="text-center text-gray-400 py-10">
                  <p>This deck is empty.</p>
                  <p className="text-sm">Tap + to add a card.</p>
              </div>
          )}
          {deck.cards.slice().reverse().map(card => (
            <div key={card.id} className="bg-white p-4 rounded-lg border-2 border-gray-200 flex justify-between items-start">
              <div className="flex-1 pr-4 min-w-0">
                <p className="font-bold text-gray-800 mb-1 line-clamp-2">{card.front}</p>
                <p className="text-gray-500 text-sm line-clamp-2">{card.back}</p>
                <div className="mt-2 flex gap-2">
                   <span className="text-[10px] bg-gray-100 px-2 py-1 rounded font-bold text-gray-500">Lvl {card.currentLevel}</span>
                   {card.isRetired && <span className="text-[10px] bg-yellow-100 text-yellow-700 px-2 py-1 rounded font-bold">Retired</span>}
                </div>
              </div>
              <button 
                onClick={() => onRequestDeleteCard(card.id)} 
                className="text-gray-300 hover:text-red-500 px-2 py-2 flex-shrink-0"
              >
                <i className="fas fa-trash text-lg"></i>
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

const StudyScreen: React.FC<{ 
  decks: Deck[]; 
  updateCard: (deckId: string, card: Card) => void;
  updateUserStreak: () => void;
}> = ({ decks, updateCard, updateUserStreak }) => {
  const { deckId } = useParams();
  const navigate = useNavigate();
  const deck = decks.find(d => d.id === deckId);
  const [sessionQueue, setSessionQueue] = useState<Card[]>([]);
  const [currentCard, setCurrentCard] = useState<Card | null>(null);
  const [isInitialized, setIsInitialized] = useState(false);
  const [turn, setTurn] = useState(0); // Added to force re-render on same card
  
  // Initialize Queue
  useEffect(() => {
    if (deck && !isInitialized) {
      const due = getDueCards(deck.cards);
      setSessionQueue(due);
      if (due.length > 0) {
        setCurrentCard(due[0]);
      }
      setIsInitialized(true);
    }
  }, [deck, isInitialized]); 

  const handleResult = (remembered: boolean) => {
    if (!deck || !currentCard) return;

    const updatedCard = calculateReview(currentCard, remembered);
    updateCard(deck.id, updatedCard);
    
    let nextQueue = [...sessionQueue];
    
    if (remembered) {
      nextQueue.shift(); // Remove current
    } else {
      // Move to back of queue to review again this session
      const failed = nextQueue.shift();
      if (failed) {
        // Important: Update the card in the queue so it has reset stats if reviewed again in this session
        nextQueue.push({ ...updatedCard }); 
      }
    }

    setSessionQueue(nextQueue);
    setTurn(prev => prev + 1); // Increment turn
    
    if (nextQueue.length > 0) {
      setCurrentCard(nextQueue[0]);
    } else {
      setCurrentCard(null);
      updateUserStreak();
    }
  };

  if (!deck) return <div>Deck not found</div>;

  if (!isInitialized) {
      return <div className="h-screen bg-[#FDFBF7]"></div>;
  }

  if (!currentCard) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen p-6 text-center bg-[#FDFBF7]">
        <div className="w-24 h-24 bg-yellow-400 rounded-full flex items-center justify-center mb-6 border-2 border-gray-900 shadow-[4px_4px_0px_#2d3748] animate-bounce">
          <i className="fas fa-star text-4xl text-white"></i>
        </div>
        
        <h2 className="text-3xl font-bold text-gray-800 mb-2">Fantastic!</h2>
        <p className="text-gray-500 mb-8 text-lg">You've cleared the stack.</p>
        
        <button 
          onClick={() => navigate('/')} 
          className="px-8 py-4 bg-white border-2 border-gray-900 rounded-lg font-bold shadow-[4px_4px_0px_#2d3748] active:translate-y-1 active:shadow-none transition-all"
        >
          Back to Decks
        </button>
      </div>
    );
  }

  // Force re-render of CardFlip when card or queue length changes OR when turn increments.
  // This ensures that if the same card appears again (e.g. forgot last card), the component remounts and resets flip state.
  const cardKey = `${currentCard.id}-${turn}`;

  return (
    <div className="h-screen flex flex-col bg-[#FDFBF7]">
      <div className="flex items-center justify-between p-4">
        <button onClick={() => navigate('/')} className="text-gray-400 hover:text-gray-800">
          <i className="fas fa-times text-2xl"></i>
        </button>
        <span className="font-bold text-gray-400 font-hand">{sessionQueue.length} cards left</span>
      </div>

      <div className="flex-1 p-6 flex flex-col max-w-lg mx-auto w-full">
         <CardFlip 
            key={cardKey}
            card={currentCard} 
            onResult={handleResult} 
         />
      </div>
    </div>
  );
};

const StatsScreen: React.FC<{ decks: Deck[] }> = ({ decks }) => {
  const cards = decks.flatMap(d => d.cards);
  
  // Count by level
  const levels = [0,0,0,0,0,0,0,0,0]; // 0-8 (0 unused)
  let retired = 0;
  
  cards.forEach(c => {
    if (c.isRetired) retired++;
    else if (c.currentLevel <= 8) levels[c.currentLevel]++;
  });

  return (
    <div className="p-6 max-w-md mx-auto pt-10 pb-24">
      <h2 className="text-3xl font-bold mb-6 text-gray-800">Your Brain</h2>
      
      <div className="bg-white p-6 rounded-lg border-2 border-gray-800 shadow-[4px_4px_0px_#2d3748] mb-6">
         <h3 className="font-bold text-gray-500 uppercase text-xs mb-4">The Leitner Boxes</h3>
         <div className="space-y-3">
            {[1,2,3,4,5,6,7,8].map(lvl => (
               <div key={lvl} className="flex items-center gap-3">
                  <span className="w-6 font-bold text-gray-400">{lvl}</span>
                  <div className="flex-1 h-4 bg-gray-100 rounded-full border border-gray-300 overflow-hidden">
                     <div className="h-full bg-bast-main" style={{ width: `${(levels[lvl] / (cards.length || 1)) * 100}%` }}></div>
                  </div>
                  <span className="text-sm font-bold">{levels[lvl]}</span>
               </div>
            ))}
         </div>
         <div className="mt-6 pt-4 border-t-2 border-dashed border-gray-200 flex justify-between items-center">
            <span className="font-bold text-gray-600">Card Heaven (Retired)</span>
            <span className="text-xl font-bold text-yellow-500">{retired}</span>
         </div>
      </div>
    </div>
  );
};

// --- App Controllers ---

const AppContent: React.FC = () => {
  // Use v4 key for breaking changes (age -> dob)
  // Wrapped in try-catch to prevent Uncaught SyntaxError on corrupt JSON
  const [user, setUser] = useState<UserProfile | null>(() => {
    try {
      const saved = localStorage.getItem('bast_user_v4'); 
      return saved ? JSON.parse(saved) : null;
    } catch (e) {
      console.error("Failed to parse user profile", e);
      return null;
    }
  });

  const [decks, setDecks] = useState<Deck[]>(() => {
    try {
      const saved = localStorage.getItem('bast_decks');
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      console.error("Failed to parse decks", e);
      return [];
    }
  });

  const [currentTab, setCurrentTab] = useState<Tab>(Tab.HOME);
  const [deleteModal, setDeleteModal] = useState<{ type: 'deck' | 'card', id: string } | null>(null);

  const location = useLocation();
  const navigate = useNavigate();

  // Notification Scheduler Logic
  // This runs locally when the app is open/minimized in PWA mode.
  useEffect(() => {
    if (!user || !user.notificationsEnabled || !user.reminderTime) return;

    const checkAndNotify = () => {
        const now = new Date();
        const currentHM = now.toTimeString().slice(0, 5); // "HH:mm" local time
        const todayISO = getLocalDate();

        if (currentHM === user.reminderTime) {
            // Check if user already studied today
            if (user.history.includes(todayISO)) return;

            // Check if there are cards due
            const totalDue = decks.reduce((acc, deck) => acc + getDueCards(deck.cards).length, 0);
            
            if (totalDue > 0) {
                // Prevent spamming notification multiple times in the same minute
                const lastNotified = sessionStorage.getItem('bast_last_notified');
                if (lastNotified !== todayISO) {
                    if (Notification.permission === 'granted') {
                        // Safe notification firing
                        try {
                          new Notification("Time to Learn!", {
                            body: `You have ${totalDue} cards ready for review. Keep your streak alive!`,
                            icon: '/favicon.ico',
                            tag: 'bast-reminder' // Android: collapses multiple notifications
                          });
                          sessionStorage.setItem('bast_last_notified', todayISO);
                        } catch(e) {
                          console.error("Notification failed", e);
                        }
                    }
                }
            }
        }
    };

    const intervalId = setInterval(checkAndNotify, 60000); // Check every minute
    checkAndNotify(); // Check immediately on mount

    return () => clearInterval(intervalId);
  }, [user, decks]); // Re-run if user pref changes or card count changes (techincally only need to check count inside interval, but this is safe)

  useEffect(() => {
    if (user) localStorage.setItem('bast_user_v4', JSON.stringify(user));
  }, [user]);

  useEffect(() => {
    localStorage.setItem('bast_decks', JSON.stringify(decks));
  }, [decks]);

  useEffect(() => {
    if (location.pathname === '/') setCurrentTab(Tab.HOME);
    else if (location.pathname === '/add') setCurrentTab(Tab.ADD);
    else if (location.pathname === '/stats') setCurrentTab(Tab.STATS);
  }, [location]);

  const handleTabChange = (tab: Tab) => {
    setCurrentTab(tab);
    if (tab === Tab.HOME) navigate('/');
    if (tab === Tab.ADD) navigate('/add');
    if (tab === Tab.STATS) navigate('/stats');
  };

  const updateCardInDeck = (deckId: string, updatedCard: Card) => {
    setDecks(prev => prev.map(d => {
      if (d.id !== deckId) return d;
      return {
        ...d,
        cards: d.cards.map(c => c.id === updatedCard.id ? updatedCard : c)
      };
    }));
  };

  const handleAddDeck = (deck: Deck) => {
    setDecks(prev => [...prev, deck]);
  };

  const handleUpdateStreak = () => {
    if (!user) return;
    const today = getLocalDate();
    
    if (user.lastStudyDate !== today) {
       const newHistory = [...user.history];
       if (!newHistory.includes(today)) {
         newHistory.push(today);
       }
       
       setUser({ 
         ...user, 
         lastStudyDate: today, 
         history: newHistory,
         streak: user.streak + 1 
       });
    } else {
        // Even if study date is today, ensure it's in history
        if (!user.history.includes(today)) {
             setUser({ 
                 ...user, 
                 history: [...user.history, today]
            });
        }
    }
  };

  const handleNewCardAdded = () => {
      if (!user) return;
      const today = getLocalDate();
      
      // If the user has already studied today (it's in history), remove it
      // because they now have new cards to study.
      if (user.history.includes(today)) {
          setUser({
              ...user,
              history: user.history.filter(d => d !== today)
          });
      }
  };

  const completeOnboarding = (profile: UserProfile) => {
      setDecks([]);
      setUser(profile);
  };

  const confirmDelete = () => {
    if (!deleteModal) return;

    if (deleteModal.type === 'deck') {
      setDecks(prev => prev.filter(d => d.id !== deleteModal.id));
    } else if (deleteModal.type === 'card') {
      setDecks(prev => prev.map(d => ({
        ...d,
        cards: d.cards.filter(c => c.id !== deleteModal.id)
      })));
    }
    setDeleteModal(null);
  };

  if (!user || !user.onboardingCompleted) {
    return (
      <ErrorBoundary>
        <OnboardingFlow onComplete={completeOnboarding} />
      </ErrorBoundary>
    );
  }

  const isFullScreen = location.pathname.includes('/study/') || location.pathname.includes('/deck/');

  return (
    <ErrorBoundary>
      <Routes>
        <Route 
          path="/" 
          element={<HomeScreen decks={decks} user={user} setDecks={setDecks} onRequestDelete={(id) => setDeleteModal({ type: 'deck', id })} />} 
        />
        <Route path="/add" element={<CreateDeckScreen decks={decks} onAddDeck={handleAddDeck} />} />
        <Route path="/stats" element={<StatsScreen decks={decks} />} />
        <Route 
          path="/deck/:deckId" 
          element={
            <DeckDetailScreen 
              decks={decks} 
              setDecks={setDecks} 
              onRequestDeleteCard={(id) => setDeleteModal({ type: 'card', id })} 
              onCardAdded={handleNewCardAdded}
            />
          } 
        />
        <Route path="/study/:deckId" element={<StudyScreen decks={decks} updateCard={updateCardInDeck} updateUserStreak={handleUpdateStreak} />} />
      </Routes>
      
      {!isFullScreen && (
        <Navigation currentTab={currentTab} onTabChange={handleTabChange} />
      )}

      <ConfirmationModal 
        isOpen={!!deleteModal}
        title={deleteModal?.type === 'deck' ? "Delete Deck?" : "Delete Card?"}
        message={deleteModal?.type === 'deck' 
           ? "This will delete all cards inside. This action cannot be undone." 
           : "Are you sure you want to remove this card?"}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteModal(null)}
      />
    </ErrorBoundary>
  );
};

const App: React.FC = () => {
  return (
    <HashRouter>
      <AppContent />
    </HashRouter>
  );
};

export default App;