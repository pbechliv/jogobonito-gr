import { useState, useRef } from "react";
import { SearchField } from "./search-field";
import { Search, X } from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetTrigger,
  SheetClose,
} from "./ui/sheet";

import { indexEntries, search } from "@jogo/lib/search";

export const ArchiveSearch = () => {
  const input = useRef<HTMLInputElement>(null);
  const [entries, setEntries] = useState<ReturnType<typeof indexEntries>>();
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState("");
  const matches = entries && search(entries, query);
  const load = async () => {
    setFailed(false);
    try {
      const result = await fetch("/search.json");
      if (!result.ok) throw Error();
      setEntries(indexEntries(await result.json()));
    } catch {
      setFailed(true);
    }
  };
  return (
    <Sheet
      onOpenChange={(open) => {
        if (open && !entries) void load();
      }}
    >
      <SheetTrigger
        aria-label="Αναζήτηση"
        className="grid size-10 cursor-pointer place-items-center rounded-full hover:bg-accent"
      >
        <Search size={21} />
      </SheetTrigger>
      <SheetContent
        side="top"
        initialFocus={input}
        showCloseButton={false}
        className="max-h-[80dvh] px-5 py-7"
      >
        <div className="mx-auto flex min-h-0 w-full max-w-2xl flex-col gap-4">
          <div className="flex items-center justify-between">
            <SheetTitle className="font-display text-3xl font-bold">
              Αναζήτηση στο αρχείο
            </SheetTitle>
            <SheetClose aria-label="Κλείσιμο" className="cursor-pointer p-2">
              <X />
            </SheetClose>
          </div>
          <SearchField
            input={input}
            label="Αναζήτηση άρθρων"
            placeholder="Ομάδα, πρόσωπο ή θέμα"
            query={query}
            setQuery={setQuery}
          />
          <p role="status" className="text-sm text-muted-foreground">
            {failed
              ? "Η φόρτωση απέτυχε."
              : !matches
                ? "Φόρτωση…"
                : matches.length
                  ? "Αποτελέσματα (" + matches.length + ")"
                  : "Δεν βρέθηκαν άρθρα."}
          </p>
          {failed && <button onClick={load}>Δοκιμάστε ξανά</button>}
          <div className="divide-y overflow-y-auto">
            {matches?.map((entry) => (
              <a
                key={entry.slug}
                href={"/post/" + entry.slug}
                className="block p-3 font-display text-xl font-bold hover:bg-accent focus-visible:bg-accent"
              >
                {entry.title}
              </a>
            ))}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
};
