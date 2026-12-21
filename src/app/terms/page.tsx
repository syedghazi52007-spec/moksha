import Link from 'next/link';
import type { Metadata } from 'next';
import { SALON_ADDRESS, SALON_NAME, waLink } from '@/lib/format';

export const metadata: Metadata = {
  title: 'Terms & Booking Policy',
  description: 'Appointment scheduling, bridal advance booking, Tuesday closing, and order policies for Moksha by Adeela in Gujrat.',
};

export default function TermsPage() {
  return (
    <main className="min-h-screen bg-[#120D09] px-5 py-16 text-[#F5EDE0] md:px-14">
      <div className="mx-auto max-w-[820px]">
        <Link href="/" className="text-[0.8rem] uppercase tracking-[0.18em] text-[#EBD39A] hover:underline">
          ← Back to Home
        </Link>
        <h1 className="mt-6 font-serif text-[clamp(2.4rem,4.6vw,3.6rem)] font-normal text-[#FFF8EA]">
          Terms & Booking Policy
        </h1>
        <p className="mt-2 text-sm text-[#D8C5A5]/80">Effective: 2026 · {SALON_NAME}, {SALON_ADDRESS}</p>

        <div className="mt-10 space-y-7 text-[0.95rem] leading-relaxed text-[#EADDC7]/90">
          <section className="rounded-2xl border border-[#CFA660]/25 bg-[#1A130D] p-6">
            <h2 className="font-serif text-[1.6rem] text-[#EBD39A]">1. Appointments & Queue Tokens</h2>
            <p className="mt-2">
              Online requests generate a pending queue token (`MK-...`). Our studio confirms your final approximate time window on WhatsApp. Studio hours are <strong>Wed–Mon, 11:00 AM – 7:30 PM PKT</strong>; we remain <strong>closed every Tuesday</strong> and on announced studio holidays.
            </p>
          </section>

          <section className="rounded-2xl border border-[#CFA660]/25 bg-[#1A130D] p-6">
            <h2 className="font-serif text-[1.6rem] text-[#EBD39A]">2. Pricing & Discounts</h2>
            <p className="mt-2">
              All service and retail product prices are calculated authoritatively on our server in PKR. Selecting 3 or more services in one booking unlocks an automatic 10% bundle discount. Final bridal customization rates are confirmed prior to event date.
            </p>
          </section>

          <section className="rounded-2xl border border-[#CFA660]/25 bg-[#1A130D] p-6">
            <h2 className="font-serif text-[1.6rem] text-[#EBD39A]">3. Cancellations & Rescheduling</h2>
            <p className="mt-2">
              Kindly inform us at least 24 hours before regular appointments and 7 days before bridal bookings to reschedule. Late arrivals beyond 20 minutes may be shifted to the next available slot.
            </p>
          </section>

          <section className="rounded-2xl border border-[#CFA660]/25 bg-[#1A130D] p-6">
            <h2 className="font-serif text-[1.6rem] text-[#EBD39A]">4. Retail Product Orders</h2>
            <p className="mt-2">
              Beauty Bag orders placed online are confirmed via WhatsApp for either Gujrat delivery or studio pickup. Opened or used cosmetic/skincare items cannot be returned for hygiene reasons.
            </p>
          </section>
        </div>

        <div className="mt-10">
          <a href={waLink('Assalam o Alaikum Moksha by Adeela! I have a question about booking policy.')} target="_blank" rel="noreferrer" className="btn-gold">
            Ask on WhatsApp
          </a>
        </div>
      </div>
    </main>
  );
}
