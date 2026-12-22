"use server";

import { CreateBook, TextSegment } from "@/types";
import { connectToDatabase } from "@/database/mongoose";
import { escapeRegex, generateSlug, serializeData } from "@/lib/utils";
import Book from "@/database/models/book.model";
import BookSegment from "@/database/models/book-segment.model";
import { issueSignedToken, presignUrl } from "@vercel/blob";
import mongoose from "mongoose";
import { auth } from "@clerk/nextjs/server";
// import {getUserPlan} from "@/lib/subscription.server";

export const getAllBooks = async (search?: string) => {
  try {
    await connectToDatabase();

    let query = {};

    if (search) {
      const escapedSearch = escapeRegex(search);
      const regex = new RegExp(escapedSearch, "i");
      query = {
        $or: [{ title: { $regex: regex } }, { author: { $regex: regex } }],
      };
    }

    const books = await Book.find(query).sort({ createdAt: -1 }).lean();

    return {
      success: true,
      data: serializeData(await getSignedImages(books)),
    };
  } catch (e) {
    console.error("Error connecting to database", e);
    return {
      success: false,
      error: e,
    };
  }
};

export const checkBookExists = async (title: string) => {
  try {
    await connectToDatabase();

    const slug = generateSlug(title);

    const existingBook = await Book.findOne({ slug }).lean();

    if (existingBook) {
      return {
        exists: true,
        book: serializeData(existingBook),
      };
    }

    return {
      exists: false,
    };
  } catch (e) {
    console.error("Error checking book exists", e);
    return {
      exists: false,
      error: e,
    };
  }
};

export const createBook = async (data: CreateBook) => {
  try {
    await connectToDatabase();

    const slug = generateSlug(data.title);

    const existingBook = await Book.findOne({ slug }).lean();

    if (existingBook) {
      return {
        success: true,
        data: serializeData(existingBook),
        alreadyExists: true,
      };
    }

    // Todo: Check subscription limits before creating a book
    // const { getUserPlan } = await import("@/lib/subscription.server");
    // const { PLAN_LIMITS } = await import("@/lib/subscription-constants");

    // const { auth } = await import("@clerk/nextjs/server");
    const { userId } = await auth();

    if (!userId || userId !== data.clerkId) {
      return { success: false, error: "Unauthorized" };
    }

    // const plan = await getUserPlan();
    // const limits = PLAN_LIMITS[plan];

    // const bookCount = await Book.countDocuments({ clerkId: userId });

    // if (bookCount >= limits.maxBooks) {
    //     const { revalidatePath } = await import("next/cache");
    //     revalidatePath("/");

    //     return {
    //         success: false,
    //         error: `You have reached the maximum number of books allowed for your ${plan} plan (${limits.maxBooks}). Please upgrade to add more books.`,
    //         isBillingError: true,
    //     };
    // }

    const book = await Book.create({
      ...data,
      clerkId: userId,
      slug,
      totalSegments: 0,
    });

    return {
      success: true,
      data: serializeData(book),
    };
  } catch (e) {
    console.error("Error creating a book", e);

    return {
      success: false,
      error: e,
    };
  }
};

export const getBookBySlug = async (slug: string) => {
  try {
    await connectToDatabase();

    const book = await Book.findOne({ slug }).lean();

    if (!book) {
      return { success: false, error: "Book not found" };
    }

    return {
      success: true,
      data: serializeData((await getSignedImages([book]))[0]),
    };
  } catch (e) {
    console.error("Error fetching book by slug", e);
    return {
      success: false,
      error: e,
    };
  }
};

