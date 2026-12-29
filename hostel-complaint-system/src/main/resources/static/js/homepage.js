// Close the mobile menu after choosing a link
const menu = document.getElementById('menu');
menu.addEventListener('click', e => {
  if (e.target.closest('a') && menu.classList.contains('show') && window.bootstrap) bootstrap.Collapse.getOrCreateInstance(menu).hide();
});
document.getElementById('yr').textContent = new Date().getFullYear();
if (window.bootstrap) new bootstrap.ScrollSpy(document.body, { target: '.navbar', offset: 100 });

// Reveal the main heading letter by letter (words stay unbroken; screen readers get the full sentence)
const title = document.querySelector('.hero h1');
if (title && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const text = title.textContent.trim();
  let i = 0;
  title.setAttribute('aria-label', text);
  title.innerHTML = text.split(/\s+/).map(word =>
    '<span class="word" aria-hidden="true">' + [...word].map(ch => `<span class="ch" style="--i:${i++}">${ch}</span>`).join('') + '</span>').join(' ');
}
