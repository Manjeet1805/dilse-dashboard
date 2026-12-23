import Swipe from '@/components/Swipe';

// A template re-mounts on every navigation, so each tab change plays the swipe.
export default function Template({ children }: { children: React.ReactNode }) {
  return <Swipe>{children}</Swipe>;
}
