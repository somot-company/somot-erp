# Approved form structure standard — 19 November 2026

Jimmy approved these requirements for the popup form restructuring programme. Trial Balance is the pilot; do not roll its step layout out indiscriminately before visual acceptance.

1. Long forms with multiple logical groups may use step-by-step navigation. Complete a group then Next; support Back without losing entered values. Short forms stay on one screen.
2. Main section headings are green #00543C.
3. Reduce nested background layers; use the existing Applications-style modal surface as the outer layer.
4. Avoid nested borders around field containers and their inputs. Keep one clear input boundary.
5. Round input controls consistently; single-line fields may use a pill, multiline/tag fields a practical rounded container.
6. Prefer approved Icons8 line icons with transparent circular outlines for section markers.
7. Preserve field definitions, access rights, modifiers, onchange behavior and original business actions. Navigation must not create or submit records by itself.

## Trial Balance pilot
Three stages: Period & Scope; Filters; Presentation. Existing field widgets remain mounted across steps. Next asks the native record model to apply pending edits/check required fields; invalid input blocks progression. Back does not save. Original export/View and Cancel buttons are rendered on the final stage. Cancel on earlier stages uses the native controller cancel hook and dialog close. Company unaffected-earnings guard and accounting warnings retained. Manual model/data/report calculations unchanged.

Implemented in somot_form_structure, custom js_class somot_trial_balance_steps only. Other five wave-one report forms remain on their previous grouped layout.

Validation: isolated actual-OWL step-navigation harness (using a stub native controller/model) passes three steps, validation gating, Back, final-only export footer, model data identity, configuration guard and Cancel. All controller-template inheritance targets resolve once. Server combined view preserves all field occurrences and original button attributes, passes get_view validation, backend assets compile. Live browser screenshot/export acceptance is still pending Jimmy.

Backup/test: backups/trial_balance_steps_20261119.

## Invoicing continuation — 20 November 2026
Jimmy explicitly requested extending the pilot to long Invoicing modals. Five remaining report wizards and Register Payment are now stepped. VAT and Journal Ledger use2 stages, GL/Open Items/Aged Partner3; Trial Balance remains3. Payment method / Amount & Date / Review & Confirm preserves all native field attributes, alert conditions and buttons. Next uses native validity checks with current-step DOM error gating so future required writeoff fields do not trap earlier steps. Final native action validation returns to the erroneous step if it fails. No payment is created by navigation; actual posting/report exports require final user action and still need business acceptance.

Seven-view field/button/compiled-view checks, payment attribute/warning equality, and isolated actual-OWL two/three-step/value/validity/Cancel tests passed. Not a live browser or posted-payment validation. Backups/tests: backups/invoicing_steps_wave2_20261120. Invoice Send/Batch Send custom-controller modals remain for the next specialized review.
