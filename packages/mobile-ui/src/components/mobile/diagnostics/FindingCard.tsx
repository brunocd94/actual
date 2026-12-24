import { Trans } from 'react-i18next';

import { Button } from '@actual-app/components/button';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';

import { useNavigate } from '#hooks/useNavigate';

import type { Finding } from './detectors';
import { cardStyle } from './styles';

const SEVERITY_COLOR = {
  high: theme.errorText,
  medium: theme.warningText,
  low: theme.pageTextSubdued,
};

export function FindingCard({
  finding,
  isIgnored,
  onToggleIgnored,
  describeEntry,
}: {
  finding: Finding;
  isIgnored: boolean;
  onToggleIgnored: () => void;
  describeEntry: (id: string) => string;
}) {
  const navigate = useNavigate();
  const { transactionIds, accountId } = finding;

  return (
    <View data-testid="finding" style={cardStyle}>
      <Text
        style={{ fontWeight: 700, color: SEVERITY_COLOR[finding.severity] }}
      >
        {finding.title}
      </Text>
      <Text
        style={{
          color: theme.pageTextSubdued,
          fontSize: 12,
          whiteSpace: 'pre-line',
        }}
      >
        {finding.description}
      </Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {transactionIds.slice(0, 6).map(id => (
          <Button
            key={id}
            onPress={() => void navigate(`/transactions/${id}`)}
            style={{ minHeight: 36 }}
          >
            <Trans>Abrir</Trans> {describeEntry(id)}
          </Button>
        ))}
        {transactionIds.length === 0 && accountId && (
          <Button
            onPress={() => void navigate(`/accounts/${accountId}`)}
            style={{ minHeight: 36 }}
          >
            <Trans>Ver conta</Trans>
          </Button>
        )}
        <Button variant="bare" onPress={onToggleIgnored}>
          {isIgnored ? <Trans>Restaurar</Trans> : <Trans>Ignorar</Trans>}
        </Button>
      </View>
    </View>
  );
}
