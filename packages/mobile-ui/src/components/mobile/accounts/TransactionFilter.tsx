import { useEffect, useRef, useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';

import { Button } from '@myfinances/components/button';
import { SvgCheckmark, SvgFilter } from '@myfinances/components/icons/v1';
import { Menu } from '@myfinances/components/menu';
import { Popover } from '@myfinances/components/popover';
import { View } from '@myfinances/components/view';

import { useCreditCards } from '#credit-cards';
import { useAccounts } from '#hooks/useAccounts';
import { useCategories } from '#hooks/useCategories';
import { useSelector } from '#redux';
import { getDefaultAccountColor } from '#util/accountColor';

import { CategoryFilterList } from './CategoryFilterList';
import { getCategoryFilterValues } from './categoryFilterUtils';
import { getTransactionTypeFilter } from './transactionTypeFilter';

type FilterSection = 'root' | 'account' | 'category' | 'type';

export function TransactionFilter({
  showAccounts = true,
  showType = true,
}: {
  showAccounts?: boolean;
  // Off where the screen already offers the types next to the search.
  showType?: boolean;
}) {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const [isOpen, setIsOpen] = useState(false);
  const [section, setSection] = useState<FilterSection>('root');
  const [multiCategory, setMultiCategory] = useState(false);
  const holdTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const suppressClick = useRef<string | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const { data: accounts = [] } = useAccounts();
  const { data: cards = [] } = useCreditCards();
  const { data: { list: categories = [], grouped: groups = [] } = {} } =
    useCategories();
  const prefs = useSelector(state => state.prefs.synced);
  const account = params.get('account') ?? '';
  const { selected: selectedCategories, groups: selectedGroups } =
    getCategoryFilterValues(params, categories);
  const hasCategories =
    selectedCategories.length > 0 || selectedGroups.length > 0;
  const type = getTransactionTypeFilter(params.get('type'));
  const cardAccountIds = new Set(cards.map(card => card.card_account_id));
  const normalAccounts = accounts.filter(item => !cardAccountIds.has(item.id));

  useEffect(
    () => () => {
      if (holdTimer.current) clearTimeout(holdTimer.current);
    },
    [],
  );

  function clearHold() {
    if (holdTimer.current) clearTimeout(holdTimer.current);
    holdTimer.current = null;
  }

  function close() {
    clearHold();
    setIsOpen(false);
    setSection('root');
    setMultiCategory(false);
  }

  function chooseCategory(id: string, multi = multiCategory) {
    setParams(
      previous => {
        const next = new URLSearchParams(previous);
        const current = next.getAll('category');
        const groups = next.getAll('categoryGroup');
        const category = categories.find(item => item.id === id);
        if (multi) {
          const nextCategories = current.includes(id)
            ? current.filter(item => item !== id)
            : [...current, id];
          next.delete('category');
          nextCategories.forEach(item => next.append('category', item));
          next.delete('categoryGroup');
          groups
            .filter(
              group =>
                !categories.some(
                  item =>
                    item.group === group && nextCategories.includes(item.id),
                ),
            )
            .forEach(group => next.append('categoryGroup', group));
        } else {
          next.delete('category');
          next.delete('categoryGroup');
          next.set('category', id);
          if (category) next.set('categoryGroup', category.group);
        }
        return next;
      },
      { replace: true },
    );
    if (!multi) close();
  }

  function chooseGroup(id: string) {
    setParams(
      previous => {
        const next = new URLSearchParams(previous);
        const current = next.getAll('categoryGroup');
        next.delete('categoryGroup');
        if (multiCategory && id) {
          const nextGroups = current.includes(id)
            ? current.filter(item => item !== id)
            : [...current, id];
          nextGroups.forEach(item => next.append('categoryGroup', item));
          const children = categories
            .filter(item => item.group === id)
            .map(item => item.id);
          const selected = next
            .getAll('category')
            .filter(item => !children.includes(item));
          next.delete('category');
          selected.forEach(item => next.append('category', item));
        } else {
          next.delete('category');
          if (id) next.set('categoryGroup', id);
        }
        return next;
      },
      { replace: true },
    );
    if (!multiCategory || !id) close();
  }

  function choose(
    key: 'account' | 'categoryGroup' | 'category' | 'type',
    value: string,
  ) {
    setParams(
      previous => {
        const next = new URLSearchParams(previous);
        if (value) next.set(key, value);
        else next.delete(key);
        return next;
      },
      { replace: true },
    );
    close();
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
          if (!open) close();
        }}
        style={{ width: 220, maxHeight: '70vh', overflowY: 'auto' }}
      >
        {section === 'root' ? (
          <Menu
            items={[
              ...(showAccounts
                ? [{ name: 'account', text: t('Accounts') }]
                : []),
              { name: 'category', text: t('Categories') },
              ...(showType
                ? [{ name: 'type', text: t('Tipo de transação') }]
                : []),
              ...((showAccounts && account) || hasCategories || type
                ? [{ name: 'clear', text: t('Clear all filters') }]
                : []),
            ]}
            onMenuSelect={name => {
              if (name === 'clear') {
                setParams(
                  previous => {
                    const next = new URLSearchParams(previous);
                    if (showAccounts) next.delete('account');
                    next.delete('categoryGroup');
                    next.delete('category');
                    next.delete('type');
                    return next;
                  },
                  { replace: true },
                );
                close();
              } else if (
                name === 'account' ||
                name === 'category' ||
                name === 'type'
              ) {
                setSection(name);
              }
            }}
          />
        ) : section === 'account' ? (
          <View role="menu" style={{ padding: 6, gap: 2 }}>
            <Button
              variant="bare"
              onPress={() => setSection('root')}
              style={{
                justifyContent: 'flex-start',
                height: 36,
                minHeight: 36,
              }}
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
                      prefs[`account-color-${item.id}`] ??
                      getDefaultAccountColor(item.name),
                  }}
                />
                <span style={{ flex: 1 }}>{item.name}</span>
                {account === item.id && <SvgCheckmark width={16} height={16} />}
              </Button>
            ))}
          </View>
        ) : section === 'type' ? (
          <View role="menu" style={{ padding: 6, gap: 2 }}>
            <Button
              variant="bare"
              onPress={() => setSection('root')}
              style={{ justifyContent: 'flex-start', minHeight: 36 }}
            >
              <Trans>Back to filters</Trans>
            </Button>
            {[
              { value: '', text: t('All') },
              { value: 'income', text: t('Income') },
              { value: 'expense', text: t('Expenses') },
              { value: 'transfer', text: t('Transferências') },
            ].map(item => (
              <Button
                key={item.value}
                variant="bare"
                aria-pressed={type === (item.value || null)}
                onPress={() => choose('type', item.value)}
                style={{ justifyContent: 'flex-start', minHeight: 36 }}
              >
                <span style={{ flex: 1 }}>{item.text}</span>
                {type === (item.value || null) && (
                  <SvgCheckmark width={16} height={16} />
                )}
              </Button>
            ))}
          </View>
        ) : (
          <View role="menu" style={{ padding: 6, gap: 2 }}>
            <Button
              variant="bare"
              onPress={() => setSection('root')}
              style={{
                justifyContent: 'flex-start',
                height: 36,
                minHeight: 36,
              }}
            >
              <Trans>Back to filters</Trans>
            </Button>
            <Button
              variant="bare"
              aria-pressed={!hasCategories}
              onPress={() => chooseGroup('')}
              style={{
                justifyContent: 'flex-start',
                height: 36,
                minHeight: 36,
              }}
            >
              <span style={{ flex: 1 }}>
                <Trans>All</Trans>
              </span>
              {!hasCategories && <SvgCheckmark width={16} height={16} />}
            </Button>
            <Button
              variant="bare"
              aria-pressed={multiCategory}
              onPress={() => setMultiCategory(value => !value)}
              style={{ minHeight: 36, justifyContent: 'flex-start' }}
            >
              <Trans>Selecionar várias</Trans>
            </Button>
            <CategoryFilterList
              groups={groups}
              categories={categories}
              selected={selectedCategories}
              selectedGroups={selectedGroups}
              onSelectGroup={chooseGroup}
              onSelectCategory={id => {
                if (suppressClick.current === id) {
                  suppressClick.current = null;
                  return;
                }
                suppressClick.current = null;
                chooseCategory(id);
              }}
              onCategoryPointerDown={(event, id) => {
                if (event.pointerType === 'mouse' && event.button !== 0) return;
                clearHold();
                suppressClick.current = null;
                holdTimer.current = setTimeout(() => {
                  setMultiCategory(true);
                  suppressClick.current = id;
                  chooseCategory(id, true);
                }, 450);
              }}
              onCategoryPointerUp={clearHold}
            />
            {multiCategory && (
              <Button
                variant="bare"
                onPress={close}
                style={{ minHeight: 36, justifyContent: 'flex-start' }}
              >
                <Trans>Aplicar</Trans>
              </Button>
            )}
          </View>
        )}
      </Popover>
    </>
  );
}
