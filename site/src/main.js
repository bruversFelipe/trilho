// Motion only: the page is complete without this file. The head script adds
// `js` to <html> only when the visitor has not asked for reduced motion.
const root = document.documentElement;
const EASE_IN_OUT = 'cubic-bezier(0.77, 0, 0.175, 1)';

if (root.classList.contains('js')) {
  window.trilhoMotion = true;
  reveal();
  scheduleDemo();
}

// Sections fade up the first time they are seen.
function reveal() {
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add('in');
        observer.unobserve(entry.target);
      }
    },
    { threshold: 0.2 }
  );
  document.querySelectorAll('.reveal').forEach((el) => observer.observe(el));
}

// The hero story, once: a pending item gets a day, lands among the meetings, is done.
async function scheduleDemo() {
  const chip = document.querySelector('[data-chip]');
  const task = document.querySelector('[data-moved]');
  if (!chip || !task) return;
  await document.fonts.ready;
  await wait(900);

  const from = chip.getBoundingClientRect();
  const to = task.getBoundingClientRect();
  const move = task.animate(
    [
      { transform: `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(0.95)`, opacity: 1 },
      { transform: 'none', opacity: 1 },
    ],
    { duration: 800, easing: EASE_IN_OUT, fill: 'backwards' }
  );
  task.classList.add('landed');
  chip.classList.add('gone');
  await move.finished;
  await wait(500);
  task.classList.add('done');
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
