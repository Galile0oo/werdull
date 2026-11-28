import { ChangeEvent, FormEvent, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Heart,
  ImagePlus,
  MessageSquare,
  Send,
  ShieldAlert,
  Video,
  X,
} from 'lucide-react';
import {
  CommunityPost,
  MatchRecord,
  ModerationState,
  PlayerModalTarget,
  PlayerProfile,
  ThemeSettings,
} from '../types/game';
import { StoredAccountData } from '../utils/auth';
import { resolveCountryCode } from '../utils/countryFlags';
import { formatRemainingBan, isUserBanned } from '../utils/moderation';
import { getUsernameStyle } from '../utils/usernameFonts';
import { getLeagueTier } from '../utils/wordleEngine';
import { Avatar } from './Avatar';
import { CountryFlag } from './CountryFlag';
import { ClubTagBadge, PlayerTag } from './PlayerTag';
import { RankEmblem } from './RankEmblem';

interface CommunityHubProps {
  profile: PlayerProfile;
  accounts: StoredAccountData[];
  theme: ThemeSettings;
  moderation: ModerationState;
  posts: CommunityPost[];
  matches: MatchRecord[];
  preselectedMatchId: string | null;
  nowMs: number;
  onClearPreselectedMatch: () => void;
  onAttemptCreatePost: (payload: {
    caption: string;
    attachedMatch?: MatchRecord;
    mediaUrl?: string;
    mediaType?: 'image' | 'video';
  }) => Promise<{ ok: boolean; message?: string }> | { ok: boolean; message?: string };
  onAttemptAddComment: (
    postId: string,
    text: string
  ) => Promise<{ ok: boolean; message?: string }> | { ok: boolean; message?: string };
  onToggleLike: (postId: string) => void;
  onSelectPlayer: (target: PlayerModalTarget) => void;
}

