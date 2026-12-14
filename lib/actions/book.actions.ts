"use server";

import { connectToDatabase } from "@/database/mongoose";
import { CreateBook, TextSegment } from "@/types";
import { generateSlug, serializeData } from "../utils";
import Book from "@/database/models/book.model";
import BookSegment from "@/database/models/book-segment.model";
import { issueSignedToken, presignUrl } from "@vercel/blob";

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

    const book = await Book.create({ ...data, slug, totalSegments: 0 });
    return {
      success: true,
      data: serializeData(book),
    };
  } catch (error) {
    console.error("Error creating book:", error);
    return {
      success: false,
      error: error,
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


    return {
      success: true,
      data: { segmentsCreated: segments.length },
    };
  } catch (error) {
    console.error("Error saving book segments", error);

    await BookSegment.deleteMany({ bookId });
    await Book.findByIdAndDelete({ bookId });
    console.log(
      "Deleted book segments and book due to failure to save segments.",
    );

    return {
      success: false,
      error: error,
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
  } catch (error: unknown) {
    console.error("Error checking book exists", error);
    return {
      exists: false,
      error: error,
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

  const validUntil = now + 15 * 60 * 1000; // 15 minutes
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

export const getAllBooks = async () => {
  try {
    await connectToDatabase();

    const books = await Book.find().sort({ createdAt: -1 }).lean();
    return {
      success: true,
      data: serializeData(await getSignedImages(books)),
    };
  } catch (error: unknown) {
    console.error("Error getting books", error);
    return {
      success: false,
      error: error,
    };
  }
};
