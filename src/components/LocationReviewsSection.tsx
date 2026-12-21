'use client';

import { MapPin, Star, ExternalLink } from 'lucide-react';
import { SALON_ADDRESS, SALON_HOURS } from '@/lib/format';

export interface GoogleInfo {
  maps_url: string;
  review_url: string;
  rating: string;
  review_count: string;
}

export default function LocationReviewsSection({ google }: { google: GoogleInfo }) {
  return (
    <section
      id="location"
      className="relative bg-gradient-to-b from-[#FAF5EB] to-[#F1E4CA] px-5 py-16 text-[#18120C] md:px-14 md:py-20"
    >
      <div className="mx-auto grid max-w-[1260px] grid-cols-1 gap-6 md:grid-cols-2">
        {/* Google Reviews Card */}
        <div className="flex flex-col justify-between rounded-[24px] border border-[#C7A15E]/35 bg-[#FFFBF4] p-7 shadow-[0_14px_34px_rgba(74,52,26,0.08)]">
          <div>
            <div className="text-[0.68rem] font-semibold uppercase tracking-[0.22em] text-[#7D5B2B]">
              Client Love · Google
            </div>
            <div className="mt-3 flex items-center gap-3">
              <div className="font-serif text-[3rem] leading-none text-[#18120C]">{google.rating}</div>
              <div>
                <div className="flex gap-0.5 text-[#C8963E]">
                  {[0, 1, 2, 3, 4].map((i) => (
                    <Star key={i} className="h-4 w-4 fill-[#C8963E]" />
                  ))}
                </div>
                <div className="mt-1 text-[0.82rem] text-[#5C4936]">
                  Based on <strong>{google.review_count} verified Google reviews</strong>
                </div>
              </div>
            </div>
            <p className="mt-4 text-[0.9rem] leading-relaxed text-[#52402F]">
              Loved your bridal look, facial, or styling at Moksha? Share your experience on Google in one click.
            </p>
          </div>
          <div className="mt-6 flex flex-wrap gap-3">
            <a
              href={google.review_url}
              target="_blank"
              rel="noreferrer"
              className="btn-gold px-5 py-2.5 text-[0.72rem]"
            >
              Leave a Google Review <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>

        {/* Location Card */}
        <div className="flex flex-col justify-between rounded-[24px] border border-[#C7A15E]/35 bg-[#17110C] p-7 text-[#FAF5EB] shadow-[0_18px_40px_rgba(16,11,6,0.22)]">
          <div>
            <div className="text-[0.68rem] font-semibold uppercase tracking-[0.22em] text-[#EBD39A]">
              Visit the Sanctuary
            </div>
            <h3 className="mt-2 font-serif text-[2rem] font-normal text-[#FFF8EA]">
              River Garden, Gujrat
            </h3>
            <p className="mt-2 flex items-start gap-2 text-[0.9rem] text-[#E7D8C0]/85">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#EBD39A]" />
              <span>{SALON_ADDRESS}</span>
            </p>
            <p className="mt-2 text-[0.84rem] text-[#D8C5A5]/80">{SALON_HOURS}</p>
          </div>
          <div className="mt-6">
            <a
              href={google.maps_url}
              target="_blank"
              rel="noreferrer"
              className="btn-outline-hero px-5 py-2.5 text-[0.72rem]"
            >
              Open in Google Maps <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
