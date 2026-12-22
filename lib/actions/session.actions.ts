"use server";

import { connectToDatabase } from "@/database/mongoose";
import { StartSessionResult, StopSessionResult } from "@/types";
import { getCurrentBillingPeriodStart } from "../subscription-constants";
import VoiceSession from "@/database/models/voice-session.model";

export const startVoiceSession = async (
  clerkId: string,
  bookId: string,
): Promise<StartSessionResult> => {
  try {
    await connectToDatabase();
    const session = await VoiceSession.create({
      clerkId,
      bookId,
      startedAt: new Date(),
      billingPeriodStart: getCurrentBillingPeriodStart(),
      duration: 0,
    });

    return { success: true, sessionId: session._id.toString() };
  } catch (error) {
    console.error(error);
    return { success: false, error: "Failed to start voice session" };
  }
};

export const stopVoiceSession = async (
  sessionId: string,
  durationSeconds: number,
): Promise<StopSessionResult> => {
  try {
    await connectToDatabase();
    const result = await VoiceSession.findByIdAndUpdate(
      sessionId,
      { endedAt: new Date(), durationSeconds },
      { new: true },
    );

    if (!result) {
      return { success: false, error: "Session not found" };
    }
    return { success: true };
  } catch (error) {
    console.error(error);
    return { success: false, error: "Failed to stop voice session" };
  }
};
