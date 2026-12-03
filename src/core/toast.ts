/**
 * 全局雅致轻提示工具
 */

export function showToast(message: string, duration = 2600): void {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const item = document.createElement('div');
  item.className = 'toast-item';
  item.textContent = message;
  container.appendChild(item);

  window.setTimeout(() => {
    item.style.opacity = '0';
    item.style.transform = 'translateY(8px)';
    item.style.transition = 'opacity 280ms ease, transform 280ms ease';
    window.setTimeout(() => item.remove(), 300);
  }, duration);
}
