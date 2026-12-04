// Small flat illustrations drawn with react-native-svg (original artwork, MIT like the rest of the
// repo). Each draws in a 100×100 box and is hidden from VoiceOver: the text next to it says the same.
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';

import { useColors } from '@/lib/theme';
import type { Category } from '@/shared/requests';

type ArtProps = { size?: number };

function Frame({ size = 64, children, tint }: { size?: number; children: React.ReactNode; tint: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" accessible={false} importantForAccessibility="no-hide-descendants">
      <Circle cx={50} cy={50} r={50} fill={tint} fillOpacity={0.28} />
      {children}
    </Svg>
  );
}

function Food({ size }: ArtProps) {
  const { art } = useColors();
  return (
    <Frame size={size} tint={art.butter}>
      {/* steam */}
      <G stroke={art.sageDeep} strokeWidth={4} strokeLinecap="round" fill="none">
        <Path d="M40 22 q-5 6 0 12 q5 6 0 12" />
        <Path d="M52 18 q-5 6 0 12 q5 6 0 12" />
        <Path d="M64 22 q-5 6 0 12 q5 6 0 12" />
      </G>
      {/* rice */}
      <Ellipse cx={52} cy={56} rx={28} ry={10} fill={art.cream} />
      <Circle cx={40} cy={54} r={2} fill={art.butter} />
      <Circle cx={58} cy={52} r={2} fill={art.butter} />
      {/* bowl */}
      <Path d="M20 56 h64 a32 26 0 0 1 -64 0 z" fill={art.terracotta} />
      <Path d="M28 66 h48" stroke={art.cream} strokeWidth={3} strokeLinecap="round" opacity={0.6} />
      <Rect x={40} y={78} width={24} height={6} rx={3} fill={art.terracottaDeep} />
    </Frame>
  );
}

function Medicine({ size }: ArtProps) {
  const { art } = useColors();
  return (
    <Frame size={size} tint={art.sky}>
      {/* bottle */}
      <Rect x={22} y={34} width={34} height={46} rx={8} fill={art.sky} />
      <Rect x={20} y={24} width={38} height={12} rx={4} fill={art.terracotta} />
      <Rect x={27} y={46} width={24} height={20} rx={4} fill={art.cream} />
      <Path d="M39 50 v12 M33 56 h12" stroke={art.terracottaDeep} strokeWidth={4} strokeLinecap="round" />
      {/* capsule */}
      <G rotation={-35} origin="70, 64">
        <Rect x={56} y={56} width={30} height={16} rx={8} fill={art.butter} />
        <Path d="M71 56 h7 a8 8 0 0 1 0 16 h-7 z" fill={art.sageDeep} />
      </G>
    </Frame>
  );
}

function Transport({ size }: ArtProps) {
  const { art } = useColors();
  return (
    <Frame size={size} tint={art.sage}>
      {/* road */}
      <Rect x={12} y={74} width={76} height={4} rx={2} fill={art.sageDeep} opacity={0.6} />
      {/* body */}
      <Path d="M30 44 l8 -12 h24 l8 12 z" fill={art.terracottaDeep} />
      <Path d="M36 43 l5 -8 h7 v8 z M52 35 h7 l5 8 h-12 z" fill={art.sky} />
      <Rect x={16} y={43} width={68} height={22} rx={10} fill={art.terracotta} />
      <Circle cx={22} cy={53} r={3} fill={art.butter} />
      <Circle cx={78} cy={53} r={3} fill={art.butter} />
      {/* wheels */}
      <Circle cx={33} cy={66} r={9} fill={art.ink} />
      <Circle cx={67} cy={66} r={9} fill={art.ink} />
      <Circle cx={33} cy={66} r={3.5} fill={art.cream} />
      <Circle cx={67} cy={66} r={3.5} fill={art.cream} />
    </Frame>
  );
}

function Household({ size }: ArtProps) {
  const { art } = useColors();
  return (
    <Frame size={size} tint={art.terracotta}>
      <Rect x={26} y={46} width={48} height={34} rx={4} fill={art.cream} />
      <Path d="M18 50 L50 22 L82 50" stroke={art.terracottaDeep} strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <Rect x={64} y={26} width={8} height={14} rx={2} fill={art.terracottaDeep} />
      <Path d="M43 80 v-16 a7 7 0 0 1 14 0 v16 z" fill={art.sageDeep} />
      <Rect x={31} y={54} width={9} height={9} rx={2} fill={art.butter} />
      <Rect x={60} y={54} width={9} height={9} rx={2} fill={art.butter} />
    </Frame>
  );
}

function PersonalCare({ size }: ArtProps) {
  const { art } = useColors();
  return (
    <Frame size={size} tint={art.blush}>
      {/* bubbles */}
      <G fill={art.cream} stroke={art.sky} strokeWidth={2.5}>
        <Circle cx={36} cy={30} r={9} />
        <Circle cx={56} cy={22} r={6} />
        <Circle cx={66} cy={36} r={8} />
      </G>
      {/* soap */}
      <Rect x={22} y={48} width={56} height={30} rx={12} fill={art.sky} />
      <Rect x={30} y={54} width={40} height={6} rx={3} fill={art.cream} opacity={0.7} />
      {/* water drop */}
      <Path d="M78 54 c5 7 7 10 7 13 a7 7 0 0 1 -14 0 c0 -3 2 -6 7 -13 z" fill={art.sageDeep} />
    </Frame>
  );
}

