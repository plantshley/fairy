// Pixel/Y2K UI kit — ported from the design project's ui-kit.jsx to real
// React 19 components. The mockup's A() asset helper is replaced with
// getAssetPath('/pixel/...') so paths survive the GitHub-Pages base path.
// Purely-decorative animated GIFs carry the `pixel-deco` class so the
// high-contrast / reduce-motion a11y toggles can drop them (see pixel.css).
import { px } from './asset';
import './pixelCanvas';
import { useBackgroundMusic } from '../../hooks/useBackgroundMusic';

// ---------------------------------------------------------------
//  Pixel window
// ---------------------------------------------------------------
export function PxWindow({
  title,
  children,
  border = 'var(--d-plum)',
  bg = '#fff',
  bar,
  barFg = '#fff',
  shadow = 'rgba(90,31,107,0.25)',
  close = true,
  style,
  bodyStyle,
  className = '',
}) {
  return (
    <div
      className={`pxwin ${className}`}
      style={{
        '--pxwin-border': border,
        '--pxwin-bg': bg,
        '--pxwin-bar': bar || border,
        '--pxwin-bar-fg': barFg,
        '--pxwin-shadow': shadow,
        background: bg,
        ...style,
      }}
    >
      {title && (
        <div className="pxwin__bar">
          <span>{title}</span>
          {close ? (
            <span className="pxwin__bar-x">×</span>
          ) : (
            <span className="pxwin__bar-dots"><span /><span /><span /></span>
          )}
        </div>
      )}
      <div className="pxwin__body" style={bodyStyle}>{children}</div>
    </div>
  );
}

