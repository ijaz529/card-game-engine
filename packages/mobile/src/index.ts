// ─── Theme ───
export { ThemeProvider, useTheme, buildTheme, Spacing, BorderRadius, FontSize } from './theme/ThemeProvider';
export type { AppTheme } from './theme/ThemeProvider';

// ─── Providers ───
export { GameConfigProvider, useGameConfig } from './providers/GameConfigProvider';

// ─── Components ───
export { GameCard } from './components/GameCard';
export { StatComparison } from './components/StatComparison';
export { RoundResultOverlay } from './components/RoundResultOverlay';
export type { RoundResultParticipant } from './components/RoundResultOverlay';
export { MatchIntroOverlay, MATCH_INTRO_TOTAL_MS } from './components/MatchIntroOverlay';
export { TurnTimer } from './components/TurnTimer';
export { ScoreTracker } from './components/ScoreTracker';
export { CoinBalance } from './components/CoinBalance';
export { XPBar } from './components/XPBar';
export { DeckViewerModal } from './components/DeckViewerModal';
export { HowToPlayModal } from './components/HowToPlayModal';
export { HowToPlaySlide } from './components/HowToPlaySlide';

// ─── Hooks ───
export { useSocket } from './hooks/useSocket';
export { useGame } from './hooks/useGame';
export type { GameState } from './hooks/useGame';
export { useHowToPlay } from './hooks/useHowToPlay';

// ─── Services ───
export { initApi, getApi } from './services/api';
export { initSockets, connectSocket, disconnectSocket, disconnectAllSockets, getSocket } from './services/socket';
export { createStorage } from './services/storage';
export type { GameStorage } from './services/storage';

// ─── Navigation ───
export { buildNavigationConfig, ModuleProviders } from './navigation/NavigationFactory';
export type { NavigationConfig } from './navigation/NavigationFactory';
