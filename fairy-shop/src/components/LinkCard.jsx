import { useState } from 'react';
import { Link } from 'react-router-dom';
import { HoverSparkles } from './HoverSparkles';
import { trackEvent } from '../utils/analytics';

export const LinkCard = ({ link, index, currentTheme, className = '', allowSubtitleWrap = false }) => {
  const [isHovering, setIsHovering] = useState(false);

  const getCardClassName = () => {
    const baseClass = 'relative isolate block group rise-in';
    if (currentTheme?.id === 'glitterGroovyRainbow') {
      return `${baseClass} rainbow-glow-card`;
    }
    return baseClass;
  };

  const CardLink = link.to ? Link : 'a';
  const linkProps = link.to ? { to: link.to } : { href: link.url, target: '_blank', rel: 'noopener noreferrer' };

  return (
    <CardLink
      {...linkProps}
      onClick={() => {
        trackEvent(link.trackEvent || 'social_link_clicked', {
          link_label: link.label,
          link_url: link.url ?? link.to,
          link_platform: link.label.toLowerCase().replace(/ /g, '_'),
        });
      }}
      className={`${getCardClassName()} ${className}`}
      style={{ '--d': `${150 + index * 80}ms` }}
      onMouseEnter={() => setIsHovering(true)}
      onMouseLeave={() => setIsHovering(false)}
    >
      <HoverSparkles currentTheme={currentTheme} isHovering={isHovering} />

      <div
        className={`link-card relative p-3 ${allowSubtitleWrap ? 'min-h-[6rem]' : 'h-24'} w-full${currentTheme?.id === 'midnightVelvetMeadow' ? ' midnight-theme' : ''}`}
        style={{
          borderRadius: '2rem',
          backgroundColor: currentTheme?.id === 'midnightVelvetMeadow' ? 'rgba(42, 16, 53, 0.5)' : 'rgba(255, 255, 255, 0.5)',
          boxShadow: `0 0 16px ${currentTheme?.colors.accentPrimary}40, 0 0 32px ${currentTheme?.colors.accentSecondary}20`,
        }}
      >
        <div className="link-card-shine-wrapper">
          <div className="link-card-shine" />
        </div>

        <div className="flex items-center gap-4 h-full">
          <div
            className="floaty w-16 h-16 rounded-2xl flex items-center justify-center text-3xl flex-shrink-0"
            style={{
              background: `${link.color}20`,
              '--float-y': '-6px',
              '--float-r': '4deg',
              '--float-t': `${6 + (index % 3) * 0.8}s`,
              '--float-d': `${index * -1.7}s`,
            }}
          >
            {link.emoji}
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="text-lg sm:text-xl md:text-2xl font-semibold gradient-text font-bonbon tracking-wider">
              {link.label}
              {link.labelSuffix && (
                <div className="text-xs font-normal tracking-wider opacity-80">
                  {link.labelSuffix}
                </div>
              )}
            </h3>
            <p className={`text-sm ${allowSubtitleWrap ? '' : 'truncate'}`} style={{ color: 'var(--text-secondary)' }}>
              {link.subtitle}
            </p>
          </div>
        </div>
      </div>
    </CardLink>
  );
};