// ---------------------------------------------------------------
//  Pixel button
// ---------------------------------------------------------------
export function PxButton({ children, bg, fg, border, style, onClick, wide, type = 'button', title, className = '' }) {
  return (
    <button
      type={type}
      title={title}
      className={`pxbtn ${wide ? 'pxbtn--wide' : ''} ${className}`}
      style={{ '--btn-bg': bg, '--btn-fg': fg, '--btn-border': border, ...style }}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

// ---------------------------------------------------------------
//  Blinkie (88×31) — decorative web badge
// ---------------------------------------------------------------
export function Blinkie({ variant = 1, blink, rainbow, delay, children }) {
  return (
    <span
      className={`blinkie pixel-deco blinkie--${variant} ${blink ? 'blinkie--blink' : ''} ${rainbow ? 'blinkie--rainbow' : ''}`}
      style={delay ? { animationDelay: delay } : undefined}
    >
      {children}
    </span>
  );
}

// ---------------------------------------------------------------
//  Divider — repeating GIF strip (decorative)
// ---------------------------------------------------------------
export function Divider({ src, height = 12, opacity = 1, style }) {
  return (
    <div
      className="pixel-img pixel-deco"
      style={{
        height,
        backgroundImage: `url(${px('dividers/' + src)})`,
        backgroundRepeat: 'repeat-x',
        backgroundSize: 'auto 100%',
        backgroundPosition: 'center',
        opacity,
        ...style,
      }}
    />
  );
}

// ---------------------------------------------------------------
//  Sprite — anchored decorative GIF
// ---------------------------------------------------------------
export function Sprite({ src, w, h, style, className = '', folder = 'icons' }) {
  return (
    <img
      src={px(`${folder}/${src}`)}
      className={`pixel-img pixel-deco ${className}`}
      style={{ width: w, height: h, ...style }}
      alt=""
    />
  );
}

// ---------------------------------------------------------------
//  Asset slot (placeholder for a user-supplied sprite/photo)
// ---------------------------------------------------------------
export function Slot({ label, w, h, bg, fg, style }) {
  return (
    <div
      className="asset-slot pixel-img"
      style={{ width: w, height: h, '--slot-bg': bg, '--slot-fg': fg, ...style }}
    >
      {label}
    </div>
  );
}

// ---------------------------------------------------------------
//  Marquee strip (content duplicated for a seamless loop)
// ---------------------------------------------------------------
export function Marquee({ children, speed = 40, style, className = '' }) {
  return (
    <div className={`marquee ${className}`} style={style}>
      <div className="marquee__inner" style={{ animationDuration: speed + 's' }}>
        {children}
        {children}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------
//  Theme chip — mini swatch button. Hovering it plays a shimmer in the theme's
//  colors (`shimmer`, comma-separated) and lifts it on a `glow` colored shadow.
// ---------------------------------------------------------------
export function ThemeChip({ active, label, swatch, onClick, accent, glow, shimmer }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className="theme-chip font-pixel"
      style={{
        '--chip-accent': accent,
        '--chip-glow': glow,
        position: 'relative',
        background: '#fff',
        padding: '6px 10px 6px 6px',
        display: 'inline-flex',
        alignItems: 'center',
        gap: 8,
        fontSize: 10,
        color: accent,
        cursor: 'pointer',
        border: 'none',
        textTransform: 'lowercase',
        letterSpacing: '0.04em',
      }}
    >
      {shimmer && <pixel-canvas class="pixel-deco px-shimmer" data-colors={shimmer} data-gap="6" data-speed="35" />}
      <span style={{ display: 'inline-flex', gap: 0, position: 'relative' }}>
        {swatch.map((c, i) => (
          <span key={i} style={{ width: 10, height: 14, background: c, display: 'inline-block' }} />
        ))}
      </span>
      <span className="relative">{label}</span>
    </button>
  );
}

// ---------------------------------------------------------------
//  Pegasus sprite (CSS pixel-cell mascot — no GIF, kept as content)
// ---------------------------------------------------------------
const PEGASUS_GRID = [
  '..............G...',
  '.............GG...',
  '............GG.M..',
  '...........BB.MM..',
  '..........BBBBM.M.',
  '..MM.....BBBBBME..',
  '.MMMMM..BBBBBBBC.B',
  '.MMMMMMWWBBBBBBB..',
  '..MMMWWWWWBBBBBB..',
  '....WWwwwBBBBBBB..',
  '.....BBBBBBBBBBB..',
  '.....B..BB..B..B..',
  '.....H..HH..H..H..',
  '.....H..HH..H..H..',
];
export function PegasusSprite({
  scale = 5,
  body = 'var(--b-cream)',
  mane = 'var(--d-pink-3)',
  wing = 'var(--b-cyan-soft)',
  wingShade = 'var(--b-cyan)',
  hoof = 'var(--d-plum)',
  horn = 'var(--b-yellow)',
  eye = 'var(--d-plum)',
  cheek = 'var(--d-pink-3)',
}) {
  const map = { B: body, M: mane, W: wing, w: wingShade, H: hoof, G: horn, E: eye, C: cheek };
  return (
    <div className="pixel-img" style={{ position: 'relative', width: 18 * scale, height: 14 * scale, flexShrink: 0 }} aria-hidden="true">
      {PEGASUS_GRID.map((row, y) =>
        [...row].map((ch, x) =>
          ch === '.' ? null : (
            <div
              key={`${x}-${y}`}
              style={{ position: 'absolute', left: x * scale, top: y * scale, width: scale, height: scale, background: map[ch] }}
            />
          )
        )
      )}
    </div>
  );
}

// ---------------------------------------------------------------
//  Music player widget (decorative; kept as content)
// ---------------------------------------------------------------
export function MusicPlayer({
  accent = 'var(--d-plum)',
  border,
  bar,
  barFg = '#fff',
  bg = '#fff',
  width = '100%',
  track = 'lapis tower',
  artist = 'oasis fm',
}) {
  const { playing, toggle } = useBackgroundMusic();
  return (
    <PxWindow title="♪ now playing" border={border || accent} bar={bar || border || accent} barFg={barFg} bg={bg} close={false} style={{ width }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <div style={{ width: 36, height: 36, background: accent, display: 'grid', placeItems: 'center', flexShrink: 0 }}>
            <img src={px('icons/music.gif')} alt="" className="pixel-img pixel-deco" style={{ width: 26, height: 26 }} />
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className="font-pixel" style={{ fontSize: 10, color: accent, lineHeight: 1.3 }}>{track}</div>
            <div className="font-pixel" style={{ fontSize: 8, color: accent, opacity: 0.65 }}>{artist}</div>
          </div>
          <img src={px('icons/happy-notes.gif')} alt="" className="pixel-img pixel-deco" style={{ height: 22, width: 'auto', flexShrink: 0, opacity: playing ? 1 : 0.75 }} />
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <button
            type="button"
            onClick={toggle}
            className="font-pixel"
            title={playing ? 'pause' : 'play'}
            aria-label={playing ? 'Pause music' : 'Play music'}
            style={{ width: 22, height: 22, fontSize: 9, background: accent, color: '#fff', border: 'none', cursor: 'pointer' }}
          >
            {playing ? '❚❚' : '▶'}
          </button>
          <div style={{ flex: 1, height: 6, background: 'rgba(0,0,0,0.08)', position: 'relative' }}>
            <div style={{ position: 'absolute', inset: 0, width: playing ? '100%' : '0%', background: accent, transition: 'width 0.4s linear', backgroundImage: 'linear-gradient(90deg, var(--b-hotpink), var(--b-cyan), var(--b-yellow))', backgroundSize: '200% 100%', animation: playing ? 'holo-shift 3s linear infinite' : 'none' }} />
          </div>
          <span className="font-pixel" style={{ fontSize: 8, color: accent }}>{playing ? '♪♪♪' : '──'}</span>
        </div>
      </div>
    </PxWindow>
  );
}

// ---------------------------------------------------------------
//  NavBar — pixel site nav, wired to the router + accessibility menu
// ---------------------------------------------------------------
const NAV_PALETTE = [
  { bg: 'var(--d-pink-3)', fg: 'var(--d-plum)' },
  { bg: 'var(--b-yellow)', fg: 'var(--d-plum)' },
  { bg: 'var(--b-cyan)', fg: 'var(--d-plum)' },
  { bg: 'var(--d-lilac-2)', fg: 'var(--d-plum)' },
  { bg: '#ff4dff', fg: 'var(--d-plum)' },
];
const NAV_LINKS = ['home', 'shop', 'links', 'gallery', 'build'];

// showPegasus=false leaves an empty spacer so the nav buttons stay right-aligned
// (the build page puts the theme creature in that corner instead).
export function NavBar({ accent = 'var(--d-plum)', active = 'home', onTabChange, onOpenAccessibility, showPegasus = true }) {
  return (
    // Single row at every width: stardust → nav buttons → accessibility. No wrap;
    // sizing shrinks on mobile so the whole bar stays on one line.
    <div className="flex flex-nowrap items-center justify-between gap-1.5 sm:gap-3">
      {showPegasus ? (
        <button
          type="button"
          onClick={() => onTabChange?.('home')}
          title="back to home"
          aria-label="Go to home page"
          className="flex shrink-0 scale-[0.7] sm:scale-100 origin-left -mr-3 sm:mr-0"
          style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer' }}
        >
          <PegasusSprite scale={3} />
        </button>
      ) : (
        <div aria-hidden="true" />
      )}
      <div className="flex flex-nowrap items-center gap-1 sm:gap-1.5 min-w-0">
        {NAV_LINKS.map((l, i) => {
          const swatch = NAV_PALETTE[i % NAV_PALETTE.length];
          const isActive = active === l;
          return (
            <button
              key={l}
              type="button"
              onClick={() => onTabChange?.(l)}
              className="font-pixel nav-btn shrink-0 whitespace-nowrap lowercase text-[8px] sm:text-[11px] px-1.5 py-1 sm:px-2.5 sm:py-1.5"
              style={{
                background: swatch.bg,
                color: swatch.fg,
                border: 'none',
                cursor: 'pointer',
                boxShadow: isActive ? `inset 0 0 0 2px ${accent}, 2px 2px 0 0 ${accent}` : `inset 0 0 0 2px ${accent}`,
                letterSpacing: '0.04em',
                fontWeight: isActive ? 700 : 400,
                transform: isActive ? 'translate(-1px, -1px)' : 'none',
              }}
            >
              {l}
            </button>
          );
        })}
        <button
          type="button"
          title="accessibility settings"
          aria-label="Open accessibility settings"
          onClick={onOpenAccessibility}
          className="font-pixel shrink-0 grid place-items-center w-6 h-6 sm:w-7 sm:h-7 text-[11px] sm:text-xs ml-0.5"
          style={{
            background: '#fff',
            color: accent,
            border: 'none',
            cursor: 'pointer',
            boxShadow: `inset 0 0 0 2px ${accent}`,
          }}
        >
          ♿
        </button>
      </div>
    </div>
  );
}
