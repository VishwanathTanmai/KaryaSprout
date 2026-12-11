export type AvatarGender = 'female' | 'male' | 'neutral';
export type UserGenderInput = 'female' | 'male' | 'neutral' | 'auto' | 'unspecified';
export type AvatarMotion = 'wave' | 'jump' | 'dance' | 'celebrate' | 'float' | 'type';

export type HairStyle =
  | 'longWave'
  | 'sleekBob'
  | 'highPonytail'
  | 'twinBuns'
  | 'braidSide'
  | 'curlyPuff'
  | 'hijabWrap'
  | 'fringeLong'
  | 'spikyFade'
  | 'pompadour'
  | 'curlyShort'
  | 'messyFringe'
  | 'sidePart'
  | 'buzzFade'
  | 'turbanWrap'
  | 'undercut'
  | 'shagWave'
  | 'beanieHair'
  | 'capHair'
  | 'astroDome';

export type OutfitStyle =
  | 'hoodie'
  | 'blazer'
  | 'varsity'
  | 'kurta'
  | 'turtleneck'
  | 'cyberJacket'
  | 'overalls'
  | 'tee';

export type AccessoryType =
  | 'none'
  | 'glassesRound'
  | 'glassesSquare'
  | 'visor'
  | 'headphones'
  | 'crown'
  | 'gradCap'
  | 'earrings'
  | 'beard'
  | 'mustache'
  | 'starPin'
  | 'blush';

export type DomainTag = 'ai' | 'fullstack' | 'design' | 'product' | 'data' | 'security' | 'mobile' | 'founder' | 'campus' | 'general';

export interface AvatarPreset3D {
  id: string;
  number: number; // 1..50
  label: string;
  archetype: string;
  gender: AvatarGender;
  domain: DomainTag;
  defaultMotion: AvatarMotion;
  greeting: string;
  skin: {
    highlight: string;
    base: string;
    shadow: string;
  };
  hairStyle: HairStyle;
  hairColor: string;
  hairHighlight: string;
  outfit: OutfitStyle;
  outfitPrimary: string;
  outfitAccent: string;
  accessory: AccessoryType;
  auraFrom: string;
  auraTo: string;
  eyeColor: string;
  expression: 'smile' | 'grin' | 'wink' | 'cool' | 'joy';
}

const SKINS = {
  porcelain: { highlight: '#FFEFE5', base: '#FAD4BE', shadow: '#D9A184' },
  warmFair: { highlight: '#FFE6D4', base: '#F2C09C', shadow: '#C98E68' },
  wheatish: { highlight: '#F8D4B4', base: '#E0A87A', shadow: '#B2774B' },
  golden: { highlight: '#F0C397', base: '#CF8F5B', shadow: '#9B6034' },
  caramel: { highlight: '#DDAA7D', base: '#B57647', shadow: '#7D4A26' },
  espresso: { highlight: '#BA855E', base: '#8B5432', shadow: '#5B3118' },
} as const;

/**
 * 50 distinct 3D Clay/Pixar-inspired Avatar Styles for KaryaSprout:
 * - 20 Female styles (ks-av-01 .. ks-av-20)
 * - 20 Male styles (ks-av-21 .. ks-av-40)
 * - 10 Gender-Neutral / Futuristic / Studio styles (ks-av-41 .. ks-av-50)
 */
