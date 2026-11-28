import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Hash,
  MessageSquare,
  Plus,
  Search,
  Send,
  ShieldAlert,
  UserMinus,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  ChatMessage,
  ChatRoom,
  Club,
  FriendRecord,
  ModerationState,
  PlayerModalTarget,
  PlayerProfile,
} from '../types/game';
import { StoredAccountData } from '../utils/auth';
import { resolveCountryCode } from '../utils/countryFlags';
import { formatRemainingBan, isUserBanned } from '../utils/moderation';
import {
  findMatchingProfiles,
  getChatRoomDisplayName,
  getFriendCode,
} from '../utils/social';
import { getUsernameStyle } from '../utils/usernameFonts';
import { getLeagueTier } from '../utils/wordleEngine';
import { Avatar } from './Avatar';
import { CountryFlag } from './CountryFlag';
import { ClubTagBadge, PlayerTag } from './PlayerTag';
import { RankEmblem } from './RankEmblem';

interface SocialHubProps {
  currentUserId: string;
  profile: PlayerProfile;
  accounts: StoredAccountData[];
  clubs: Club[];
  friends: FriendRecord[];
  onlineUserIds: Set<string>;
  chatRooms: ChatRoom[];
  activeRoomId: string | null;
  roomMessages: ChatMessage[];
  loadingMessages: boolean;
  moderation: ModerationState;
  nowMs: number;
  socialError: string | null;
  onClearSocialError: () => void;
  onSelectRoom: (roomId: string) => void;
  onAddFriendByAccount: (
    target: StoredAccountData
  ) => Promise<{ ok: boolean; error?: string }>;
  onRemoveFriend: (friendId: string) => Promise<void>;
  onStartDirectMessage: (
    friend: FriendRecord
  ) => Promise<{ ok: boolean; error?: string }>;
  onCreateGroupChat: (payload: {
    name: string;
    memberIds: string[];
  }) => Promise<{ ok: boolean; error?: string }>;
  onSendMessage: (
    roomId: string,
    content: string
  ) => Promise<{ ok: boolean; error?: string }>;
  onSelectPlayer: (target: PlayerModalTarget) => void;
}

