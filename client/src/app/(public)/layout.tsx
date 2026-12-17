import type { ReactNode } from "react";
import { Suspense } from "react";
import { Navbar } from "@/components/shared/Navbar";
import { Footer } from "@/components/shared/Footer";

export default function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <Suspense fallback={<div className="h-20 border-b" />}>
        <Navbar />
      </Suspense>
      <main
        id="main-content"
        tabIndex={-1}
        className="container flex-1 py-8 sm:py-12"
      >
        {children}
      </main>
      <Footer />
    </>
  );
}
