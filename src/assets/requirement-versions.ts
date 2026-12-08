// Switches between versions of the requirements on a merit badge page. The
// chosen year goes in the address as ?year=2025, so a refresh or a shared link
// shows the same version. The one shown first needs nothing in the address.
const select = document.querySelector<HTMLSelectElement>(
    'select.requirements-version'
);

function show(year: string) {
    for (const element of document.querySelectorAll<HTMLElement>(
        '[data-requirements-year]'
    )) {
        element.hidden = element.dataset.requirementsYear !== year;
    }
}

if (select) {
    const years = [...select.options].map(option => option.value);
    const requested = new URLSearchParams(location.search).get('year');

    if (requested && years.includes(requested)) {
        select.value = requested;
    }

    show(select.value);
    select.addEventListener('change', () => {
        show(select.value);
        const url = new URL(location.href);

        if (select.selectedOptions[0]?.defaultSelected) {
            url.searchParams.delete('year');
        } else {
            url.searchParams.set('year', select.value);
        }

        history.replaceState(history.state, '', url);
    });
}
