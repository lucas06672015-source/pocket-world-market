import { Gamepad2 } from "lucide-react";

export function AppIcon({ url, title, size = 64 }: { url: string | null; title: string; size?: number }): React.JSX.Element {
  if (url !== null) {
    return (
      <img
        src={url}
        alt={`Ícone de ${title}`}
        width={size}
        height={size}
        className="shrink-0 rounded-2xl object-cover"
        style={{ width: size, height: size }}
      />
    );
  }
  return (
    <div
      className="grid shrink-0 place-items-center rounded-2xl bg-linear-to-br from-primary to-accent text-primary-foreground"
      style={{ width: size, height: size }}
    >
      <Gamepad2 style={{ width: size / 2, height: size / 2 }} />
    </div>
  );
}
