import CommanderUI from './systems/commander_ui.js';
import { CandidateOnboarding } from './systems/candidate_onboarding.js';
import { HeadlessBridge } from './core/headless_bridge.js';

const g = typeof globalThis !== 'undefined' ? globalThis : window;

export async function bootBrowserWorld(options = {}) {
  if (g.__dfeBrowserWorldBoot) return g.__dfeBrowserWorldBoot;
  const resolver = options.resolver ?? ((rel) => new URL(rel.replace(/src\//, './'), import.meta.url).href);
  g.__dfeBrowserWorldBoot = (async () => {
    const prevHeadless = g.isHeadless;
    g.isHeadless = false;
    try {
      const report = await HeadlessBridge.bootFullWorld({ headless: false, resolver, ...options });
      g.HeadlessBridge = HeadlessBridge;
      return report;
    } finally {
      if (prevHeadless === true) g.isHeadless = true;
    }
  })();
  return g.__dfeBrowserWorldBoot;
}

g.HeadlessBridge ??= HeadlessBridge;
if (typeof document !== 'undefined') {
  const start = () => { bootBrowserWorld().catch((err) => console.error('[DFE] Browser world boot failed:', err)); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
}

export { CommanderUI, CandidateOnboarding };
export default CommanderUI;
