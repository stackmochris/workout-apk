// @vitest-environment happy-dom
import { act, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { freshData, type AppData } from '../lib/store';
import Today from './Today';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function Harness() {
  const [data, setData] = useState<AppData>(freshData);
  return (
    <>
      <output data-count={data.sessions.length} data-status={data.sessions.at(-1)?.status ?? ''} />
      <Today data={data} setData={setData} />
    </>
  );
}

function sessionCount() {
  return Number(document.querySelector('output')?.dataset.count ?? '0');
}

function findButton(match: (label: string) => boolean, root: ParentNode = document) {
  const buttons = [...root.querySelectorAll('button')].filter((button) => match(button.textContent?.trim() ?? ''));
  if (!buttons.length) {
    const labels = [...document.querySelectorAll('button')].map((button) => button.textContent?.trim()).join(' | ');
    throw new Error(`Button not found. Have: ${labels}`);
  }
  return buttons[buttons.length - 1] as HTMLButtonElement;
}

async function click(button: HTMLButtonElement) {
  await act(async () => {
    button.click();
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

async function openFinish() {
  await click(findButton((label) => label === 'Start workout'));
  const log = document.querySelector<HTMLButtonElement>('[aria-label="Log set 1"]');
  if (!log) throw new Error('Log set 1 missing');
  await click(log);
  await click(findButton((label) => label === 'Finish workout'));
}

describe('local finish flow', () => {
  let root: Root | null = null;

  beforeEach(() => {
    localStorage.clear();
    vi.stubGlobal('alert', vi.fn());
    vi.stubGlobal('confirm', vi.fn(() => true));
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: vi.fn(async () => {}) },
    });
  });

  afterEach(async () => {
    if (root) {
      const current = root;
      root = null;
      await act(async () => { current.unmount(); });
    }
    document.body.innerHTML = '';
    vi.unstubAllGlobals();
  });

  async function renderToday() {
    const host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);
    await act(async () => {
      root?.render(<Harness />);
    });
  }

  it('focuses the next set input after logging', async () => {
    await renderToday();
    await click(findButton((label) => label === 'Start workout'));
    await click(document.querySelector<HTMLButtonElement>('[aria-label="Log set 1"]')!);
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Set 2 kg');
  });

  it('saves the workout locally and shows a receipt without sheet or photo UI', async () => {
    await renderToday();
    await openFinish();
    await click(findButton((label) => label === 'Save workout'));
    expect(sessionCount()).toBe(1);
    expect(document.body.textContent).toContain('Workout saved');
    expect(document.body.textContent).not.toContain('Export to Google Sheet');
    expect(document.body.textContent).not.toContain('Take photo');
    expect(document.body.textContent).not.toContain('Send to group');
    expect(findButton((label) => label === 'Copy share JSON')).toBeTruthy();
    await click(findButton((label) => label === 'Done'));
    expect(document.body.textContent).not.toContain('Workout saved');
  });

  it('does not save when the finish sheet is cancelled', async () => {
    await renderToday();
    await openFinish();
    await click(findButton((label) => label === 'Keep logging'));
    expect(sessionCount()).toBe(0);
    expect(document.body.textContent).not.toContain('Workout saved');
  });

  it('does not show a receipt when the session is skipped', async () => {
    await renderToday();
    await click(findButton((label) => label.startsWith('Skip ')));
    expect(sessionCount()).toBe(1);
    expect(document.querySelector('output')?.dataset.status).toBe('skipped');
    expect(document.body.textContent).not.toContain('Workout saved');
  });

  it('preserves a logged set when swapping the remaining work', async () => {
    await renderToday();
    await click(findButton((label) => label === 'Start workout'));
    const log = document.querySelector<HTMLButtonElement>('[aria-label="Log set 1"]')!;
    await click(log);
    await click(findButton((label) => label === 'Swap exercise'));
    const choice = document.querySelector<HTMLButtonElement>('.pick button');
    if (!choice) throw new Error('No replacement exercises');
    await click(choice);
    await click(findButton((label) => label === 'Finish workout'));
    expect(document.querySelector('[role="dialog"]')?.textContent).toContain('1 logged sets');
    await click(findButton((label) => label === 'Save workout'));
    expect(sessionCount()).toBe(1);
  });

  it('copies a workout-share payload from the receipt', async () => {
    await renderToday();
    await openFinish();
    await click(findButton((label) => label === '4'));
    await click(findButton((label) => label === 'Save workout'));
    await click(findButton((label) => label === 'Copy share JSON'));
    expect(navigator.clipboard.writeText).toHaveBeenCalledTimes(1);
    const text = vi.mocked(navigator.clipboard.writeText).mock.calls[0][0];
    expect(text).toContain('"kind": "workout-share"');
    expect(sessionCount()).toBe(1);
  });
});
