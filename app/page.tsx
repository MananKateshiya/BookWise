import BookCard from "@/components/BookCard";
import BookSearch from "@/components/BookSearch";
import HeroSection from "@/components/HeroSection";
import { getAllBooks } from "@/lib/actions/book.actions";

type HomeProps = {
  searchParams: Promise<{ search?: string | string[] }>;
};

export default async function Home({ searchParams }: HomeProps) {
  const params = await searchParams;
  const search = typeof params.search === "string" ? params.search : "";
  const bookResults = await getAllBooks(search);
  const books = bookResults.success ? (bookResults.data ?? []) : [];

  return (
    <main className="wrapper container">
      <HeroSection />

      <section aria-labelledby="recent-books-heading">
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <h2
            id="recent-books-heading"
            className="font-serif text-2xl font-semibold text-[var(--text-primary)]"
          >
            Recent Books
          </h2>

          <BookSearch initialQuery={search} />
        </div>

        {books.length > 0 ? (
          <div className="library-books-grid">
            {books.map((book) => (
              <BookCard
                key={book._id}
                title={book.title}
                author={book.author}
                coverURL={book.coverURL}
                slug={book.slug}
              />
            ))}
          </div>
        ) : (
          <p className="py-8 text-center text-[var(--text-muted)]">
            {search
              ? `No books found for "${search}".`
              : "No books in your library yet."}
          </p>
        )}
      </section>
    </main>
  );
}
