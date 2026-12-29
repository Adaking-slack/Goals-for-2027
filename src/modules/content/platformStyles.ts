/**
 * Subtle visual dot/badge treatments per platform for quick calendar & board scanning.
 * Never used as the sole carrier of meaning — always paired with platform text.
 */
export function getPlatformDotClass(platform: string | null): string {
  switch (platform) {
    case 'Instagram':
      return 'bg-pink-500';
    case 'TikTok':
      return 'bg-slate-800 dark:bg-slate-200';
    case 'YouTube':
      return 'bg-red-500';
    case 'LinkedIn':
      return 'bg-sky-600';
    case 'Facebook':
      return 'bg-blue-600';
    case 'X':
      return 'bg-zinc-700 dark:bg-zinc-300';
    case 'Blog / Website':
      return 'bg-emerald-600';
    default:
      return 'bg-accent';
  }
}

export function getPriorityBadgeClass(priority: 'low' | 'medium' | 'high'): string {
  switch (priority) {
    case 'high':
      return 'bg-danger-bg text-danger-text';
    case 'medium':
      return 'bg-warning-bg text-warning-text';
    case 'low':
      return 'bg-subtle text-text-secondary';
  }
}
