export type PlanType = "free" | "bookworm" | "collector";

export const PLAN_LIMITS = {
  free: {
    maxBooks: 1,
    maxSessionsPerMonth: 5,
    maxSessionMinutes: 5,
    hasSessionHistory: false,
  },
  bookworm: {
    maxBooks: 10,
    maxSessionsPerMonth: 100,
    maxSessionMinutes: 15,
    hasSessionHistory: true,
  },
  collector: {
    maxBooks: 100,
    maxSessionsPerMonth: null,
    maxSessionMinutes: 60,
    hasSessionHistory: true,
  },
} as const satisfies Record<
  PlanType,
  {
    maxBooks: number;
    maxSessionsPerMonth: number | null;
    maxSessionMinutes: number;
    hasSessionHistory: boolean;
  }
>;

export const getPlanFromHas = (
  has: (params: { plan: string }) => boolean,
): PlanType => {
  if (has({ plan: "collector" })) return "collector";
  if (has({ plan: "bookworm" })) return "bookworm";
  return "free";
};

export const getCurrentBillingPeriodStart = (): Date => {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
};
