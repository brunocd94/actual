import { useState } from 'react';
import type { ChangeEvent, ReactNode } from 'react';
import {
  ColorPicker as AriaColorPicker,
  ColorSwatch as AriaColorSwatch,
  ColorSwatchPicker as AriaColorSwatchPicker,
  ColorField,
  ColorSwatchPickerItem,
  Dialog,
  DialogTrigger,
  Modal,
  ModalOverlay,
  parseColor,
} from 'react-aria-components';
import type {
  ColorPickerProps as AriaColorPickerProps,
  ColorSwatchProps,
} from 'react-aria-components';

import { css } from '@emotion/css';

import { Button } from './Button';
import { Input } from './Input';
import { styles } from './styles';

function isColor(value: unknown): value is string {
  return typeof value === 'string' && /^#[0-9a-fA-F]{6}$/.test(value);
}

function ColorSwatch(props: ColorSwatchProps) {
  return (
    <AriaColorSwatch
      {...props}
      style={({ color }) => ({
        background: color.toString('hex'),
        width: '32px',
        height: '32px',
        borderRadius: '4px',
        // oxlint-disable-next-line myfinances/no-color-literals
        boxShadow: 'inset 0 0 0 1px rgba(0, 0, 0, 0.1)',
      })}
    />
  );
}

// Five per row, always in this order: one family of colors in each row.
export const DEFAULT_COLOR_SET = [
  // reds and pinks
  '#7F1D1D',
  '#D32F2F',
  '#FF5252',
  '#E91E63',
  '#F8BBD0',
  // oranges and brown
  '#5D4037',
  '#BF360C',
  '#F4511E',
  '#FF9800',
  '#FFCC80',
  // yellows
  '#A66300',
  '#F57F17',
  '#FFB300',
  '#FFEB3B',
  '#FFF9C4',
  // greens
  '#1B5E20',
  '#43A047',
  '#7CB342',
  '#C6FF00',
  '#A5D6A7',
  // teals and cyans
  '#004D40',
  '#00897B',
  '#00BCD4',
  '#64FFDA',
  '#B2EBF2',
  // blues
  '#1A237E',
  '#1565C0',
  '#2979FF',
  '#29B6F6',
  '#BBDEFB',
  // purples and magenta
  '#4A148C',
  '#690CB0',
  '#AB47BC',
  '#FF4DFF',
  '#B39DDB',
  // neutrals
  '#000000',
  '#455A64',
  '#757575',
  '#BDBDBD',
  '#FFFFFF',
];

// Categories saved before colors were stored as hex keep a position in this list.
export const LEGACY_CHART_COLORS = [
  '#690CB0',
  '#D32F2F',
  '#C2185B',
  '#7B1FA2',
  '#512DA8',
  '#303F9F',
  '#1976D2',
  '#0288D1',
  '#0097A7',
];

const RECENT_COLORS_KEY = 'myfinances-recent-colors';
const RECENT_COLORS_LIMIT = 10;

function getRecentColors(): string[] {
  try {
    const saved: unknown = JSON.parse(
      window.localStorage.getItem(RECENT_COLORS_KEY) ?? '[]',
    );
    return Array.isArray(saved) ? saved.filter(isColor) : [];
  } catch {
    return [];
  }
}

function rememberColor(color: string) {
  const value = color.toUpperCase();
  window.localStorage.setItem(
    RECENT_COLORS_KEY,
    JSON.stringify(
      [value, ...getRecentColors().filter(item => item !== value)].slice(
        0,
        RECENT_COLORS_LIMIT,
      ),
    ),
  );
}

type ColorSwatchPickerProps = {
  columns?: number;
  colorset?: string[];
};

function ColorSwatchPicker({
  columns = 5,
  colorset = DEFAULT_COLOR_SET,
}: ColorSwatchPickerProps) {
  const pickers = [];

  for (let l = 0; l < colorset.length / columns; l++) {
    const pickerItems = [];

    for (let c = 0; c < columns; c++) {
      const color = colorset[columns * l + c];
      if (!color) {
        break;
      }

      pickerItems.push(
        <ColorSwatchPickerItem
          key={color}
          color={color}
          className={css({
            position: 'relative',
            outline: 'none',
            borderRadius: '4px',
            width: 'fit-content',
            forcedColorAdjust: 'none',
            cursor: 'pointer',

            '&[data-selected]::after': {
              content: '""',
              position: 'absolute',
              inset: 0,
              // oxlint-disable-next-line myfinances/no-color-literals
              border: '2px solid black',
              // oxlint-disable-next-line myfinances/no-color-literals
              outline: '2px solid white',
              outlineOffset: '-4px',
              borderRadius: 'inherit',
            },
          })}
        >
          <ColorSwatch />
        </ColorSwatchPickerItem>,
      );
    }

    pickers.push(
      <AriaColorSwatchPicker
        key={`colorset-${l}`}
        style={{
          display: 'flex',
          gap: '8px',
          flexWrap: 'wrap',
        }}
      >
        {pickerItems}
      </AriaColorSwatchPicker>,
    );
  }

  return pickers;
}

