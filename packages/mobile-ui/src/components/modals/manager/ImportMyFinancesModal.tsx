// @ts-strict-ignore
import React, { useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { Block } from '@myfinances/components/block';
import { ButtonWithLoading } from '@myfinances/components/button';
import { Paragraph } from '@myfinances/components/paragraph';
import { styles } from '@myfinances/components/styles';
import { theme } from '@myfinances/components/theme';
import { View } from '@myfinances/components/view';

import { importBudget } from '#budgetfiles/budgetfilesSlice';
import { Modal, ModalCloseButton, ModalHeader } from '#components/common/Modal';
import { useNavigate } from '#hooks/useNavigate';
import { useDispatch } from '#redux';

import { getImportError } from './getImportError';

export function ImportMyFinancesModal() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const [error, setError] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);

  async function onImport() {
    const res = await window.MyFinances.openFileDialog({
      properties: ['openFile'],
      filters: [{ name: 'myfinances', extensions: ['zip', 'blob'] }],
    });
    if (res) {
      setImporting(true);
      setError(null);
      try {
        await dispatch(
          importBudget({ filepath: res[0], type: 'myfinances' }),
        ).unwrap();
        void navigate('/budget');
      } catch (err) {
        setError(getImportError(err));
      } finally {
        setImporting(false);
      }
    }
  }

  return (
    <Modal name="import-myfinances" containerProps={{ style: { width: 400 } }}>
      {({ state }) => (
        <>
          <ModalHeader
            title={t('Import from MyFinances export')}
            rightContent={<ModalCloseButton onPress={() => state.close()} />}
          />
          <View style={{ ...styles.smallText, lineHeight: 1.5, marginTop: 20 }}>
            {error && (
              <Block
                role="alert"
                style={{
                  color: theme.errorText,
                  marginBottom: 15,
                  whiteSpace: 'pre-line',
                }}
              >
                {error}
              </Block>
            )}

            <View style={{ '& > div': { lineHeight: '1.7em' } }}>
              <Paragraph>
                <Trans>
                  You can import data from another MyFinances account or
                  instance. First export your data from a different account, and
                  it will give you a compressed file. This file is a simple zip
                  file that contains the <code>db.sqlite</code> and{' '}
                  <code>metadata.json</code> files.
                </Trans>
              </Paragraph>

              <Paragraph>
                <Trans>
                  Select one of these compressed files and import it here.
                </Trans>
              </Paragraph>

              <View style={{ alignSelf: 'center' }}>
                <ButtonWithLoading
                  variant="primary"
                  autoFocus
                  isLoading={importing}
                  onPress={onImport}
                >
                  <Trans>Select file...</Trans>
                </ButtonWithLoading>
              </View>
            </View>
          </View>
        </>
      )}
    </Modal>
  );
}
