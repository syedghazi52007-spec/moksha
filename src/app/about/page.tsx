'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { SALON_ADDRESS, SALON_INSTAGRAM, SALON_NAME, waLink } from '@/lib/format';

interface OwnerInfo {
  name: string;
  role: string;
  bio: string;
  image_url: string;
}

const DEFAULT_OWNER: OwnerInfo = {
  name: 'Adeela',
  role: 'Founder & Lead Bridal Artist',
  bio: 'At Moksha by Adeela in River Garden, Gujrat, every appointment is crafted around calm, unhurried luxury. With dedicated expertise in HD bridal artistry, hair transformations, skin aesthetics, and organic mehendi, our studio blends timeless elegance with modern skin-first beauty.',
  image_url: '/assets/bridal_makeup.jpg',
};

export default function AboutMokshaPage() {
  const [owner, setOwner] = useState<OwnerInfo>(DEFAULT_OWNER);

  useEffect(() => {
    fetch('/api/catalog')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.owner) setOwner({ ...DEFAULT_OWNER, ...d.owner });
      })
      .catch(() => {});
  }, []);

  return (
    <main className="min-h-screen bg-gradient-to-b from-[#FAF5EB] via-[#F4E9D4] to-[#EBD8AE] px-5 py-12 text-[#1A130D] md:px-14 md:py-16">
      <div className="mx-auto max-w-[1040px]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link href="/" className="text-[0.78rem] font-semibold uppercase tracking-[0.18em] text-[#7D5B2B] hover:underline">
            ← Back to Home
          </Link>
          <div className="flex flex-wrap gap-2 text-[0.74rem] font-medium">
            <a href="#owner" className="rounded-full border border-[#7D5B2B]/30 bg-white/80 px-3 py-1 hover:bg-[#7D5B2B] hover:text-white">Owner</a>
            <a href="#mission" className="rounded-full border border-[#7D5B2B]/30 bg-white/80 px-3 py-1 hover:bg-[#7D5B2B] hover:text-white">Mission & Vision</a>
            <a href="#privacy" className="rounded-full border border-[#7D5B2B]/30 bg-white/80 px-3 py-1 hover:bg-[#7D5B2B] hover:text-white">Privacy Policy</a>
            <a href="#terms" className="rounded-full border border-[#7D5B2B]/30 bg-white/80 px-3 py-1 hover:bg-[#7D5B2B] hover:text-white">Booking Terms</a>
          </div>
        </div>

        <header className="mt-8">
          <div className="text-[0.72rem] font-semibold uppercase tracking-[0.24em] text-[#7D5B2B]">
            About {SALON_NAME}
          </div>
          <h1 className="mt-1 font-serif text-[clamp(2.2rem,4.6vw,3.6rem)] font-normal leading-tight text-[#18120C]">
            Where Beauty Meets Elegance
          </h1>
          <p className="mt-2 max-w-[640px] text-[0.95rem] text-[#554230]">
            {SALON_ADDRESS} · {SALON_INSTAGRAM} · Wed–Mon (11:00 AM – 7:30 PM, Tuesday Closed)
          </p>
        </header>

        {/* Owner Section: Left Image + Right Bio */}
        <section
          id="owner"
          className="mt-10 grid grid-cols-1 items-center gap-7 rounded-[26px] border border-[#C7A15E]/35 bg-[#FFFBF4] p-6 shadow-[0_14px_38px_rgba(92,68,38,0.08)] md:grid-cols-12 md:p-9"
        >
          <div className="md:col-span-5">
            <div className="overflow-hidden rounded-[20px] border border-[#C7A15E]/35 bg-[#EFE3CC] aspect-[4/5]">
              <img
                src={owner.image_url || '/assets/bridal_makeup.jpg'}
                alt={owner.name}
                className="h-full w-full object-cover"
              />
            </div>
          </div>
          <div className="md:col-span-7">
            <div className="text-[0.68rem] font-semibold uppercase tracking-[0.22em] text-[#7D5B2B]">
              Founder & Creative Director
            </div>
            <h2 className="mt-1 font-serif text-[2.2rem] font-normal text-[#18120C]">
              {owner.name}
            </h2>
            <p className="text-[0.86rem] font-medium text-[#8C6833]">{owner.role}</p>
            <p className="mt-4 text-[0.95rem] leading-relaxed text-[#4C3A29]">
              {owner.bio}
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <a
                href={waLink('Assalam o Alaikum Moksha by Adeela! I would like to book a consultation.')}
                target="_blank"
                rel="noreferrer"
                className="btn-dark"
              >
                Book a Consultation
              </a>
              <Link href="/#services" className="rounded-full border border-[#7D5B2B]/40 px-5 py-2.5 text-[0.76rem] font-semibold uppercase tracking-[0.1em] text-[#18120C] hover:bg-[#EFE1C6]">
                View Services
              </Link>
            </div>
          </div>
        </section>

        {/* Mission & Vision */}
        <section id="mission" className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-2">
          <div className="rounded-[22px] border border-[#C7A15E]/35 bg-[#FFFBF4] p-7">
            <div className="text-[0.68rem] font-semibold uppercase tracking-[0.22em] text-[#7D5B2B]">Our Mission</div>
            <h2 className="mt-1 font-serif text-[1.8rem] text-[#18120C]">Calm, Skin-First Luxury</h2>
            <p className="mt-3 text-[0.92rem] leading-relaxed text-[#4C3A29]">
              To offer every guest in Gujrat a serene, hygienic, and unhurried salon sanctuary using authentic products, tailored artistry, and transparent digital booking with live token tracking.
            </p>
          </div>
          <div className="rounded-[22px] border border-[#C7A15E]/35 bg-[#FFFBF4] p-7">
            <div className="text-[0.68rem] font-semibold uppercase tracking-[0.22em] text-[#7D5B2B]">Our Vision</div>
            <h2 className="mt-1 font-serif text-[1.8rem] text-[#18120C]">Gujrat&apos;s Signature Bridal House</h2>
            <p className="mt-3 text-[0.92rem] leading-relaxed text-[#4C3A29]">
              To set the standard for modern bridal and beauty experiences in Punjab — uniting luminous, timeless makeup artistry with effortless WhatsApp coordination and care.
            </p>
          </div>
        </section>

        {/* Privacy Policy */}
        <section id="privacy" className="mt-8 rounded-[22px] border border-[#C7A15E]/35 bg-[#FFFBF4] p-7 md:p-9">
          <div className="text-[0.68rem] font-semibold uppercase tracking-[0.22em] text-[#7D5B2B]">Privacy Policy</div>
          <h2 className="mt-1 font-serif text-[1.9rem] text-[#18120C]">Your Data & Privacy</h2>
          <div className="mt-4 space-y-3 text-[0.92rem] leading-relaxed text-[#4C3A29]">
            <p>
              <strong>Information We Collect:</strong> When you request an appointment token or place a Beauty Bag order, we collect only your name, WhatsApp phone number, selected services/products, preferred date, and optional delivery address.
            </p>
            <p>
              <strong>How We Use It:</strong> Your details are used solely to confirm appointments, share approximate time windows on WhatsApp, power your live queue token status, and coordinate product orders. We never sell or share client information with third parties.
            </p>
            <p>
              <strong>Data Storage & Security:</strong> All records are stored securely in Cloudflare D1 with server-side price verification and restricted admin access. To request removal of your booking history, simply message us on WhatsApp at <strong>+92 304 6996103</strong>.
            </p>
          </div>
        </section>

        {/* Terms & Booking Policy */}
        <section id="terms" className="mt-8 rounded-[22px] border border-[#C7A15E]/35 bg-[#FFFBF4] p-7 md:p-9">
          <div className="text-[0.68rem] font-semibold uppercase tracking-[0.22em] text-[#7D5B2B]">Terms & Booking Policy</div>
          <h2 className="mt-1 font-serif text-[1.9rem] text-[#18120C]">Studio Policies</h2>
          <ul className="mt-4 list-disc space-y-2 pl-5 text-[0.92rem] leading-relaxed text-[#4C3A29]">
            <li>Studio hours are <strong>Wednesday to Monday, 11:00 AM – 7:30 PM PKT</strong>. We are <strong>closed every Tuesday</strong>.</li>
            <li>Online requests generate a pending token (`MK-...`). Your final approximate time window is assigned and confirmed by the studio on WhatsApp.</li>
            <li>Selecting <strong>3 or more services</strong> in a single booking unlocks an automatic 10% bundle discount computed on our server.</li>
            <li>Please notify us at least 24 hours in advance for regular appointments and 7 days in advance for bridal bookings to reschedule.</li>
            <li>Opened or used retail beauty products cannot be returned for hygiene reasons.</li>
          </ul>
        </section>
      </div>
    </main>
  );
}
