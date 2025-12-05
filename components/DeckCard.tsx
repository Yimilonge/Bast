import React from 'react';
import { Deck } from '../types';
import { getDueCards } from '../services/srs';

interface DeckCardProps {
  deck: Deck;
  onStudy: () => void;
  onManage: () => void;
  onDelete: () => void;
}

const DeckCard: React.FC<DeckCardProps> = ({ deck, onStudy, onManage, onDelete }) => {
  const dueCount = getDueCards(deck.cards).length;
  const totalCount = deck.cards.length;

  return (
    <div 
      onClick={onManage}
      className="bg-white p-5 mb-5 sketchy-box relative group cursor-pointer"
      style={{
        borderRadius: '2px 2px 2px 2px', // Slight irregularity handled by global CSS or keep simple
      }}
    >
      {/* Tape Effect */}
      <div className="absolute -top-3 left-1/2 transform -translate-x-1/2 w-24 h-6 bg-yellow-100/80 border border-yellow-200/50 rotate-1 shadow-sm"></div>

      <div className="flex justify-between items-start gap-4">
        <div className="flex-1 min-w-0">
          <h3 className="text-2xl font-bold text-gray-800 mb-1 leading-none truncate">{deck.title}</h3>
          <p className="text-gray-500 text-sm italic font-hand">{deck.cards.length} cards in stack</p>
        </div>
        
        <button 
          onClick={(e) => { e.stopPropagation(); onDelete(); }} 
          className="relative z-20 text-gray-300 hover:text-red-500 p-2 transition-colors flex-shrink-0"
        >
          <i className="fas fa-trash-alt text-xl"></i>
        </button>
      </div>

      <div className="mt-6 flex items-end justify-between">
        <div className="flex items-center gap-2">
           <div className="text-center">
              <span className={`block text-2xl font-bold leading-none ${dueCount > 0 ? 'text-bast-main' : 'text-emerald-500'}`}>
                {dueCount}
              </span>
              <span className="text-xs text-gray-400 uppercase tracking-widest">Due</span>
           </div>
        </div>

        <button 
          onClick={(e) => { e.stopPropagation(); onStudy(); }}
          disabled={dueCount === 0}
          className={`px-6 py-2 border-2 border-gray-900 font-bold text-lg shadow-[2px_2px_0px_#2d3748] active:translate-y-0.5 active:shadow-none transition-all
            ${dueCount > 0 
              ? 'bg-bast-main text-white hover:bg-pink-600' 
              : 'bg-gray-200 text-gray-400 cursor-not-allowed border-gray-400 shadow-none'}`}
        >
          {dueCount > 0 ? 'Play' : 'Done!'}
        </button>
      </div>
    </div>
  );
};

export default DeckCard;