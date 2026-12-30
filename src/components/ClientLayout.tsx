import { Link, useLocation } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { PiHouse, PiTag, PiHeart, PiReceipt, PiUserCircle, PiShoppingBag, PiArrowRight } from "react-icons/pi";
import { useCart } from "@/lib/cart";
import { Logo } from "./Logo";
import { PushPrompt } from "./PushPrompt";
import { InstallPrompt } from "./InstallPrompt";
import { LanguageSwitch } from "./LanguageSwitch";
import { useI18n } from "@/i18n";
import { useAuth } from "@/lib/auth";
import { cn } from "@/lib/utils";

export function ClientLayout({ children, home = false }: { children: ReactNode; home?: boolean }) {
  const { t } = useI18n();
  const { user } = useAuth();
  const { count } = useCart();
  const path = useLocation({ select: (l) => l.pathname });
  const nav = [
    { to: "/" as const, text: t.nav.home, Icon: PiHouse },
    { to: "/offers" as const, text: t.nav.offers, Icon: PiTag },
    { to: "/favorites" as const, text: t.nav.favorites, Icon: PiHeart },
    { to: "/orders" as const, text: t.nav.orders, Icon: PiReceipt },
    { to: "/account" as const, text: t.nav.account, Icon: PiUserCircle },
  ];
  return (
    <div className="min-h-screen w-full min-w-0 pb-20 lg:pb-0">
      <header className="bg-secondary text-secondary-foreground">
        <div className="mx-auto grid w-full min-w-0 max-w-6xl grid-cols-[minmax(0,1fr)_auto] items-center gap-2 sm:gap-4 lg:flex lg:justify-between px-5 py-5 md:px-8">
          <Link to="/" aria-label={t.app.name} className="min-w-0"><Logo /></Link>
          <nav className="hidden items-center gap-7 lg:flex" aria-label={t.nav.home}>
            {nav.slice(0, 4).map((n) => <Link key={n.to} to={n.to} className={cn("text-sm font-medium transition-colors hover:text-secondary-foreground", path === n.to ? "text-secondary-foreground" : "text-secondary-foreground/65")}>{n.text}</Link>)}
          </nav>
          <div className="flex shrink-0 items-center gap-2 sm:gap-3"><LanguageSwitch /><Link to="/cart" aria-label={t.shop.cart} className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-secondary-foreground/20"><PiShoppingBag size={20} aria-hidden="true" />{count > 0 && <span className="absolute -end-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[11px] font-bold text-primary-foreground">{count}</span>}</Link><Link to={user ? "/account" : "/auth"} className="hidden min-h-11 items-center gap-2 rounded-full border border-secondary-foreground/20 px-4 text-sm font-medium lg:flex"><PiUserCircle size={20} />{user ? t.nav.account : t.common.signIn}</Link></div>
        </div>
      </header>
      <PushPrompt />
      {children}
      <footer className={cn("mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 border-t px-5 py-6 text-xs text-muted-foreground md:flex-row md:px-8 md:py-8", home && "mt-10")}><span>{t.app.name} · {t.app.city}</span><div className="flex flex-wrap items-center justify-center gap-4"><Link to="/privacy" className="underline underline-offset-4 hover:text-foreground">{t.privacy.link}</Link><Link to="/terms" className="underline underline-offset-4 hover:text-foreground">{t.terms.link}</Link><span>{t.home.cashOnly}</span></div></footer>
      {count > 0 && path !== "/cart" && <Link to="/cart" className="fixed inset-x-4 bottom-21 z-40 mx-auto flex min-h-13 max-w-md items-center justify-between gap-3 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-lift lg:bottom-6"><span className="flex items-center gap-2"><PiShoppingBag size={20} aria-hidden="true" />{t.shop.viewCart}<span className="rounded-full bg-primary-foreground/20 px-2 py-0.5 text-xs">{count}</span></span><PiArrowRight size={18} className="rtl:rotate-180" aria-hidden="true" /></Link>}
      <InstallPrompt />
      <nav className="fixed inset-x-0 bottom-0 z-40 flex border-t bg-surface px-2 pb-[env(safe-area-inset-bottom)] shadow-lift lg:hidden" aria-label={t.nav.home}>
        {nav.map(({ to, text, Icon }) => <Link key={to} to={to} className={cn("flex min-h-17 min-w-0 flex-1 flex-col items-center justify-center gap-1 px-1 text-center text-[10px] font-semibold", path === to ? "text-primary" : "text-muted-foreground")}><Icon size={24} aria-hidden="true" />{text}</Link>)}
      </nav>
    </div>
  );
}
