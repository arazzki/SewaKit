"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import React, { Suspense, useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import type { LucideIcon } from "lucide-react";
import {
  Bell,
  User,
  Menu,
  X,
  ArrowUpRight,
  ChevronDown,
  Clock,
  CreditCard,
  ShieldCheck,
  Scale,
  RotateCcw,
  Star,
  Package,
  Wallet,
  Inbox,
  LogOut,
  Search,
  Route,
  HelpCircle,
} from "lucide-react";
import BrandLogo from "@/components/BrandLogo";
import { useConfirmLogout } from "@/components/useConfirmLogout";
import Button from "@/components/ui/button";
import { useRentalSession } from "@/context/RentalSessionContext";
import { getToken } from "@/lib/api";
import { fetchUnreadCount, UNREAD_CHANGED } from "@/lib/notifications";
import { fetchRentals } from "@/lib/rentals";
import { categoryIcon } from "@/components/catalog/categoryIcon";
import { useCatalogOverview } from "@/components/catalog/useCatalogOverview";

interface NavMenuItem {
  href: string;
  label: string;
  icon: LucideIcon;
  badgeCount?: number;
}

const TRANSACTION_MENU_ITEMS: NavMenuItem[] = [
  {
    href: "/rentals/request",
    label: "Ajukan Sewa",
    icon: Clock,
  },
  {
    href: "/payments",
    label: "Pembayaran",
    icon: CreditCard,
  },
  {
    href: "/handover",
    label: "Serah Terima",
    icon: ShieldCheck,
  },
  {
    href: "/disputes",
    label: "Deposit & Klaim",
    icon: Scale,
  },
  {
    href: "/rentals/cancellation",
    label: "Pembatalan",
    icon: RotateCcw,
  },
];

type DropdownKey = "katalog" | "transaksi" | "owner" | "akun" | null;

const PILL_SPRING = {
  type: "spring" as const,
  stiffness: 520,
  damping: 38,
};

function HeaderSearchInput({
  defaultQuery,
  onNavigate,
  mobile = false,
}: {
  defaultQuery: string;
  onNavigate?: () => void;
  mobile?: boolean;
}) {
  const router = useRouter();
  const [text, setText] = useState(defaultQuery);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = text.trim();
    router.push(
      trimmed ? `/catalog?q=${encodeURIComponent(trimmed)}` : "/catalog",
    );
    onNavigate?.();
  };

  return (
    <form
      onSubmit={handleSubmit}
      role="search"
      className={mobile ? "relative w-full" : "relative w-48 2xl:w-64"}
    >
      <Search className="pointer-events-none absolute left-3 z-10 top-1/2 size-3.5 -translate-y-1/2 text-ink-subtle" />
      <input
        type="search"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Cari alat, SKU..."
        aria-label="Cari alat di katalog"
        className="h-10 w-full rounded-full border border-ink/10 bg-white/60 pl-8 pr-7 text-sm text-ink placeholder:text-ink-subtle shadow-[inset_0_1px_0_rgba(255,255,255,0.85)] backdrop-blur-md transition focus:border-ink/40 focus:bg-white/90 focus:outline-none"
      />
      {text.length > 0 && (
        <button
          type="button"
          onClick={() => setText("")}
          aria-label="Bersihkan pencarian"
          className="absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer rounded p-0.5 text-ink-subtle hover:text-ink"
        >
          <X className="size-3" />
        </button>
      )}
    </form>
  );
}

