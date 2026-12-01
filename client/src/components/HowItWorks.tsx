import { motion, useReducedMotion } from 'motion/react';

const EASE_OUT_EXPO = [0.16, 1, 0.3, 1] as const;

export function HowItWorks() {
  const shouldReduceMotion = useReducedMotion();

  const steps = [
    {
      number: '1',
      title: 'Paste the link',
      description:
        'Copy any YouTube video, Short, or playlist URL and tap Paste to load its details right away.',
    },
    {
      number: '2',
      title: 'Choose a format',
      description:
        'Switch between crisp MP4 video up to 4K or audio in MP3, M4A, and OPUS.',
    },
    {
      number: '3',
      title: 'Save to your device',
      description:
        'Watch live download progress and save the finished file straight into your Downloads folder.',
    },
  ];

  return (
    <section
      id="how-it-works"
      aria-labelledby="how-it-works-heading"
      className="w-full bg-[var(--peach)] py-14 md:py-24"
    >
      <motion.div
        initial={shouldReduceMotion ? false : { opacity: 0, y: 16 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.15 }}
        transition={{
          duration: shouldReduceMotion ? 0 : 0.42,
          ease: EASE_OUT_EXPO,
        }}
        className="mx-auto max-w-[1140px] px-4 sm:px-6"
      >
        <div className="mx-auto max-w-[640px] text-center">
          <h2
            id="how-it-works-heading"
            className="text-2xl font-bold tracking-[-0.02em] text-[var(--ink)] sm:text-3xl"
          >
            How it works
          </h2>
          <p className="mt-2.5 text-base text-[var(--muted)]">
            Three quick steps from link to local file, with nothing uploaded to
            third-party servers.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-6 md:mt-12 md:grid-cols-3">
          {steps.map((step, index) => (
            <motion.div
              key={step.number}
              initial={shouldReduceMotion ? false : { opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              whileHover={shouldReduceMotion ? undefined : { y: -3 }}
              transition={{
                duration: shouldReduceMotion ? 0 : 0.36,
                delay: shouldReduceMotion ? 0 : index * 0.08,
                ease: EASE_OUT_EXPO,
              }}
              className="card-elevated border border-[var(--line)] p-6 sm:p-7"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--brand)] text-base font-bold text-white tabular-nums">
                {step.number}
              </div>
              <h3 className="mt-5 text-lg font-bold text-[var(--ink)]">
                {step.title}
              </h3>
              <p className="mt-2 text-base leading-relaxed text-[var(--muted)]">
                {step.description}
              </p>
            </motion.div>
          ))}
        </div>
      </motion.div>
    </section>
  );
}
