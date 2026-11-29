/** Переход между страницами (TASKS 18.6): template пересоздаётся при навигации — проигрывается проявление. */
export default function SiteTemplate({ children }: { children: React.ReactNode }) {
  return <div className="page-in">{children}</div>;
}
