import { FormEvent, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Heart,
  Info,
  LogOut,
  Megaphone,
  MessageSquare,
  Plus,
  Search,
  Send,
  Shield,
  ShieldAlert,
  Users,
  X,
} from 'lucide-react';
import {
  Club,
  ClubEmblemId,
  ModerationState,
  PlayerModalTarget,
  PlayerProfile,
} from '../types/game';
import { StoredAccountData } from '../utils/auth';
import { resolveCountryCode } from '../utils/countryFlags';
import { formatRemainingBan, isUserBanned } from '../utils/moderation';
import { getUsernameStyle } from '../utils/usernameFonts';
import { Avatar } from './Avatar';
import { CountryFlag } from './CountryFlag';
import { ClubEmblemIcon, ClubTagBadge, PlayerTag } from './PlayerTag';
import { RankEmblem } from './RankEmblem';

interface ClubsViewProps {
  clubs: Club[];
  accounts: StoredAccountData[];
  profile: PlayerProfile;
  userClub: Club | null;
  moderation: ModerationState;
  nowMs: number;
  onJoinClub: (clubId: string) => void;
  onLeaveClub: () => void;
  onCreateClub: (payload: {
    name: string;
    tag: string;
    emblemId: ClubEmblemId;
    colorHex: string;
    description: string;
  }) => Promise<{ ok: boolean; error?: string } | void> | { ok: boolean; error?: string } | void;
  onPostAnnouncement: (clubId: string, title: string, body: string) => boolean;
  onPostClubChat: (clubId: string, text: string) => boolean;
  onLikeClubChat: (clubId: string, messageId: string) => void;
  onSelectPlayer?: (target: PlayerModalTarget) => void;
}

const EMBLEM_OPTIONS: { id: ClubEmblemId; label: string }[] = [
  { id: 'crown', label: 'Crown' },
  { id: 'shield', label: 'Shield' },
  { id: 'sword', label: 'Sword' },
  { id: 'flame', label: 'Flame' },
  { id: 'owl', label: 'Grid' },
  { id: 'bolt', label: 'Bolt' },
  { id: 'diamond', label: 'Diamond' },
  { id: 'compass', label: 'Compass' },
];

const CLUB_COLORS = [
  '#81B64C',
  '#38BDF8',
  '#A855F7',
  '#EF4444',
  '#F59E0B',
  '#10B981',
  '#6366F1',
];

