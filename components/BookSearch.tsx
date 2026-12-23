"use client";

import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Search } from "lucide-react";

type BookSearchProps = {
  initialQuery: string;
};

const BookSearch = ({ initialQuery }: BookSearchProps) => {
  const [query, setQuery] = useState(initialQuery);
  const [previousInitialQuery, setPreviousInitialQuery] = useState(initialQuery);
  const pathname = usePathname();
  const router = useRouter();

  if (initialQuery !== previousInitialQuery) {
    setPreviousInitialQuery(initialQuery);
    setQuery(initialQuery);
  }

  const handleChange = (value: string) => {
    setQuery(value);

    const params = new URLSearchParams(window.location.search);
    if (value) {
      params.set("search", value);
    } else {
      params.delete("search");
    }

    const queryString = params.toString();
    router.replace(`${pathname}${queryString ? `?${queryString}` : ""}`, {
      scroll: false,
    });
  };

  return (
    <div role="search" className="library-search-wrapper">
      <input
        type="search"
        value={query}
        onChange={(event) => handleChange(event.target.value)}
        placeholder="Search by title or author"
        aria-label="Search books by title or author"
        className="library-search-input"
      />
      <Search
        aria-hidden="true"
        className="mr-3 size-5 shrink-0 text-[var(--text-muted)]"
      />
    </div>
  );
};

export default BookSearch;
