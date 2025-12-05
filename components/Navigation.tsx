import React from 'react';
import { Tab } from '../types';

interface NavigationProps {
  currentTab: Tab;
  onTabChange: (tab: Tab) => void;
}

const Navigation: React.FC<NavigationProps> = ({ currentTab, onTabChange }) => {
  const getButtonClass = (tab: Tab) =>
    `flex flex-col items-center justify-end w-full h-full pb-2 transition-all duration-200 ${
      currentTab === tab 
        ? 'text-bast-main scale-110 -translate-y-1' 
        : 'text-gray-400 hover:text-gray-600'
    }`;

  return (
    <nav className="fixed bottom-0 left-0 w-full h-24 bg-[#FDFBF7] border-t-2 border-gray-800 z-50 pt-4">
      <div className="flex justify-around items-end h-full max-w-md mx-auto pb-4">
        <button onClick={() => onTabChange(Tab.HOME)} className={getButtonClass(Tab.HOME)}>
          <i className="fas fa-layer-group text-2xl"></i>
          <span className="text-sm font-bold">Decks</span>
        </button>
        
        <button onClick={() => onTabChange(Tab.ADD)} className="group relative -top-8">
          <div className="bg-bast-main w-16 h-16 rounded-full border-2 border-gray-900 shadow-[4px_4px_0px_rgba(0,0,0,0.8)] flex items-center justify-center transform transition-transform group-active:translate-y-1 group-active:shadow-[2px_2px_0px_rgba(0,0,0,0.8)]">
            <i className="fas fa-plus text-white text-3xl"></i>
          </div>
        </button>
        
        <button onClick={() => onTabChange(Tab.STATS)} className={getButtonClass(Tab.STATS)}>
          <i className="fas fa-chart-line text-2xl"></i>
          <span className="text-sm font-bold">Stats</span>
        </button>
      </div>
    </nav>
  );
};

export default Navigation;