export const AVATAR_CATALOG: AvatarPreset3D[] = [
  // ==================== FEMALE (01 - 20) ====================
  {
    id: 'ks-av-01', number: 1, label: 'Ananya Nova', archetype: 'AI Product Builder', gender: 'female', domain: 'ai',
    defaultMotion: 'wave', greeting: 'Hii! Let’s build AI!', skin: SKINS.wheatish,
    hairStyle: 'longWave', hairColor: '#1F1B24', hairHighlight: '#4A3F59',
    outfit: 'hoodie', outfitPrimary: '#6366F1', outfitAccent: '#DDF792',
    accessory: 'glassesRound', auraFrom: '#818CF8', auraTo: '#C084FC', eyeColor: '#2B1F1E', expression: 'joy',
  },
  {
    id: 'ks-av-02', number: 2, label: 'Diya Pixel', archetype: 'UI/UX Craft Designer', gender: 'female', domain: 'design',
    defaultMotion: 'dance', greeting: 'Hii! Pixel perfect!', skin: SKINS.warmFair,
    hairStyle: 'sleekBob', hairColor: '#4C1D42', hairHighlight: '#A21CAF',
    outfit: 'turtleneck', outfitPrimary: '#EC4899', outfitAccent: '#FDE68A',
    accessory: 'earrings', auraFrom: '#F472B6', auraTo: '#FB923C', eyeColor: '#3B2316', expression: 'wink',
  },
  {
    id: 'ks-av-03', number: 3, label: 'Kavya Spark', archetype: 'Full-Stack Sprinter', gender: 'female', domain: 'fullstack',
    defaultMotion: 'jump', greeting: 'Shipping fast!', skin: SKINS.golden,
    hairStyle: 'highPonytail', hairColor: '#18181B', hairHighlight: '#3F3F46',
    outfit: 'varsity', outfitPrimary: '#10B981', outfitAccent: '#FEF08A',
    accessory: 'headphones', auraFrom: '#34D399', auraTo: '#22D3EE', eyeColor: '#1E1B18', expression: 'grin',
  },
  {
    id: 'ks-av-04', number: 4, label: 'Meera Founder', archetype: 'Seed-Stage CEO', gender: 'female', domain: 'founder',
    defaultMotion: 'celebrate', greeting: 'Hii! Ready to scale!', skin: SKINS.wheatish,
    hairStyle: 'fringeLong', hairColor: '#2E1E16', hairHighlight: '#6B442E',
    outfit: 'blazer', outfitPrimary: '#164C39', outfitAccent: '#DDF792',
    accessory: 'starPin', auraFrom: '#10B981', auraTo: '#A3E635', eyeColor: '#261812', expression: 'smile',
  },
  {
    id: 'ks-av-05', number: 5, label: 'Aisha Cloud', archetype: 'Cloud & DevOps Architect', gender: 'female', domain: 'fullstack',
    defaultMotion: 'wave', greeting: 'Hii! 99.99% uptime!', skin: SKINS.warmFair,
    hairStyle: 'hijabWrap', hairColor: '#0F766E', hairHighlight: '#2DD4BF',
    outfit: 'blazer', outfitPrimary: '#1E293B', outfitAccent: '#5EEAD4',
    accessory: 'glassesSquare', auraFrom: '#14B8A6', auraTo: '#38BDF8', eyeColor: '#291D16', expression: 'smile',
  },
  {
    id: 'ks-av-06', number: 6, label: 'Riya Quantum', archetype: 'ML Research Fellow', gender: 'female', domain: 'ai',
    defaultMotion: 'float', greeting: 'Training models!', skin: SKINS.caramel,
    hairStyle: 'curlyPuff', hairColor: '#1C1412', hairHighlight: '#4A332D',
    outfit: 'cyberJacket', outfitPrimary: '#7C3AED', outfitAccent: '#38BDF8',
    accessory: 'visor', auraFrom: '#A855F7', auraTo: '#38BDF8', eyeColor: '#241610', expression: 'cool',
  },
  {
    id: 'ks-av-07', number: 7, label: 'Sneha Grad', archetype: 'Campus Honors Scholar', gender: 'female', domain: 'campus',
    defaultMotion: 'celebrate', greeting: 'Hii! Class of ’26!', skin: SKINS.golden,
    hairStyle: 'braidSide', hairColor: '#241914', hairHighlight: '#543A2E',
    outfit: 'kurta', outfitPrimary: '#F59E0B', outfitAccent: '#FEF3C7',
    accessory: 'gradCap', auraFrom: '#FBBF24', auraTo: '#F97316', eyeColor: '#261A14', expression: 'joy',
  },
  {
    id: 'ks-av-08', number: 8, label: 'Nisha Beats', archetype: 'Creative Frontend Dev', gender: 'female', domain: 'design',
    defaultMotion: 'dance', greeting: 'Grooving & coding!', skin: SKINS.wheatish,
    hairStyle: 'twinBuns', hairColor: '#31102F', hairHighlight: '#E11D48',
    outfit: 'hoodie', outfitPrimary: '#F43F5E', outfitAccent: '#FFE4E6',
    accessory: 'headphones', auraFrom: '#FB7185', auraTo: '#F472B6', eyeColor: '#2A181D', expression: 'joy',
  },
  {
    id: 'ks-av-09', number: 9, label: 'Priya Data', archetype: 'Analytics & SQL Lead', gender: 'female', domain: 'data',
    defaultMotion: 'type', greeting: 'Hii! Insights ready!', skin: SKINS.caramel,
    hairStyle: 'sleekBob', hairColor: '#171717', hairHighlight: '#404040',
    outfit: 'turtleneck', outfitPrimary: '#0284C7', outfitAccent: '#BAE6FD',
    accessory: 'glassesRound', auraFrom: '#38BDF8', auraTo: '#818CF8', eyeColor: '#1F1612', expression: 'smile',
  },
  {
    id: 'ks-av-10', number: 10, label: 'Tara Mobile', archetype: 'Flutter & iOS Ninja', gender: 'female', domain: 'mobile',
    defaultMotion: 'jump', greeting: '60fps native!', skin: SKINS.porcelain,
    hairStyle: 'highPonytail', hairColor: '#7C2D12', hairHighlight: '#EA580C',
    outfit: 'tee', outfitPrimary: '#06B6D4', outfitAccent: '#CFFAFE',
    accessory: 'blush', auraFrom: '#22D3EE', auraTo: '#34D399', eyeColor: '#2B3A42', expression: 'grin',
  },
  {
    id: 'ks-av-11', number: 11, label: 'Zoya Cyber', archetype: 'AppSec & Pentest Ace', gender: 'female', domain: 'security',
    defaultMotion: 'float', greeting: 'Zero vulnerabilities!', skin: SKINS.warmFair,
    hairStyle: 'undercut', hairColor: '#0F172A', hairHighlight: '#38BDF8',
    outfit: 'cyberJacket', outfitPrimary: '#0F172A', outfitAccent: '#22C55E',
    accessory: 'visor', auraFrom: '#22C55E', auraTo: '#0EA5E9', eyeColor: '#1E293B', expression: 'cool',
  },
  {
    id: 'ks-av-12', number: 12, label: 'Pooja Crown', archetype: 'Leaderboard Champion', gender: 'female', domain: 'product',
    defaultMotion: 'celebrate', greeting: 'Hii! Top 1% energy!', skin: SKINS.golden,
    hairStyle: 'longWave', hairColor: '#2B1810', hairHighlight: '#713F12',
    outfit: 'blazer', outfitPrimary: '#7E22CE', outfitAccent: '#FDE047',
    accessory: 'crown', auraFrom: '#FACC15', auraTo: '#A855F7', eyeColor: '#261710', expression: 'joy',
  },
  {
    id: 'ks-av-13', number: 13, label: 'Divya Craft', archetype: '3D Motion & WebGL Dev', gender: 'female', domain: 'design',
    defaultMotion: 'dance', greeting: 'Hii! Shaders on!', skin: SKINS.espresso,
    hairStyle: 'curlyPuff', hairColor: '#18100E', hairHighlight: '#57362B',
    outfit: 'overalls', outfitPrimary: '#EA580C', outfitAccent: '#FED7AA',
    accessory: 'earrings', auraFrom: '#FB923C', auraTo: '#F43F5E', eyeColor: '#1F120D', expression: 'grin',
  },
  {
    id: 'ks-av-14', number: 14, label: 'Sana Sprint', archetype: 'Growth & PM Strategist', gender: 'female', domain: 'product',
    defaultMotion: 'wave', greeting: 'Hii! Let’s launch!', skin: SKINS.wheatish,
    hairStyle: 'hijabWrap', hairColor: '#9D174D', hairHighlight: '#F472B6',
    outfit: 'turtleneck', outfitPrimary: '#FDF2F8', outfitAccent: '#EC4899',
    accessory: 'starPin', auraFrom: '#F472B6', auraTo: '#A78BFA', eyeColor: '#2E1A16', expression: 'smile',
  },
  {
    id: 'ks-av-15', number: 15, label: 'Isha Studio', archetype: 'Indie SaaS Maker', gender: 'female', domain: 'founder',
    defaultMotion: 'jump', greeting: 'MRR climbing!', skin: SKINS.warmFair,
    hairStyle: 'beanieHair', hairColor: '#3B2314', hairHighlight: '#92400E',
    outfit: 'hoodie', outfitPrimary: '#059669', outfitAccent: '#D1FAE5',
    accessory: 'glassesRound', auraFrom: '#34D399', auraTo: '#FBBF24', eyeColor: '#2A1B12', expression: 'wink',
  },
  {
    id: 'ks-av-16', number: 16, label: 'Neha Pulse', archetype: 'Backend & Rust Builder', gender: 'female', domain: 'fullstack',
    defaultMotion: 'type', greeting: 'Blazingly fast!', skin: SKINS.caramel,
    hairStyle: 'braidSide', hairColor: '#1B1416', hairHighlight: '#4C1D95',
    outfit: 'varsity', outfitPrimary: '#2563EB', outfitAccent: '#DBEAFE',
    accessory: 'headphones', auraFrom: '#60A5FA', auraTo: '#818CF8', eyeColor: '#211612', expression: 'smile',
  },
  {
    id: 'ks-av-17', number: 17, label: 'Aditi Bloom', archetype: 'Startup Intern Star', gender: 'female', domain: 'campus',
    defaultMotion: 'wave', greeting: 'Hii! Ready to intern!', skin: SKINS.wheatish,
    hairStyle: 'fringeLong', hairColor: '#1E1B18', hairHighlight: '#524940',
    outfit: 'kurta', outfitPrimary: '#14B8A6', outfitAccent: '#CCFBF1',
    accessory: 'blush', auraFrom: '#2DD4BF', auraTo: '#A3E635', eyeColor: '#261A14', expression: 'joy',
  },
  {
    id: 'ks-av-18', number: 18, label: 'Maya Comet', archetype: 'LLM & Agents Engineer', gender: 'female', domain: 'ai',
    defaultMotion: 'float', greeting: 'Agents online!', skin: SKINS.porcelain,
    hairStyle: 'twinBuns', hairColor: '#1E3A8A', hairHighlight: '#60A5FA',
    outfit: 'cyberJacket', outfitPrimary: '#4F46E5', outfitAccent: '#A5F3FC',
    accessory: 'starPin', auraFrom: '#6366F1', auraTo: '#22D3EE', eyeColor: '#1E293B', expression: 'grin',
  },
  {
    id: 'ks-av-19', number: 19, label: 'Lakshmi Zen', archetype: 'FinTech & Quant Dev', gender: 'female', domain: 'data',
    defaultMotion: 'celebrate', greeting: 'Hii! Alpha unlocked!', skin: SKINS.espresso,
    hairStyle: 'longWave', hairColor: '#141115', hairHighlight: '#3B2F44',
    outfit: 'blazer', outfitPrimary: '#B45309', outfitAccent: '#FDE68A',
    accessory: 'glassesSquare', auraFrom: '#F59E0B', auraTo: '#EC4899', eyeColor: '#1C130E', expression: 'smile',
  },
  {
    id: 'ks-av-20', number: 20, label: 'Kriti Vibe', archetype: 'Community & DevRel', gender: 'female', domain: 'general',
    defaultMotion: 'dance', greeting: 'Hii everyone!!', skin: SKINS.golden,
    hairStyle: 'capHair', hairColor: '#271A15', hairHighlight: '#6D4334',
    outfit: 'tee', outfitPrimary: '#8B5CF6', outfitAccent: '#EDE9FE',
    accessory: 'earrings', auraFrom: '#C084FC', auraTo: '#38BDF8', eyeColor: '#241812', expression: 'joy',
  },

  // ==================== MALE (21 - 40) ====================
  {
    id: 'ks-av-21', number: 21, label: 'Aarav Turbo', archetype: 'Full-Stack Systems Dev', gender: 'male', domain: 'fullstack',
    defaultMotion: 'wave', greeting: 'Hii! Let’s ship code!', skin: SKINS.wheatish,
    hairStyle: 'spikyFade', hairColor: '#18181B', hairHighlight: '#3F3F46',
    outfit: 'hoodie', outfitPrimary: '#164C39', outfitAccent: '#DDF792',
    accessory: 'headphones', auraFrom: '#10B981', auraTo: '#38BDF8', eyeColor: '#1E1A17', expression: 'grin',
  },
  {
    id: 'ks-av-22', number: 22, label: 'Rohan Apex', archetype: 'AI & LLM Architect', gender: 'male', domain: 'ai',
    defaultMotion: 'jump', greeting: 'Hii! Scaling GPUs!', skin: SKINS.golden,
    hairStyle: 'pompadour', hairColor: '#1F1714', hairHighlight: '#573D32',
    outfit: 'cyberJacket', outfitPrimary: '#4F46E5', outfitAccent: '#67E8F9',
    accessory: 'glassesSquare', auraFrom: '#6366F1', auraTo: '#06B6D4', eyeColor: '#241913', expression: 'cool',
  },
  {
    id: 'ks-av-23', number: 23, label: 'Arjun Groove', archetype: 'Creative Frontend Wiz', gender: 'male', domain: 'design',
    defaultMotion: 'dance', greeting: 'Smooth animations!', skin: SKINS.warmFair,
    hairStyle: 'curlyShort', hairColor: '#291D16', hairHighlight: '#6B4834',
    outfit: 'varsity', outfitPrimary: '#EA580C', outfitAccent: '#FEF08A',
    accessory: 'none', auraFrom: '#FB923C', auraTo: '#F472B6', eyeColor: '#2B1D14', expression: 'joy',
  },
  {
    id: 'ks-av-24', number: 24, label: 'Kabir Crown', archetype: 'Hackathon Winner', gender: 'male', domain: 'founder',
    defaultMotion: 'celebrate', greeting: 'Hii! #1 on the board!', skin: SKINS.caramel,
    hairStyle: 'messyFringe', hairColor: '#171418', hairHighlight: '#4C1D95',
    outfit: 'blazer', outfitPrimary: '#1E293B', outfitAccent: '#FACC15',
    accessory: 'crown', auraFrom: '#FACC15', auraTo: '#F97316', eyeColor: '#211712', expression: 'joy',
  },
  {
    id: 'ks-av-25', number: 25, label: 'Harpreet Singha', archetype: 'Distributed Systems Eng', gender: 'male', domain: 'fullstack',
    defaultMotion: 'wave', greeting: 'Sat Sri Akal! Hii!', skin: SKINS.wheatish,
    hairStyle: 'turbanWrap', hairColor: '#1D4ED8', hairHighlight: '#60A5FA',
    outfit: 'hoodie', outfitPrimary: '#0F172A', outfitAccent: '#60A5FA',
    accessory: 'beard', auraFrom: '#3B82F6', auraTo: '#22D3EE', eyeColor: '#221814', expression: 'smile',
  },
  {
    id: 'ks-av-26', number: 26, label: 'Vikram Data', archetype: 'Data Science & ML Eng', gender: 'male', domain: 'data',
    defaultMotion: 'type', greeting: 'Crunching tensors!', skin: SKINS.espresso,
    hairStyle: 'sidePart', hairColor: '#141212', hairHighlight: '#3B3434',
    outfit: 'turtleneck', outfitPrimary: '#0D9488', outfitAccent: '#CCFBF1',
    accessory: 'glassesRound', auraFrom: '#14B8A6', auraTo: '#6366F1', eyeColor: '#1B130F', expression: 'smile',
  },
  {
    id: 'ks-av-27', number: 27, label: 'Karthik Grad', archetype: 'CS Honors Finalist', gender: 'male', domain: 'campus',
    defaultMotion: 'celebrate', greeting: 'Hii! Ready to hire!', skin: SKINS.golden,
    hairStyle: 'spikyFade', hairColor: '#1C1917', hairHighlight: '#44403C',
    outfit: 'kurta', outfitPrimary: '#4338CA', outfitAccent: '#E0E7FF',
    accessory: 'gradCap', auraFrom: '#818CF8', auraTo: '#34D399', eyeColor: '#241A15', expression: 'grin',
  },
  {
    id: 'ks-av-28', number: 28, label: 'Tanmai Rocket', archetype: 'Startup Tech Founder', gender: 'male', domain: 'founder',
    defaultMotion: 'jump', greeting: 'Hii! Building big!', skin: SKINS.wheatish,
    hairStyle: 'pompadour', hairColor: '#18181B', hairHighlight: '#52525B',
    outfit: 'blazer', outfitPrimary: '#0F766E', outfitAccent: '#DDF792',
    accessory: 'starPin', auraFrom: '#2DD4BF', auraTo: '#A3E635', eyeColor: '#1F1815', expression: 'joy',
  },
  {
    id: 'ks-av-29', number: 29, label: 'Siddharth Beat', archetype: 'Mobile & React Native', gender: 'male', domain: 'mobile',
    defaultMotion: 'dance', greeting: 'Vibing & shipping!', skin: SKINS.warmFair,
    hairStyle: 'beanieHair', hairColor: '#271C17', hairHighlight: '#6B4E40',
    outfit: 'hoodie', outfitPrimary: '#E11D48', outfitAccent: '#FECDD3',
    accessory: 'headphones', auraFrom: '#FB7185', auraTo: '#F59E0B', eyeColor: '#2A1D16', expression: 'wink',
  },
  {
    id: 'ks-av-30', number: 30, label: 'Aditya Shield', archetype: 'Cloud Security Engineer', gender: 'male', domain: 'security',
    defaultMotion: 'float', greeting: 'Securing the stack!', skin: SKINS.caramel,
    hairStyle: 'buzzFade', hairColor: '#171717', hairHighlight: '#404040',
    outfit: 'cyberJacket', outfitPrimary: '#111827', outfitAccent: '#10B981',
    accessory: 'visor', auraFrom: '#10B981', auraTo: '#3B82F6', eyeColor: '#1E1612', expression: 'cool',
  },
  {
    id: 'ks-av-31', number: 31, label: 'Dev Cap', archetype: 'Open-Source Maintainer', gender: 'male', domain: 'fullstack',
    defaultMotion: 'wave', greeting: 'Hii! PR merged!', skin: SKINS.golden,
    hairStyle: 'capHair', hairColor: '#241812', hairHighlight: '#593B2C',
    outfit: 'tee', outfitPrimary: '#2563EB', outfitAccent: '#BFDBFE',
    accessory: 'mustache', auraFrom: '#3B82F6', auraTo: '#A855F7', eyeColor: '#211610', expression: 'grin',
  },
  {
    id: 'ks-av-32', number: 32, label: 'Nikhil Craft', archetype: 'Product & Growth PM', gender: 'male', domain: 'product',
    defaultMotion: 'wave', greeting: 'Hii! Metrics up!', skin: SKINS.porcelain,
    hairStyle: 'sidePart', hairColor: '#451A03', hairHighlight: '#B45309',
    outfit: 'turtleneck', outfitPrimary: '#312E81', outfitAccent: '#C7D2FE',
    accessory: 'glassesSquare', auraFrom: '#818CF8', auraTo: '#F472B6', eyeColor: '#2B3A42', expression: 'smile',
  },
  {
    id: 'ks-av-33', number: 33, label: 'Rahul Volt', archetype: 'Robotics & Embedded', gender: 'male', domain: 'ai',
    defaultMotion: 'jump', greeting: 'Hardware + AI!', skin: SKINS.espresso,
    hairStyle: 'curlyShort', hairColor: '#141111', hairHighlight: '#3D3232',
    outfit: 'overalls', outfitPrimary: '#CA8A04', outfitAccent: '#FEF08A',
    accessory: 'glassesRound', auraFrom: '#FACC15', auraTo: '#22C55E', eyeColor: '#1B120E', expression: 'grin',
  },
  {
    id: 'ks-av-34', number: 34, label: 'Pranav Flow', archetype: 'Design Systems Eng', gender: 'male', domain: 'design',
    defaultMotion: 'dance', greeting: 'Hii! Clean tokens!', skin: SKINS.wheatish,
    hairStyle: 'messyFringe', hairColor: '#271C19', hairHighlight: '#6D4C41',
    outfit: 'varsity', outfitPrimary: '#7C3AED', outfitAccent: '#FDE68A',
    accessory: 'earrings', auraFrom: '#A78BFA', auraTo: '#FB7185', eyeColor: '#231814', expression: 'wink',
  },
  {
    id: 'ks-av-35', number: 35, label: 'Sai Blitz', archetype: 'Competitive Coder', gender: 'male', domain: 'campus',
    defaultMotion: 'type', greeting: 'O(log n) solved!', skin: SKINS.golden,
    hairStyle: 'spikyFade', hairColor: '#18181B', hairHighlight: '#475569',
    outfit: 'hoodie', outfitPrimary: '#0284C7', outfitAccent: '#E0F2FE',
    accessory: 'starPin', auraFrom: '#38BDF8', auraTo: '#2DD4BF', eyeColor: '#1F1814', expression: 'grin',
  },
  {
    id: 'ks-av-36', number: 36, label: 'Varun Ember', archetype: 'DevOps & K8s Pilot', gender: 'male', domain: 'fullstack',
    defaultMotion: 'float', greeting: 'Pods auto-scaled!', skin: SKINS.caramel,
    hairStyle: 'buzzFade', hairColor: '#1C1917', hairHighlight: '#57534E',
    outfit: 'tee', outfitPrimary: '#059669', outfitAccent: '#A7F3D0',
    accessory: 'beard', auraFrom: '#34D399', auraTo: '#60A5FA', eyeColor: '#241812', expression: 'smile',
  },
  {
    id: 'ks-av-37', number: 37, label: 'Karan Royal', archetype: 'FinTech Founder', gender: 'male', domain: 'founder',
    defaultMotion: 'celebrate', greeting: 'Hii! Term sheet vibes!', skin: SKINS.warmFair,
    hairStyle: 'turbanWrap', hairColor: '#B91C1C', hairHighlight: '#F87171',
    outfit: 'kurta', outfitPrimary: '#1E293B', outfitAccent: '#FDE047',
    accessory: 'mustache', auraFrom: '#F97316', auraTo: '#FACC15', eyeColor: '#241812', expression: 'joy',
  },
  {
    id: 'ks-av-38', number: 38, label: 'Manish Spark', archetype: 'GenAI & RAG Engineer', gender: 'male', domain: 'ai',
    defaultMotion: 'jump', greeting: 'Hii! Zero hallucination!', skin: SKINS.wheatish,
    hairStyle: 'undercut', hairColor: '#1E1B4B', hairHighlight: '#818CF8',
    outfit: 'cyberJacket', outfitPrimary: '#0F172A', outfitAccent: '#C084FC',
    accessory: 'headphones', auraFrom: '#8B5CF6', auraTo: '#EC4899', eyeColor: '#1F1926', expression: 'cool',
  },
  {
    id: 'ks-av-39', number: 39, label: 'Yash Horizon', archetype: 'Web3 & Rust Explorer', gender: 'male', domain: 'security',
    defaultMotion: 'dance', greeting: 'On-chain builder!', skin: SKINS.porcelain,
    hairStyle: 'capHair', hairColor: '#3F2E21', hairHighlight: '#926745',
    outfit: 'hoodie', outfitPrimary: '#D97706', outfitAccent: '#FEF3C7',
    accessory: 'visor', auraFrom: '#F59E0B', auraTo: '#22D3EE', eyeColor: '#2D3A45', expression: 'cool',
  },
  {
    id: 'ks-av-40', number: 40, label: 'Rishi General', archetype: 'Versatile Builder', gender: 'male', domain: 'general',
    defaultMotion: 'wave', greeting: 'Hii! Let’s connect!', skin: SKINS.golden,
    hairStyle: 'sidePart', hairColor: '#1C1613', hairHighlight: '#4A3A32',
    outfit: 'varsity', outfitPrimary: '#15803D', outfitAccent: '#DDF792',
    accessory: 'none', auraFrom: '#4ADE80', auraTo: '#38BDF8', eyeColor: '#211712', expression: 'smile',
  },

  // ==================== NEUTRAL / CREATIVE / FUTURISTIC (41 - 50) ====================
  {
    id: 'ks-av-41', number: 41, label: 'Alex Prism', archetype: 'Creative Technologist', gender: 'neutral', domain: 'design',
    defaultMotion: 'dance', greeting: 'Hii! Pure craft!', skin: SKINS.warmFair,
    hairStyle: 'shagWave', hairColor: '#0F766E', hairHighlight: '#5EEAD4',
    outfit: 'hoodie', outfitPrimary: '#6366F1', outfitAccent: '#F9A8D4',
    accessory: 'glassesRound', auraFrom: '#2DD4BF', auraTo: '#A855F7', eyeColor: '#1F2937', expression: 'joy',
  },
  {
    id: 'ks-av-42', number: 42, label: 'Sam Orbit', archetype: 'Space-Tech & AI Maker', gender: 'neutral', domain: 'ai',
    defaultMotion: 'float', greeting: 'Hii from orbit!', skin: SKINS.wheatish,
    hairStyle: 'astroDome', hairColor: '#38BDF8', hairHighlight: '#E0F2FE',
    outfit: 'cyberJacket', outfitPrimary: '#F8FAFC', outfitAccent: '#6366F1',
    accessory: 'visor', auraFrom: '#38BDF8', auraTo: '#818CF8', eyeColor: '#1E293B', expression: 'grin',
  },
  {
    id: 'ks-av-43', number: 43, label: 'Jordan Pulse', archetype: 'Full-Stack Polyglot', gender: 'neutral', domain: 'fullstack',
    defaultMotion: 'jump', greeting: 'Hii! Ready to ship!', skin: SKINS.caramel,
    hairStyle: 'undercut', hairColor: '#3B0764', hairHighlight: '#D946EF',
    outfit: 'varsity', outfitPrimary: '#0F172A', outfitAccent: '#DDF792',
    accessory: 'headphones', auraFrom: '#D946EF', auraTo: '#38BDF8', eyeColor: '#23161C', expression: 'cool',
  },
  {
    id: 'ks-av-44', number: 44, label: 'Riley Studio', archetype: 'Brand & Motion Artist', gender: 'neutral', domain: 'design',
    defaultMotion: 'wave', greeting: 'Hii! Making magic!', skin: SKINS.porcelain,
    hairStyle: 'beanieHair', hairColor: '#BE185D', hairHighlight: '#F9A8D4',
    outfit: 'overalls', outfitPrimary: '#2563EB', outfitAccent: '#FDE047',
    accessory: 'blush', auraFrom: '#F472B6', auraTo: '#FACC15', eyeColor: '#2B2B3A', expression: 'wink',
  },
  {
    id: 'ks-av-45', number: 45, label: 'Kiran Spark', archetype: 'Product Strategist', gender: 'neutral', domain: 'product',
    defaultMotion: 'celebrate', greeting: 'Hii! Big ideas!', skin: SKINS.golden,
    hairStyle: 'shagWave', hairColor: '#1C1917', hairHighlight: '#57534E',
    outfit: 'blazer', outfitPrimary: '#164C39', outfitAccent: '#FDE047',
    accessory: 'crown', auraFrom: '#FACC15', auraTo: '#10B981', eyeColor: '#241913', expression: 'joy',
  },
  {
    id: 'ks-av-46', number: 46, label: 'Surya Quantum', archetype: 'Data & Systems Sage', gender: 'neutral', domain: 'data',
    defaultMotion: 'type', greeting: 'Hii! Pipelines green!', skin: SKINS.espresso,
    hairStyle: 'curlyPuff', hairColor: '#18181B', hairHighlight: '#6366F1',
    outfit: 'turtleneck', outfitPrimary: '#7C3AED', outfitAccent: '#DDD6FE',
    accessory: 'glassesSquare', auraFrom: '#8B5CF6', auraTo: '#22D3EE', eyeColor: '#1F1612', expression: 'smile',
  },
  {
    id: 'ks-av-47', number: 47, label: 'Arya Cloud', archetype: 'Mobile & Edge Builder', gender: 'neutral', domain: 'mobile',
    defaultMotion: 'jump', greeting: 'Zero latency!', skin: SKINS.wheatish,
    hairStyle: 'capHair', hairColor: '#1F2937', hairHighlight: '#38BDF8',
    outfit: 'tee', outfitPrimary: '#0EA5E9', outfitAccent: '#FEF08A',
    accessory: 'starPin', auraFrom: '#38BDF8', auraTo: '#4ADE80', eyeColor: '#1F1C1A', expression: 'grin',
  },
  {
    id: 'ks-av-48', number: 48, label: 'Robin Cyber', archetype: 'Security Researcher', gender: 'neutral', domain: 'security',
    defaultMotion: 'float', greeting: 'Encrypted & live!', skin: SKINS.warmFair,
    hairStyle: 'astroDome', hairColor: '#10B981', hairHighlight: '#A7F3D0',
    outfit: 'cyberJacket', outfitPrimary: '#111827', outfitAccent: '#34D399',
    accessory: 'visor', auraFrom: '#10B981', auraTo: '#6366F1', eyeColor: '#1E293B', expression: 'cool',
  },
  {
    id: 'ks-av-49', number: 49, label: 'Harsha Campus', archetype: 'Student Innovator', gender: 'neutral', domain: 'campus',
    defaultMotion: 'celebrate', greeting: 'Hii! Let’s intern!', skin: SKINS.golden,
    hairStyle: 'shagWave', hairColor: '#291D16', hairHighlight: '#78350F',
    outfit: 'hoodie', outfitPrimary: '#F97316', outfitAccent: '#FEF3C7',
    accessory: 'gradCap', auraFrom: '#FB923C', auraTo: '#FACC15', eyeColor: '#241812', expression: 'joy',
  },
  {
    id: 'ks-av-50', number: 50, label: 'Nova Sprout', archetype: 'KaryaSprout Mascot Pro', gender: 'neutral', domain: 'general',
    defaultMotion: 'dance', greeting: 'Hii! Welcome to KS!', skin: SKINS.wheatish,
    hairStyle: 'undercut', hairColor: '#164C39', hairHighlight: '#A3E635',
    outfit: 'varsity', outfitPrimary: '#164C39', outfitAccent: '#DDF792',
    accessory: 'crown', auraFrom: '#A3E635', auraTo: '#10B981', eyeColor: '#164C39', expression: 'joy',
  },
];

