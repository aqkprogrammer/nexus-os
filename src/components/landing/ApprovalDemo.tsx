"use client";

import { AnimatePresence, motion, MotionConfig } from "motion/react";
import { Check, RotateCcw, Sparkles } from "lucide-react";
import { useState } from "react";

const TASKS = ["Send Ana the revised proposal", "Book 30 minutes to review pricing"];

/** A working miniature of the approval step: nothing reaches the list until the visitor approves it. */
export function ApprovalDemo() {
  const [approved, setApproved] = useState(false);

  return (
    <MotionConfig reducedMotion="user">
      <div className="grid gap-4 md:grid-cols-2">
        <div className="nx-card nx-solid p-5">
          <div className="flex items-center gap-2 text-sm text-nx-lilac">
            <Sparkles className="size-4" /> Creator prepared this
          </div>
          <h3 className="mt-2 text-lg font-semibold">Follow-up to Ana</h3>
          <p className="mt-2 text-base leading-7 text-fg-2">
            Hi Ana, thanks for your time on Tuesday. I&apos;ve revised the proposal to start with the pilot you suggested. Could we go through the pricing on [day]?
          </p>
          <p className="mt-3 text-sm text-fg-3">Approving adds 2 tasks to Today and saves this to AI Brain. Nothing is sent to anyone.</p>
          <button
            type="button"
            onClick={() => setApproved(!approved)}
            data-tone={approved ? "ghost" : "green"}
            className="nx-btn mt-4 h-11 px-6 text-base"
          >
            {approved ? (
              <>
                <RotateCcw className="size-4" /> Undo
              </>
            ) : (
              <>
                <Check className="size-4" /> Approve
              </>
            )}
          </button>
        </div>

        <div className="nx-card nx-solid p-5" aria-live="polite">
          <h3 className="text-lg font-semibold">Today</h3>
          <ul className="mt-3 space-y-2 text-base">
            <li className="flex items-center gap-3 text-fg-2">
              <span className="size-5 rounded-full border border-line-strong" aria-hidden /> Prepare the client update
            </li>
            <AnimatePresence initial={false}>
              {approved &&
                TASKS.map((t, i) => (
                  <motion.li
                    key={t}
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.25, delay: i * 0.08 }}
                    className="overflow-hidden"
                  >
                    <span className="flex items-center gap-3">
                      <span className="size-5 shrink-0 rounded-full border border-nx-pink" aria-hidden /> {t}
                    </span>
                  </motion.li>
                ))}
            </AnimatePresence>
          </ul>
          {!approved && <p className="mt-4 text-sm text-fg-3">Press Approve and watch what changes. Nothing else does.</p>}
        </div>
      </div>
    </MotionConfig>
  );
}
