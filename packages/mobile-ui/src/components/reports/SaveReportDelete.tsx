import React from 'react';
import { Trans } from 'react-i18next';

import { Button } from '@myfinances/components/button';
import { SpaceBetween } from '@myfinances/components/space-between';
import { Text } from '@myfinances/components/text';
import { theme } from '@myfinances/components/theme';
import { View } from '@myfinances/components/view';
import type { TransObjectLiteral } from '@myfinances/core/types/util';

type SaveReportDeleteProps = {
  onDelete: () => void;
  onClose: () => void;
  name: string;
};

export function SaveReportDelete({
  onDelete,
  onClose,
  name,
}: SaveReportDeleteProps) {
  return (
    <>
      <View style={{ align: 'center' }}>
        <Text style={{ color: theme.errorText, marginBottom: 5 }}>
          <Trans>
            Are you sure you want to delete the report named{" '"}
            <Text style={{ display: 'inline' }}>
              {{ name } as TransObjectLiteral}
            </Text>
            '?
          </Trans>
        </Text>
      </View>

      <SpaceBetween
        style={{
          marginTop: 15,
          justifyContent: 'flex-end',
          alignItems: 'center',
        }}
      >
        <View style={{ flex: 1 }} />
        <Button variant="primary" autoFocus onPress={onDelete}>
          <Trans>Yes</Trans>
        </Button>
        <Button variant="primary" onPress={onClose}>
          <Trans>No</Trans>
        </Button>
      </SpaceBetween>
    </>
  );
}
