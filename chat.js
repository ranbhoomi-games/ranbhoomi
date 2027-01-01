export function createChat() {
  const log = document.getElementById('log'), input = document.getElementById('msg');
  const say = text => {
    const line = document.createElement('div'); line.textContent = text; log.append(line);
    while (log.children.length > 5) log.firstChild.remove();
  };
  addEventListener('keydown', e => {
    if (e.key !== 'Enter') return;
    if (document.activeElement !== input) return input.focus();
    if (input.value.trim()) say('You: ' + input.value.trim());
    input.value = ''; input.blur();
  });
  return { say, typing: () => document.activeElement === input };
}
