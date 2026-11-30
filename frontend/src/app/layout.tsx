import type { Metadata } from "next";
import { Raleway } from "next/font/google";
import Link from "next/link";
import "./globals.css";
import { NAV_SEARCH_SLOT_ID } from "@/lib/navSearchSlot";
import { BookmarkIcon, GearIcon } from "@/components/icons";
import NavDropdown, { type NavLinkItem } from "@/components/NavDropdown";
import Providers from "./providers";

const inter = Raleway({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "BookishApp",
  description: "Your personal reading assistant",
};

const READ_LINKS: NavLinkItem[] = [
  { label: "Library", href: "/" },
  { label: "Chat", href: "/chat" },
  { label: "ARC Tracker", href: "/arcs" },
];

const WRITE_LINKS: NavLinkItem[] = [
  { label: "Characters", href: "/characters" },
  { label: "Worlds", href: "/worlds" },
  { label: "Sandbox", href: "/write" },
];

const ICON_LINKS = [
  { href: "/bookmarks", label: "Bookmarks", Icon: BookmarkIcon },
  { href: "/settings", label: "Settings", Icon: GearIcon },
];

function Nav() {
  return (
    <nav className="sticky top-0 z-[60] pt-2 bg-background/90 backdrop-blur-md max-md:pb-2">
      <div className="max-w-7xl mx-auto grid h-14 grid-cols-[1fr_auto_1fr] items-center gap-4 max-md:h-auto max-md:grid-cols-[1fr_auto] max-md:gap-x-2 max-md:gap-y-2 max-md:px-4">
        <div className="flex min-w-0 items-center">
          <Link href="/" className="text-accent font-bold tracking-tight select-none text-shadow-sm text-shadow-highlight">
            BookishApp
          </Link>
          <div className="ml-5 flex items-center gap-1 border-l border-border pl-5 max-md:ml-3 max-md:gap-0 max-md:pl-2">
            <NavDropdown label="Read" items={READ_LINKS} />
            <NavDropdown label="Write" items={WRITE_LINKS} />
          </div>
        </div>
        {/* Pages portal their search bar here; empty on pages without one. */}
        <div id={NAV_SEARCH_SLOT_ID} className="flex w-[18rem] max-w-[28vw] min-w-0 justify-center max-md:order-last max-md:col-span-2 max-md:w-full max-md:max-w-none max-md:empty:hidden max-md:[&>*]:max-w-none" />
        <div className="flex justify-end gap-2">
          {ICON_LINKS.map(({ href, label, Icon }) => (
            <Link
              key={href}
              href={href}
              aria-label={label}
              title={label}
              className="flex h-9 w-9 max-md:h-8 max-md:w-8 items-center justify-center bg-card rounded-full text-foreground/80 transition-colors hover:bg-highlight hover:text-background"
            >
              <Icon />
            </Link>
          ))}
        </div>
      </div>
    </nav>
  );
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className={inter.className}>
        <Providers>
          <Nav />
          <div className="bg-background" style={{ height: "calc(100vh-3.5rem)" }}>
            <main className="max-w-7xl mx-auto h-full px-0 pb-6 max-md:px-4">{children}</main>
          </div>
        </Providers>
      </body>
    </html>
  );
}