export function SocialHub({
  currentUserId,
  profile,
  accounts,
  clubs,
  friends,
  onlineUserIds,
  chatRooms,
  activeRoomId,
  roomMessages,
  loadingMessages,
  moderation,
  nowMs,
  socialError,
  onClearSocialError,
  onSelectRoom,
  onAddFriendByAccount,
  onRemoveFriend,
  onStartDirectMessage,
  onCreateGroupChat,
  onSendMessage,
  onSelectPlayer,
}: SocialHubProps) {
  const [leftSection, setLeftSection] = useState<'chats' | 'friends'>('chats');
  const [friendSearch, setFriendSearch] = useState('');
  const [copiedFriendCode, setCopiedFriendCode] = useState(false);
  const [friendActionFeedback, setFriendActionFeedback] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);
  const [busyFriendId, setBusyFriendId] = useState<string | null>(null);

  // New Group Chat drawer state
  const [showNewGroup, setShowNewGroup] = useState(false);
  const [groupName, setGroupName] = useState('');
  const [selectedGroupMemberIds, setSelectedGroupMemberIds] = useState<string[]>(
    []
  );
  const [groupFeedback, setGroupFeedback] = useState<string | null>(null);
  const [creatingGroup, setCreatingGroup] = useState(false);

  // New DM quick picker
  const [showNewDmPicker, setShowNewDmPicker] = useState(false);

  // Active message composer
  const [messageInput, setMessageInput] = useState('');
  const [sendingMessage, setSendingMessage] = useState(false);
  const [messageError, setMessageError] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const banned = isUserBanned(moderation, nowMs);
  const myFriendCode = useMemo(() => getFriendCode(currentUserId), [currentUserId]);

  const clubTagMap = useMemo(
    () => new Map(clubs.map((c) => [c.id, c.tag])),
    [clubs]
  );

  const profilesById = useMemo(() => {
    const map = new Map<string, StoredAccountData>();
    for (const acc of accounts) {
      map.set(acc.id, acc);
    }
    return map;
  }, [accounts]);

  const friendIdsSet = useMemo(
    () => new Set(friends.map((f) => f.id)),
    [friends]
  );

  const searchResults = useMemo(() => {
    if (!friendSearch.trim()) return [];
    return findMatchingProfiles(friendSearch, accounts, currentUserId).slice(
      0,
      10
    );
  }, [accounts, currentUserId, friendSearch]);

  const activeRoom = useMemo(
    () => chatRooms.find((r) => r.id === activeRoomId) || null,
    [activeRoomId, chatRooms]
  );

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [roomMessages.length, activeRoomId]);

  const handleCopyFriendCode = () => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(myFriendCode).catch(() => {});
    }
    setCopiedFriendCode(true);
    window.setTimeout(() => setCopiedFriendCode(false), 1800);
  };

  const handleAddAccount = async (target: StoredAccountData) => {
    setBusyFriendId(target.id);
    setFriendActionFeedback(null);
    try {
      const res = await onAddFriendByAccount(target);
      if (res.ok) {
        setFriendActionFeedback({
          type: 'ok',
          text: `${target.username} added to your Friends list.`,
        });
      } else {
        setFriendActionFeedback({
          type: 'err',
          text: res.error || 'Could not add friend.',
        });
      }
    } finally {
      setBusyFriendId(null);
    }
  };

  const handleStartDmClick = async (friend: FriendRecord) => {
    setFriendActionFeedback(null);
    const res = await onStartDirectMessage(friend);
    if (res.ok) {
      setShowNewDmPicker(false);
      setLeftSection('chats');
    } else if (res.error) {
      setFriendActionFeedback({ type: 'err', text: res.error });
    }
  };

  const handleCreateGroupSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (creatingGroup) return;
    const cleanName = groupName.trim();
    if (cleanName.length < 2) {
      setGroupFeedback('Enter a group name (2–40 characters).');
      return;
    }
    if (selectedGroupMemberIds.length === 0) {
      setGroupFeedback('Select at least 1 friend to add to the group.');
      return;
    }

    setCreatingGroup(true);
    setGroupFeedback(null);
    try {
      const res = await onCreateGroupChat({
        name: cleanName.slice(0, 40),
        memberIds: selectedGroupMemberIds,
      });
      if (!res.ok) {
        setGroupFeedback(res.error || 'Unable to create group chat.');
        return;
      }
      setGroupName('');
      setSelectedGroupMemberIds([]);
      setShowNewGroup(false);
      setLeftSection('chats');
    } finally {
      setCreatingGroup(false);
    }
  };

  const handleSendSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeRoom || sendingMessage) return;
    const clean = messageInput.trim();
    if (!clean) return;
    setSendingMessage(true);
    setMessageError(null);
    try {
      const res = await onSendMessage(activeRoom.id, clean);
      if (!res.ok) {
        setMessageError(res.error || 'Unable to send message.');
        return;
      }
      setMessageInput('');
    } finally {
      setSendingMessage(false);
    }
  };

  const toModalTarget = (acc: StoredAccountData): PlayerModalTarget => {
    const p = acc.profile;
    const winRate =
      p.gamesPlayed > 0 ? Math.round((p.gamesWon / p.gamesPlayed) * 100) : 0;
    return {
      id: acc.id,
      username: p.username,
      avatar: p.avatar,
      countryCode: p.countryCode,
      countryFlag: p.countryFlag,
      countryName: p.countryName,
      elo: p.elo,
      isUnrated: p.placementMatchesPlayed < 3,
      equippedTag: p.equippedTag,
      clubTag: p.clubId ? clubTagMap.get(p.clubId) || null : null,
      usernameColor: p.usernameColor,
      usernameFont: p.usernameFont,
      winRate,
      winStreak: p.currentStreak,
      gamesPlayed: p.gamesPlayed,
      isCurrentUser: acc.id === currentUserId,
    };
  };

  const activeDmOtherProfile = useMemo(() => {
    if (!activeRoom || activeRoom.isGroup) return null;
    const otherId = activeRoom.memberIds.find((id) => id !== currentUserId);
    if (!otherId) return null;
    return profilesById.get(otherId) || null;
  }, [activeRoom, currentUserId, profilesById]);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 pb-24 md:pb-8 space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[var(--border-subtle)]">
        <div>
          <h1 className="font-display font-bold text-2xl text-[var(--text-primary)] tracking-tight">
            Friends &amp; Messages
          </h1>
          <p className="text-xs text-[var(--text-secondary)] mt-0.5">
            Add players by username or Friend Code, message 1-on-1, or launch a group chat
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs">
            <span className="text-[var(--text-secondary)]">Your Friend Code</span>
            <span
              data-testid="my-friend-code"
              className="font-mono font-bold text-[var(--text-primary)] tracking-wider"
            >
              {myFriendCode}
            </span>
            <button
              type="button"
              onClick={handleCopyFriendCode}
              aria-label="Copy Friend Code"
              className="p-1 rounded hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              {copiedFriendCode ? (
                <Check className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
        </div>
      </div>

      {socialError && (
        <div
          role="alert"
          className="px-4 py-2.5 rounded-lg bg-rose-950/40 border border-rose-700/50 text-xs text-rose-200 flex items-center justify-between gap-3"
        >
          <span>{socialError}</span>
          <button
            type="button"
            onClick={onClearSocialError}
            className="text-rose-300 hover:text-rose-100"
            aria-label="Dismiss error"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Main 2-Pane Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-[340px_1fr] gap-6 items-start">
        {/* Left Pane: Chats & Friends Directory */}
        <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl p-4 space-y-4">
          <div
            role="tablist"
            aria-label="Social Directory"
            className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={leftSection === 'chats'}
              data-testid="social-tab-chats"
              onClick={() => setLeftSection('chats')}
              style={
                leftSection === 'chats'
                  ? { backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }
                  : undefined
              }
              className={`py-1.5 px-3 rounded-md text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                leftSection === 'chats'
                  ? ''
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>Chats ({chatRooms.length})</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={leftSection === 'friends'}
              data-testid="social-tab-friends"
              onClick={() => setLeftSection('friends')}
              style={
                leftSection === 'friends'
                  ? { backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }
                  : undefined
              }
              className={`py-1.5 px-3 rounded-md text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                leftSection === 'friends'
                  ? ''
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Friends ({friends.length})</span>
            </button>
          </div>

          {leftSection === 'chats' ? (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  data-testid="new-dm-btn"
                  onClick={() => {
                    setShowNewDmPicker((v) => !v);
                    setShowNewGroup(false);
                  }}
                  className="py-2 px-3 rounded-lg bg-[var(--bg-sidebar)] hover:bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-primary)] inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                >
                  <MessageSquare className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                  <span>New DM</span>
                </button>
                <button
                  type="button"
                  data-testid="new-group-chat-btn"
                  onClick={() => {
                    setShowNewGroup((v) => !v);
                    setShowNewDmPicker(false);
                  }}
                  className="py-2 px-3 rounded-lg bg-[var(--bg-sidebar)] hover:bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-primary)] inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                  <span>Group Chat</span>
                </button>
              </div>

              {/* Quick 1-on-1 DM Picker */}
              {showNewDmPicker && (
                <div
                  data-testid="new-dm-picker"
                  className="p-3 rounded-xl bg-[var(--bg-sidebar)] border border-[var(--border-subtle)] space-y-2"
                >
                  <div className="flex items-center justify-between text-xs font-semibold text-[var(--text-primary)]">
                    <span>Message a Friend</span>
                    <button
                      type="button"
                      onClick={() => setShowNewDmPicker(false)}
                      aria-label="Close DM picker"
                      className="text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  {friends.length === 0 ? (
                    <div className="text-xs text-[var(--text-secondary)] space-y-2 py-1">
                      <p>Add a friend first to start a 1-on-1 chat.</p>
                      <button
                        type="button"
                        onClick={() => {
                          setShowNewDmPicker(false);
                          setLeftSection('friends');
                        }}
                        style={{ color: 'var(--accent)' }}
                        className="font-semibold hover:underline"
                      >
                        Find &amp; Add Friends →
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-1.5 max-h-48 overflow-y-auto">
                      {friends.map((friend) => (
                        <button
                          key={friend.id}
                          type="button"
                          onClick={() => void handleStartDmClick(friend)}
                          className="w-full p-2 rounded-lg bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] border border-[var(--border-subtle)] flex items-center justify-between gap-2 text-left"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <Avatar
                              src={friend.avatar}
                              alt={friend.username}
                              sizeClass="w-6 h-6"
                            />
                            <span
                              style={getUsernameStyle(
                                friend.usernameColor,
                                friend.usernameFont
                              )}
                              className="text-xs font-semibold text-[var(--text-primary)] truncate"
                            >
                              {friend.username}
                            </span>
                          </div>
                          <span className="font-mono text-[11px] text-[var(--text-muted)] shrink-0">
                            {friend.elo}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Create Group Chat Drawer */}
              {showNewGroup && (
                <form
                  onSubmit={handleCreateGroupSubmit}
                  data-testid="create-group-form"
                  className="p-3 rounded-xl bg-[var(--bg-sidebar)] border border-[var(--border-subtle)] space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[var(--text-primary)]">
                      Create Named Group Chat
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowNewGroup(false)}
                      aria-label="Close group creator"
                      className="text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div>
                    <label htmlFor="group-chat-name" className="sr-only">
                      Group Name
                    </label>
                    <input
                      id="group-chat-name"
                      data-testid="group-chat-name-input"
                      type="text"
                      maxLength={40}
                      value={groupName}
                      onChange={(e) => {
                        setGroupName(e.target.value);
                        if (groupFeedback) setGroupFeedback(null);
                      }}
                      placeholder="Group name (e.g. Endgame Squad)"
                      className="w-full px-3 py-2 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <div className="text-[11px] font-medium text-[var(--text-secondary)]">
                      Select Friends ({selectedGroupMemberIds.length} selected)
                    </div>
                    {friends.length === 0 ? (
                      <div className="text-[11px] text-[var(--text-muted)] py-1">
                        Add friends first in the Friends tab to invite them.
                      </div>
                    ) : (
                      <div className="space-y-1 max-h-40 overflow-y-auto">
                        {friends.map((f) => {
                          const checked = selectedGroupMemberIds.includes(f.id);
                          return (
                            <label
                              key={f.id}
                              className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] cursor-pointer text-xs"
                            >
                              <span className="flex items-center gap-2 min-w-0">
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() =>
                                    setSelectedGroupMemberIds((prev) =>
                                      prev.includes(f.id)
                                        ? prev.filter((id) => id !== f.id)
                                        : [...prev, f.id]
                                    )
                                  }
                                  className="rounded border-[var(--border-subtle)]"
                                />
                                <span
                                  style={getUsernameStyle(
                                    f.usernameColor,
                                    f.usernameFont
                                  )}
                                  className="font-semibold text-[var(--text-primary)] truncate"
                                >
                                  {f.username}
                                </span>
                              </span>
                              <span className="font-mono text-[10px] text-[var(--text-muted)]">
                                {f.elo}
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {groupFeedback && (
                    <div className="text-[11px] text-rose-400">{groupFeedback}</div>
                  )}

                  <button
                    type="submit"
                    data-testid="create-group-submit-btn"
                    disabled={creatingGroup || friends.length === 0}
                    style={{
                      backgroundColor: 'var(--accent)',
                      color: 'var(--accent-text)',
                    }}
                    className="w-full py-2 px-3 rounded-lg text-xs font-semibold hover:opacity-90 disabled:opacity-45"
                  >
                    {creatingGroup ? 'Creating...' : 'Create Group Chat'}
                  </button>
                </form>
              )}

              {/* Room List */}
              <div data-testid="chat-room-list" className="space-y-1.5">
                {chatRooms.length === 0 ? (
                  <div className="py-8 px-3 rounded-lg bg-[var(--bg-sidebar)] border border-[var(--border-subtle)] text-center text-xs text-[var(--text-secondary)]">
                    No conversations yet. Start a 1-on-1 DM or create a Group Chat with your friends.
                  </div>
                ) : (
                  chatRooms.map((room) => {
                    const active = room.id === activeRoomId;
                    const otherId = !room.isGroup
                      ? room.memberIds.find((id) => id !== currentUserId)
                      : null;
                    const otherProfile = otherId
                      ? profilesById.get(otherId)
                      : undefined;
                    const isOnline = otherId ? onlineUserIds.has(otherId) : false;
                    const displayName = getChatRoomDisplayName(
                      room,
                      currentUserId,
                      profilesById
                    );

                    return (
                      <button
                        key={room.id}
                        type="button"
                        data-testid={`chat-room-item-${room.id}`}
                        onClick={() => onSelectRoom(room.id)}
                        style={
                          active
                            ? { borderColor: 'var(--accent)' }
                            : undefined
                        }
                        className={`w-full p-2.5 rounded-xl border text-left flex items-center justify-between gap-2.5 transition-colors ${
                          active
                            ? 'bg-[var(--bg-elevated)]'
                            : 'bg-[var(--bg-sidebar)] border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)]/70'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          {room.isGroup ? (
                            <div
                              className="w-9 h-9 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] flex items-center justify-center shrink-0"
                              style={{ color: 'var(--accent)' }}
                            >
                              <Hash className="w-4 h-4" />
                            </div>
                          ) : (
                            <Avatar
                              src={otherProfile?.profile.avatar || ''}
                              alt={displayName}
                              sizeClass="w-9 h-9"
                            />
                          )}
                          <div className="min-w-0">
                            <div
                              style={
                                !room.isGroup && otherProfile
                                  ? getUsernameStyle(
                                      otherProfile.profile.usernameColor,
                                      otherProfile.profile.usernameFont
                                    )
                                  : undefined
                              }
                              className="text-xs font-semibold text-[var(--text-primary)] truncate"
                            >
                              {displayName}
                            </div>
                            <div className="text-[11px] text-[var(--text-secondary)] truncate">
                              {room.isGroup
                                ? `Group · ${room.memberIds.length} members`
                                : isOnline
                                ? 'Online · Direct Message'
                                : `${otherProfile?.profile.elo ?? 1200} Elo · DM`}
                            </div>
                          </div>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          ) : (
            /* Friends Directory & Add Friend Search */
            <div className="space-y-4">
              <div className="space-y-2">
                <label
                  htmlFor="friend-search-input"
                  className="block text-xs font-semibold text-[var(--text-primary)]"
                >
                  Find &amp; Add Friend
                </label>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="friend-search-input"
                    data-testid="friend-search-input"
                    type="text"
                    maxLength={24}
                    value={friendSearch}
                    onChange={(e) => {
                      setFriendSearch(e.target.value);
                      if (friendActionFeedback) setFriendActionFeedback(null);
                    }}
                    placeholder="Username (e.g. Pro Player!) or WRD-..."
                    className="w-full pl-8 pr-3 py-2 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)]"
                  />
                </div>
                <p className="text-[11px] text-[var(--text-muted)]">
                  Supports usernames up to 18 chars (with spaces &amp; ! ? .) or Friend Codes.
                </p>
              </div>

              {friendActionFeedback && (
                <div
                  className={`text-xs px-3 py-2 rounded-lg border ${
                    friendActionFeedback.type === 'ok'
                      ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                      : 'bg-rose-500/15 border-rose-500/40 text-rose-300'
                  }`}
                >
                  {friendActionFeedback.text}
                </div>
              )}

              {/* Search Results */}
              {friendSearch.trim() && (
                <div
                  data-testid="friend-search-results"
                  className="space-y-1.5 pt-1 border-t border-[var(--border-subtle)]"
                >
                  <div className="text-[11px] font-semibold text-[var(--text-secondary)]">
                    Matching Players ({searchResults.length})
                  </div>
                  {searchResults.length === 0 ? (
                    <div className="py-3 px-2 rounded-lg bg-[var(--bg-sidebar)] text-xs text-[var(--text-muted)] text-center">
                      No registered players found for &ldquo;{friendSearch.trim()}&rdquo;.
                    </div>
                  ) : (
                    searchResults.map((acc) => {
                      const alreadyFriend = friendIdsSet.has(acc.id);
                      const isOnline = onlineUserIds.has(acc.id);
                      return (
                        <div
                          key={acc.id}
                          className="p-2.5 rounded-xl bg-[var(--bg-sidebar)] border border-[var(--border-subtle)] flex items-center justify-between gap-2"
                        >
                          <button
                            type="button"
                            onClick={() => onSelectPlayer(toModalTarget(acc))}
                            className="flex items-center gap-2 min-w-0 text-left flex-1"
                          >
                            <Avatar
                              src={acc.profile.avatar}
                              alt={acc.username}
                              sizeClass="w-8 h-8"
                            />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1 min-w-0">
                                <CountryFlag
                                  code={resolveCountryCode(
                                    acc.profile.countryCode,
                                    acc.profile.countryFlag,
                                    acc.profile.countryName
                                  )}
                                  name={acc.profile.countryName}
                                  size="sm"
                                />
                                <span
                                  style={getUsernameStyle(
                                    acc.profile.usernameColor,
                                    acc.profile.usernameFont
                                  )}
                                  className="text-xs font-semibold text-[var(--text-primary)] truncate"
                                >
                                  {acc.username}
                                </span>
                              </div>
                              <div className="text-[10px] font-mono tabular-nums text-[var(--text-secondary)]">
                                {acc.profile.elo} Elo · {isOnline ? 'Online' : 'Offline'}
                              </div>
                            </div>
                          </button>

                          {alreadyFriend ? (
                            <span className="text-[11px] font-semibold text-emerald-400 shrink-0 px-2">
                              Friends
                            </span>
                          ) : (
                            <button
                              type="button"
                              disabled={busyFriendId === acc.id}
                              data-testid={`add-friend-btn-${acc.id}`}
                              onClick={() => void handleAddAccount(acc)}
                              style={{
                                backgroundColor: 'var(--accent)',
                                color: 'var(--accent-text)',
                              }}
                              className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 shrink-0 hover:opacity-90 disabled:opacity-50"
                            >
                              <UserPlus className="w-3 h-3" />
                              <span>Add</span>
                            </button>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              )}

              {/* Friends List */}
              <div
                data-testid="friends-list"
                className="space-y-2 pt-2 border-t border-[var(--border-subtle)]"
              >
                <div className="text-[11px] font-semibold text-[var(--text-secondary)]">
                  Your Friends ({friends.length})
                </div>

                {friends.length === 0 ? (
                  <div className="py-6 px-3 rounded-lg bg-[var(--bg-sidebar)] border border-[var(--border-subtle)] text-center text-xs text-[var(--text-secondary)]">
                    No friends added yet. Search a username or paste a Friend Code above.
                  </div>
                ) : (
                  <div className="space-y-2 max-h-[420px] overflow-y-auto pr-0.5">
                    {friends.map((friend) => {
                      const liveAcc = profilesById.get(friend.id);
                      const displayColor =
                        liveAcc?.profile.usernameColor || friend.usernameColor;
                      const displayFont =
                        liveAcc?.profile.usernameFont || friend.usernameFont;
                      const displayElo = liveAcc?.profile.elo ?? friend.elo;
                      const displayName = liveAcc?.username || friend.username;
                      const isOnline =
                        onlineUserIds.has(friend.id) || Boolean(friend.isOnline);
                      const league = getLeagueTier(displayElo);

                      return (
                        <div
                          key={friend.id}
                          className="p-2.5 rounded-xl bg-[var(--bg-sidebar)] border border-[var(--border-subtle)] space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                onSelectPlayer(
                                  liveAcc
                                    ? toModalTarget(liveAcc)
                                    : {
                                        id: friend.id,
                                        username: displayName,
                                        avatar: friend.avatar,
                                        countryCode: friend.countryCode,
                                        countryFlag: friend.countryFlag,
                                        countryName: friend.countryName,
                                        elo: displayElo,
                                        equippedTag: friend.equippedTag,
                                        clubTag: friend.clubTag,
                                        usernameColor: displayColor,
                                        usernameFont: displayFont,
                                        winRate: friend.winRate,
                                        winStreak: friend.winStreak,
                                        gamesPlayed: friend.gamesPlayed,
                                      }
                                )
                              }
                              className="flex items-center gap-2.5 min-w-0 text-left flex-1"
                            >
                              <Avatar
                                src={liveAcc?.profile.avatar || friend.avatar}
                                alt={displayName}
                                sizeClass="w-9 h-9"
                              />
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-1 min-w-0">
                                  <CountryFlag
                                    code={resolveCountryCode(
                                      liveAcc?.profile.countryCode || friend.countryCode,
                                      friend.countryFlag,
                                      friend.countryName
                                    )}
                                    name={friend.countryName}
                                    size="sm"
                                  />
                                  <RankEmblem elo={displayElo} size="sm" />
                                  <ClubTagBadge tag={friend.clubTag} />
                                  <PlayerTag tagId={friend.equippedTag} />
                                  <span
                                    style={getUsernameStyle(displayColor, displayFont)}
                                    className="text-xs font-semibold text-[var(--text-primary)] truncate"
                                  >
                                    {displayName}
                                  </span>
                                </div>
                                <div className="text-[11px] text-[var(--text-secondary)] font-mono tabular-nums mt-0.5">
                                  <span className={league.colorClass}>
                                    {displayElo} Elo
                                  </span>{' '}
                                  ·{' '}
                                  <span
                                    className={
                                      isOnline
                                        ? 'text-emerald-400 font-sans font-medium'
                                        : 'text-[var(--text-muted)] font-sans'
                                    }
                                  >
                                    {isOnline ? 'Online' : 'Offline'}
                                  </span>
                                </div>
                              </div>
                            </button>
                          </div>

                          <div className="flex items-center gap-1.5 pt-1 border-t border-[var(--border-subtle)]">
                            <button
                              type="button"
                              data-testid={`message-friend-${friend.id}`}
                              onClick={() => void handleStartDmClick(friend)}
                              className="flex-1 py-1.5 px-2.5 rounded-lg bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[11px] font-semibold text-[var(--text-primary)] inline-flex items-center justify-center gap-1.5"
                            >
                              <MessageSquare
                                className="w-3 h-3"
                                style={{ color: 'var(--accent)' }}
                              />
                              <span>Message</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => void onRemoveFriend(friend.id)}
                              aria-label={`Remove ${displayName}`}
                              className="py-1.5 px-2.5 rounded-lg bg-[var(--bg-surface)] hover:border-rose-500/50 border border-[var(--border-subtle)] text-[11px] font-medium text-[var(--text-secondary)] hover:text-rose-400 inline-flex items-center justify-center gap-1"
                            >
                              <UserMinus className="w-3 h-3" />
                              <span>Remove</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </section>

        {/* Right Pane: Active DM or Group Conversation */}
        <section
          data-testid="chat-conversation-panel"
          className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl flex flex-col min-h-[520px] max-h-[680px]"
        >
          {!activeRoom ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-3">
              <div
                className="w-12 h-12 rounded-xl bg-[var(--bg-sidebar)] border border-[var(--border-subtle)] flex items-center justify-center"
                style={{ color: 'var(--accent)' }}
              >
                <MessageSquare className="w-6 h-6" />
              </div>
              <div className="space-y-1 max-w-sm">
                <h2 className="font-display font-bold text-lg text-[var(--text-primary)]">
                  Direct &amp; Group Messaging
                </h2>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                  Select a conversation from the left, start a 1-on-1 DM with any friend, or create a named Group Chat to coordinate custom word challenges.
                </p>
              </div>
            </div>
          ) : (
            <>
              {/* Conversation Header */}
              <div className="p-4 border-b border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  {activeRoom.isGroup ? (
                    <div
                      className="w-10 h-10 rounded-xl bg-[var(--bg-sidebar)] border border-[var(--border-subtle)] flex items-center justify-center shrink-0"
                      style={{ color: 'var(--accent)' }}
                    >
                      <Hash className="w-5 h-5" />
                    </div>
                  ) : (
                    <Avatar
                      src={activeDmOtherProfile?.profile.avatar || ''}
                      alt={getChatRoomDisplayName(
                        activeRoom,
                        currentUserId,
                        profilesById
                      )}
                      sizeClass="w-10 h-10"
                    />
                  )}
                  <div className="min-w-0">
                    <div
                      style={
                        !activeRoom.isGroup && activeDmOtherProfile
                          ? getUsernameStyle(
                              activeDmOtherProfile.profile.usernameColor,
                              activeDmOtherProfile.profile.usernameFont
                            )
                          : undefined
                      }
                      className="font-display font-bold text-base text-[var(--text-primary)] truncate"
                    >
                      {getChatRoomDisplayName(
                        activeRoom,
                        currentUserId,
                        profilesById
                      )}
                    </div>
                    <div className="text-xs text-[var(--text-secondary)] truncate">
                      {activeRoom.isGroup
                        ? `Group Chat · ${activeRoom.memberIds
                            .map(
                              (id) =>
                                profilesById.get(id)?.username ||
                                (id === currentUserId ? profile.username : 'Player')
                            )
                            .join(', ')}`
                        : activeDmOtherProfile
                        ? `${activeDmOtherProfile.profile.elo} Elo · ${
                            onlineUserIds.has(activeDmOtherProfile.id)
                              ? 'Online'
                              : 'Offline'
                          }`
                        : 'Direct Message'}
                    </div>
                  </div>
                </div>
              </div>

              {/* Messages Thread */}
              <div
                data-testid="chat-messages-list"
                className="flex-1 overflow-y-auto p-4 space-y-3"
              >
                {loadingMessages && roomMessages.length === 0 ? (
                  <div className="py-10 text-center text-xs text-[var(--text-secondary)]">
                    Loading messages...
                  </div>
                ) : roomMessages.length === 0 ? (
                  <div className="py-10 text-center text-xs text-[var(--text-secondary)]">
                    No messages yet. Say hello or drop a Friend Challenge seed code!
                  </div>
                ) : (
                  roomMessages.map((msg) => {
                    const isSelf = msg.senderId === currentUserId;
                    const senderAcc = profilesById.get(msg.senderId);
                    const senderColor = isSelf
                      ? profile.usernameColor
                      : senderAcc?.profile.usernameColor;
                    const senderFont = isSelf
                      ? profile.usernameFont
                      : senderAcc?.profile.usernameFont;
                    const senderAvatar = isSelf
                      ? profile.avatar
                      : senderAcc?.profile.avatar || '';
                    const displaySender = isSelf
                      ? profile.username
                      : senderAcc?.username || msg.senderUsername;

                    return (
                      <div
                        key={msg.id}
                        className={`flex items-start gap-2.5 ${
                          isSelf ? 'flex-row-reverse text-right' : ''
                        }`}
                      >
                        <Avatar
                          src={senderAvatar}
                          alt={displaySender}
                          sizeClass="w-8 h-8"
                        />
                        <div
                          className={`max-w-[75%] space-y-1 ${
                            isSelf ? 'items-end flex flex-col' : ''
                          }`}
                        >
                          <div className="flex items-center gap-1.5 text-[11px]">
                            <span
                              style={getUsernameStyle(senderColor, senderFont)}
                              className="font-semibold text-[var(--text-primary)]"
                            >
                              {displaySender}
                            </span>
                            <span className="text-[var(--text-muted)]">
                              {msg.createdAt}
                            </span>
                          </div>
                          <div
                            className={`px-3 py-2 rounded-xl text-xs leading-relaxed break-words ${
                              isSelf
                                ? 'bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)] text-left'
                                : 'bg-[var(--bg-sidebar)] border border-[var(--border-subtle)] text-[var(--text-primary)]'
                            }`}
                          >
                            {msg.content}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Message Composer */}
              <div className="p-3.5 border-t border-[var(--border-subtle)] space-y-2">
                {banned && moderation.banUntilMs ? (
                  <div className="px-3 py-2 rounded-lg bg-rose-950/40 border border-rose-700/50 text-xs text-rose-200 flex items-center gap-2">
                    <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0" />
                    <span>
                      Messaging disabled during active moderation ban (
                      {formatRemainingBan(moderation.banUntilMs, nowMs)}).
                    </span>
                  </div>
                ) : (
                  <form onSubmit={handleSendSubmit} className="flex items-center gap-2">
                    <label htmlFor="chat-message-input" className="sr-only">
                      Write a message
                    </label>
                    <input
                      id="chat-message-input"
                      data-testid="chat-message-input"
                      type="text"
                      maxLength={500}
                      value={messageInput}
                      onChange={(e) => {
                        setMessageInput(e.target.value);
                        if (messageError) setMessageError(null);
                      }}
                      placeholder={`Message ${getChatRoomDisplayName(
                        activeRoom,
                        currentUserId,
                        profilesById
                      )}...`}
                      className="flex-1 min-w-0 px-3.5 py-2.5 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)]"
                    />
                    <button
                      type="submit"
                      data-testid="chat-send-btn"
                      disabled={sendingMessage || !messageInput.trim()}
                      style={{
                        backgroundColor: 'var(--accent)',
                        color: 'var(--accent-text)',
                      }}
                      className="px-4 py-2.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-90 disabled:opacity-45 whitespace-nowrap shrink-0"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>{sendingMessage ? 'Sending...' : 'Send'}</span>
                    </button>
                  </form>
                )}
                {messageError && (
                  <div className="text-[11px] text-rose-400">{messageError}</div>
                )}
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
