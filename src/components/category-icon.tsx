import { Accessibility, Package, Tag, Trash2, Wrench, Zap } from "lucide-react";

const ICONS = {
  zap: Zap,
  wrench: Wrench,
  package: Package,
  accessibility: Accessibility,
  trash: Trash2,
  tag: Tag,
};

export function CategoryIcon({
  name,
  className = "h-5 w-5",
}: {
  name: string;
  className?: string;
}) {
  const Icon = ICONS[name as keyof typeof ICONS] ?? Tag;
  return <Icon aria-hidden="true" className={className} />;
}
