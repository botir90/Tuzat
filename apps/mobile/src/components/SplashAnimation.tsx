/**
 * Tuzat: animated splash ("the broken line gets fixed").
 *
 * Timeline (seconds):
 *   0.00  a gold line broken into 3 jagged pieces, trembling
 *   1.00  the pieces snap together (spring), 1.35 "click": white flash, sparks, gold glow
 *   1.55  the line shrinks and turns white into the crossbar of the logo "T"
 *   1.95  the stem of the "T" grows, 2.15 the notch appears
 *   2.35  the dark icon tile fades in behind, 2.55 the real app icon fades in on top (pixel-exact)
 *   2.70  "tuzat." and the slogan appear
 *   3.40  the whole splash fades out, then onFinish() is called
 *
 * The scene is drawn on a 540x960 stage and scaled to fit the screen. The crossbar / stem / notch
 * end exactly where they are in the app icon (icon at x=185, y=345, size 170 on the stage),
 * so the hand-off to the real icon image is invisible.
 *
 * Everything moves on the UI thread (Reanimated worklets), so a busy JS thread on a slow
 * phone doesn't make it stutter. Tapping the screen skips it.
 *
 * Dependencies: react-native-reanimated (v3+), react-native-svg.
 */
import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing,
  interpolateColor,
  runOnJS,
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

/** The app icon (brand/icon.png), copied to apps/mobile/assets/brand/icon.png. */
// eslint-disable-next-line @typescript-eslint/no-require-imports
const LOGO = require('../../assets/brand/icon.png') as number;

const STAGE_W = 540;
const STAGE_H = 960;
const LINE_Y = 389; // top of the gold line
const LINE_H = 24;
const SNAP_T = 1.0;
const CLICK_T = 1.35;
const MORPH_T = 1.55;
const FULL_DURATION = 3.7;
const SHORT_DURATION = 0.9;

// Logo geometry on the stage (icon 170x170 at 185,345; glyph scale 170/112)
const ICON = { x: 185, y: 345, size: 170 };
const CROSSBAR = { x: 212.3, y: 387.5, w: 79, h: 24.3 };
const STEM = { x: 239.6, y: 399.6, w: 24.3, h: 75.9 };
const NOTCH = { cx: 226, cy: 399.6, r: 9.9, rx: 209, ry: 395, rw: 17, rh: 9.1 };

const COLORS = {
  bg: '#0E0F0F',
  tile: '#161616',
  gold: '#F7C548',
  white: '#FFFFFF',
  muted: '#9AA6A3',
  notch: '#121313',
};

// Three jagged pieces; together they form one bar from x=120 to x=420.
const SEGMENTS = [
  {
    x0: 120,
    w: 104,
    d: 'M132 389H216L224 395L214 401L222 407L218 413H132A12 12 0 0 1 132 389Z',
    dx: -38,
    dy: -16,
    rot: -8,
  },
  {
    x0: 214,
    w: 110,
    d: 'M216 389H316L324 395L314 401L322 407L318 413H218L222 407L214 401L224 395Z',
    dx: 0,
    dy: 12,
    rot: 0,
  },
  {
    x0: 314,
    w: 106,
    d: 'M316 389H408A12 12 0 0 1 408 413H318L322 407L314 401L324 395Z',
    dx: 36,
    dy: 14,
    rot: 7,
  },
];

// ---------- worklet helpers ----------
function clamp01(v: number) {
  'worklet';
  return Math.max(0, Math.min(1, v));
}
function easeOut(v: number) {
  'worklet';
  return 1 - Math.pow(1 - clamp01(v), 3);
}
function easeInOut(v: number) {
  'worklet';
  const x = clamp01(v);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}
function easeOutBack(v: number) {
  'worklet';
  const x = clamp01(v);
  const c1 = 1.9;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}
function lerp(a: number, b: number, p: number) {
  'worklet';
  return a + (b - a) * p;
}
function openness(t: number) {
  'worklet';
  return t < SNAP_T ? 1 : 1 - easeOutBack((t - SNAP_T) / 0.35);
}
function shake(t: number) {
  'worklet';
  return t < SNAP_T ? Math.sin(t * 80) * (1 + 2 * clamp01((t - 0.3) / 0.7)) : 0;
}

