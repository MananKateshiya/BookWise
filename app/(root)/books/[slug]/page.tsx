import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@clerk/nextjs/server";
import { ArrowLeft } from "lucide-react";

import { getBookBySlug } from "@/lib/actions/book.actions";
import VapiControls from "@/components/VapiControls";
import { getUserPlan } from "@/lib/subscription.server";
import { PLAN_LIMITS } from "@/lib/subscription-constants";

export default async function BookPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { userId } = await auth();

  // Require authentication
  if (!userId) {
    redirect("/sign-in");
  }

  const { slug } = await params;

  const result = await getBookBySlug(slug);

  // Redirect home if the book does not exist
  if (!result.success || !result.data) {
    redirect("/");
  }

  const plan = await getUserPlan();

  return (
    <div className="book-page-container">
      <div className="vapi-main-container">
        {/* Floating back button */}
        <Link
          href="/"
          className="back-btn-floating"
          aria-label="Back to library"
          style={{ textDecoration: "none" }}
        >
          <ArrowLeft className="w-5 h-5" aria-hidden="true" />
        </Link>

        {/* 2. Transcript area */}
        <VapiControls
          book={result.data}
          initialMaxDurationMinutes={PLAN_LIMITS[plan].maxSessionMinutes}
        />
      </div>
    </div>
  );
}
