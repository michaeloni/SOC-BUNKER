// Promo plans page: + Add step and × on each step row. Markup: app/promo/plans/page.tsx.
document.addEventListener('click', (e) => {
  const add = e.target.closest('[data-add-step]');
  if (add) {
    const list = add.closest('form').querySelector('[data-steps]');
    const proto = document.querySelector('[data-step-proto] [data-step]');
    if (!list || !proto) return;
    const row = proto.cloneNode(true);
    // A copy doesn't always carry what the boxes show, so set a fresh step's values here.
    row.querySelector('[name="steps.key"]').value = '';
    row.querySelector('[name="steps.title"]').value = '';
    row.querySelector('[name="steps.days"]').value = '7';
    row.querySelector('[name="steps.when"]').value = 'before';
    row.querySelector('[name="steps.text"]').value = '';
    list.appendChild(row);
    row.querySelector('[name="steps.title"]').focus();
    return;
  }
  const x = e.target.closest('[data-remove-step]');
  if (x) {
    const list = x.closest('[data-steps]');
    // A plan keeps at least one step.
    if (list && list.querySelectorAll('[data-step]').length > 1) x.closest('[data-step]').remove();
  }
});