// ---------- pieces ----------
function Segment({ i, t }: { i: number; t: SharedValue<number> }) {
  const s = SEGMENTS[i]!;
  const style = useAnimatedStyle(() => {
    const o = openness(t.value);
    const sh = shake(t.value) * (i === 1 ? -0.4 : 0.6);
    return {
      opacity: clamp01(t.value / 0.35) * (t.value < MORPH_T ? 1 : 0),
      transform: [
        { translateX: s.dx * o },
        { translateY: s.dy * o + sh },
        { rotate: `${s.rot * o}deg` },
      ],
    };
  });
  return (
    <Animated.View
      style={[styles.abs, { left: s.x0, top: LINE_Y, width: s.w, height: LINE_H }, style]}
    >
      <Svg width={s.w} height={LINE_H} viewBox={`${s.x0} ${LINE_Y} ${s.w} ${LINE_H}`}>
        <Defs>
          <LinearGradient id={`g${i}`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#FFE7A3" />
            <Stop offset="0.5" stopColor={COLORS.gold} />
            <Stop offset="1" stopColor="#C98F16" />
          </LinearGradient>
        </Defs>
        <Path d={s.d} fill={`url(#g${i})`} />
      </Svg>
    </Animated.View>
  );
}

function Spark({ seamX, k, t }: { seamX: number; k: number; t: SharedValue<number> }) {
  const angle = (k * Math.PI) / 4 + 0.3;
  const style = useAnimatedStyle(() => {
    const c = t.value - CLICK_T;
    const on = c > 0 && c < 0.45;
    const r = 15 + c * 120;
    return {
      opacity: on ? 1 - c / 0.45 : 0,
      transform: [
        { translateX: on ? Math.cos(angle) * r : 0 },
        { translateY: on ? Math.sin(angle) * r : 0 },
        { rotate: `${angle}rad` },
        { scaleX: on ? 1 - c / 0.45 : 0 },
      ],
    };
  });
  return (
    <Animated.View style={[styles.abs, styles.spark, { left: seamX - 6, top: 401 - 1.5 }, style]} />
  );
}

// ---------- main component ----------
type Props = {
  /** 'full' on first launch, 'short' (logo only) on later launches or with reduce motion. */
  variant?: 'full' | 'short';
  /** Called once when the animation ends or the user taps to skip. Keep it stable (useCallback). */
  onFinish: () => void;
  /** Font family for the wordmark; use the app's loaded heavy font. */
  wordmarkFont?: string;
  sloganFont?: string;
  /** Slogan in the user's language (i18n: welcome.tagline). */
  slogan: string;
  /** Screen-reader label (the app name). */
  label: string;
};

export default function SplashAnimation({
  variant = 'full',
  onFinish,
  wordmarkFont,
  sloganFont,
  slogan,
  label,
}: Props) {
  const { width, height } = useWindowDimensions();
  const scale = Math.min(width / STAGE_W, height / STAGE_H);
  const t = useSharedValue(0);
  const isFull = variant === 'full';
  const duration = isFull ? FULL_DURATION : SHORT_DURATION;
  const iconStart = isFull ? 2.55 : 0;
  const tileStart = isFull ? 2.35 : 0;
  const textStart = isFull ? 2.7 : 0.1;

  useEffect(() => {
    t.value = withTiming(
      duration,
      { duration: duration * 1000, easing: Easing.linear },
      (finished?: boolean) => {
        if (finished) runOnJS(onFinish)();
      },
    );
  }, [duration, onFinish, t]);

  const rootStyle = useAnimatedStyle(() => ({
    opacity: 1 - clamp01((t.value - (duration - 0.3)) / 0.3),
  }));

  const flashStyle = useAnimatedStyle(() => {
    const c = t.value - CLICK_T;
    return { opacity: isFull && c > 0 && c < 0.35 ? Math.sin((Math.PI * c) / 0.35) * 0.9 : 0 };
  });
  const glowStyle = useAnimatedStyle(() => {
    const c = t.value - CLICK_T;
    const g = isFull && c > 0 ? Math.sin(Math.PI * clamp01(c / 0.8)) : 0;
    return { opacity: g, transform: [{ scale: 0.2 + g }] };
  });
  const barStyle = useAnimatedStyle(() => {
    const m = easeInOut((t.value - MORPH_T) / 0.6);
    const visible = isFull && t.value >= MORPH_T && t.value <= 2.8;
    return {
      opacity: visible ? 1 : 0,
      left: lerp(120, CROSSBAR.x, m),
      top: lerp(LINE_Y, CROSSBAR.y, m),
      width: lerp(300, CROSSBAR.w, m),
      height: lerp(LINE_H, CROSSBAR.h, m),
      backgroundColor: interpolateColor(m, [0, 1], [COLORS.gold, COLORS.white]),
    };
  });
  const stemStyle = useAnimatedStyle(() => ({
    opacity: isFull && t.value <= 2.8 ? 1 : 0,
    height: easeInOut((t.value - 1.95) / 0.45) * STEM.h,
  }));
  const notchStyle = useAnimatedStyle(() => ({
    opacity: isFull && t.value <= 2.8 ? clamp01((t.value - 2.15) / 0.2) : 0,
  }));
  const tileStyle = useAnimatedStyle(() => ({ opacity: clamp01((t.value - tileStart) / 0.3) }));
  const iconStyle = useAnimatedStyle(() => {
    const o = clamp01((t.value - iconStart) / 0.25);
    return { opacity: o, transform: [{ scale: isFull ? 1 : 0.9 + 0.1 * easeOut(t.value / 0.4) }] };
  });
  const wordmarkStyle = useAnimatedStyle(() => ({
    opacity: clamp01((t.value - textStart) / 0.35),
    transform: [{ translateY: (1 - easeOut((t.value - textStart) / 0.5)) * 14 }],
  }));
  const sloganStyle = useAnimatedStyle(() => ({
    opacity: isFull ? clamp01((t.value - (textStart + 0.25)) / 0.35) : 0,
  }));

  return (
    <Pressable
      style={styles.root}
      onPress={onFinish}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <Animated.View style={[styles.center, rootStyle]}>
        <View style={{ width: STAGE_W, height: STAGE_H, transform: [{ scale }] }}>
          <Svg width={STAGE_W} height={STAGE_H} style={styles.abs}>
            <Defs>
              <RadialGradient id="bg" cx="50%" cy="42%" r="70%">
                <Stop offset="0" stopColor="#1C201F" />
                <Stop offset="1" stopColor={COLORS.bg} />
              </RadialGradient>
            </Defs>
            <Rect width={STAGE_W} height={STAGE_H} fill="url(#bg)" />
          </Svg>

          {/* glow after the click */}
          <Animated.View
            style={[styles.abs, { left: 270 - 230, top: 401 - 230 }, glowStyle]}
            pointerEvents="none"
          >
            <Svg width={460} height={460}>
              <Defs>
                <RadialGradient id="glow">
                  <Stop offset="0" stopColor={COLORS.gold} stopOpacity={0.8} />
                  <Stop offset="0.4" stopColor={COLORS.gold} stopOpacity={0.2} />
                  <Stop offset="1" stopColor={COLORS.gold} stopOpacity={0} />
                </RadialGradient>
              </Defs>
              <Rect width={460} height={460} fill="url(#glow)" />
            </Svg>
          </Animated.View>

          {isFull && SEGMENTS.map((_, i) => <Segment key={`s${i}`} i={i} t={t} />)}
          {isFull &&
            [220, 320].map((seamX) =>
              Array.from({ length: 8 }, (_, k) => (
                <Spark key={`sp${seamX}-${k}`} seamX={seamX} k={k} t={t} />
              )),
            )}
          <Animated.View style={[styles.abs, styles.flash, flashStyle]} />

          {/* icon tile behind the forming "T" */}
          <Animated.View style={[styles.abs, styles.tile, tileStyle]} />

          {/* the "T": crossbar, stem, notch */}
          <Animated.View style={[styles.abs, styles.bar, barStyle]} />
          <Animated.View style={[styles.abs, styles.stem, stemStyle]} />
          <Animated.View style={[styles.abs, notchStyle]} pointerEvents="none">
            <View style={[styles.abs, styles.notchCircle]} />
            <View style={[styles.abs, styles.notchRect]} />
          </Animated.View>

          {/* the real icon, exactly on top */}
          <Animated.Image source={LOGO} style={[styles.abs, styles.icon, iconStyle]} />

          <Animated.View style={[styles.abs, styles.wordmarkBox, wordmarkStyle]}>
            <Text style={[styles.wordmark, wordmarkFont ? { fontFamily: wordmarkFont } : null]}>
              tuzat<Text style={{ color: COLORS.gold }}>.</Text>
            </Text>
          </Animated.View>
          <Animated.Text
            style={[
              styles.abs,
              styles.slogan,
              sloganFont ? { fontFamily: sloganFont } : null,
              sloganStyle,
            ]}
          >
            {slogan}
          </Animated.Text>
        </View>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { ...StyleSheet.absoluteFill, backgroundColor: COLORS.bg, zIndex: 1000 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  abs: { position: 'absolute' },
  flash: {
    left: 120,
    top: LINE_Y,
    width: 300,
    height: LINE_H,
    borderRadius: 12,
    backgroundColor: COLORS.white,
  },
  spark: { width: 12, height: 3, borderRadius: 1.5, backgroundColor: '#FFE7A3' },
  tile: {
    left: ICON.x,
    top: ICON.y,
    width: ICON.size,
    height: ICON.size,
    borderRadius: 40,
    backgroundColor: COLORS.tile,
    borderWidth: 1.5,
    borderColor: '#2C2C2C',
  },
  bar: { borderRadius: 12 },
  stem: {
    left: STEM.x,
    top: STEM.y,
    width: STEM.w,
    borderRadius: STEM.w / 2,
    backgroundColor: COLORS.white,
  },
  notchCircle: {
    left: NOTCH.cx - NOTCH.r,
    top: NOTCH.cy - NOTCH.r,
    width: NOTCH.r * 2,
    height: NOTCH.r * 2,
    borderRadius: NOTCH.r,
    backgroundColor: COLORS.notch,
  },
  notchRect: {
    left: NOTCH.rx,
    top: NOTCH.ry,
    width: NOTCH.rw,
    height: NOTCH.rh,
    backgroundColor: COLORS.notch,
  },
  icon: {
    left: ICON.x,
    top: ICON.y,
    width: ICON.size,
    height: ICON.size,
    borderRadius: 40,
  },
  wordmarkBox: { left: 0, top: 558, width: STAGE_W, alignItems: 'center' },
  wordmark: { color: COLORS.white, fontSize: 62, fontWeight: '800', letterSpacing: -2 },
  slogan: {
    left: 0,
    top: 638,
    width: STAGE_W,
    textAlign: 'center',
    color: COLORS.muted,
    fontSize: 19,
    fontWeight: '600',
    letterSpacing: 1,
  },
});
