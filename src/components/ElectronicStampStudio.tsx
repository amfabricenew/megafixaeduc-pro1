import React from 'react';
import {
  Download,
  Save,
  RotateCcw,
  Trash2,
  Check,
  Stamp,
  Copy,
  FileImage,
  FileCode2,
  Star,
  Plus,
} from 'lucide-react';
import { toast } from 'react-hot-toast';
import { apiFetch } from '../utils/api';
import { useConfirm } from '../contexts/ConfirmContext';
import {
  STAMP_INK_COLORS,
  STAMP_TEMPLATES,
  STAMP_TEXT_PRESETS,
  StampBorderWeight,
  StampConfig,
  StampEmblem,
  StampFontFamily,
  StampTemplateId,
  buildStampSvgMarkup,
  createDefaultStampConfig,
  downloadDataUrl,
  downloadSvgFile,
  getBorderStroke,
  getStampDimensions,
  getStampFontStack,
  renderStampToPngDataUrl,
} from '../utils/stampRenderer';

interface SavedStamp {
  id: number;
  nom: string;
  template: StampTemplateId;
  color: string;
  config: StampConfig | null;
  image_data: string;
  is_default: boolean;
  created_at?: string;
  updated_at?: string;
}

interface ElectronicStampStudioProps {
  schoolInfo?: any;
  onOfficialStampChange?: (imageData: string | null) => void;
}

function fitFontSize(text: string, base: number, maxChars: number, min: number): number {
  const len = Math.max(1, text.length);
  if (len <= maxChars) return base;
  return Math.max(min, base * (maxChars / len));
}

function octagonPoints(cx: number, cy: number, r: number): string {
  const pts: string[] = [];
  for (let i = 0; i < 8; i++) {
    const angle = Math.PI / 8 + (i * Math.PI) / 4;
    pts.push(`${(cx + r * Math.cos(angle)).toFixed(2)},${(cy + r * Math.sin(angle)).toFixed(2)}`);
  }
  return pts.join(' ');
}

function StampEmblemNode({
  emblem,
  cx,
  cy,
  color,
  size,
  logoDataUrl,
}: {
  emblem: StampEmblem;
  cx: number;
  cy: number;
  color: string;
  size: number;
  logoDataUrl?: string;
}) {
  if (emblem === 'none') return null;

  if (emblem === 'logo' && logoDataUrl && /^data:image\/(png|jpeg|jpg|webp|gif);base64,/i.test(logoDataUrl)) {
    const half = size * 0.9;
    return (
      <g opacity={0.88}>
        <image
          href={logoDataUrl}
          x={cx - half}
          y={cy - half}
          width={half * 2}
          height={half * 2}
          preserveAspectRatio="xMidYMid meet"
        />
      </g>
    );
  }

  if (emblem === 'star') {
    const outer = size * 0.55;
    const inner = size * 0.23;
    const pts: string[] = [];
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? outer : inner;
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      pts.push(`${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`);
    }
    return <polygon points={pts.join(' ')} fill={color} />;
  }

  if (emblem === 'shield') {
    const s = size * 0.52;
    return (
      <g>
        <path
          d={`M${cx} ${cy - s} L${cx + s * 0.82} ${cy - s * 0.55} V${cy + s * 0.05} C${cx + s * 0.82} ${cy + s * 0.62} ${cx + s * 0.36} ${cy + s * 0.92} ${cx} ${cy + s * 1.05} C${cx - s * 0.36} ${cy + s * 0.92} ${cx - s * 0.82} ${cy + s * 0.62} ${cx - s * 0.82} ${cy + s * 0.05} V${cy - s * 0.55} Z`}
          fill="none"
          stroke={color}
          strokeWidth={2.2}
        />
        <path
          d={`M${cx} ${cy - s * 0.42} L${cx + s * 0.25} ${cy + s * 0.08} L${cx} ${cy + s * 0.48} L${cx - s * 0.25} ${cy + s * 0.08} Z`}
          fill={color}
          opacity={0.85}
        />
      </g>
    );
  }

  if (emblem === 'book') {
    const w = size * 0.65;
    const h = size * 0.45;
    return (
      <g stroke={color} strokeWidth={2} fill="none" strokeLinejoin="round">
        <path d={`M${cx} ${cy - h * 0.3} C${cx - w * 0.4} ${cy - h * 0.65} ${cx - w} ${cy - h * 0.45} ${cx - w} ${cy - h * 0.2} V${cy + h * 0.65} C${cx - w} ${cy + h * 0.4} ${cx - w * 0.4} ${cy + h * 0.25} ${cx} ${cy + h * 0.6}`} />
        <path d={`M${cx} ${cy - h * 0.3} C${cx + w * 0.4} ${cy - h * 0.65} ${cx + w} ${cy - h * 0.45} ${cx + w} ${cy - h * 0.2} V${cy + h * 0.65} C${cx + w} ${cy + h * 0.4} ${cx + w * 0.4} ${cy + h * 0.25} ${cx} ${cy + h * 0.6}`} />
        <line x1={cx} y1={cy - h * 0.3} x2={cx} y2={cy + h * 0.6} />
      </g>
    );
  }

  if (emblem === 'laurel') {
    return (
      <g stroke={color} strokeWidth={2} fill="none" strokeLinecap="round">
        <path d={`M${cx - size * 0.25} ${cy + size * 0.48} C${cx - size * 0.72} ${cy + size * 0.2} ${cx - size * 0.72} ${cy - size * 0.35} ${cx - size * 0.22} ${cy - size * 0.48}`} />
        <path d={`M${cx + size * 0.25} ${cy + size * 0.48} C${cx + size * 0.72} ${cy + size * 0.2} ${cx + size * 0.72} ${cy - size * 0.35} ${cx + size * 0.22} ${cy - size * 0.48}`} />
        <circle cx={cx} cy={cy} r={size * 0.14} fill={color} stroke="none" />
      </g>
    );
  }

  return null;
}

