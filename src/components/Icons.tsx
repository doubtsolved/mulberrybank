import React from 'react';
import {
  Accessibility20Regular,
  Add20Regular,
  ArrowCounterclockwise20Regular,
  ArrowDownload20Regular,
  ArrowLeft20Regular,
  ArrowRight20Regular,
  ArrowSyncCircle16Regular,
  ArrowSyncCircle20Regular,
  ArrowUpload20Regular,
  Beaker20Regular,
  BookOpen20Regular,
  Bookmark16Filled,
  Bookmark16Regular,
  Bookmark20Filled,
  Bookmark20Regular,
  BriefcaseMedical20Regular,
  Bug20Regular,
  Calendar20Regular,
  Checkmark20Regular,
  CheckmarkCircle16Filled,
  CheckmarkCircle16Regular,
  CheckmarkCircle20Filled,
  CheckmarkCircle20Regular,
  ChevronDown20Regular,
  ChevronLeft20Regular,
  ChevronRight20Regular,
  Circle16Regular,
  Circle20Regular,
  Copy20Regular,
  DataBarVertical20Regular,
  Delete20Regular,
  Dismiss20Regular,
  Doctor20Regular,
  DocumentText20Regular,
  Edit20Regular,
  Eye20Regular,
  EyeOff20Regular,
  Filter20Regular,
  Flag16Filled,
  Flag16Regular,
  Flag20Filled,
  Flag20Regular,
  FolderAdd20Regular,
  FolderOpen20Regular,
  Globe20Regular,
  HatGraduation20Regular,
  HeadphonesSoundWave20Regular,
  HeartPulse20Regular,
  History20Regular,
  Info20Regular,
  Key20Regular,
  Layer20Regular,
  Library20Regular,
  List20Regular,
  Microscope20Regular,
  Open20Regular,
  People20Regular,
  Person20Regular,
  Pill20Regular,
  Play20Regular,
  Print20Regular,
  Pulse20Regular,
  QuizNew20Regular,
  Scales20Regular,
  Search20Regular,
  Star16Filled,
  Star16Regular,
  Star20Filled,
  Star20Regular,
  Stethoscope20Regular,
  TextFontSize20Regular,
  Timer20Regular,
  Warning20Regular,
  WeatherMoon20Regular,
  WeatherSunny20Regular,
} from '@fluentui/react-icons';
import type { YearId } from '../types';

export {
  Add20Regular,
  ArrowCounterclockwise20Regular,
  ArrowDownload20Regular,
  ArrowLeft20Regular,
  ArrowRight20Regular,
  ArrowSyncCircle16Regular,
  ArrowSyncCircle20Regular,
  ArrowUpload20Regular,
  BookOpen20Regular,
  Bookmark16Filled,
  Bookmark16Regular,
  Bookmark20Filled,
  Bookmark20Regular,
  Calendar20Regular,
  Checkmark20Regular,
  CheckmarkCircle16Filled,
  CheckmarkCircle16Regular,
  CheckmarkCircle20Filled,
  CheckmarkCircle20Regular,
  ChevronDown20Regular,
  ChevronLeft20Regular,
  ChevronRight20Regular,
  Circle16Regular,
  Circle20Regular,
  Copy20Regular,
  DataBarVertical20Regular,
  Delete20Regular,
  Dismiss20Regular,
  DocumentText20Regular,
  Edit20Regular,
  Eye20Regular,
  EyeOff20Regular,
  Filter20Regular,
  Flag16Filled,
  Flag16Regular,
  Flag20Filled,
  Flag20Regular,
  FolderAdd20Regular,
  FolderOpen20Regular,
  HatGraduation20Regular,
  History20Regular,
  Info20Regular,
  Key20Regular,
  Layer20Regular,
  Library20Regular,
  List20Regular,
  Open20Regular,
  Play20Regular,
  Print20Regular,
  QuizNew20Regular,
  Search20Regular,
  Star16Filled,
  Star16Regular,
  Star20Filled,
  Star20Regular,
  Stethoscope20Regular,
  TextFontSize20Regular,
  Timer20Regular,
  Warning20Regular,
  WeatherMoon20Regular,
  WeatherSunny20Regular,
};

export function SubjectIcon({ slug, className }: { slug: string; className?: string }) {
  switch (slug) {
    case 'medicine':
      return <HeartPulse20Regular className={className} />;
    case 'surgery':
      return <BriefcaseMedical20Regular className={className} />;
    case 'obg':
      return <People20Regular className={className} />;
    case 'paediatrics':
      return <Person20Regular className={className} />;
    case 'ent':
      return <HeadphonesSoundWave20Regular className={className} />;
    case 'ophthalmology':
      return <Eye20Regular className={className} />;
    case 'community-medicine':
      return <Globe20Regular className={className} />;
    case 'forensic-medicine-toxicology':
      return <Scales20Regular className={className} />;
    case 'pathology':
      return <Microscope20Regular className={className} />;
    case 'microbiology':
      return <Bug20Regular className={className} />;
    case 'pharmacology':
      return <Pill20Regular className={className} />;
    case 'anatomy':
      return <Accessibility20Regular className={className} />;
    case 'physiology':
      return <Pulse20Regular className={className} />;
    case 'biochemistry':
      return <Beaker20Regular className={className} />;
    default:
      return <BookOpen20Regular className={className} />;
  }
}

export function YearIcon({ yearId, className }: { yearId: YearId; className?: string }) {
  switch (yearId) {
    case 'final':
      return <HatGraduation20Regular className={className} />;
    case 'part1':
      return <Stethoscope20Regular className={className} />;
    case 'year2':
      return <Microscope20Regular className={className} />;
    case 'year1':
      return <Doctor20Regular className={className} />;
  }
}

export function YieldStars({ count, size = 16 }: { count: number; size?: 16 | 20 }) {
  if (count <= 0) return null;
  const clamped = Math.min(3, Math.max(0, count));
  return (
    <span
      className="inline-flex items-center gap-0.5 align-middle"
      style={{ color: 'var(--star)' }}
      aria-label={`${clamped} of 3 high-yield stars`}
      title={`High-yield rating: ${clamped}/3`}
    >
      {[0, 1, 2].map((i) => {
        const filled = i < clamped;
        if (size === 16) {
          return filled ? (
            <Star16Filled key={i} className="w-3.5 h-3.5" />
          ) : (
            <Star16Regular key={i} className="w-3.5 h-3.5 opacity-30" />
          );
        }
        return filled ? (
          <Star20Filled key={i} className="w-4 h-4" />
        ) : (
          <Star20Regular key={i} className="w-4 h-4 opacity-30" />
        );
      })}
    </span>
  );
}
