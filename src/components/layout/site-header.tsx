import { Suspense } from "react";
import { Menu } from "lucide-react";
import { BRAND } from "@/lib/config";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { DesktopAccountNav, MobileAccountNav } from "./account-nav";
import { Logo } from "./logo";
import { DesktopNavLinks, MobileNavLinks } from "./nav-links";
import { ThemeToggle } from "./theme-toggle";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b bg-background/80 backdrop-blur print:hidden">
      <div className="mx-auto flex h-14 max-w-site md:h-16 items-center justify-between gap-4 px-4 lg:grid lg:grid-cols-[auto_1fr_auto] xl:grid-cols-[1fr_auto_1fr]">
        <Logo />
        <nav aria-label="Main" className="hidden items-center justify-center gap-6 text-[15px] font-medium lg:flex xl:gap-9">
          <DesktopNavLinks />
        </nav>
        <div className="hidden items-center gap-3 lg:flex lg:justify-self-end">
          <ThemeToggle className="size-10 rounded-full" />
          <Suspense fallback={<span aria-hidden className="h-10 w-56 lg:w-90" />}>
            <DesktopAccountNav />
          </Suspense>
        </div>
        <div className="flex items-center gap-1 lg:hidden">
          <ThemeToggle className="size-11 rounded-full" />
          <Sheet>
            <SheetTrigger render={<Button variant="ghost" size="icon" aria-label="Open menu" className="size-11 rounded-full" />}>
              <Menu className="size-5" />
            </SheetTrigger>
            {/* A panel that drops down from the top, full width: no side drawer. */}
            <SheetContent side="top" className="max-h-dvh gap-0 overflow-y-auto rounded-b-2xl pb-2">
              <SheetTitle className="flex h-14 items-center px-4 md:h-16">{BRAND.name}</SheetTitle>
              <nav aria-label="Mobile" className="mx-auto flex w-full max-w-md flex-col gap-1 px-4 pb-4">
                <MobileNavLinks />
                <Suspense fallback={null}>
                  <MobileAccountNav />
                </Suspense>
              </nav>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}
