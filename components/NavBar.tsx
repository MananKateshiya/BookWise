"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  SignedIn,
  SignedOut,
  SignInButton,
  SignUpButton,
  UserButton,
  useClerk,
  useUser,
} from "@clerk/nextjs";

import { cn } from "@/lib/utils";
import { useUserPlan } from "@/lib/subscription.client";

const NAV_ITEMS = [
  { label: "Library", href: "/" },
  { label: "Add New", href: "/books/new" },
  { label: "Subscription", href: "/subscriptions" },
] as const;

const isActiveRoute = (pathname: string, href: string): boolean => {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
};
const NavBar = () => {
  const pathname = usePathname();
  const { user } = useUser();
  const { openUserProfile } = useClerk();
  const { plan, isLoaded: isPlanLoaded } = useUserPlan();

  return (
    <header className="w-full fixed z-50 bg-(--bg-primary)">
      <div className="wrapper navbar-height py-4 flex justify-between items-center">
        <Link href="/" className="flex gap-0.5 items-center">
          <Image
            className="w-auto h-auto"
            src={"/assets/logo.png"}
            alt="BookWise"
            width={42}
            height={26}
          />
          <span className="logo-text">BookWise</span>
        </Link>

        <nav className="w-fit flex gap-7.5 items-center">
          {NAV_ITEMS.map(({ label, href }) => {
            const isActive = isActiveRoute(pathname, href);
            const isPlanLink = href === "/subscriptions";
            const isPaidPlan = isPlanLink && isPlanLoaded && plan !== "free";
            const displayLabel =
              isPlanLink && isPlanLoaded
                ? plan === "free"
                  ? "Subscribe"
                  : `${plan[0].toUpperCase()}${plan.slice(1)}`
                : label;

            return (
              <Link
                href={href}
                key={href}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "nav-link-base",
                  isPaidPlan
                    ? "rounded-full border border-[var(--border)] px-3 py-1 text-[var(--foreground)] hover:bg-[var(--accent)]"
                    : isActive
                      ? "nav-link-active"
                      : "text-black hover:opacity-70",
                )}
              >
                {displayLabel}
              </Link>
            );
          })}

          <div className="flex gap-7.5 items-center">
            <SignedOut>
              <SignInButton mode="modal">
                <button
                  type="button"
                  className="nav-link-base text-black hover:opacity-70 cursor-pointer"
                >
                  Sign in
                </button>
              </SignInButton>

              <SignUpButton mode="modal">
                <button
                  type="button"
                  className="rounded-xl bg-(--accent-warm) px-4 py-2 text-sm font-semibold text-white shadow-(--shadow-soft) transition hover:bg-(--accent-warm-hover) cursor-pointer"
                >
                  Sign up
                </button>
              </SignUpButton>
            </SignedOut>

            <SignedIn>
              <div className="nav-user-link">
                <UserButton userProfileMode="modal"  appearance={
                  {
                    elements: {
                      userButtonAvatarBox: "lg:w-10 lg:h-10",
                    },
                  }
                } />

                <span className="nav-user-name">{user?.firstName}</span>
              </div>
            </SignedIn>
          </div>
        </nav>
      </div>
    </header>
  );
};

export default NavBar;
