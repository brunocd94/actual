import type { ReactNode } from 'react';
import { Dialog, Heading, Modal, ModalOverlay } from 'react-aria-components';

import { css } from '@emotion/css';
import { theme } from '@myfinances/components/theme';
import { radius, spacing } from '@myfinances/components/tokens';
import { View } from '@myfinances/components/view';

import { useAndroidBack } from '#hooks/useAndroidBack';

// Above the sheets and dialogs that can contain a picker.
const overlayClassName = css({
  position: 'fixed',
  inset: 0,
  zIndex: 3100,
  display: 'flex',
  alignItems: 'flex-end',
  backgroundColor: theme.overlayBackground,
});
const sheetClassName = css({
  display: 'flex',
  width: '100%',
  maxHeight: '80dvh',
  overflow: 'hidden',
  borderRadius: `${radius.sheet}px ${radius.sheet}px 0 0`,
  backgroundColor: theme.modalBackground,
  paddingBottom: 'env(safe-area-inset-bottom)',
});
const dialogClassName = css({
  display: 'flex',
  flexDirection: 'column',
  flex: 1,
  minHeight: 0,
  outline: 'none',
});

type PickerSheetProps = {
  title: string;
  onClose: () => void;
  children: ReactNode;
};

// The bottom sheet used by every selection in the app.
export function PickerSheet({ title, onClose, children }: PickerSheetProps) {
  useAndroidBack(onClose);

  return (
    <ModalOverlay
      isOpen
      isDismissable
      onOpenChange={isOpen => {
        if (!isOpen) onClose();
      }}
      className={overlayClassName}
    >
      <Modal className={sheetClassName}>
        <Dialog className={dialogClassName}>
          <Heading
            slot="title"
            style={{
              margin: 0,
              padding: spacing.md,
              flexShrink: 0,
              fontSize: 16,
              fontWeight: 700,
              textAlign: 'center',
              color: theme.pageTextDark,
            }}
          >
            {title}
          </Heading>
          <View style={{ flex: 1, minHeight: 0, overflowY: 'auto' }}>
            {children}
          </View>
        </Dialog>
      </Modal>
    </ModalOverlay>
  );
}
