import {
  AlertTriangle,
  Bell,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Gamepad2,
  Home,
  Lock,
  LogOut,
  MessageSquare,
  Palette,
  Puzzle,
  Shield,
  ShieldAlert,
  Swords,
  Trophy,
  User,
  Users,
} from 'lucide-react';
import { Club, ModerationState, NavTab, PlayerProfile } from '../types/game';
import { formatRemainingBan, isUserBanned } from '../utils/moderation';
import { isTournamentUnlocked } from '../utils/tournaments';
import { getUsernameStyle } from '../utils/usernameFonts';
import { getLeagueTier } from '../utils/wordleEngine';
import { Avatar } from './Avatar';
import { CountryFlag } from './CountryFlag';
import { ClubTagBadge, PlayerTag } from './PlayerTag';
import { RankEmblem } from './RankEmblem';
import { WerdullLogo } from './WerdullLogo';

interface SidebarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  profile: PlayerProfile;
  userClub: Club | null;
  moderation: ModerationState;
  unreadNotificationsCount: number;
  onOpenNotifications: () => void;
  onLogOut: () => void;
  nowMs: number;
  collapsed: boolean;
  onToggleCollapse: () => void;
  hasActiveGame?: boolean;
}

export const NAV_ITEMS: {
  id: NavTab;
  label: string;
  mobileLabel: string;
  icon: typeof Gamepad2;
}[] = [
  { id: 'home', label: 'Home', mobileLabel: 'Home', icon: Home },
  { id: 'play', label: 'Play', mobileLabel: 'Play', icon: Gamepad2 },
  { id: 'tournaments', label: 'Tournaments', mobileLabel: 'Tourneys', icon: Swords },
  { id: 'puzzles', label: 'Puzzles', mobileLabel: 'Puzzles', icon: Puzzle },
  { id: 'learn', label: 'Learn', mobileLabel: 'Learn', icon: BookOpen },
  { id: 'leaderboard', label: 'Leaderboard', mobileLabel: 'Ranks', icon: Trophy },
  { id: 'clubs', label: 'Clubs', mobileLabel: 'Clubs', icon: Shield },
  { id: 'community', label: 'Community', mobileLabel: 'Feed', icon: Users },
  { id: 'social', label: 'Messages', mobileLabel: 'Chat', icon: MessageSquare },
  { id: 'profile', label: 'Profile', mobileLabel: 'Profile', icon: User },
  { id: 'customize', label: 'Customize', mobileLabel: 'Theme', icon: Palette },
];