export function CommunityHub({
  profile,
  accounts,
  theme,
  moderation,
  posts,
  matches,
  preselectedMatchId,
  nowMs,
  onClearPreselectedMatch,
  onAttemptCreatePost,
  onAttemptAddComment,
  onToggleLike,
  onSelectPlayer,
}: CommunityHubProps) {
  const [caption, setCaption] = useState('');
  const [selectedMatchId, setSelectedMatchId] = useState<string>(
    preselectedMatchId || ''
  );
  const [mediaUrl, setMediaUrl] = useState<string | undefined>(undefined);
  const [mediaType, setMediaType] = useState<'image' | 'video' | undefined>(
    undefined
  );
  const [composerFeedback, setComposerFeedback] = useState<{
    type: 'error' | 'warning' | 'success';
    text: string;
  } | null>(null);
  const [filter, setFilter] = useState<'all' | 'grids' | 'top'>('all');
  const [commentInputs, setCommentInputs] = useState<Record<string, string>>({});
  const [commentErrors, setCommentErrors] = useState<Record<string, string>>({});
  const [expandedComments, setExpandedComments] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (preselectedMatchId) {
      setSelectedMatchId(preselectedMatchId);
      const match = matches.find((m) => m.id === preselectedMatchId);
      if (match && !caption) {
        setCaption(
          match.resigned
            ? `Gave up on a tough ${match.wordTier} round (${match.secretWord}).`
            : match.won
            ? `Solved ${match.mode === 'ranked' ? 'Ranked' : 'Casual'} puzzle in ${match.guesses.length}/${
                match.maxGuesses || ((match.wordLength || match.secretWord.length) === 7 ? 7 : 6)
              }!`
            : `Tough ${match.wordTier} round today—almost had ${match.secretWord}.`
        );
      }
      onClearPreselectedMatch();
    }
  }, [preselectedMatchId, matches, caption, onClearPreselectedMatch]);

  const banned = isUserBanned(moderation, nowMs);

  const filteredPosts = useMemo(() => {
    let list = [...posts];
    if (filter === 'grids') {
      list = list.filter((p) => Boolean(p.attachedMatch));
    } else if (filter === 'top') {
      list.sort((a, b) => b.likes - a.likes);
    }
    return list;
  }, [filter, posts]);

  const handleMediaUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const isVideo = file.type.startsWith('video/');
    const isImage = file.type.startsWith('image/');
    if (!isVideo && !isImage) {
      setComposerFeedback({
        type: 'error',
        text: 'Please upload a valid image or video file.',
      });
      return;
    }

    if (isVideo) {
      const objectUrl = URL.createObjectURL(file);
      setMediaUrl(objectUrl);
      setMediaType('video');
    } else {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setMediaUrl(reader.result);
          setMediaType('image');
        }
      };
      reader.readAsDataURL(file);
    }
    setComposerFeedback(null);
  };

  const handleSubmitPost = async (e: FormEvent) => {
    e.preventDefault();
    if (banned) {
      setComposerFeedback({
        type: 'error',
        text: 'Your account is currently banned from posting.',
      });
      return;
    }
    if (!caption.trim() && !selectedMatchId && !mediaUrl) {
      setComposerFeedback({
        type: 'error',
        text: 'Write a caption, attach a match grid, or upload media before posting.',
      });
      return;
    }

    const attachedMatch = matches.find((m) => m.id === selectedMatchId);
    const res = await onAttemptCreatePost({
      caption: caption.trim(),
      attachedMatch,
      mediaUrl,
      mediaType,
    });

    if (!res.ok) {
      const triggeredBan = Boolean(res.message?.includes('Ban'));
      if (triggeredBan) {
        setCaption('');
      }
      setComposerFeedback({
        type: triggeredBan ? 'error' : 'warning',
        text: res.message || 'Post blocked by automated moderation.',
      });
      return;
    }

    setCaption('');
    setSelectedMatchId('');
    setMediaUrl(undefined);
    setMediaType(undefined);
    setComposerFeedback({
      type: 'success',
      text: 'Published to the Werdull Community feed.',
    });
  };

  const handleSubmitComment = async (postId: string, e: FormEvent) => {
    e.preventDefault();
    const raw = commentInputs[postId] || '';
    if (!raw.trim()) return;

    const res = await onAttemptAddComment(postId, raw.trim());
    if (!res.ok) {
      setCommentErrors((prev) => ({
        ...prev,
        [postId]: res.message || 'Comment blocked by moderation.',
      }));
      return;
    }

    setCommentInputs((prev) => ({ ...prev, [postId]: '' }));
    setCommentErrors((prev) => {
      const next = { ...prev };
      delete next[postId];
      return next;
    });
    setExpandedComments((prev) => ({ ...prev, [postId]: true }));
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-5 pb-20 md:pb-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[var(--border-subtle)]">
        <div>
          <h1 className="font-display font-bold text-2xl text-[var(--text-primary)] tracking-tight">
            Community Feed
          </h1>
          <p className="text-xs text-[var(--text-secondary)] mt-0.5">
            Share solve grids, screenshots, and wordplay breakdowns with fellow players
          </p>
        </div>

        <div
          role="group"
          aria-label="Filter Community Feed"
          className="flex items-center p-1 bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-lg"
        >
          {(
            [
              { id: 'all', label: 'Latest' },
              { id: 'grids', label: 'Match Grids' },
              { id: 'top', label: 'Top Liked' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              style={
                filter === tab.id
                  ? {
                      backgroundColor: 'var(--accent)',
                      color: 'var(--accent-text)',
                    }
                  : undefined
              }
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                filter === tab.id
                  ? 'font-semibold'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Active Community Ban Banner */}
      {banned && moderation.banUntilMs && (
        <div
          role="alert"
          data-testid="ban-countdown-banner"
          className="bg-rose-950/55 border border-rose-700/60 rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-rose-100"
        >
          <div className="flex items-start gap-3">
            <ShieldAlert className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
            <div>
              <h2 className="font-display font-bold text-base">
                {moderation.banLabel || 'Community Posting Ban Active'}
              </h2>
              <p className="text-xs opacity-90 mt-1 leading-relaxed">
                Automated moderation suspended posting and commenting due to repeated policy violations ({moderation.offenseCount} total offenses).
              </p>
            </div>
          </div>
          <div className="shrink-0 text-left sm:text-right">
            <div className="text-[11px] text-rose-300">Ban Expires In</div>
            <div className="font-mono tabular-nums font-bold text-xl text-white mt-0.5">
              {formatRemainingBan(moderation.banUntilMs, nowMs)}
            </div>
          </div>
        </div>
      )}

      {/* Official Warning Banner */}
      {!banned && moderation.warningsCount > 0 && (
        <div
          role="status"
          data-testid="warning-banner"
          className="bg-amber-950/45 border border-amber-700/50 rounded-xl p-4 flex items-start gap-3 text-amber-100"
        >
          <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
          <div className="text-xs leading-relaxed">
            <span className="font-semibold text-sm block mb-0.5">
              Official Account Warning ({moderation.warningsCount} of 2)
            </span>
            Your account has received {moderation.warningsCount} content moderation warning
            {moderation.warningsCount > 1 ? 's' : ''}. A 3rd violation triggers an automatic 24-hour community ban, escalating up to 1 year.
          </div>
        </div>
      )}

      {/* Prominent Create Post Box */}
      <form
        onSubmit={handleSubmitPost}
        data-testid="create-post-box"
        className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl p-5 space-y-4"
      >
        <div className="flex items-center justify-between">
          <h2 className="font-display font-semibold text-sm text-[var(--text-primary)]">
            Create Post
          </h2>
          <span className="text-[11px] text-[var(--text-muted)]">
            Text · Match Grid · Photo / Video
          </span>
        </div>

        <div className="flex items-start gap-3">
          <Avatar src={profile.avatar} alt={profile.username} sizeClass="w-10 h-10" />
          <div className="flex-1 min-w-0 space-y-3">
            <label htmlFor="post-caption" className="sr-only">
              Share a game grid or strategy note
            </label>
            <textarea
              id="post-caption"
              rows={3}
              disabled={banned}
              value={caption}
              onChange={(e) => {
                setCaption(e.target.value);
                if (composerFeedback) setComposerFeedback(null);
              }}
              placeholder={
                banned
                  ? 'Posting is disabled while your community ban is active.'
                  : 'Share a solve breakdown, opener tip, or tricky match recap...'
              }
              className="w-full px-3.5 py-2.5 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)] disabled:opacity-50"
            />

            {mediaUrl && (
              <div className="relative inline-block rounded-lg overflow-hidden border border-[var(--border-subtle)] bg-[var(--bg-canvas)]">
                {mediaType === 'video' ? (
                  <video src={mediaUrl} controls className="max-h-56 rounded-lg" />
                ) : (
                  <img
                    src={mediaUrl}
                    alt="Uploaded attachment preview"
                    className="max-h-56 object-cover rounded-lg"
                  />
                )}
                <button
                  type="button"
                  onClick={() => {
                    setMediaUrl(undefined);
                    setMediaType(undefined);
                  }}
                  aria-label="Remove attached media"
                  className="absolute top-2 right-2 p-1 rounded-md bg-black/75 text-white hover:bg-black"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex flex-wrap items-center gap-2">
                <label htmlFor="attach-match-select" className="sr-only">
                  Attach Match Grid
                </label>
                <select
                  id="attach-match-select"
                  disabled={banned}
                  value={selectedMatchId}
                  onChange={(e) => setSelectedMatchId(e.target.value)}
                  className="px-2.5 py-2 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-xs text-[var(--text-secondary)] focus:outline-none focus:border-[var(--accent)] disabled:opacity-50"
                >
                  <option value="">Attach Match Grid (Optional)</option>
                  {matches.slice(0, 10).map((m) => {
                    const maxTries = m.maxGuesses || ((m.wordLength || m.secretWord.length) === 7 ? 7 : 6);
                    return (
                      <option key={m.id} value={m.id}>
                        {m.mode === 'ranked' ? 'Ranked' : 'Casual'} ·{' '}
                        {m.resigned ? 'Gave Up' : m.won ? `${m.guesses.length}/${maxTries}` : `X/${maxTries}`} (
                        {m.wordTier})
                      </option>
                    );
                  })}
                </select>

                <label
                  className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-secondary)] transition-colors ${
                    banned
                      ? 'opacity-50 cursor-not-allowed'
                      : 'hover:text-[var(--text-primary)] cursor-pointer'
                  }`}
                >
                  <ImagePlus className="w-3.5 h-3.5" />
                  <Video className="w-3.5 h-3.5" />
                  <span>Photo / Video</span>
                  <input
                    type="file"
                    accept="image/*,video/*"
                    disabled={banned}
                    onChange={handleMediaUpload}
                    className="sr-only"
                  />
                </label>
              </div>

              <button
                type="submit"
                disabled={banned}
                style={
                  !banned
                    ? {
                        backgroundColor: 'var(--accent)',
                        color: 'var(--accent-text)',
                      }
                    : undefined
                }
                className="px-4 py-2 rounded-lg disabled:bg-[var(--bg-elevated)] disabled:text-[var(--text-muted)] font-semibold text-xs inline-flex items-center gap-1.5 transition-opacity hover:opacity-90 whitespace-nowrap"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Create Post</span>
              </button>
            </div>
          </div>
        </div>

        {composerFeedback && (
          <div
            role="alert"
            data-testid="moderation-feedback"
            className={`px-3.5 py-2.5 rounded-lg text-xs border ${
              composerFeedback.type === 'warning'
                ? 'bg-amber-950/50 border-amber-700/60 text-amber-200'
                : composerFeedback.type === 'error'
                ? 'bg-rose-950/50 border-rose-700/60 text-rose-200'
                : 'bg-emerald-950/40 border-emerald-700/50 text-emerald-200'
            }`}
          >
            {composerFeedback.text}
          </div>
        )}
      </form>

      {/* Feed List or Clean Empty State */}
      <div className="space-y-4" data-testid="community-feed-list">
        {filteredPosts.length === 0 ? (
          <div
            data-testid="community-empty-state"
            className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl p-8 text-center space-y-2"
          >
            <MessageSquare className="w-7 h-7 mx-auto text-[var(--text-muted)]" />
            <div className="font-display font-semibold text-base text-[var(--text-primary)]">
              {posts.length === 0
                ? 'No community posts yet'
                : 'No posts match this filter'}
            </div>
            <p className="text-xs text-[var(--text-secondary)] max-w-md mx-auto">
              {posts.length === 0
                ? 'Be the first player to post a solve grid, opener note, or gameplay clip using the Create Post box above.'
                : 'Switch back to Latest to see all player posts.'}
            </p>
          </div>
        ) : (
          filteredPosts.map((post) => {
            const authorLeague = getLeagueTier(post.authorElo, post.authorUnrated);
            const commentsOpen = Boolean(expandedComments[post.id]);

            return (
              <article
                key={post.id}
                className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl p-5 space-y-4"
              >
                {/* Author Header */}
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar
                      src={post.authorAvatar}
                      alt={post.authorName}
                      sizeClass="w-10 h-10"
                    />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5 text-sm font-semibold text-[var(--text-primary)]">
                        <CountryFlag
                          code={resolveCountryCode(post.authorCountryCode, post.authorFlag)}
                          name={post.authorName}
                          size="sm"
                        />
                        <RankEmblem
                          elo={post.authorElo}
                          isUnrated={post.authorUnrated}
                          size="sm"
                        />
                        <ClubTagBadge tag={post.authorClubTag} />
                        <PlayerTag tagId={post.authorTag} />
                        {post.authorName.toLowerCase() ===
                        profile.username.toLowerCase() ? (
                          <span
                            style={getUsernameStyle(
                              post.authorUsernameColor || profile.usernameColor,
                              post.authorUsernameFont || profile.usernameFont
                            )}
                            className="truncate"
                          >
                            {post.authorName}
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              const matchedAcc = accounts.find(
                                (a) =>
                                  a.username.toLowerCase() ===
                                  post.authorName.toLowerCase()
                              );
                              if (matchedAcc) {
                                const mp = matchedAcc.profile;
                                const wr =
                                  mp.gamesPlayed > 0
                                    ? Math.round((mp.gamesWon / mp.gamesPlayed) * 100)
                                    : 0;
                                onSelectPlayer({
                                  id: matchedAcc.id,
                                  username: mp.username,
                                  avatar: mp.avatar,
                                  countryCode: resolveCountryCode(
                                    mp.countryCode,
                                    mp.countryFlag,
                                    mp.countryName
                                  ),
                                  countryFlag: mp.countryFlag,
                                  countryName: mp.countryName,
                                  elo: mp.elo,
                                  isUnrated: mp.placementMatchesPlayed < 3,
                                  equippedTag: mp.equippedTag,
                                  clubTag: post.authorClubTag,
                                  usernameColor: mp.usernameColor,
                                  usernameFont: mp.usernameFont,
                                  winRate: wr,
                                  winStreak: mp.currentRankedStreak,
                                  gamesPlayed: mp.gamesPlayed,
                                });
                              } else {
                                onSelectPlayer({
                                  id: `community_${post.authorName}`,
                                  username: post.authorName,
                                  avatar: post.authorAvatar,
                                  countryCode: resolveCountryCode(
                                    post.authorCountryCode,
                                    post.authorFlag
                                  ),
                                  countryFlag: post.authorFlag,
                                  countryName: 'Global',
                                  elo: post.authorElo,
                                  isUnrated: post.authorUnrated,
                                  equippedTag: post.authorTag,
                                  clubTag: post.authorClubTag,
                                  usernameColor: post.authorUsernameColor,
                                  usernameFont: post.authorUsernameFont,
                                  winRate: 0,
                                  winStreak: 0,
                                  gamesPlayed: 0,
                                });
                              }
                            }}
                            style={getUsernameStyle(
                              post.authorUsernameColor,
                              post.authorUsernameFont
                            )}
                            className="truncate hover:underline text-left"
                          >
                            {post.authorName}
                          </button>
                        )}
                      </div>
                      <div className="text-xs text-[var(--text-secondary)] font-mono tabular-nums">
                        <span>{post.authorUnrated ? 'Unrated' : post.authorElo}</span>
                        <span className="mx-1.5 text-[var(--text-muted)]">·</span>
                        <span className={authorLeague.colorClass}>{authorLeague.tier}</span>
                        <span className="mx-1.5 text-[var(--text-muted)]">·</span>
                        <span className="font-sans">{post.createdAt}</span>
                      </div>
                    </div>
                  </div>
                </div>

                {post.caption && (
                  <p className="text-sm text-[var(--text-primary)] leading-relaxed whitespace-pre-line">
                    {post.caption}
                  </p>
                )}

                {/* Attached Match Result Grid */}
                {post.attachedMatch && (
                  <div className="inline-flex flex-col sm:flex-row sm:items-center gap-4 p-3.5 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)]">
                    <div className="space-y-1">
                      {post.attachedMatch.evaluations.map((row, rIdx) => (
                        <div key={rIdx} className="flex items-center gap-1">
                          {row.map((st, cIdx) => (
                            <span
                              key={cIdx}
                              style={{
                                backgroundColor:
                                  st === 'correct'
                                    ? theme.correctHex
                                    : st === 'present'
                                    ? theme.presentHex
                                    : theme.absentHex,
                              }}
                              className={`${
                                (post.attachedMatch?.wordLength || row.length) >= 7
                                  ? 'w-3.5 h-3.5'
                                  : 'w-4 h-4'
                              } rounded-[3px]`}
                            />
                          ))}
                        </div>
                      ))}
                    </div>
                    <div className="text-xs space-y-1">
                      <div className="font-semibold text-[var(--text-primary)]">
                        {post.attachedMatch.mode === 'ranked' ? 'Ranked' : 'Casual'}{' '}
                        {post.attachedMatch.wordLength || post.attachedMatch.evaluations[0]?.length || 5}L ·{' '}
                        {post.attachedMatch.resigned
                          ? 'Gave Up'
                          : post.attachedMatch.won
                          ? `${post.attachedMatch.guessesUsed}/${
                              (post.attachedMatch.wordLength || post.attachedMatch.evaluations[0]?.length) === 7
                                ? 7
                                : 6
                            }`
                          : `X/${
                              (post.attachedMatch.wordLength || post.attachedMatch.evaluations[0]?.length) === 7
                                ? 7
                                : 6
                            }`}
                        {(post.attachedMatch.hintsUsed || 0) > 0 && (
                          <span className="ml-1.5 px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-500/35 text-[10px] font-semibold text-amber-300">
                            Assisted ({post.attachedMatch.hintsUsed} Hint
                            {post.attachedMatch.hintsUsed === 1 ? '' : 's'})
                          </span>
                        )}
                      </div>
                      <div className="text-[var(--text-secondary)] capitalize">
                        {post.attachedMatch.wordTier} Pool
                        {post.attachedMatch.mode === 'ranked' &&
                          !post.authorUnrated &&
                          post.attachedMatch.eloDelta !== 0 && (
                            <>
                              {' '}
                              ·{' '}
                              <span
                                className={`font-mono font-semibold ${
                                  post.attachedMatch.eloDelta >= 0
                                    ? 'text-emerald-400'
                                    : 'text-rose-400'
                                }`}
                              >
                                {post.attachedMatch.eloDelta >= 0
                                  ? `+${post.attachedMatch.eloDelta}`
                                  : post.attachedMatch.eloDelta}{' '}
                                Elo
                              </span>
                            </>
                          )}
                        {post.attachedMatch.forcedMateBonus && (
                          <>
                            {' '}
                            · <span className="text-emerald-400 font-semibold">Deduction Lock +3</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {/* Attached Image/Video Media */}
                {post.mediaUrl && (
                  <div className="rounded-lg overflow-hidden border border-[var(--border-subtle)] bg-[var(--bg-canvas)]">
                    {post.mediaType === 'video' ? (
                      <video
                        src={post.mediaUrl}
                        controls
                        className="w-full max-h-80 object-contain"
                      />
                    ) : (
                      <img
                        src={post.mediaUrl}
                        alt={`Shared by ${post.authorName}`}
                        referrerPolicy="no-referrer"
                        className="w-full max-h-80 object-cover"
                      />
                    )}
                  </div>
                )}

                {/* Interaction Bar */}
                <div className="flex items-center gap-5 pt-2 border-t border-[var(--border-subtle)] text-xs">
                  <button
                    type="button"
                    onClick={() => onToggleLike(post.id)}
                    aria-pressed={post.likedByUser}
                    className={`inline-flex items-center gap-1.5 font-medium transition-colors ${
                      post.likedByUser
                        ? 'text-rose-400'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <Heart
                      className={`w-4 h-4 ${post.likedByUser ? 'fill-rose-400' : ''}`}
                    />
                    <span className="font-mono tabular-nums">{post.likes}</span>
                    <span>Like</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setExpandedComments((prev) => ({
                        ...prev,
                        [post.id]: !commentsOpen,
                      }))
                    }
                    aria-expanded={commentsOpen}
                    className="inline-flex items-center gap-1.5 font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
                  >
                    <MessageSquare className="w-4 h-4" />
                    <span className="font-mono tabular-nums">{post.comments.length}</span>
                    <span>Comment</span>
                  </button>
                </div>

                {/* Comments Drawer */}
                {commentsOpen && (
                  <div className="pt-3 border-t border-[var(--border-subtle)] space-y-3">
                    {post.comments.length > 0 ? (
                      <div className="space-y-2.5">
                        {post.comments.map((c) => (
                          <div key={c.id} className="flex items-start gap-2.5 text-xs">
                            <Avatar
                              src={c.authorAvatar}
                              alt={c.authorName}
                              sizeClass="w-7 h-7"
                            />
                            <div className="flex-1 min-w-0 bg-[var(--bg-sidebar)] rounded-lg px-3 py-2">
                              <div className="flex flex-wrap items-center gap-1.5 text-[var(--text-primary)] font-semibold">
                                <CountryFlag
                                  code={resolveCountryCode(c.authorCountryCode, c.authorFlag)}
                                  name={c.authorName}
                                  size="sm"
                                />
                                <RankEmblem
                                  elo={c.authorElo}
                                  isUnrated={c.authorUnrated}
                                  size="sm"
                                />
                                <ClubTagBadge tag={c.authorClubTag} />
                                <PlayerTag tagId={c.authorTag} />
                                <span
                                  style={getUsernameStyle(
                                    c.authorUsernameColor,
                                    c.authorUsernameFont
                                  )}
                                >
                                  {c.authorName}
                                </span>
                                <span className="text-[var(--text-muted)] font-normal">·</span>
                                <span className="font-mono tabular-nums text-[var(--text-secondary)] font-normal">
                                  {c.authorUnrated ? 'Unrated' : c.authorElo}
                                </span>
                                <span className="text-[var(--text-muted)] font-normal">·</span>
                                <span className="text-[var(--text-muted)] font-normal">
                                  {c.createdAt}
                                </span>
                              </div>
                              <p className="text-[var(--text-secondary)] mt-1 leading-relaxed">
                                {c.text}
                              </p>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="text-xs text-[var(--text-muted)]">
                        No comments yet. Start the discussion below.
                      </div>
                    )}

                    <form
                      onSubmit={(e) => handleSubmitComment(post.id, e)}
                      className="flex items-center gap-2"
                    >
                      <label htmlFor={`comment-${post.id}`} className="sr-only">
                        Add a comment
                      </label>
                      <input
                        id={`comment-${post.id}`}
                        type="text"
                        disabled={banned}
                        value={commentInputs[post.id] || ''}
                        onChange={(e) =>
                          setCommentInputs((prev) => ({
                            ...prev,
                            [post.id]: e.target.value,
                          }))
                        }
                        placeholder={
                          banned ? 'Commenting disabled during ban' : 'Write a comment...'
                        }
                        className="flex-1 px-3 py-2 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)] disabled:opacity-50"
                      />
                      <button
                        type="submit"
                        disabled={banned}
                        className="px-3 py-2 rounded-lg bg-[var(--bg-elevated)] hover:opacity-90 border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-primary)] disabled:opacity-50 whitespace-nowrap"
                      >
                        Reply
                      </button>
                    </form>

                    {commentErrors[post.id] && (
                      <div
                        role="alert"
                        className="px-3 py-2 rounded-lg bg-amber-950/50 border border-amber-700/60 text-xs text-amber-200 flex items-center justify-between gap-2"
                      >
                        <span>{commentErrors[post.id]}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setCommentErrors((prev) => {
                              const next = { ...prev };
                              delete next[post.id];
                              return next;
                            })
                          }
                          aria-label="Dismiss comment moderation notice"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </article>
            );
          })
        )}
      </div>
    </div>
  );
}
