/**
 * The app's icon set, drawn from the design's own paths.
 *
 * These were expo-symbols before, which resolves to SF Symbols on iOS and
 * Material Symbols on Android — two different sets, neither of them the one in
 * the design, and filled where the design is stroked. One vector set renders
 * identically on both and matches the drawing.
 */
import Svg, { Circle, Path, Rect } from 'react-native-svg';

export type IconName =
  | 'home'
  | 'document'
  | 'knowledge'
  | 'scales'
  | 'chat'
  | 'phone'
  | 'video'
  | 'search'
  | 'bell'
  | 'heart'
  | 'bookmark'
  | 'bookmarkFilled'
  | 'chevronRight'
  | 'chevronLeft'
  | 'arrowRight'
  | 'check'
  | 'sort'
  | 'shieldCheck'
  | 'plusCircle'
  | 'pencil'
  | 'help'
  | 'settings'
  | 'logout'
  | 'paperclip'
  | 'arrowUp'
  | 'mic'
  | 'micOff'
  | 'videoOff'
  | 'flipCamera'
  | 'callEnd'
  | 'warning'
  | 'close'
  | 'star'
  | 'lock'
  | 'mail'
  | 'eye'
  | 'eyeOff'
  | 'trash'
  | 'person'
  | 'clock'
  | 'share'
  | 'camera'
  | 'image'
  | 'link'
  | 'externalLink'
  | 'wallet'
  | 'card'
  | 'qr'
  | 'bolt'
  | 'wifiOff'
  | 'book'
  | 'upload'
  | 'hash'
  | 'bank';

export interface IconProps {
  name: IconName;
  size?: number;
  color: string;
  strokeWidth?: number;
  /** Solid, for a saved heart: on and off must differ by more than colour. */
  filled?: boolean;
}

