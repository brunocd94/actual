import { theme } from '@myfinances/components/theme';
import { View } from '@myfinances/components/view';

import { useSelector } from '#redux';
import { getDefaultAccountColor } from '#util/accountColor';

import { InstitutionLogo } from './InstitutionLogo';

type AccountBadgeProps = {
  account: { id: string; name: string };
};

// The institution logo with the account color on its corner, or only the color.
export function AccountBadge({ account }: AccountBadgeProps) {
  const color =
    useSelector(state => state.prefs.synced[`account-color-${account.id}`]) ??
    getDefaultAccountColor(account.name);
  const institution = useSelector(
    state => state.prefs.synced[`account-institution-${account.id}`],
  );

  // As wide with a logo as without one, so every account name lines up.
  return (
    <View
      style={{
        width: 32,
        marginRight: 8,
        flexShrink: 0,
        alignItems: 'center',
      }}
    >
      {institution ? (
        <>
          <InstitutionLogo id={institution} />
          <View
            data-testid="account-color"
            style={{
              position: 'absolute',
              right: -3,
              bottom: -3,
              width: 12,
              height: 12,
              borderRadius: 12,
              border: `2px solid ${theme.tableBackground}`,
              backgroundColor: color,
            }}
          />
        </>
      ) : (
        <View
          data-testid="account-color"
          style={{
            width: 16,
            height: 16,
            borderRadius: 16,
            backgroundColor: color,
          }}
        />
      )}
    </View>
  );
}
