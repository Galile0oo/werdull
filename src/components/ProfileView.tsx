import { ChangeEvent, FormEvent, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Award,
  BarChart3,
  Bot,
  Check,
  CheckCircle2,
  Copy,
  Cpu,
  Download,
  Edit3,
  Eye,
  EyeOff,
  ImagePlus,
  KeyRound,
  Lock,
  Mail,
  Medal,
  MessageSquare,
  Pin,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Target,
  TrendingUp,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import {
  COUNTRY_OPTIONS,
  DEFAULT_AVATAR,
  PROFILE_BANNERS,
  USERNAME_COLOR_PALETTE,
} from '../data/mockData';
import {
  AchievementId,
  Club,
  MatchRecord,
  ModerationState,
  PlayerModalTarget,
  PlayerProfile,
  UsernameFontId,
} from '../types/game';
import {
  checkUsernameAvailability,
  normalizeUsername,
} from '../utils/auth';
import { resolveCountryCode } from '../utils/countryFlags';
import { computePlayerInsights } from '../utils/insights';
import { formatRemainingBan, isUserBanned } from '../utils/moderation';
import {
  computeCurrentTotpCode,
  consumeBackupCode,
  generateBackupCodes,
  generateTotpSecret,
  isValidEmailFormat,
  verifyTotpCode,
} from '../utils/security';
import {
  getUsernameStyle,
  normalizeUsernameFontId,
  USERNAME_FONT_OPTIONS,
} from '../utils/usernameFonts';
import {
  ACHIEVEMENT_DEFINITIONS,
  getLeagueTier,
} from '../utils/wordleEngine';
import { Avatar } from './Avatar';
import { CountryFlag } from './CountryFlag';
import { CountrySelect } from './CountrySelect';
import { ClubTagBadge, PlayerTag } from './PlayerTag';
import { RankEmblem } from './RankEmblem';

interface ProfileViewProps {
  profile: PlayerProfile;
  userClub: Club | null;
  moderation: ModerationState;
  matches: MatchRecord[];
  existingAccountNames?: string[];
  nowMs: number;
  onUpdateProfile: (updates: {
    username: string;
    avatar: string;
    bannerId: string;
    countryCode: string;
    countryFlag: string;
    countryName: string;
    usernameColor?: string;
    usernameFont?: UsernameFontId;
    bio?: string;
  }) => void;
  onEquipTag: (tag: AchievementId | null) => void;
  onTogglePinAchievement?: (id: AchievementId) => void;
  onAnalyzeMatch: (match: MatchRecord) => void;
  onSelectPlayer?: (target: PlayerModalTarget) => void;
  onOpenSocial?: () => void;
  onUpdateSecurity: (updates: {
    email?: string;
    emailVerified?: boolean;
    twoFactorEnabled?: boolean;
    twoFactorSecret?: string;
    backupCodes?: string[];
  }) => void;
  onChangePassword: (payload: {
    currentPassword: string;
    newPassword: string;
  }) => Promise<{ ok: boolean; error?: string }> | { ok: boolean; error?: string };
}

export function ProfileView({
  profile,
  userClub,
  moderation,
  matches,
  existingAccountNames = [],
  nowMs,
  onUpdateProfile,
  onEquipTag,
  onTogglePinAchievement,
  onAnalyzeMatch,
  onSelectPlayer,
  onOpenSocial,
  onUpdateSecurity,
  onChangePassword,
}: ProfileViewProps) {
  const [subTab, setSubTab] = useState<'overview' | 'insights' | 'security'>(
    'overview'
  );
  const [editing, setEditing] = useState(false);
  const [draftName, setDraftName] = useState(profile.username);
  const [draftAvatar, setDraftAvatar] = useState(profile.avatar);
  const [draftBanner, setDraftBanner] = useState(profile.bannerId || 'obsidian-grid');
  const [draftCountry, setDraftCountry] = useState(profile.countryCode);
  const [draftColor, setDraftColor] = useState(profile.usernameColor || '');
  const [draftFont, setDraftFont] = useState<UsernameFontId>(
    normalizeUsernameFontId(profile.usernameFont)
  );
  const [draftBio, setDraftBio] = useState(profile.bio || '');

  // Security states
  const [emailInput, setEmailInput] = useState(profile.email || '');
  const [emailFeedback, setEmailFeedback] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);

  const [pendingSecret, setPendingSecret] = useState<string | null>(null);
  const [showTestCode, setShowTestCode] = useState(false);
  const [totpVerifyInput, setTotpVerifyInput] = useState('');
  const [disable2faInput, setDisable2faInput] = useState('');
  const [twoFaFeedback, setTwoFaFeedback] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);
  const [copiedCodes, setCopiedCodes] = useState(false);

  const [currentPwd, setCurrentPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [pwdFeedback, setPwdFeedback] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);

  const isUnrated = profile.placementMatchesPlayed < 3;
  const league = getLeagueTier(profile.elo, isUnrated);
  const banned = isUserBanned(moderation, nowMs);
  const losses = Math.max(0, profile.gamesPlayed - profile.gamesWon - profile.draws);
  const winRate =
    profile.gamesPlayed > 0
      ? Math.round((profile.gamesWon / profile.gamesPlayed) * 100)
      : 0;

  const insights = useMemo(() => computePlayerInsights(matches), [matches]);
  const pinnedList = (profile.pinnedAchievements || []).slice(0, 3);

  const activeBanner =
    PROFILE_BANNERS.find((b) => b.id === profile.bannerId) || PROFILE_BANNERS[0];

  const maxDistCount = Math.max(
    1,
    ...([1, 2, 3, 4, 5, 6, 7] as const).map((n) => profile.guessDistribution[n] || 0)
  );

  // Best Wins & Toughest Solves derived from match history
  const topWordsSolved = useMemo(() => {
    return matches
      .filter((m) => m.won && !m.resigned)
      .slice()
      .sort((a, b) => {
        if (b.wordRating !== a.wordRating) return b.wordRating - a.wordRating;
        return a.guesses.length - b.guesses.length;
      })
      .slice(0, 4);
  }, [matches]);

  const toughestBotsBeaten = useMemo(() => {
    const seen = new Set<string>();
    return matches
      .filter((m) => {
        if (m.mode !== 'bot' || !m.won || !m.botName) return false;
        if (!m.botWon) return true;
        return m.guesses.length < (m.botGuessesCount || 7);
      })
      .slice()
      .sort((a, b) => (b.botElo || 0) - (a.botElo || 0))
      .filter((m) => {
        if (!m.botName || seen.has(m.botName)) return false;
        seen.add(m.botName);
        return true;
      })
      .slice(0, 3);
  }, [matches]);

  // SVG Elo Progression Chart Geometry
  const eloChartData = useMemo(() => {
    const pts = profile.eloHistory || [];
    if (pts.length === 0) return null;
    const width = 560;
    const height = 160;
    const padX = 28;
    const padY = 20;
    const values = pts.map((p) => p.elo);
    const minVal = Math.min(...values) - 30;
    const maxVal = Math.max(...values) + 30;
    const span = Math.max(60, maxVal - minVal);

    const coords = pts.map((p, idx) => {
      const x =
        pts.length === 1
          ? width / 2
          : padX + (idx / (pts.length - 1)) * (width - padX * 2);
      const y =
        height - padY - ((p.elo - minVal) / span) * (height - padY * 2);
      return { ...p, x, y };
    });

    const linePath = coords
      .map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
      .join(' ');
    const areaPath =
      coords.length > 1
        ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${height - padY} L ${coords[0].x.toFixed(1)} ${height - padY} Z`
        : '';

    return {
      width,
      height,
      padX,
      padY,
      minVal: Math.round(minVal),
      maxVal: Math.round(maxVal),
      coords,
      linePath,
      areaPath,
    };
  }, [profile.eloHistory]);

  const [draftError, setDraftError] = useState<string | null>(null);

  const usernameCheck = useMemo(
    () =>
      checkUsernameAvailability(
        draftName,
        existingAccountNames,
        profile.username
      ),
    [draftName, existingAccountNames, profile.username]
  );

  const draftCountryObj = useMemo(
    () =>
      COUNTRY_OPTIONS.find((c) => c.code === draftCountry) ||
      COUNTRY_OPTIONS.find((c) => c.code === 'US') ||
      COUNTRY_OPTIONS[0],
    [draftCountry]
  );

  const draftBannerObj = useMemo(
    () =>
      PROFILE_BANNERS.find((b) => b.id === draftBanner) || PROFILE_BANNERS[0],
    [draftBanner]
  );

  const handleAvatarUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setDraftAvatar(reader.result);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSaveProfile = (e: FormEvent) => {
    e.preventDefault();
    const normalizedName = normalizeUsername(draftName);
    setDraftName(normalizedName);
    const check = checkUsernameAvailability(
      normalizedName,
      existingAccountNames,
      profile.username
    );
    if (!check.valid || !check.available) {
      setDraftError(check.error || 'Please choose a valid, available username.');
      return;
    }
    setDraftError(null);
    onUpdateProfile({
      username: normalizedName,
      avatar: draftAvatar,
      bannerId: draftBanner,
      countryCode: draftCountryObj.code,
      countryFlag: draftCountryObj.flag,
      countryName: draftCountryObj.name,
      usernameColor: draftColor || undefined,
      usernameFont: draftFont,
      bio: draftBio.trim().slice(0, 160),
    });
    setEditing(false);
  };

  const handleLinkEmail = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = emailInput.trim();
    if (!isValidEmailFormat(trimmed)) {
      setEmailFeedback({
        type: 'err',
        text: 'Please enter a valid email address (e.g. player@example.com).',
      });
      return;
    }
    onUpdateSecurity({ email: trimmed, emailVerified: false });
    setEmailFeedback({
      type: 'ok',
      text: `Recovery email ${trimmed} linked. Click Verify Email to mark it verified.`,
    });
  };

  const handleVerifyEmail = () => {
    if (!profile.email) return;
    onUpdateSecurity({ email: profile.email, emailVerified: true });
    setEmailFeedback({
      type: 'ok',
      text: `Email ${profile.email} is now verified for account recovery.`,
    });
  };

  const handleUnlinkEmail = () => {
    onUpdateSecurity({ email: undefined, emailVerified: false });
    setEmailInput('');
    setEmailFeedback({ type: 'ok', text: 'Email unlinked from this account.' });
  };

  const handleStart2faSetup = () => {
    setPendingSecret(generateTotpSecret(16));
    setShowTestCode(false);
    setTotpVerifyInput('');
    setTwoFaFeedback(null);
  };

  const handleConfirmEnable2fa = (e: FormEvent) => {
    e.preventDefault();
    if (!pendingSecret) return;
    if (!verifyTotpCode(pendingSecret, totpVerifyInput)) {
      setTwoFaFeedback({
        type: 'err',
        text: 'Invalid 6-digit authenticator code. Try the current 30-second code.',
      });
      return;
    }
    const codes = generateBackupCodes(6);
    onUpdateSecurity({
      twoFactorEnabled: true,
      twoFactorSecret: pendingSecret,
      backupCodes: codes,
    });
    setPendingSecret(null);
    setTotpVerifyInput('');
    setTwoFaFeedback({
      type: 'ok',
      text: 'Two-Factor Authentication enabled! Save your 6 single-use backup codes below.',
    });
  };

  const handleDisable2fa = (e: FormEvent) => {
    e.preventDefault();
    const secret = profile.twoFactorSecret || '';
    const totpOk = secret ? verifyTotpCode(secret, disable2faInput) : false;
    const backupCheck = consumeBackupCode(profile.backupCodes, disable2faInput);
    if (!totpOk && !backupCheck.valid) {
      setTwoFaFeedback({
        type: 'err',
        text: 'Enter a valid 6-digit 2FA code or backup code to disable 2FA.',
      });
      return;
    }
    onUpdateSecurity({
      twoFactorEnabled: false,
      twoFactorSecret: undefined,
      backupCodes: undefined,
    });
    setDisable2faInput('');
    setTwoFaFeedback({
      type: 'ok',
      text: 'Two-Factor Authentication has been disabled.',
    });
  };

  const handleRegenerateBackupCodes = () => {
    const codes = generateBackupCodes(6);
    onUpdateSecurity({ backupCodes: codes });
    setTwoFaFeedback({
      type: 'ok',
      text: 'Generated 6 fresh single-use backup codes. Previous codes are invalidated.',
    });
  };

  const handleCopyBackupCodes = async () => {
    if (!profile.backupCodes?.length) return;
    const text = profile.backupCodes.join('\n');
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Fallback ignored
    }
    setCopiedCodes(true);
    window.setTimeout(() => setCopiedCodes(false), 1800);
  };

  const handleDownloadBackupCodes = () => {
    if (!profile.backupCodes?.length) return;
    const content = [
      `Werdull Backup Recovery Codes (${profile.username})`,
      'Each code can be used once to log in if your authenticator is unavailable.',
      '',
      ...profile.backupCodes,
    ].join('\n');
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `werdull-backup-codes-${profile.username}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleSubmitPasswordChange = async (e: FormEvent) => {
    e.preventDefault();
    if (newPwd.length < 6) {
      setPwdFeedback({
        type: 'err',
        text: 'New password must be at least 6 characters.',
      });
      return;
    }
    if (newPwd !== confirmPwd) {
      setPwdFeedback({
        type: 'err',
        text: 'New password and confirmation do not match.',
      });
      return;
    }
    const res = await onChangePassword({
      currentPassword: currentPwd,
      newPassword: newPwd,
    });
    if (!res.ok) {
      setPwdFeedback({
        type: 'err',
        text: res.error || 'Could not update password.',
      });
      return;
    }
    setCurrentPwd('');
    setNewPwd('');
    setConfirmPwd('');
    setPwdFeedback({
      type: 'ok',
      text: 'Password updated successfully.',
    });
  };

  const getProgressText = (id: AchievementId): string => {
    switch (id) {
      case 'CM':
        return isUnrated ? 'Complete placements' : `${profile.peakElo} / 1600 Elo`;
      case 'FM':
        return isUnrated ? 'Complete placements' : `${profile.peakElo} / 1800 Elo`;
      case 'IM':
        return isUnrated ? 'Complete placements' : `${profile.peakElo} / 2000 Elo`;
      case 'GM':
        return isUnrated ? 'Complete placements' : `${profile.peakElo} / 2200 Elo`;
      case 'SGM':
        return isUnrated ? 'Complete placements' : `${profile.peakElo} / 2400 Elo`;
      case 'TOP_100':
        return isUnrated ? 'Complete placements' : `${profile.peakElo} / 1950 Elo`;
      case 'TOP_500':
        return isUnrated ? 'Complete placements' : `${profile.peakElo} / 1650 Elo`;
      case 'CLUB_500':
        return `${profile.rankedWins} / 500 Ranked Wins`;
      case 'WINS_1000':
        return `${profile.gamesWon} / 1000 Total Wins`;
      case 'SNIPER':
        return profile.unlockedAchievements.includes('SNIPER')
          ? 'Completed'
          : '0 / 1 (1800+ in 2)';
      case 'HEPTAD':
        return `${profile.heptadRankedWins} / 50 (7L Ranked)`;
      case 'BLITZ_DEMON':
        return `${profile.blitzElo} / 2000 Blitz Elo`;
      case 'UNSTOPPABLE':
        return `${profile.bestRankedStreak} / 25 Ranked Streak`;
      case 'PURIST':
        return `${profile.hardModeRankedWins} / 100 Hard Wins`;
    }
  };

  const ratingTitles = ACHIEVEMENT_DEFINITIONS.filter((a) => a.category === 'rating');
  const milestoneTitles = ACHIEVEMENT_DEFINITIONS.filter((a) => a.category === 'milestone');

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-5 pb-20 md:pb-8 space-y-6">
      {/* Sub-navigation: Overview & Stats vs Account & Security */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Profile Sections"
          className="inline-flex items-center p-1 bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-lg"
        >
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'overview'}
            onClick={() => setSubTab('overview')}
            style={
              subTab === 'overview'
                ? { backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }
                : undefined
            }
            className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors ${
              subTab === 'overview'
                ? ''
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            Overview &amp; Stats
          </button>
          <button
            type="button"
            role="tab"
            data-testid="profile-tab-insights"
            aria-selected={subTab === 'insights'}
            onClick={() => setSubTab('insights')}
            style={
              subTab === 'insights'
                ? { backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }
                : undefined
            }
            className={`px-3.5 py-1.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
              subTab === 'insights'
                ? ''
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5" />
            <span>Insights</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'security'}
            onClick={() => setSubTab('security')}
            style={
              subTab === 'security'
                ? { backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }
                : undefined
            }
            className={`px-3.5 py-1.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
              subTab === 'security'
                ? ''
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Account &amp; Security</span>
          </button>
        </div>

        <div className="flex items-center gap-2 text-[11px]">
          {profile.twoFactorEnabled && (
            <span className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 font-semibold inline-flex items-center gap-1">
              <ShieldCheck className="w-3 h-3" />
              2FA Active
            </span>
          )}
          {profile.email && (
            <span className="px-2 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-secondary)] font-medium inline-flex items-center gap-1">
              <Mail className="w-3 h-3" />
              {profile.emailVerified ? 'Verified Email' : 'Email Linked'}
            </span>
          )}
        </div>
      </div>

      {subTab === 'insights' && (
        <div data-testid="profile-insights-panel" className="space-y-6">
          {/* Summary KPI Row */}
          <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h1 className="font-display font-bold text-xl text-[var(--text-primary)] flex items-center gap-2">
                  <BarChart3 className="w-5 h-5" style={{ color: 'var(--accent)' }} />
                  <span>Performance Insights</span>
                </h1>
                <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                  Win rates by word length, engine accuracy, and automated weakness diagnostics
                </p>
              </div>
              <span className="text-xs font-mono text-[var(--text-secondary)]">
                {insights.totalGames} {insights.totalGames === 1 ? 'Match' : 'Matches'} Analyzed
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
              <div className="p-3.5 rounded-xl bg-[var(--bg-sidebar)] border border-[var(--border-subtle)]">
                <div className="text-[11px] text-[var(--text-secondary)]">
                  Average Accuracy
                </div>
                <div
                  data-testid="insights-avg-accuracy"
                  className="font-mono tabular-nums font-bold text-2xl mt-1"
                  style={{ color: 'var(--accent)' }}
                >
                  {insights.totalGames > 0 ? `${insights.overallAccuracyPct}%` : '—'}
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-[var(--bg-sidebar)] border border-[var(--border-subtle)]">
                <div className="text-[11px] text-[var(--text-secondary)]">
                  Overall Win Rate
                </div>
                <div className="font-mono tabular-nums font-bold text-2xl text-[var(--text-primary)] mt-1">
                  {insights.totalGames > 0 ? `${insights.overallWinRate}%` : '—'}
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-[var(--bg-sidebar)] border border-[var(--border-subtle)]">
                <div className="text-[11px] text-[var(--text-secondary)]">
                  Avg Guesses / Win
                </div>
                <div className="font-mono tabular-nums font-bold text-2xl text-[var(--text-primary)] mt-1">
                  {insights.avgGuessesPerWin || '—'}
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-[var(--bg-sidebar)] border border-[var(--border-subtle)]">
                <div className="text-[11px] text-[var(--text-secondary)]">
                  Total Wins
                </div>
                <div className="font-mono tabular-nums font-bold text-2xl text-emerald-400 mt-1">
                  {insights.totalWins}
                </div>
              </div>
            </div>
          </section>

          {/* Win Rate Breakdown by Word Length */}
          <section
            data-testid="insights-length-breakdown"
            className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl p-5 space-y-4"
          >
            <div>
              <h2 className="font-display font-semibold text-lg text-[var(--text-primary)]">
                Win Rate by Word Length
              </h2>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                Compare performance across 5-letter, 6-letter, and 7-letter word pools
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {insights.byLength.map((row) => (
                <div
                  key={row.length}
                  data-testid={`insights-length-${row.length}`}
                  className="p-4 rounded-xl bg-[var(--bg-sidebar)] border border-[var(--border-subtle)] space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-display font-bold text-base text-[var(--text-primary)]">
                      {row.length}-Letter
                    </span>
                    <span className="font-mono tabular-nums text-xs text-[var(--text-secondary)]">
                      {row.wins}/{row.games} won
                    </span>
                  </div>

                  <div className="flex items-baseline justify-between">
                    <span
                      className="font-mono tabular-nums font-bold text-2xl"
                      style={{
                        color:
                          row.games > 0 ? 'var(--accent)' : 'var(--text-muted)',
                      }}
                    >
                      {row.games > 0 ? `${row.winRate}%` : '—'}
                    </span>
                    <span className="text-xs font-mono tabular-nums text-[var(--text-secondary)]">
                      Avg: {row.avgGuesses ? `${row.avgGuesses} tries` : '—'}
                    </span>
                  </div>

                  <div className="h-2 rounded-full bg-[var(--bg-canvas)] overflow-hidden">
                    <div
                      style={{
                        width: `${row.games > 0 ? Math.max(4, row.winRate) : 0}%`,
                        backgroundColor: 'var(--accent)',
                      }}
                      className="h-full rounded-full transition-all"
                    />
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Weakness Detector */}
          <section
            data-testid="insights-weakness-detector"
            className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl p-5 space-y-4"
          >
            <div className="flex items-center gap-2">
              <Target className="w-4 h-4" style={{ color: 'var(--accent)' }} />
              <div>
                <h2 className="font-display font-semibold text-lg text-[var(--text-primary)]">
                  Weakness Detector
                </h2>
                <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                  Spots patterns where double letters, rare consonants, or gray-letter reuses cost solves
                </p>
              </div>
            </div>

            {insights.weaknesses.length === 0 ? (
              <div className="py-8 px-4 rounded-xl bg-[var(--bg-sidebar)] border border-[var(--border-subtle)] text-center text-xs text-[var(--text-secondary)]">
                {insights.totalGames === 0
                  ? 'Play at least 1 match in the Arena to unlock automated Weakness Detector diagnostics.'
                  : 'No recurring weaknesses flagged yet. Play more matches across 5L, 6L, and 7L pools to surface pattern diagnostics.'}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {insights.weaknesses.map((w) => (
                  <div
                    key={w.id}
                    className="p-4 rounded-xl bg-[var(--bg-sidebar)] border border-[var(--border-subtle)] space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display font-bold text-sm text-[var(--text-primary)]">
                        {w.label}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded text-[11px] font-mono font-bold ${
                          w.severity === 'high'
                            ? 'bg-rose-500/15 text-rose-400 border border-rose-500/40'
                            : w.severity === 'moderate'
                            ? 'bg-amber-500/15 text-amber-400 border border-amber-500/40'
                            : 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/40'
                        }`}
                      >
                        {w.metricValue}
                      </span>
                    </div>
                    <p className="text-xs text-[var(--text-secondary)]">
                      {w.detail}
                    </p>
                    <p className="text-xs text-[var(--text-primary)] pt-1 border-t border-[var(--border-subtle)] leading-relaxed">
                      Tip: {w.tip}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {subTab === 'security' ? (
        <div data-testid="account-security-panel" className="space-y-6">
          {/* Security Status Header */}
          <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="font-display font-bold text-xl text-[var(--text-primary)] flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5" style={{ color: 'var(--accent)' }} />
                  <span>Account &amp; Security</span>
                </h1>
                <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                  Manage optional recovery email, Two-Factor Authentication (2FA), backup codes, and password protection.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span
                  className={`px-2.5 py-1 rounded-md border font-semibold ${
                    profile.email
                      ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                      : 'bg-[var(--bg-sidebar)] border-[var(--border-subtle)] text-[var(--text-secondary)]'
                  }`}
                >
                  {profile.email
                    ? profile.emailVerified
                      ? 'Email Verified'
                      : 'Email Linked'
                    : 'No Email Linked'}
                </span>
                <span
                  className={`px-2.5 py-1 rounded-md border font-semibold ${
                    profile.twoFactorEnabled
                      ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                      : 'bg-[var(--bg-sidebar)] border-[var(--border-subtle)] text-[var(--text-secondary)]'
                  }`}
                >
                  {profile.twoFactorEnabled ? '2FA Enabled' : '2FA Disabled'}
                </span>
              </div>
            </div>
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Optional Recovery Email Card */}
            <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl p-5 space-y-4">
              <div className="flex items-center gap-2">
                <Mail className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                <h2 className="font-display font-semibold text-base text-[var(--text-primary)]">
                  Recovery Email (Optional)
                </h2>
              </div>
              <p className="text-xs text-[var(--text-secondary)]">
                Link an email address for account recovery and tournament alerts. Accounts remain 100% playable without linking an email.
              </p>

              <form onSubmit={handleLinkEmail} className="space-y-3">
                <div>
                  <label
                    htmlFor="security-email-input"
                    className="block text-xs font-medium text-[var(--text-secondary)] mb-1"
                  >
                    Email Address
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      id="security-email-input"
                      type="email"
                      value={emailInput}
                      onChange={(e) => {
                        setEmailInput(e.target.value);
                        if (emailFeedback) setEmailFeedback(null);
                      }}
                      placeholder="you@domain.com"
                      className="flex-1 px-3 py-2 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                    />
                    <button
                      type="submit"
                      style={{
                        backgroundColor: 'var(--accent)',
                        color: 'var(--accent-text)',
                      }}
                      className="px-3.5 py-2 rounded-lg text-xs font-semibold hover:opacity-90 whitespace-nowrap"
                    >
                      {profile.email ? 'Update Email' : 'Link Email'}
                    </button>
                  </div>
                </div>
              </form>

              {profile.email && (
                <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-lg bg-[var(--bg-sidebar)] border border-[var(--border-subtle)] text-xs">
                  <div className="min-w-0">
                    <div className="font-mono text-[var(--text-primary)] truncate">
                      {profile.email}
                    </div>
                    <div
                      className={
                        profile.emailVerified ? 'text-emerald-400' : 'text-amber-300'
                      }
                    >
                      {profile.emailVerified ? 'Verified' : 'Unverified'}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {!profile.emailVerified && (
                      <button
                        type="button"
                        onClick={handleVerifyEmail}
                        className="px-2.5 py-1 rounded bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 font-semibold"
                      >
                        Verify Email
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleUnlinkEmail}
                      className="px-2.5 py-1 rounded bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-rose-400 font-medium"
                    >
                      Unlink
                    </button>
                  </div>
                </div>
              )}

              {emailFeedback && (
                <div
                  role="status"
                  className={`px-3 py-2 rounded-lg text-xs border ${
                    emailFeedback.type === 'ok'
                      ? 'bg-emerald-950/40 border-emerald-700/50 text-emerald-200'
                      : 'bg-rose-950/50 border-rose-700/60 text-rose-200'
                  }`}
                >
                  {emailFeedback.text}
                </div>
              )}
            </section>

            {/* Change Password Card */}
            <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl p-5 space-y-4">
              <div className="flex items-center gap-2">
                <KeyRound className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                <h2 className="font-display font-semibold text-base text-[var(--text-primary)]">
                  Change Password
                </h2>
              </div>

              <form onSubmit={handleSubmitPasswordChange} className="space-y-3">
                <div>
                  <label
                    htmlFor="sec-current-pwd"
                    className="block text-xs font-medium text-[var(--text-secondary)] mb-1"
                  >
                    Current Password
                  </label>
                  <input
                    id="sec-current-pwd"
                    type="password"
                    value={currentPwd}
                    onChange={(e) => setCurrentPwd(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="sec-new-pwd"
                      className="block text-xs font-medium text-[var(--text-secondary)] mb-1"
                    >
                      New Password
                    </label>
                    <input
                      id="sec-new-pwd"
                      type="password"
                      value={newPwd}
                      onChange={(e) => setNewPwd(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="sec-confirm-pwd"
                      className="block text-xs font-medium text-[var(--text-secondary)] mb-1"
                    >
                      Confirm New Password
                    </label>
                    <input
                      id="sec-confirm-pwd"
                      type="password"
                      value={confirmPwd}
                      onChange={(e) => setConfirmPwd(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                    />
                  </div>
                </div>

                {pwdFeedback && (
                  <div
                    role="status"
                    className={`px-3 py-2 rounded-lg text-xs border ${
                      pwdFeedback.type === 'ok'
                        ? 'bg-emerald-950/40 border-emerald-700/50 text-emerald-200'
                        : 'bg-rose-950/50 border-rose-700/60 text-rose-200'
                    }`}
                  >
                    {pwdFeedback.text}
                  </div>
                )}

                <button
                  type="submit"
                  style={{
                    backgroundColor: 'var(--accent)',
                    color: 'var(--accent-text)',
                  }}
                  className="px-4 py-2 rounded-lg text-xs font-semibold hover:opacity-90"
                >
                  Update Password
                </button>
              </form>
            </section>
          </div>

          {/* Two-Factor Authentication (2FA) Card */}
          <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display font-semibold text-base text-[var(--text-primary)] flex items-center gap-2">
                  <Lock className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                  <span>Two-Factor Authentication (2FA)</span>
                </h2>
                <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                  Require a 6-digit authenticator code (or single-use backup code) whenever you log in.
                </p>
              </div>
              {!profile.twoFactorEnabled && !pendingSecret && (
                <button
                  type="button"
                  onClick={handleStart2faSetup}
                  style={{
                    backgroundColor: 'var(--accent)',
                    color: 'var(--accent-text)',
                  }}
                  className="px-4 py-2 rounded-lg text-xs font-semibold hover:opacity-90"
                >
                  Enable 2FA
                </button>
              )}
            </div>

            {pendingSecret && !profile.twoFactorEnabled && (
              <div className="p-4 rounded-xl bg-[var(--bg-sidebar)] border border-[var(--border-subtle)] space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-semibold text-[var(--text-primary)]">
                      Step 1: Add Setup Key to Authenticator App
                    </div>
                    <div className="font-mono text-sm font-bold tracking-widest text-[var(--accent)] mt-1">
                      {pendingSecret}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowTestCode((v) => !v)}
                    className="px-3 py-1.5 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-primary)] inline-flex items-center gap-1.5"
                  >
                    {showTestCode ? (
                      <EyeOff className="w-3.5 h-3.5" />
                    ) : (
                      <Eye className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {showTestCode
                        ? 'Hide Test Code'
                        : 'Show Current 6-Digit Test Code'}
                    </span>
                  </button>
                </div>

                {showTestCode && (
                  <div className="px-3 py-2 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-xs flex items-center justify-between">
                    <span className="text-[var(--text-secondary)]">
                      Current 30s TOTP Code:
                    </span>
                    <span
                      data-testid="totp-preview-code"
                      className="font-mono font-bold text-base tracking-widest text-emerald-400"
                    >
                      {computeCurrentTotpCode(pendingSecret, nowMs)}
                    </span>
                  </div>
                )}

                <form
                  onSubmit={handleConfirmEnable2fa}
                  className="flex flex-wrap items-end gap-3"
                >
                  <div className="flex-1 min-w-[200px]">
                    <label
                      htmlFor="verify-2fa-setup"
                      className="block text-xs font-medium text-[var(--text-secondary)] mb-1"
                    >
                      Step 2: Enter 6-Digit Verification Code
                    </label>
                    <input
                      id="verify-2fa-setup"
                      type="text"
                      inputMode="numeric"
                      maxLength={8}
                      value={totpVerifyInput}
                      onChange={(e) => setTotpVerifyInput(e.target.value)}
                      placeholder="123456"
                      className="w-full px-3 py-2 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-xs font-mono tracking-widest text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                    />
                  </div>
                  <button
                    type="submit"
                    style={{
                      backgroundColor: 'var(--accent)',
                      color: 'var(--accent-text)',
                    }}
                    className="px-4 py-2 rounded-lg text-xs font-semibold hover:opacity-90"
                  >
                    Verify &amp; Activate 2FA
                  </button>
                  <button
                    type="button"
                    onClick={() => setPendingSecret(null)}
                    className="px-3 py-2 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-xs text-[var(--text-secondary)]"
                  >
                    Cancel
                  </button>
                </form>
              </div>
            )}

            {profile.twoFactorEnabled && (
              <div className="space-y-4">
                <div className="p-4 rounded-xl bg-[var(--bg-sidebar)] border border-[var(--border-subtle)] space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-semibold text-[var(--text-primary)]">
                        Backup Recovery Codes ({profile.backupCodes?.length || 0} remaining)
                      </div>
                      <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                        Store these single-use codes safely in case you lose access to your authenticator.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={handleCopyBackupCodes}
                        className="px-2.5 py-1.5 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[11px] font-semibold text-[var(--text-primary)] inline-flex items-center gap-1"
                      >
                        {copiedCodes ? (
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        <span>{copiedCodes ? 'Copied' : 'Copy'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleDownloadBackupCodes}
                        className="px-2.5 py-1.5 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[11px] font-semibold text-[var(--text-primary)] inline-flex items-center gap-1"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Download .txt</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleRegenerateBackupCodes}
                        className="px-2.5 py-1.5 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[11px] font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center gap-1"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Regenerate</span>
                      </button>
                    </div>
                  </div>

                  {profile.backupCodes && profile.backupCodes.length > 0 && (
                    <div
                      data-testid="backup-codes-grid"
                      className="grid grid-cols-2 sm:grid-cols-3 gap-2"
                    >
                      {profile.backupCodes.map((code) => (
                        <div
                          key={code}
                          className="px-3 py-1.5 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] font-mono text-xs text-center text-[var(--text-primary)]"
                        >
                          {code}
                        </div>
                      ))}
                    </div>
                  )}

                  {profile.twoFactorSecret && (
                    <div className="pt-2 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <span className="text-[var(--text-secondary)]">
                        Active 2FA Demo Code (for local verification):
                      </span>
                      <span className="font-mono font-bold text-emerald-400">
                        {computeCurrentTotpCode(profile.twoFactorSecret, nowMs)}
                      </span>
                    </div>
                  )}
                </div>

                <form
                  onSubmit={handleDisable2fa}
                  className="flex flex-wrap items-end gap-3 p-4 rounded-xl bg-[var(--bg-sidebar)] border border-[var(--border-subtle)]"
                >
                  <div className="flex-1 min-w-[220px]">
                    <label
                      htmlFor="disable-2fa-code"
                      className="block text-xs font-medium text-[var(--text-secondary)] mb-1"
                    >
                      Disable 2FA (Enter current 6-digit code or backup code)
                    </label>
                    <input
                      id="disable-2fa-code"
                      type="text"
                      value={disable2faInput}
                      onChange={(e) => setDisable2faInput(e.target.value)}
                      placeholder="123456 or ABCD-EFGH"
                      className="w-full px-3 py-2 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-xs font-mono text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                    />
                  </div>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold"
                  >
                    Disable 2FA
                  </button>
                </form>
              </div>
            )}

            {twoFaFeedback && (
              <div
                role="status"
                className={`px-3.5 py-2.5 rounded-lg text-xs border ${
                  twoFaFeedback.type === 'ok'
                    ? 'bg-emerald-950/40 border-emerald-700/50 text-emerald-200'
                    : 'bg-rose-950/50 border-rose-700/60 text-rose-200'
                }`}
              >
                {twoFaFeedback.text}
              </div>
            )}
          </section>
        </div>
      ) : subTab === 'overview' ? (
        <>
      {/* Official Account Warnings & Ban Status Banner */}
      {(banned || moderation.warningsCount > 0) && (
        <section
          aria-label="Account Moderation Standing"
          data-testid="profile-moderation-banner"
          className={`rounded-xl p-5 border space-y-3 ${
            banned
              ? 'bg-rose-950/45 border-rose-700/60 text-rose-100'
              : 'bg-amber-950/40 border-amber-700/50 text-amber-100'
          }`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              {banned ? (
                <ShieldAlert className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
              )}
              <div>
                <h2 className="font-display font-bold text-base">
                  {banned
                    ? `Account Moderation: ${moderation.banLabel}`
                    : `Official Account Warning (${moderation.warningsCount} / 2)`}
                </h2>
                <p className="text-xs opacity-90 mt-0.5">
                  {banned
                    ? 'Community posting and commenting are suspended until the timer expires.'
                    : 'Automated moderation flagged inappropriate language. Reaching a 3rd offense triggers a 24-hour community ban.'}
                </p>
              </div>
            </div>

            {banned && moderation.banUntilMs && (
              <div className="font-mono tabular-nums text-base font-bold text-rose-200 shrink-0">
                {formatRemainingBan(moderation.banUntilMs, nowMs)}
              </div>
            )}
          </div>

          {moderation.offenseLog.length > 0 && (
            <div className="pt-3 border-t border-white/10 space-y-1.5 text-xs">
              <div className="font-semibold">Recent Moderation Log</div>
              {moderation.offenseLog.slice(0, 4).map((off) => (
                <div
                  key={off.id}
                  className="flex flex-wrap items-center justify-between gap-2 opacity-90"
                >
                  <span>
                    Offense #{off.offenseNumber} · {off.category} — {off.actionTaken}
                  </span>
                  <span className="font-mono text-[11px] opacity-80">
                    &ldquo;{off.excerpt}&rdquo;
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Player Banner & Header Card */}
      <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl overflow-hidden">
        <div
          data-testid="profile-banner"
          style={{ background: activeBanner.gradient }}
          className="px-5 sm:px-6 py-6 border-b border-[var(--border-subtle)]"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
            <div className="flex items-center gap-4">
              <Avatar
                src={profile.avatar}
                alt={profile.username}
                sizeClass="w-16 h-16 sm:w-20 sm:h-20 ring-2 ring-white/15"
              />
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <CountryFlag
                    code={resolveCountryCode(
                      profile.countryCode,
                      profile.countryFlag,
                      profile.countryName
                    )}
                    name={profile.countryName}
                    size="md"
                  />
                  <RankEmblem elo={profile.elo} isUnrated={isUnrated} size="md" />
                  <ClubTagBadge tag={userClub?.tag} />
                  <PlayerTag tagId={profile.equippedTag} />
                  <h1
                    style={getUsernameStyle(
                      profile.usernameColor,
                      profile.usernameFont
                    )}
                    className="font-display font-bold text-2xl text-white tracking-tight"
                  >
                    {profile.username}
                  </h1>
                </div>
                <div className="text-xs text-slate-300 mt-1.5 flex flex-wrap items-center gap-2">
                  {isUnrated ? (
                    <span className="px-2 py-0.5 rounded bg-white/10 border border-white/15 font-semibold text-slate-200">
                      Unrated (Placement {profile.placementMatchesPlayed}/3)
                    </span>
                  ) : (
                    <span className={`font-semibold ${league.colorClass}`}>
                      {league.tier} League
                    </span>
                  )}
                  <span aria-hidden="true">·</span>
                  <span>{profile.countryName}</span>
                  {userClub && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{userClub.name}</span>
                    </>
                  )}
                </div>

                {profile.bio && (
                  <p
                    data-testid="profile-bio-text"
                    className="text-xs text-slate-200/95 mt-2 max-w-xl leading-relaxed"
                  >
                    {profile.bio}
                  </p>
                )}

                {pinnedList.length > 0 && (
                  <div
                    data-testid="pinned-achievements-showcase"
                    className="flex flex-wrap items-center gap-1.5 mt-2.5"
                  >
                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-slate-300 mr-0.5">
                      <Pin className="w-3 h-3" />
                      Pinned:
                    </span>
                    {pinnedList.map((achId) => (
                      <PlayerTag key={achId} tagId={achId} />
                    ))}
                  </div>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setDraftName(profile.username);
                setDraftAvatar(profile.avatar);
                setDraftBanner(profile.bannerId || 'obsidian-grid');
                setDraftCountry(profile.countryCode);
                setDraftColor(profile.usernameColor || '');
                setDraftFont(normalizeUsernameFontId(profile.usernameFont));
                setDraftBio(profile.bio || '');
                setEditing((v) => !v);
              }}
              className="self-start sm:self-center px-3.5 py-2 rounded-lg bg-black/40 hover:bg-black/55 border border-white/15 text-xs font-medium text-white inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              {editing ? <X className="w-3.5 h-3.5" /> : <Edit3 className="w-3.5 h-3.5" />}
              <span>{editing ? 'Cancel' : 'Edit Profile'}</span>
            </button>
          </div>
        </div>

        {/* Inline Edit Profile Drawer */}
        {editing && (
          <form
            onSubmit={handleSaveProfile}
            className="p-5 sm:p-6 border-b border-[var(--border-subtle)] bg-[var(--bg-sidebar)] space-y-5"
          >
            {/* Live Profile Header Preview (updates immediately before Save Changes) */}
            <div className="space-y-2">
              <div className="text-xs font-medium text-[var(--text-secondary)]">
                Live Profile Header Preview
              </div>
              <div
                data-testid="edit-profile-live-preview"
                style={{ background: draftBannerObj.gradient }}
                className="p-4 rounded-xl border border-white/15 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <Avatar
                    src={draftAvatar}
                    alt={draftName.trim() || profile.username}
                    sizeClass="w-14 h-14 ring-2 ring-white/20"
                  />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <CountryFlag
                        code={draftCountryObj.code}
                        name={draftCountryObj.name}
                        size="sm"
                      />
                      <RankEmblem elo={profile.elo} isUnrated={isUnrated} size="sm" />
                      <ClubTagBadge tag={userClub?.tag} />
                      <PlayerTag tagId={profile.equippedTag} />
                      <span
                        style={getUsernameStyle(draftColor, draftFont)}
                        className="font-display font-bold text-lg text-white truncate"
                      >
                        {normalizeUsername(draftName) || profile.username}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-300 mt-0.5">
                      {draftCountryObj.name} · {draftBannerObj.name}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-black/45 hover:bg-black/60 border border-white/20 text-xs font-medium text-white cursor-pointer transition-colors">
                    <ImagePlus className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                    <span>Upload Image</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleAvatarUpload}
                      className="sr-only"
                    />
                  </label>
                  {draftAvatar !== DEFAULT_AVATAR && (
                    <button
                      type="button"
                      onClick={() => setDraftAvatar(DEFAULT_AVATAR)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-black/45 hover:bg-black/60 border border-white/20 text-xs font-medium text-slate-200 transition-colors"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Remove / Reset to Default</span>
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="edit-username"
                  className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5"
                >
                  Username (3–18 chars; letters, numbers, spaces, _ - ! ? .)
                </label>
                <input
                  id="edit-username"
                  type="text"
                  maxLength={32}
                  value={draftName}
                  onChange={(e) => {
                    setDraftName(e.target.value);
                    if (draftError) setDraftError(null);
                  }}
                  onBlur={() => {
                    if (draftName.trim()) {
                      setDraftName((v) => normalizeUsername(v));
                    }
                  }}
                  className="w-full px-3 py-2 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                />
                <div
                  role="status"
                  className={`mt-1.5 text-xs flex items-center gap-1.5 ${
                    usernameCheck.valid && usernameCheck.available
                      ? 'text-emerald-400'
                      : 'text-rose-400'
                  }`}
                >
                  {usernameCheck.valid && usernameCheck.available ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {normalizeUsername(draftName).toLowerCase() ===
                        normalizeUsername(profile.username).toLowerCase()
                          ? 'Current username'
                          : 'Username is available'}
                      </span>
                    </>
                  ) : (
                    <>
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>{usernameCheck.error}</span>
                    </>
                  )}
                </div>
              </div>

              <div>
                <label
                  htmlFor="edit-country-btn"
                  className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5"
                >
                  Country Flag ({COUNTRY_OPTIONS.length} countries)
                </label>
                <CountrySelect
                  id="edit-country-btn"
                  value={draftCountry}
                  onChange={(c) => setDraftCountry(c.code)}
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="edit-bio-input"
                  className="text-xs font-medium text-[var(--text-secondary)]"
                >
                  Profile Bio (optional)
                </label>
                <span className="font-mono tabular-nums text-[11px] text-[var(--text-muted)]">
                  {draftBio.length}/160
                </span>
              </div>
              <textarea
                id="edit-bio-input"
                data-testid="edit-bio-input"
                rows={2}
                maxLength={160}
                value={draftBio}
                onChange={(e) => setDraftBio(e.target.value)}
                placeholder="Share your favorite opener, Elo goal, or playstyle..."
                className="w-full px-3 py-2 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)] resize-none"
              />
            </div>

            <div>
              <div className="text-xs font-medium text-[var(--text-secondary)] mb-2">
                Profile Banner Gradient ({PROFILE_BANNERS.length})
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2">
                {PROFILE_BANNERS.map((ban) => (
                  <button
                    key={ban.id}
                    type="button"
                    onClick={() => setDraftBanner(ban.id)}
                    style={{
                      background: ban.gradient,
                      borderColor:
                        draftBanner === ban.id
                          ? 'var(--accent)'
                          : 'var(--border-subtle)',
                    }}
                    className="px-2.5 py-2 rounded-lg border-2 text-[11px] font-semibold text-white text-left truncate"
                  >
                    {ban.name}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="text-xs font-medium text-[var(--text-secondary)] mb-2">
                Username Display Color (Official Titles stay locked to prestige colors)
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setDraftColor('')}
                  className={`px-2.5 py-1 rounded-md border text-[11px] font-semibold ${
                    !draftColor
                      ? 'border-[var(--accent)] bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]'
                  }`}
                >
                  Theme Default
                </button>
                {USERNAME_COLOR_PALETTE.map((c) => {
                  const selected = draftColor.toLowerCase() === c.hex.toLowerCase();
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setDraftColor(c.hex)}
                      aria-label={`Select username color ${c.name}`}
                      title={c.name}
                      style={{ backgroundColor: c.hex }}
                      className={`w-6 h-6 rounded-full border-2 transition-transform ${
                        selected
                          ? 'border-white scale-110 ring-2 ring-[var(--accent)]'
                          : 'border-black/40 hover:scale-105'
                      }`}
                    />
                  );
                })}
              </div>
            </div>

            <div>
              <div className="text-xs font-medium text-[var(--text-secondary)] mb-2">
                Username Font ({USERNAME_FONT_OPTIONS.length} Curated Styles)
              </div>
              <div
                data-testid="profile-username-font-selector"
                className="grid grid-cols-2 sm:grid-cols-4 gap-2"
              >
                {USERNAME_FONT_OPTIONS.map((font) => {
                  const selected = draftFont === font.id;
                  return (
                    <button
                      key={font.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setDraftFont(font.id)}
                      className={`p-2 rounded-lg border text-left transition-colors ${
                        selected
                          ? 'border-[var(--accent)] bg-[var(--bg-elevated)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] hover:border-[var(--text-muted)]'
                      }`}
                    >
                      <div
                        className="text-xs font-bold text-[var(--text-primary)] truncate"
                        style={getUsernameStyle(draftColor || '#F3F2EE', font.id)}
                      >
                        {normalizeUsername(draftName) || profile.username}
                      </div>
                      <div className="text-[10px] text-[var(--text-secondary)] truncate mt-0.5">
                        {font.name}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {draftError && (
              <div className="px-3.5 py-2 rounded-lg bg-rose-950/50 border border-rose-700/60 text-xs text-rose-200 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                <span>{draftError}</span>
              </div>
            )}

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={!usernameCheck.valid || !usernameCheck.available}
                style={{
                  backgroundColor: 'var(--accent)',
                  color: 'var(--accent-text)',
                }}
                className="px-4 py-2 rounded-lg font-semibold text-xs inline-flex items-center gap-1.5 transition-opacity hover:opacity-90 disabled:opacity-45 disabled:cursor-not-allowed"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Save Changes</span>
              </button>
            </div>
          </form>
        )}

        {/* Key Elo & W/L/D Stats Row (Elo hidden during Placements) */}
        <div className="p-5 sm:p-6 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
          <div>
            <div className="text-xs text-[var(--text-secondary)]">Current Elo</div>
            <div className="font-mono tabular-nums font-bold text-2xl text-[var(--text-primary)] mt-0.5">
              {isUnrated ? 'Unrated' : profile.elo}
            </div>
          </div>
          <div>
            <div className="text-xs text-[var(--text-secondary)]">Peak Elo</div>
            <div
              className="font-mono tabular-nums font-bold text-2xl mt-0.5"
              style={{ color: isUnrated ? 'var(--text-muted)' : 'var(--accent)' }}
            >
              {isUnrated ? '—' : profile.peakElo}
            </div>
          </div>
          <div>
            <div className="text-xs text-[var(--text-secondary)]">W / L / D</div>
            <div className="font-mono tabular-nums font-bold text-xl text-[var(--text-primary)] mt-1">
              <span className="text-emerald-400">{profile.gamesWon}</span>
              <span className="text-[var(--text-muted)]"> / </span>
              <span className="text-rose-400">{losses}</span>
              <span className="text-[var(--text-muted)]"> / </span>
              <span>{profile.draws}</span>
            </div>
          </div>
          <div>
            <div className="text-xs text-[var(--text-secondary)]">Win Rate</div>
            <div className="font-mono tabular-nums font-bold text-2xl text-[var(--text-primary)] mt-0.5">
              {winRate}%
            </div>
          </div>
          <div>
            <div className="text-xs text-[var(--text-secondary)]">Puzzle Rating</div>
            <div className="font-mono tabular-nums font-bold text-2xl text-[var(--text-primary)] mt-0.5">
              {profile.puzzleRating}
            </div>
          </div>
          <div>
            <div className="text-xs text-[var(--text-secondary)]">Blitz Best</div>
            <div className="font-mono tabular-nums font-bold text-2xl text-[var(--text-primary)] mt-0.5">
              {profile.blitzBestScore}{' '}
              <span className="text-xs font-normal text-[var(--text-secondary)]">
                ({profile.blitzElo})
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Elo Progression Chart & Best Wins Card */}
      <div className="grid grid-cols-1 lg:grid-cols-[1.35fr_1fr] gap-6">
        <section
          data-testid="elo-progression-chart"
          className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl p-5 space-y-3"
        >
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display font-semibold text-lg text-[var(--text-primary)]">
                Elo Progression
              </h2>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                Ranked rating trajectory after placement calibration
              </p>
            </div>
            <TrendingUp className="w-4 h-4" style={{ color: 'var(--accent)' }} />
          </div>

          {isUnrated || !eloChartData ? (
            <div className="h-40 rounded-lg bg-[var(--bg-sidebar)] border border-[var(--border-subtle)] flex flex-col items-center justify-center text-center px-4">
              <div className="text-xs font-semibold text-[var(--text-primary)]">
                {isUnrated
                  ? `Unrated Calibration (${profile.placementMatchesPlayed}/3 Placements Complete)`
                  : 'Waiting for first post-placement Ranked match'}
              </div>
              <p className="text-xs text-[var(--text-secondary)] mt-1 max-w-sm">
                Complete your 3 placement games in Play → Ranked to reveal your starting Elo and track rating history here.
              </p>
            </div>
          ) : (
            <div className="rounded-lg bg-[var(--bg-sidebar)] border border-[var(--border-subtle)] p-3">
              <svg
                viewBox={`0 0 ${eloChartData.width} ${eloChartData.height}`}
                className="w-full h-40 overflow-visible"
                role="img"
                aria-label="Ranked Elo Progression Line Chart"
              >
                <defs>
                  <linearGradient id="werdullEloFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.28" />
                    <stop offset="100%" stopColor="var(--accent)" stopOpacity="0.0" />
                  </linearGradient>
                </defs>
                {[0.2, 0.5, 0.8].map((frac) => {
                  const y =
                    eloChartData.padY +
                    frac * (eloChartData.height - eloChartData.padY * 2);
                  return (
                    <line
                      key={frac}
                      x1={eloChartData.padX}
                      x2={eloChartData.width - eloChartData.padX}
                      y1={y}
                      y2={y}
                      stroke="var(--border-subtle)"
                      strokeDasharray="3 3"
                    />
                  );
                })}
                {eloChartData.areaPath && (
                  <path d={eloChartData.areaPath} fill="url(#werdullEloFill)" />
                )}
                <path
                  d={eloChartData.linePath}
                  fill="none"
                  stroke="var(--accent)"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {eloChartData.coords.map((pt, i) => (
                  <g key={i}>
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={i === eloChartData.coords.length - 1 ? 5 : 3.5}
                      fill="var(--accent)"
                      stroke="var(--bg-sidebar)"
                      strokeWidth="1.5"
                    />
                  </g>
                ))}
                <text
                  x={eloChartData.padX}
                  y={14}
                  fill="var(--text-muted)"
                  fontSize="10"
                  fontFamily="monospace"
                >
                  High: {Math.max(...profile.eloHistory.map((p) => p.elo))}
                </text>
                <text
                  x={eloChartData.width - eloChartData.padX}
                  y={14}
                  textAnchor="end"
                  fill="var(--accent)"
                  fontSize="11"
                  fontWeight="bold"
                  fontFamily="monospace"
                >
                  Current: {profile.elo}
                </text>
              </svg>
            </div>
          )}
        </section>

        {/* Best Wins & Toughest Solves Card */}
        <section
          data-testid="best-wins-card"
          className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display font-semibold text-lg text-[var(--text-primary)]">
                Best Wins &amp; Toughest Solves
              </h2>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                Highest-rated words cracked and bots defeated
              </p>
            </div>
            <Trophy className="w-4 h-4 text-amber-400" />
          </div>

          <div className="space-y-2">
            <div className="text-[11px] font-semibold text-[var(--text-secondary)] uppercase tracking-wider">
              Toughest Words Solved
            </div>
            {topWordsSolved.length === 0 ? (
              <div className="text-xs text-[var(--text-muted)] py-2">
                Win a match to record your toughest solve.
              </div>
            ) : (
              <div className="space-y-1.5">
                {topWordsSolved.map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center justify-between px-3 py-2 rounded-lg bg-[var(--bg-sidebar)] text-xs"
                  >
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-[var(--text-primary)]">
                        {m.secretWord}
                      </span>
                      <span className="text-[11px] text-[var(--text-muted)] font-mono">
                        {m.wordLength || m.secretWord.length}L
                      </span>
                      {m.forcedMateBonus && (
                        <Sparkles className="w-3 h-3 text-emerald-400" aria-label="Deduction Lock" />
                      )}
                    </div>
                    <div className="font-mono tabular-nums text-[var(--text-secondary)]">
                      ~{m.wordRating} ·{' '}
                      <span className="text-emerald-400 font-semibold">
                        {m.guesses.length}/
                        {m.maxGuesses || ((m.wordLength || m.secretWord.length) === 7 ? 7 : 6)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-2 pt-2 border-t border-[var(--border-subtle)]">
            <div className="text-[11px] font-semibold text-[var(--text-secondary)] uppercase tracking-wider flex items-center gap-1.5">
              <Bot className="w-3.5 h-3.5" />
              <span>Toughest Bots Beaten</span>
            </div>
            {toughestBotsBeaten.length === 0 ? (
              <div className="text-xs text-[var(--text-muted)]">
                Challenge bots in Play → Play Bots to claim your first bot scalp.
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                {toughestBotsBeaten.map((b) => (
                  <span
                    key={b.id}
                    className="px-2.5 py-1 rounded-md bg-[var(--bg-sidebar)] border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-primary)]"
                  >
                    {b.botName} <span className="font-mono text-[var(--accent)]">({b.botElo})</span>
                  </span>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>

      {/* 14-Title Prestige Ladder & Hardcore Milestones */}
      <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display font-semibold text-lg text-[var(--text-primary)]">
              Prestige Titles &amp; Hardcore Milestones (14)
            </h2>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              Earn official Elo titles or milestone flair to equip beside your name or pin up to 3 badges to your Profile Header ({pinnedList.length}/3 pinned)
            </p>
          </div>
          {profile.equippedTag && (
            <button
              type="button"
              onClick={() => onEquipTag(null)}
              className="px-3 py-1.5 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              Hide Active Tag
            </button>
          )}
        </div>

        {/* Rating Titles */}
        <div className="space-y-2.5">
          <div className="text-xs font-semibold text-[var(--text-secondary)] uppercase tracking-wider">
            Official Rating Titles
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {ratingTitles.map((ach) => {
              const isUnlocked = profile.unlockedAchievements.includes(ach.id);
              const isEquipped = profile.equippedTag === ach.id;
              const isPinned = pinnedList.includes(ach.id);
              return (
                <div
                  key={ach.id}
                  className={`p-3.5 rounded-xl border flex flex-col justify-between gap-2.5 ${
                    isEquipped
                      ? 'border-[var(--accent)] bg-[var(--bg-elevated)]'
                      : isUnlocked
                      ? 'border-[var(--border-subtle)] bg-[var(--bg-canvas)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-sidebar)] opacity-80'
                  }`}
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-1">
                      <PlayerTag tagId={ach.id} />
                      {!isUnlocked && <Lock className="w-3 h-3 text-[var(--text-muted)]" />}
                    </div>
                    <div className="font-semibold text-xs text-[var(--text-primary)]">
                      {ach.name}
                    </div>
                    <p className="text-[11px] text-[var(--text-secondary)] leading-snug">
                      {ach.description}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-1.5 pt-2 border-t border-[var(--border-subtle)]">
                    <span className="font-mono tabular-nums text-[10px] text-[var(--text-muted)]">
                      {getProgressText(ach.id)}
                    </span>
                    {isUnlocked && (
                      <div className="flex items-center gap-1">
                        {onTogglePinAchievement && (
                          <button
                            type="button"
                            data-testid={`pin-achievement-${ach.id}`}
                            onClick={() => onTogglePinAchievement(ach.id)}
                            className={`px-1.5 py-0.5 rounded text-[10px] font-semibold inline-flex items-center gap-0.5 border ${
                              isPinned
                                ? 'border-[var(--accent)] text-[var(--accent)] bg-[var(--bg-elevated)]'
                                : 'border-[var(--border-subtle)] bg-[var(--bg-sidebar)] text-[var(--text-secondary)]'
                            }`}
                          >
                            <Pin className="w-2.5 h-2.5" />
                            <span>{isPinned ? 'Pinned' : 'Pin'}</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onEquipTag(isEquipped ? null : ach.id)}
                          style={
                            isEquipped
                              ? { backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }
                              : undefined
                          }
                          className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                            isEquipped
                              ? ''
                              : 'bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                          }`}
                        >
                          {isEquipped ? 'Equipped' : 'Equip'}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Hardcore Milestones */}
        <div className="space-y-2.5">
          <div className="text-xs font-semibold text-[var(--text-secondary)] uppercase tracking-wider">
            Hardcore Milestone Flair
          </div>
          <div
            data-testid="achievements-grid"
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3"
          >
            {milestoneTitles.map((ach) => {
              const isUnlocked = profile.unlockedAchievements.includes(ach.id);
              const isEquipped = profile.equippedTag === ach.id;
              const isPinned = pinnedList.includes(ach.id);

              return (
                <div
                  key={ach.id}
                  className={`p-4 rounded-xl border flex flex-col justify-between gap-3 ${
                    isEquipped
                      ? 'border-[var(--accent)] bg-[var(--bg-elevated)]'
                      : isUnlocked
                      ? 'border-[var(--border-subtle)] bg-[var(--bg-canvas)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-sidebar)] opacity-80'
                  }`}
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <PlayerTag tagId={ach.id} />
                      {isUnlocked ? (
                        <span className="text-[11px] font-semibold text-emerald-400">
                          Unlocked
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] text-[var(--text-muted)]">
                          <Lock className="w-3 h-3" />
                          <span>Locked</span>
                        </span>
                      )}
                    </div>
                    <div className="font-semibold text-sm text-[var(--text-primary)]">
                      {ach.name}
                    </div>
                    <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                      {ach.description}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border-subtle)]">
                    <span className="font-mono tabular-nums text-[11px] text-[var(--text-muted)]">
                      {getProgressText(ach.id)}
                    </span>
                    {isUnlocked && (
                      <div className="flex items-center gap-1.5">
                        {onTogglePinAchievement && (
                          <button
                            type="button"
                            data-testid={`pin-achievement-${ach.id}`}
                            onClick={() => onTogglePinAchievement(ach.id)}
                            className={`px-2 py-1 rounded text-[11px] font-semibold inline-flex items-center gap-1 border ${
                              isPinned
                                ? 'border-[var(--accent)] text-[var(--accent)] bg-[var(--bg-elevated)]'
                                : 'border-[var(--border-subtle)] bg-[var(--bg-sidebar)] text-[var(--text-secondary)]'
                            }`}
                          >
                            <Pin className="w-3 h-3" />
                            <span>{isPinned ? 'Pinned' : 'Pin'}</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onEquipTag(isEquipped ? null : ach.id)}
                          style={
                            isEquipped
                              ? {
                                  backgroundColor: 'var(--accent)',
                                  color: 'var(--accent-text)',
                                }
                              : undefined
                          }
                          className={`px-2.5 py-1 rounded text-[11px] font-semibold ${
                            isEquipped
                              ? ''
                              : 'bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:opacity-90'
                          }`}
                        >
                          {isEquipped ? 'Equipped' : 'Equip Tag'}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Guess Distribution & Recent Match History */}
      <div className="grid grid-cols-1 lg:grid-cols-[340px_1fr] gap-6">
        <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display font-semibold text-lg text-[var(--text-primary)]">
              Guess Distribution
            </h2>
            <Award className="w-4 h-4" style={{ color: 'var(--accent)' }} />
          </div>

          <div className="space-y-2.5" data-testid="guess-distribution">
            {([1, 2, 3, 4, 5, 6, 7] as const).map((num) => {
              const count = profile.guessDistribution[num] || 0;
              const pct = Math.round((count / maxDistCount) * 100);
              return (
                <div key={num} className="flex items-center gap-3 text-xs">
                  <span className="font-mono tabular-nums font-bold text-[var(--text-secondary)] w-3">
                    {num}
                  </span>
                  <div className="flex-1 h-6 bg-[var(--bg-canvas)] rounded overflow-hidden flex items-center">
                    <div
                      style={{
                        width: `${Math.max(count > 0 ? 12 : 0, pct)}%`,
                        backgroundColor: count > 0 ? 'var(--tile-correct)' : 'transparent',
                      }}
                      className="h-full flex items-center justify-end px-2 font-mono tabular-nums font-bold text-[11px] text-white transition-all"
                    >
                      {count > 0 ? count : ''}
                    </div>
                    {count === 0 && (
                      <span className="px-2 font-mono tabular-nums text-[11px] text-[var(--text-muted)]">
                        0
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display font-semibold text-lg text-[var(--text-primary)]">
              Recent Match History
            </h2>
            <span className="text-[11px] text-[var(--text-secondary)]">
              Click any match for Stockfish Review
            </span>
          </div>

          {matches.length === 0 ? (
            <div className="py-8 text-center text-xs text-[var(--text-secondary)]">
              No matches recorded yet. Play your first game in the Arena.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] text-[var(--text-secondary)]">
                    <th className="py-2 pr-3 font-medium">Word</th>
                    <th className="py-2 px-3 font-medium">Mode</th>
                    <th className="py-2 px-3 font-medium text-right">Guesses</th>
                    <th className="py-2 px-3 font-medium text-right">Elo</th>
                    <th className="py-2 pl-3 font-medium text-right">Review</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {matches.slice(0, 12).map((m) => (
                    <tr
                      key={m.id}
                      className="hover:bg-[var(--bg-elevated)]/60 transition-colors"
                    >
                      <td className="py-2.5 pr-3 font-mono font-bold text-[var(--text-primary)]">
                        <div className="flex items-center gap-1.5">
                          <span>{m.secretWord}</span>
                          <span className="text-[10px] font-normal text-[var(--text-muted)]">
                            {m.wordLength || m.secretWord.length}L
                          </span>
                          {m.forcedMateBonus && (
                            <Sparkles
                              className="w-3 h-3 text-emerald-400"
                              aria-label="Deduction Lock +3"
                            />
                          )}
                          {(m.hintsUsed || 0) > 0 && (
                            <span className="px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-500/35 text-[10px] font-sans font-semibold text-amber-300">
                              Assisted
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-[var(--text-secondary)] capitalize">
                        {m.isPlacement
                          ? `Placement ${m.placementStep}`
                          : m.mode === 'bot'
                          ? `Vs ${m.botName || 'Bot'}`
                          : m.mode === 'normal'
                          ? 'Casual'
                          : m.mode}
                      </td>
                      <td className="py-2.5 px-3 font-mono tabular-nums text-right text-[var(--text-primary)]">
                        {(() => {
                          const maxTries = m.maxGuesses || ((m.wordLength || m.secretWord.length) === 7 ? 7 : 6);
                          return m.resigned
                            ? 'Gave Up'
                            : m.timedOut
                            ? 'Timeout'
                            : m.won
                            ? `${m.guesses.length}/${maxTries}`
                            : `X/${maxTries}`;
                        })()}
                      </td>
                      <td className="py-2.5 px-3 font-mono tabular-nums text-right font-semibold">
                        {m.mode === 'normal' || m.mode === 'bot' ? (
                          <span className="text-[var(--text-muted)]">—</span>
                        ) : m.isPlacement && isUnrated ? (
                          <span className="text-[var(--text-muted)]">Pending</span>
                        ) : (
                          <span
                            className={
                              m.eloDelta >= 0 ? 'text-emerald-400' : 'text-rose-400'
                            }
                          >
                            {m.eloDelta >= 0 ? `+${m.eloDelta}` : m.eloDelta}
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 pl-3 text-right">
                        <button
                          type="button"
                          onClick={() => onAnalyzeMatch(m)}
                          aria-label={`Analyze match ${m.secretWord}`}
                          style={{ color: 'var(--accent)' }}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[var(--bg-sidebar)] hover:opacity-90 font-semibold text-[11px]"
                        >
                          <Cpu className="w-3 h-3" />
                          <span>Analyze</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {/* Friends List Card */}
      <section
        data-testid="profile-friends-section"
        className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4" style={{ color: 'var(--accent)' }} />
            <h2 className="font-display font-semibold text-lg text-[var(--text-primary)]">
              Friends ({profile.friends.length})
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-[var(--text-secondary)]">
              Search friends or open 1-on-1 &amp; group chats
            </span>
            {onOpenSocial && (
              <button
                type="button"
                data-testid="profile-open-social-btn"
                onClick={onOpenSocial}
                className="px-3 py-1.5 rounded-lg bg-[var(--bg-sidebar)] hover:bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-primary)] inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <MessageSquare className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                <span>Find Friends / Messages</span>
              </button>
            )}
          </div>
        </div>

        {profile.friends.length === 0 ? (
          <div className="py-6 px-4 rounded-lg bg-[var(--bg-sidebar)] border border-[var(--border-subtle)] text-center text-xs text-[var(--text-secondary)]">
            You haven&apos;t added any friends yet. Open any player card from the Global Rankings or Community Feed to compare ratings and add them.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {profile.friends.map((friend) => {
              const friendLeague = getLeagueTier(friend.elo);
              const eloDiff = (isUnrated ? 1000 : profile.elo) - friend.elo;
              return (
                <button
                  key={friend.id}
                  type="button"
                  onClick={() =>
                    onSelectPlayer?.({
                      id: friend.id,
                      username: friend.username,
                      avatar: friend.avatar,
                      countryCode: friend.countryCode,
                      countryFlag: friend.countryFlag,
                      countryName: friend.countryName,
                      elo: friend.elo,
                      equippedTag: friend.equippedTag,
                      clubTag: friend.clubTag,
                      usernameColor: friend.usernameColor,
                      usernameFont: friend.usernameFont,
                      winRate: friend.winRate,
                      winStreak: friend.winStreak,
                      gamesPlayed: friend.gamesPlayed,
                    })
                  }
                  className="p-3.5 rounded-xl bg-[var(--bg-sidebar)] hover:bg-[var(--bg-elevated)] border border-[var(--border-subtle)] flex items-center justify-between gap-3 text-left transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar
                      src={friend.avatar}
                      alt={friend.username}
                      sizeClass="w-10 h-10"
                    />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1 text-xs font-semibold text-[var(--text-primary)] truncate">
                        <CountryFlag
                          code={resolveCountryCode(
                            friend.countryCode,
                            friend.countryFlag,
                            friend.countryName
                          )}
                          name={friend.countryName}
                          size="sm"
                        />
                        <ClubTagBadge tag={friend.clubTag} />
                        <PlayerTag tagId={friend.equippedTag} />
                        <span
                          style={getUsernameStyle(
                            friend.usernameColor,
                            friend.usernameFont
                          )}
                          className="truncate"
                        >
                          {friend.username}
                        </span>
                      </div>
                      <div className="text-[11px] text-[var(--text-secondary)] font-mono tabular-nums mt-0.5">
                        <span className={friendLeague.colorClass}>
                          {friend.elo} Elo
                        </span>{' '}
                        · {friend.winRate}% WR
                      </div>
                    </div>
                  </div>
                  <span
                    className={`font-mono text-[11px] font-semibold shrink-0 ${
                      eloDiff >= 0 ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {eloDiff >= 0 ? `+${eloDiff}` : eloDiff}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Tournament Trophies Showcase */}
      <section
        data-testid="profile-trophies-section"
        className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl p-5 space-y-4"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Medal className="w-4 h-4 text-amber-400" />
            <h2 className="font-display font-semibold text-lg text-[var(--text-primary)]">
              Tournament Trophies ({profile.tournamentTrophies?.length || 0})
            </h2>
          </div>
          <span className="text-xs text-[var(--text-secondary)]">
            Earned in 1200+ Elo Arena Tournaments
          </span>
        </div>

        {!profile.tournamentTrophies || profile.tournamentTrophies.length === 0 ? (
          <div className="py-5 px-4 rounded-lg bg-[var(--bg-sidebar)] border border-[var(--border-subtle)] text-center text-xs text-[var(--text-secondary)]">
            No tournament trophies recorded yet. Reach 1200 Elo and compete in the Tournaments tab to win podium hardware.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {profile.tournamentTrophies.map((trophy) => (
              <div
                key={trophy.tournamentId}
                className="p-3.5 rounded-xl bg-[var(--bg-sidebar)] border border-[var(--border-subtle)] flex items-center gap-3"
              >
                <div className="w-9 h-9 rounded-lg bg-amber-500/20 border border-amber-500/40 text-amber-300 flex items-center justify-center shrink-0">
                  <Trophy className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[var(--text-primary)] truncate">
                    {trophy.title}
                  </div>
                  <div className="text-[11px] font-mono text-[var(--text-secondary)]">
                    #{trophy.placement} · {trophy.points} pts · {trophy.date}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
        </>
      ) : null}
    </div>
  );
}
