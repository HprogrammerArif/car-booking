import Link from "next/link";
import { Plus } from "lucide-react";
import { FAQS } from "@/lib/mock/content";
import { SectionHead } from "./section-head";

/** The questions people ask before their first booking. */
const PICK = [0, 1, 2, 3, 4, 6];

export function FaqList() {
  return (
    <section id="faq" className="scroll-mt-32 bg-muted/40 py-14 sm:py-16 md:py-24 lg:py-32">
      <div className="mx-auto grid max-w-site gap-10 px-4 lg:grid-cols-[1fr_1.4fr] lg:gap-16">
        <div>
          <SectionHead eyebrow="Questions" lines={["Good to know."]} className="mb-0 md:mb-0 lg:grid-cols-1" />
          <p className="mt-5 max-w-sm text-muted-foreground">
            More answers in the <Link href="/help" className="font-medium text-foreground underline underline-offset-4">help center</Link>, or
            {" "}<Link href="/contact" className="font-medium text-foreground underline underline-offset-4">contact support</Link>.
          </p>
        </div>
        <div className="divide-y border-y">
          {PICK.map((i) => FAQS[i]).map((f) => (
            <details key={f.q} className="group">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-5 text-left font-medium marker:hidden md:text-lg [&::-webkit-details-marker]:hidden">
                {f.q}
                <span className="grid size-8 shrink-0 place-items-center rounded-full border transition-transform duration-300 group-open:rotate-45">
                  <Plus className="size-4" />
                </span>
              </summary>
              <p className="max-w-2xl pb-6 text-muted-foreground">{f.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
