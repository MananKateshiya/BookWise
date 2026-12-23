import { MAX_FILE_SIZE } from "@/lib/constants";
import { auth } from "@clerk/nextjs/server";
import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { NextResponse } from "next/server";
import { checkBookUploadLimitForUser } from "@/lib/subscription.server";

class BookLimitExceededError extends Error {}

export async function POST(request: Request): Promise<NextResponse> {
  try {
    const body = (await request.json()) as HandleUploadBody;
    const token = process.env.BOOKWISE_READ_WRITE_TOKEN;
    if (!token) {
      throw new Error("Vercel Blob read-write token is not configured.");
    }

    const jsonResponse = await handleUpload({
      token,
      body,
      request,
      onBeforeGenerateToken: async () => {
        const { userId } = await auth();
        if (!userId) throw new Error("Unauthorized: User not authenticated");

        const uploadLimit = await checkBookUploadLimitForUser(userId);
        if (!uploadLimit.allowed) {
          throw new BookLimitExceededError(uploadLimit.error);
        }

        return {
          allowedContentTypes: [
            "application/pdf",
            "image/jpeg",
            "image/png",
            "image/webp",
          ],
          addRandomSuffix: true,
          maximumSizeInBytes: MAX_FILE_SIZE,
          tokenPayload: JSON.stringify({ userId }),
        };
      },
      onUploadCompleted: async ({ blob }) => {
        console.log("File uploaded to blob:", blob.url);
      },
    });

    return NextResponse.json(jsonResponse);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "An unknown error occurred";
    const isBillingError = error instanceof BookLimitExceededError;
    const status = isBillingError
      ? 403
      : message.includes("Unauthorized")
        ? 401
        : 500;
    return NextResponse.json(
      { error: message, ...(isBillingError && { isBillingError }) },
      { status },
    );
  }
}
