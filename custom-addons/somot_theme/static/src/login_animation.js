/** @odoo-module **/
function startLoginAnimation() {
    const container = document.querySelector("body.somot_login .somot-login-lottie");
    if (!container || !window.lottie || container.dataset.started) return;
    container.dataset.started = "true";
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const animation = window.lottie.loadAnimation({
        container, renderer: "svg", loop: true, autoplay: !motion.matches,
        path: container.dataset.animationPath,
        rendererSettings: { preserveAspectRatio: "xMidYMid meet" },
    });
    animation.addEventListener("DOMLoaded", () => {
        if (motion.matches) animation.goToAndStop(0, true);
    });
    motion.addEventListener("change", () => motion.matches ? animation.pause() : animation.play());
    document.addEventListener("visibilitychange", () => {
        if (document.hidden || motion.matches) animation.pause(); else animation.play();
    });
}
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", startLoginAnimation, { once: true });
else startLoginAnimation();

function setupLoginFlip() {
    const stage = document.querySelector(".somot-login-flip");
    const opener = document.querySelector(".somot-login-open");
    if (!stage || !opener) return;
    const front = stage.querySelector(".somot-login-flip-front");
    const back = stage.querySelector(".somot-login-flip-back");
    function setOpen(open, focus = true) {
        stage.dataset.open = String(open);
        opener.setAttribute("aria-expanded", String(open));
        front.inert = open;
        back.inert = !open;
        front.setAttribute("aria-hidden", String(open));
        back.setAttribute("aria-hidden", String(!open));
        if (focus) {
            if (open) back.querySelector("input:not([type=hidden]):not([readonly])")?.focus({preventScroll:true});
            else opener.focus({preventScroll:true});
        }
    }
    opener.addEventListener("click", () => {
        setOpen(true);
        if (window.matchMedia("(max-width:767px)").matches) stage.scrollIntoView({behavior:"smooth", block:"start"});
    });
    stage.querySelector(".somot-login-close").addEventListener("click", () => setOpen(false));
    stage.addEventListener("keydown", (event) => {
        if (event.key === "Escape") { setOpen(false); event.preventDefault(); }
    });
    setOpen(stage.dataset.open === "true", false);
}
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", setupLoginFlip, {once:true});
else setupLoginFlip();

function setupWelcomeTyping() {
    const text = document.querySelector(".somot-login-typed-text");
    if (!text || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const fullText = text.textContent;
    text.textContent = "";
    let index = 0;
    function typeNext() {
        text.textContent = fullText.slice(0, ++index);
        if (index < fullText.length) window.setTimeout(typeNext, 150);
    }
    window.setTimeout(typeNext, 450);
}
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", setupWelcomeTyping, {once:true});
else setupWelcomeTyping();
