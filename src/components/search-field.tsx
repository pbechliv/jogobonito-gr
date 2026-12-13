import { Search, X } from "lucide-react";
import type { RefObject } from "react";

interface SearchFieldProps {
  input: RefObject<HTMLInputElement | null>;
  label: string;
  placeholder: string;
  query: string;
  setQuery: (value: string) => void;
}

export const SearchField = ({
  input,
  label,
  placeholder,
  query,
  setQuery,
}: SearchFieldProps) => (
  <div className="flex items-center gap-3 border-b-3 border-border text-muted-foreground focus-within:border-ring focus-within:text-ring">
    <Search size={20} aria-hidden="true" className="shrink-0" />
    <input
      ref={input}
      type="search"
      aria-label={label}
      placeholder={placeholder}
      className="min-w-0 flex-1 bg-transparent py-3 text-lg text-foreground caret-ring outline-hidden placeholder:text-muted-foreground [&::-webkit-search-cancel-button]:hidden"
      value={query}
      onChange={(event) => setQuery(event.target.value)}
    />
    {query && (
      <button
        type="button"
        aria-label="Εκκαθάριση αναζήτησης"
        className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
        onClick={() => {
          setQuery("");
          input.current?.focus();
        }}
      >
        <X size={18} aria-hidden="true" />
      </button>
    )}
  </div>
);
