import { useLocation } from 'react-router';

import { MobileBackButton } from '#components/mobile/MobileBackButton';
import { useNavigate } from '#hooks/useNavigate';

export function SettingsBackButton() {
  const navigate = useNavigate();
  const { state } = useLocation();

  return (
    <MobileBackButton
      onPress={() => navigate(state?.returnToHome ? '/home' : '/settings')}
    />
  );
}
