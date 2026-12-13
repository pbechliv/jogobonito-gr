import { indexEntries, search } from "@jogo/lib/search";
import { sortAndPartitionTags, type Tag } from "@jogo/lib/sort-tags";
import { ChevronRight, Menu, X } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { Logo } from "./logo";
import { SearchField } from "./search-field";
import { SocialLinks } from "./social-links";
import { Button } from "./ui/button";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "./ui/sheet";

interface NavDialogProps {
  tags: Tag[];
  activeTag?: string;
  className?: string;
}

export const NavDialog = ({ tags, activeTag, className }: NavDialogProps) => (
  <div className={className}>
    <Sheet>
      <SheetTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            aria-label="Κατηγορίες"
            className="size-11 cursor-pointer"
          />
        }
      >
        <Menu className="size-6" />
      </SheetTrigger>
      <SheetContent
        side="right"
        showCloseButton={false}
        className="h-dvh w-full max-w-md gap-0 border-0 motion-reduce:transition-none sm:max-w-md"
      >
        <SheetHeader className="shrink-0 flex-row items-center justify-between bg-(--pitch) px-5 py-2 pt-[max(0.5rem,env(safe-area-inset-top))] text-(--paper)">
          <SheetTitle className="sr-only">Κατηγορίες και θέματα</SheetTitle>
          <a
            href="/"
            aria-label="Αρχική σελίδα"
            className="flex min-h-11 items-center"
          >
            <Logo className="h-7 w-auto" />
          </a>
          <SheetClose
            aria-label="Κλείσιμο"
            className="grid size-11 cursor-pointer place-items-center rounded-full hover:bg-current/10 focus-visible:outline-2 focus-visible:outline-primary"
          >
            <X aria-hidden="true" />
          </SheetClose>
        </SheetHeader>
        <MenuLinks tags={tags} activeTag={activeTag} />
      </SheetContent>
    </Sheet>
  </div>
);

const MenuLinks = ({ tags, activeTag }: NavDialogProps) => {
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLElement>(null);
  const [query, setQuery] = useState("");
  const { mainTags, secondaryTags, index } = useMemo(() => {
    const groups = sortAndPartitionTags(tags);
    return {
      ...groups,
      index: indexEntries(
        [...groups.mainTags, ...groups.secondaryTags].map((tag) => ({
          title: tag.name,
          slug: tag.slug,
          keywords: "",
        })),
      ),
    };
  }, [tags]);
  const matches = query.trim() ? search(index, query) : null;

  return (
    <>
      <div className="shrink-0 px-5 pt-2">
        <SearchField
          input={input}
          label="Φίλτρο κατηγοριών και θεμάτων"
          placeholder="Βρες κατηγορία ή θέμα"
          query={query}
          setQuery={(value) => {
            setQuery(value);
            list.current?.scrollTo(0, 0);
          }}
        />
      </div>
      <nav
        ref={list}
        aria-label="Πλοήγηση"
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pt-6 pb-[max(1.5rem,env(safe-area-inset-bottom))]"
      >
        {matches ? (
          <p role="status" className="mb-3 text-sm text-muted-foreground">
            {matches.length
              ? "Αποτελέσματα (" + matches.length + ")"
              : "Δεν βρέθηκαν κατηγορίες ή θέματα."}
          </p>
        ) : (
          <h3 className="kicker mb-2">Κατηγορίες</h3>
        )}
        <ul className="divide-y divide-border">
          {(matches ?? mainTags).map((tag) => (
            <li key={tag.slug}>
              <a
                href={`/tag/${tag.slug}/1`}
                aria-current={activeTag === tag.slug ? "location" : undefined}
                className="flex min-h-14 items-center justify-between gap-2 py-2 font-display text-2xl font-extrabold tracking-tight hover:underline aria-[current=location]:underline decoration-primary decoration-4 underline-offset-4"
              >
                {"title" in tag ? tag.title : tag.name}
                <ChevronRight
                  className="size-5 shrink-0 text-muted-foreground"
                  aria-hidden="true"
                />
              </a>
            </li>
          ))}
        </ul>
        {!matches && secondaryTags.length > 0 && (
          <>
            <h3 className="kicker mt-7 mb-4">Θέματα</h3>
            <ul className="flex flex-wrap gap-2">
              {secondaryTags.map((tag) => (
                <li key={tag.slug}>
                  <a
                    href={`/tag/${tag.slug}/1`}
                    aria-current={
                      activeTag === tag.slug ? "location" : undefined
                    }
                    className="flex min-h-11 items-center rounded-full border border-foreground/20 px-4 py-2 text-sm font-medium hover:bg-accent aria-[current=location]:bg-primary aria-[current=location]:text-primary-foreground"
                  >
                    {tag.name}
                  </a>
                </li>
              ))}
            </ul>
          </>
        )}
        {!matches && (
          <SocialLinks className="mt-7 flex justify-center gap-3 border-t border-border pt-4 [&_a]:grid [&_a]:size-11 [&_a]:place-items-center" />
        )}
      </nav>
    </>
  );
};
