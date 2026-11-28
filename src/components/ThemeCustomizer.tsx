import { ChangeEvent, useEffect, useState } from 'react';
import {
  Check,
  ImagePlus,
  Keyboard,
  Lock,
  Palette,
  RotateCcw,
  Sparkles,
  Type,
} from 'lucide-react';
import {
  DEFAULT_AVATAR,
  PROFILE_BANNERS,
  USERNAME_COLOR_PALETTE,
} from '../data/mockData';
import {
  PlayerProfile,
  ThemePresetId,
  ThemeSettings,
  TileStatus,
  UsernameFontId,
} from '../types/game';
import {
  DEFAULT_THEME_SETTINGS,
  getContrastTextHex,
  TILE_PRESETS,
  UI_THEMES,
} from '../utils/themes';
import {
  getUsernameStyle,
  normalizeUsernameFontId,
  USERNAME_FONT_OPTIONS,
} from '../utils/usernameFonts';
import { Avatar } from './Avatar';
import { CountryFlag } from './CountryFlag';
import { PlayerTag } from './PlayerTag';

interface ThemeCustomizerProps {
  theme: ThemeSettings;
  profile: PlayerProfile;
  onUpdateTheme: (next: ThemeSettings) => void;
  onUpdateAppearance: (updates: {
    avatar: string;
    bannerId: string;
    usernameColor?: string;
    usernameFont?: UsernameFontId;
  }) => void;
  onToggleSwapKeys: () => void;
}

const PREVIEW_ROWS: { word: string; evals: TileStatus[] }[] = [
  { word: 'CRANE', evals: ['absent', 'present', 'absent', 'absent', 'correct'] },
  { word: 'SLATE', evals: ['absent', 'absent', 'present', 'absent', 'correct'] },
  { word: 'SOLVE', evals: ['correct', 'correct', 'correct', 'correct', 'correct'] },
];

