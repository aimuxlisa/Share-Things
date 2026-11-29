import {
  Baby,
  Bike,
  BookOpen,
  Camera,
  Car,
  ChefHat,
  Drill,
  Dumbbell,
  Gamepad2,
  Luggage,
  Package,
  PartyPopper,
  Projector,
  Shirt,
  Shovel,
  Snowflake,
  Sofa,
  Speaker,
  Tent,
  type LucideIcon,
  type LucideProps,
} from 'lucide-react';
import { createElement } from 'react';

/** Иконки категорий по имени из базы (Category.icon). Явная карта вместо импорта всего lucide. */
const ICONS: Record<string, LucideIcon> = {
  Baby,
  Bike,
  BookOpen,
  Camera,
  Car,
  ChefHat,
  Drill,
  Dumbbell,
  Gamepad2,
  Luggage,
  PartyPopper,
  Projector,
  Shirt,
  Shovel,
  Snowflake,
  Sofa,
  Speaker,
  Tent,
};

export function categoryIcon(name: string | null | undefined): LucideIcon {
  return (name && ICONS[name]) || Package;
}

/** То же как компонент — для JSX без создания компонента во время рендера. */
export function CategoryIcon({
  name,
  ...props
}: { name: string | null | undefined } & LucideProps) {
  const Icon = (name && ICONS[name]) || Package;
  return createElement(Icon, props);
}