export function Sidebar({
  activeTab,
  onSelectTab,
  profile,
  userClub,
  moderation,
  unreadNotificationsCount,
  onOpenNotifications,
  onLogOut,
  nowMs,
  collapsed,
  onToggleCollapse,
  hasActiveGame = false,
}: SidebarProps) {
  const isUnrated = profile.placementMatchesPlayed < 3;
  const league = getLeagueTier(profile.elo, isUnrated);
  const banned = isUserBanned(moderation, nowMs);
  const tourneysUnlocked = isTournamentUnlocked(profile);

  return (
    <>
      {/* Desktop Chess.com-style Collapsible Left Sidebar */}
      <aside
        className={`hidden md:flex md:flex-col md:shrink-0 md:sticky md:top-0 md:h-screen md:overflow-y-auto bg-[var(--bg-sidebar)] border-r border-[var(--border-subtle)] justify-between transition-[width] duration-200 ${
          collapsed ? 'md:w-[76px]' : 'md:w-64'
        }`}
      >
        <div className={collapsed ? 'p-3' : 'p-4'}>
          {/* Top Brand Header + Collapse Toggle */}
          <div
            className={`flex items-center mb-5 ${
              collapsed ? 'flex-col gap-2.5' : 'justify-between gap-2'
            }`}
          >
            <button
              type="button"
              onClick={() => onSelectTab('home')}
              className="flex items-center gap-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] rounded-lg"
            >
              <WerdullLogo size={34} />
              {!collapsed && (
                <span className="font-display font-bold text-xl tracking-tight text-[var(--text-primary)] whitespace-nowrap">
                  Werdull
                </span>
              )}
            </button>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={onOpenNotifications}
                aria-label={`Notifications (${unreadNotificationsCount} unread)`}
                title="Notifications Inbox"
                className="relative p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)] transition-colors"
              >
                <Bell className="w-4 h-4" />
                {unreadNotificationsCount > 0 && (
                  <span
                    style={{
                      backgroundColor: 'var(--accent)',
                      color: 'var(--accent-text)',
                    }}
                    className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full text-[10px] font-mono font-bold flex items-center justify-center leading-none"
                  >
                    {unreadNotificationsCount > 9 ? '9+' : unreadNotificationsCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={onToggleCollapse}
                aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)] transition-colors"
              >
                {collapsed ? (
                  <ChevronRight className="w-4 h-4" />
                ) : (
                  <ChevronLeft className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>

          <nav aria-label="Primary Navigation" className="space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              const showPlayPulse = item.id === 'play' && hasActiveGame && activeTab !== 'play';
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  title={collapsed ? item.label : undefined}
                  aria-label={item.label}
                  className={`relative w-full flex items-center ${
                    collapsed ? 'justify-center px-2' : 'justify-between px-3.5'
                  } py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
                    isActive
                      ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)]'
                  }`}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <Icon
                      className="w-[18px] h-[18px] shrink-0"
                      style={{
                        color: isActive ? 'var(--accent)' : 'var(--text-muted)',
                      }}
                    />
                    {!collapsed && <span className="truncate">{item.label}</span>}
                  </span>

                  {showPlayPulse && !collapsed && (
                    <span
                      data-testid="sidebar-game-in-progress"
                      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/40 text-[10px] font-semibold text-emerald-400 shrink-0"
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                      <span>Game in Progress</span>
                    </span>
                  )}

                  {showPlayPulse && collapsed && (
                    <span
                      title="Game in Progress"
                      className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-emerald-400 animate-pulse"
                    />
                  )}

                  {!collapsed && item.id === 'tournaments' && !tourneysUnlocked && (
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[10px] font-mono text-[var(--text-muted)] shrink-0">
                      <Lock className="w-2.5 h-2.5" />
                      <span>1200+</span>
                    </span>
                  )}

                  {!collapsed && item.id === 'community' && banned && (
                    <ShieldAlert className="w-4 h-4 text-rose-400" aria-label="Banned" />
                  )}
                  {!collapsed &&
                    item.id === 'profile' &&
                    !banned &&
                    moderation.warningsCount > 0 && (
                      <AlertTriangle
                        className="w-4 h-4 text-amber-400"
                        aria-label="Account Warning"
                      />
                    )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Mini Profile Card + Log Out */}
        <div className="p-3 border-t border-[var(--border-subtle)] space-y-2">
          <button
            type="button"
            onClick={() => onSelectTab('profile')}
            title={collapsed ? `${profile.username} Profile` : undefined}
            className={`w-full text-left flex items-center ${
              collapsed ? 'justify-center p-1.5' : 'gap-2.5 p-2'
            } rounded-lg hover:bg-[var(--bg-surface)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]`}
          >
            <Avatar src={profile.avatar} alt={profile.username} sizeClass="w-9 h-9" />
            {!collapsed && (
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 text-sm font-semibold text-[var(--text-primary)] truncate">
                  <CountryFlag
                    code={profile.countryCode}
                    name={profile.countryName}
                    size="sm"
                  />
                  <ClubTagBadge tag={userClub?.tag} />
                  <PlayerTag tagId={profile.equippedTag} />
                  <span
                    className="truncate"
                    style={getUsernameStyle(
                      profile.usernameColor,
                      profile.usernameFont
                    )}
                  >
                    {profile.username}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 text-xs text-[var(--text-secondary)] font-mono tabular-nums mt-1">
                  <RankEmblem elo={profile.elo} isUnrated={isUnrated} size="sm" />
                  {isUnrated ? (
                    <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-slate-500/20 border border-slate-400/30 font-sans text-[11px] leading-none font-medium text-[var(--text-secondary)] whitespace-nowrap">
                      Unrated (Placement {profile.placementMatchesPlayed}/3)
                    </span>
                  ) : (
                    <>
                      <span className="text-[var(--text-primary)] font-semibold">
                        {profile.elo}
                      </span>
                      <span className="text-[var(--text-muted)]">·</span>
                      <span className={league.colorClass}>{league.tier}</span>
                    </>
                  )}
                </div>
              </div>
            )}
          </button>

          {!collapsed && banned && moderation.banUntilMs && (
            <div className="px-2.5 py-2 rounded-lg bg-rose-950/40 border border-rose-800/50 text-xs text-rose-200">
              <div className="font-semibold">Community Ban Active</div>
              <div className="font-mono tabular-nums text-rose-300 mt-0.5">
                {formatRemainingBan(moderation.banUntilMs, nowMs)}
              </div>
            </div>
          )}

          {!collapsed && !banned && moderation.warningsCount > 0 && (
            <div className="px-2.5 py-2 rounded-lg bg-amber-950/40 border border-amber-800/50 text-xs text-amber-200">
              <span className="font-semibold">
                {moderation.warningsCount} Account Warning
                {moderation.warningsCount > 1 ? 's' : ''}
              </span>
            </div>
          )}

          <button
            type="button"
            onClick={onLogOut}
            aria-label="Log Out"
            title={collapsed ? 'Log Out' : undefined}
            className={`w-full flex items-center ${
              collapsed ? 'justify-center px-2 py-2' : 'justify-center gap-2 px-3 py-2'
            } rounded-lg bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-secondary)] hover:text-rose-400 transition-colors`}
          >
            <LogOut className="w-3.5 h-3.5 shrink-0" />
            {!collapsed && <span>Log Out</span>}
          </button>
        </div>
      </aside>

      {/* Mobile Compact 2-Row Bottom Navigation (11 tabs, 6x2 grid) */}
      <nav
        aria-label="Mobile Navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-[var(--bg-sidebar)] border-t border-[var(--border-subtle)] grid grid-cols-6 items-center py-1 px-1"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          const showPlayPulse = item.id === 'play' && hasActiveGame && activeTab !== 'play';
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              aria-label={item.label}
              aria-current={isActive ? 'page' : undefined}
              className="relative min-w-0 flex flex-col items-center justify-center gap-0.5 px-1 py-1 rounded-md text-[10px] font-medium leading-none"
              style={{
                color: isActive ? 'var(--accent)' : 'var(--text-secondary)',
              }}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate max-w-full">{item.mobileLabel}</span>
              {showPlayPulse && (
                <span
                  aria-label="Game in Progress"
                  className="absolute top-0.5 right-2 w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"
                />
              )}
            </button>
          );
        })}
      </nav>
    </>
  );
}
