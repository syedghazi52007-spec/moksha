import Link from 'next/link';
import Footer from '@/components/Footer';

export const metadata = {
  title: 'Mission & Vision — Moksha by Adeela',
};

export default function MissionPage() {
  return (
    <div className="min-h-screen bg-ivory text-ink">
      <div className="bg-obsidian px-5 pb-16 pt-28 text-center text-white md:px-14">
        <div className="text-[0.7rem] uppercase tracking-[0.24em] text-gold">Our Philosophy</div>
        <h1 className="mt-2 font-serif text-[clamp(2.4rem,5vw,4rem)] font-normal">Mission & Vision</h1>
        <Link href="/" className="mt-4 inline-block text-[0.78rem] uppercase tracking-[0.14em] text-gold hover:underline">
          ← Back to Home
        </Link>
      </div>

      <main className="mx-auto max-w-[820px] space-y-10 px-5 py-16 text-[1rem] leading-relaxed text-ink/85">
        <section>
          <h2 className="font-serif text-[2rem] text-ink">Mission</h2>
          <p className="mt-3">
            To offer calm, skin-first aesthetics, precision hair care, and unhurried bridal artistry in River Garden, Gujrat — built around transparent pricing and serene hospitality.
          </p>
        </section>
        <section>
          <h2 className="font-serif text-[2rem] text-ink">Vision</h2>
          <p className="mt-3">
            To be Gujrat&apos;s most trusted destination for timeless elegance, combining luxury studio craftsmanship with modern, effortless online booking and live queue transparency.
          </p>
        </section>
      </main>

      <Footer />
    </div>
  );
}
