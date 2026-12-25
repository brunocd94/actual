import { useState } from 'react';
import type { FormEvent } from 'react';
import { Dialog, Form, Modal, ModalOverlay } from 'react-aria-components';
import { Trans } from 'react-i18next';

import { css } from '@emotion/css';
import { Button } from '@myfinances/components/button';
import { Input } from '@myfinances/components/input';
import { styles } from '@myfinances/components/styles';
import { Text } from '@myfinances/components/text';
import { theme } from '@myfinances/components/theme';
import { radius, spacing } from '@myfinances/components/tokens';
import { View } from '@myfinances/components/view';

import { Checkbox } from '#components/forms';
import { mobileFieldStyle } from '#components/mobile/MobileForms';
import { useFormat } from '#hooks/useFormat';
import { useMoneyInput } from '#hooks/useMoneyInput';
import { formatAccountAmount } from '#util/formatAccountAmount';

const overlayClassName = css({
  position: 'fixed',
  inset: 0,
  zIndex: 3000,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  // oxlint-disable-next-line myfinances/no-color-literals
  backgroundColor: 'rgba(0, 0, 0, 0.5)',
});
const dialogClassName = css({
  width: 'min(300px, 85vw)',
  borderRadius: radius.sheet,
  backgroundColor: theme.modalBackground,
  ...styles.shadowLarge,
});

type AdjustAmountDialogProps = {
  title: string;
  currentLabel: string;
  inputLabel: string;
  current: number;
  // A balance can be below zero; the numeric keyboard has no minus key.
  allowNegative?: boolean;
  onClose: () => void;
  onConfirm: (amount: number) => void;
};

export function AdjustAmountDialog({
  title,
  currentLabel,
  inputLabel,
  current,
  allowNegative = false,
  onClose,
  onConfirm,
}: AdjustAmountDialogProps) {
  const format = useFormat();
  const [value, setValue] = useState('');
  const [isNegative, setIsNegative] = useState(current < 0);
  const input = useMoneyInput(value, setValue);
  const amount = value ? format.fromEdit(value) : null;

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (amount != null) {
      onConfirm(Math.abs(amount) * (allowNegative && isNegative ? -1 : 1));
    }
  }

  return (
    <ModalOverlay
      isOpen
      isDismissable
      onOpenChange={isOpen => {
        if (!isOpen) onClose();
      }}
      className={overlayClassName}
    >
      <Modal className={dialogClassName}>
        <Dialog aria-label={title} className={css({ outline: 'none' })}>
          <Form onSubmit={onSubmit}>
            <View style={{ padding: spacing.lg, gap: spacing.md }}>
              <Text style={{ fontSize: 18, fontWeight: 700 }}>{title}</Text>
              <Text style={{ color: theme.pageTextSubdued }}>
                {currentLabel} {formatAccountAmount(current, format)}
              </Text>
              <Input
                autoFocus
                aria-label={inputLabel}
                {...input}
                style={{
                  ...mobileFieldStyle,
                  width: 'auto',
                  fontSize: 24,
                  fontWeight: 700,
                }}
              />
              {allowNegative && (
                <label style={{ display: 'flex', alignItems: 'center' }}>
                  <Checkbox
                    checked={isNegative}
                    onChange={() => setIsNegative(!isNegative)}
                  />
                  <Trans>Saldo negativo</Trans>
                </label>
              )}
              <View style={{ flexDirection: 'row', gap: spacing.sm }}>
                <Button style={{ flex: 1, minHeight: 44 }} onPress={onClose}>
                  <Trans>Cancel</Trans>
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  isDisabled={amount == null}
                  style={{ flex: 1, minHeight: 44 }}
                >
                  <Trans>Save</Trans>
                </Button>
              </View>
            </View>
          </Form>
        </Dialog>
      </Modal>
    </ModalOverlay>
  );
}
