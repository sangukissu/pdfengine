import "@/components/home/home.css";
import "@/components/home/report.css";

/*
 * The home page has its own frame: the island nav instead of the site header, and its own closing and footer. It is
 * set in the site's own Inrond (loaded by the root layout). Its styles are scoped to .hp, so they never reach the rest
 * of the site.
 */
export default function HomeLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="hp">
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>
      {children}
    </div>
  );
}