// Two rows of five that keep their place before they are filled.
function RecentSwatches({ colors }: { colors: string[] }) {
  return [0, 5].map(start => {
    const row = colors.slice(start, start + 5);
    return (
      <div key={start} style={{ display: 'flex', gap: 8 }}>
        {row.length > 0 && <ColorSwatchPicker colorset={row} />}
        {Array.from({ length: 5 - row.length }, (_, index) => (
          <div
            key={index}
            aria-hidden="true"
            style={{
              width: 32,
              height: 32,
              boxSizing: 'border-box',
              borderRadius: 4,
              border: '1px dashed currentColor',
              opacity: 0.3,
            }}
          />
        ))}
      </div>
    );
  });
}

type ColorPickerProps = {
  children?: ReactNode;
  columns?: number;
  colorset?: string[];
  colorLabel: string;
  recentLabel: string;
  saveLabel: string;
  cancelLabel: string;
} & AriaColorPickerProps;

export function ColorPicker({
  children,
  columns,
  colorset,
  colorLabel,
  recentLabel,
  saveLabel,
  cancelLabel,
  value,
  defaultValue = '#690CB0',
  onChange,
  ...props
}: ColorPickerProps) {
  const current = () => {
    const color = value ?? defaultValue;
    return typeof color === 'string' ? parseColor(color) : color;
  };
  const [isOpen, setIsOpen] = useState(false);
  // What is being tried in the menu; only saving hands it to the caller.
  const [draft, setDraft] = useState(current);
  // Read when the picker opens, so the swatches don't move under the finger.
  const [recentColors, setRecentColors] = useState<string[]>([]);
  const save = () => {
    rememberColor(draft.toString('hex'));
    onChange?.(draft);
    setIsOpen(false);
  };

  const onInput = (value: string) => {
    if (!isColor(value)) {
      return;
    }

    const color = parseColor(value);
    if (color) {
      setDraft(color);
    }
  };

  return (
    <AriaColorPicker {...props} value={draft} onChange={setDraft}>
      <DialogTrigger
        isOpen={isOpen}
        onOpenChange={nextIsOpen => {
          if (nextIsOpen) {
            setDraft(current());
            setRecentColors(getRecentColors());
          }
          setIsOpen(nextIsOpen);
        }}
      >
        {children}
        {/* Centered: ten rows don't fit beside a button in mid-screen. */}
        <ModalOverlay
          isDismissable
          className={css({
            position: 'fixed',
            inset: 0,
            zIndex: 3000,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            // oxlint-disable-next-line myfinances/no-color-literals
            backgroundColor: 'rgba(0, 0, 0, 0.5)',
          })}
        >
          <Modal
            className={css({
              ...styles.tooltip,
              display: 'flex',
              maxHeight: '90vh',
              padding: 0,
              userSelect: 'none',
            })}
          >
            <Dialog
              aria-label={colorLabel}
              style={{
                outline: 'none',
                padding: '15px',
                display: 'flex',
                flexDirection: 'column',
                gap: '8px',
                minWidth: '192px',
                maxHeight: 'inherit',
                boxSizing: 'border-box',
                overflow: 'auto',
              }}
            >
              <ColorSwatchPicker columns={columns} colorset={colorset} />
              {!colorset && (
                <>
                  <span style={{ fontSize: 12 }}>{recentLabel}</span>
                  <RecentSwatches colors={recentColors} />
                </>
              )}
              <ColorField
                aria-label={colorLabel}
                onInput={({
                  target: { value },
                }: ChangeEvent<HTMLInputElement>) => onInput(value)}
              >
                <Input placeholder="#RRGGBB" style={{ width: '100px' }} />
              </ColorField>
              <div style={{ display: 'flex', gap: 8 }}>
                <Button
                  style={{ flex: 1, minHeight: 40 }}
                  onPress={() => setIsOpen(false)}
                >
                  {cancelLabel}
                </Button>
                <Button
                  variant="primary"
                  style={{ flex: 1, minHeight: 40 }}
                  onPress={save}
                >
                  {saveLabel}
                </Button>
              </div>
            </Dialog>
          </Modal>
        </ModalOverlay>
      </DialogTrigger>
    </AriaColorPicker>
  );
}
