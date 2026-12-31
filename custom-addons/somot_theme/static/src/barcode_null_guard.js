/** @odoo-module **/
import { registry } from "@web/core/registry";
import { EventBus, whenReady } from "@odoo/owl";

// Defensive guard for Odoo 19 core barcodes/barcode_service.js null-target race condition:
// Rapid keystrokes followed by focusing an editable input clears currentTarget = null
// without clearing the pending timeout/buffer, causing handleBarcode() to throw
// "Cannot read properties of null (reading 'getAttribute')".
function isEditable(element) {
    return Boolean(element && element.matches && element.matches('input,textarea,[contenteditable="true"]'));
}

function makeBarcodeInput() {
    const inputEl = document.createElement("input");
    inputEl.setAttribute("style", "position:fixed;top:50%;transform:translateY(-50%);z-index:-1;opacity:0");
    inputEl.setAttribute("autocomplete", "off");
    inputEl.setAttribute("inputmode", "none");
    inputEl.classList.add("o-barcode-input");
    inputEl.setAttribute("name", "barcode");
    return inputEl;
}

function guardBarcodeService(orig) {
    if (!orig || orig._somotNullTargetGuarded) {
        return;
    }
    orig._somotNullTargetGuarded = true;
    orig.start = function start() {
        const bus = new EventBus();
        let timeout = null;
        let bufferedBarcode = "";
        let currentTarget = null;
        let barcodeInput = null;

        function handleBarcode(barcode, target) {
            bus.trigger("barcode_scanned", { barcode, target });
            if (target && typeof target.getAttribute === "function" && target.getAttribute("barcode_events") === "true") {
                const barcodeScannedEvent = new CustomEvent("barcode_scanned", { detail: { barcode, target } });
                target.dispatchEvent(barcodeScannedEvent);
            }
        }

        function checkBarcode(ev) {
            let str = barcodeInput ? barcodeInput.value : bufferedBarcode;
            str = orig.cleanBarcode(str);
            if (str.length >= 3) {
                if (ev) {
                    ev.preventDefault();
                }
                handleBarcode(str, currentTarget);
            }
            if (barcodeInput) {
                barcodeInput.value = "";
            }
            bufferedBarcode = "";
            currentTarget = null;
        }

        function keydownHandler(ev) {
            if (!ev.key) {
                return;
            }
            const isSpecialKey = !["Control", "Alt"].includes(ev.key) && (ev.key.length > 1 || ev.metaKey);
            const isEndCharacter = ev.key.match(/(Enter|Tab)/);
            if (isSpecialKey && !isEndCharacter) {
                return;
            }

            currentTarget = ev.target;
            if (
                currentTarget !== barcodeInput &&
                isEditable(currentTarget) &&
                !currentTarget.dataset.enableBarcode &&
                currentTarget.getAttribute("barcode_events") !== "true"
            ) {
                clearTimeout(timeout);
                bufferedBarcode = "";
                currentTarget = null;
                return;
            }

            clearTimeout(timeout);
            if (isEndCharacter) {
                checkBarcode(ev);
            } else {
                bufferedBarcode += ev.key;
                timeout = setTimeout(checkBarcode, orig.maxTimeBetweenKeysInMs);
            }
        }

        function mobileChromeHandler(ev) {
            if (ev.key === "Unidentified") {
                return;
            }
            if (
                document.activeElement &&
                !document.activeElement.matches(
                    'input:not([type]), input[type="text"], textarea, [contenteditable], ' +
                    '[type="email"], [type="number"], [type="password"], [type="tel"], [type="search"]'
                )
            ) {
                barcodeInput.focus();
            }
            keydownHandler(ev);
        }

        whenReady(() => {
            const isMobileChrome = orig.isMobileChrome;
            if (isMobileChrome) {
                barcodeInput = makeBarcodeInput();
                document.body.appendChild(barcodeInput);
            }
            const handler = isMobileChrome ? mobileChromeHandler : keydownHandler;
            document.body.addEventListener("keydown", handler);
        });

        return {
            bus,
            cleanBarcode: orig.cleanBarcode,
        };
    };
}

const services = registry.category("services");
if (services.contains("barcode")) {
    guardBarcodeService(services.get("barcode"));
}
services.addEventListener("UPDATE", ({ detail }) => {
    if (detail?.key === "barcode" && detail?.operation === "add") {
        guardBarcodeService(detail.value);
    }
});