function HeaderSearchWithParams({
  onNavigate,
  mobile = false,
}: {
  onNavigate?: () => void;
  mobile?: boolean;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const urlQuery = pathname.startsWith("/catalog")
    ? (searchParams.get("q") ?? "")
    : "";

  return (
    <HeaderSearchInput
      key={`${pathname === "/catalog" ? "cat" : "other"}:${urlQuery}`}
      defaultQuery={urlQuery}
      onNavigate={onNavigate}
      mobile={mobile}
    />
  );
}

function HeaderSearch({
  onNavigate,
  mobile = false,
}: {
  onNavigate?: () => void;
  mobile?: boolean;
}) {
  return (
    <Suspense
      fallback={
        <HeaderSearchInput
          defaultQuery=""
          onNavigate={onNavigate}
          mobile={mobile}
        />
      }
    >
      <HeaderSearchWithParams onNavigate={onNavigate} mobile={mobile} />
    </Suspense>
  );
}

function NavPillSurface({
  isActive,
  isHovered,
}: {
  isActive: boolean;
  isHovered: boolean;
}) {
  return (
    <>
      {isActive && (
        <motion.span
          layoutId="navbar-active-pill"
          transition={PILL_SPRING}
          className="pointer-events-none absolute inset-0 rounded-full bg-ink shadow-2xs"
        />
      )}
      {!isActive && isHovered && (
        <motion.span
          layoutId="navbar-hover-pill"
          transition={PILL_SPRING}
          className="pointer-events-none absolute inset-0 rounded-full border border-white/80 bg-white/80 shadow-2xs"
        />
      )}
    </>
  );
}

interface NavDropdownProps {
  navKey: string;
  label: string;
  heading: string;
  items: NavMenuItem[];
  pathname: string;
  isOpen: boolean;
  isHovered: boolean;
  onMouseEnter: () => void;
  onMouseLeave: () => void;
  onToggle: () => void;
  onClose: () => void;
  badgeCount?: number;
  widthClass?: string;
}

function NavDropdown({
  label,
  heading,
  items,
  pathname,
  isOpen,
  isHovered,
  onMouseEnter,
  onMouseLeave,
  onToggle,
  onClose,
  badgeCount,
  widthClass = "w-80",
}: NavDropdownProps) {
  const isActive = items.some((i) => pathname.startsWith(i.href));

  return (
    <div
      className="relative"
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
    >
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={isOpen}
        className={`relative inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-2 text-2xs xl:text-xs min-[90rem]:text-nav font-medium transition-colors ${
          isActive
            ? "text-canvas"
            : isOpen || isHovered
              ? "text-ink"
              : "text-ink-muted hover:text-ink"
        }`}
      >
        <NavPillSurface isActive={isActive} isHovered={isHovered || isOpen} />
        <span className="relative z-10">{label}</span>
        {typeof badgeCount === "number" && badgeCount > 0 && (
          <span className="relative z-10 rounded-full bg-accent px-1.5 py-0.2 font-mono text-2xs font-bold text-white">
            {badgeCount}
          </span>
        )}
        <ChevronDown
          className={`relative z-10 size-4 transition-transform duration-150 ${
            isOpen ? "rotate-180" : ""
          }`}
        />
      </button>

      {isOpen && (
        <div
          className={`absolute left-0 top-full z-50 pt-2 ${widthClass}`}
          onMouseEnter={onMouseEnter}
          onMouseLeave={onMouseLeave}
        >
          <div className="glass-popover rounded-2xl border p-2">
            <div className="px-2.5 py-1.5 text-xs font-semibold text-ink-subtle">
              {heading}
            </div>
            <div className="space-y-0.5">
              {items.map((item) => {
                const Icon = item.icon;
                const active = pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={onClose}
                    className={`flex items-center gap-2.5 rounded-xl p-2.5 transition ${
                      active
                        ? "bg-canvas text-ink"
                        : "text-ink-muted hover:bg-surface-subtle hover:text-ink"
                    }`}
                  >
                    <div
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border ${
                        active
                          ? "border-ink bg-ink text-canvas"
                          : "border-hairline bg-canvas text-ink"
                      }`}
                    >
                      <Icon className="size-3.5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-semibold text-ink">
                          {item.label}
                        </p>
                        {typeof item.badgeCount === "number" &&
                          item.badgeCount > 0 && (
                            <span className="rounded-md bg-warning-subtle px-1.5 py-0.5 font-mono text-xs font-bold text-warning-ink">
                              {item.badgeCount} baru
                            </span>
                          )}
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function Navbar() {
  const pathname = usePathname();
  const { session } = useRentalSession();
  const confirmLogout = useConfirmLogout();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [openDropdown, setOpenDropdown] = useState<DropdownKey>(null);
  const [hoveredNav, setHoveredNav] = useState<string | null>(null);
  const headerRef = useRef<HTMLElement>(null);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const isStudent = session.role === "mahasiswa";
  const isModerator = session.role === "moderator";
  const isGuest = session.role === "guest";

  const { categories, total: itemTotal, isLoading: isCatalogLoading } = useCatalogOverview(pathname);

  // Id akun ikut disimpan supaya angka milik akun sebelumnya tidak tampil setelah berganti akun.
  const [counts, setCounts] = useState({ userId: session.id, pendingOwner: 0, unread: 0 });
  const isOwnCounts = isStudent && counts.userId === session.id;
  const pendingOwnerCount = isOwnCounts ? counts.pendingOwner : 0;
  const unreadCount = isOwnCounts ? counts.unread : 0;

  useEffect(() => {
    if (!isStudent || !getToken()) return;
    let isStale = false;
    let isAnnounced = false;
    const userId = session.id;
    const update = (patch: { pendingOwner?: number; unread?: number }) => {
      if (isStale) return;
      setCounts((prev) => ({
        ...(prev.userId === userId ? prev : { userId, pendingOwner: 0, unread: 0 }),
        ...patch,
      }));
    };

    // Hanya angka di menu; galatnya sudah tampil di halaman masing-masing.
    fetchRentals("OWNER", ["MENUNGGU_PERSETUJUAN"])
      .then((result) => update({ pendingOwner: result.meta.total }))
      .catch(() => {});
    fetchUnreadCount()
      .then((unread) => {
        // Halaman notifikasi bisa sudah mengirim angka yang lebih baru.
        if (!isAnnounced) update({ unread });
      })
      .catch(() => {});

    const onUnreadChanged = (e: Event) => {
      isAnnounced = true;
      update({ unread: (e as CustomEvent<number>).detail });
    };
    window.addEventListener(UNREAD_CHANGED, onUnreadChanged);
    return () => {
      isStale = true;
      window.removeEventListener(UNREAD_CHANGED, onUnreadChanged);
    };
  }, [pathname, session.id, isStudent]);

  const ownerMenuItems: NavMenuItem[] = [
    {
      href: "/owner/requests",
      label: "Permohonan Masuk",
      icon: Inbox,
      badgeCount: pendingOwnerCount,
    },
    {
      href: "/owner/items",
      label: "Barang Saya",
      icon: Package,
    },
    {
      href: "/owner/wallet",
      label: "Dompet",
      icon: Wallet,
    },
  ];

  const clearCloseTimer = () => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  const scheduleCloseNavDropdown = () => {
    clearCloseTimer();
    closeTimerRef.current = setTimeout(() => {
      setOpenDropdown((prev) => (prev === "akun" ? prev : null));
    }, 140);
  };

  const closeAllMenus = () => {
    clearCloseTimer();
    setOpenDropdown(null);
    setHoveredNav(null);
  };

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setOpenDropdown(null);
      }
    }
    function onClickOutside(e: MouseEvent) {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        setOpenDropdown(null);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("mousedown", onClickOutside);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("mousedown", onClickOutside);
      if (closeTimerRef.current) {
        clearTimeout(closeTimerRef.current);
      }
    };
  }, []);

  const isBerandaActive = pathname === "/";
  const isCaraKerjaActive = pathname.startsWith("/cara-kerja");
  const isCatalogActive = pathname.startsWith("/catalog");
  const isBantuanActive = pathname.startsWith("/bantuan");
  const isUserMenuActive =
    pathname.startsWith("/profile") || pathname.startsWith("/reviews");

  const handleBerandaClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    closeAllMenus();
    setMobileMenuOpen(false);
    if (pathname === "/") {
      e.preventDefault();
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handleLogout = async () => {
    if (!(await confirmLogout())) return;
    closeAllMenus();
    setMobileMenuOpen(false);
  };

  const sewakanHref = isStudent
    ? "/owner/items"
    : "/login?redirect=/owner/items";

  return (
    <header ref={headerRef} className="sticky top-0 z-40 pt-3 pb-1">
      <div className="page-container">
        <div className="glass-nav flex items-center justify-between gap-3 rounded-2xl px-4 py-2.5 sm:px-5">
        <BrandLogo
          size="md"
          theme="light"
          showTagline
          taglineClassName="hidden min-[108rem]:block"
          onClick={() => {
            closeAllMenus();
            setMobileMenuOpen(false);
          }}
        />

        {/* Center Desktop Navigation */}
        <nav
          aria-label="Navigasi Utama"
          onMouseLeave={() => {
            setHoveredNav(null);
            scheduleCloseNavDropdown();
          }}
          className="hidden lg:flex items-center gap-0.5 rounded-full border border-ink/8 bg-white/45 p-1 shadow-[inset_0_1px_0_rgba(255,255,255,0.8)] backdrop-blur-md"
        >
          {/* 1. Beranda (Guest & Mahasiswa) */}
          {!isModerator && (
            <Link
              href="/"
              onClick={handleBerandaClick}
              onMouseEnter={() => {
                clearCloseTimer();
                setHoveredNav("beranda");
                setOpenDropdown((prev) => (prev === "akun" ? prev : null));
              }}
              className={`relative whitespace-nowrap rounded-lg px-3 py-2 text-2xs xl:text-xs min-[90rem]:text-nav font-medium transition-colors ${
                isBerandaActive
                  ? "text-canvas"
                  : hoveredNav === "beranda"
                    ? "text-ink"
                    : "text-ink-muted hover:text-ink"
              }`}
            >
              <NavPillSurface
                isActive={isBerandaActive}
                isHovered={hoveredNav === "beranda"}
              />
              <span className="relative z-10">Beranda</span>
            </Link>
          )}

          {/* 2. Katalog Mega-Menu (Guest & Mahasiswa) */}
          {!isModerator && (
            <div
              className="relative"
              onMouseEnter={() => {
                clearCloseTimer();
                setHoveredNav("katalog");
                setOpenDropdown("katalog");
              }}
              onMouseLeave={scheduleCloseNavDropdown}
            >
              <Link
                href="/catalog"
                onClick={closeAllMenus}
                aria-expanded={openDropdown === "katalog"}
                className={`relative inline-flex items-center gap-1 whitespace-nowrap rounded-lg px-3 py-2 text-2xs xl:text-xs min-[90rem]:text-nav font-medium transition-colors ${
                  isCatalogActive
                    ? "text-canvas"
                    : hoveredNav === "katalog" || openDropdown === "katalog"
                      ? "text-ink"
                      : "text-ink-muted hover:text-ink"
                }`}
              >
                <NavPillSurface
                  isActive={isCatalogActive}
                  isHovered={
                    hoveredNav === "katalog" || openDropdown === "katalog"
                  }
                />
                <span className="relative z-10">Katalog</span>
                <ChevronDown
                  className={`relative z-10 size-4 transition-transform duration-150 ${
                    openDropdown === "katalog" ? "rotate-180" : ""
                  }`}
                />
              </Link>

              {openDropdown === "katalog" && (
                <div
                  className="absolute left-0 top-full z-50 w-[34rem] pt-2"
                  onMouseEnter={() => {
                    clearCloseTimer();
                    setHoveredNav("katalog");
                    setOpenDropdown("katalog");
                  }}
                  onMouseLeave={scheduleCloseNavDropdown}
                >
                  <div className="glass-popover rounded-2xl border p-3">
                    <div className="mb-2 flex items-center justify-between px-1.5">
                      <span className="text-xs font-semibold text-ink-subtle">
                        Kategori Peralatan Kampus
                      </span>
                      <span className="text-xs text-ink-subtle">
                        <span className="font-mono font-semibold text-ink">
                          {isCatalogLoading ? "–" : itemTotal}
                        </span>{" "}
                        alat terdaftar
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-1.5">
                      {categories.map((cat) => {
                        const Icon = categoryIcon(cat.slug);
                        return (
                          <Link
                            key={cat.slug}
                            href={`/catalog?category=${cat.slug}`}
                            onClick={closeAllMenus}
                            className="group flex items-center gap-2.5 rounded-xl border border-transparent p-2.5 transition hover:border-hairline hover:bg-surface-subtle"
                          >
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-hairline bg-canvas text-ink transition group-hover:border-ink group-hover:bg-ink group-hover:text-canvas">
                              <Icon className="size-4" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-1.5">
                                <span className="text-sm leading-snug font-semibold text-ink group-hover:text-accent-ink">
                                  {cat.name}
                                </span>
                                <span className="shrink-0 rounded bg-surface-muted px-1.5 py-0.5 font-mono text-xs font-semibold text-ink-muted">
                                  {cat.itemCount}
                                </span>
                              </div>
                            </div>
                          </Link>
                        );
                      })}
                    </div>

                    <div className="mt-2.5 flex items-center justify-end border-t border-surface-muted px-1.5 pt-2.5">
                      <Link
                        href="/catalog"
                        onClick={closeAllMenus}
                        className="inline-flex items-center gap-1 text-sm font-semibold text-accent-ink hover:underline"
                      >
                        <span>Lihat semua katalog</span>
                        <ArrowUpRight className="size-3.5" />
                      </Link>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Guest Links: Cara Kerja & Sewakan Alat */}
          {isGuest && (
            <>
              <Link
                href="/cara-kerja"
                onClick={closeAllMenus}
                onMouseEnter={() => {
                  clearCloseTimer();
                  setHoveredNav("cara-kerja");
                  setOpenDropdown((prev) => (prev === "akun" ? prev : null));
                }}
                className={`relative whitespace-nowrap rounded-lg px-3 py-2 text-2xs xl:text-xs min-[90rem]:text-nav font-medium transition-colors ${
                  isCaraKerjaActive
                    ? "text-canvas"
                    : hoveredNav === "cara-kerja"
                      ? "text-ink"
                      : "text-ink-muted hover:text-ink"
                }`}
              >
                <NavPillSurface
                  isActive={isCaraKerjaActive}
                  isHovered={hoveredNav === "cara-kerja"}
                />
                <span className="relative z-10">Cara Kerja</span>
              </Link>

              <Link
                href={sewakanHref}
                onClick={closeAllMenus}
                onMouseEnter={() => {
                  clearCloseTimer();
                  setHoveredNav("sewakan");
                  setOpenDropdown((prev) => (prev === "akun" ? prev : null));
                }}
                className={`relative whitespace-nowrap rounded-lg px-3 py-2 text-2xs xl:text-xs min-[90rem]:text-nav font-medium transition-colors ${
                  hoveredNav === "sewakan"
                    ? "text-ink"
                    : "text-ink-muted hover:text-ink"
                }`}
              >
                <NavPillSurface
                  isActive={false}
                  isHovered={hoveredNav === "sewakan"}
                />
                <span className="relative z-10">Sewakan Alat</span>
              </Link>
            </>
          )}

          {/* Student Dropdowns: Sewaan Saya & Panel Pemilik */}
          {isStudent && (
            <>
              <NavDropdown
                navKey="transaksi"
                label="Sewaan Saya"
                heading="Alur Transaksi Penyewa"
                items={TRANSACTION_MENU_ITEMS}
                pathname={pathname}
                isOpen={openDropdown === "transaksi"}
                isHovered={hoveredNav === "transaksi"}
                onMouseEnter={() => {
                  clearCloseTimer();
                  setHoveredNav("transaksi");
                  setOpenDropdown("transaksi");
                }}
                onMouseLeave={scheduleCloseNavDropdown}
                onToggle={() =>
                  setOpenDropdown((prev) =>
                    prev === "transaksi" ? null : "transaksi",
                  )
                }
                onClose={closeAllMenus}
                widthClass="w-80"
              />

              <NavDropdown
                navKey="owner"
                label="Panel Pemilik"
                heading="Menu Pemilik Alat"
                items={ownerMenuItems}
                pathname={pathname}
                isOpen={openDropdown === "owner"}
                isHovered={hoveredNav === "owner"}
                onMouseEnter={() => {
                  clearCloseTimer();
                  setHoveredNav("owner");
                  setOpenDropdown("owner");
                }}
                onMouseLeave={scheduleCloseNavDropdown}
                onToggle={() =>
                  setOpenDropdown((prev) => (prev === "owner" ? null : "owner"))
                }
                onClose={closeAllMenus}
                badgeCount={pendingOwnerCount}
                widthClass="w-80"
              />
            </>
          )}

          {/* Bantuan (Guest & Mahasiswa) */}
          {!isModerator && (
            <Link
              href="/bantuan"
              onClick={closeAllMenus}
              onMouseEnter={() => {
                clearCloseTimer();
                setHoveredNav("bantuan");
                setOpenDropdown((prev) => (prev === "akun" ? prev : null));
              }}
              className={`relative whitespace-nowrap rounded-lg px-3 py-2 text-2xs xl:text-xs min-[90rem]:text-nav font-medium transition-colors ${
                isBantuanActive
                  ? "text-canvas"
                  : hoveredNav === "bantuan"
                    ? "text-ink"
                    : "text-ink-muted hover:text-ink"
              }`}
            >
              <NavPillSurface
                isActive={isBantuanActive}
                isHovered={hoveredNav === "bantuan"}
              />
              <span className="relative z-10">Bantuan</span>
            </Link>
          )}

          {/* Moderator Links */}
          {isModerator && (
            <>
              {[
                {
                  key: "mod-dashboard",
                  href: "/admin/dashboard",
                  label: "Dashboard",
                },
                {
                  key: "mod-categories",
                  href: "/admin/categories",
                  label: "Kategori Alat",
                },
                {
                  key: "mod-disputes",
                  href: "/disputes",
                  label: "Mediasi Sengketa",
                },
                {
                  key: "mod-withdrawals",
                  href: "/admin/withdrawals",
                  label: "Penarikan Dana",
                },
                {
                  key: "mod-catalog",
                  href: "/catalog",
                  label: "Katalog",
                },
              ].map((item) => {
                const active = pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.key}
                    href={item.href}
                    onClick={closeAllMenus}
                    onMouseEnter={() => setHoveredNav(item.key)}
                    className={`relative whitespace-nowrap rounded-lg px-3 py-2 text-2xs xl:text-xs min-[90rem]:text-nav font-medium transition-colors ${
                      active
                        ? "text-canvas"
                        : hoveredNav === item.key
                          ? "text-ink"
                          : "text-ink-muted hover:text-ink"
                    }`}
                  >
                    <NavPillSurface
                      isActive={active}
                      isHovered={hoveredNav === item.key}
                    />
                    <span className="relative z-10">{item.label}</span>
                  </Link>
                );
              })}
            </>
          )}
        </nav>

        {/* Right Group: Header Search + Role Auth Actions */}
        <div className="flex items-center gap-2">
          <div className="hidden xl:block">
            <HeaderSearch onNavigate={closeAllMenus} />
          </div>

          <div className="hidden sm:flex items-center gap-2">
            {isGuest ? (
              <>
                <Button href="/login" variant="outline" size="sm" className="rounded-full px-4 min-[90rem]:text-nav">
                  Masuk
                </Button>
                <Button href="/register" variant="accent" size="sm" className="rounded-full px-4 min-[90rem]:text-nav">
                  <span>Daftar</span>
                  <ArrowUpRight className="size-3.5" />
                </Button>
              </>
            ) : (
              <>
                {isStudent && (
                  <Button
                    href="/notifications"
                    variant={
                      pathname.startsWith("/notifications")
                        ? "primary"
                        : "outline"
                    }
                    size="icon"
                    title="Notifikasi"
                    aria-label={
                      unreadCount > 0
                        ? `Notifikasi, ${unreadCount} belum dibaca`
                        : "Notifikasi"
                    }
                    className="relative"
                  >
                    <Bell className="size-4" />
                    {unreadCount > 0 && (
                      <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-accent" />
                    )}
                  </Button>
                )}

                {/* Account Menu Dropdown (Student & Moderator) */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() =>
                      setOpenDropdown((prev) =>
                        prev === "akun" ? null : "akun",
                      )
                    }
                    aria-expanded={openDropdown === "akun"}
                    className={`inline-flex h-10 cursor-pointer items-center gap-2 rounded-full border px-3 text-2xs xl:text-xs min-[90rem]:text-nav font-semibold transition ${
                      isUserMenuActive || openDropdown === "akun"
                        ? "border-ink bg-ink text-canvas"
                        : "border-ink/12 bg-white/60 text-ink backdrop-blur-md hover:border-ink/35 hover:bg-white/85"
                    }`}
                  >
                    {isModerator ? (
                      <ShieldCheck className="size-3.5 text-accent" />
                    ) : (
                      <User className="size-3.5" />
                    )}
                    <span className="max-w-24 truncate">
                      {session.name.split(" ")[0]}
                    </span>
                    <ChevronDown
                      className={`size-3.5 transition-transform duration-150 ${
                        openDropdown === "akun" ? "rotate-180" : ""
                      }`}
                    />
                  </button>

                  {openDropdown === "akun" && (
                    <div className="glass-popover absolute right-0 top-full z-50 mt-2 w-72 rounded-2xl border p-2">
                      <div className="border-b border-surface-muted px-3 py-2.5">
                        <p className="truncate text-xs font-bold text-ink">
                          {session.name}
                        </p>
                        <p className="mt-0.5 truncate text-xs text-ink-subtle">
                          {session.nim
                            ? `NIM ${session.nim}`
                            : (session.email ?? "Moderator Kampus")}
                        </p>
                      </div>

                      <div className="mt-1 space-y-0.5">
                        {isStudent ? (
                          <>
                            <Link
                              href="/profile"
                              onClick={closeAllMenus}
                              className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-ink transition hover:bg-surface-subtle"
                            >
                              <User className="size-3.5 text-ink-muted" />
                              <span>Profil &amp; Identitas NIM</span>
                            </Link>
                            <Link
                              href="/reviews"
                              onClick={closeAllMenus}
                              className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-ink transition hover:bg-surface-subtle"
                            >
                              <Star className="size-3.5 text-accent" />
                              <span>Ulasan</span>
                            </Link>
                            <Link
                              href="/cara-kerja"
                              onClick={closeAllMenus}
                              className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-ink transition hover:bg-surface-subtle"
                            >
                              <Route className="size-3.5 text-ink-muted" />
                              <span>Cara Kerja</span>
                            </Link>
                            <Link
                              href="/bantuan"
                              onClick={closeAllMenus}
                              className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-ink transition hover:bg-surface-subtle"
                            >
                              <HelpCircle className="size-3.5 text-ink-muted" />
                              <span>Bantuan</span>
                            </Link>
                          </>
                        ) : (
                          <Link
                            href="/admin/dashboard"
                            onClick={closeAllMenus}
                            className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-ink transition hover:bg-surface-subtle"
                          >
                            <ShieldCheck className="size-3.5 text-forest" />
                            <span>Dashboard Moderasi</span>
                          </Link>
                        )}
                      </div>

                      <div className="mt-1 border-t border-surface-muted pt-1">
                        <button
                          type="button"
                          onClick={handleLogout}
                          className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-semibold text-danger transition hover:bg-danger-subtle"
                        >
                          <LogOut className="size-3.5" />
                          <span>Keluar dari Sesi</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>

          <Button
            variant="outline"
            size="icon"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="lg:hidden"
            aria-label="Toggle Menu"
          >
            {mobileMenuOpen ? (
              <X className="size-4" />
            ) : (
              <Menu className="size-4" />
            )}
          </Button>
        </div>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="page-container lg:hidden mt-2">
          <div className="glass-popover rounded-2xl border px-4 py-4 space-y-4">
          <div className="xl:hidden">
            <HeaderSearch
              mobile
              onNavigate={() => setMobileMenuOpen(false)}
            />
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <Link
              href="/"
              onClick={handleBerandaClick}
              className={`rounded-xl px-3.5 py-2.5 text-sm font-semibold ${
                isBerandaActive
                  ? "bg-ink text-canvas"
                  : "border border-hairline bg-surface text-ink"
              }`}
            >
              Beranda
            </Link>
            <Link
              href="/catalog"
              onClick={() => setMobileMenuOpen(false)}
              className={`rounded-xl px-3.5 py-2.5 text-sm font-semibold ${
                isCatalogActive
                  ? "bg-ink text-canvas"
                  : "border border-hairline bg-surface text-ink"
              }`}
            >
              Katalog{!isCatalogLoading && ` (${itemTotal})`}
            </Link>
          </div>

          {!isModerator && (
            <div>
              <span className="mb-1.5 block text-xs font-semibold text-ink-subtle">
                Kategori Alat
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                {categories.map((cat) => (
                  <Link
                    key={cat.slug}
                    href={`/catalog?category=${cat.slug}`}
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center justify-between rounded-xl border border-hairline bg-surface px-3 py-2 text-sm font-medium text-ink"
                  >
                    <span className="min-w-0 leading-snug">{cat.name}</span>
                    <span className="ml-1.5 font-mono text-xs text-ink-subtle">
                      {cat.itemCount}
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {isGuest && (
            <div className="grid grid-cols-3 gap-1.5">
              <Link
                href="/cara-kerja"
                onClick={() => setMobileMenuOpen(false)}
                className={`rounded-xl px-3 py-2 text-center text-sm font-medium ${
                  isCaraKerjaActive
                    ? "bg-ink text-canvas"
                    : "border border-hairline bg-surface text-ink"
                }`}
              >
                Cara Kerja
              </Link>
              <Link
                href={sewakanHref}
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-xl border border-hairline bg-surface px-3 py-2 text-center text-sm font-medium text-ink"
              >
                Sewakan Alat
              </Link>
              <Link
                href="/bantuan"
                onClick={() => setMobileMenuOpen(false)}
                className={`rounded-xl px-3 py-2 text-center text-sm font-medium ${
                  isBantuanActive
                    ? "bg-ink text-canvas"
                    : "border border-hairline bg-surface text-ink"
                }`}
              >
                Bantuan
              </Link>
            </div>
          )}

          {isStudent && (
            <>
              <div>
                <span className="mb-1.5 block text-xs font-semibold text-ink-subtle">
                  Sewaan Saya (Penyewa)
                </span>
                <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
                  {TRANSACTION_MENU_ITEMS.map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileMenuOpen(false)}
                      className={`rounded-xl px-3 py-2 text-sm font-medium ${
                        pathname.startsWith(item.href)
                          ? "bg-ink text-canvas"
                          : "bg-surface/80 text-ink hover:bg-surface-muted"
                      }`}
                    >
                      {item.label}
                    </Link>
                  ))}
                </div>
              </div>

              <div>
                <span className="mb-1.5 block text-xs font-semibold text-ink-subtle">
                  Panel Pemilik Alat
                </span>
                <div className="grid grid-cols-1 gap-1 sm:grid-cols-3">
                  {ownerMenuItems.map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileMenuOpen(false)}
                      className={`flex items-center justify-between rounded-xl px-3 py-2 text-sm font-medium ${
                        pathname.startsWith(item.href)
                          ? "bg-ink text-canvas"
                          : "bg-surface/80 text-ink hover:bg-surface-muted"
                      }`}
                    >
                      <span>{item.label}</span>
                      {typeof item.badgeCount === "number" &&
                        item.badgeCount > 0 && (
                          <span className="rounded bg-accent px-1.5 py-0.5 font-mono text-2xs font-bold text-white">
                            {item.badgeCount}
                          </span>
                        )}
                    </Link>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                <Link
                  href="/cara-kerja"
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-xl border border-hairline bg-surface px-3 py-2 text-sm font-medium text-ink"
                >
                  Cara Kerja
                </Link>
                <Link
                  href="/reviews"
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-xl border border-hairline bg-surface px-3 py-2 text-sm font-medium text-ink"
                >
                  Ulasan
                </Link>
                <Link
                  href="/bantuan"
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-xl border border-hairline bg-surface px-3 py-2 text-sm font-medium text-ink"
                >
                  Bantuan
                </Link>
              </div>
            </>
          )}

          {isModerator && (
            <div>
              <span className="mb-1.5 block text-xs font-semibold text-ink-subtle">
                Menu Moderator
              </span>
              <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
                <Link
                  href="/admin/dashboard"
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-xl bg-surface/80 px-3 py-2 text-sm font-medium text-ink"
                >
                  Dashboard Moderasi
                </Link>
                <Link
                  href="/admin/users"
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-xl bg-surface/80 px-3 py-2 text-sm font-medium text-ink"
                >
                  Pengguna
                </Link>
                <Link
                  href="/admin/categories"
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-xl bg-surface/80 px-3 py-2 text-sm font-medium text-ink"
                >
                  Kategori Alat
                </Link>
                <Link
                  href="/disputes"
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-xl bg-surface/80 px-3 py-2 text-sm font-medium text-ink"
                >
                  Mediasi Sengketa
                </Link>
                <Link
                  href="/admin/no-shows"
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-xl bg-surface/80 px-3 py-2 text-sm font-medium text-ink"
                >
                  Tidak Hadir
                </Link>
                <Link
                  href="/admin/refunds"
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-xl bg-surface/80 px-3 py-2 text-sm font-medium text-ink"
                >
                  Refund Gagal
                </Link>
                <Link
                  href="/admin/fines"
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-xl bg-surface/80 px-3 py-2 text-sm font-medium text-ink"
                >
                  Tagihan Denda
                </Link>
                <Link
                  href="/admin/withdrawals"
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-xl bg-surface/80 px-3 py-2 text-sm font-medium text-ink"
                >
                  Penarikan Dana
                </Link>
              </div>
            </div>
          )}

          <div className="flex flex-wrap gap-2 border-t border-hairline pt-3 sm:hidden">
            {isGuest ? (
              <>
                <Button
                  href="/login"
                  variant="outline"
                  size="sm"
                  className="text-sm"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  Masuk
                </Button>
                <Button
                  href="/register"
                  variant="accent"
                  size="sm"
                  className="text-sm"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  Daftar Akun
                </Button>
              </>
            ) : (
              <>
                {isStudent && (
                  <>
                    <Button
                      href="/notifications"
                      variant="outline"
                      size="sm"
                      className="text-sm"
                      onClick={() => setMobileMenuOpen(false)}
                    >
                      Notifikasi
                    </Button>
                    <Button
                      href="/profile"
                      variant="outline"
                      size="sm"
                      className="text-sm"
                      onClick={() => setMobileMenuOpen(false)}
                    >
                      Profil
                    </Button>
                  </>
                )}
                <Button variant="ghost" size="sm" className="text-sm" onClick={handleLogout}>
                  Keluar
                </Button>
              </>
            )}
          </div>
          </div>
        </div>
      )}
    </header>
  );
}