// Common Indian + Global first-name hints for "auto" gender inference (user can always override!)
const FEMALE_NAME_HINTS = new Set([
  'ananya', 'diya', 'kavya', 'meera', 'aisha', 'riya', 'sneha', 'nisha', 'priya', 'tara',
  'zoya', 'pooja', 'divya', 'sana', 'isha', 'neha', 'aditi', 'maya', 'lakshmi', 'kriti',
  'shreya', 'anjali', 'tanvi', 'sakshi', 'pallavi', 'swati', 'nandini', 'bhavna', 'komal',
  'shruti', 'aparna', 'rashmi', 'manisha', 'deepika', 'nikita', 'radhika', 'simran', 'khushi',
  'sanya', 'vaishnavi', 'keerti', 'sindhu', 'harika', 'lavanya', 'meghana', 'sowmya', 'spandana',
  'emma', 'olivia', 'sophia', 'ava', 'mia', 'amelia', 'chloe', 'grace', 'hannah', 'sarah',
  'emily', 'jessica', 'rachel', 'elena', 'clara', 'natalie', 'lily', 'zoe', 'fatima', 'zara',
  'amara', 'leila', 'priyanka', 'aarti', 'rekha', 'sunita', 'geeta', 'ritu', 'kajal', 'mahima',
]);

