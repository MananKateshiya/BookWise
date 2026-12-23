"use client";

import { SignedIn, useClerk } from "@clerk/nextjs";

export default function ManageSubscriptionButton() {
  const { openUserProfile } = useClerk();

  return (
    <SignedIn>
      <section className="w-full max-w-5xl rounded-2xl bg-white/80 p-6 text-center">
        <h2 className="text-xl font-semibold text-[#212a3b]">
          Manage your subscription
        </h2>
        <p className="mt-2 text-sm text-[#3d485e]">
          Review or cancel your plan. Cancellation takes
          effect at the end of your current billing period, so your plan
          features remain available until then.
        </p>
        <button
          type="button"
          onClick={() => openUserProfile()}
          className="mt-4 rounded-xl bg-(--accent-warm) px-5 py-2.5 text-sm font-semibold text-white shadow-(--shadow-soft) transition hover:bg-(--accent-warm-hover)"
        >
          Manage subscription
        </button>
      </section>
    </SignedIn>
  );
}
