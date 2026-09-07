# Machine and Nepali Date Validation Notes

Desktop and mobile review confirmed the Settings machine register with add, rename, activate, and deactivate controls; accurate Bikram Sambat date labels; editable order-date controls; due-date presets directly below the due date; Job Order machine details; A4 PDF machine/date fields; report machine workload; and impressions-to-plate column order.

Existing unassigned orders retain a safe `Machine to confirm` / `Not selected` fallback rather than displaying an invented machine. The complete final validation command, `pnpm check && pnpm test`, passed with 24 test files and 61 tests.

The final desktop and mobile review confirmed the additional `मेसिन` column follows `कलर` in the Nepali Create Order table and follows `Colour` in editable Job Orders. The authenticated Job Order and A4 PDF now preserve that same colour-to-machine sequence. The wide production tables use horizontal scrolling on narrow screens, preventing compressed or hidden input controls.
