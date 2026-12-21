'use client';
import { createContext, useContext, useState, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { Check, Monitor, Moon, Palette, RotateCcw, Sun } from 'lucide-react';
import {
  appearanceCookieValue,
  defaultAppearance,
  designs,
  modes,
  type Appearance,
} from '@/lib/appearance';
import { Modal } from './ui';
import styles from './appearance.module.css';

const AppearanceContext = createContext({
  current: defaultAppearance,
  update: (_value: Appearance) => {},
});
export function AppearanceProvider({
  initial,
  children,
}: {
  initial: Appearance;
  children: ReactNode;
}) {
  const [current, setCurrent] = useState(initial);
  function update(value: Appearance) {
    const root = document.documentElement;
    const origin = document.activeElement?.getBoundingClientRect();
    if (
      !document.startViewTransition ||
      !origin ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
      root.hasAttribute('data-changing-appearance')
    ) {
      setCurrent(value);
    } else {
      root.setAttribute('data-changing-appearance', '');
      root.style.setProperty('--reveal-x', origin.left + origin.width / 2 + 'px');
      root.style.setProperty('--reveal-y', origin.top + origin.height / 2 + 'px');
      const transition = document.startViewTransition(() => flushSync(() => setCurrent(value)));
      // Resizing mid-animation skips the snapshot but still applies the preference.
      void transition.ready.catch(() => {});
      transition.finished.finally(() => {
        root.removeAttribute('data-changing-appearance');
        root.style.removeProperty('--reveal-x');
        root.style.removeProperty('--reveal-y');
      });
    }
    document.cookie = appearanceCookieValue(
      value,
      location.hostname,
      location.protocol === 'https:',
    );
  }
  return (
    <AppearanceContext.Provider value={{ current, update }}>
      <div data-design={current.design} data-mode={current.mode}>
        {children}
      </div>
    </AppearanceContext.Provider>
  );
}
export function useAppearance() {
  return useContext(AppearanceContext).current;
}

const icons = { light: Sun, dark: Moon, system: Monitor };
const landingDetails = {
  modern: 'سبز و مینیمال',
  classic: 'سرمه‌ای و طلایی',
  aurora: 'طیف بنفش و کارت‌های گرد',
  compact: 'چیدمان متراکم و آبی',
};
const details = {
  modern: 'کارت‌های نرم و رنگ سبز',
  classic: 'منوی سرمه‌ای و خطوط ظریف',
  aurora: 'طیف بنفش و گوشه‌های گرد',
  compact: 'فاصله کمتر و داده‌های بیشتر',
};
function Preview({ design }: { design: Appearance['design'] }) {
  return (
    <span aria-hidden="true" className={styles.preview} data-preview={design}>
      <span className={styles.rail}>
        <i />
        <i />
        <i />
        <i />
        <i />
      </span>
      <span className={styles.miniBody}>
        <span className={styles.miniTop}>
          <i />
          <i />
        </span>
        <span className={styles.miniContent}>
          <span className={styles.miniCard}>
            <i />
            <i />
            <i />
          </span>
          <span className={styles.graph}>
            <svg viewBox="0 0 100 40" preserveAspectRatio="none">
              <path
                fill="currentColor"
                opacity=".14"
                d="M0 35 14 29 26 31 44 14 57 21 68 13 78 17 100 3V40H0Z"
              />
              <path
                d="M0 35 14 29 26 31 44 14 57 21 68 13 78 17 100 3"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
              />
            </svg>
          </span>
        </span>
        <span className={styles.miniRows}>
          <i />
          <i />
          <i />
        </span>
      </span>
    </span>
  );
}
export function AppearancePicker({ landing = false }: { landing?: boolean }) {
  const title = landing ? 'ظاهر سایت' : 'ظاهر پنل';
  const [open, setOpen] = useState(false);
  const { current, update } = useContext(AppearanceContext);
  return (
    <>
      <button
        type="button"
        className={styles.trigger}
        aria-label={title}
        title={title}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
      >
        <Palette size={20} />
      </button>
      <Modal
        open={open}
        onOpenChange={setOpen}
        title={title}
        description="رنگ و سبک دلخواهتان را انتخاب کنید. تغییرات در این مرورگر ذخیره می‌شوند."
      >
        <fieldset className={styles.group}>
          <legend>حالت نمایش</legend>
          <div className={styles.modes}>
            {(Object.keys(modes) as Appearance['mode'][]).map((mode) => {
              const Icon = icons[mode];
              return (
                <label key={mode}>
                  <input
                    type="radio"
                    name="color-mode"
                    value={mode}
                    checked={mode === current.mode}
                    onChange={() => update({ ...current, mode })}
                  />
                  <span>
                    <Icon size={17} />
                    {modes[mode]}
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>
        <fieldset className={styles.group}>
          <legend>{landing ? 'سبک سایت' : 'سبک پنل'}</legend>
          <div className={styles.cards}>
            {(Object.keys(designs) as Appearance['design'][]).map((design) => (
              <label key={design}>
                <input
                  type="radio"
                  name="panel-design"
                  value={design}
                  checked={design === current.design}
                  onChange={() => update({ ...current, design })}
                />
                <span className={styles.option}>
                  <Preview design={design} />
                  <span className={styles.caption}>
                    {designs[design]}
                    <span className={styles.check}>
                      {current.design === design && <Check size={13} strokeWidth={3} />}
                    </span>
                  </span>
                  <small>{landing ? landingDetails[design] : details[design]}</small>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <div className={styles.actions}>
          <button type="button" onClick={() => update(defaultAppearance)}>
            <RotateCcw size={15} />
            بازگشت به پیش‌فرض
          </button>
          <button type="button" onClick={() => setOpen(false)}>
            انجام شد
          </button>
        </div>
      </Modal>
    </>
  );
}
