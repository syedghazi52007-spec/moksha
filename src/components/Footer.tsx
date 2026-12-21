import Link from 'next/link';
import { SALON_ADDRESS, SALON_INSTAGRAM, SALON_NAME, waLink } from '@/lib/format';

export default function Footer() {
  return (
    <footer className="border-t border-gold/15 bg-obsidian px-5 pb-16 pt-14 text-ivory/75 md:px-16">
      <div className="mx-auto grid max-w-[1260px] grid-cols-1 gap-7 sm:grid-cols-2 md:grid-cols-4">
        <div>
          <div className="font-serif text-[2rem] tracking-[0.06em] text-white">{SALON_NAME}</div>
          <p className="mt-2.5 text-[0.86rem] leading-relaxed">
            {SALON_ADDRESS}. Where beauty meets elegance.
          </p>
        </div>
        <div>
          <div className="mb-3 text-[0.7rem] uppercase tracking-[0.2em] text-gold">Hours</div>
          <p className="text-[0.86rem] leading-[1.7]">
            Wed – Mon: 11:00 AM – 7:30 PM
            <br />
            Tuesday: Closed
          </p>
        </div>
        <div>
          <div className="mb-3 text-[0.7rem] uppercase tracking-[0.2em] text-gold">Studio</div>
          <Link href="/mission" className="mb-2 block text-[0.86rem] text-ivory/80 hover:text-gold">
            Mission & Vision
          </Link>
          <Link href="/privacy" className="mb-2 block text-[0.86rem] text-ivory/80 hover:text-gold">
            Privacy Policy
          </Link>
          <Link href="/track" className="mb-2 block text-[0.86rem] text-ivory/80 hover:text-gold">
            Track Token
          </Link>
        </div>
        <div>
          <div className="mb-3 text-[0.7rem] uppercase tracking-[0.2em] text-gold">Connect</div>
          <a
            href={waLink('Assalam o Alaikum Moksha by Adeela!')}
            target="_blank"
            rel="noreferrer"
            className="mb-2 block text-[0.86rem] text-ivory/80 hover:text-gold"
          >
            +92 304 6996103
          </a>
          <span className="block text-[0.86rem] text-ivory/80">{SALON_INSTAGRAM}</span>
        </div>
      </div>

      <div className="mx-auto mt-9 flex max-w-[1260px] flex-wrap justify-between gap-2.5 border-t border-gold/15 pt-4 text-[0.78rem]">
        <span>© 2026 {SALON_NAME} · Gujrat</span>
        <span>Sample PKR pricing shown for preview</span>
      </div>
    </footer>
  );
}