export const saveBookSegments = async (
  bookId: string,
  clerkId: string,
  segments: TextSegment[],
) => {
  try {
    await connectToDatabase();

    console.log("Saving book segments...");

    const segmentsToInsert = segments.map(
      ({ text, segmentIndex, pageNumber, wordCount }) => ({
        clerkId,
        bookId,
        content: text,
        segmentIndex,
        pageNumber,
        wordCount,
      }),
    );

    await BookSegment.insertMany(segmentsToInsert);

    await Book.findByIdAndUpdate(bookId, { totalSegments: segments.length });

    console.log("Book segments saved successfully.");

    return {
      success: true,
      data: { segmentsCreated: segments.length },
    };
  } catch (e) {
    console.error("Error saving book segments", e);

    return {
      success: false,
      error: e,
    };
  }
};

type BookWithCover = {
  coverURL?: string;
  coverBlobKey?: string;
};

type SigningToken = Awaited<ReturnType<typeof issueSignedToken>>;
let cached: { token: SigningToken; validUntil: number } | null = null;

const getSigningToken = async () => {
  const now = Date.now();
  if (cached && cached.validUntil - now > 60_000) return cached;

  const validUntil = now + 15 * 60 * 1000;
  const token = await issueSignedToken({
    token: process.env.BOOKWISE_READ_WRITE_TOKEN,
    pathname: "*",
    operations: ["get"],
    validUntil,
  });
  cached = { token, validUntil };
  return cached;
};

const getCoverBlobKey = ({ coverURL, coverBlobKey }: BookWithCover) => {
  if (coverBlobKey) return coverBlobKey;
  if (!coverURL || !URL.canParse(coverURL)) return;

  const url = new URL(coverURL);
  if (!url.hostname.endsWith(".private.blob.vercel-storage.com")) return;

  return decodeURIComponent(url.pathname.slice(1));
};

const getSignedImages = async <T extends BookWithCover>(books: T[]) => {
  if (!books.some((book) => book.coverURL && getCoverBlobKey(book)))
    return books;

  const { token, validUntil: tokenExpiry } = await getSigningToken();
  const validUntil = Math.min(Date.now() + 5 * 60 * 1000, tokenExpiry);

  return Promise.all(
    books.map(async (book) => {
      const { coverURL } = book;
      const coverBlobKey = getCoverBlobKey(book);
      if (!coverBlobKey || !coverURL) return book;

      const { presignedUrl } = await presignUrl(token, {
        pathname: coverBlobKey,
        operation: "get",
        access: "private",
        validUntil,
      });

      return { ...book, coverURL: presignedUrl };
    }),
  );
};

// Searches book segments using MongoDB text search with regex fallback
export const searchBookSegments = async (
  bookId: string,
  query: string,
  limit: number = 5,
) => {
  try {
    await connectToDatabase();

    console.log(`Searching for: "${query}" in book ${bookId}`);

    const bookObjectId = new mongoose.Types.ObjectId(bookId);

    // Try MongoDB text search first (requires text index)
    let segments: Record<string, unknown>[] = [];
    try {
      segments = await BookSegment.find({
        bookId: bookObjectId,
        $text: { $search: query },
      })
        .select("_id bookId content segmentIndex pageNumber wordCount")
        .sort({ score: { $meta: "textScore" } })
        .limit(limit)
        .lean();
    } catch {
      // Text index may not exist — fall through to regex fallback
      segments = [];
    }

    // Fallback: regex search matching ANY keyword
    if (segments.length === 0) {
      const keywords = query.split(/\s+/).filter((k) => k.length > 2);
      const pattern = keywords.map(escapeRegex).join("|");

      if (keywords.length === 0) {
        return { success: true, data: [] };
      }
      segments = await BookSegment.find({
        bookId: bookObjectId,
        content: { $regex: pattern, $options: "i" },
      })
        .select("_id bookId content segmentIndex pageNumber wordCount")
        .sort({ segmentIndex: 1 })
        .limit(limit)
        .lean();
    }

    console.log(`Search complete. Found ${segments.length} results`);

    return {
      success: true,
      data: serializeData(segments),
    };
  } catch (error) {
    console.error("Error searching segments:", error);
    return {
      success: false,
      error: (error as Error).message,
      data: [],
    };
  }
};
