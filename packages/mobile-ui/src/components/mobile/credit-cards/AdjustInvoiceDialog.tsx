import { useState } from 'react';
import type { FormEvent } from 'react';
import { Dialog, Form, Modal, ModalOverlay } from 'react-aria-components';
import { Trans, useTranslation } from 'react-i18next';

import { css } from '@emotion/css';
import { Button } from '@myfinances/components/button';
import { Input } from '@myfinances/components/input';
import { styles } from '@myfinances/components/styles';
import { Text } from '@myfinances/components/text';
import { theme } from '@myfinances/components/theme';
import { radius, spacing } from '@myfinances/components/tokens';
import { View } from '@myfinances/components/view';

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

type AdjustInvoiceDialogProps = {
  current: number;
  onClose: () => void;
  onConfirm: (amount: number) => void;
};

export function AdjustInvoiceDialog({
  current,
  onClose,
  onConfirm,
}: AdjustInvoiceDialogProps) {
  const { t } = useTranslation();
  const format = useFormat();
  const [value, setValue] = useState('');
  const input = useMoneyInput(value, setValue);
  const amount = value ? format.fromEdit(value) : null;

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (amount != null) {
      onConfirm(Math.abs(amount));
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
        <Dialog
          aria-label={t('Ajuste manual')}
          className={css({ outline: 'none' })}
        >
          <Form onSubmit={onSubmit}>
            <View style={{ padding: spacing.lg, gap: spacing.md }}>
              <Text style={{ fontSize: 18, fontWeight: 700 }}>
                <Trans>Ajuste manual</Trans>
              </Text>
              <Text style={{ color: theme.pageTextSubdued }}>
                <Trans>Fatura atual:</Trans>{' '}
                {formatAccountAmount(current, format)}
              </Text>
              <Input
                autoFocus
                aria-label={t('Valor correto da fatura')}
                {...input}
                style={{
                  ...mobileFieldStyle,
                  width: 'auto',
                  fontSize: 24,
                  fontWeight: 700,
                }}
              />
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