const MALE_NAME_HINTS = new Set([
  'aarav', 'rohan', 'arjun', 'kabir', 'harpreet', 'vikram', 'karthik', 'tanmai', 'siddharth',
  'aditya', 'dev', 'nikhil', 'rahul', 'pranav', 'sai', 'varun', 'karan', 'manish', 'yash',
  'rishi', 'amit', 'ankit', 'akash', 'abhishek', 'vivek', 'suresh', 'ramesh', 'rajesh', 'mahesh',
  'ganesh', 'deepak', 'rohit', 'mohit', 'sumit', 'vishal', 'kunal', 'gaurav', 'harsh', 'ayush',
  'ishan', 'om', 'shiva', 'krishna', 'venkat', 'srinivas', 'prasad', 'naveen', 'praveen', 'teja',
  'vamsi', 'chaitanya', 'tarun', 'vijay', 'ajay', 'sanjay', 'manoj', 'ashish', 'mayank', 'shashank',
  'liam', 'noah', 'oliver', 'elijah', 'james', 'william', 'lucas', 'henry', 'ethan', 'daniel',
  'matthew', 'david', 'ryan', 'kevin', 'jason', 'omar', 'ali', 'ahmed', 'hassan', 'imran', 'aravind',
]);

export function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export function inferGenderFromName(name?: string, explicitGender?: string): AvatarGender {
  const g = (explicitGender || '').toLowerCase().trim();
  if (g === 'female' || g === 'woman' || g === 'f') return 'female';
  if (g === 'male' || g === 'man' || g === 'm') return 'male';
  if (g === 'neutral' || g === 'non-binary' || g === 'nonbinary' || g === 'other') return 'neutral';

  const first = (name || '')
    .trim()
    .toLowerCase()
    .split(/[\s._-]+/)[0] || '';

  if (first) {
    if (FEMALE_NAME_HINTS.has(first)) return 'female';
    if (MALE_NAME_HINTS.has(first)) return 'male';
    // Gentle South Asian phonetic heuristics only when name is not in dictionary
    if (first.length >= 4 && /(ika|ini|ita|ani|anya|ya|ee|sha|thi|smi|vya)$/.test(first)) {
      return 'female';
    }
    if (first.length >= 3 && /(esh|ish|anth|deep|raj|jit|pal|dev|vik|kar|han|nav|sh)$/.test(first)) {
      return 'male';
    }
  }

  // Deterministic fallback across all 3 pools
  const bucket = hashString(first || 'karyasprout') % 3;
  return bucket === 0 ? 'female' : bucket === 1 ? 'male' : 'neutral';
}