export function ClubsView({
  clubs,
  accounts,
  profile,
  userClub,
  moderation,
  nowMs,
  onJoinClub,
  onLeaveClub,
  onCreateClub,
  onPostAnnouncement,
  onPostClubChat,
  onLikeClubChat,
  onSelectPlayer,
}: ClubsViewProps) {
  const [selectedClubId, setSelectedClubId] = useState<string | null>(null);
  const [hubTab, setHubTab] = useState<'chat_announcements' | 'members' | 'about'>(
    'chat_announcements'
  );
  const [searchQuery, setSearchQuery] = useState('');

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [name, setName] = useState('');
  const [tag, setTag] = useState('');
  const [emblemId, setEmblemId] = useState<ClubEmblemId>('crown');
  const [colorHex, setColorHex] = useState(CLUB_COLORS[0]);
  const [description, setDescription] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const [showAnnForm, setShowAnnForm] = useState(false);
  const [annTitle, setAnnTitle] = useState('');
  const [annBody, setAnnBody] = useState('');
  const [chatText, setChatText] = useState('');

  const isUnrated = profile.placementMatchesPlayed < 3;
  const banned = isUserBanned(moderation, nowMs);

  const clubStatsMap = useMemo(() => {
    const map = new Map<string, { memberCount: number; combinedElo: number }>();
    for (const club of clubs) {
      const members = accounts.filter((a) => a.profile.clubId === club.id);
      const combinedElo = members.reduce(
        (sum, m) =>
          sum + (m.profile.placementMatchesPlayed < 3 ? 1000 : m.profile.elo),
        0
      );
      map.set(club.id, { memberCount: members.length, combinedElo });
    }
    return map;
  }, [accounts, clubs]);

  const filteredClubs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return clubs;
    return clubs.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.tag.toLowerCase().includes(q) ||
        c.description.toLowerCase().includes(q)
    );
  }, [clubs, searchQuery]);

  const selectedClub = useMemo(
    () => clubs.find((c) => c.id === selectedClubId) || null,
    [clubs, selectedClubId]
  );

  // Real registered accounts in the selected club
  const clubRoster = useMemo<PlayerModalTarget[]>(() => {
    if (!selectedClub) return [];
    return accounts
      .filter((a) => a.profile.clubId === selectedClub.id)
      .map((acc) => {
        const p = acc.profile;
        const accUnrated = p.placementMatchesPlayed < 3;
        const wr =
          p.gamesPlayed > 0 ? Math.round((p.gamesWon / p.gamesPlayed) * 100) : 0;
        const isCurrent =
          p.username.toLowerCase() === profile.username.toLowerCase();
        return {
          id: acc.id,
          username: p.username,
          avatar: p.avatar,
          countryCode: resolveCountryCode(p.countryCode, p.countryFlag, p.countryName),
          countryFlag: p.countryFlag,
          countryName: p.countryName,
          elo: accUnrated ? 1000 : p.elo,
          isUnrated: accUnrated,
          equippedTag: p.equippedTag,
          clubTag: selectedClub.tag,
          usernameColor: p.usernameColor,
          usernameFont: p.usernameFont,
          winRate: wr,
          winStreak: p.currentStreak,
          gamesPlayed: p.gamesPlayed,
          isCurrentUser: isCurrent,
        };
      })
      .sort((a, b) => b.elo - a.elo);
  }, [accounts, profile.username, selectedClub]);

  const handleSubmitCreate = async (e: FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    const cleanTag = tag.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 4);
    if (cleanName.length < 3) {
      setFormError('Club name must be at least 3 characters.');
      return;
    }
    if (cleanTag.length < 2) {
      setFormError('Club tag must be 2–4 alphanumeric characters.');
      return;
    }
    if (clubs.some((c) => c.tag === cleanTag)) {
      setFormError(`Tag [${cleanTag}] is already claimed by another club.`);
      return;
    }

    const res = await onCreateClub({
      name: cleanName.slice(0, 28),
      tag: cleanTag,
      emblemId,
      colorHex,
      description:
        description.trim() ||
        'Competitive Werdull club training Ranked deduction and endgame strategy.',
    });
    if (res && !res.ok) {
      setFormError(res.error || 'Unable to create club.');
      return;
    }
    setName('');
    setTag('');
    setDescription('');
    setFormError(null);
    setShowCreateForm(false);
  };

  const handlePostAnnouncement = (e: FormEvent) => {
    e.preventDefault();
    if (!selectedClub || !annTitle.trim() || !annBody.trim()) return;
    const ok = onPostAnnouncement(selectedClub.id, annTitle.trim(), annBody.trim());
    if (ok) {
      setAnnTitle('');
      setAnnBody('');
      setShowAnnForm(false);
    }
  };

  const handlePostChat = (e: FormEvent) => {
    e.preventDefault();
    if (!selectedClub || !chatText.trim()) return;
    const ok = onPostClubChat(selectedClub.id, chatText.trim());
    if (ok) {
      setChatText('');
    }
  };

  // Dedicated Club Hub View (3 streamlined tabs: Chat & Announcements, Members, About)
  if (selectedClub) {
    const isMember = userClub?.id === selectedClub.id;
    const stats = clubStatsMap.get(selectedClub.id) || {
      memberCount: clubRoster.length,
      combinedElo: 0,
    };
    const announcements = selectedClub.announcements || [];
    const chatMessages = selectedClub.chatMessages || [];

    return (
      <div
        data-testid="club-hub-page"
        className="max-w-5xl mx-auto px-4 sm:px-6 py-5 pb-24 md:pb-8 space-y-5"
      >
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setSelectedClubId(null)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to All Clubs</span>
          </button>
        </div>

        {/* Club Header */}
        <section
          style={{
            borderColor: isMember ? 'var(--accent)' : 'var(--border-subtle)',
          }}
          className="bg-[var(--bg-surface)] border rounded-2xl p-5 sm:p-6 space-y-4"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-4">
              <ClubEmblemIcon
                emblemId={selectedClub.emblemId}
                colorHex={selectedClub.colorHex}
                sizeClass="w-14 h-14"
              />
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="font-display font-bold text-2xl text-[var(--text-primary)]">
                    {selectedClub.name}
                  </h1>
                  <ClubTagBadge tag={selectedClub.tag} />
                </div>
                <p className="text-xs text-[var(--text-secondary)] mt-1 leading-relaxed max-w-2xl">
                  {selectedClub.description}
                </p>
                <div className="flex flex-wrap items-center gap-3 mt-2 text-xs font-mono tabular-nums text-[var(--text-muted)]">
                  <span className="inline-flex items-center gap-1 text-[var(--text-primary)]">
                    <Users className="w-3.5 h-3.5" />
                    {stats.memberCount} member{stats.memberCount === 1 ? '' : 's'}
                  </span>
                  <span>·</span>
                  <span>Combined Elo: {stats.combinedElo.toLocaleString()}</span>
                </div>
              </div>
            </div>

            {isMember ? (
              <button
                type="button"
                onClick={onLeaveClub}
                className="self-start sm:self-center px-4 py-2 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-xs font-semibold text-rose-400 hover:border-rose-500/50 inline-flex items-center gap-1.5 shrink-0"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Leave Club</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onJoinClub(selectedClub.id)}
                style={{
                  backgroundColor: 'var(--accent)',
                  color: 'var(--accent-text)',
                }}
                className="self-start sm:self-center px-4 py-2 rounded-lg text-xs font-semibold hover:opacity-90 shrink-0"
              >
                Join [{selectedClub.tag}]
              </button>
            )}
          </div>

          {/* 3 Clean Hub Tabs: Chat & Announcements, Members, About */}
          <div
            role="tablist"
            aria-label="Club Hub Sections"
            className="flex flex-wrap items-center gap-2 pt-3 border-t border-[var(--border-subtle)]"
          >
            {(
              [
                {
                  id: 'chat_announcements',
                  label: `Chat & Announcements (${chatMessages.length + announcements.length})`,
                  icon: MessageSquare,
                },
                {
                  id: 'members',
                  label: `Members (${clubRoster.length})`,
                  icon: Users,
                },
                {
                  id: 'about',
                  label: 'About',
                  icon: Info,
                },
              ] as const
            ).map((t) => {
              const Icon = t.icon;
              const active = hubTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setHubTab(t.id)}
                  style={
                    active
                      ? { backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }
                      : undefined
                  }
                  className={`px-3.5 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
                    active
                      ? ''
                      : 'bg-[var(--bg-sidebar)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Moderation Lock Banner */}
        {banned && moderation.banUntilMs && (
          <div className="p-3.5 rounded-xl bg-rose-950/45 border border-rose-700/60 text-xs text-rose-200 flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-rose-400" />
              <span>
                Chat &amp; announcements are muted during your active moderation ban.
              </span>
            </span>
            <span className="font-mono font-bold">
              {formatRemainingBan(moderation.banUntilMs, nowMs)}
            </span>
          </div>
        )}

        {/* Tab 1: Chat & Announcements */}
        {hubTab === 'chat_announcements' && (
          <div className="grid grid-cols-1 lg:grid-cols-[1.2fr_1fr] gap-5 items-start">
            {/* Live Club Chat */}
            <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display font-semibold text-lg text-[var(--text-primary)]">
                  Club Chat
                </h2>
                <span className="text-[11px] text-[var(--text-muted)]">
                  Moderated
                </span>
              </div>

              {isMember ? (
                <form onSubmit={handlePostChat} className="flex items-center gap-2">
                  <input
                    type="text"
                    maxLength={240}
                    disabled={banned}
                    value={chatText}
                    onChange={(e) => setChatText(e.target.value)}
                    placeholder={
                      banned
                        ? 'Posting disabled during moderation ban...'
                        : `Message [${selectedClub.tag}] members...`
                    }
                    className="flex-1 px-3.5 py-2.5 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)] disabled:opacity-50"
                  />
                  <button
                    type="submit"
                    disabled={banned || !chatText.trim()}
                    style={{
                      backgroundColor: 'var(--accent)',
                      color: 'var(--accent-text)',
                    }}
                    className="px-4 py-2.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-90 disabled:opacity-45"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Send</span>
                  </button>
                </form>
              ) : (
                <div className="p-3 rounded-lg bg-[var(--bg-sidebar)] border border-[var(--border-subtle)] text-xs text-[var(--text-secondary)] flex items-center justify-between gap-3">
                  <span>Join [{selectedClub.tag}] to post messages in Club Chat.</span>
                  <button
                    type="button"
                    onClick={() => onJoinClub(selectedClub.id)}
                    style={{
                      backgroundColor: 'var(--accent)',
                      color: 'var(--accent-text)',
                    }}
                    className="px-3 py-1.5 rounded-md text-xs font-semibold shrink-0"
                  >
                    Join Club
                  </button>
                </div>
              )}

              <div className="space-y-3" data-testid="club-chat-feed">
                {chatMessages.length === 0 ? (
                  <div className="py-6 text-center text-xs text-[var(--text-muted)]">
                    No messages yet. Say hello to [{selectedClub.tag}]!
                  </div>
                ) : (
                  chatMessages.map((msg) => (
                    <div
                      key={msg.id}
                      className="p-3.5 rounded-xl bg-[var(--bg-sidebar)] border border-[var(--border-subtle)] flex items-start justify-between gap-3"
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <Avatar
                          src={msg.authorAvatar}
                          alt={msg.authorName}
                          sizeClass="w-8 h-8"
                        />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5 text-xs">
                            <CountryFlag
                              code={msg.authorCountryCode || 'US'}
                              size="sm"
                            />
                            <PlayerTag tagId={msg.authorTag} />
                            <span
                              className="font-semibold text-[var(--text-primary)]"
                              style={getUsernameStyle(
                                msg.authorUsernameColor,
                                msg.authorUsernameFont
                              )}
                            >
                              {msg.authorName}
                            </span>
                            <span className="font-mono text-[11px] text-[var(--text-muted)]">
                              {msg.authorUnrated ? 'Unrated' : `${msg.authorElo} Elo`}
                            </span>
                            <span className="text-[11px] text-[var(--text-muted)]">
                              · {msg.createdAt}
                            </span>
                          </div>
                          <p className="text-xs text-[var(--text-secondary)] mt-1 leading-relaxed">
                            {msg.text}
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => onLikeClubChat(selectedClub.id, msg.id)}
                        className={`inline-flex items-center gap-1 text-xs font-mono shrink-0 px-2 py-1 rounded ${
                          msg.likedByUser
                            ? 'text-rose-400 bg-rose-500/10'
                            : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        <Heart
                          className={`w-3.5 h-3.5 ${msg.likedByUser ? 'fill-rose-400' : ''}`}
                        />
                        <span>{msg.likes}</span>
                      </button>
                    </div>
                  ))
                )}
              </div>
            </section>

            {/* Announcements Column */}
            <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Megaphone className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                  <h2 className="font-display font-semibold text-lg text-[var(--text-primary)]">
                    Announcements
                  </h2>
                </div>
                {isMember && !banned && (
                  <button
                    type="button"
                    onClick={() => setShowAnnForm((v) => !v)}
                    className="px-2.5 py-1 rounded-md bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[11px] font-semibold text-[var(--text-primary)]"
                  >
                    {showAnnForm ? 'Close' : '+ New'}
                  </button>
                )}
              </div>

              {showAnnForm && isMember && !banned && (
                <form
                  onSubmit={handlePostAnnouncement}
                  className="p-3.5 rounded-xl bg-[var(--bg-sidebar)] border border-[var(--border-subtle)] space-y-2.5"
                >
                  <input
                    type="text"
                    maxLength={70}
                    value={annTitle}
                    onChange={(e) => setAnnTitle(e.target.value)}
                    placeholder="Headline..."
                    className="w-full px-3 py-2 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                  />
                  <textarea
                    rows={2}
                    maxLength={280}
                    value={annBody}
                    onChange={(e) => setAnnBody(e.target.value)}
                    placeholder="Share training notes or opener drills..."
                    className="w-full px-3 py-2 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)] resize-none"
                  />
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={!annTitle.trim() || !annBody.trim()}
                      style={{
                        backgroundColor: 'var(--accent)',
                        color: 'var(--accent-text)',
                      }}
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold disabled:opacity-45"
                    >
                      Publish
                    </button>
                  </div>
                </form>
              )}

              <div className="space-y-3" data-testid="club-announcements-list">
                {announcements.length === 0 ? (
                  <div className="py-6 text-center text-xs text-[var(--text-muted)]">
                    No club announcements posted yet.
                  </div>
                ) : (
                  announcements.map((ann) => (
                    <article
                      key={ann.id}
                      className="p-3.5 rounded-xl bg-[var(--bg-sidebar)] border border-[var(--border-subtle)] space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-display font-bold text-sm text-[var(--text-primary)]">
                          {ann.title}
                        </h3>
                        <span className="text-[11px] text-[var(--text-muted)]">
                          {ann.createdAt}
                        </span>
                      </div>
                      <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                        {ann.body}
                      </p>
                      <div className="flex items-center gap-1.5 pt-1 text-[11px] text-[var(--text-muted)]">
                        <span>Posted by</span>
                        <PlayerTag tagId={ann.authorTag} />
                        <span className="font-semibold text-[var(--text-primary)]">
                          {ann.authorName}
                        </span>
                      </div>
                    </article>
                  ))
                )}
              </div>
            </section>
          </div>
        )}

        {/* Tab 2: Members */}
        {hubTab === 'members' && (
          <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display font-semibold text-lg text-[var(--text-primary)]">
                Club Members
              </h2>
              <span className="text-xs text-[var(--text-secondary)]">
                Sorted by Ranked Elo
              </span>
            </div>

            {clubRoster.length === 0 ? (
              <div className="py-6 text-center text-xs text-[var(--text-muted)]">
                No members yet—join this club to claim the #1 roster spot!
              </div>
            ) : (
              <div className="divide-y divide-[var(--border-subtle)]" data-testid="club-roster-list">
                {clubRoster.map((member, idx) => (
                  <button
                    key={member.id}
                    type="button"
                    onClick={() => onSelectPlayer?.(member)}
                    className="w-full py-3 px-2 flex items-center justify-between gap-3 text-left hover:bg-[var(--bg-elevated)]/60 rounded-lg transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="font-mono text-xs text-[var(--text-muted)] w-5 text-center">
                        {idx + 1}
                      </span>
                      <Avatar
                        src={member.avatar}
                        alt={member.username}
                        sizeClass="w-8 h-8"
                      />
                      <CountryFlag
                        code={member.countryCode || resolveCountryCode(member.countryName, member.countryFlag)}
                        name={member.countryName}
                        size="sm"
                      />
                      <PlayerTag tagId={member.equippedTag} />
                      <span
                        className="text-sm font-semibold text-[var(--text-primary)] truncate"
                        style={getUsernameStyle(
                          member.usernameColor,
                          member.usernameFont
                        )}
                      >
                        {member.username}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 font-mono text-xs">
                      <RankEmblem
                        elo={member.elo}
                        isUnrated={member.isUnrated}
                        size="sm"
                      />
                      <span className="font-bold text-[var(--text-primary)]">
                        {member.isUnrated ? 'Unrated' : member.elo}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </section>
        )}

        {/* Tab 3: About */}
        {hubTab === 'about' && (
          <section
            data-testid="club-about-panel"
            className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl p-5 space-y-4"
          >
            <h2 className="font-display font-semibold text-lg text-[var(--text-primary)]">
              About [{selectedClub.tag}] {selectedClub.name}
            </h2>
            <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
              {selectedClub.description}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
              <div className="p-3.5 rounded-lg bg-[var(--bg-sidebar)] border border-[var(--border-subtle)]">
                <div className="text-xs text-[var(--text-secondary)]">Active Members</div>
                <div className="font-mono tabular-nums font-bold text-xl text-[var(--text-primary)] mt-0.5">
                  {stats.memberCount}
                </div>
              </div>
              <div className="p-3.5 rounded-lg bg-[var(--bg-sidebar)] border border-[var(--border-subtle)]">
                <div className="text-xs text-[var(--text-secondary)]">Combined Elo</div>
                <div className="font-mono tabular-nums font-bold text-xl text-[var(--text-primary)] mt-0.5">
                  {stats.combinedElo.toLocaleString()}
                </div>
              </div>
              <div className="p-3.5 rounded-lg bg-[var(--bg-sidebar)] border border-[var(--border-subtle)]">
                <div className="text-xs text-[var(--text-secondary)]">Average Elo</div>
                <div className="font-mono tabular-nums font-bold text-xl text-[var(--accent)] mt-0.5">
                  {stats.memberCount > 0
                    ? Math.round(stats.combinedElo / stats.memberCount)
                    : 0}
                </div>
              </div>
            </div>
          </section>
        )}
      </div>
    );
  }

  // Main Clubs Directory
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-5 pb-24 md:pb-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[var(--border-subtle)]">
        <div>
          <h1 className="font-display font-bold text-2xl text-[var(--text-primary)] tracking-tight">
            Clubs &amp; Clans
          </h1>
          <p className="text-xs text-[var(--text-secondary)] mt-0.5">
            Create or join a player club to share announcements, live chat, and combined Elo rankings
          </p>
        </div>

        <button
          type="button"
          data-testid="create-club-cta"
          onClick={() => setShowCreateForm((v) => !v)}
          style={
            !showCreateForm
              ? { backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }
              : undefined
          }
          className={`px-3.5 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap ${
            showCreateForm
              ? 'bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)]'
              : 'hover:opacity-90'
          }`}
        >
          {showCreateForm ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
          <span>{showCreateForm ? 'Cancel' : 'Create a Club'}</span>
        </button>
      </div>

      {/* Active Club Banner */}
      {userClub && (() => {
        const activeStats = clubStatsMap.get(userClub.id) || {
          memberCount: 1,
          combinedElo: isUnrated ? 1000 : profile.elo,
        };
        return (
          <section
            data-testid="active-club-card"
            className="bg-[var(--bg-surface)] border border-[var(--accent)] rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <button
              type="button"
              onClick={() => setSelectedClubId(userClub.id)}
              className="flex items-center gap-3.5 text-left group min-w-0"
            >
              <ClubEmblemIcon
                emblemId={userClub.emblemId}
                colorHex={userClub.colorHex}
                sizeClass="w-12 h-12"
              />
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h2 className="font-display font-bold text-lg text-[var(--text-primary)] group-hover:underline truncate">
                    {userClub.name}
                  </h2>
                  <ClubTagBadge tag={userClub.tag} />
                </div>
                <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                  {userClub.description}
                </p>
                <div className="text-[11px] font-mono tabular-nums text-[var(--text-muted)] mt-1">
                  {activeStats.memberCount} member{activeStats.memberCount === 1 ? '' : 's'} · Combined Elo{' '}
                  {activeStats.combinedElo.toLocaleString()}
                </div>
              </div>
            </button>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setSelectedClubId(userClub.id)}
                style={{
                  backgroundColor: 'var(--accent)',
                  color: 'var(--accent-text)',
                }}
                className="px-3.5 py-2 rounded-lg text-xs font-semibold hover:opacity-90 whitespace-nowrap"
              >
                Open Club Hub
              </button>
              <button
                type="button"
                onClick={onLeaveClub}
                className="px-3.5 py-2 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-xs font-semibold text-rose-400 hover:border-rose-500/50 inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Leave</span>
              </button>
            </div>
          </section>
        );
      })()}

      {/* Create Custom Clan Form */}
      {showCreateForm && (
        <form
          onSubmit={handleSubmitCreate}
          data-testid="create-club-form"
          className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl p-5 space-y-4"
        >
          <div className="flex items-center gap-2">
            <Shield className="w-4 h-4" style={{ color: 'var(--accent)' }} />
            <h2 className="font-display font-semibold text-lg text-[var(--text-primary)]">
              Found a New Club
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="club-name-input"
                className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5"
              >
                Club Name
              </label>
              <input
                id="club-name-input"
                type="text"
                maxLength={28}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Endgame Architects"
                className="w-full px-3 py-2 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
              />
            </div>

            <div>
              <label
                htmlFor="club-tag-input"
                className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5"
              >
                Club Tag (2–4 characters)
              </label>
              <input
                id="club-tag-input"
                type="text"
                maxLength={4}
                value={tag}
                onChange={(e) => setTag(e.target.value.toUpperCase())}
                placeholder="e.g. ARCH"
                className="w-full px-3 py-2 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] font-mono font-bold uppercase text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="club-desc-input"
              className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5"
            >
              Club Manifesto
            </label>
            <input
              id="club-desc-input"
              type="text"
              maxLength={120}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe your clan's focus (e.g. 7-letter Ranked, Puzzles, Blitz)"
              className="w-full px-3 py-2 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <div className="text-xs font-medium text-[var(--text-secondary)] mb-2">
                Select Emblem
              </div>
              <div className="flex flex-wrap gap-2">
                {EMBLEM_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setEmblemId(opt.id)}
                    aria-label={opt.label}
                    className={`p-1 rounded-lg border-2 transition-colors ${
                      emblemId === opt.id
                        ? 'border-[var(--accent)]'
                        : 'border-transparent hover:border-[var(--border-subtle)]'
                    }`}
                  >
                    <ClubEmblemIcon
                      emblemId={opt.id}
                      colorHex={colorHex}
                      sizeClass="w-8 h-8"
                    />
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="text-xs font-medium text-[var(--text-secondary)] mb-2">
                Crest Color
              </div>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {CLUB_COLORS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setColorHex(hex)}
                    aria-label={`Club color ${hex}`}
                    style={{ backgroundColor: hex }}
                    className={`w-7 h-7 rounded-full border-2 transition-transform ${
                      colorHex === hex
                        ? 'border-white scale-110'
                        : 'border-transparent opacity-80 hover:opacity-100'
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>

          {formError && (
            <div className="text-xs text-rose-400 font-medium" role="alert">
              {formError}
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              style={{
                backgroundColor: 'var(--accent)',
                color: 'var(--accent-text)',
              }}
              className="px-4 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-90"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Create &amp; Join Club</span>
            </button>
          </div>
        </form>
      )}

      {/* Search Bar when clubs exist */}
      {clubs.length > 0 && (
        <div className="relative max-w-sm">
          <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
          <label htmlFor="clubs-search" className="sr-only">
            Search clubs
          </label>
          <input
            id="clubs-search"
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search clubs by name or [TAG]..."
            className="w-full pl-8 pr-3 py-2 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)]"
          />
        </div>
      )}

      {/* Clubs Directory OR Clean Empty State */}
      {filteredClubs.length === 0 ? (
        <div
          data-testid="clubs-empty-state"
          className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl p-8 text-center space-y-3"
        >
          <Shield className="w-8 h-8 mx-auto text-[var(--text-muted)]" />
          <div className="font-display font-semibold text-base text-[var(--text-primary)]">
            {clubs.length === 0 ? 'No clubs founded yet' : 'No clubs match your search'}
          </div>
          <p className="text-xs text-[var(--text-secondary)] max-w-md mx-auto">
            {clubs.length === 0
              ? 'Start the first Werdull club to recruit teammates, share strategy notes, and climb the club Elo table together.'
              : 'Clear your search query or found a new club with its own emblem and tag.'}
          </p>
          {!showCreateForm && clubs.length === 0 && (
            <button
              type="button"
              onClick={() => setShowCreateForm(true)}
              style={{
                backgroundColor: 'var(--accent)',
                color: 'var(--accent-text)',
              }}
              className="px-4 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-90"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create a Club</span>
            </button>
          )}
        </div>
      ) : (
        <div
          data-testid="clubs-grid"
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4"
        >
          {filteredClubs.map((club) => {
            const isMember = userClub?.id === club.id;
            const stats = clubStatsMap.get(club.id) || {
              memberCount: 0,
              combinedElo: 0,
            };

            return (
              <div
                key={club.id}
                data-testid={`club-card-${club.tag}`}
                className={`bg-[var(--bg-surface)] border rounded-xl p-5 flex flex-col justify-between gap-4 ${
                  isMember ? 'border-[var(--accent)]' : 'border-[var(--border-subtle)]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setSelectedClubId(club.id)}
                  className="space-y-3 text-left group"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <ClubEmblemIcon
                        emblemId={club.emblemId}
                        colorHex={club.colorHex}
                        sizeClass="w-11 h-11"
                      />
                      <div className="min-w-0">
                        <h3 className="font-display font-bold text-base text-[var(--text-primary)] group-hover:underline truncate">
                          {club.name}
                        </h3>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <ClubTagBadge tag={club.tag} />
                          {club.isUserCreated && (
                            <span className="text-[11px] text-[var(--text-muted)]">
                              · Player Club
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                    {club.description}
                  </p>
                </button>

                <div className="space-y-3 pt-3 border-t border-[var(--border-subtle)]">
                  <div className="flex items-center justify-between text-xs font-mono tabular-nums text-[var(--text-secondary)]">
                    <span className="inline-flex items-center gap-1">
                      <Users className="w-3.5 h-3.5" />
                      {stats.memberCount} member{stats.memberCount === 1 ? '' : 's'}
                    </span>
                    <span>{stats.combinedElo.toLocaleString()} Elo</span>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedClubId(club.id)}
                      className="py-2 px-3 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-primary)] hover:opacity-90"
                    >
                      Open Hub
                    </button>
                    {isMember ? (
                      <button
                        type="button"
                        onClick={onLeaveClub}
                        className="py-2 px-3 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-xs font-semibold text-rose-400 hover:border-rose-500/50"
                      >
                        Leave
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onJoinClub(club.id)}
                        style={{
                          backgroundColor: 'var(--accent)',
                          color: 'var(--accent-text)',
                        }}
                        className="py-2 px-3 rounded-lg text-xs font-semibold hover:opacity-90"
                      >
                        Join [{club.tag}]
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
