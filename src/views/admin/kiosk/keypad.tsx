'use client';

import BackspaceRoundedIcon from '@mui/icons-material/BackspaceRounded';

type KeypadProps = {
  onDigit: (digit: string) => void;
  onBackspace: () => void;
  disabled?: boolean;
  /** Turns the pad green the moment the number is complete and valid. */
  complete?: boolean;
};

const ROWS = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
];

/**
 * Touch-first numeric keypad.
 *
 * Keys are plain <button>s rather than MUI Buttons: on a shared counter tablet
 * the ripple's exit animation lags behind fast repeated taps. Press feedback is a
 * single transform, which the compositor can handle without a repaint.
 *
 * Layout is explicit rows of plain <div>s rather than a grid whose auto-placement
 * follows the inherited direction. The app renders RTL and pipes emotion through
 * stylis-plugin-rtl, so a direction-dependent layout mirrors the pad to 3-2-1 and
 * causes misdials. Inline styles here sit outside that pipeline entirely.
 */
export default function Keypad({
  onDigit,
  onBackspace,
  disabled = false,
  complete = false,
}: KeypadProps) {
  const rowStyle: React.CSSProperties = {
    display: 'flex',
    flexDirection: 'row',
    gap: 12,
    width: '100%',
  };

  const keyClass = complete ? 'kiosk-key kiosk-key--complete' : 'kiosk-key';

  return (
    <div
      dir="ltr"
      data-testid="kiosk-keypad"
      style={{ direction: 'ltr', display: 'flex', flexDirection: 'column', gap: 12, width: '100%' }}
    >
      {ROWS.map((row) => (
        <div key={row.join('')} style={rowStyle}>
          {row.map((digit) => (
            <button
              key={digit}
              type="button"
              className={keyClass}
              disabled={disabled}
              onClick={() => onDigit(digit)}
              aria-label={digit}
            >
              {digit}
            </button>
          ))}
        </div>
      ))}

      <div style={rowStyle}>
        {/* Empty cell keeps 0 centred under 8 without a direction-aware grid. */}
        <span className="kiosk-key kiosk-key--ghost" aria-hidden />
        <button
          type="button"
          className={keyClass}
          disabled={disabled}
          onClick={() => onDigit('0')}
          aria-label="0"
        >
          0
        </button>
        <button
          type="button"
          className="kiosk-key kiosk-key--muted"
          disabled={disabled}
          onClick={onBackspace}
          aria-label="حذف آخرین رقم"
        >
          <BackspaceRoundedIcon style={{ fontSize: 30 }} />
        </button>
      </div>
    </div>
  );
}

/**
 * The entered number as 11 fixed slots, so nothing reflows while typing.
 * Forced LTR: a phone number reads left-to-right even on an RTL page.
 */
export function PhoneDisplay({ value, complete }: { value: string; complete: boolean }) {
  const slots = Array.from({ length: 11 }, (_, index) => value[index] ?? null);

  return (
    <div
      dir="ltr"
      style={{
        direction: 'ltr',
        display: 'flex',
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
        gap: 6,
        width: '100%',
      }}
      aria-live="polite"
      aria-label={`شماره واردشده: ${value || 'خالی'}`}
    >
      {slots.map((digit, index) => (
        <span
          key={index}
          className={[
            'kiosk-slot',
            digit ? 'kiosk-slot--filled' : '',
            complete ? 'kiosk-slot--complete' : '',
            index === 3 ? 'kiosk-slot--gap' : '',
          ]
            .filter(Boolean)
            .join(' ')}
        >
          {digit ?? ''}
        </span>
      ))}
    </div>
  );
}
