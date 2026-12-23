"use client";

import { useAuth } from "@clerk/nextjs";
import { getPlanFromHas } from "@/lib/subscription-constants";

export const useUserPlan = () => {
  const { has, isLoaded, userId } = useAuth();

  return {
    plan: isLoaded && userId ? getPlanFromHas(has) : "free",
    isLoaded,
  } as const;
};
