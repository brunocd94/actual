import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@myfinances/components/button';
import { SvgInformationOutline } from '@myfinances/components/icons/v1';
import { Text } from '@myfinances/components/text';
import { theme } from '@myfinances/components/theme';
import { View } from '@myfinances/components/view';

import { cardStyle } from './styles';

// Explains, with examples, what the checks of this screen look for.
export function DetectionGuide() {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const sections = [
    {
      title: t('Saldos'),
      checks: [
        [
          t('Divisão não bate com o total'),
          t('Compra de R$ 100,00 dividida em R$ 60,00 e R$ 30,00.'),
        ],
        [
          t('Conta encerrada com saldo'),
          t('Conta encerrada que ainda mostra R$ 25,00.'),
        ],
        [t('Conta com saldo negativo'), t('Conta corrente com - R$ 80,00.')],
        [
          t('Saldo diferente do banco'),
          t('O banco informa R$ 500,00 e o app soma R$ 480,00.'),
        ],
        [
          t('Mais de um saldo inicial'),
          t('A mesma conta com dois lançamentos de saldo inicial.'),
        ],
        [
          t('Lançamentos anteriores ao saldo inicial'),
          t('Saldo inicial em 10/03 e uma compra em 05/03.'),
        ],
        [
          t('Cartão com crédito sobrando'),
          t('Fatura de R$ 300,00 paga com R$ 350,00.'),
        ],
        [
          t('Limite do cartão ultrapassado'),
          t('Limite de R$ 1.000,00 com R$ 1.200,00 usados.'),
        ],
        [
          t('Fatura vencida em aberto'),
          t('Fatura com vencimento em 10/03 ainda sem pagamento.'),
        ],
      ],
    },
    {
      title: t('Duplicados'),
      checks: [
        [
          t('Lançamentos duplicados ou muito parecidos'),
          t('"Mercado" de R$ 52,90 duas vezes na mesma conta, em até 3 dias.'),
        ],
        [
          t('Mesmo lançamento em contas diferentes'),
          t('"Farmácia" de R$ 30,00 no mesmo dia na conta e no cartão.'),
        ],
      ],
    },
    {
      title: t('Transferências'),
      checks: [
        [
          t('Transferência sem a outra ponta'),
          t('Saiu R$ 200,00 da conta, mas não há a entrada no destino.'),
        ],
        [
          t('Transferência com valores diferentes'),
          t('Saíram R$ 200,00 e chegaram R$ 180,00.'),
        ],
        [
          t('Transferência para a própria conta'),
          t('Origem e destino são a mesma conta.'),
        ],
        [
          t('Transferência com datas muito distantes'),
          t('Saída em 01/03 e entrada em 15/03 (mais de 7 dias).'),
        ],
        [
          t('Parece uma transferência não vinculada'),
          t(
            'Despesa e receita de R$ 150,00 sem categoria, em contas diferentes, com até 1 dia de diferença.',
          ),
        ],
      ],
    },
    {
      title: t('Outros'),
      checks: [
        [
          t('Valor fora do padrão'),
          t(
            'Uma conta de luz de R$ 900,00 quando o usual é R$ 150,00 (4 vezes ou mais, a partir de R$ 100,00).',
          ),
        ],
        [t('Sem categoria'), t('Despesa salva sem categoria.')],
        [
          t('Despesa em categoria de receita'),
          t('Uma compra lançada em "Salário".'),
        ],
        [
          t('Data suspeita'),
          t('Lançamento antes de 2000 ou mais de 13 meses à frente.'),
        ],
        [t('Lançamentos com valor zero'), t('Uma despesa de R$ 0,00.')],
        [
          t('Lançamento sem conta'),
          t('A conta do lançamento não existe mais.'),
        ],
        [
          t('Agendamento com problema'),
          t('Lançamento fixo sem próxima data ou em conta encerrada.'),
        ],
      ],
    },
  ];

  return (
    <View style={{ flexShrink: 0, gap: 8 }}>
      <Button
        variant="bare"
        aria-expanded={isOpen}
        onPress={() => setIsOpen(open => !open)}
        style={{
          alignSelf: 'flex-start',
          minHeight: 44,
          gap: 8,
          color: theme.pageTextLink,
        }}
      >
        <SvgInformationOutline width={18} height={18} />
        {t('O que é verificado')}
      </Button>
      {isOpen && (
        <View data-testid="detection-guide" style={{ ...cardStyle, gap: 12 }}>
          {sections.map(section => (
            <View key={section.title} style={{ gap: 6 }}>
              <Text style={{ fontWeight: 700 }}>{section.title}</Text>
              {section.checks.map(([name, example]) => (
                <View key={name}>
                  <Text>{name}</Text>
                  <Text style={{ fontSize: 12, color: theme.pageTextSubdued }}>
                    {t('Ex.: {{example}}', {
                      example,
                      interpolation: { escapeValue: false },
                    })}
                  </Text>
                </View>
              ))}
            </View>
          ))}
        </View>
      )}
    </View>
  );
}
