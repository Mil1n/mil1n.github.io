import { mountHistory } from './intel-history.js';
import { mountTrip } from './intel-trip.js';
import { mountConfidence } from './intel-confidence.js';
import { mountAlerts } from './intel-alerts.js';
import { mountEffects } from './intel-effects.js';

export function mountIntelligence(root, context) {
  const tabs = [...root.querySelectorAll('[role=tab]')];
  const panels = tabs.map(tab => root.querySelector('#' + tab.getAttribute('aria-controls')));
  const controllers = [mountHistory, mountTrip, mountConfidence, mountAlerts, mountEffects]
    .map((mount, index) => mount(panels[index], context));
  const select = (index, focus = false) => {
    tabs.forEach((tab, i) => {
      tab.setAttribute('aria-selected', String(i === index));
      tab.tabIndex = i === index ? 0 : -1;
      panels[i].hidden = i !== index;
    });
    controllers[index]?.update?.();
    if (focus) tabs[index].focus();
  };
  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => select(index));
    tab.addEventListener('keydown', event => {
      const keys = { ArrowRight: (index + 1) % tabs.length, ArrowLeft: (index + tabs.length - 1) % tabs.length, Home: 0, End: tabs.length - 1 };
      if (!Object.hasOwn(keys, event.key)) return;
      event.preventDefault();
      select(keys[event.key], true);
    });
  });
  return { update() { for (const controller of controllers) controller?.update?.(); } };
}
