import Link from 'next/link';
import Footer from '@/components/Footer';

export const metadata = {
  title: 'Privacy Policy — Moksha by Adeela',
};

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-ivory text-ink">
      <div className="bg-obsidian px-5 pb-16 pt-28 text-center text-white md:px-14">
        <div className="text-[0.7rem] uppercase tracking-[0.24em] text-gold">Studio Policy</div>
        <h1 className="mt-2 font-serif text-[clamp(2.4rem,5vw,4rem)] font-normal">Privacy Policy</h1>
        <Link href="/" className="mt-4 inline-block text-[0.78rem] uppercase tracking-[0.14em] text-gold hover:underline">
          ← Back to Home
        </Link>
      </div>

      <main className="mx-auto max-w-[820px] space-y-6 px-5 py-16 text-[0.96rem] leading-relaxed text-ink/85">
        <p>
          <strong>Data Collected:</strong> We collect your name, WhatsApp phone number, preferred date, and selected services or beauty products solely to process your salon booking or order.
        </p>
        <p>
          <strong>No Third-Party Selling:</strong> Your contact information is never sold, rented, or shared with third-party advertisers.
        </p>
        <p>
          <strong>WhatsApp Confirmation:</strong> Appointment windows and order confirmations are shared directly via our official studio WhatsApp (+92 304 6996103).
        </p>
      </main>

      <Footer />
    </div>
  );
}