export function StampSvgPreview({
  config,
  className = '',
  disableInkFilter = false,
}: {
  config: StampConfig;
  className?: string;
  disableInkFilter?: boolean;
}) {
  const rawId = React.useId();
  const uid = rawId.replace(/[^a-zA-Z0-9_-]/g, '');
  const { width, height } = getStampDimensions(config.template);
  const cx = width / 2;
  const cy = height / 2;
  const safeColor = /^#[0-9a-fA-F]{6}$/.test(config.color) ? config.color : '#1D4ED8';
  const stroke = getBorderStroke(config.borderWeight);
  const fontFamily = getStampFontStack(config.font);

  const fmt = (v: string) => {
    const t = String(v || '').trim();
    return config.uppercase ? t.toUpperCase() : t;
  };
  const topText = fmt(config.topText);
  const bottomText = fmt(config.bottomText);
  const c1 = fmt(config.centerLine1);
  const c2 = fmt(config.centerLine2);
  const c3 = fmt(config.centerLine3);
  const ls = Number.isFinite(config.letterSpacing) ? config.letterSpacing : 1.4;
  const rScale = Math.min(1.35, Math.max(0.75, config.ringTextScale || 1));
  const cScale = Math.min(1.35, Math.max(0.75, config.centerTextScale || 1));
  const rot = Math.min(20, Math.max(-20, config.rotation || 0));
  const useInk = config.inkEffect && !disableInkFilter;

  const filterId = `ink-${uid}`;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={`0 0 ${width} ${height}`}
      className={className}
      role="img"
      aria-label={`Aperçu du cachet ${config.name || ''}`}
    >
      <defs>
        {useInk && (
          <filter id={filterId} x="-5%" y="-5%" width="110%" height="110%">
            <feTurbulence type="fractalNoise" baseFrequency="0.65" numOctaves={2} seed={7} result="noise" />
            <feColorMatrix
              type="matrix"
              values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 18 -8"
              in="noise"
              result="maskNoise"
            />
            <feComposite in="SourceGraphic" in2="maskNoise" operator="out" result="distressed" />
            <feBlend in="distressed" in2="SourceGraphic" mode="normal" />
          </filter>
        )}
        {(config.template === 'round_classic' || config.template === 'round_seal') && (
          <>
            <path id={`topArc-${uid}`} d={`M ${cx - 136},${cy} A 136,136 0 1,1 ${cx + 136},${cy}`} />
            <path id={`botArc-${uid}`} d={`M ${cx - 136},${cy} A 136,136 0 1,0 ${cx + 136},${cy}`} />
          </>
        )}
        {config.template === 'oval_admin' && (
          <>
            <path id={`ovalTop-${uid}`} d={`M ${cx - 194},${cy} A 194,100 0 1,1 ${cx + 194},${cy}`} />
            <path id={`ovalBot-${uid}`} d={`M ${cx - 194},${cy} A 194,100 0 1,0 ${cx + 194},${cy}`} />
          </>
        )}
        {config.template === 'octagonal_seal' && (
          <>
            <path id={`octTop-${uid}`} d={`M ${cx - 128},${cy} A 128,128 0 1,1 ${cx + 128},${cy}`} />
            <path id={`octBot-${uid}`} d={`M ${cx - 128},${cy} A 128,128 0 1,0 ${cx + 128},${cy}`} />
          </>
        )}
      </defs>

      <g transform={`rotate(${rot}, ${cx}, ${cy})`} filter={useInk ? `url(#${filterId})` : undefined}>
        {(config.template === 'round_classic' || config.template === 'round_seal') && (
          <>
            {config.template === 'round_seal' ? (
              <>
                <circle cx={cx} cy={cy} r={182} fill="none" stroke={safeColor} strokeWidth={stroke.outer * 1.15} strokeDasharray="10 5" />
                <circle cx={cx} cy={cy} r={166} fill="none" stroke={safeColor} strokeWidth={stroke.inner} />
                <circle cx={cx} cy={cy} r={112} fill="none" stroke={safeColor} strokeWidth={stroke.inner} />
                <circle cx={cx} cy={cy} r={105} fill="none" stroke={safeColor} strokeWidth={stroke.hairline} strokeDasharray="4 3" />
              </>
            ) : (
              <>
                <circle cx={cx} cy={cy} r={178} fill="none" stroke={safeColor} strokeWidth={stroke.outer} />
                <circle cx={cx} cy={cy} r={166} fill="none" stroke={safeColor} strokeWidth={stroke.hairline} />
                <circle cx={cx} cy={cy} r={112} fill="none" stroke={safeColor} strokeWidth={stroke.inner} />
              </>
            )}

            {topText && (
              <text
                fill={safeColor}
                fontFamily={fontFamily}
                fontSize={fitFontSize(topText, 21 * rScale, 26, 12)}
                fontWeight={700}
                letterSpacing={ls}
              >
                <textPath href={`#topArc-${uid}`} startOffset="50%" textAnchor="middle">
                  {topText}
                </textPath>
              </text>
            )}
            {bottomText && (
              <text
                fill={safeColor}
                fontFamily={fontFamily}
                fontSize={fitFontSize(bottomText, 19 * rScale, 26, 11)}
                fontWeight={700}
                letterSpacing={ls}
              >
                <textPath href={`#botArc-${uid}`} startOffset="50%" textAnchor="middle" dominantBaseline="hanging">
                  {bottomText}
                </textPath>
              </text>
            )}
            {config.showSideStars && (
              <>
                <text x={cx - 136} y={cy + 7} fill={safeColor} fontSize={18} textAnchor="middle">★</text>
                <text x={cx + 136} y={cy + 7} fill={safeColor} fontSize={18} textAnchor="middle">★</text>
              </>
            )}

            {config.template === 'round_seal' ? (
              <>
                <rect x={cx - 102} y={cy - 24} width={204} height={48} rx={4} fill="none" stroke={safeColor} strokeWidth={stroke.inner} />
                <StampEmblemNode emblem={config.emblem} cx={cx} cy={cy - 56} color={safeColor} size={26} logoDataUrl={config.logoDataUrl} />
                <text
                  x={cx}
                  y={cy + 9}
                  fill={safeColor}
                  fontFamily={fontFamily}
                  fontSize={fitFontSize(c1, 27 * cScale, 12, 13)}
                  fontWeight={800}
                  textAnchor="middle"
                  letterSpacing={ls * 0.8}
                >
                  {c1}
                </text>
                {c2 && (
                  <text
                    x={cx}
                    y={cy + 48}
                    fill={safeColor}
                    fontFamily={fontFamily}
                    fontSize={fitFontSize(c2, 15 * cScale, 22, 9.5)}
                    fontWeight={700}
                    textAnchor="middle"
                    letterSpacing={ls * 0.4}
                  >
                    {c2}
                  </text>
                )}
                {c3 && (
                  <text
                    x={cx}
                    y={cy + 70}
                    fill={safeColor}
                    fontFamily={fontFamily}
                    fontSize={fitFontSize(c3, 12.5 * cScale, 24, 9)}
                    fontWeight={600}
                    textAnchor="middle"
                  >
                    {c3}
                  </text>
                )}
              </>
            ) : (
              <>
                <StampEmblemNode emblem={config.emblem} cx={cx} cy={cy - 52} color={safeColor} size={26} logoDataUrl={config.logoDataUrl} />
                <line x1={cx - 76} y1={cy - 25} x2={cx + 76} y2={cy - 25} stroke={safeColor} strokeWidth={stroke.hairline} />
                <text
                  x={cx}
                  y={cy + 5}
                  fill={safeColor}
                  fontFamily={fontFamily}
                  fontSize={fitFontSize(c1, 27 * cScale, 12, 13)}
                  fontWeight={800}
                  textAnchor="middle"
                  letterSpacing={ls * 0.7}
                >
                  {c1}
                </text>
                <line x1={cx - 76} y1={cy + 20} x2={cx + 76} y2={cy + 20} stroke={safeColor} strokeWidth={stroke.hairline} />
                {c2 && (
                  <text
                    x={cx}
                    y={cy + 43}
                    fill={safeColor}
                    fontFamily={fontFamily}
                    fontSize={fitFontSize(c2, 15 * cScale, 22, 9.5)}
                    fontWeight={700}
                    textAnchor="middle"
                    letterSpacing={ls * 0.35}
                  >
                    {c2}
                  </text>
                )}
                {c3 && (
                  <text
                    x={cx}
                    y={cy + 65}
                    fill={safeColor}
                    fontFamily={fontFamily}
                    fontSize={fitFontSize(c3, 12.5 * cScale, 24, 9)}
                    fontWeight={600}
                    textAnchor="middle"
                  >
                    {c3}
                  </text>
                )}
              </>
            )}
          </>
        )}

        {config.template === 'oval_admin' && (
          <>
            <ellipse cx={cx} cy={cy} rx={232} ry={136} fill="none" stroke={safeColor} strokeWidth={stroke.outer} />
            <ellipse cx={cx} cy={cy} rx={222} ry={126} fill="none" stroke={safeColor} strokeWidth={stroke.hairline} />
            <ellipse cx={cx} cy={cy} rx={178} ry={86} fill="none" stroke={safeColor} strokeWidth={stroke.inner} />
            {topText && (
              <text
                fill={safeColor}
                fontFamily={fontFamily}
                fontSize={fitFontSize(topText, 19 * rScale, 30, 11)}
                fontWeight={700}
                letterSpacing={ls}
              >
                <textPath href={`#ovalTop-${uid}`} startOffset="50%" textAnchor="middle">
                  {topText}
                </textPath>
              </text>
            )}
            {bottomText && (
              <text
                fill={safeColor}
                fontFamily={fontFamily}
                fontSize={fitFontSize(bottomText, 17 * rScale, 30, 10)}
                fontWeight={700}
                letterSpacing={ls}
              >
                <textPath href={`#ovalBot-${uid}`} startOffset="50%" textAnchor="middle" dominantBaseline="hanging">
                  {bottomText}
                </textPath>
              </text>
            )}
            {config.showSideStars && (
              <>
                <text x={cx - 188} y={cy + 6} fill={safeColor} fontSize={16} textAnchor="middle">★</text>
                <text x={cx + 188} y={cy + 6} fill={safeColor} fontSize={16} textAnchor="middle">★</text>
              </>
            )}
            {config.emblem !== 'none' ? (
              <>
                <StampEmblemNode emblem={config.emblem} cx={cx} cy={cy - 42} color={safeColor} size={22} logoDataUrl={config.logoDataUrl} />
                <text
                  x={cx}
                  y={cy + 6}
                  fill={safeColor}
                  fontFamily={fontFamily}
                  fontSize={fitFontSize(c1, 28 * cScale, 15, 14)}
                  fontWeight={800}
                  textAnchor="middle"
                  letterSpacing={ls * 0.7}
                >
                  {c1}
                </text>
              </>
            ) : (
              <text
                x={cx}
                y={cy - 4}
                fill={safeColor}
                fontFamily={fontFamily}
                fontSize={fitFontSize(c1, 28 * cScale, 15, 14)}
                fontWeight={800}
                textAnchor="middle"
                letterSpacing={ls * 0.7}
              >
                {c1}
              </text>
            )}
            {c2 && (
              <text
                x={cx}
                y={cy + 26}
                fill={safeColor}
                fontFamily={fontFamily}
                fontSize={fitFontSize(c2, 15 * cScale, 28, 10)}
                fontWeight={700}
                textAnchor="middle"
                letterSpacing={ls * 0.35}
              >
                {c2}
              </text>
            )}
            {c3 && (
              <text
                x={cx}
                y={cy + 48}
                fill={safeColor}
                fontFamily={fontFamily}
                fontSize={fitFontSize(c3, 13 * cScale, 28, 9.5)}
                fontWeight={600}
                textAnchor="middle"
              >
                {c3}
              </text>
            )}
          </>
        )}

        {config.template === 'rect_framed' && (
          <>
            <rect x={26} y={34} width={width - 52} height={height - 68} rx={12} fill="none" stroke={safeColor} strokeWidth={stroke.outer} />
            <rect x={38} y={46} width={width - 76} height={height - 92} rx={6} fill="none" stroke={safeColor} strokeWidth={stroke.hairline} />
            <line x1={38} y1={98} x2={width - 38} y2={98} stroke={safeColor} strokeWidth={stroke.inner} />
            <line x1={38} y1={height - 86} x2={width - 38} y2={height - 86} stroke={safeColor} strokeWidth={stroke.inner} />
            {config.showSideStars && (
              <>
                <text x={58} y={79} fill={safeColor} fontSize={14} textAnchor="middle">★</text>
                <text x={width - 58} y={79} fill={safeColor} fontSize={14} textAnchor="middle">★</text>
              </>
            )}
            {topText && (
              <text
                x={cx}
                y={78}
                fill={safeColor}
                fontFamily={fontFamily}
                fontSize={fitFontSize(topText, 18 * rScale, 32, 11)}
                fontWeight={700}
                textAnchor="middle"
                letterSpacing={ls}
              >
                {topText}
              </text>
            )}
            {config.emblem !== 'none' ? (
              <>
                <StampEmblemNode emblem={config.emblem} cx={cx} cy={130} color={safeColor} size={20} logoDataUrl={config.logoDataUrl} />
                <text
                  x={cx}
                  y={176}
                  fill={safeColor}
                  fontFamily={fontFamily}
                  fontSize={fitFontSize(c1, 32 * cScale, 16, 15)}
                  fontWeight={800}
                  textAnchor="middle"
                  letterSpacing={ls * 0.8}
                >
                  {c1}
                </text>
              </>
            ) : (
              <text
                x={cx}
                y={158}
                fill={safeColor}
                fontFamily={fontFamily}
                fontSize={fitFontSize(c1, 32 * cScale, 16, 15)}
                fontWeight={800}
                textAnchor="middle"
                letterSpacing={ls * 0.8}
              >
                {c1}
              </text>
            )}
            {c2 && (
              <text
                x={cx}
                y={198}
                fill={safeColor}
                fontFamily={fontFamily}
                fontSize={fitFontSize(c2, 17 * cScale, 30, 10.5)}
                fontWeight={700}
                textAnchor="middle"
                letterSpacing={ls * 0.4}
              >
                {c2}
              </text>
            )}
            {c3 && (
              <text
                x={cx}
                y={220}
                fill={safeColor}
                fontFamily={fontFamily}
                fontSize={fitFontSize(c3, 14 * cScale, 34, 9.5)}
                fontWeight={600}
                textAnchor="middle"
              >
                {c3}
              </text>
            )}
            {bottomText && (
              <text
                x={cx}
                y={height - 59}
                fill={safeColor}
                fontFamily={fontFamily}
                fontSize={fitFontSize(bottomText, 14 * rScale, 38, 10)}
                fontWeight={700}
                textAnchor="middle"
                letterSpacing={ls * 0.8}
              >
                {bottomText}
              </text>
            )}
          </>
        )}

        {config.template === 'octagonal_seal' && (
          <>
            <polygon points={octagonPoints(cx, cy, 180)} fill="none" stroke={safeColor} strokeWidth={stroke.outer} />
            <polygon points={octagonPoints(cx, cy, 165)} fill="none" stroke={safeColor} strokeWidth={stroke.hairline} />
            <circle cx={cx} cy={cy} r={104} fill="none" stroke={safeColor} strokeWidth={stroke.inner} />
            {topText && (
              <text
                fill={safeColor}
                fontFamily={fontFamily}
                fontSize={fitFontSize(topText, 19 * rScale, 25, 11)}
                fontWeight={700}
                letterSpacing={ls}
              >
                <textPath href={`#octTop-${uid}`} startOffset="50%" textAnchor="middle">
                  {topText}
                </textPath>
              </text>
            )}
            {bottomText && (
              <text
                fill={safeColor}
                fontFamily={fontFamily}
                fontSize={fitFontSize(bottomText, 17 * rScale, 25, 10)}
                fontWeight={700}
                letterSpacing={ls}
              >
                <textPath href={`#octBot-${uid}`} startOffset="50%" textAnchor="middle" dominantBaseline="hanging">
                  {bottomText}
                </textPath>
              </text>
            )}
            {config.showSideStars && (
              <>
                <text x={cx - 128} y={cy + 6} fill={safeColor} fontSize={16} textAnchor="middle">★</text>
                <text x={cx + 128} y={cy + 6} fill={safeColor} fontSize={16} textAnchor="middle">★</text>
              </>
            )}
            <StampEmblemNode emblem={config.emblem} cx={cx} cy={cy - 48} color={safeColor} size={24} logoDataUrl={config.logoDataUrl} />
            <line x1={cx - 70} y1={cy - 22} x2={cx + 70} y2={cy - 22} stroke={safeColor} strokeWidth={stroke.hairline} />
            <text
              x={cx}
              y={cy + 6}
              fill={safeColor}
              fontFamily={fontFamily}
              fontSize={fitFontSize(c1, 25 * cScale, 12, 13)}
              fontWeight={800}
              textAnchor="middle"
              letterSpacing={ls * 0.7}
            >
              {c1}
            </text>
            <line x1={cx - 70} y1={cy + 20} x2={cx + 70} y2={cy + 20} stroke={safeColor} strokeWidth={stroke.hairline} />
            {c2 && (
              <text
                x={cx}
                y={cy + 42}
                fill={safeColor}
                fontFamily={fontFamily}
                fontSize={fitFontSize(c2, 14 * cScale, 22, 9.5)}
                fontWeight={700}
                textAnchor="middle"
              >
                {c2}
              </text>
            )}
            {c3 && (
              <text
                x={cx}
                y={cy + 62}
                fill={safeColor}
                fontFamily={fontFamily}
                fontSize={fitFontSize(c3, 12 * cScale, 22, 9)}
                fontWeight={600}
                textAnchor="middle"
              >
                {c3}
              </text>
            )}
          </>
        )}

        {config.template === 'banner_validation' && (
          <>
            <rect x={42} y={84} width={width - 84} height={height - 168} rx={10} fill="none" stroke={safeColor} strokeWidth={stroke.outer * 1.1} />
            <rect x={52} y={94} width={width - 104} height={height - 188} rx={6} fill="none" stroke={safeColor} strokeWidth={stroke.hairline} />
            {topText && (
              <text
                x={cx}
                y={114}
                fill={safeColor}
                fontFamily={fontFamily}
                fontSize={fitFontSize(topText, 14 * rScale, 36, 9.5)}
                fontWeight={700}
                textAnchor="middle"
                letterSpacing={ls}
              >
                {topText}
              </text>
            )}
            <text
              x={cx}
              y={168}
              fill={safeColor}
              fontFamily={fontFamily}
              fontSize={fitFontSize(c1, 44 * cScale, 12, 20)}
              fontWeight={900}
              textAnchor="middle"
              letterSpacing={Math.max(1.5, ls * 1.6)}
            >
              {c1}
            </text>
            {(c2 || c3) && (
              <text
                x={cx}
                y={198}
                fill={safeColor}
                fontFamily={fontFamily}
                fontSize={fitFontSize([c2, c3].filter(Boolean).join(' · '), 16 * cScale, 32, 10)}
                fontWeight={700}
                textAnchor="middle"
                letterSpacing={ls * 0.5}
              >
                {[c2, c3].filter(Boolean).join(' · ')}
              </text>
            )}
            {bottomText && (
              <text
                x={cx}
                y={218}
                fill={safeColor}
                fontFamily={fontFamily}
                fontSize={fitFontSize(bottomText, 13 * rScale, 40, 9)}
                fontWeight={600}
                textAnchor="middle"
                opacity={0.9}
              >
                {bottomText}
              </text>
            )}
          </>
        )}
      </g>
    </svg>
  );
}

