import { Card } from '../types';

// Leitner System Implementation
// Level 1: 1 Day
// Level 2: 2 Days
// Level 3: 4 Days
// Level 4: 8 Days
// Level 5: 16 Days
// Level 6: 32 Days
// Level 7: 64 Days 
// Level 8: 128 Days -> Retire

export const calculateReview = (card: Card, remembered: boolean): Card => {
  const newCard = { ...card };
  const now = Date.now();
  const oneDay = 24 * 60 * 60 * 1000;

  if (remembered) {
    newCard.timesRemembered += 1;
    
    // If completed Level 8, retire
    if (newCard.currentLevel >= 8) {
      newCard.isRetired = true;
      newCard.nextReviewDate = now + (365 * oneDay); // Review in a year
    } else {
      newCard.currentLevel += 1;
      // Formula: 2^(Level-1)
      const days = Math.pow(2, newCard.currentLevel - 1);
      newCard.nextReviewDate = now + (days * oneDay);
    }
  } else {
    // Forgot
    newCard.timesForgotten += 1;
    newCard.currentLevel = 1; // Reset to Level 1
    newCard.nextReviewDate = now; // Due immediately
    newCard.isRetired = false;
  }

  return newCard;
};

export const getDueCards = (cards: Card[]): Card[] => {
  const now = Date.now();
  // Return non-retired cards that are due
  return cards
    .filter(c => !c.isRetired && c.nextReviewDate <= now)
    .sort((a, b) => a.nextReviewDate - b.nextReviewDate);
};