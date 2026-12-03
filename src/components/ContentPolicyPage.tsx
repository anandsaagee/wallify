import React, { useEffect } from 'react';
import { SEO } from './SEO';
import { ExternalLink, Info, AlertTriangle, BookOpen, Truck, ShieldAlert, Ban } from 'lucide-react';
import { ecommercePolicy, ORGANIZATION_ID } from '../data/ecommercePolicy';
import { SITE_URL } from '../data/config';

/**
 * ContentPolicyPage — renders WallifyStore's consolidated Store & Content Policies
 * across /content-policy, /shipping-policy, /return-policy, and /cancellation-policy.
 * Matches WallifyStore design tokens (DM Serif Display / DM Sans, #FACB15 primary).
 */

const POLICY_DATE = '2 December 2026';
const CONTACT_EMAIL = 'wallifystore1@gmail.com';

const jsonLd = {
  '@context': 'https://schema.org',
  '@type': 'WebPage',
  name: 'Store, Shipping, Return & Content Policies | WallifyStore',
  url: `${SITE_URL}/content-policy`,
  description:
    'WallifyStore official policies covering free India prepaid shipping (no COD), 1-2 day order processing, 48-hour replacement with unboxing video, cancellations, and copyright/content guidelines.',
  publisher: {
    '@id': ORGANIZATION_ID,
  },
};

function getTargetSectionId(): string | null {
  if (typeof window === 'undefined') return null;
  if (window.location.hash) {
    return window.location.hash;
  }
  const path = window.location.pathname.toLowerCase();
  if (path === '/shipping-policy') return '#shipping-policy';
  if (path === '/return-policy') return '#return-policy';
  if (path === '/cancellation-policy') return '#cancellation-policy';
  return null;
}

/* ── Small reusable atoms ─────────────────────────────────────────────────── */

const SectionAnchor: React.FC<{ id: string }> = ({ id }) => (
  <span id={id} className="block -mt-20 pt-20" aria-hidden="true" />
);

const SectionHeading: React.FC<{ label: string; title: string }> = ({
  label,
  title,
}) => (
  <div className="mb-4">
    <span className="text-xs font-black text-primary uppercase tracking-widest font-body">
      {label}
    </span>
    <h2 className="text-2xl sm:text-3xl font-display text-black tracking-tight mt-1">
      {title}
    </h2>
  </div>
);

const Card: React.FC<{
  icon: React.ReactNode;
  title: string;
  body: string;
}> = ({ icon, title, body }) => (
  <div className="flex gap-4 bg-black/[0.03] border border-black/[0.07] rounded-2xl p-4 sm:p-5">
    <div className="shrink-0 w-10 h-10 rounded-xl bg-primary/20 flex items-center justify-center text-black">
      {icon}
    </div>
    <div>
      <h3 className="font-body text-sm font-black text-black mb-1">{title}</h3>
      <p className="font-body text-sm text-black/60 leading-relaxed">{body}</p>
    </div>
  </div>
);

/* ── Main component ───────────────────────────────────────────────────────── */