export default function ElectronicStampStudio({ schoolInfo, onOfficialStampChange }: ElectronicStampStudioProps) {
  const confirm = useConfirm();
  const [config, setConfig] = React.useState<StampConfig>(() => createDefaultStampConfig(schoolInfo));
  const [editingStampId, setEditingStampId] = React.useState<number | null>(null);
  const [controlTab, setControlTab] = React.useState<'content' | 'style' | 'library'>('content');
  const [paperMode, setPaperMode] = React.useState<'transparent' | 'white' | 'document'>('white');
  const [savedStamps, setSavedStamps] = React.useState<SavedStamp[]>([]);
  const [loadingLibrary, setLoadingLibrary] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [exporting, setExporting] = React.useState<'png' | 'svg' | null>(null);

  const loadLibrary = React.useCallback(async () => {
    setLoadingLibrary(true);
    try {
      const res = await apiFetch('/api/school-stamps');
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data)) {
        setSavedStamps(data);
      }
    } catch (err) {
      console.error('Error loading stamps:', err);
    } finally {
      setLoadingLibrary(false);
    }
  }, []);

  React.useEffect(() => {
    loadLibrary();
  }, [loadLibrary]);

  // Pre-fill school logo when available if user hasn't picked a saved stamp yet
  React.useEffect(() => {
    if (!editingStampId && schoolInfo?.logo && typeof schoolInfo.logo === 'string' && schoolInfo.logo.startsWith('data:image/')) {
      setConfig(prev => (prev.logoDataUrl ? prev : { ...prev, logoDataUrl: schoolInfo.logo }));
    }
  }, [schoolInfo?.logo, editingStampId]);

  const updateField = <K extends keyof StampConfig>(key: K, value: StampConfig[K]) => {
    setConfig(prev => ({ ...prev, [key]: value }));
  };

  const applyTemplate = (templateId: StampTemplateId) => {
    const preset = STAMP_TEMPLATES.find(t => t.id === templateId);
    if (!preset) return;
    setConfig(prev => ({
      ...prev,
      template: templateId,
      showSideStars: preset.defaults.showSideStars ?? prev.showSideStars,
      emblem: preset.defaults.emblem ?? prev.emblem,
      rotation: preset.defaults.rotation ?? 0,
    }));
  };

  const handleSave = async (setAsDefault: boolean) => {
    const name = config.name.trim();
    if (!name) {
      toast.error('Veuillez donner un nom à ce cachet');
      return;
    }
    setSaving(true);
    try {
      let imageData = await renderStampToPngDataUrl(config, 2.0);
      if (imageData.length > 1_800_000) {
        imageData = await renderStampToPngDataUrl(config, 1.5);
      }
      if (imageData.length > 1_800_000) {
        imageData = await renderStampToPngDataUrl(config, 1.0);
      }

      // Never duplicate the school's full base64 logo inside config_json;
      // it is already stored in school_info.logo and baked into image_data.
      const { logoDataUrl: _omittedLogo, ...compactConfig } = config;

      const isUpdate = Boolean(editingStampId);
      const url = isUpdate ? `/api/school-stamps/${editingStampId}` : '/api/school-stamps';
      const method = isUpdate ? 'PUT' : 'POST';

      const res = await apiFetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nom: name,
          template: config.template,
          color: config.color,
          config: compactConfig,
          image_data: imageData,
          setAsDefault,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "Impossible d'enregistrer le cachet");
      }

      if (!isUpdate && data.id) {
        setEditingStampId(Number(data.id));
      }
      if (setAsDefault) {
        onOfficialStampChange?.(imageData);
        window.dispatchEvent(new CustomEvent('schoolInfoChanged'));
      }
      toast.success(
        setAsDefault
          ? 'Cachet enregistré et défini comme cachet officiel'
          : isUpdate
          ? 'Cachet mis à jour dans la bibliothèque'
          : 'Cachet ajouté à votre bibliothèque'
      );
      await loadLibrary();
    } catch (err: any) {
      toast.error(err?.message || "Erreur lors de l'enregistrement");
    } finally {
      setSaving(false);
    }
  };

  const handleSetDefault = async (stamp: SavedStamp) => {
    try {
      const res = await apiFetch(`/api/school-stamps/${stamp.id}/set-default`, { method: 'POST' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Erreur');
      onOfficialStampChange?.(stamp.image_data);
      window.dispatchEvent(new CustomEvent('schoolInfoChanged'));
      toast.success(`« ${stamp.nom} » est désormais le cachet officiel`);
      await loadLibrary();
    } catch (err: any) {
      toast.error(err?.message || "Impossible d'activer ce cachet");
    }
  };

  const handleDeleteStamp = async (stamp: SavedStamp) => {
    const ok = await confirm({
      title: 'Supprimer ce cachet',
      message: `Voulez-vous supprimer définitivement « ${stamp.nom} » ?`,
      confirmText: 'Supprimer',
      variant: 'danger',
    });
    if (!ok) return;
    try {
      const res = await apiFetch(`/api/school-stamps/${stamp.id}`, { method: 'DELETE' });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Erreur suppression');
      }
      if (editingStampId === stamp.id) setEditingStampId(null);
      if (stamp.is_default) {
        onOfficialStampChange?.(null);
        window.dispatchEvent(new CustomEvent('schoolInfoChanged'));
      }
      toast.success('Cachet supprimé');
      await loadLibrary();
    } catch (err: any) {
      toast.error(err?.message || 'Erreur lors de la suppression');
    }
  };

  const handleLoadStampForEdit = (stamp: SavedStamp, duplicate = false) => {
    if (!stamp.config) return;
    const schoolLogo =
      schoolInfo?.logo && typeof schoolInfo.logo === 'string' && schoolInfo.logo.startsWith('data:image/')
        ? schoolInfo.logo
        : undefined;
    setConfig({
      ...createDefaultStampConfig(schoolInfo),
      ...stamp.config,
      logoDataUrl: stamp.config.logoDataUrl || schoolLogo,
      name: duplicate ? `${stamp.nom} (copie)` : stamp.nom,
    });
    setEditingStampId(duplicate ? null : stamp.id);
    setControlTab('content');
    toast.success(duplicate ? 'Cachet dupliqué dans l\'éditeur' : `« ${stamp.nom} » chargé pour édition`);
  };

  const handleDownloadPng = async () => {
    setExporting('png');
    try {
      const pngDataUrl = await renderStampToPngDataUrl(config, 3);
      const safeName = (config.name || 'cachet').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'cachet';
      downloadDataUrl(pngDataUrl, `${safeName}.png`);
      toast.success('Cachet PNG transparent téléchargé');
    } catch (err: any) {
      toast.error(err?.message || "Erreur lors de l'export PNG");
    } finally {
      setExporting(null);
    }
  };

  const handleDownloadSvg = () => {
    setExporting('svg');
    try {
      const svgMarkup = buildStampSvgMarkup(config, 'download');
      const safeName = (config.name || 'cachet').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'cachet';
      downloadSvgFile(svgMarkup, `${safeName}.svg`);
      toast.success('Cachet SVG vectoriel téléchargé');
    } catch (err: any) {
      toast.error(err?.message || "Erreur lors de l'export SVG");
    } finally {
      setExporting(null);
    }
  };

  const handleReset = () => {
    setEditingStampId(null);
    setConfig(createDefaultStampConfig(schoolInfo));
  };

  const currentTemplateMeta = STAMP_TEMPLATES.find(t => t.id === config.template) || STAMP_TEMPLATES[0];
  const hasCircularText =
    config.template === 'round_classic' ||
    config.template === 'round_seal' ||
    config.template === 'oval_admin' ||
    config.template === 'octagonal_seal';

  return (
    <div className="space-y-6">
      {/* Header strip */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <h2 className="text-xl font-semibold text-slate-900 tracking-tight">Studio de cachet électronique</h2>
          <p className="text-sm text-slate-600 mt-1">
            Choisissez un modèle préconçu, personnalisez les textes et la couleur d&apos;encre, puis exportez en PNG transparent ou définissez-le comme cachet officiel.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleReset}
            className="px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <RotateCcw size={15} />
            <span>Nouveau / Réinitialiser</span>
          </button>
        </div>
      </div>

      {/* Main 2-column studio */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Controls */}
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl overflow-hidden">
          {/* Segmented control tabs */}
          <div className="p-2 border-b border-slate-200 bg-slate-50">
            <div className="grid grid-cols-3 gap-1 bg-slate-200/70 p-1 rounded-lg">
              <button
                type="button"
                onClick={() => setControlTab('content')}
                className={`py-2 px-3 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                  controlTab === 'content' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Modèles &amp; Textes
              </button>
              <button
                type="button"
                onClick={() => setControlTab('style')}
                className={`py-2 px-3 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                  controlTab === 'style' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Style &amp; Couleur
              </button>
              <button
                type="button"
                onClick={() => setControlTab('library')}
                className={`py-2 px-3 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                  controlTab === 'library' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Bibliothèque ({savedStamps.length})
              </button>
            </div>
          </div>

          <div className="p-5 space-y-6">
            {controlTab === 'content' && (
              <>
                {/* Template selector */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-slate-900">1. Format préconçu</h3>
                    <span className="text-xs text-slate-500">{currentTemplateMeta.description}</span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {STAMP_TEMPLATES.map(tpl => {
                      const active = config.template === tpl.id;
                      const thumbConfig: StampConfig = {
                        ...config,
                        template: tpl.id,
                        topText: schoolInfo?.nom ? String(schoolInfo.nom).slice(0, 22) : 'ÉTABLISSEMENT',
                        bottomText: 'ADMINISTRATION',
                        centerLine1: tpl.defaults.centerLine1 || 'LE FONDÉ',
                        centerLine2: tpl.defaults.centerLine2 || '',
                        centerLine3: '',
                        rotation: tpl.defaults.rotation ?? 0,
                        emblem: tpl.defaults.emblem ?? 'none',
                        showSideStars: tpl.defaults.showSideStars ?? false,
                        inkEffect: false,
                      };
                      return (
                        <button
                          key={tpl.id}
                          type="button"
                          onClick={() => applyTemplate(tpl.id)}
                          className={`group p-2.5 rounded-lg border text-left transition-colors ${
                            active
                              ? 'border-slate-900 bg-slate-50'
                              : 'border-slate-200 hover:border-slate-300 bg-white'
                          }`}
                        >
                          <div className="h-16 flex items-center justify-center mb-1.5">
                            <StampSvgPreview config={thumbConfig} className="max-h-full max-w-full" disableInkFilter />
                          </div>
                          <p className={`text-xs font-semibold truncate ${active ? 'text-slate-900' : 'text-slate-700'}`}>
                            {tpl.label}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Quick text presets */}
                <div className="space-y-2 pt-4 border-t border-slate-100">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-slate-900">2. Textes du cachet</h3>
                    <span className="text-xs text-slate-500">Modèles rapides</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {STAMP_TEXT_PRESETS.map(preset => (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() =>
                          setConfig(prev => ({
                            ...prev,
                            name: preset.values.name,
                            centerLine1: preset.values.centerLine1,
                            centerLine2: preset.values.centerLine2,
                          }))
                        }
                        className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap"
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Text fields */}
                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-700">Nom du cachet (pour votre bibliothèque)</label>
                    <input
                      type="text"
                      value={config.name}
                      onChange={e => updateField('name', e.target.value)}
                      maxLength={80}
                      placeholder="Ex: Cachet officiel du Fondé"
                      className="w-full px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-400"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-slate-700">
                        {hasCircularText ? 'Texte circulaire (haut)' : 'Mention supérieure'}
                      </label>
                      <input
                        type="text"
                        value={config.topText}
                        onChange={e => updateField('topText', e.target.value)}
                        maxLength={54}
                        placeholder="Nom de l'établissement"
                        className="w-full px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-400"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-slate-700">
                        {hasCircularText ? 'Texte circulaire (bas)' : 'Mention inférieure'}
                      </label>
                      <input
                        type="text"
                        value={config.bottomText}
                        onChange={e => updateField('bottomText', e.target.value)}
                        maxLength={48}
                        placeholder="Ville, pays ou contact"
                        className="w-full px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-400"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-700">Texte central principal</label>
                    <input
                      type="text"
                      value={config.centerLine1}
                      onChange={e => updateField('centerLine1', e.target.value)}
                      maxLength={28}
                      placeholder="Ex: LE FONDÉ, DIRECTION, PAYÉ"
                      className="w-full px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-400 font-medium"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-slate-700">Sous-titre central</label>
                      <input
                        type="text"
                        value={config.centerLine2}
                        onChange={e => updateField('centerLine2', e.target.value)}
                        maxLength={36}
                        placeholder="Ex: Direction Générale"
                        className="w-full px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-400"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-slate-700">Date ou référence</label>
                      <input
                        type="text"
                        value={config.centerLine3}
                        onChange={e => updateField('centerLine3', e.target.value)}
                        maxLength={30}
                        placeholder="Ex: 2026 - 2027"
                        className="w-full px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-400 tabular-nums"
                      />
                    </div>
                  </div>
                </div>
              </>
            )}

            {controlTab === 'style' && (
              <div className="space-y-6">
                {/* Color picker */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-slate-900">Couleur d&apos;encre</h3>
                    <span className="text-xs font-mono text-slate-500 tabular-nums">{config.color.toUpperCase()}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    {STAMP_INK_COLORS.map(c => {
                      const active = config.color.toLowerCase() === c.value.toLowerCase();
                      return (
                        <button
                          key={c.value}
                          type="button"
                          onClick={() => updateField('color', c.value)}
                          title={c.name}
                          aria-label={c.name}
                          className={`w-9 h-9 rounded-full flex items-center justify-center transition-transform hover:scale-105 ${
                            active ? 'ring-2 ring-offset-2 ring-slate-900' : 'border border-slate-200'
                          }`}
                          style={{ backgroundColor: c.value }}
                        >
                          {active && <Check size={16} className="text-white" />}
                        </button>
                      );
                    })}
                    <label
                      className="flex items-center gap-2 px-3 h-9 border border-slate-200 rounded-full text-xs font-medium text-slate-700 cursor-pointer hover:bg-slate-50"
                      title="Choisir une couleur personnalisée"
                    >
                      <input
                        type="color"
                        value={config.color}
                        onChange={e => updateField('color', e.target.value)}
                        className="w-5 h-5 rounded cursor-pointer border-0 bg-transparent p-0"
                      />
                      <span>Libre</span>
                    </label>
                  </div>
                </div>

                {/* Font & Border */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-slate-100">
                  <div className="space-y-2">
                    <label className="text-xs font-semibold text-slate-700">Police</label>
                    <div className="grid grid-cols-3 gap-1 bg-slate-100 p-1 rounded-lg">
                      {([
                        { id: 'serif', label: 'Officiel' },
                        { id: 'sans', label: 'Moderne' },
                        { id: 'mono', label: 'Admin' },
                      ] as { id: StampFontFamily; label: string }[]).map(f => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => updateField('font', f.id)}
                          className={`py-1.5 text-xs font-semibold rounded-md transition-colors ${
                            config.font === f.id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-semibold text-slate-700">Épaisseur des bordures</label>
                    <div className="grid grid-cols-3 gap-1 bg-slate-100 p-1 rounded-lg">
                      {([
                        { id: 'fine', label: 'Fine' },
                        { id: 'standard', label: 'Standard' },
                        { id: 'bold', label: 'Épaisse' },
                      ] as { id: StampBorderWeight; label: string }[]).map(w => (
                        <button
                          key={w.id}
                          type="button"
                          onClick={() => updateField('borderWeight', w.id)}
                          className={`py-1.5 text-xs font-semibold rounded-md transition-colors ${
                            config.borderWeight === w.id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {w.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Emblem */}
                <div className="space-y-2 pt-4 border-t border-slate-100">
                  <label className="text-xs font-semibold text-slate-700">Symbole central</label>
                  <div className="flex flex-wrap gap-1.5">
                    {([
                      { id: 'none', label: 'Aucun' },
                      { id: 'star', label: 'Étoile' },
                      { id: 'shield', label: 'Bouclier' },
                      { id: 'book', label: 'Livre' },
                      { id: 'laurel', label: 'Laurier' },
                      ...(config.logoDataUrl ? [{ id: 'logo', label: 'Logo école' }] : []),
                    ] as { id: StampEmblem; label: string }[]).map(em => (
                      <button
                        key={em.id}
                        type="button"
                        onClick={() => updateField('emblem', em.id)}
                        className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors ${
                          config.emblem === em.id
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        {em.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Sliders */}
                <div className="space-y-4 pt-4 border-t border-slate-100">
                  <div className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-semibold text-slate-700">Taille du texte circulaire / bordure</span>
                      <span className="font-mono text-slate-500 tabular-nums">{Math.round(config.ringTextScale * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0.75}
                      max={1.3}
                      step={0.05}
                      value={config.ringTextScale}
                      onChange={e => updateField('ringTextScale', Number(e.target.value))}
                      className="w-full accent-slate-900"
                    />
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-semibold text-slate-700">Taille du texte central</span>
                      <span className="font-mono text-slate-500 tabular-nums">{Math.round(config.centerTextScale * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0.75}
                      max={1.3}
                      step={0.05}
                      value={config.centerTextScale}
                      onChange={e => updateField('centerTextScale', Number(e.target.value))}
                      className="w-full accent-slate-900"
                    />
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-semibold text-slate-700">Espacement des lettres</span>
                      <span className="font-mono text-slate-500 tabular-nums">{config.letterSpacing.toFixed(1)}px</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={3.5}
                      step={0.2}
                      value={config.letterSpacing}
                      onChange={e => updateField('letterSpacing', Number(e.target.value))}
                      className="w-full accent-slate-900"
                    />
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-semibold text-slate-700">Inclinaison du cachet</span>
                      <span className="font-mono text-slate-500 tabular-nums">{config.rotation}°</span>
                    </div>
                    <input
                      type="range"
                      min={-20}
                      max={20}
                      step={1}
                      value={config.rotation}
                      onChange={e => updateField('rotation', Number(e.target.value))}
                      className="w-full accent-slate-900"
                    />
                  </div>
                </div>

                {/* Toggles */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-4 border-t border-slate-100">
                  <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={config.inkEffect}
                      onChange={e => updateField('inkEffect', e.target.checked)}
                      className="rounded border-slate-300 text-slate-900 focus:ring-slate-900"
                    />
                    <span>Effet encre réaliste</span>
                  </label>
                  <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={config.showSideStars}
                      onChange={e => updateField('showSideStars', e.target.checked)}
                      className="rounded border-slate-300 text-slate-900 focus:ring-slate-900"
                    />
                    <span>Étoiles latérales</span>
                  </label>
                  <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={config.uppercase}
                      onChange={e => updateField('uppercase', e.target.checked)}
                      className="rounded border-slate-300 text-slate-900 focus:ring-slate-900"
                    />
                    <span>Tout en majuscules</span>
                  </label>
                </div>
              </div>
            )}

            {controlTab === 'library' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-slate-900">Cachets enregistrés</h3>
                  <button
                    type="button"
                    onClick={() => {
                      handleReset();
                      setControlTab('content');
                    }}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 hover:text-slate-900"
                  >
                    <Plus size={14} />
                    <span>Nouveau</span>
                  </button>
                </div>

                {loadingLibrary ? (
                  <div className="py-10 text-center text-sm text-slate-500">Chargement de la bibliothèque...</div>
                ) : savedStamps.length === 0 ? (
                  <div className="py-10 px-4 text-center border border-dashed border-slate-200 rounded-lg bg-slate-50">
                    <Stamp size={28} className="mx-auto text-slate-400 mb-2" />
                    <p className="text-sm font-medium text-slate-700">Aucun cachet enregistré</p>
                    <p className="text-xs text-slate-500 mt-1">
                      Personnalisez votre cachet puis cliquez sur « Enregistrer » pour le conserver ici.
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg overflow-hidden">
                    {savedStamps.map(stamp => (
                      <div key={stamp.id} className="p-3 flex items-center gap-3 bg-white hover:bg-slate-50/70 transition-colors">
                        <div className="w-16 h-16 shrink-0 rounded-md border border-slate-200 bg-white flex items-center justify-center p-1">
                          <img
                            src={stamp.image_data}
                            alt={stamp.nom}
                            className="max-w-full max-h-full object-contain"
                            referrerPolicy="no-referrer"
                          />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-slate-900 truncate">{stamp.nom}</p>
                          <p className="text-xs text-slate-500 mt-0.5 flex items-center gap-1.5 flex-wrap">
                            <span>{STAMP_TEMPLATES.find(t => t.id === stamp.template)?.label || stamp.template}</span>
                            {stamp.is_default && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-semibold text-emerald-700">Cachet officiel actif</span>
                              </>
                            )}
                          </p>
                          <div className="flex flex-wrap items-center gap-2 mt-2">
                            <button
                              type="button"
                              onClick={() => handleLoadStampForEdit(stamp, false)}
                              className="text-xs font-medium text-slate-700 hover:text-slate-900 underline"
                            >
                              Éditer
                            </button>
                            <button
                              type="button"
                              onClick={() => handleLoadStampForEdit(stamp, true)}
                              className="text-xs font-medium text-slate-600 hover:text-slate-900 inline-flex items-center gap-1"
                            >
                              <Copy size={12} /> Dupliquer
                            </button>
                            {!stamp.is_default && (
                              <button
                                type="button"
                                onClick={() => handleSetDefault(stamp)}
                                className="text-xs font-medium text-emerald-700 hover:text-emerald-800 inline-flex items-center gap-1"
                              >
                                <Star size={12} /> Définir officiel
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => downloadDataUrl(stamp.image_data, `${stamp.nom.toLowerCase().replace(/[^a-z0-9]+/g, '_')}.png`)}
                              className="text-xs font-medium text-slate-600 hover:text-slate-900 inline-flex items-center gap-1"
                            >
                              <Download size={12} /> PNG
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteStamp(stamp)}
                              className="text-xs font-medium text-red-600 hover:text-red-700 inline-flex items-center gap-1"
                            >
                              <Trash2 size={12} /> Supprimer
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Right: Live preview & actions */}
        <div className="lg:col-span-6 lg:sticky lg:top-6 space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-2 bg-slate-50">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900 truncate">{config.name || 'Aperçu du cachet'}</p>
                <p className="text-xs text-slate-500">
                  {currentTemplateMeta.label} · <span className="tabular-nums">{config.rotation}°</span>
                  {editingStampId ? ' · En cours de modification' : ''}
                </p>
              </div>
              <div className="flex items-center gap-1 bg-slate-200/70 p-0.5 rounded-lg shrink-0">
                {([
                  { id: 'transparent', label: 'Transparent' },
                  { id: 'white', label: 'Blanc' },
                  { id: 'document', label: 'Acte' },
                ] as const).map(mode => (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => setPaperMode(mode.id)}
                    className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                      paperMode === mode.id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {mode.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Canvas stage */}
            <div
              className={`relative min-h-[340px] flex items-center justify-center p-6 sm:p-10 ${
                paperMode === 'white' ? 'bg-white' : paperMode === 'document' ? 'bg-[#fcfcfa]' : 'bg-slate-100'
              }`}
              style={
                paperMode === 'transparent'
                  ? {
                      backgroundImage:
                        'linear-gradient(45deg, #e2e8f0 25%, transparent 25%), linear-gradient(-45deg, #e2e8f0 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #e2e8f0 75%), linear-gradient(-45deg, transparent 75%, #e2e8f0 75%)',
                      backgroundSize: '20px 20px',
                      backgroundPosition: '0 0, 0 10px, 10px -10px, -10px 0px',
                    }
                  : undefined
              }
            >
              {paperMode === 'document' ? (
                <div className="w-full max-w-md bg-white border border-slate-200 rounded-lg p-6 text-slate-700 space-y-5 relative shadow-sm">
                  <div className="border-b border-slate-200 pb-3">
                    <p className="text-xs font-semibold text-slate-900 uppercase tracking-wide">
                      {schoolInfo?.nom || 'Établissement Scolaire'}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">Attestation officielle · Document d&apos;aperçu</p>
                  </div>
                  <div className="space-y-2 text-xs text-slate-600 leading-relaxed">
                    <div className="h-2.5 bg-slate-100 rounded w-11/12" />
                    <div className="h-2.5 bg-slate-100 rounded w-full" />
                    <div className="h-2.5 bg-slate-100 rounded w-3/4" />
                  </div>
                  <div className="pt-4 flex items-end justify-between gap-4">
                    <div className="text-xs text-slate-500">
                      <p>Fait le {new Date().toLocaleDateString('fr-FR')}</p>
                      <p className="mt-8 border-t border-slate-300 pt-1 text-slate-700 font-medium">Signature &amp; Visa</p>
                    </div>
                    <div className="w-36 sm:w-44 -mb-2 -mr-2 opacity-90">
                      <StampSvgPreview config={config} className="w-full h-auto" />
                    </div>
                  </div>
                </div>
              ) : (
                <div className="w-full max-w-[340px] flex items-center justify-center">
                  <StampSvgPreview config={config} className="w-full h-auto drop-shadow-sm" />
                </div>
              )}
            </div>

            {/* Action bar */}
            <div className="p-4 border-t border-slate-200 bg-slate-50 flex flex-col gap-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleSave(true)}
                  className="px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold rounded-lg transition-colors inline-flex items-center justify-center gap-2 disabled:opacity-60 whitespace-nowrap"
                >
                  <Star size={16} />
                  <span>{saving ? 'Enregistrement...' : 'Définir comme officiel'}</span>
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleSave(false)}
                  className="px-4 py-2.5 bg-white hover:bg-slate-100 text-slate-900 border border-slate-300 text-sm font-semibold rounded-lg transition-colors inline-flex items-center justify-center gap-2 disabled:opacity-60 whitespace-nowrap"
                >
                  <Save size={16} />
                  <span>{editingStampId ? 'Mettre à jour' : 'Enregistrer'}</span>
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={exporting !== null}
                  onClick={handleDownloadPng}
                  className="px-3.5 py-2 bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs font-semibold rounded-lg transition-colors inline-flex items-center justify-center gap-1.5 disabled:opacity-60 whitespace-nowrap"
                >
                  <FileImage size={15} />
                  <span>{exporting === 'png' ? 'Export...' : 'Télécharger PNG'}</span>
                </button>
                <button
                  type="button"
                  disabled={exporting !== null}
                  onClick={handleDownloadSvg}
                  className="px-3.5 py-2 bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs font-semibold rounded-lg transition-colors inline-flex items-center justify-center gap-1.5 disabled:opacity-60 whitespace-nowrap"
                >
                  <FileCode2 size={15} />
                  <span>{exporting === 'svg' ? 'Export...' : 'Télécharger SVG'}</span>
                </button>
              </div>
            </div>
          </div>

          <p className="text-xs text-slate-500 px-1">
            Le cachet défini comme officiel est automatiquement enregistré sur votre établissement pour vos bulletins et documents administratifs.
          </p>
        </div>
      </div>
    </div>
  );
}