export function Icon({ name, size = 24, color, strokeWidth = 2, filled = false }: IconProps) {
  const stroke = {
    stroke: color,
    strokeWidth,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    fill: filled ? color : 'none',
  };

  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" style={{ flexShrink: 0 }}>
      {name === 'home' && (
        <>
          <Path d="M3 11l9-8 9 8" {...stroke} />
          <Path d="M5 10v10h5v-6h4v6h5V10" {...stroke} />
        </>
      )}
      {name === 'document' && (
        <>
          <Path d="M7 3h7l5 5v13H7z" {...stroke} />
          <Path d="M14 3v5h5" {...stroke} />
          <Path d="M10 13h6M10 17h6" {...stroke} />
        </>
      )}
      {name === 'knowledge' && (
        <>
          <Path d="M4 5c3-1 6-1 8 1 2-2 5-2 8-1v14c-3-1-6-1-8 1-2-2-5-2-8-1z" {...stroke} />
          <Path d="M12 6v14" {...stroke} />
        </>
      )}
      {name === 'scales' && (
        <>
          <Path d="M12 3v18M6 21h12M5 7h14" {...stroke} />
          <Path d="M5 7l-3 7a3.5 3.5 0 007 0zM19 7l-3 7a3.5 3.5 0 007 0z" {...stroke} />
        </>
      )}
      {name === 'chat' && <Path d="M4 5h16v11H9l-5 4z" {...stroke} />}
      {name === 'phone' && (
        <Path
          d="M5 4h4l2 5-2.5 1.5a11 11 0 005 5L15 13l5 2v4a2 2 0 01-2 2A16 16 0 013 6a2 2 0 012-2z"
          {...stroke}
        />
      )}
      {name === 'video' && (
        <>
          <Rect x="3" y="6" width="13" height="12" rx="2" {...stroke} />
          <Path d="M16 10l5-3v10l-5-3z" {...stroke} />
        </>
      )}
      {name === 'search' && (
        <>
          <Circle cx="11" cy="11" r="6.5" {...stroke} />
          <Path d="M16 16l5 5" {...stroke} />
        </>
      )}
      {name === 'bell' && (
        <>
          <Path d="M6 17V11a6 6 0 0112 0v6l2 2H4z" {...stroke} />
          <Path d="M10 21h4" {...stroke} />
        </>
      )}
      {name === 'heart' && (
        <Path d="M12 20s-7-4.5-7-10a4 4 0 017-2.5A4 4 0 0119 10c0 5.5-7 10-7 10z" {...stroke} />
      )}
      {name === 'bookmark' && (
        <>
          <Path d="M6 3h12v18l-3-2-3 2-3-2-3 2z" {...stroke} />
          <Path d="M9 8h6M9 12h6" {...stroke} />
        </>
      )}
      {name === 'bookmarkFilled' && (
        <Path d="M6 3h12v18l-6-4-6 4z" fill={color} stroke={color} strokeWidth={strokeWidth} strokeLinejoin="round" />
      )}
      {name === 'chevronRight' && <Path d="M9 5l7 7-7 7" {...stroke} />}
      {name === 'chevronLeft' && <Path d="M15 5l-7 7 7 7" {...stroke} />}
      {name === 'arrowRight' && <Path d="M5 12h14M13 6l6 6-6 6" {...stroke} />}
      {name === 'check' && <Path d="M5 12l5 5 9-10" {...stroke} />}
      {name === 'sort' && <Path d="M4 7h16M7 12h10M10 17h4" {...stroke} />}
      {name === 'shieldCheck' && (
        <>
          <Path d="M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z" {...stroke} />
          <Path d="M8.5 12l2.5 2.5 4.5-5" {...stroke} />
        </>
      )}
      {name === 'plusCircle' && (
        <>
          <Circle cx="12" cy="12" r="9" {...stroke} />
          <Path d="M9 12h6M12 9v6" {...stroke} />
        </>
      )}
      {name === 'pencil' && <Path d="M4 20h4L19 9l-4-4L4 16z" {...stroke} />}
      {name === 'help' && (
        <>
          <Circle cx="12" cy="12" r="9" {...stroke} />
          <Path d="M9.5 9.5a2.5 2.5 0 114 2c-1 .8-1.5 1.2-1.5 2.5M12 17h.01" {...stroke} />
        </>
      )}
      {name === 'settings' && (
        <>
          <Circle cx="12" cy="12" r="3" {...stroke} />
          <Path
            d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"
            {...stroke}
          />
        </>
      )}
      {name === 'logout' && (
        <>
          <Path d="M10 4H5v16h5" {...stroke} />
          <Path d="M14 8l4 4-4 4M18 12H9" {...stroke} />
        </>
      )}
      {name === 'paperclip' && (
        <Path d="M20 11l-8 8a5 5 0 01-7-7l9-9a3.5 3.5 0 015 5l-9 9a2 2 0 01-3-3l8-8" {...stroke} />
      )}
      {name === 'arrowUp' && <Path d="M12 19V5M6 11l6-6 6 6" {...stroke} />}
      {name === 'mic' && (
        <>
          <Rect x="9" y="3" width="6" height="11" rx="3" {...stroke} />
          <Path d="M5 11a7 7 0 0014 0M12 18v3" {...stroke} />
        </>
      )}
      {name === 'micOff' && (
        <>
          <Path d="M9 9v2a3 3 0 004.5 2.6M15 11V6a3 3 0 00-5.8-1" {...stroke} />
          <Path d="M5 11a7 7 0 0010.9 5.8M19 11a7 7 0 01-.6 2.8M12 18v3" {...stroke} />
          <Path d="M4 3l16 18" {...stroke} />
        </>
      )}
      {name === 'videoOff' && (
        <>
          <Path d="M16 10l5-3v10l-5-3" {...stroke} />
          <Path d="M14 6H5a2 2 0 00-2 2v8a2 2 0 002 2h9a2 2 0 002-2v-1" {...stroke} />
          <Path d="M4 3l16 18" {...stroke} />
        </>
      )}
      {name === 'flipCamera' && (
        <>
          <Path d="M3 9a2 2 0 012-2h2l1.5-2h7L17 7h2a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2z" {...stroke} />
          <Path d="M9.5 13a2.5 2.5 0 014.2-1.8M14.5 13a2.5 2.5 0 01-4.2 1.8" {...stroke} />
        </>
      )}
      {name === 'close' && <Path d="M6 6l12 12M18 6L6 18" {...stroke} />}
      {name === 'star' && (
        <Path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9L3.5 9.7l5.9-.8z" {...stroke} />
      )}
      {name === 'lock' && (
        <>
          <Rect x="4" y="10" width="16" height="11" rx="2" {...stroke} />
          <Path d="M8 10V7a4 4 0 018 0v3" {...stroke} />
        </>
      )}
      {name === 'mail' && (
        <>
          <Rect x="3" y="5" width="18" height="14" rx="2" {...stroke} />
          <Path d="M3 7l9 6 9-6" {...stroke} />
        </>
      )}
      {name === 'eye' && (
        <>
          <Path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6z" {...stroke} />
          <Circle cx="12" cy="12" r="3" {...stroke} />
        </>
      )}
      {name === 'eyeOff' && (
        <>
          <Path d="M10.6 6.2A9.9 9.9 0 0112 6c6.5 0 10 6 10 6a17 17 0 01-3.2 3.8M6.5 7.6A17 17 0 002 12s3.5 6 10 6a9.8 9.8 0 004-.8" {...stroke} />
          <Path d="M9.9 9.9a3 3 0 004.2 4.2M3 3l18 18" {...stroke} />
        </>
      )}
      {name === 'trash' && (
        <>
          <Path d="M4 7h16M10 7V5h4v2M6 7l1 13h10l1-13" {...stroke} />
          <Path d="M10 11v6M14 11v6" {...stroke} />
        </>
      )}
      {name === 'person' && (
        <>
          <Circle cx="12" cy="8" r="4" {...stroke} />
          <Path d="M4 21a8 8 0 0116 0" {...stroke} />
        </>
      )}
      {name === 'clock' && (
        <>
          <Circle cx="12" cy="12" r="9" {...stroke} />
          <Path d="M12 7v5l3.5 2" {...stroke} />
        </>
      )}
      {name === 'share' && (
        <>
          <Path d="M12 15V3M8 7l4-4 4 4" {...stroke} />
          <Path d="M5 13v6a2 2 0 002 2h10a2 2 0 002-2v-6" {...stroke} />
        </>
      )}
      {name === 'camera' && (
        <>
          <Path d="M3 9a2 2 0 012-2h2l1.5-2h7L17 7h2a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2z" {...stroke} />
          <Circle cx="12" cy="13" r="3.5" {...stroke} />
        </>
      )}
      {name === 'image' && (
        <>
          <Rect x="3" y="5" width="18" height="14" rx="2" {...stroke} />
          <Circle cx="8.5" cy="10" r="1.5" {...stroke} />
          <Path d="M5 17l5-5 4 4 2-2 3 3" {...stroke} />
        </>
      )}
      {name === 'link' && (
        <>
          <Path d="M10 13a4 4 0 006 .5l2-2a4 4 0 00-5.7-5.7l-1 1" {...stroke} />
          <Path d="M14 11a4 4 0 00-6-.5l-2 2A4 4 0 0011.7 18l1-1" {...stroke} />
        </>
      )}
      {name === 'externalLink' && (
        <>
          <Path d="M14 4h6v6" {...stroke} />
          <Path d="M20 4l-9 9" {...stroke} />
          <Path d="M18 14v5a1 1 0 01-1 1H5a1 1 0 01-1-1V7a1 1 0 011-1h5" {...stroke} />
        </>
      )}
      {name === 'wallet' && (
        <>
          <Path d="M3 7a2 2 0 012-2h11a2 2 0 012 2v1" {...stroke} />
          <Rect x="3" y="7" width="18" height="12" rx="2" {...stroke} />
          <Path d="M16 13h2" {...stroke} />
        </>
      )}
      {name === 'card' && (
        <>
          <Rect x="3" y="6" width="18" height="12" rx="2" {...stroke} />
          <Path d="M3 10h18M7 15h3" {...stroke} />
        </>
      )}
      {name === 'qr' && (
        <>
          <Rect x="4" y="4" width="6" height="6" rx="1" {...stroke} />
          <Rect x="14" y="4" width="6" height="6" rx="1" {...stroke} />
          <Rect x="4" y="14" width="6" height="6" rx="1" {...stroke} />
          <Path d="M14 14h3v3M20 14v6h-6" {...stroke} />
        </>
      )}
      {name === 'bolt' && <Path d="M13 3L5 13h6l-1 8 8-10h-6z" {...stroke} />}
      {name === 'wifiOff' && (
        <>
          <Path d="M5 12a10 10 0 0114 0M8.5 15.5a5 5 0 017 0M12 19h.01" {...stroke} />
          <Path d="M3 3l18 18" {...stroke} />
        </>
      )}
      {name === 'book' && (
        <>
          <Path d="M5 4h11a2 2 0 012 2v14H7a2 2 0 01-2-2z" {...stroke} />
          <Path d="M9 8h6M9 12h6" {...stroke} />
        </>
      )}
      {name === 'upload' && (
        <>
          <Path d="M12 16V4M8 8l4-4 4 4" {...stroke} />
          <Path d="M5 16v3a1 1 0 001 1h12a1 1 0 001-1v-3" {...stroke} />
        </>
      )}
      {name === 'hash' && <Path d="M9 4L7 20M17 4l-2 16M4 9h16M3 15h16" {...stroke} />}
      {name === 'bank' && (
        <>
          <Path d="M3 10l9-6 9 6" {...stroke} />
          <Path d="M5 10v9M10 10v9M14 10v9M19 10v9M3 20h18" {...stroke} />
        </>
      )}
      {name === 'warning' && (
        <>
          <Path d="M12 4l9 16H3z" {...stroke} />
          <Path d="M12 10v4M12 17h.01" {...stroke} />
        </>
      )}
      {name === 'callEnd' && (
        <Path
          d="M3 14c5-4 13-4 18 0l-1.5 2.5-4-1-.5-2.5a11 11 0 00-6 0L8.5 15.5l-4 1z"
          {...stroke}
        />
      )}
    </Svg>
  );
}
