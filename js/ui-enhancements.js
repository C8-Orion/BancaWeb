const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function createLucideIcons() {
  window.lucide?.createIcons({
    attrs: { "stroke-width": 1.8, "aria-hidden": "true", focusable: "false" }
  });
}

function observeMotion(root = document) {
  if (prefersReducedMotion) return;
  const targets = [
    ...(root.matches?.("[data-motion]") ? [root] : []),
    ...(root.querySelectorAll?.("[data-motion]") || [])
  ];
  targets.forEach((element) => {
    if (element.dataset.motionReady) return;
    element.dataset.motionReady = "true";
    if (motionObserver) motionObserver.observe(element);
    else element.classList.add("animate__animated", "animate__fadeInUp");
  });
}

const motionObserver = "IntersectionObserver" in window
  ? new IntersectionObserver((entries, observer) => {
      entries.forEach(({ isIntersecting, target }) => {
        if (!isIntersecting) return;
        target.classList.add("animate__animated", "animate__fadeInUp");
        observer.unobserve(target);
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -24px 0px" })
  : null;

document.querySelectorAll([
  "main > header", "main > section", "main > div > section",
  ".landing-header", ".landing-footer", ".landing-hero-copy", ".landing-art",
  ".feature-card", ".experience-visual", ".experience-copy", ".landing-quote-card",
  ".help-copy", ".help-steps"
].join(", "))
  .forEach((element) => element.setAttribute("data-motion", ""));

createLucideIcons();
observeMotion();

const enhancementObserver = new MutationObserver((records) => {
  records.forEach(({ addedNodes }) => {
    addedNodes.forEach((node) => {
      if (node.nodeType !== Node.ELEMENT_NODE) return;
      createLucideIcons();
      observeMotion(node);
    });
  });
});
enhancementObserver.observe(document.body, { childList: true, subtree: true });