export function inferDomainFromResume(skills?: string[], headline?: string, degree?: string): DomainTag {
  const hay = `${(skills || []).join(' ')} ${headline || ''} ${degree || ''}`.toLowerCase();
  if (/\b(llm|genai|ai|machine learning|pytorch|tensorflow|deep learning|nlp|rag|agent)\b/.test(hay)) return 'ai';
  if (/\b(figma|ui\/ux|ux|design|motion|webgl|three\.js|blender|illustrator)\b/.test(hay)) return 'design';
  if (/\b(flutter|react native|ios|swift|kotlin|android|mobile)\b/.test(hay)) return 'mobile';
  if (/\b(security|pentest|appsec|cyber|solidity|blockchain|web3)\b/.test(hay)) return 'security';
  if (/\b(react|next\.js|nextjs|node\.js|nodejs|typescript|docker|kubernetes|aws|postgres|postgresql|full-stack|fullstack|backend|frontend)\b/.test(hay)) return 'fullstack';
  if (/\b(data science|data analyst|sql|pandas|spark|tableau|analytics|quant|power bi)\b/.test(hay)) return 'data';
  if (/\b(founder|ceo|cto|co-founder|startup|entrepreneur)\b/.test(hay)) return 'founder';
  if (/\b(product manager|growth|pm|marketing|strategy|ops)\b/.test(hay)) return 'product';
  if (/\b(b\.tech|b\.e|bsc|mca|mba|student|intern|college|university)\b/.test(hay)) return 'campus';
  return 'general';
}

