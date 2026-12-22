"use client";

import { motion, useReducedMotion } from "framer-motion";
import type { ReactNode } from "react";

type SectionRevealProps = {
  children: ReactNode;
  className?: string;
  /** Seconds of delay so sibling cards stagger in instead of moving as one block. */
  delay?: number;
};

/**
 * Scroll-reveal wrapper shared by the home-page sections. Content animates in
 * once when it enters the viewport and stays fully static for users who
 * prefer reduced motion (matching the site-wide motion-safe: convention).
 */
export function SectionReveal({ children, className, delay = 0 }: SectionRevealProps) {
  const reduceMotion = useReducedMotion();

  if (reduceMotion) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.5, ease: "easeOut", delay }}
    >
      {children}
    </motion.div>
  );
}
