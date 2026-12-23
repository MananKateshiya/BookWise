import { auth } from "@clerk/nextjs/server";
import { connectToDatabase } from "@/database/mongoose";
import Book from "@/database/models/book.model";
import {
  getPlanFromHas,
  PLAN_LIMITS,
  type PlanType,
} from "@/lib/subscription-constants";

type BookUploadLimitResult =
  | { allowed: true }
  | { allowed: false; error: string; isBillingError: true };

export const getUserPlan = async (): Promise<PlanType> => {
  const { has } = await auth();
  return getPlanFromHas(has);
};

export const checkBookUploadLimitForUser = async (
  userId: string,
): Promise<BookUploadLimitResult> => {
  await connectToDatabase();

  const plan = await getUserPlan();
  const { maxBooks } = PLAN_LIMITS[plan];
  const bookCount = await Book.countDocuments({ clerkId: userId });

  if (bookCount >= maxBooks) {
    return {
      allowed: false,
      error: `You have reached the maximum number of books allowed for your ${plan} plan (${maxBooks}). Please upgrade to add more books.`,
      isBillingError: true,
    };
  }

  return { allowed: true };
};
