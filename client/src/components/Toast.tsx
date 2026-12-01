import { AnimatePresence, motion } from 'motion/react';

interface ToastProps {
  message: string | null;
}

export function Toast({ message }: ToastProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center px-4"
    >
      <AnimatePresence>
        {message && (
          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.96 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="rounded-full border border-white/10 bg-[#0F172A] px-5 py-2.5 text-sm font-medium text-white shadow-[0_10px_28px_rgba(15,23,42,0.28)] dark:bg-[#1E293B]"
          >
            {message}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