function OtherHelp({ size }: ArtProps) {
  const { art } = useColors();
  return (
    <Frame size={size} tint={art.sage}>
      <Path
        d="M50 74 C30 60 22 50 22 40 a12 12 0 0 1 28 -6 a12 12 0 0 1 28 6 c0 10 -8 20 -28 34 z"
        fill={art.terracotta}
      />
      <Path d="M20 68 q30 24 60 0" stroke={art.sageDeep} strokeWidth={6} strokeLinecap="round" fill="none" />
    </Frame>
  );
}

function Unsorted({ size }: ArtProps) {
  const { art } = useColors();
  return (
    <Frame size={size} tint={art.butter}>
      <Path d="M20 30 a10 10 0 0 1 10 -10 h40 a10 10 0 0 1 10 10 v26 a10 10 0 0 1 -10 10 h-26 l-14 12 v-12 a10 10 0 0 1 -10 -10 z" fill={art.cream} />
      <Circle cx={36} cy={43} r={4} fill={art.terracotta} />
      <Circle cx={50} cy={43} r={4} fill={art.terracotta} />
      <Circle cx={64} cy={43} r={4} fill={art.terracotta} />
    </Frame>
  );
}

const CATEGORY_ART: Record<Category, (props: ArtProps) => React.JSX.Element> = {
  food: Food,
  medicine: Medicine,
  transportation: Transport,
  household: Household,
  hygiene: PersonalCare,
  other: OtherHelp,
  unclassified: Unsorted,
};

export function CategoryArt({ category, size = 64 }: { category: Category; size?: number }) {
  const Art = CATEGORY_ART[category];
  return <Art size={size} />;
}

/** First-run welcome: a speech bubble with a heart, reaching a helping hand. */
export function WelcomeArt({ size = 200 }: ArtProps) {
  const { art } = useColors();
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" accessible={false}>
      <Circle cx={50} cy={52} r={44} fill={art.butter} fillOpacity={0.3} />
      <Circle cx={18} cy={22} r={3} fill={art.sage} />
      <Circle cx={86} cy={30} r={2.5} fill={art.terracotta} />
      <Circle cx={82} cy={80} r={3} fill={art.butter} />
      <Path
        d="M20 30 a12 12 0 0 1 12 -12 h36 a12 12 0 0 1 12 12 v22 a12 12 0 0 1 -12 12 h-20 l-14 12 v-12 h-2 a12 12 0 0 1 -12 -12 z"
        fill={art.terracotta}
      />
      <Path
        d="M50 54 C40 47 36 42 36 37 a6.5 6.5 0 0 1 14 -3 a6.5 6.5 0 0 1 14 3 c0 5 -4 10 -14 17 z"
        fill={art.cream}
      />
      <Path d="M28 82 q22 12 44 0" stroke={art.sageDeep} strokeWidth={5} strokeLinecap="round" fill="none" />
    </Svg>
  );
}

/** Onboarding: the phone learning to listen (download). */
export function DownloadArt({ size = 200 }: ArtProps) {
  const { art } = useColors();
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" accessible={false}>
      <Circle cx={50} cy={52} r={44} fill={art.sky} fillOpacity={0.3} />
      <Rect x={32} y={14} width={36} height={70} rx={9} fill={art.ink} />
      <Rect x={35.5} y={20} width={29} height={58} rx={5} fill={art.cream} />
      <Path d="M50 32 v22 M41 46 l9 9 l9 -9" stroke={art.terracotta} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <Rect x={41} y={62} width={18} height={4} rx={2} fill={art.sage} />
      <Path d="M18 30 l3 -6 l3 6 l-3 6 z" fill={art.butter} />
      <Path d="M78 64 l3 -6 l3 6 l-3 6 z" fill={art.sage} />
    </Svg>
  );
}

/** Onboarding: the microphone. */
export function MicArt({ size = 200 }: ArtProps) {
  const { art } = useColors();
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" accessible={false}>
      <Circle cx={50} cy={52} r={44} fill={art.sage} fillOpacity={0.3} />
      <G stroke={art.terracotta} strokeWidth={4} strokeLinecap="round" fill="none">
        <Path d="M22 36 q-6 14 0 28" />
        <Path d="M14 30 q-10 20 0 40" opacity={0.6} />
        <Path d="M78 36 q6 14 0 28" />
        <Path d="M86 30 q10 20 0 40" opacity={0.6} />
      </G>
      <Rect x={38} y={18} width={24} height={44} rx={12} fill={art.sageDeep} />
      <Path d="M30 48 a20 20 0 0 0 40 0" stroke={art.ink} strokeWidth={5} strokeLinecap="round" fill="none" />
      <Path d="M50 68 v12 M40 82 h20" stroke={art.ink} strokeWidth={5} strokeLinecap="round" />
    </Svg>
  );
}

/** After sending: a heart with a tick and a little confetti. */
export function SentArt({ size = 180 }: ArtProps) {
  const { art } = useColors();
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" accessible={false}>
      <Circle cx={50} cy={52} r={44} fill={art.sage} fillOpacity={0.3} />
      <Circle cx={16} cy={30} r={3} fill={art.butter} />
      <Circle cx={84} cy={24} r={3} fill={art.terracotta} />
      <Rect x={80} y={70} width={6} height={6} rx={1.5} fill={art.sage} rotation={20} origin="83, 73" />
      <Rect x={14} y={70} width={6} height={6} rx={1.5} fill={art.terracotta} rotation={-20} origin="17, 73" />
      <Path
        d="M50 84 C24 66 16 54 16 42 a17 17 0 0 1 34 -6 a17 17 0 0 1 34 6 c0 12 -8 24 -34 42 z"
        fill={art.terracotta}
      />
      <Path d="M36 50 l10 10 l19 -20" stroke={art.cream} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </Svg>
  );
}
