import { StyleSheet } from 'react-native';

/** Lo que hace falta de un elemento anfitrión de RNTL 14 (`test-renderer`) para subir por el árbol. */
interface HostNode {
  parent: HostNode | null;
  children: readonly (HostNode | string)[];
  props: { style?: unknown };
}

const zIndexOf = (node: HostNode) => (StyleSheet.flatten(node.props.style as never) as { zIndex?: number } | undefined)?.zIndex ?? 0;

function ancestry(node: HostNode): HostNode[] {
  const chain: HostNode[] = [];
  for (let current: HostNode | null = node; current !== null; current = current.parent) chain.push(current);
  return chain;
}

/**
 * ¿[top] se pinta encima de [bottom]? Como lo decide React Native: se sube hasta el ancestro común y
 * se comparan los dos hijos de ese ancestro que los contienen; gana el de mayor `zIndex` y, si empatan,
 * el que va después en el árbol. Un `zIndex` más adentro no escapa de su padre (no hay contextos de
 * apilamiento como en CSS), por eso se mira solo en ese nivel.
 */
export function paintsAbove(top: HostNode, bottom: HostNode): boolean {
  const topChain = ancestry(top);
  const bottomChain = ancestry(bottom);
  const common = topChain.find((node) => bottomChain.includes(node));
  if (common === undefined) throw new Error('Los dos elementos no están en el mismo árbol');
  const topBranch = topChain[topChain.indexOf(common) - 1];
  const bottomBranch = bottomChain[bottomChain.indexOf(common) - 1];
  if (topBranch === undefined || bottomBranch === undefined) throw new Error('Uno de los elementos contiene al otro');
  const zTop = zIndexOf(topBranch);
  const zBottom = zIndexOf(bottomBranch);
  if (zTop !== zBottom) return zTop > zBottom;
  return common.children.indexOf(topBranch) > common.children.indexOf(bottomBranch);
}