export function ThemeCustomizer({
  theme,
  profile,
  onUpdateTheme,
  onUpdateAppearance,
  onToggleSwapKeys,
}: ThemeCustomizerProps) {
  const [draftAvatar, setDraftAvatar] = useState(profile.avatar);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    setDraftAvatar(profile.avatar);
  }, [profile.avatar]);

  const handleSelectUiTheme = (id: ThemePresetId) => {
    const preset = UI_THEMES[id];
    onUpdateTheme({
      ...theme,
      uiTheme: id,
      accentHex: preset.defaultAccent,
    });
  };

  const handleSelectTilePreset = (presetId: (typeof TILE_PRESETS)[number]['id']) => {
    const preset = TILE_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    onUpdateTheme({
      ...theme,
      tilePreset: presetId,
      correctHex: preset.correctHex,
      presentHex: preset.presentHex,
      absentHex: preset.absentHex,
    });
  };

  const handleReset = () => {
    onUpdateTheme(DEFAULT_THEME_SETTINGS);
  };

  const handleAvatarUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setDraftAvatar(reader.result);
        setSavedNotice(false);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSaveAvatar = () => {
    onUpdateAppearance({
      avatar: draftAvatar,
      bannerId: profile.bannerId,
      usernameColor: profile.usernameColor,
      usernameFont: profile.usernameFont,
    });
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2000);
  };

  const activeBanner =
    PROFILE_BANNERS.find((b) => b.id === profile.bannerId) || PROFILE_BANNERS[0];
  const activeFontId = normalizeUsernameFontId(profile.usernameFont);
  const hasUnsavedAvatar = draftAvatar !== profile.avatar;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-5 pb-24 md:pb-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[var(--border-subtle)]">
        <div>
          <h1 className="font-display font-bold text-2xl text-[var(--text-primary)] tracking-tight">
            Customize Werdull
          </h1>
          <p className="text-xs text-[var(--text-secondary)] mt-0.5">
            Choose your Website Interface Skin, Username Color &amp; Font, Tile Colors, Avatar, and Keyboard Layout
          </p>
        </div>

        <button
          type="button"
          onClick={handleReset}
          className="px-3.5 py-2 rounded-lg bg-[var(--bg-elevated)] hover:opacity-90 border border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-primary)] inline-flex items-center gap-1.5 transition-opacity whitespace-nowrap"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Reset Skin Defaults</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-6 items-start">
        <div className="space-y-6">
          {/* Website Interface Skins (Distinct from Tile Colors) */}
          <section
            data-testid="website-skins-section"
            className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl p-5 space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Palette className="w-4 h-4 text-[var(--accent)]" />
                <h2 className="font-display font-semibold text-lg text-[var(--text-primary)]">
                  Website Interface Style
                </h2>
              </div>
              <span className="text-[11px] text-[var(--text-muted)]">
                Global layout, typography &amp; surfaces
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {(Object.keys(UI_THEMES) as ThemePresetId[]).map((id) => {
                const cfg = UI_THEMES[id];
                const active = theme.uiTheme === id;
                return (
                  <button
                    key={id}
                    type="button"
                    data-testid={`skin-option-${id}`}
                    onClick={() => handleSelectUiTheme(id)}
                    aria-pressed={active}
                    className={`p-4 rounded-xl border text-left transition-all ${
                      active
                        ? 'border-[var(--accent)] ring-1 ring-[var(--accent)]'
                        : 'border-[var(--border-subtle)] hover:border-[var(--text-muted)]'
                    }`}
                    style={{ backgroundColor: cfg.bgSurface }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <span
                          className="font-display font-semibold text-sm"
                          style={{ color: cfg.textPrimary }}
                        >
                          {cfg.name}
                        </span>
                        <span
                          className="ml-2 text-[10px] font-mono uppercase px-1.5 py-0.5 rounded"
                          style={{
                            backgroundColor: cfg.bgElevated,
                            color: cfg.textSecondary,
                          }}
                        >
                          {cfg.tagline}
                        </span>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <span
                          className="w-3.5 h-3.5 rounded-sm border border-black/20"
                          style={{ backgroundColor: cfg.bgCanvas }}
                        />
                        <span
                          className="w-3.5 h-3.5 rounded-sm border border-black/20"
                          style={{ backgroundColor: cfg.defaultAccent }}
                        />
                      </div>
                    </div>
                    <p
                      className="text-xs mt-1.5 leading-relaxed"
                      style={{ color: cfg.textSecondary }}
                    >
                      {cfg.description}
                    </p>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 16-Color Username Palette + Avatar & Profile Banner Studio */}
          <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl p-5 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[var(--accent)]" />
                <h2 className="font-display font-semibold text-lg text-[var(--text-primary)]">
                  Identity, Username Color &amp; Banner
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-primary)] cursor-pointer hover:opacity-90">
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
                    onClick={() => {
                      setDraftAvatar(DEFAULT_AVATAR);
                      setSavedNotice(false);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--bg-sidebar)] border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset Avatar</span>
                  </button>
                )}

                {hasUnsavedAvatar && (
                  <button
                    type="button"
                    onClick={handleSaveAvatar}
                    style={{
                      backgroundColor: 'var(--accent)',
                      color: 'var(--accent-text)',
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold hover:opacity-90"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Save Avatar</span>
                  </button>
                )}
              </div>
            </div>

            {/* Instant Live Profile Header Preview */}
            <div
              data-testid="customize-avatar-live-preview"
              style={{ background: activeBanner.gradient }}
              className="p-4 rounded-xl border border-white/15 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <Avatar
                  src={draftAvatar}
                  alt={profile.username}
                  sizeClass="w-14 h-14 ring-2 ring-white/20"
                />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5 font-display font-bold text-base truncate">
                    <CountryFlag
                      code={profile.countryCode}
                      name={profile.countryName}
                      size="sm"
                    />
                    <PlayerTag tagId={profile.equippedTag} />
                    <span
                      className="truncate"
                      style={getUsernameStyle(
                        profile.usernameColor || '#FFFFFF',
                        activeFontId
                      )}
                    >
                      {profile.username}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-300 mt-0.5">
                    {draftAvatar === DEFAULT_AVATAR
                      ? 'Default Werdull Silhouette'
                      : hasUnsavedAvatar
                      ? 'Live preview — click Save Avatar to apply'
                      : 'Custom profile picture active'}
                  </div>
                </div>
              </div>

              {savedNotice && (
                <span className="text-xs font-semibold text-emerald-400 shrink-0">
                  Saved!
                </span>
              )}
            </div>

            {/* 16-Color Username Display Palette */}
            <div className="pt-3 border-t border-[var(--border-subtle)] space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[var(--text-primary)]">
                  Username Display Color (16 Colors)
                </span>
                <span className="inline-flex items-center gap-1 text-[11px] text-[var(--text-muted)]">
                  <Lock className="w-3 h-3" />
                  <span>Official title badges ([CM]–[SGM], etc.) keep locked prestige colors</span>
                </span>
              </div>

              <div
                data-testid="username-color-palette"
                className="grid grid-cols-4 sm:grid-cols-8 gap-2"
              >
                {USERNAME_COLOR_PALETTE.map((swatch) => {
                  const selected =
                    (profile.usernameColor || '#F3F2EE').toUpperCase() ===
                    swatch.hex.toUpperCase();
                  return (
                    <button
                      key={swatch.id}
                      type="button"
                      title={swatch.name}
                      aria-label={`Username color ${swatch.name}`}
                      aria-pressed={selected}
                      onClick={() =>
                        onUpdateAppearance({
                          avatar: draftAvatar,
                          bannerId: profile.bannerId,
                          usernameColor: swatch.hex,
                          usernameFont: activeFontId,
                        })
                      }
                      className={`p-2 rounded-lg border flex flex-col items-center gap-1 transition-all ${
                        selected
                          ? 'border-[var(--accent)] bg-[var(--bg-elevated)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] hover:border-[var(--text-muted)]'
                      }`}
                    >
                      <span
                        className="w-5 h-5 rounded-full border border-white/20"
                        style={{ backgroundColor: swatch.hex }}
                      />
                      <span className="text-[10px] text-[var(--text-secondary)] truncate max-w-full">
                        {swatch.name.split(' ')[1] || swatch.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Curated Username Font Selector (8 options) */}
            <div className="pt-3 border-t border-[var(--border-subtle)] space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[var(--text-primary)] inline-flex items-center gap-1.5">
                  <Type className="w-3.5 h-3.5 text-[var(--accent)]" />
                  <span>Username Font ({USERNAME_FONT_OPTIONS.length} Curated Styles)</span>
                </span>
                <span className="text-[11px] text-[var(--text-muted)]">
                  Visible to everyone on Leaderboard, Community, Clubs &amp; Profile
                </span>
              </div>

              <div
                data-testid="username-font-palette"
                className="grid grid-cols-2 sm:grid-cols-4 gap-2"
              >
                {USERNAME_FONT_OPTIONS.map((font) => {
                  const selected = activeFontId === font.id;
                  return (
                    <button
                      key={font.id}
                      type="button"
                      data-testid={`username-font-${font.id}`}
                      aria-pressed={selected}
                      onClick={() =>
                        onUpdateAppearance({
                          avatar: draftAvatar,
                          bannerId: profile.bannerId,
                          usernameColor: profile.usernameColor,
                          usernameFont: font.id,
                        })
                      }
                      className={`p-2.5 rounded-lg border text-left transition-all ${
                        selected
                          ? 'border-[var(--accent)] bg-[var(--bg-elevated)] ring-1 ring-[var(--accent)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] hover:border-[var(--text-muted)]'
                      }`}
                    >
                      <div
                        className="text-sm font-bold text-[var(--text-primary)] truncate"
                        style={getUsernameStyle(
                          profile.usernameColor || '#F3F2EE',
                          font.id
                        )}
                      >
                        {profile.username}
                      </div>
                      <div className="mt-1 text-[11px] font-medium text-[var(--text-secondary)]">
                        {font.name}
                      </div>
                      <div className="text-[10px] text-[var(--text-muted)]">
                        {font.category}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Profile Banner Gradients (10 options) */}
            <div className="pt-3 border-t border-[var(--border-subtle)]">
              <div className="text-xs font-semibold text-[var(--text-primary)] mb-2.5">
                Profile Banner Gradient ({PROFILE_BANNERS.length} Styles)
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                {PROFILE_BANNERS.map((ban) => (
                  <button
                    key={ban.id}
                    type="button"
                    onClick={() =>
                      onUpdateAppearance({
                        avatar: draftAvatar,
                        bannerId: ban.id,
                        usernameColor: profile.usernameColor,
                        usernameFont: activeFontId,
                      })
                    }
                    style={{
                      background: ban.gradient,
                      borderColor:
                        profile.bannerId === ban.id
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
          </section>

          {/* Tile Color Presets & Keyboard QoL */}
          <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl p-5 space-y-4">
            <div>
              <h2 className="font-display font-semibold text-lg text-[var(--text-primary)]">
                Tile Color Presets &amp; Keyboard Ergonomics
              </h2>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                Customize tile evaluation colors separately from your Website Interface Style
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {TILE_PRESETS.map((preset) => {
                const active = theme.tilePreset === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleSelectTilePreset(preset.id)}
                    aria-pressed={active}
                    className={`p-3.5 rounded-xl border text-left transition-all bg-[var(--bg-canvas)] ${
                      active
                        ? 'border-[var(--accent)] ring-1 ring-[var(--accent)]'
                        : 'border-[var(--border-subtle)] hover:border-[var(--text-muted)]'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 mb-2">
                      <span
                        className="w-5 h-5 rounded text-[11px] font-mono font-bold flex items-center justify-center"
                        style={{
                          backgroundColor: preset.correctHex,
                          color: getContrastTextHex(preset.correctHex),
                        }}
                      >
                        A
                      </span>
                      <span
                        className="w-5 h-5 rounded text-[11px] font-mono font-bold flex items-center justify-center"
                        style={{
                          backgroundColor: preset.presentHex,
                          color: getContrastTextHex(preset.presentHex),
                        }}
                      >
                        B
                      </span>
                      <span
                        className="w-5 h-5 rounded text-[11px] font-mono font-bold flex items-center justify-center"
                        style={{
                          backgroundColor: preset.absentHex,
                          color: getContrastTextHex(preset.absentHex),
                        }}
                      >
                        C
                      </span>
                    </div>
                    <div className="font-semibold text-xs text-[var(--text-primary)]">
                      {preset.name}
                    </div>
                    <p className="text-[11px] text-[var(--text-secondary)] mt-0.5 leading-snug">
                      {preset.description}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Custom Color Pickers */}
            <div className="pt-4 border-t border-[var(--border-subtle)]">
              <div className="text-xs font-semibold text-[var(--text-primary)] mb-3">
                Custom Hex Colors
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {(
                  [
                    { key: 'correctHex', label: 'Exact Match' },
                    { key: 'presentHex', label: 'Partial Match' },
                    { key: 'absentHex', label: 'Absent Tile' },
                    { key: 'accentHex', label: 'Primary Accent' },
                  ] as const
                ).map(({ key, label }) => (
                  <label
                    key={key}
                    className="flex flex-col gap-1.5 p-2.5 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] cursor-pointer"
                  >
                    <span className="text-[11px] font-medium text-[var(--text-secondary)]">
                      {label}
                    </span>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={theme[key]}
                        onChange={(e) =>
                          onUpdateTheme({
                            ...theme,
                            tilePreset: key === 'accentHex' ? theme.tilePreset : 'custom',
                            [key]: e.target.value.toUpperCase(),
                          })
                        }
                        className="w-7 h-7 rounded border-0 bg-transparent cursor-pointer shrink-0"
                      />
                      <span className="font-mono text-xs text-[var(--text-primary)] uppercase">
                        {theme[key]}
                      </span>
                    </div>
                  </label>
                ))}
              </div>
            </div>

            {/* Swap Enter & Backspace Toggle */}
            <div className="pt-4 border-t border-[var(--border-subtle)] flex items-center justify-between gap-4">
              <div className="flex items-start gap-2.5">
                <Keyboard className="w-4 h-4 mt-0.5 text-[var(--accent)] shrink-0" />
                <div>
                  <div className="text-xs font-semibold text-[var(--text-primary)]">
                    Swap Enter &amp; Backspace Keys
                  </div>
                  <div className="text-[11px] text-[var(--text-secondary)]">
                    Places Backspace on the bottom-left and Enter on the bottom-right across Arena, Bots, and Puzzles.
                  </div>
                </div>
              </div>

              <button
                type="button"
                data-testid="swap-keys-toggle"
                onClick={onToggleSwapKeys}
                aria-pressed={Boolean(profile.swapEnterBackspace)}
                style={
                  profile.swapEnterBackspace
                    ? { backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }
                    : undefined
                }
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold border shrink-0 transition-colors ${
                  profile.swapEnterBackspace
                    ? 'border-transparent'
                    : 'bg-[var(--bg-canvas)] border-[var(--border-subtle)] text-[var(--text-secondary)]'
                }`}
              >
                {profile.swapEnterBackspace ? 'Swapped' : 'Standard'}
              </button>
            </div>
          </section>
        </div>

        {/* Live Mini-Board & Profile Preview */}
        <aside className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl p-5 space-y-4">
          <div>
            <h2 className="font-display font-semibold text-lg text-[var(--text-primary)]">
              Live Arena Preview
            </h2>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              Changes apply immediately across Play, Community grids, and Profile
            </p>
          </div>

          <div
            style={{ background: activeBanner.gradient }}
            className="p-3 rounded-xl border border-[var(--border-subtle)] flex items-center gap-3"
          >
            <Avatar src={draftAvatar} alt={profile.username} sizeClass="w-11 h-11" />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 font-display font-bold text-sm truncate">
                <CountryFlag
                  code={profile.countryCode}
                  name={profile.countryName}
                  size="sm"
                />
                <span
                  className="truncate"
                  style={getUsernameStyle(
                    profile.usernameColor || '#FFFFFF',
                    activeFontId
                  )}
                >
                  {profile.username}
                </span>
              </div>
              <div className="text-[11px] text-slate-300">{activeBanner.name}</div>
            </div>
          </div>

          <div
            data-testid="theme-live-preview"
            className="p-4 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] flex flex-col items-center gap-1.5"
          >
            {PREVIEW_ROWS.map((row, rIdx) => (
              <div key={rIdx} className="flex items-center gap-1.5">
                {row.word.split('').map((ch, cIdx) => {
                  const st = row.evals[cIdx];
                  const bg =
                    st === 'correct'
                      ? theme.correctHex
                      : st === 'present'
                      ? theme.presentHex
                      : theme.absentHex;
                  return (
                    <div
                      key={cIdx}
                      style={{
                        backgroundColor: bg,
                        color: getContrastTextHex(bg),
                      }}
                      className="w-10 h-10 rounded-md font-mono font-bold text-base flex items-center justify-center"
                    >
                      {ch}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between pt-2 text-xs text-[var(--text-secondary)]">
            <span>Primary CTA Preview</span>
            <span
              style={{
                backgroundColor: theme.accentHex,
                color: getContrastTextHex(theme.accentHex),
              }}
              className="px-3 py-1.5 rounded-md font-semibold"
            >
              Play Ranked
            </span>
          </div>
        </aside>
      </div>
    </div>
  );
}
