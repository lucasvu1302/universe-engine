import { describe, it, expect, beforeEach } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { useAppStore } from '@/stores/useAppStore';
import { useI18nStore } from '@/i18n';
import type { Language } from '@/i18n/types';
import { SettingsModal } from '@/ui/Modals/SettingsModal';

const SOURCE_URL = 'https://www.solarsystemscope.com/textures/';
const LICENCE_URL = 'https://creativecommons.org/licenses/by/4.0/';

// ADR-UNIV-2026-12-01-001: the live site credits the Solar System Scope planet maps (CC BY 4.0) in Settings.
describe('Settings › planet map credit (SPEC-UNIV-2026-12-01-002 R5)', () => {
  beforeEach(() => {
    useAppStore.setState({ isSettingsOpen: true });
  });

  it.each<[Language, RegExp]>([
    ['en', /Planet maps: Solar System Scope, CC BY 4\.0 \(resized or converted\)/],
    ['vi', /Bản đồ hành tinh: Solar System Scope, CC BY 4\.0 \(đã thu nhỏ hoặc đổi định dạng\)/],
  ])('R5.a credits the maps with links to their source and licence in %s', (language, text) => {
    useI18nStore.setState({ language });
    render(<SettingsModal />);

    const credit = screen.getByTestId('settings-planet-maps-credit');
    expect(credit.textContent).toMatch(text);
    const hrefs = within(credit)
      .getAllByRole('link')
      .map((link) => link.getAttribute('href'));
    expect(hrefs).toEqual([SOURCE_URL, LICENCE_URL]);
  });

  it('R5.b (neg) opens the credit links in a new tab so the running app stays put', () => {
    useI18nStore.setState({ language: 'en' });
    render(<SettingsModal />);

    for (const link of within(screen.getByTestId('settings-planet-maps-credit')).getAllByRole('link')) {
      expect(link.getAttribute('target')).toBe('_blank');
      expect(link.getAttribute('rel')).toBe('noopener noreferrer');
    }
  });

  it('R5 keeps the credit links inside the dialog focus loop for keyboard users', () => {
    useI18nStore.setState({ language: 'en' });
    render(<SettingsModal />);

    const links = within(screen.getByTestId('settings-planet-maps-credit')).getAllByRole('link');
    links[links.length - 1].focus();
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Tab' });
    expect(document.activeElement).toBe(screen.getByRole('button', { name: /close/i }));
  });
});
