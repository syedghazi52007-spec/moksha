import Link from 'next/link';
import TokenTrackerSection from '@/components/TokenTrackerSection';
import Footer from '@/components/Footer';

export const metadata = {
  title: 'Track Your Token — Moksha by Adeela',
};

export default function TrackPage() {
  return (
    <div className="min-h-screen bg-obsidian text-ivory">
      <div className="px-5 pt-16 text-center">
        <Link href="/" className="text-[0.76rem] uppercase tracking-[0.16em] text-gold hover:underline">
          ← Back to Moksha by Adeela
        </Link>
      </div>
      <div className="pt-8">
        <TokenTrackerSection />
      </div>
      <Footer />
    </div>
  );
}
