"use server";

import { connectToDatabase } from "@/database/mongoose";
import { StartSessionResult, StopSessionResult } from "@/types";
import {
  getCurrentBillingPeriodStart,
  PLAN_LIMITS,
} from "@/lib/subscription-constants";
import { getUserPlan } from "@/lib/subscription.server";
import VoiceSession from "@/database/models/voice-session.model";
import { auth } from "@clerk/nextjs/server";

export const startVoiceSession = async (
  clerkId: string,
  bookId: string,
): Promise<StartSessionResult> => {
  try {
    const { userId } = await auth();

    if (!userId || userId !== clerkId) {
      return { success: false, error: "Unauthorized" };
    }

    await connectToDatabase();
    const plan = await getUserPlan();
    const limits = PLAN_LIMITS[plan];
    const billingPeriodStart = getCurrentBillingPeriodStart();
    const sessionCount = await VoiceSession.countDocuments({
      clerkId: userId,
      billingPeriodStart,
    });

    if (
      limits.maxSessionsPerMonth !== null &&
      sessionCount >= limits.maxSessionsPerMonth
    ) {
      return {
        success: false,
        error: `You have reached the ${limits.maxSessionsPerMonth} voice sessions per month included with your ${plan} plan. Please upgrade to continue.`,
        isBillingError: true,
      };
    }

    const session = await VoiceSession.create({
      clerkId: userId,
      bookId,
      startedAt: new Date(),
      billingPeriodStart,
      durationSeconds: 0,
    });

    return {
      success: true,
      sessionId: session._id.toString(),
      maxDurationMinutes: limits.maxSessionMinutes,
    };
  } catch (error) {
    console.error(error);
    return { success: false, error: "Failed to start voice session" };
  }
};

export const stopVoiceSession = async (
  sessionId: string,
): Promise<StopSessionResult> => {
  try {
    const { userId } = await auth();
    if (!userId) {
      return { success: false, error: "Unauthorized" };
    }

    await connectToDatabase();
    const session = await VoiceSession.findOne({ _id: sessionId, clerkId: userId });

    if (!session) {
      return { success: false, error: "Session not found" };
    }

    if (session.endedAt) {
      return { success: true };
    }

    const endedAt = new Date();
    const maxDurationSeconds = PLAN_LIMITS[(await getUserPlan())].maxSessionMinutes * 60;
    session.endedAt = endedAt;
    session.durationSeconds = Math.min(
      Math.floor((endedAt.getTime() - session.startedAt.getTime()) / 1000),
      maxDurationSeconds,
    );
    await session.save();

    return { success: true };
  } catch (error) {
    console.error(error);
    return { success: false, error: "Failed to stop voice session" };
  }
};
