import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import { roomCounts } from "@/lib/home";

export default function SiteLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className="brand flex min-h-full w-full flex-1 flex-col">
      <SiteHeader counts={roomCounts()} />
      <main className="flex-1">{children}</main>
      <SiteFooter />
    </div>
  );
}
