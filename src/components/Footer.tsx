import Link from 'next/link';
import { SALON_ADDRESS, SALON_INSTAGRAM, SALON_NAME, waLink } from '@/lib/format';

export default function Footer() {
  return (
    <footer className="border-t border-[#CFA660]/20 bg-[#0D0906] px-5 pb-14 pt-12 text-[#E6D7BE]/75 md:px-16">
      <div className="mx-auto grid max-w-[1260px] grid-cols-1 gap-7 sm:grid-cols-2 md:grid-cols-4">
        <div>
          <div className="flex items-center gap-3">
            <img
              src="/favicon-96x96.png"
              alt="Moksha by Adeela logo"
              width={36}
              height={36}
              className="h-9 w-9 rounded-full border border-[#CFA660]/40 object-cover"
            />
            <div className="font-serif text-[1.75rem] tracking-[0.06em] text-[#FFF8EA] md:text-[1.95rem]">{SALON_NAME}</div>
          </div>
          <p className="mt-2.5 text-[0.84rem] leading-relaxed">
            {SALON_ADDRESS}. Where beauty meets elegance.
          </p>
        </div>
        <div>
          <div className="mb-3 text-[0.7rem] uppercase tracking-[0.2em] text-[#EBD39A]">Hours</div>
          <p className="text-[0.84rem] leading-[1.7]">
            Wed – Mon: 11:00 AM – 7:30 PM
            <br />
            Tuesday: Closed
          </p>
        </div>
        <div>
          <div className="mb-3 text-[0.7rem] uppercase tracking-[0.2em] text-[#EBD39A]">About & Policies</div>
          <Link href="/about" className="mb-2 block text-[0.84rem] text-[#F1E5D0]/85 hover:text-[#EBD39A]">
            About Moksha & Owner
          </Link>
          <Link href="/about#mission" className="mb-2 block text-[0.84rem] text-[#F1E5D0]/85 hover:text-[#EBD39A]">
            Mission & Vision
          </Link>
          <Link href="/about#privacy" className="mb-2 block text-[0.84rem] text-[#F1E5D0]/85 hover:text-[#EBD39A]">
            Privacy Policy
          </Link>
          <Link href="/about#terms" className="mb-2 block text-[0.84rem] text-[#F1E5D0]/85 hover:text-[#EBD39A]">
            Terms & Booking Policy
          </Link>
          <Link href="/track" className="mb-2 block text-[0.84rem] text-[#F1E5D0]/85 hover:text-[#EBD39A]">
            Track Token
          </Link>
        </div>
        <div>
          <div className="mb-3 text-[0.7rem] uppercase tracking-[0.2em] text-[#EBD39A]">Connect</div>
          <a
            href={waLink('Assalam o Alaikum Moksha by Adeela!')}
            target="_blank"
            rel="noreferrer"
            className="mb-2 block text-[0.84rem] text-[#F1E5D0]/85 hover:text-[#EBD39A]"
          >
            +92 304 6996103
          </a>
          <span className="block text-[0.84rem] text-[#F1E5D0]/85">{SALON_INSTAGRAM}</span>
        </div>
      </div>

      <div className="mx-auto mt-8 flex max-w-[1260px] flex-wrap justify-between gap-2.5 border-t border-[#CFA660]/20 pt-4 text-[0.76rem]">
        <span>© 2026 {SALON_NAME} · Gujrat</span>
        <span>Luxury Bridal & Beauty Studio</span>
      </div>
    </footer>
  );
}
