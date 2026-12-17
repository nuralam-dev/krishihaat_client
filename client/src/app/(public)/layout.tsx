import type { ReactNode } from "react";
import { Suspense } from "react";
import { Navbar } from "@/components/shared/Navbar";
import { Footer } from "@/components/shared/Footer";

export default function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <Suspense fallback={<div className="h-16 border-b" />}>
        <Navbar />
      </Suspense>
      <main
        id="main-content"
        tabIndex={-1}
        className="container min-w-0 flex-1 py-6 sm:py-8"
      >
        {children}
      </main>
      <Footer />
    </>
  );
}
