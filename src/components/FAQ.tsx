import React, { useState } from 'react';
import { ChevronDown, HelpCircle } from 'lucide-react';

export interface FAQItem {
  question: string;
  answer: string;
}

export const FAQS: FAQItem[] = [
  {
    question: 'What paper and print quality are Wallify posters?',
    answer:
      'Every Wallify poster is printed on ultra-thick 300 GSM premium matte art paper using archival, fade-resistant HD inks. The glare-free matte finish delivers deep contrast, vibrant colors, and crisp typography under any room lighting.',
  },
  {
    question: 'Do posters come with frames or unframed?',
    answer:
      'You have complete flexibility! You can order posters unframed or with our sleek, lightweight matte black frames featuring shatterproof crystal-clear acrylic glass. Framing add-ons are available for A5 (+₹299) and A4 (+₹399) sizes and come ready to hang.',
  },
  {
    question: 'What sizes are available for room makeover wall posters?',
    answer:
      'We offer 4 popular sizes for bedroom and hostel room makeovers: A6 (10.5 × 14.8 cm, ₹29) for phone cases and desk shelves; A5 (14.8 × 21 cm, ₹49) for compact collages; A4 (21 × 29.7 cm, ₹79) – our most popular size for movie posters for wall grids; and A3 (29.7 × 42 cm, ₹149) for statement Malayalam movie posters, Mohanlal, Mammootty, anime, and car prints.',
  },
  {
    question: 'How do bulk offers and free posters work?',
    answer:
      'Our tiered bulk savings unlock automatic free posters: Buy 5 Get 1 FREE, Buy 7 Get 2 FREE, Buy 10 Get 3 FREE, and Buy 20 Get 7 FREE! Free posters are automatically unlocked in your bag without needing coupon codes.',
  },
  {
    question: 'How long does order processing and delivery take across India?',
    answer:
      'Orders are processed and printed only after payment confirmation and normally dispatch within 1–2 business days. Prepaid shipping is free across all of India (Cash on Delivery is not available). Estimated delivery is 3–6 business days after dispatch; delivery estimates are not guaranteed and remote locations may require additional delivery time.',
  },
  {
    question: 'What is your return, replacement, and cancellation policy?',
    answer:
      'Because each print is made to order, general returns, change-of-mind returns, design/size selection exchanges, and standard order cancellations after placement are not accepted (custom orders cannot be cancelled once production begins). However, if you receive a damaged, defective, incorrect, or missing item, report it within 48 hours of delivery with a mandatory continuous unboxing video and requested photos for verification and replacement.',
  },
  {
    question: 'Can I print custom images or posters?',
    answer:
      'Yes! We provide custom high-definition poster printing. If you have your own artwork, anime edit, personal photos, or high-res images, contact us directly on WhatsApp and we will print them in any size you desire.',
  },
];

export const FAQ: React.FC = () => {
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  const toggle = (index: number) => {
    setOpenIndex((prev) => (prev === index ? null : index));
  };

  // Structured data for Google FAQPage schema
  const faqSchema = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: FAQS.map((item) => ({
      '@type': 'Question',
      name: item.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: item.answer,
      },
    })),
  };

  return (
    <section className="px-4 py-12 max-w-4xl mx-auto w-full" aria-labelledby="faq-heading">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }}
      />
      
      <div className="text-center mb-8">
        <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-primary/20 border border-primary/40 text-black text-xs font-black uppercase tracking-wider mb-3 shadow-sm">
          <HelpCircle className="w-3.5 h-3.5 text-black" />
          <span>Frequently Asked Questions</span>
        </div>
        <h2 id="faq-heading" className="text-2xl sm:text-3xl font-display text-black">
          Everything You Need to Know
        </h2>
        <p className="text-xs sm:text-sm text-black/70 mt-2 max-w-md mx-auto font-medium">
          Got questions about our prints, sizes, frames, or delivery? We’ve got answers.
        </p>
      </div>

      <div className="space-y-3">
        {FAQS.map((item, index) => {
          const isOpen = openIndex === index;
          return (
            <div
              key={index}
              className="rounded-2xl border border-black/10 bg-black/[0.02] overflow-hidden transition-all duration-200 hover:border-black/20"
            >
              <button
                type="button"
                onClick={() => toggle(index)}
                aria-expanded={isOpen}
                aria-controls={`faq-answer-${index}`}
                id={`faq-question-${index}`}
                className="w-full text-left p-4 sm:p-5 flex items-center justify-between gap-4 cursor-pointer select-none"
              >
                <span className="font-bold text-sm sm:text-base text-black">
                  {item.question}
                </span>
                <ChevronDown
                  className={`w-4 h-4 shrink-0 transition-transform duration-300 ${
                    isOpen ? 'rotate-180 text-black' : 'text-black/50'
                  }`}
                />
              </button>

              {isOpen && (
                <div
                  id={`faq-answer-${index}`}
                  role="region"
                  aria-labelledby={`faq-question-${index}`}
                  className="px-4 sm:px-5 pb-5 pt-1 text-sm text-gray-700 leading-relaxed border-t border-black/10"
                >
                  {item.answer}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
};