export function getAvatarById(avatarId?: string | null): AvatarPreset3D | undefined {
  if (!avatarId) return undefined;
  return AVATAR_CATALOG.find((a) => a.id === avatarId);
}

export interface ResolveAvatarInput {
  name?: string;
  gender?: string;
  skills?: string[];
  degree?: string;
  headline?: string;
  summary?: string;
  experience?: string[];
  projects?: string[];
  achievements?: string[];
  certifications?: string[];
  score?: number;
  rank?: number;
  preferredAvatarId?: string | null;
  preferredMotion?: AvatarMotion | string | null;
}

export interface ResumeAvatarMatchResult {
  primary: ResolvedAvatar3D;
  topMatches: AvatarPreset3D[];
  matchReasons: string[];
  resumePersona: string;
  earnedBadges: string[];
}

export interface ResolvedAvatar3D {
  preset: AvatarPreset3D;
  motion: AvatarMotion;
  greeting: string;
  inferredGender: AvatarGender;
  inferredDomain: DomainTag;
}

const VALID_MOTIONS: AvatarMotion[] = ['wave', 'jump', 'dance', 'celebrate', 'float', 'type'];

export function resolveAvatarForUser(input: ResolveAvatarInput): ResolvedAvatar3D {
  const inferredGender = inferGenderFromName(input.name, input.gender);
  const inferredDomain = inferDomainFromResume(input.skills, input.headline, input.degree);

  // 1. Respect explicit avatar selection if valid
  let preset = getAvatarById(input.preferredAvatarId);

  if (!preset) {
    // 2. Filter catalog by inferred gender
    const genderPool = AVATAR_CATALOG.filter((a) => a.gender === inferredGender);
    // 3. Narrow by resume domain if matches exist
    const domainPool = genderPool.filter((a) => a.domain === inferredDomain);
    const pool = domainPool.length > 0 ? domainPool : genderPool;

    const seed = `${(input.name || 'builder').trim().toLowerCase()}|${inferredGender}|${(input.skills || []).slice(0, 3).join(',').toLowerCase()}`;
    preset = pool[hashString(seed) % pool.length] || AVATAR_CATALOG[0];
  }

  // 4. Pick animated motion dynamically based on explicit preference, rank, or resume score
  let motion: AvatarMotion = preset.defaultMotion;
  if (input.preferredMotion && VALID_MOTIONS.includes(input.preferredMotion as AvatarMotion)) {
    motion = input.preferredMotion as AvatarMotion;
  } else if (typeof input.rank === 'number' && input.rank > 0) {
    if (input.rank === 1) motion = 'celebrate';
    else if (input.rank === 2) motion = 'dance';
    else if (input.rank === 3) motion = 'jump';
    else {
      const rankMotions: AvatarMotion[] = ['dance', 'jump', 'wave', 'float', 'type'];
      motion = rankMotions[(input.rank + hashString(input.name || '')) % rankMotions.length];
    }
  } else if (typeof input.score === 'number') {
    if (input.score >= 85) motion = 'celebrate';
    else if (input.score >= 72) motion = 'dance';
    else if (input.score >= 55) motion = 'jump';
    else motion = 'wave';
  }

  // 5. Personalized greeting
  const firstName = (input.name || '').trim().split(/\s+/)[0];
  let greeting = preset.greeting;
  if (typeof input.rank === 'number' && input.rank === 1) {
    greeting = 'Hii! #1 Builder!';
  } else if (typeof input.rank === 'number' && input.rank <= 3) {
    greeting = `Top #${input.rank}! Let’s go!`;
  } else if (motion === 'wave' && firstName) {
    greeting = `Hii! I’m ${firstName}!`;
  } else if (motion === 'jump' && firstName) {
    greeting = `Jumping in! — ${firstName}`;
  } else if (motion === 'dance') {
    greeting = firstName ? `${firstName} vibing!` : 'Dancing & shipping!';
  }

  return {
    preset,
    motion,
    greeting,
    inferredGender,
    inferredDomain,
  };
}

