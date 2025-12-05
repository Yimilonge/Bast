import React, { useState, useEffect } from 'react';
import { Card } from '../types';

interface CardFlipProps {
  card: Card;
  onResult: (remembered: boolean) => void;
}

const CardFlip: React.FC<CardFlipProps> = ({ card, onResult }) => {
  const [isFlipped, setIsFlipped] = useState(false);

  useEffect(() => {
    setIsFlipped(false);
  }, [card.id]);

  const toggleFlip = (e: React.MouseEvent) => {
    // Prevent event from bubbling if it was triggered by buttons
    e.stopPropagation();
    setIsFlipped(!isFlipped);
  };

  return (
    <div className="flex flex-col h-full items-center justify-between pb-4 relative">
      {/* Card Area */}
      <div 
        className="relative w-full flex-grow cursor-pointer perspective-1000 my-4 group z-10"
        onClick={toggleFlip}
      >
        <div 
          className={`w-full h-full relative transform-style-3d transition-transform duration-500 ease-in-out ${isFlipped ? 'rotate-y-180' : ''}`}
        >
          {/* Front */}
          <div className="absolute w-full h-full backface-hidden bg-white text-gray-800 sketchy-box p-8 flex flex-col items-center justify-center">
            {/* Index card lines */}
            <div className="absolute top-12 left-0 w-full h-px bg-red-200"></div>
            <div className="absolute top-0 left-0 w-full h-full pointer-events-none" style={{ backgroundImage: 'linear-gradient(transparent 29px, #e5e7eb 30px)', backgroundSize: '100% 30px' }}></div>
            
            <div className="relative z-10 text-center w-full h-full flex flex-col overflow-hidden">
              <span className="flex-shrink-0 text-sm text-gray-400 uppercase tracking-widest bg-white px-2 mx-auto mb-4 relative z-20">Front</span>
              
              <div className="flex-grow overflow-y-auto no-scrollbar flex items-center justify-center">
                 <p className="text-3xl font-bold leading-relaxed break-words w-full max-h-full">{card.front}</p>
              </div>
            </div>
            
            <span className="absolute bottom-6 text-sm text-gray-400 animate-bounce">Tap to flip</span>
          </div>

          {/* Back */}
          <div className="absolute w-full h-full backface-hidden bg-white text-gray-800 sketchy-box p-8 flex flex-col items-center justify-center rotate-y-180">
             {/* Index card lines */}
             <div className="absolute top-12 left-0 w-full h-px bg-red-200"></div>
             <div className="absolute top-0 left-0 w-full h-full pointer-events-none" style={{ backgroundImage: 'linear-gradient(transparent 29px, #e5e7eb 30px)', backgroundSize: '100% 30px' }}></div>

             <div className="relative z-10 text-center w-full h-full flex flex-col overflow-hidden">
                <span className="flex-shrink-0 text-sm text-gray-400 uppercase tracking-widest bg-white px-2 mx-auto mb-4 relative z-20">Back</span>
                
                <div className="flex-grow overflow-y-auto no-scrollbar flex items-center justify-center">
                   <p className="text-3xl font-bold leading-relaxed text-bast-main break-words w-full max-h-full">{card.back}</p>
                </div>
             </div>
          </div>
        </div>
      </div>

      {/* Controls */}
      <div className={`w-full transition-all duration-300 relative z-50 ${isFlipped ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4 pointer-events-none'}`}>
        <div className="flex gap-4">
          <button 
            onClick={(e) => { e.stopPropagation(); onResult(false); }}
            className="flex-1 py-4 bg-white border-2 border-gray-900 rounded-lg shadow-[4px_4px_0px_#2d3748] active:translate-y-1 active:shadow-none transition-all flex flex-col items-center cursor-pointer hover:bg-red-50"
          >
            <i className="fas fa-times text-2xl text-red-500 mb-1"></i>
            <span className="font-bold text-gray-700">Forgot</span>
            <span className="text-xs text-gray-400">Reset to Lvl 1</span>
          </button>

          <button 
            onClick={(e) => { e.stopPropagation(); onResult(true); }}
            className="flex-1 py-4 bg-bast-main border-2 border-gray-900 rounded-lg shadow-[4px_4px_0px_#2d3748] active:translate-y-1 active:shadow-none transition-all flex flex-col items-center text-white cursor-pointer hover:bg-bast-dark"
          >
            <i className="fas fa-check text-2xl mb-1"></i>
            <span className="font-bold">Remembered</span>
            <span className="text-xs text-pink-200">Level Up!</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default CardFlip;