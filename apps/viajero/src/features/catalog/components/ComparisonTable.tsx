import { ScrollView, StyleSheet, View } from 'react-native';

import { formatCOP, type ComparisonRow, type Plan } from '@/core';
import { Button, Card, Icon, Text } from '@/ui/components';
import { PlanPhoto, planPhotoSizeFor } from '@/ui/components/plan';
import { manropeFamily, pillRadius, TypeScale, useTheme, type FontWeight, type Palette, type TypeStyle } from '@/ui/theme';

/** Entre columnas (cabeceras, valores y botones), como el `gap: 10px` de las rejillas del mockup. */
export const COLUMN_GAP = 10;
/** Por debajo de este ancho las columnas no se leen: la comparación se desliza de lado. */
export const MIN_COLUMN_WIDTH = 100;
/** Ancho de cada columna cuando la comparación se desliza (cómoda, y deja ver que hay más). */
export const SCROLL_COLUMN_WIDTH = 120;

/** La insignia «Mejor precio» sobresale 11 por encima de su tarjeta: se le deja ese lugar arriba. */
const BADGE_ROOM = 12;
const BADGE_HEIGHT = 24;
const PHOTO_HEIGHT = 96;
const PHOTO_RADIUS = 16;
/** Relleno de la cabecera: la foto mide el ancho de la columna menos esto a cada lado. */
const HEADER_PADDING = 8;
/** El borde del mejor precio es de 2 (el de las demás, 1): la foto se achica 1 para no crecer la tarjeta. */
const BEST_BORDER = 2;

const INCLUDED = '✓ Incluido';
const EMPTY = '—';

const headerTitleType: TypeStyle = { fontSize: 14, fontFamily: manropeFamily('800'), lineHeight: 18, letterSpacing: 0 };
const badgeType: TypeStyle = { fontSize: 11, fontFamily: manropeFamily('800'), letterSpacing: 0 };
const labelType: TypeStyle = { fontSize: 12, fontFamily: manropeFamily('700'), letterSpacing: 0 };
const valueType = (weight: FontWeight): TypeStyle => ({ fontSize: 14, fontFamily: manropeFamily(weight), lineHeight: 19, letterSpacing: 0 });

/**
 * Ancho de cada columna de plan para [availableWidth] (el de la pantalla menos sus márgenes) y si la
 * comparación debe deslizarse: las columnas se reparten el ancho con 10 entre ellas; si así quedan
 * de menos de [MIN_COLUMN_WIDTH] (3 planes en un celular de 320), pasan a [SCROLL_COLUMN_WIDTH] y se
 * deslizan de lado en vez de aplastarse.
 */
export function comparisonMetrics(availableWidth: number, planCount: number) {
  const fit = (availableWidth - COLUMN_GAP * (planCount - 1)) / planCount;
  const isScrollable = fit < MIN_COLUMN_WIDTH;
  const columnWidth = isScrollable ? SCROLL_COLUMN_WIDTH : fit;
  return { columnWidth, contentWidth: columnWidth * planCount + COLUMN_GAP * (planCount - 1), isScrollable };
}

/** Peso de cada fila (el script del mockup): los precios 800, la cancelación 600 y las demás 700. */
function weightOf(row: string): FontWeight {
  if (row === 'price' || row === 'total') return '800';
  if (row === 'cancellation') return '600';
  return '700';
}

/** Color de un valor: el total del mejor precio y «✓ Incluido» en la marca, «—» apagado, el resto `ink`. */
function colorOf(row: string, value: string, best: boolean, p: Palette): string {
  if ((row === 'total' && best) || value === INCLUDED) return p.brand;
  if (value === EMPTY) return p.muted;
  return p.ink;
}

export interface ComparisonTableProps {
  plans: readonly Plan[];
  rows: readonly ComparisonRow[];
  /** Lleva «Mejor precio» (con empate, todos los que empatan). */
  isBestPrice: (plan: Plan) => boolean;
  /** Ancho para la comparación (sale de la ventana, sin medir el layout, como `LayoutBuilder`). */
  availableWidth: number;
  onOpenPlan: (plan: Plan) => void;
}

/**
 * La comparación de `FinalComparar` (T11): una tarjeta por plan con su foto y su título (la del mejor
 * precio con borde de la marca y la insignia «Mejor precio»), una tarjeta con las filas (la etiqueta
 * arriba y un valor por plan; la columna del mejor precio en `selectedTint` de punta a punta) y un
 * «Ver plan» por plan (el del mejor precio, de la marca; los demás, contorneados). Si las columnas no
 * caben, todo se desliza de lado junto, con aviso, en vez de aplastarlas (`comparisonMetrics`).
 */