export const ContentPolicyPage: React.FC = () => {
  useEffect(() => {
    const syncScroll = () => {
      const targetId = getTargetSectionId();
      if (targetId) {
        requestAnimationFrame(() => {
          document.querySelector(targetId)?.scrollIntoView({ behavior: 'smooth' });
        });
      } else {
        window.scrollTo({ top: 0, behavior: 'instant' });
      }
    };
    syncScroll();
    window.addEventListener('hashchange', syncScroll);
    window.addEventListener('popstate', syncScroll);
    return () => {
      window.removeEventListener('hashchange', syncScroll);
      window.removeEventListener('popstate', syncScroll);
    };
  }, []);

  return (
    <>
      <SEO
        title="Store, Shipping, Return & Content Policies | WallifyStore"
        description="Official WallifyStore policies: free prepaid shipping across India (no COD), 1–2 business days processing, 3–6 business days delivery, no general returns, 48-hour replacement with unboxing video, cancellations, and content rights."
        canonicalUrl={`${SITE_URL}/content-policy`}
        type="website"
        jsonLd={jsonLd}
      />

      {/* ── Page shell ────────────────────────────────────────────────────── */}
      <div className="min-h-screen bg-background">

        {/* Hero strip */}
        <div className="bg-black/[0.02] border-b border-black/[0.06] px-4 pt-28 pb-10 sm:pt-32 sm:pb-12">
          <div className="max-w-2xl mx-auto">
            <span className="text-xs font-black text-primary uppercase tracking-widest font-body">
              WallifyStore · Policies &amp; Legal
            </span>
            <h1 className="text-3xl sm:text-5xl font-display text-black tracking-tight mt-2 leading-tight">
              Store, Shipping, Return &amp; Content Policies
            </h1>
            <p className="font-body text-sm text-black/55 mt-3 leading-relaxed max-w-xl">
              Clear guidelines covering WallifyStore order processing, free prepaid shipping across
              India, replacements for damaged or incorrect deliveries, cancellations, and intellectual
              property disclosures.
            </p>
          </div>
        </div>

        {/* ── Content ───────────────────────────────────────────────────── */}
        <div className="max-w-2xl mx-auto px-4 py-10 pb-24 space-y-14">

          {/* ── Table of Contents ──────────────────────────────────────────── */}
          <nav
            aria-label="Page contents"
            className="bg-black/[0.03] border border-black/[0.07] rounded-2xl p-5"
          >
            <div className="flex items-center gap-2 mb-4">
              <BookOpen className="w-4 h-4 text-black/50" aria-hidden="true" />
              <h2 className="font-body text-[11px] font-black uppercase tracking-widest text-black/60">
                Contents
              </h2>
            </div>
            <ol className="font-body text-sm space-y-2.5 list-none">
              {[
                { href: '#shipping-policy', label: '1', title: 'Shipping & Order Processing Policy' },
                { href: '#return-policy', label: '2', title: 'Return & Replacement Policy' },
                { href: '#cancellation-policy', label: '3', title: 'Cancellation Policy' },
                { href: '#section-a', label: 'A', title: 'Types of content we deal with' },
                { href: '#section-b', label: 'B', title: 'Our products are not official merchandise' },
                { href: '#section-c', label: 'C', title: 'Customer-uploaded artwork policy' },
                { href: '#section-d', label: 'D', title: 'Rights-holder contact and takedown' },
              ].map(({ href, label, title }) => (
                <li key={href}>
                  <a
                    href={href}
                    onClick={(e) => {
                      e.preventDefault();
                      document.querySelector(href)?.scrollIntoView({ behavior: 'smooth' });
                    }}
                    className="flex items-center gap-3 group focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-2 rounded-lg"
                  >
                    <span className="shrink-0 w-6 h-6 rounded-lg bg-primary/20 flex items-center justify-center text-[10px] font-black text-black group-hover:bg-primary transition-colors">
                      {label}
                    </span>
                    <span className="text-black/70 group-hover:text-black transition-colors underline decoration-transparent group-hover:decoration-primary decoration-[1.5px] underline-offset-3">
                      {title}
                    </span>
                  </a>
                </li>
              ))}
            </ol>
          </nav>

          {/* ══════════════════════════════════════════════════════════════════
              SECTION 1 — Shipping & Order Processing Policy
          ════════════════════════════════════════════════════════════════════ */}
          <section aria-labelledby="shipping-policy-heading">
            <SectionAnchor id="shipping-policy" />
            <SectionHeading label="Store Policy · Shipping" title="Shipping & Order Processing Policy" />
            <div className="space-y-4 font-body text-sm text-black/65 leading-relaxed">
              <div className="grid sm:grid-cols-2 gap-3">
                <Card
                  icon={<Truck className="w-5 h-5" aria-hidden="true" />}
                  title="Free Prepaid Shipping Across India"
                  body="All WallifyStore orders include free shipping throughout India. Prepaid payments only — Cash on Delivery (COD) is not available, and no hidden COD or shipping charges apply."
                />
                <Card
                  icon={<span className="text-base font-black" aria-hidden="true">⏱️</span>}
                  title="Order Processing & Delivery Time"
                  body={`Orders are processed and printed after payment confirmation and dispatched within ${ecommercePolicy.orderProcessing.processingDaysLabel}. Estimated delivery is ${ecommercePolicy.shipping.estimatedDeliveryLabel}.`}
                />
              </div>
              <p>
                After payment confirmation, your prints are queued for production and protective flat
                packaging. Dispatch normally takes {ecommercePolicy.orderProcessing.dispatchDaysLabel}.
              </p>
              <p>
                Transit times are estimated at {ecommercePolicy.shipping.estimatedDeliveryLabel}. Delivery
                timelines are estimates rather than guarantees, and remote or serviceable out-of-area PIN
                codes may require additional transit time depending on courier routing.
              </p>
            </div>
          </section>

          {/* ══════════════════════════════════════════════════════════════════
              SECTION 2 — Return & Replacement Policy
          ════════════════════════════════════════════════════════════════════ */}
          <section aria-labelledby="return-policy-heading">
            <SectionAnchor id="return-policy" />
            <SectionHeading label="Store Policy · Returns" title="Return & Replacement Policy" />
            <div className="space-y-4 font-body text-sm text-black/65 leading-relaxed">
              <p>
                Every poster at WallifyStore is printed to order on 300 GSM archival matte stock. For
                this reason, <strong>general returns are not accepted</strong> once an order has been
                delivered, including change-of-mind returns or exchange requests for incorrectly
                chosen poster designs or sizes (A6, A5, A4, A3). Minor variations between backlit
                digital displays and printed ink tones are normal in print production and are not
                grounds for replacement.
              </p>

              <Card
                icon={<ShieldAlert className="w-5 h-5" aria-hidden="true" />}
                title={`Eligible Replacements (${ecommercePolicy.returnPolicy.complaintWindowHours}-Hour Window)`}
                body="If your parcel arrives with transit damage, manufacturing defects, wrong prints, or missing items, we will gladly arrange a verified replacement when reported promptly."
              />

              <p className="font-semibold text-black/80">
                Replacement eligibility covers four verified situations:
              </p>
              <ul className="space-y-2 pl-1">
                {[
                  'Damaged products received in transit.',
                  'Defective print or frame finishing.',
                  'Incorrect poster design, size, or frame variant delivered.',
                  'Missing poster or item from your confirmed order.',
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <span className="shrink-0 mt-1.5 w-1.5 h-1.5 rounded-full bg-primary" aria-hidden="true" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>

              <div className="bg-primary/10 border border-primary/30 rounded-2xl p-5 space-y-2">
                <p className="font-body text-[11px] font-black uppercase tracking-widest text-black">
                  Mandatory Verification Process
                </p>
                <ul className="space-y-1.5 text-sm text-black/80">
                  <li>
                    • Report any issue within{' '}
                    <strong>{ecommercePolicy.returnPolicy.complaintWindowHours} hours of delivery</strong> via
                    WhatsApp (+91 77364 97186) or {CONTACT_EMAIL}.
                  </li>
                  <li>
                    • A clear, unedited <strong>360-degree unboxing video</strong> starting from the sealed
                    package label is mandatory as supporting evidence.
                  </li>
                  <li>
                    • Supporting photographs of the product/packaging and your order details may be
                    requested to complete verification.
                  </li>
                  <li>
                    • All replacement claims are subject to verification. Where replacement cannot be
                    fulfilled (for example, stock or fulfilment constraints), a refund will be processed in
                    accordance with this policy and applicable Indian consumer protection laws.
                  </li>
                </ul>
              </div>
            </div>
          </section>

          {/* ══════════════════════════════════════════════════════════════════
              SECTION 3 — Cancellation Policy
          ════════════════════════════════════════════════════════════════════ */}
          <section aria-labelledby="cancellation-policy-heading">
            <SectionAnchor id="cancellation-policy" />
            <SectionHeading label="Store Policy · Cancellations" title="Cancellation Policy" />
            <div className="space-y-4 font-body text-sm text-black/65 leading-relaxed">
              <Card
                icon={<Ban className="w-5 h-5" aria-hidden="true" />}
                title="Order Cancellation Rules"
                body="Standard orders are routed straight to print queue once placed and cannot be cancelled after successful placement. Custom or personalised print orders cannot be cancelled once production has started."
              />
              <p>
                Please double-check your poster selection, size, framing option, and delivery PIN code
                before confirming your prepaid order. Cancellation refunds are not offered for placed
                standard orders or in-production custom prints, except where required under applicable
                consumer protection laws.
              </p>
            </div>
          </section>

          {/* ══════════════════════════════════════════════════════════════════
              SECTION A — Types of content
          ════════════════════════════════════════════════════════════════════ */}
          <section aria-labelledby="section-a-heading">
            <SectionAnchor id="section-a" />
            <SectionHeading label="Section A" title="Types of content we deal with" />
            <p className="font-body text-sm text-black/60 leading-relaxed mb-5">
              To understand our policy, it helps to be clear about the categories
              of content that appear across our store.
            </p>

            <div className="space-y-3">
              <Card
                icon={<span className="text-lg" aria-hidden="true">🎨</span>}
                title="Fan Art"
                body="Artwork created by fans using characters, fictional worlds or other elements from existing entertainment properties. Fan art is a form of creative expression inspired by — but distinct from — officially produced material."
              />
              <Card
                icon={<span className="text-lg" aria-hidden="true">🖼️</span>}
                title="Unofficial Merchandise"
                body="Products that are not presented as official merchandise authorised by the entertainment company. We are transparent that our poster designs fall into this category and we do not claim any official affiliation."
              />
              <Card
                icon={<span className="text-lg" aria-hidden="true">✅</span>}
                title="Licensed Merchandise"
                body="Products made with the necessary commercial permissions from the relevant rights holders. We are not a licensed merchandiser; we do not represent any of our products as officially licensed unless expressly stated otherwise."
              />
            </div>
          </section>

          {/* ══════════════════════════════════════════════════════════════════
              SECTION B — Not official merchandise
          ════════════════════════════════════════════════════════════════════ */}
          <section aria-labelledby="section-b-heading">
            <SectionAnchor id="section-b" />
            <SectionHeading label="Section B" title="Our products are not official merchandise" />

            <div className="space-y-4 font-body text-sm text-black/65 leading-relaxed">
              <p>
                WallifyStore clearly distinguishes its products from officially
                licensed merchandise. We do not hold licences from studios,
                entertainment companies or rights holders, and we do not claim
                to do so. None of our posters should be understood as
                authorised, approved or endorsed by any property owner.
              </p>
              <p>
                This distinction, however, does not automatically make fan art
                lawful to sell commercially. Whether a particular design can be
                sold — and under what conditions — depends on the specific
                intellectual-property rights involved, the jurisdiction, and
                the way the design uses protected material.
              </p>
            </div>

            {/* Example box */}
            <div className="mt-5 bg-black/[0.03] border border-black/[0.07] rounded-2xl p-5">
              <div className="flex items-center gap-2 mb-3">
                <Info className="w-4 h-4 text-black/50 shrink-0" aria-hidden="true" />
                <span className="font-body text-[11px] font-black uppercase tracking-widest text-black/50">
                  Example
                </span>
              </div>
              <p className="font-body text-sm text-black/65 leading-relaxed italic">
                An independent artist creates a new Spider-Man illustration. The
                artist may own copyright in the original illustration, but
                Marvel-related character rights may still be involved. The
                artist's permission alone may not clear every right necessary
                for commercial merchandise.
              </p>
            </div>

            {/* Important callout */}
            <div className="mt-4 bg-primary/10 border border-primary/30 rounded-2xl p-5">
              <div className="flex items-start gap-3">
                <AlertTriangle
                  className="w-4 h-4 text-black shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div>
                  <p className="font-body text-[11px] font-black uppercase tracking-widest text-black mb-1">
                    Important
                  </p>
                  <p className="font-body text-sm text-black/75 leading-relaxed">
                    Our disclaimer is a disclosure about the nature of our
                    products. It is not a licence from Marvel, DC, Disney or any
                    other rights holder.
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* ══════════════════════════════════════════════════════════════════
              SECTION C — Customer-uploaded artwork
          ════════════════════════════════════════════════════════════════════ */}
          <section aria-labelledby="section-c-heading">
            <SectionAnchor id="section-c" />
            <SectionHeading label="Section C" title="Customer-uploaded artwork policy" />

            <div className="space-y-4 font-body text-sm text-black/65 leading-relaxed">
              <p>
                In addition to our own catalogue of poster designs, we offer a
                custom poster printing service. This service allows customers to
                upload their own image files and receive a professionally
                printed poster.
              </p>

              {/* Two-column difference explanation */}
              <div className="grid sm:grid-cols-2 gap-3 my-5">
                <div className="bg-black/[0.03] border border-black/[0.07] rounded-2xl p-4">
                  <h3 className="font-body text-xs font-black uppercase tracking-widest text-black mb-2">
                    Our catalogue designs
                  </h3>
                  <p className="font-body text-[13px] text-black/60 leading-relaxed">
                    Artwork produced or sourced by WallifyStore for our standard
                    product range. We are responsible for the decisions we make
                    about this content.
                  </p>
                </div>
                <div className="bg-black/[0.03] border border-black/[0.07] rounded-2xl p-4">
                  <h3 className="font-body text-xs font-black uppercase tracking-widest text-black mb-2">
                    Customer-uploaded artwork
                  </h3>
                  <p className="font-body text-[13px] text-black/60 leading-relaxed">
                    Files provided directly by the customer. The customer takes
                    full responsibility for ensuring they own the image or hold
                    the legal right to use it for printing.
                  </p>
                </div>
              </div>

              <p>
                Customers who upload an image must confirm, before submitting,
                that they own the image or have the legal right to use it for
                commercial printing purposes. We rely on this confirmation in
                good faith.
              </p>
              <p>
                WallifyStore is not responsible for copyright violations arising
                from customer-uploaded content. By submitting an image through
                our custom poster service, the customer accepts sole
                responsibility for any rights-related claims arising from that
                image.
              </p>
            </div>
          </section>

          {/* ══════════════════════════════════════════════════════════════════
              SECTION D — Rights-holder contact
          ════════════════════════════════════════════════════════════════════ */}
          <section aria-labelledby="section-d-heading">
            <SectionAnchor id="section-d" />
            <SectionHeading label="Section D" title="Rights-holder contact and takedown" />

            <div className="space-y-4 font-body text-sm text-black/65 leading-relaxed">
              <p>
                If you are a rights holder — or act on behalf of one — and
                believe that content displayed on WallifyStore infringes your
                intellectual-property rights, please contact us so we can review
                your concern promptly.
              </p>
              <p>
                To help us investigate your claim as quickly as possible, please
                include in your message:
              </p>
              <ul className="space-y-2 pl-1">
                {[
                  'A link to the specific product page on our site',
                  'A description of the work you believe has been infringed',
                  'Documentation or other evidence establishing your ownership of, or authority over, the relevant rights',
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <span
                      className="shrink-0 mt-1.5 w-1.5 h-1.5 rounded-full bg-primary"
                      aria-hidden="true"
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
              <p>
                We will review each valid notice and take appropriate action
                without undue delay.
              </p>
            </div>

            {/* Contact card */}
            <div className="mt-5 bg-black/[0.03] border border-black/[0.07] rounded-2xl p-5">
              <p className="font-body text-[11px] font-black uppercase tracking-widest text-black/50 mb-2">
                Contact for takedown requests
              </p>
              <a
                href={`mailto:${CONTACT_EMAIL}`}
                className="inline-flex items-center gap-2 font-body text-sm font-bold text-black hover:text-primary transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-2 rounded-sm"
              >
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                {CONTACT_EMAIL}
              </a>
            </div>
          </section>

          {/* ── Footer meta ───────────────────────────────────────────────── */}
          <footer className="border-t border-black/[0.08] pt-8 space-y-2">
            <p className="font-body text-xs text-black/40">
              Last updated: {POLICY_DATE}
            </p>
            <p className="font-body text-xs text-black/40 leading-relaxed max-w-lg">
              This page is for general information and is not legal advice. If
              you have specific legal questions about intellectual-property
              rights, please consult a qualified legal professional.
            </p>
          </footer>

        </div>
      </div>
    </>
  );
};
