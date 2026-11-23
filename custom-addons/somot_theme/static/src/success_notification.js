/** @odoo-module **/
import { useRef, useEffect } from "@odoo/owl";
import { patch } from "@web/core/utils/patch";
import { loadJS } from "@web/core/assets";
import { useBus } from "@web/core/utils/hooks";
import { Notification } from "@web/core/notifications/notification";
let badgeResources;
function resources() {
    if (!badgeResources) {
        badgeResources = Promise.all([
            loadJS("/somot_theme/static/lib/lottie/lottie.min.js"),
            fetch("/somot_theme/static/src/animations/verified-badge.json").then(response => {
                if (!response.ok) throw new Error("Badge unavailable");
                return response.json();
            }),
        ]).then(([, data]) => data).catch(error => { badgeResources = undefined; throw error; });
    }
    return badgeResources;
}
patch(Notification.prototype, {
    setup() {
        super.setup(...arguments);
        const host = useRef("somotSuccessBadge");
        const centered = () => this.props.type === "success" && !this.props.sticky && !this.props.buttons.length;
        useBus(this.env.bus, "SOMOT:SUCCESS:CENTER", ({ detail }) => {
            if (centered() && detail !== this) this.close();
        });
        useEffect(element => {
            if (!element || this.props.type !== "success") return;
            if (centered()) this.env.bus.trigger("SOMOT:SUCCESS:CENTER", this);
            let disposed = false;
            let animation;
            const owner = element.closest(".o_notification");
            resources().then(data => {
                if (disposed || !window.lottie) return;
                const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
                animation = window.lottie.loadAnimation({
                    container: element, renderer: "svg", loop: false, autoplay: !reduced,
                    animationData: JSON.parse(JSON.stringify(data)),
                    rendererSettings: { preserveAspectRatio: "xMidYMid meet" },
                });
                animation.addEventListener("DOMLoaded", () => {
                    if (disposed) return;
                    if (reduced) animation.goToAndStop(Math.max(0, animation.totalFrames - 1), true);
                    owner?.classList.add("somot-success-animation-ready");
                });
            }).catch(() => { /* Keep the static success icon if loading fails. */ });
            return () => {
                disposed = true;
                animation?.destroy();
                owner?.classList.remove("somot-success-animation-ready");
            };
        }, () => [host.el, this.props.type]);
    },
});
