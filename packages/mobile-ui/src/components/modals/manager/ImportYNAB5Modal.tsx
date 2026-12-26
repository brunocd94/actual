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
import { ImportProgress } from '#components/modals/manager/ImportProgress';
import { useNavigate } from '#hooks/useNavigate';
import { useDispatch } from '#redux';

import { getImportError } from './getImportError';

export function ImportYNAB5Modal() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const [error, setError] = useState<string | null>(null);

  const [importing, setImporting] = useState(false);

  async function onImport() {
    const res = await window.MyFinances.openFileDialog({
      properties: ['openFile'],
      filters: [{ name: 'ynab', extensions: ['json'] }],
    });
    if (res) {
      setImporting(true);
      setError(null);
      try {
        await dispatch(
          importBudget({ filepath: res[0], type: 'ynab5' }),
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
    <Modal
      name="import-ynab5"
      isDismissable={!importing}
      containerProps={{ style: { width: 400 } }}
    >
      {({ state }) => (
        <>
          <ModalHeader
            title={t('Import from nYNAB')}
            rightContent={
              !importing && <ModalCloseButton onPress={() => state.close()} />
            }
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

            <View
              style={{
                alignItems: 'center',
                '& > div': { lineHeight: '1.7em' },
              }}
            >
              <Paragraph>
                <Trans>
                  Export your nYNAB data as a JSON file and select it here. Some
                  budget values may differ, because the apps work differently.
                </Trans>
              </Paragraph>
              {!importing && (
                <View>
                  <ButtonWithLoading
                    variant="primary"
                    autoFocus
                    onPress={onImport}
                  >
                    <Trans>Select file...</Trans>
                  </ButtonWithLoading>
                </View>
              )}
              <ImportProgress />
            </View>
          </View>
        </>
      )}
    </Modal>
  );
}