const DOMAIN_PERSONA_LABELS: Record<DomainTag, string> = {
  ai: 'AI & ML Architect',
  fullstack: 'Full-Stack Builder',
  design: 'UI/UX & Product Designer',
  mobile: 'Mobile App Engineer',
  data: 'Data & Analytics Specialist',
  security: 'Cybersecurity & Web3 Pro',
  founder: 'Startup Founder & Maker',
  product: 'Product & Growth Strategist',
  campus: 'Campus Honors Scholar',
  general: 'Startup-Ready Builder',
};

/**
 * Ranks all 50 3D avatars against a parsed resume's Name, Gender, Skills, Summary,
 * Degree, Experience, Projects, Achievements, Certifications, and Score.
 * Returns the #1 matched 3D avatar, the Top-6 resume-matched 3D avatars, human-readable
 * match reasons, a resume persona label, and earned visual badges.
 */
export function matchAvatarsFromResume(input: ResolveAvatarInput): ResumeAvatarMatchResult {
  const inferredGender = inferGenderFromName(input.name, input.gender);
  const fullText = [
    input.headline || '',
    input.summary || '',
    input.degree || '',
    ...(input.skills || []),
    ...(input.experience || []),
    ...(input.projects || []),
    ...(input.achievements || []),
    ...(input.certifications || []),
  ]
    .join(' ')
    .toLowerCase();

  const inferredDomain = inferDomainFromResume(
    input.skills,
    `${input.headline || ''} ${input.summary || ''}`,
    input.degree
  );

  const hasHackathonOrAward = /(winner|1st|champion|award|hackathon|gold|top \d|rank|scholarship|finalist)/i.test(fullText);
  const hasDegree = Boolean(input.degree && input.degree.trim().length > 2) || /\b(b\.?tech|b\.?e|m\.?tech|b\.?sc|m\.?sc|mba|bca|mca|bachelor|master)\b/i.test(fullText);
  const hasCerts = (input.certifications || []).length > 0;
  const hasProjects = (input.projects || []).length > 0;
  const hasExperience = (input.experience || []).length > 0;
  const isFounderOrLead = /(founder|co-founder|ceo|cto|lead|president|captain|manager)/i.test(fullText);
  const isTechCoder = /(react|next\.js|node|python|typescript|pytorch|rust|go|docker|aws|c\+\+|java)/i.test(fullText);

  const seed = hashString(
    `${(input.name || 'builder').trim().toLowerCase()}|${inferredGender}|${inferredDomain}|${(input.skills || []).slice(0, 4).join(',')}`
  );

  // Score every single one of the 50 avatars against this resume!
  const scored = AVATAR_CATALOG.map((preset) => {
    let fit = 0;
    if (preset.gender === inferredGender) fit += 50;
    else if (preset.gender === 'neutral') fit += 18;

    if (preset.domain === inferredDomain) fit += 34;
    if (hasHackathonOrAward && (preset.accessory === 'crown' || preset.accessory === 'starPin')) fit += 18;
    if (hasDegree && preset.accessory === 'gradCap') fit += 14;
    if (isFounderOrLead && preset.outfit === 'blazer') fit += 14;
    if (isTechCoder && (preset.outfit === 'hoodie' || preset.outfit === 'cyberJacket' || preset.accessory === 'headphones' || preset.accessory === 'visor')) fit += 10;
    if (hasCerts && (preset.accessory === 'glassesRound' || preset.accessory === 'glassesSquare')) fit += 7;
    if (hasProjects && preset.outfit === 'varsity') fit += 6;

    // Deterministic tie-breaker per candidate name so two candidates with similar resumes still feel distinct
    const tie = ((seed + preset.number * 31) % 100) / 1000;
    return { preset, fit: fit + tie };
  }).sort((a, b) => b.fit - a.fit);

  const topMatches = scored.slice(0, 6).map((s) => s.preset);
  const explicitPreset = getAvatarById(input.preferredAvatarId);
  const chosenPreset = explicitPreset || topMatches[0] || AVATAR_CATALOG[0];

  const primary = resolveAvatarForUser({
    ...input,
    preferredAvatarId: chosenPreset.id,
  });

  // Build crisp, resume-grounded explanation chips
  const matchReasons: string[] = [];
  if (input.name && input.name.trim()) {
    matchReasons.push(`Name “${input.name.trim()}” → ${inferredGender} 3D styling`);
  } else {
    matchReasons.push(`Gender style → ${inferredGender}`);
  }
  if ((input.skills || []).length > 0) {
    matchReasons.push(`Skills (${(input.skills || []).slice(0, 3).join(', ')}) → ${DOMAIN_PERSONA_LABELS[inferredDomain]}`);
  } else {
    matchReasons.push(`Track → ${DOMAIN_PERSONA_LABELS[inferredDomain]}`);
  }
  if (hasHackathonOrAward) matchReasons.push('Achievements / Awards → Champion aura & party motion');
  if (hasDegree) matchReasons.push(`Degree (${input.degree || 'Graduate'}) → Scholar traits`);
  if (hasProjects) matchReasons.push(`${(input.projects || []).length} Project(s) → Builder outfit`);
  if (hasCerts) matchReasons.push(`${(input.certifications || []).length} Certification(s) → Pro accessories`);
  if (typeof input.score === 'number' && input.score > 0) {
    const motionLabel =
      primary.motion === 'celebrate'
        ? 'Celebrating 🎉'
        : primary.motion === 'dance'
        ? 'Dancing 🕺'
        : primary.motion === 'jump'
        ? 'Jumping 🦘'
        : 'Waving Hii! 👋';
    matchReasons.push(`Score ${input.score}/100 → ${motionLabel}`);
  }

  const earnedBadges: string[] = [];
  if (hasDegree) earnedBadges.push('🎓 Degree');
  if (hasProjects) earnedBadges.push('⚡ Shipped Projects');
  if (hasExperience) earnedBadges.push('💼 Experience');
  if (hasHackathonOrAward) earnedBadges.push('🏆 Awards');
  if (hasCerts) earnedBadges.push('📜 Certified');

  return {
    primary,
    topMatches,
    matchReasons: matchReasons.slice(0, 5),
    resumePersona: DOMAIN_PERSONA_LABELS[inferredDomain],
    earnedBadges,
  };
}

