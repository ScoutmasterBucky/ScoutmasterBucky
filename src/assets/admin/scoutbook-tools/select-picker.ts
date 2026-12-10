/**
 * Drop-downs open on click instead of on mouse down. Chrome opens a
 * drop-down's list when the button goes down; when the list lands under the
 * pointer (seen on Linux with display scaling), letting go picks whatever
 * option is there. So the press only focuses the drop-down, and the click,
 * after the button is up, opens the list. Browsers without showPicker() keep
 * their usual behavior.
 *
 * Use both on a select: @mousedown="holdPicker($event)" and
 * @click="openPicker($event)", with methods that call these.
 */
let pressed: HTMLSelectElement | null = null;

export function holdPicker(event: MouseEvent) {
    const select = event.currentTarget as HTMLSelectElement;

    if (event.button === 0 && 'showPicker' in select) {
        event.preventDefault();
        select.focus();
        pressed = select;
    }
}

export function openPicker(event: MouseEvent) {
    const select = pressed;

    // Only a click that began with a press on this drop-down
    pressed = null;

    if (select && select === event.currentTarget) {
        try {
            select.showPicker();
        } catch (e) {
            // Not allowed right now; the drop-down stays focused
        }
    }
}
