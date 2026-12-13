import { Header } from "@jogo/components/header";
import type { Tag } from "@jogo/definitions";

function changeTheme(theme: string) {
  window.dispatchEvent(new CustomEvent("jogo-theme", { detail: theme }));
}

export default function Navigation({ tags }: { tags: Tag[] }) {
  return <Header tags={tags} onThemeChange={changeTheme} />;
}
