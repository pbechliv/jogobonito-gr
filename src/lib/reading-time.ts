const WORDS_PER_MINUTE = 200;

export function readingTime(bodyWords: number, lead: string) {
  const leadWords = lead.split(/\s+/).filter(Boolean).length;
  const minutes = Math.max(
    1,
    Math.round((bodyWords + leadWords) / WORDS_PER_MINUTE),
  );
  return minutes === 1 ? "1 λεπτό ανάγνωσης" : `${minutes} λεπτά ανάγνωσης`;
}
