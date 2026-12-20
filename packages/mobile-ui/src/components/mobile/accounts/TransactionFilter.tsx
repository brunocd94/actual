import { useRef, useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';

import { Button } from '@actual-app/components/button';
import { SvgCheckmark, SvgFilter } from '@actual-app/components/icons/v1';
import { Menu } from '@actual-app/components/menu';
import { Popover } from '@actual-app/components/popover';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';
import { css } from '@emotion/css';

import { useCreditCards } from '#credit-cards';
import { useAccounts } from '#hooks/useAccounts';
import { useCategories } from '#hooks/useCategories';
import { useSelector } from '#redux';

type FilterSection = 'root' | 'account' | 'category';

export function TransactionFilter() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const [isOpen, setIsOpen] = useState(false);
  const [section, setSection] = useState<FilterSection>('root');
  const triggerRef = useRef<HTMLButtonElement>(null);
  const { data: accounts = [] } = useAccounts();
  const { data: cards = [] } = useCreditCards();
  const { data: { list: categories = [], grouped: groups = [] } = {} } =
    useCategories();
  const prefs = useSelector(state => state.prefs.synced);
  const account = params.get('account') ?? '';
  const category = params.get('category') ?? '';
  const group = params.get('categoryGroup') ?? '';
  const cardAccountIds = new Set(cards.map(card => card.card_account_id));
  const normalAccounts = accounts.filter(item => !cardAccountIds.has(item.id));

  function choose(
    key: 'account' | 'categoryGroup' | 'category',
    value: string,
  ) {
    setParams(
      previous => {
        const next = new URLSearchParams(previous);
        if (value) next.set(key, value);
        else next.delete(key);
        if (key === 'categoryGroup') next.delete('category');
        if (key === 'category' && value) {
          const chosen = categories.find(item => item.id === value);
          if (chosen) next.set('categoryGroup', chosen.group);
        }
        return next;
      },
      { replace: true },
    );
    setSection('root');
  }

  return (
    <>
      <Button
        ref={triggerRef}
        variant="bare"
        aria-label={t('Filter')}
        aria-expanded={isOpen}
        style={{ margin: 4, width: 36, height: 36 }}
        onPress={() => setIsOpen(true)}
      >
        <SvgFilter width={18} height={18} />
      </Button>
      <Popover
        triggerRef={triggerRef}
        isOpen={isOpen}
        onOpenChange={open => {
          setIsOpen(open);
          if (!open) setSection('root');
        }}
        style={{ width: 220, maxHeight: '70vh', overflowY: 'auto' }}
      >
        {section === 'root' ? (
          <Menu
            items={[
              { name: 'account', text: t('Accounts') },
              { name: 'category', text: t('Categories') },
              ...(account || group || category
                ? [{ name: 'clear', text: t('Clear all filters') }]
                : []),
            ]}
            onMenuSelect={name => {
              if (name === 'clear') {
                setParams(
                  previous => {
                    const next = new URLSearchParams(previous);
                    next.delete('account');
                    next.delete('categoryGroup');
                    next.delete('category');
                    return next;
                  },
                  { replace: true },
                );
                setIsOpen(false);
              } else if (name === 'account' || name === 'category') {
                setSection(name);
              }
            }}
          />
        ) : section === 'account' ? (
          <View role="menu" style={{ padding: 6, gap: 2 }}>
            <Button
              variant="bare"
              onPress={() => setSection('root')}
              style={{ justifyContent: 'flex-start', minHeight: 44 }}
            >
              <Trans>Back to filters</Trans>
            </Button>
            <Button
              variant="bare"
              aria-pressed={!account}
              onPress={() => choose('account', '')}
              style={{ justifyContent: 'flex-start', minHeight: 44 }}
            >
              <Trans>All</Trans>
            </Button>
            {normalAccounts.map(item => (
              <Button
                key={item.id}
                variant="bare"
                aria-pressed={account === item.id}
                onPress={() => choose('account', item.id)}
                style={{
                  minHeight: 44,
                  gap: 10,
                  justifyContent: 'flex-start',
                  textAlign: 'left',
                }}
              >
                <View
                  aria-hidden="true"
                  style={{
                    width: 10,
                    height: 10,
                    flexShrink: 0,
                    borderRadius: '50%',
                    backgroundColor:
                      prefs[`account-color-${item.id}`] ?? theme.accent,
                  }}
                />
                <span style={{ flex: 1 }}>{item.name}</span>
                {account === item.id && <SvgCheckmark width={16} height={16} />}
              </Button>
            ))}
          </View>
        ) : (
          <Menu
            className={css({ '& label': { flex: 1, cursor: 'pointer' } })}
            items={[
              { name: 'back', text: t('Back to filters') },
              { name: 'all', text: t('All'), toggle: !group && !category },
              ...groups.flatMap(item => [
                {
                  name: `group:${item.id}`,
                  text: item.name,
                  toggle: group === item.id && !category,
                },
                ...categories
                  .filter(child => child.group === item.id)
                  .map(child => ({
                    name: `category:${child.id}`,
                    text: child.name,
                    toggle: category === child.id,
                  })),
              ]),
            ]}
            getItemStyle={item =>
              item.name.startsWith('category:') ? { paddingLeft: 28 } : {}
            }
            onMenuSelect={name => {
              if (name === 'back') {
                setSection('root');
              } else if (name === 'all') {
                choose('categoryGroup', '');
              } else if (name.startsWith('group:')) {
                choose('categoryGroup', name.slice(6));
              } else if (name.startsWith('category:')) {
                choose('category', name.slice(9));
              }
            }}
          />
        )}
      </Popover>
    </>
  );
}