export function ComparisonTable({ plans, rows, isBestPrice, availableWidth, onOpenPlan }: ComparisonTableProps) {
  const p = useTheme().palette;
  const { columnWidth, contentWidth, isScrollable } = comparisonMetrics(availableWidth, plans.length);
  const best = plans.map(isBestPrice);

  const table = (
    <View testID="comparison-table" style={[styles.table, { width: contentWidth }, isScrollable ? null : styles.badgeRoom]}>
      <View style={styles.columns}>
        {plans.map((plan, i) => (
          <PlanHeader key={plan.id} testID={`column-${i}`} plan={plan} best={best[i]!} width={columnWidth} />
        ))}
      </View>
      <Card variant="inner" style={styles.rows}>
        {rows.map((row, r) => (
          <View
            key={row.icon}
            testID={`comparison-row-${row.icon}`}
            style={[styles.row, r < rows.length - 1 ? { borderBottomWidth: 1, borderBottomColor: p.divider } : null]}
          >
            <Text height={null} style={[labelType, { color: p.muted }]}>
              {row.title}
            </Text>
            <View style={styles.values}>
              {row.values.map((value, i) => (
                <View
                  key={plans[i]?.id ?? i}
                  testID={`comparison-${row.icon}-${i}`}
                  style={[styles.cell, best[i] ? { backgroundColor: p.selectedTint } : null]}
                >
                  <ComparedValue row={row.icon} value={value} color={colorOf(row.icon, value, best[i]!, p)} />
                </View>
              ))}
            </View>
          </View>
        ))}
      </Card>
      <View style={styles.columns}>
        {plans.map((plan, i) => (
          <Button
            key={plan.id}
            variant={best[i] ? 'primary' : 'outline'}
            size="medium"
            label="Ver plan"
            accessibilityLabel={`Ver plan ${plan.title}`}
            onPress={() => onOpenPlan(plan)}
            style={[styles.button, { width: columnWidth }]}
          />
        ))}
      </View>
    </View>
  );

  if (!isScrollable) return table;
  return (
    <View style={styles.scrollable}>
      <View style={styles.hint}>
        <Text height={null} style={[TypeScale.caption, styles.shrink, { color: p.muted }]}>
          Desliza la tabla para ver todos los planes
        </Text>
        <Icon name="chevron-right" size={16} color={p.muted} />
      </View>
      {/* De borde a borde: las tarjetas se ven pasar bajo el margen de la pantalla al deslizar. */}
      <ScrollView
        testID="scrollable-table"
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.bleed}
        contentContainerStyle={styles.bleedContent}
      >
        {table}
      </ScrollView>
    </View>
  );
}

/** Foto (o el emoji de la categoría) y título; el del mejor precio con borde de la marca y su insignia. */
function PlanHeader({ plan, best, width, testID }: { plan: Plan; best: boolean; width: number; testID: string }) {
  const p = useTheme().palette;
  const shrink = best ? BEST_BORDER - 1 : 0;
  return (
    <Card
      testID={testID}
      variant="inner"
      style={[styles.header, { width }, best ? { borderWidth: BEST_BORDER, borderColor: p.brand } : null]}
    >
      <View style={[styles.photo, { height: PHOTO_HEIGHT - shrink, borderRadius: PHOTO_RADIUS - shrink }]}>
        {/* En un celular la columna es angosta (copia liviana); en una tableta puede pasar de 240. */}
        <PlanPhoto
          uri={plan.mainPhoto}
          category={plan.category}
          size={planPhotoSizeFor(width - 2 * HEADER_PADDING)}
          recyclingKey={plan.id}
        />
      </View>
      <Text numberOfLines={4} style={[headerTitleType, styles.headerTitle, { color: p.ink }]}>
        {plan.title}
      </Text>
      {best ? (
        <View pointerEvents="none" style={styles.badgeAnchor}>
          <View style={[styles.badge, { backgroundColor: p.brand }]}>
            <Text height={null} numberOfLines={1} style={[badgeType, { color: p.onBrand }]}>
              Mejor precio
            </Text>
          </View>
        </View>
      ) : null}
    </Card>
  );
}

/**
 * Un valor: los precios en COP en UNA línea (si no cabe, se achica: el «$» nunca queda separado del
 * monto); lo demás en hasta las líneas que necesite.
 */
function ComparedValue({ row, value, color }: { row: string; value: string; color: string }) {
  const style = [valueType(weightOf(row)), { color }];
  if (row === 'price' || row === 'total') {
    const amount = Number(value);
    return (
      <Text testID="compared-price-value" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5} style={style}>
        {value.trim() === '' || Number.isNaN(amount) ? value : formatCOP(amount)}
      </Text>
    );
  }
  return <Text style={style}>{value}</Text>;
}

const styles = StyleSheet.create({
  table: { gap: 14 },
  // Lugar para la insignia sin correr las tarjetas: el bloque sube lo mismo que deja arriba.
  badgeRoom: { marginTop: -BADGE_ROOM, paddingTop: BADGE_ROOM },
  columns: { flexDirection: 'row', alignItems: 'stretch', gap: COLUMN_GAP },
  header: { padding: HEADER_PADDING, gap: 8 },
  photo: { overflow: 'hidden' },
  headerTitle: { paddingHorizontal: 4, paddingBottom: 4 },
  badgeAnchor: { position: 'absolute', top: -11, left: 0, right: 0, alignItems: 'center', zIndex: 1 },
  badge: {
    height: BADGE_HEIGHT,
    borderRadius: pillRadius(BADGE_HEIGHT),
    paddingHorizontal: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rows: { overflow: 'hidden' },
  row: { gap: 6, paddingVertical: 12, paddingHorizontal: 14 },
  values: { flexDirection: 'row', gap: COLUMN_GAP },
  // Todas las celdas llevan el relleno y el margen negativo del resaltado (así las columnas miden lo
  // mismo); solo la del mejor precio lleva el fondo.
  cell: { flex: 1, paddingVertical: 2, paddingHorizontal: 8, marginVertical: -2, marginHorizontal: -8, borderRadius: 10 },
  button: { minHeight: 48, paddingHorizontal: 8 },
  scrollable: { gap: 10 },
  hint: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  shrink: { flexShrink: 1 },
  bleed: { marginHorizontal: -16, marginTop: -BADGE_ROOM },
  bleedContent: { paddingHorizontal: 16, paddingTop: BADGE_ROOM },
});
